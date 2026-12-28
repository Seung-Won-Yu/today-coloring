// 사진에서 얼굴을 찾고 눈, 코, 입, 턱의 자리를 짚는다. 화면(DOM)을 모르는 순수 계산이라 워커와 node 시험에서 그대로 돈다.
//
//   1. 그림을 6px 칸마다 9방향 결의 세기로 읽는다 (Dalal, Triggs 2005 의 HOG).
//   2. 크기와 기울기를 바꿔 가며 12×12칸 창을 훑어 얼굴다운 자리를 고른다. 직선 하나로 거르고 작은 신경망으로 확인한다.
//   3. 고른 자리에서 눈코입 35점의 자리를 짚고, 짚은 자리에 맞춰 다시 읽기를 되풀이한다.
//
// 배운 값(js/data/face-model.js)은 코드로 그려 낸 얼굴로 가르친 것이다. 실제 사람의 사진은 쓰지 않았다.
// 얼굴의 자리는 닮은꼴 변환 { a, b, x, y } 로 적는다. 두 눈의 가운데가 원점이고 두 눈 사이가 1인 좌표 (u, v) 가
// 그림의 (a·u − b·v + x, b·u + a·v + y) 에 놓인다.
(function(root) {
  const CELL = 6;
  const BINS = 9;
  const WINDOW = 12;
  // 창 하나를 따로 읽을 때는 둘레를 한 칸씩 더 본다.
  const PATCH = CELL * (WINDOW + 2);
  // 창의 한 변과 가운데의 높이 (두 눈 사이의 거리를 1로)
  const SIDE = 2.6;
  const DROP = 0.45;
  const VIEW = CELL * WINDOW;
  // 찾을 창의 가장 작은 크기(그림 너비에 대한 비율)와 한 번에 키우는 비율, 훑을 기울기(도)
  const SCAN = { least: 48 / 448, most: 1.2, step: 1.2, angles: [0, -26, 26] };
  // 직선으로 거를 때 남길 점수, 신경망이 매긴 점수, 자리를 맞춘 뒤의 점수까지 더한 값
  const PASS = { line: -2.2, net: 0, sum: 9 };
  // 사람이 짚은 자리에서 볼 각도와, 얼굴로 칠 점수
  const TURNS = [{ angles: [0, -25, 25, -50, 50], least: 5 }, { angles: [-80, 80, -115, 115, 180], least: 12 }];
  const ROUNDS = 3;

  const decode = (text, Type) => {
    const raw = atob(text);
    const bytes = Uint8Array.from({ length: raw.length }, (_, i) => raw.charCodeAt(i));
    return new Type(bytes.buffer);
  };
  // 배운 값은 -127~127 로 줄여 담겨 있다. 처음 쓸 때 한 번만 푼다.
  let model = null;
  function readModel() {
    if (model) return model;
    const open = ({ sizes, weights, scales, bias }) => {
      const [packed, scale, shift] = [decode(weights, Int8Array), decode(scales, Float32Array), decode(bias, Float32Array)];
      let [at, unit] = [0, 0];
      return sizes.slice(1).map((outs, k) => {
        const ins = sizes[k];
        const layer = { ins, outs, weights: new Float32Array(ins * outs), bias: shift.subarray(unit, unit + outs) };
        for (let o = 0; o < outs; o++) for (let i = 0; i < ins; i++) layer.weights[o * ins + i] = packed[at++] * scale[unit + o];
        unit += outs;
        return layer;
      });
    };
    const { line, net, marks, mean } = root.FaceModel;
    model = { line: open(line)[0], net: open(net), marks: open(marks), mean };
    return model;
  }

  // 곱해 더하기를 네 갈래로 나누면 앞의 덧셈을 기다리지 않아 두세 배 빠르다. 층의 크기는 모두 4의 배수다.
  function dot(weights, at, values, from, count) {
    let [one, two, three, four] = [0, 0, 0, 0];
    for (let i = 0; i < count; i += 4) {
      one += weights[at + i] * values[from + i];
      two += weights[at + i + 1] * values[from + i + 1];
      three += weights[at + i + 2] * values[from + i + 2];
      four += weights[at + i + 3] * values[from + i + 3];
    }
    return one + two + three + four;
  }

  function think(layers, input, from = 0) {
    let [values, start] = [input, from];
    layers.forEach(({ ins, outs, weights, bias }, k) => {
      const next = new Float32Array(outs);
      for (let o = 0; o < outs; o++) {
        const sum = bias[o] + dot(weights, o * ins, values, start, ins);
        next[o] = k < layers.length - 1 && sum < 0 ? 0 : sum;
      }
      [values, start] = [next, 0];
    });
    return values;
  }

  // ── 결 읽기 ──

  // 칸마다 9방향의 결. 둘레 3×3칸의 세기로 나눠 밝기와 대비가 달라도 같게 읽는다.
  function readGrain(light, w, h) {
    const [columns, rows] = [Math.floor(w / CELL), Math.floor(h / CELL)];
    const cells = new Float32Array(columns * rows * BINS);
    const { sqrt, atan2, PI } = Math;
    const [right, bottom] = [Math.min(w - 1, columns * CELL), Math.min(h - 1, rows * CELL)];
    for (let y = 1; y < bottom; y++) {
      const row = (y / CELL | 0) * columns;
      for (let x = 1, i = y * w + 1; x < right; x++, i++) {
        const gx = light[i + 1] - light[i - 1];
        const gy = light[i + w] - light[i - w];
        const power = sqrt(gx * gx + gy * gy);
        if (power < 1e-6) continue;
        let turn = atan2(gy, gx) / PI * BINS;
        if (turn < 0) turn += BINS;
        if (turn >= BINS) turn -= BINS;
        const low = turn | 0;
        const at = (row + (x / CELL | 0)) * BINS;
        cells[at + low] += power * (1 - turn + low);
        cells[at + (low === BINS - 1 ? 0 : low + 1)] += power * (turn - low);
      }
    }
    const energy = new Float32Array(columns * rows);
    for (let i = 0, at = 0; i < energy.length; i++) for (let k = 0; k < BINS; k++, at++) energy[i] += cells[at] * cells[at];
    const clamp = (value, last) => value < 0 ? 0 : value > last ? last : value;
    const grain = new Float32Array(cells.length);
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < columns; x++, i++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += energy[clamp(y + dy, rows - 1) * columns + clamp(x + dx, columns - 1)];
      const scale = 1 / Math.sqrt(sum / 9 + 0.02);
      for (let k = i * BINS; k < (i + 1) * BINS; k++) grain[k] = Math.min(0.6, cells[k] * scale);
    }
    return { grain, columns, rows };
  }

  // 반씩 줄인 그림들. 크게 줄여 읽을 때 결이 깨지지 않게 한다.
  function createStack(light, width, height) {
    const stack = [{ light, w: width, h: height, scale: 1 }];
    for (let last = stack[0]; Math.min(last.w, last.h) > PATCH; last = stack[stack.length - 1]) {
      const [w, h] = [last.w >> 1, last.h >> 1];
      const half = new Float32Array(w * h);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const at = y * 2 * last.w + x * 2;
        half[i] = (last.light[at] + last.light[at + 1] + last.light[at + last.w] + last.light[at + last.w + 1]) / 4;
      }
      stack.push({ light: half, w, h, scale: last.scale / 2 });
    }
    return stack;
  }

  // 새 그림(w×h)의 점 (x, y) 가 원래 그림의 어디인지 { a, b, x, y } 로 받아 옮겨 그린다. 바깥은 가장자리 색이 이어진다.
  function warp(stack, view, w, h) {
    const size = Math.hypot(view.a, view.b);
    let from = stack[0];
    for (const item of stack) if (item.scale * size > 0.72) from = item;
    const { light, scale } = from;
    const output = new Float32Array(w * h);
    // 픽셀의 가운데끼리 맞춘다.
    const [a, b, left, top] = [view.a * scale, view.b * scale, (view.x + 0.5) * scale - 0.5, (view.y + 0.5) * scale - 0.5];
    const [lastX, lastY] = [from.w - 1.001, from.h - 1.001];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      let px = a * x - b * y + left;
      let py = b * x + a * y + top;
      px = px < 0 ? 0 : px > lastX ? lastX : px;
      py = py < 0 ? 0 : py > lastY ? lastY : py;
      const [l, t] = [px | 0, py | 0];
      const [fx, fy] = [px - l, py - t];
      const at = t * from.w + l;
      output[i] = (light[at] * (1 - fx) + light[at + 1] * fx) * (1 - fy) + (light[at + from.w] * (1 - fx) + light[at + from.w + 1] * fx) * fy;
    }
    return output;
  }

  // ── 자리 ──

  const place = ({ a, b, x, y }, [u, v]) => [a * u - b * v + x, b * u + a * v + y];
  const unplace = ({ a, b, x, y }, [px, py]) => {
    const size = a * a + b * b;
    return [(a * (px - x) + b * (py - y)) / size, (a * (py - y) - b * (px - x)) / size];
  };
  // 평균 얼굴을 짚은 점들에 가장 잘 맞추는 닮은꼴 변환
  function fit(points, mean) {
    const middle = (list) => [0, 1].map((k) => list.reduce((sum, point) => sum + point[k], 0) / list.length);
    const [mc, pc] = [middle(mean), middle(points)];
    let [dot, cross, size] = [0, 0, 0];
    mean.forEach((point, i) => {
      const [mx, my, px, py] = [point[0] - mc[0], point[1] - mc[1], points[i][0] - pc[0], points[i][1] - pc[1]];
      dot += mx * px + my * py;
      cross += mx * py - my * px;
      size += mx * mx + my * my;
    });
    const [a, b] = [dot / size, cross / size];
    return { a, b, x: pc[0] - a * mc[0] + b * mc[1], y: pc[1] - b * mc[0] - a * mc[1] };
  }

  // 자리에 맞춰 창 하나만 읽는다.
  function readWindow(stack, pose) {
    const k = SIDE / VIEW;
    const [a, b] = [pose.a * k, pose.b * k];
    const [x, y] = place(pose, [0, DROP]);
    const half = PATCH / 2 - 0.5;
    const patch = warp(stack, { a, b, x: x - a * half + b * half, y: y - b * half - a * half }, PATCH, PATCH);
    const { grain, columns } = readGrain(patch, PATCH, PATCH);
    const values = new Float32Array(WINDOW * WINDOW * BINS);
    for (let row = 0; row < WINDOW; row++) values.set(grain.subarray(((row + 1) * columns + 1) * BINS, ((row + 1) * columns + 1 + WINDOW) * BINS), row * WINDOW * BINS);
    return values;
  }

  // 눈코입을 짚는다. 짚은 자리에 맞춰 다시 읽을수록 정확해진다.
  function readMarks(stack, start) {
    const { marks, net, mean } = readModel();
    let [pose, points] = [start, null];
    for (let round = 0; round < ROUNDS; round++) {
      const shift = think(marks, readWindow(stack, pose));
      points = mean.map(([u, v], i) => place(pose, [u + shift[i * 2], v + shift[i * 2 + 1]]));
      pose = fit(points, mean);
    }
    return { pose, points, score: think(net, readWindow(stack, pose))[0] };
  }

  // 창을 훑어 얼굴다운 자리를 모은다. 돌려주는 것: [{ score, pose }]
  function scan(stack, { sizes, angles, area, least = PASS.net }) {
    const { line, net } = readModel();
    const { weights } = line;
    const { w: width, h: height } = stack[0];
    const found = [];
    const values = new Float32Array(WINDOW * WINDOW * BINS);
    for (const size of sizes) for (const angle of angles) {
      // 창 한 변이 72px 이 되게 줄이고 얼굴이 바로 서게 돌린다.
      const scale = size / VIEW;
      const [cos, sin] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)];
      const [spanX, spanY] = area ? [area.r * 2, area.r * 2] : [width * Math.abs(cos) + height * Math.abs(sin), width * Math.abs(sin) + height * Math.abs(cos)];
      const [w, h] = [spanX, spanY].map((span) => Math.max(VIEW + CELL * 2, Math.ceil(span / scale)));
      const [a, b] = [cos * scale, sin * scale];
      const [cx, cy] = area ? [area.x, area.y] : [width / 2, height / 2];
      const view = { a, b, x: cx - a * w / 2 + b * h / 2, y: cy - b * w / 2 - a * h / 2 };
      const { grain, columns, rows } = readGrain(warp(stack, view, w, h), w, h);
      for (let y = 0; y + WINDOW <= rows; y++) for (let x = 0; x + WINDOW <= columns; x++) {
        let sum = line.bias[0];
        for (let row = 0; row < WINDOW; row++) sum += dot(weights, row * WINDOW * BINS, grain, ((y + row) * columns + x) * BINS, WINDOW * BINS);
        if (sum < (area ? PASS.line * 2 : PASS.line)) continue;
        for (let row = 0; row < WINDOW; row++) { const from = ((y + row) * columns + x) * BINS; values.set(grain.subarray(from, from + WINDOW * BINS), row * WINDOW * BINS); }
        const score = think(net, values)[0];
        if (score < least) continue;
        const middle = place(view, [x * CELL + VIEW / 2, y * CELL + VIEW / 2]);
        const unit = VIEW / SIDE;
        const pose = { a: a * unit, b: b * unit };
        found.push({ score, pose: { ...pose, x: middle[0] + pose.b * DROP, y: middle[1] - pose.a * DROP } });
      }
    }
    return found.sort((p, q) => q.score - p.score);
  }

  const middleOf = (pose) => place(pose, [0, DROP]);
  const sizeOf = (pose) => Math.hypot(pose.a, pose.b);
  const isSame = (one, other, reach) => {
    const [p, q] = [middleOf(one), middleOf(other)];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) < reach * Math.max(sizeOf(one), sizeOf(other));
  };
  const listSizes = (least, most) => {
    const sizes = [];
    for (let size = least; size <= most; size *= SCAN.step) sizes.push(size);
    return sizes;
  };

  // 그림에 있는 얼굴을 모두 찾는다. light 는 점마다의 밝기(0~1, 세제곱근).
  // 돌려주는 것: [{ pose, points, score }] 또렷한 얼굴부터
  function findAll(light, width, height) {
    const stack = createStack(light, width, height);
    const spots = [];
    scan(stack, { sizes: listSizes(width * SCAN.least, Math.min(width, height) * SCAN.most), angles: SCAN.angles }).forEach((spot) => {
      if (!spots.some((other) => isSame(spot.pose, other.pose, 1.1))) spots.push(spot);
    });
    const faces = [];
    spots.map((spot) => { const marks = readMarks(stack, spot.pose); return { ...marks, score: marks.score + spot.score }; })
      .filter(({ score }) => score > PASS.sum).sort((p, q) => q.score - p.score)
      .forEach((face) => { if (!faces.some((other) => isSame(face.pose, other.pose, 1.2))) faces.push(face); });
    return faces;
  }

  // 칸 크기나 도안 모양만 바꿔 다시 그릴 때는 같은 사진이다. 바로 앞의 사진은 다시 찾지 않는다.
  let last = { light: null };
  function find(light, width, height) {
    if (!last.light || last.light.length !== light.length || last.light.some((value, i) => value !== light[i])) last = { light, faces: findAll(light, width, height) };
    return last.faces;
  }

  // 사람이 짚어 준 자리(x, y)에서 얼굴을 찾는다. size 를 비우면 크기도 알아서 정한다.
  // 눈코입을 믿을 만큼 찾지 못하면 null
  function findAt(light, width, height, { x, y, size }) {
    const stack = createStack(light, width, height);
    const [from, to] = size ? [size * 0.7, size * 1.45] : [width * SCAN.least * 0.8, Math.min(width, height) * SCAN.most];
    // 바로 선 얼굴부터 보고, 없을 때만 누운 얼굴을 찾는다. 많이 기운 자리일수록 확실해야 한다.
    for (const { angles, least } of TURNS) {
      const [best] = listSizes(from, to).flatMap((side) => scan(stack, { sizes: [side], angles, area: { x, y, r: side * 0.72 }, least: -4 }).slice(0, 1)).sort((p, q) => q.score - p.score);
      const marks = best && readMarks(stack, best.pose);
      if (marks && marks.score + best.score > least && isSame(marks.pose, best.pose, 0.7)) return { ...marks, score: marks.score + best.score };
    }
    return null;
  }

  root.FaceFinder = { find, findAt, place, unplace, SIDE, DROP };
})(typeof window === "undefined" ? self : window);
