// 사진을 색이 고른 면으로 나눈다. 면의 경계가 도안의 윤곽선이 된다.
// 화면(DOM)을 모르는 순수 계산이라 워커와 node 시험에서 그대로 돈다.
//
//   1. 경계는 남기고 결만 지운다 (구와하라 거르개).
//   2. 색이 거의 같은 이웃 점을 묶어 잘게 나눈다.
//   3. 합쳐도 그림이 가장 덜 달라지는 이웃부터 합쳐 정한 수만큼 남긴다.
(function(root) {
  // 색감은 밝기보다 눈에 덜 띄므로 견줄 때 이만큼 키워 셈한다.
  const CHROMA_WEIGHT = 1.6;
  // 이보다 닮은 색은 하나로 본다 (OKLab 거리).
  const COLOR_GAP = 0.03;
  // 처음 잘게 나눌 때 한 덩이로 보는 색 차이
  const SAME_STEP = 0.012;
  const FIRST_LIMIT = 9000;
  const SLOTS = 1 << 16;
  // 이만큼 색이 뛰면 물건의 윤곽으로 본다.
  const CLEAR_STEP = 0.1;
  // 둘레와 이만큼 다르면 작은 면도(가장 작은 면의 이 비율까지) 남긴다.
  const VIVID_GAP = 0.2;
  const VIVID_SIZE = 0.45;
  // 경계에서 색이 뛰는지 잴 때 양옆으로 떨어지는 거리와, 펜 선 하나를 색 차이로 치는 값
  const ACROSS = 2;
  // 색이 같은 두 면 사이라도 이만큼 뛰면 윤곽이다.
  const SHAPE_STEP = 0.07;
  const WALL = 0.16;
  // 입의 테두리는 살빛과 아무리 달라도 이만큼만 또렷하게 친다. 굵게 두르면 립스틱을 칠한 듯하다.
  const SOFT_STEP = 0.095;
  // 경계의 또렷함 = 경계에서 뛰는 색 × step + 두 면의 평균 색 차이 × gap
  const WEAK = { step: 0.8, gap: 0.3 };
  // 이보다 짙은 색이 하나도 없는 선 그림은 색을 정해 두지 않은 도안으로 본다.
  const PLAIN = 0.055;
  // 가장 작은 면의 이 배보다 작으면 부스러기로 본다.
  const CRUMB = 3;
  // 결로 볼 칸의 크기(size)와 합친 뒤의 크기(piece, 둘 다 가장 작은 면의 배수), 모인 수, 서로의 밝기·색감 차이, 넓게 흐렸을 때의 색 차이
  const TEXTURE = { size: 8, piece: 13, count: 8, light: 0.3, tint: 0.075, around: 0.13, blur: 7, round: 5 };
  // 잔무늬를 볼 둘레(reach)와, 무늬로 칠 만큼 출렁이는 정도(least), 오르내림이 지워지는 정도(even), 덩이로 볼 넓이(wide)와 전체에서의 비율(size), 고르게 할 넓이(blur),
  // 찾은 옷감에서 이어 갈 때 봐줄 색 차이(alike)와 거리(spill)
  const WEAVE = { reach: 4, least: 0.03, even: 0.3, wide: 7, size: 0.03, blur: 6, alike: 0.17, spill: 130 };
  // 경계를 옮길 수 있는 거리 (격자의 px)
  const SETTLE = 3;

  // ── 색 ──

  const clamp = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
  const toLinear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const toGamma = (value) => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  // OKLab. 사람 눈에 비슷한 색일수록 가깝다.
  function toLab(red, green, blue) {
    const [r, g, b] = [red, green, blue].map((value) => toLinear(value / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function toRgb([L, A, B]) {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .map((value) => Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, value)))) * 255));
  }
  const toHex = (lab) => "#" + toRgb(lab).map((value) => value.toString(16).padStart(2, "0")).join("").toUpperCase();
  // Math.hypot 은 느려서 수백만 번 도는 셈에는 쓰지 않는다.
  const measure = (l, a, b) => Math.sqrt(l * l + (a * a + b * b) * CHROMA_WEIGHT * CHROMA_WEIGHT);
  const apart = (p, q) => measure(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

  // 가장 어두운 데와 밝은 데를 끝까지 벌린다. planes 를 그 자리에서 고친다.
  function stretch([L]) {
    const sorted = Float32Array.from(L).sort();
    const [low, high] = [sorted[Math.floor(sorted.length * 0.01)], sorted[Math.floor(sorted.length * 0.99)]];
    const span = Math.max(0.25, high - low);
    for (let i = 0; i < L.length; i++) L[i] = 0.3 + 0.68 * Math.min(1, Math.max(0, (L[i] - low) / span));
  }

  // 어둡고 탁한 사진도 색연필로 칠한 듯 맑게 한다. 면을 나눌 때는 쓰지 않는다. 그늘의 얼룩까지 도드라지기 때문이다.
  function brighten([L, A, B]) {
    const middle = (Float32Array.from(L).sort()[L.length >> 1] - 0.3) / 0.68;
    const gamma = Math.min(1, Math.max(0.55, Math.log(0.6) / Math.log(Math.min(0.95, Math.max(0.05, middle)))));
    const chroma = Float32Array.from(A, (value, i) => Math.hypot(value, B[i]));
    const scale = chroma.map((value) => value > 1e-4 ? Math.min(0.2, value * 1.22) / value : 1);
    return [L.map((value) => 0.3 + 0.68 * ((value - 0.3) / 0.68) ** gamma), A.map((value, i) => value * scale[i]), B.map((value, i) => value * scale[i])];
  }

  // 잿빛에 묻힌 색을 끌어낸다. 남색 옷이 회색으로, 이끼 낀 바위가 흙색으로 보이지 않게 한다.
  const enrich = ([L, A, B]) => {
    const chroma = Math.hypot(A, B);
    const k = chroma > 0.004 ? Math.min(0.2, chroma + 0.026 * (1 - Math.exp(-chroma / 0.02)) * Math.exp(-((chroma / 0.07) ** 2))) / chroma : 1;
    return [L, A * k, B * k];
  };

  // 큰 그림의 점마다 w×h 격자의 몇 번째 칸인지
  function mapCells(width, height, w, h) {
    const columns = Int32Array.from({ length: width }, (_, x) => Math.min(w - 1, Math.floor(x * w / width)));
    const cells = new Int32Array(width * height);
    for (let y = 0, i = 0; y < height; y++) {
      const row = Math.min(h - 1, Math.floor(y * h / height)) * w;
      for (let x = 0; x < width; x++, i++) cells[i] = row + columns[x];
    }
    return cells;
  }

  // 큰 사진을 w×h 로 줄이면서 (칸 안의 평균) 색을 읽는다.
  function readPlanes(rgba, width, height, w, h) {
    const planes = [0, 1, 2].map(() => new Float32Array(w * h));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [left, top] = [Math.floor(x * width / w), Math.floor(y * height / h)];
      const [right, bottom] = [Math.max(left + 1, Math.floor((x + 1) * width / w)), Math.max(top + 1, Math.floor((y + 1) * height / h))];
      const sum = [0, 0, 0];
      for (let py = top; py < bottom; py++) for (let px = left; px < right; px++) for (let c = 0; c < 3; c++) sum[c] += rgba[(py * width + px) * 4 + c];
      const area = (right - left) * (bottom - top);
      toLab(...sum.map((value) => value / area)).forEach((value, k) => { planes[k][y * w + x] = value; });
    }
    return planes;
  }

  // ── 결 지우기 ──

  // 점마다 둘레를 네 귀퉁이로 나눠 가장 고른 귀퉁이의 평균을 쓴다. 경계는 또렷한 채로 털이나 잎의 결이 붓자국처럼 뭉친다.
  function flatten(planes, w, h, r) {
    const row = w + 1;
    const tables = planes.map((plane) => {
      const [sum, square] = [new Float64Array(row * (h + 1)), new Float64Array(row * (h + 1))];
      for (let y = 0; y < h; y++) {
        let [a, b] = [0, 0];
        for (let x = 0; x < w; x++) {
          const value = plane[y * w + x];
          a += value;
          b += value * value;
          sum[(y + 1) * row + x + 1] = sum[y * row + x + 1] + a;
          square[(y + 1) * row + x + 1] = square[y * row + x + 1] + b;
        }
      }
      return { sum, square };
    });
    const output = planes.map(() => new Float32Array(w * h));
    const mixed = new Float64Array(3);
    const mean = new Float64Array(3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let total = 0;
      mixed.fill(0);
      for (let side = 0; side < 4; side++) {
        const left = Math.max(0, side & 1 ? x : x - r);
        const right = Math.min(w, side & 1 ? x + r + 1 : x + 1);
        const top = Math.max(0, side & 2 ? y : y - r) * row;
        const bottom = Math.min(h, side & 2 ? y + r + 1 : y + 1) * row;
        const n = (right - left) * (bottom - top) / row;
        let spread = 0;
        for (let c = 0; c < 3; c++) {
          const { sum, square } = tables[c];
          mean[c] = (sum[bottom + right] - sum[top + right] - sum[bottom + left] + sum[top + left]) / n;
          spread += Math.max(0, (square[bottom + right] - square[top + right] - square[bottom + left] + square[top + left]) / n - mean[c] * mean[c]);
        }
        // 가장 고른 쪽을 크게 치되 딱 자르지 않아야 얼룩이 지지 않는다.
        const even = 1 / (1e-7 + spread);
        const weight = even * even * even;
        total += weight;
        for (let c = 0; c < 3; c++) mixed[c] += mean[c] * weight;
      }
      for (let c = 0; c < 3; c++) output[c][y * w + x] = mixed[c] / total;
    }
    return output;
  }

  // 사람 옷의 잔 체크무늬나 뜨개질처럼 밝고 어두움이 촘촘히 되풀이되는 자리를 찾아 0~1 로 돌려준다.
  // 나뭇잎이나 물결도 무늬로 잡히지만 풍경에서는 그 결이 곧 볼거리라, 얼굴(spots) 아래의 넓은 옷감만 고른다.
  // 무늬에서는 오르내림이 서로 지워져 합이 거의 0이고, 물건의 윤곽에서는 한쪽으로만 뛰어 그대로 남는다 (Xu 2012).
  function findWeave(source, w, h, spots) {
    const { blur } = root.Pen;
    const [L] = source;
    const steps = [1, w].map((step) => L.map((value, pos) => (step === 1 ? pos % w < w - 1 : pos + w < L.length) ? L[pos + step] - value : 0));
    const [net, all] = [steps, steps.map((plane) => plane.map(Math.abs))].map((planes) => planes.map((plane) => blur(plane, w, h, WEAVE.reach)));
    const busy = L.map((_, pos) => all[0][pos] + all[1][pos]);
    const found = L.map((_, pos) => {
      const sum = busy[pos];
      return clamp((sum - WEAVE.least) / WEAVE.least) * clamp((WEAVE.even - Math.hypot(net[0][pos], net[1][pos]) / (sum + 1e-6)) / 0.12);
    });
    const isCloth = (x, y) => spots.some((spot) => (y / h - spot.y) * h / w > spot.size * 0.35 && Math.abs(x / w - spot.x) < spot.size * 2);
    // 가는 선 하나도 오르내림이 지워진다. 넓게 퍼진 자리만 남겨 단추나 꽃줄기를 무늬로 보지 않게 한다.
    const spread = blur(found, w, h, WEAVE.reach * 0.6).map((value) => value > 0.5 ? 1 : 0);
    const core = blur(spread, w, h, WEAVE.wide).map((value) => value > 0.8 ? 1 : 0);
    const around = blur(core, w, h, WEAVE.wide);
    const cloth = Uint8Array.from(spread, (value, pos) => value && around[pos] > 0.12 && isCloth(pos % w, Math.floor(pos / w)) ? 1 : 0);
    const sure = root.Faces.keepLarge(cloth, w, h, w * h * WEAVE.size);
    // 접히거나 당겨진 데서는 체크가 줄무늬로 보여 오르내림이 지워지지 않는다. 찾은 옷감에 맞닿고 색이 이어지면 같은 옷감으로 본다.
    const wide = source.map((plane) => blur(plane, w, h, WEAVE.wide));
    const from = Int32Array.from(sure, (value, pos) => value ? pos : -1);
    const queue = [...from.keys()].filter((pos) => sure[pos]);
    for (const pos of queue) for (const to of [pos % w > 0 ? pos - 1 : -1, pos % w < w - 1 ? pos + 1 : -1, pos - w, pos + w]) {
      if (to < 0 || to >= L.length || from[to] >= 0 || busy[to] < WEAVE.least || !isCloth(to % w, Math.floor(to / w))) continue;
      const start = from[pos];
      if (Math.hypot(...wide.map((plane) => plane[to] - plane[start])) > WEAVE.alike || Math.hypot(to % w - start % w, Math.floor(to / w) - Math.floor(start / w)) > WEAVE.spill) continue;
      from[to] = start;
      queue.push(to);
    }
    return blur(Float32Array.from(from, (start) => start >= 0 ? 1 : 0), w, h, 1);
  }

  // 무늬가 있는 자리를 그 무늬만의 평균 색으로 바꾼다. 무늬 밖의 색은 섞지 않아 윤곽이 번지지 않는다.
  function calmWeave(planes, weave, w, h) {
    const share = root.Pen.blur(weave, w, h, WEAVE.blur);
    planes.forEach((plane) => {
      const wide = root.Pen.blur(plane.map((value, pos) => value * weave[pos]), w, h, WEAVE.blur);
      plane.forEach((value, pos) => { if (weave[pos] > 0) plane[pos] = value + (wide[pos] / Math.max(1e-4, share[pos]) - value) * weave[pos]; });
    });
  }

  // ── 잘게 나누기 ──

  function createGroups(count) {
    const parent = Int32Array.from({ length: count }, (_, i) => i);
    const find = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    return { parent, find };
  }

  // 번호를 0부터 빈틈없이 다시 매긴다.
  function renumber(labels) {
    const names = new Map();
    const output = labels.map((label) => {
      if (!names.has(label)) names.set(label, names.size);
      return names.get(label);
    });
    return { labels: output, count: names.size };
  }

  // 색 차이가 작은 이웃부터 묶는다. 덩이가 클수록 까다롭게 본다 (Felzenszwalb, Huttenlocher 2004).
  function splitFine(planes, w, h) {
    const total = w * h;
    const [L, A, B] = planes;
    const step = (p, q) => measure(L[p] - L[q], A[p] - A[q], B[p] - B[q]);
    // 이웃 쌍을 색 차이 순으로 늘어놓는다. 차이를 잘게 나눈 칸에 담아 세면 정렬보다 훨씬 빠르다.
    const gapOf = (edge) => step(edge >> 1, (edge >> 1) + (edge & 1 ? w : 1));
    const edges = [];
    for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
      if (x < w - 1) edges.push(pos * 2);
      if (y < h - 1) edges.push(pos * 2 + 1);
    }
    const gaps = Float32Array.from(edges, gapOf);
    const slotOf = (gap) => Math.min(SLOTS - 1, Math.floor(gap * SLOTS));
    const starts = new Int32Array(SLOTS + 1);
    gaps.forEach((gap) => { starts[slotOf(gap) + 1]++; });
    for (let k = 0; k < SLOTS; k++) starts[k + 1] += starts[k];
    const order = new Int32Array(edges.length);
    gaps.forEach((gap, k) => { order[starts[slotOf(gap)]++] = k; });
    const { parent, find } = createGroups(total);
    const [size, inner] = [new Int32Array(total).fill(1), new Float32Array(total)];
    const join = (a, b, gap) => {
      parent[b] = a;
      size[a] += size[b];
      inner[a] = Math.max(inner[a], inner[b], gap);
    };
    for (let k = SAME_STEP; ; k *= 1.5) {
      order.forEach((index) => {
        const [edge, gap] = [edges[index], gaps[index]];
        const [a, b] = [find(edge >> 1), find((edge >> 1) + (edge & 1 ? w : 1))];
        if (a !== b && gap <= Math.min(inner[a] + k * 6 / size[a], inner[b] + k * 6 / size[b])) join(a, b, gap);
      });
      let count = 0;
      for (let i = 0; i < total; i++) if (find(i) === i) count++;
      if (count <= FIRST_LIMIT) break;
    }
    return renumber(Int32Array.from({ length: total }, (_, i) => find(i)));
  }

  // ── 합치기 ──

  function createHeap() {
    const items = [];
    const swap = (i, j) => { [items[i], items[j]] = [items[j], items[i]]; };
    return {
      push(item) {
        let i = items.push(item) - 1;
        while (i > 0 && items[i - 1 >> 1].cost > items[i].cost) {
          swap(i, i - 1 >> 1);
          i = i - 1 >> 1;
        }
      },
      pop() {
        if (items.length < 2) return items.pop();
        const top = items[0];
        items[0] = items.pop();
        for (let i = 0; ;) {
          let least = i;
          for (const child of [i * 2 + 1, i * 2 + 2]) if (child < items.length && items[child].cost < items[least].cost) least = child;
          if (least === i) return top;
          swap(i, least);
          i = least;
        }
      }
    };
  }

  // 이웃한 두 점 사이의 벽. 색이 뛰거나 펜 선(wall)이 지나면 높다. 서서히 변하는 그늘은 낮다.
  function createStep([L, A, B], wall, w, h) {
    return (pos, step) => {
      const at = step === 1 ? pos % w : Math.floor(pos / w);
      const last = (step === 1 ? w : h) - 1;
      const [p, q] = [pos - Math.min(at, ACROSS) * step, pos + Math.min(last - at, ACROSS + 1) * step];
      return measure(L[p] - L[q], A[p] - A[q], B[p] - B[q]) + WALL * Math.max(wall[pos], wall[pos + step]);
    };
  }

  // 맞닿은 두 면마다 { a, b, length, step 경계에서 뛰는 색의 평균 }
  function readBorders(labels, count, stepOf, w, h) {
    const borders = new Map();
    const touch = (p, step) => {
      const [a, b] = [Math.min(labels[p], labels[p + step]), Math.max(labels[p], labels[p + step])];
      if (a === b) return;
      const border = borders.get(a * count + b) || { a, b, length: 0, step: 0 };
      border.step = (border.step * border.length + stepOf(p, step)) / ++border.length;
      borders.set(a * count + b, border);
    };
    for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
      if (x < w - 1) touch(pos, 1);
      if (y < h - 1) touch(pos, w);
    }
    return borders;
  }

  // 색을 정한 뒤 색이 같아진 이웃을 합친다. 다만 색이 뛰는 자리는 물건의 윤곽이므로 남긴다.
  function joinAlike({ labels, count }, colors, stepOf, w, h) {
    const { parent, find } = createGroups(count);
    readBorders(labels, count, stepOf, w, h).forEach(({ a, b, step }) => { if (colors[a] === colors[b] && step < SHAPE_STEP) parent[find(b)] = find(a); });
    const joined = renumber(labels.map((label) => find(label)));
    const lab = [];
    joined.labels.forEach((label, pos) => { lab[label] = colors[labels[pos]]; });
    return { ...joined, colors: lab };
  }

  // 흐릿한 경계를 없앤다. 옷의 주름이나 하늘의 얼룩, 둥근 물건의 명암이 칸으로 남지 않는다.
  function dropWeak({ labels, count }, planes, stepOf, w, h, { clear: least, crumb = 0 }, weight = WEAK) {
    let [current, total] = [labels, count];
    for (let round = 0; round < 60; round++) {
      const colors = averageColors(planes, current, total);
      const { parent, find } = createGroups(total);
      const joined = new Set();
      [...readBorders(current, total, stepOf, w, h).values()].map(({ a, b, step }) => {
        const gap = apart(colors[a].lab, colors[b].lab);
        // 색이 같은 이웃은 사이에 무엇이 끼어 있든 한 면이다.
        if (gap < COLOR_GAP * 1.4 && step < 1) return { a, b, clear: gap * 0.1 };
        // 부스러기 같은 칸은 색이 확실히 다를 때만 남긴다.
        const share = step < 1 ? Math.min(1, Math.min(colors[a].size, colors[b].size) / crumb) : 1;
        return { a, b, clear: (step * weight.step + gap * weight.gap) * share };
      })
        .filter(({ clear }) => clear < least).sort((p, q) => p.clear - q.clear).forEach(({ a, b }) => {
          // 한 번에 줄줄이 이어 붙이면 색이 멀리 흘러가므로 한 바퀴에 한 번씩만 합친다. 넓은 면에 붙는 작은 면은 색을 거의 못 바꾸니 여럿이 붙어도 된다.
          const [small, large] = colors[a].size < colors[b].size ? [a, b] : [b, a];
          const isCrumb = colors[small].size * 12 < colors[large].size;
          if (joined.has(small) || joined.has(large)) return;
          joined.add(small);
          if (!isCrumb) joined.add(large);
          parent[find(small)] = find(large);
        });
      if (joined.size === 0) break;
      ({ labels: current, count: total } = renumber(current.map((label) => find(label))));
    }
    return { labels: current, count: total };
  }

  // 잔 체크무늬나 머릿결, 나뭇잎처럼 비슷한 색의 작은 칸이 떼로 모인 데는 결로 보고, 칠할 만한 크기가 될 때까지 서로 합친다.
  // 넓게 흐린 그림에서 색이 가까운 것부터 합치므로 칸이 옷의 주름이나 나무의 큰 덩이를 따라 남는다.
  function joinTexture({ labels, count }, planes, w, h, minSize) {
    const wide = planes.map((plane) => root.Pen.blur(plane, w, h, TEXTURE.blur));
    const pieces = averageColors(planes, labels, count).map(({ lab, size }) => ({ lab, size }));
    averageColors(wide, labels, count).forEach(({ lab }, label) => { pieces[label].around = lab; });
    const { parent, find } = createGroups(count);
    const isAlike = (p, q) => Math.abs(p.lab[0] - q.lab[0]) < TEXTURE.light && Math.hypot(p.lab[1] - q.lab[1], p.lab[2] - q.lab[2]) < TEXTURE.tint && apart(p.around, q.around) < TEXTURE.around;
    const pairs = [...readBorders(labels, count, () => 0, w, h).values()].filter(({ a, b }) => Math.max(pieces[a].size, pieces[b].size) < minSize * TEXTURE.size && isAlike(pieces[a], pieces[b]));
    const crowds = createGroups(count);
    pairs.forEach(({ a, b }) => { crowds.parent[crowds.find(a)] = crowds.find(b); });
    const members = new Map();
    pairs.forEach(({ a, b }) => [a, b].forEach((label) => { const id = crowds.find(label); (members.get(id) || members.set(id, new Set()).get(id)).add(label); }));
    members.forEach((crowd, id) => {
      if (crowd.size < TEXTURE.count) return;
      const area = [...crowd].reduce((sum, label) => sum + pieces[label].size, 0);
      const most = Math.max(1, Math.round(area / (minSize * TEXTURE.piece)));
      let borders = pairs.filter(({ a }) => crowds.find(a) === id);
      for (let left = crowd.size; left > most; left--) {
        let best = null;
        const lengths = new Map();
        borders.forEach(({ a, b, length }) => {
          const [one, other] = [Math.min(find(a), find(b)), Math.max(find(a), find(b))];
          if (one !== other) lengths.set(one * count + other, (lengths.get(one * count + other) || 0) + length);
        });
        lengths.forEach((length, key) => {
          const [one, other] = [Math.floor(key / count), key % count];
          const [p, q] = [pieces[one], pieces[other]];
          const cost = (apart(p.around, q.around) ** 2 + 0.3 * apart(p.lab, q.lab) ** 2 + 0.0004) * p.size * q.size / (p.size + q.size) / length;
          if (!best || cost < best.cost) best = { one, other, cost };
        });
        if (!best) break;
        const [p, q] = [pieces[best.one], pieces[best.other]];
        const size = p.size + q.size;
        ["lab", "around"].forEach((key) => { p[key] = p[key].map((value, k) => (value * p.size + q[key][k] * q.size) / size); });
        p.size = size;
        parent[best.other] = best.one;
        borders = borders.filter(({ a, b }) => find(a) !== find(b));
      }
    });
    // 무늬를 따라 들쭉날쭉한 테두리를 둥글린다. 합친 칸끼리의 경계만 옮기고 바깥 윤곽은 지킨다.
    const inCrowd = Uint8Array.from(labels, (label) => { const crowd = members.get(crowds.find(label)); return crowd && crowd.size >= TEXTURE.count ? 1 : 0; });
    const joined = labels.map((label) => find(label));
    const rounded = smoothLabels(joined, w, h, TEXTURE.round, 3);
    return { ...renumber(joined.map((label, pos) => inCrowd[pos] && crowds.find(rounded[pos]) === crowds.find(label) ? rounded[pos] : label)), inCrowd };
  }

  // 경계를 벽(relief)이 가장 높은 등성이로 옮긴다. 면의 속만 남기고 낮은 데서부터 다시 채우면 등성이에서 만난다 (Meyer 의 물 채우기).
  function settleBorders(labels, relief, w, h) {
    const total = w * h;
    const near = (pos) => [pos % w > 0 ? pos - 1 : -1, pos % w < w - 1 ? pos + 1 : -1, pos - w, pos + w < total ? pos + w : -1];
    const depth = new Int32Array(total);
    let edge = [];
    for (let pos = 0; pos < total; pos++) if (near(pos).some((to) => to >= 0 && labels[to] !== labels[pos])) { depth[pos] = 1; edge.push(pos); }
    for (let level = 2; level <= SETTLE + 1; level++) {
      const next = [];
      edge.forEach((pos) => near(pos).forEach((to) => { if (to >= 0 && !depth[to]) { depth[to] = level; next.push(to); } }));
      edge = next;
    }
    const deepest = new Map();
    depth.forEach((value, pos) => { const own = value || SETTLE + 2; if (own > (deepest.get(labels[pos]) || 0)) deepest.set(labels[pos], own); });
    const result = Int32Array.from(labels, (label, pos) => (depth[pos] || SETTLE + 2) >= Math.min(SETTLE + 1, deepest.get(label)) ? label : -1);
    const levels = Array.from({ length: 64 }, () => []);
    const levelOf = (pos) => Math.min(63, Math.floor(relief[pos] * 63));
    const spread = (pos, level) => near(pos).forEach((to) => {
      if (to < 0 || result[to] >= 0) return;
      result[to] = result[pos];
      levels[Math.max(level, levelOf(to))].push(to);
    });
    const seeds = [];
    result.forEach((label, pos) => { if (label >= 0) seeds.push(pos); });
    seeds.forEach((pos) => spread(pos, 0));
    levels.forEach((queue, level) => { for (const pos of queue) spread(pos, level); });
    return result;
  }

  // 합쳐도 그림이 가장 덜 달라지는 이웃부터 합친다. 길게 맞닿은 이웃일수록 먼저 합쳐 경계가 짧고 매끈하게 남는다 (Koepfler 1994).
  //   count    남길 면의 수
  //   minSize  이보다 작은 면은 남기지 않는다.
  //   focus    점마다 얼마나 눈여겨볼 자리인지. 클수록 잘게 남는다.
  function mergeRegions(planes, stepOf, w, h, fine, { count, minSize, focus }) {
    const regions = Array.from({ length: fine.count }, () => ({ size: 0, sum: [0, 0, 0], focus: 0, near: new Map(), version: 0, alive: true }));
    const touch = (p, q, step) => {
      const [a, b] = [fine.labels[p], fine.labels[q]];
      if (a === b) return;
      const border = regions[a].near.get(b) || { length: 0, power: 0 };
      border.length++;
      border.power += stepOf(p, step);
      regions[a].near.set(b, border);
      regions[b].near.set(a, border);
    };
    for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
      const region = regions[fine.labels[pos]];
      region.size++;
      region.focus += focus ? focus[pos] : 1;
      for (let c = 0; c < 3; c++) region.sum[c] += planes[c][pos];
      if (x < w - 1) touch(pos, pos + 1, 1);
      if (y < h - 1) touch(pos, pos + w, w);
    }
    const mean = (region) => region.sum.map((value) => value / region.size);
    const heap = createHeap();
    const propose = (a, b) => {
      const [one, other] = [regions[a], regions[b]];
      const weight = one.size * other.size / (one.size + other.size);
      const gap = apart(mean(one), mean(other));
      const care = (one.focus + other.focus) / (one.size + other.size);
      const least = Math.min(one.size, other.size);
      const { length, power } = one.near.get(b);
      const cost = care * weight * (gap * gap + 0.0002) * (0.2 + Math.min(1.6, power / length / CLEAR_STEP)) / length ** 0.8;
      // 훈장이나 단추처럼 작아도 둘레와 뚜렷이 다르면 서둘러 합치지 않는다.
      const small = gap > VIVID_GAP ? minSize * VIVID_SIZE : minSize;
      heap.push({ cost: least < small ? cost * (least / small) ** 2 * 0.02 : cost, a, b, versions: one.version + other.version });
    };
    regions.forEach((region, a) => region.near.forEach((_, b) => { if (a < b) propose(a, b); }));
    const { parent, find } = createGroups(fine.count);
    let left = fine.count;
    for (let next = heap.pop(); next; next = heap.pop()) {
      const { a, b } = next;
      const [one, other] = [regions[a], regions[b]];
      if (!one.alive || !other.alive || one.version + other.version !== next.versions) continue;
      if (left <= count && Math.min(one.size, other.size) >= minSize * VIVID_SIZE) break;
      other.alive = false;
      parent[b] = a;
      one.size += other.size;
      one.focus += other.focus;
      one.version += other.version + 1;
      for (let c = 0; c < 3; c++) one.sum[c] += other.sum[c];
      one.near.delete(b);
      other.near.forEach((border, c) => {
        if (c === a) return;
        const known = one.near.get(c);
        const joined = known ? { length: known.length + border.length, power: known.power + border.power } : border;
        one.near.set(c, joined);
        regions[c].near.delete(b);
        regions[c].near.set(a, joined);
      });
      one.near.forEach((_, c) => propose(a, c));
      left--;
    }
    return renumber(Int32Array.from(fine.labels, (label) => find(label)));
  }

  // 들쭉날쭉한 경계를 둥글린다. 둘레에서 가장 많은 쪽을 따른다.
  function smoothLabels(labels, w, h, r, passes) {
    const reach = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) reach.push([dx, dy]);
    let current = labels;
    for (let pass = 0; pass < passes; pass++) {
      const next = new Int32Array(current);
      for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
        const own = current[pos];
        if ((x < 1 || current[pos - 1] === own) && (x > w - 2 || current[pos + 1] === own) && (y < 1 || current[pos - w] === own) && (y > h - 2 || current[pos + w] === own)) continue;
        const votes = new Map();
        for (const [dx, dy] of reach) {
          const label = current[Math.max(0, Math.min(h - 1, y + dy)) * w + Math.max(0, Math.min(w - 1, x + dx))];
          votes.set(label, (votes.get(label) || 0) + 1);
        }
        votes.forEach((count, label) => { if (count > (votes.get(next[pos]) || 0)) next[pos] = label; });
      }
      current = next;
    }
    return current;
  }

  // 떨어져 나간 조각에 새 번호를 주고, 너무 작은 조각은 가장 길게 맞닿은 이웃에 붙인다.
  function separate(labels, w, h, minSize) {
    const total = w * h;
    const near = (pos) => {
      const x = pos % w;
      return [x > 0 ? pos - 1 : -1, x < w - 1 ? pos + 1 : -1, pos - w, pos + w < total ? pos + w : -1].filter((at) => at >= 0);
    };
    const result = new Int32Array(total).fill(-1);
    const pieces = [];
    for (let start = 0; start < total; start++) {
      if (result[start] >= 0) continue;
      const members = [start];
      result[start] = pieces.length;
      for (const pos of members) for (const to of near(pos)) if (result[to] < 0 && labels[to] === labels[pos]) {
        result[to] = pieces.length;
        members.push(to);
      }
      pieces.push(members);
    }
    const { parent, find } = createGroups(pieces.length);
    const sizes = pieces.map((members) => members.length);
    pieces.map((_, id) => id).filter((id) => sizes[id] < minSize).sort((a, b) => sizes[a] - sizes[b]).forEach((id) => {
      if (find(id) !== id || sizes[id] >= minSize) return;
      const votes = new Map();
      for (const pos of pieces[id]) for (const to of near(pos)) {
        const other = find(result[to]);
        if (other !== id) votes.set(other, (votes.get(other) || 0) + 1);
      }
      const [best] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
      if (best === undefined) return;
      parent[id] = best;
      sizes[best] += sizes[id];
      if (sizes[best] < minSize) for (const pos of pieces[id]) pieces[best].push(pos);
    });
    return renumber(result.map((id) => find(id)));
  }

  // 면마다의 평균 색. skip 에 표시한 점은 다른 점이 있는 한 세지 않는다.
  function averageColors(planes, labels, count, skip) {
    const sums = Array.from({ length: count }, () => [0, 0, 0, 0]);
    const open = new Uint8Array(count);
    if (skip) labels.forEach((label, pos) => { if (!skip[pos]) open[label] = 1; });
    labels.forEach((label, pos) => {
      if (skip && skip[pos] && open[label]) return;
      const sum = sums[label];
      for (let c = 0; c < 3; c++) sum[c] += planes[c][pos];
      sum[3]++;
    });
    return sums.map(([l, a, b, size]) => ({ lab: [l / size, a / size, b / size], size }));
  }

  // 닮은 색부터 합쳐 limit 가지로 줄인다. 면 순서대로 색(lab)을 돌려준다.
  function limitColors(colors, limit) {
    let mixed = colors.map(({ lab, size }, index) => ({ lab, weight: Math.sqrt(size), members: [index] }));
    for (;;) {
      let best = null;
      for (let i = 0; i < mixed.length; i++) for (let j = i + 1; j < mixed.length; j++) {
        const [p, q] = [mixed[i], mixed[j]];
        const gap = apart(p.lab, q.lab);
        const cost = gap * gap * p.weight * q.weight / (p.weight + q.weight);
        if ((mixed.length > limit || gap < COLOR_GAP) && (!best || cost < best.cost)) best = { p, q, cost };
      }
      if (!best) break;
      const { p, q } = best;
      const weight = p.weight + q.weight;
      const joined = { lab: p.lab.map((value, k) => (value * p.weight + q.lab[k] * q.weight) / weight), weight, members: [...p.members, ...q.members] };
      mixed = [...mixed.filter((item) => item !== p && item !== q), joined];
    }
    const result = [];
    mixed.forEach(({ lab, members }) => members.forEach((index) => { result[index] = lab; }));
    return result;
  }

  // 가운데 있고 둘레와 색이 다른 것이 주인공이다. 그 자리를 더 잘게 남긴다.
  function findFocus(planes, w, h) {
    const rim = planes.map((plane) => {
      let [sum, n] = [0, 0];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < w * 0.06 || y < h * 0.05 || x >= w * 0.94) { sum += plane[y * w + x]; n++; }
      return sum / n;
    });
    return Float32Array.from({ length: w * h }, (_, i) => {
      const [x, y] = [i % w / w, Math.floor(i / w) / h];
      const center = Math.exp(-(((x - 0.5) / 0.32) ** 2 + ((y - 0.42) / 0.32) ** 2));
      return 0.5 + center * (0.7 + Math.min(1, apart(planes.map((plane) => plane[i]), rim) * 3) * 0.6);
    });
  }

  // 색을 정한 뒤 색이 같은 이웃은 한 면이 된다. 같은 번호 사이의 선은 칠할 때 군더더기일 뿐이다.
  function joinSameColors(labels, w, h, colors, minSize) {
    const names = new Map(colors.map((lab) => [lab, 0]));
    [...names.keys()].forEach((lab, index) => names.set(lab, index));
    const kinds = [...names.keys()];
    const { labels: joined, count } = separate(labels.map((label) => names.get(colors[label])), w, h, minSize);
    const lab = [];
    joined.forEach((label, pos) => { (lab[label] = lab[label] || new Map()).set(names.get(colors[labels[pos]]), (lab[label].get(names.get(colors[labels[pos]])) || 0) + 1); });
    return { labels: joined, count, colors: lab.map((votes) => kinds[[...votes].sort((a, b) => b[1] - a[1])[0][0]]) };
  }

  // 펜 선으로 갈린 자리마다 번호를 매긴다. 선 위의 점은 -1이다. ink 는 도안 크기, 돌려주는 번호는 w×h 격자
  function readEnclosed(ink, width, height, w, h) {
    const labels = new Int32Array(width * height).fill(-1);
    let count = 0;
    for (let start = 0; start < ink.length; start++) {
      if (labels[start] >= 0 || ink[start] > 0) continue;
      const members = [start];
      labels[start] = count;
      for (const pos of members) {
        const x = pos % width;
        for (const to of [x > 0 ? pos - 1 : -1, x < width - 1 ? pos + 1 : -1, pos - width, pos + width]) if (to >= 0 && to < ink.length && labels[to] < 0 && ink[to] <= 0) {
          labels[to] = count;
          members.push(to);
        }
      }
      count++;
    }
    const small = Int32Array.from({ length: w * h }, (_, pos) => labels[Math.floor((Math.floor(pos / w) + 0.5) * height / h) * width + Math.floor((pos % w + 0.5) * width / w)]);
    return { labels: small, count };
  }

  // value(1 또는 0)인 자리를 steps 만큼 넓힌다.
  function grow(mask, w, h, steps, value) {
    let current = mask;
    for (let step = 0; step < steps; step++) current = current.map((own, i) => {
      if (own === value) return own;
      const x = i % w;
      const isNear = x > 0 && current[i - 1] === value || x < w - 1 && current[i + 1] === value || i >= w && current[i - w] === value || i + w < current.length && current[i + w] === value;
      return isNear ? value : own;
    });
    return current;
  }

  // 번호가 없는(-1) 점을 가장 가까운 번호로 채운다.
  function fillGaps(labels, w, h) {
    const result = Int32Array.from(labels);
    const queue = [];
    result.forEach((label, pos) => { if (label >= 0) queue.push(pos); });
    for (const pos of queue) for (const to of [pos % w > 0 ? pos - 1 : -1, pos % w < w - 1 ? pos + 1 : -1, pos - w, pos + w]) if (to >= 0 && to < result.length && result[to] < 0) {
      result[to] = result[pos];
      queue.push(to);
    }
    return result;
  }

  // 면마다 절반 넘게 덮은 얼굴 칸의 번호. 없으면 0
  function readParts({ labels, count }, parts) {
    const votes = Array.from({ length: count }, () => new Map());
    labels.forEach((label, pos) => votes[label].set(parts[pos], (votes[label].get(parts[pos]) || 0) + 1));
    return votes.map((list) => [...list].sort((p, q) => q[1] - p[1])[0][0]);
  }

  // 사진에서 한 번만 읽으면 되는 것: 펜 선과 고르게 편 색. 칸 크기나 도안 모양만 바꿔 다시 그릴 때는 바로 앞의 것을 쓴다.
  // 받은 쪽에서 고쳐 쓰므로 늘 새로 베껴 준다.
  let last = null;
  function readPhoto(rgba, width, height, w, h) {
    if (!last || last.rgba.length !== rgba.length || last.w !== w || last.rgba.some((value, i) => value !== rgba[i])) {
      const { field: ink, isDrawn } = root.Pen.draw({ rgba, width, height });
      const source = readPlanes(rgba, width, height, w, h);
      const tone = Float32Array.from(source[0]);
      stretch(source);
      const near = flatten(source, w, h, 2);
      const flat = [3, 2].reduce((planes, r) => flatten(planes, w, h, r), near);
      last = { rgba: rgba.slice(), w, ink, isDrawn, source, tone, near, flat, color: brighten(flat) };
    }
    const copy = (planes) => planes.map((plane) => plane.slice());
    return { ...last, ink: last.ink.slice(), near: copy(last.near), flat: copy(last.flat), color: copy(last.color) };
  }

  // 사진 → { labels, count, colors, planes, clearness, whole, ink, isDrawn, faces, touches }. 면은 w×h 격자에 번호로 적힌다.
  //   clear    칸으로 남길 경계의 또렷함. 클수록 물건의 윤곽만 남는다.
  //   clearness(면, 면)  두 면이 맞닿은 데서 색이 뛰는 정도. 물건의 윤곽은 크고 둥근 명암은 작다.
  //   isPlain  색을 칠하지 않은 선 그림인지
  //   whole    유리 조각으로 가르지 않을 면
  //   ink      펜 선의 세기 (width×height, 0보다 크면 먹)
  //   touches  눈동자처럼 펜 선으로 둘러싸인 작은 자리의 색 [{ mask, color }]
  //   isDrawn  이미 검은 외곽선이 있는 그림인지. 그런 그림은 원래 선이 곧 칸의 경계다.
  //   faces    얼굴로 볼 자리 [{ x, y, size }] (0~1). 비워 두면 알아서 찾는다. 돌려주는 것도 같은 꼴이다.
  function fromPhoto({ rgba, width, height, w, h, count, minSize, limit, clear, faces: wanted }) {
    const { Faces } = root;
    const { ink, isDrawn, source, tone, near, flat, color } = readPhoto(rgba, width, height, w, h);
    const least = Math.round(minSize * VIVID_SIZE);
    const face = isDrawn ? { parts: new Int32Array(w * h), colors: [], lines: null, spots: [], touches: [], soft: new Set() } : Faces.readFaces({ rgba, width, height }, { color, near, flat, tone }, w, h, { least, wanted });
    const weave = face.spots.length > 0 ? findWeave(source, w, h, face.spots) : null;
    if (weave) [near, flat, color].forEach((planes) => calmWeave(planes, weave, w, h));
    const cells = mapCells(width, height, w, h);
    const wall = new Float32Array(w * h);
    ink.forEach((value, i) => {
      const cell = cells[i];
      if (face.parts[cell]) ink[i] = face.lines[i];
      else if (weave && weave[cell] > 0.5) ink[i] = -1;
      else if (value > 0) wall[cell] = Math.max(wall[cell], Math.min(1, 0.35 + value / 0.02));
    });
    let regions;
    let nearInk = null;
    // 펜 선은 그 자체로 칸막이다. 처음 합칠 때만 벽으로 치고, 남길 경계를 고를 때는 색만 본다.
    const stepOf = createStep(near, new Float32Array(w * h), w, h);
    const merged = mergeRegions(flat, createStep(near, wall, w, h), w, h, splitFine(flat, w, h), { count, minSize, focus: findFocus(flat, w, h) });
    const clean = dropWeak(merged, flat, stepOf, w, h, { clear, crumb: minSize * CRUMB });
    const firm = isDrawn ? clean : joinTexture(clean, flat, w, h, minSize);
    if (isDrawn) {
      // 선 안은 통째로 한 칸이다. 선 없이 색만 또렷이 갈린 자리는 색을 따라 나눈다.
      const enclosed = readEnclosed(ink, width, height, w, h).labels;
      nearInk = grow(enclosed.map((label) => label < 0 ? 1 : 0), w, h, 3, 1);
      const filled = fillGaps(enclosed, w, h);
      const inner = fillGaps(firm.labels.map((label, pos) => nearInk[pos] ? -1 : label), w, h);
      const pieces = renumber(filled.map((label, pos) => label * firm.count + inner[pos]));
      const stepInside = (pos, step) => filled[pos] !== filled[pos + step] ? 9 : nearInk[pos] || nearInk[pos + step] ? 0 : stepOf(pos, step);
      const { labels } = dropWeak(pieces, flat, stepInside, w, h, { clear: 0.09 }, { step: 1, gap: 0.12 });
      regions = separate(labels, w, h, least);
    } else {
      const relief = Float32Array.from(wall, (value, pos) => Math.min(1, value * 0.6 + (pos % w < w - 1 && pos + w < w * h ? Math.hypot(...[1, w].map((step) => Math.hypot(...near.map((plane) => plane[pos + step] - plane[pos])))) / 0.12 : 0)) * (firm.inCrowd[pos] ? 0.15 : 1));
      const settled = smoothLabels(settleBorders(firm.labels, relief, w, h), w, h, 2, 1);
      // 얼굴의 칸은 따로 정해 둔 모양 그대로 얹는다.
      regions = separate(settled.map((label, pos) => face.parts[pos] ? firm.count + face.parts[pos] : label), w, h, least);
    }
    const averages = averageColors(color, regions.labels, regions.count, nearInk);
    const mixed = limitColors(averages.map(({ lab, size }) => ({ size, lab: enrich(lab) })), limit);
    const partOf = readParts(regions, face.parts);
    const colors = mixed.map((lab, label) => partOf[label] ? face.colors[partOf[label] - 1] : lab);
    const joined = isDrawn ? { ...regions, colors } : joinAlike(regions, colors, stepOf, w, h);
    const borders = readBorders(joined.labels, joined.count, stepOf, w, h);
    const partAt = readParts(joined, face.parts);
    const clearness = (one, other) => {
      const { step } = borders.get(Math.min(one, other) * joined.count + Math.max(one, other)) || { step: 0 };
      return face.soft.has(partAt[one]) || face.soft.has(partAt[other]) ? Math.min(step, SOFT_STEP) : step;
    };
    const whole = new Set(partAt.flatMap((part, label) => part ? [label] : []));
    return { ...joined, planes: color, clearness, whole, ink, isDrawn, isPlain: isDrawn && colors.every(([, a, b]) => Math.hypot(a, b) < PLAIN), faces: face.spots, touches: face.touches };
  }

  root.Regions = { fromPhoto, joinSameColors, brighten, separate, grow, mapCells, averageColors, limitColors, toLab, toRgb, toHex, apart };
})(typeof window === "undefined" ? self : window);
