// 사진에서 펜 선을 긋는다. 화면(DOM)을 모르는 순수 계산이라 워커와 node 시험에서 그대로 돈다.
//
//   1. 자리마다 무늬가 흐르는 방향을 읽는다 (구조 텐서).
//   2. 흐름을 가로질러 어두운 골과 경계를 찾고, 흐름을 따라 이어 붙여 한 획으로 만든다
//      (Kang, Lee, Chui 2007 의 Coherent Line Drawing).
//   3. 원래 있던 외곽선이나 눈동자처럼 가늘고 검은 것은 그 굵기 그대로 먹으로 남긴다.
//
// 돌려주는 값은 점마다의 세기다. 0보다 크면 먹이고, 0인 자리를 이으면 매끈한 선의 테두리가 된다.
(function(root) {
  // 흐름을 읽을 때 둘레를 섞는 폭
  const FLOW = 3.2;
  // 밝기가 이보다 덜 변하는 자리는 선이 없는 빈 곳이다.
  const CALM = 0.0006;
  // 획의 가는 폭과 둘레의 폭
  const STROKE = { thin: 1.15, wide: 1.9 };
  // 획을 따라 앞뒤로 이어 보는 걸음과 그 무게가 줄어드는 폭
  const FOLLOW = { steps: 11, fade: 5 };
  // 획으로 볼 세기. 이보다 약해도 센 획에 이어져 있으면(weak) 남긴다.
  const INK = { strong: 0.02, weak: 0.0105 };
  // 가늘고 검은 것으로 볼 반지름(px)과, 둘레보다 어두운 비율
  const BLACK = { radius: 7, drop: 0.24, share: 0.62 };

  // 선으로 그린 그림인지 보는 기준: 선이 차지하는 넓이(ink), 선에서 떨어질 거리(away)와 그러고도 남아야 할 넓이(open),
  // 고르다고 볼 밝기 차이(step)와 그 비율(flat)
  const DRAWN = { ink: [0.012, 0.3], away: 5, open: 0.3, step: 0.012, flat: 0.93 };
  // 그린 그림에서 새까맣게 칠한 눈동자와 코는 선보다 넓어도 먹이다. 둘레보다 이만큼(drop) 어둡고 이 밝기(light)보다 검어야 한다.
  const PUPIL = { radius: 22, drop: 0.4, light: 0.46 };
  // 옅은 연필 선은 숲이나 잔디의 결과 헷갈리기 쉬워 더 까다롭게 본다.
  const PENCIL = { drop: 0.07, share: 0.9, ink: [0.008, 0.09], away: 5, open: 0.6, step: 0.012, flat: 0.97 };

  // 이보다 넓은 흐림은 네모난 평균으로 갈음한다.
  const WIDE = 3;

  const toLight = (rgba, i) => Math.cbrt((rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) / 255);

  // 가로로 한 번, 세로로 한 번 흐린다. 양옆의 무게가 같으므로 짝지어 더하고, 세로는 한 줄씩 통째로 더해 메모리를 차례로 읽는다.
  function blur(plane, w, h, sigma) {
    if (sigma >= WIDE) return blurWide(plane, w, h, sigma);
    const r = Math.ceil(sigma * 2.5);
    const bell = Array.from({ length: r + 1 }, (_, d) => Math.exp(-(d * d) / (2 * sigma * sigma)));
    const total = bell.reduce((sum, value) => sum + value * 2, -bell[0]);
    const kernel = Float64Array.from(bell, (value) => value / total);
    const across = new Float32Array(w * h);
    // 줄의 양 끝을 r 만큼 늘려 두면 가장자리인지 묻지 않아도 된다.
    const line = new Float64Array(w + r * 2);
    for (let y = 0; y < h; y++) {
      const start = y * w;
      for (let x = 0; x < w; x++) line[x + r] = plane[start + x];
      line.fill(plane[start], 0, r).fill(plane[start + w - 1], w + r);
      for (let x = 0; x < w; x++) {
        let value = kernel[0] * line[x + r];
        for (let d = 1; d <= r; d++) value += kernel[d] * (line[x + r - d] + line[x + r + d]);
        across[start + x] = value;
      }
    }
    const next = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const start = y * w;
      for (let x = 0; x < w; x++) next[start + x] = kernel[0] * across[start + x];
      for (let d = 1; d <= r; d++) {
        const [above, below] = [Math.max(0, y - d) * w, Math.min(h - 1, y + d) * w];
        const weight = kernel[d];
        for (let x = 0; x < w; x++) next[start + x] += weight * (across[above + x] + across[below + x]);
      }
    }
    return next;
  }

  // 넓게 흐릴 때는 네모난 평균을 세 번 겹친다. 종 모양과 거의 같고, 앞의 합에서 하나를 더하고 빼기만 하므로 아무리 넓어도 걸리는 시간이 같다.
  function blurWide(plane, w, h, sigma) {
    const reach = Math.sqrt(sigma * sigma * 4 + 1);
    const odd = Math.floor((reach - 1) / 2);
    const more = Math.round((sigma * sigma * 12 - 3 * (odd * 2 + 1) ** 2) / (8 * odd + 8));
    const radii = [0, 1, 2].map((k) => k < 3 - more ? odd : odd + 1);
    let [now, next] = [Float32Array.from(plane), new Float32Array(w * h)];
    radii.forEach((r) => {
      for (let y = 0; y < h; y++) {
        const [start, end] = [y * w, y * w + w - 1];
        let sum = now[start] * r;
        for (let x = 0; x < r; x++) sum += now[Math.min(end, start + x)];
        for (let x = 0; x < w; x++) {
          sum += now[Math.min(end, start + x + r)];
          next[start + x] = sum / (r * 2 + 1);
          sum -= now[Math.max(start, start + x - r)];
        }
      }
      [now, next] = [next, now];
    });
    const sums = new Float64Array(w);
    radii.forEach((r) => {
      const row = (y) => Math.min(h - 1, Math.max(0, y)) * w;
      for (let x = 0; x < w; x++) sums[x] = now[x] * r;
      for (let y = 0; y < r; y++) for (let x = 0, at = row(y); x < w; x++) sums[x] += now[at + x];
      for (let y = 0; y < h; y++) {
        const [start, enter, leave] = [y * w, row(y + r), row(y - r)];
        for (let x = 0; x < w; x++) {
          sums[x] += now[enter + x];
          next[start + x] = sums[x] / (r * 2 + 1);
          sums[x] -= now[leave + x];
        }
      }
      [now, next] = [next, now];
    });
    return now;
  }

  // 점마다 둘레 r 안의 가장 큰 값(sign 1) 또는 작은 값(sign -1)
  function reach(plane, w, h, r, sign) {
    const pass = (source, step, line, length, lines) => {
      const next = new Float32Array(source.length);
      const queue = new Int32Array(length);
      for (let k = 0; k < lines; k++) {
        const read = (i) => source[k * line + i * step] * sign;
        let [head, tail] = [0, 0];
        for (let i = 0; i < length + r; i++) {
          if (i < length) {
            while (tail > head && read(queue[tail - 1]) <= read(i)) tail--;
            queue[tail++] = i;
          }
          if (i < r) continue;
          while (queue[head] < i - r * 2) head++;
          next[k * line + (i - r) * step] = read(queue[head]) * sign;
        }
      }
      return next;
    };
    return pass(pass(plane, 1, w, w, h), w, 1, h, w);
  }

  // 무늬가 흐르는 방향(경계와 나란한 쪽). 빈 곳은 0, 0 이다.
  function readFlow(light, w, h) {
    const [xx, xy, yy] = [0, 1, 2].map(() => new Float32Array(w * h));
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const [a, b, c, d] = [light[i - w - 1], light[i - w + 1], light[i + w - 1], light[i + w + 1]];
      const gx = b + d - a - c + 2 * (light[i + 1] - light[i - 1]);
      const gy = c + d - a - b + 2 * (light[i + w] - light[i - w]);
      xx[i] = gx * gx;
      xy[i] = gx * gy;
      yy[i] = gy * gy;
    }
    const [E, F, G] = [xx, xy, yy].map((plane) => blur(plane, w, h, FLOW));
    const [tx, ty] = [new Float32Array(w * h), new Float32Array(w * h)];
    for (let i = 0; i < w * h; i++) {
      if (E[i] + G[i] < CALM) continue;
      const angle = 0.5 * Math.atan2(2 * F[i], E[i] - G[i]) + Math.PI / 2;
      tx[i] = Math.cos(angle);
      ty[i] = Math.sin(angle);
    }
    return { tx, ty };
  }

  // 흐름을 가로질러 밝기를 재고 흐름을 따라 모은다. 둘레보다 어두운 획일수록 크다.
  function followStrokes(light, { tx, ty }, w, h) {
    const read = (plane, x, y) => {
      const cx = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x;
      const cy = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
      const l = cx | 0;
      const t = cy | 0;
      const fx = cx - l;
      const fy = cy - t;
      const i = t * w + l;
      return (plane[i] * (1 - fx) + plane[i + 1] * fx) * (1 - fy) + (plane[i + w] * (1 - fx) + plane[i + w + 1] * fx) * fy;
    };
    const r = Math.ceil(STROKE.wide * 2.4);
    const bell = (sigma) => {
      const list = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
      const sum = list.reduce((a, b) => a + b);
      return list.map((value) => value / sum);
    };
    const [thin, wide] = [bell(STROKE.thin), bell(STROKE.wide)];
    const across = Float32Array.from(thin, (value, k) => wide[k] - value);
    const cut = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (tx[i] === 0 && ty[i] === 0) continue;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += across[k + r] * read(light, x - ty[i] * k, y + tx[i] * k);
      cut[i] = sum;
    }
    const output = new Float32Array(w * h);
    const fade = Float32Array.from({ length: FOLLOW.steps + 1 }, (_, k) => Math.exp(-(k * k) / (2 * FOLLOW.fade * FOLLOW.fade)));
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (tx[i] === 0 && ty[i] === 0) continue;
      let sum = cut[i];
      let weight = 1;
      for (let side = -1; side <= 1; side += 2) {
        let px = x;
        let py = y;
        let dx = tx[i] * side;
        let dy = ty[i] * side;
        for (let k = 1; k <= FOLLOW.steps; k++) {
          px += dx;
          py += dy;
          if (px < 0 || py < 0 || px > w - 1 || py > h - 1) break;
          const at = Math.round(py) * w + Math.round(px);
          const turn = tx[at] * dx + ty[at] * dy < 0 ? -1 : 1;
          if (tx[at] === 0 && ty[at] === 0) break;
          dx = tx[at] * turn;
          dy = ty[at] * turn;
          sum += cut[at] * fade[k];
          weight += fade[k];
        }
      }
      output[i] = sum / weight;
    }
    return output;
  }

  // 센 획에 이어진 자리만 남긴다. 외딴 약한 점은 결일 뿐이다.
  //   strong  한 획에서 가장 센 자리가 넘어야 할 값
  //   least   한 획의 세기를 모두 더한 값, size  한 획의 점 수
  function keepLinked(field, w, h, { strong, least = 0, size = 0 }) {
    const seen = new Uint8Array(w * h);
    for (let start = 0; start < field.length; start++) {
      if (seen[start] || field[start] <= 0) continue;
      const members = [start];
      seen[start] = 1;
      let [top, total] = [0, 0];
      for (const i of members) {
        top = Math.max(top, field[i]);
        total += field[i];
        const x = i % w;
        for (const to of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w < field.length ? i + w : -1]) if (to >= 0 && !seen[to] && field[to] > 0) {
          seen[to] = 1;
          members.push(to);
        }
      }
      if (top < strong || total < least || members.length < size) for (const i of members) field[i] = -0.01;
    }
    return field;
  }

  // 이미 선으로 그린 그림인지. 검은 선이 넉넉하고, 선을 뺀 나머지는 거의 고르다.
  function isLineArt(light, black, w, h, rule) {
    let count = 0;
    black.forEach((value) => { if (value > 0) count++; });
    const share = count / black.length;
    if (share < rule.ink[0] || share > rule.ink[1]) return false;
    const covered = reach(black, w, h, rule.away, 1);
    let [flat, open, all] = [0, 0, 0];
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) {
      const i = y * w + x;
      all++;
      if (covered[i] > 0) continue;
      open++;
      if (Math.abs(light[i + 1] - light[i - 1]) + Math.abs(light[i + w] - light[i - w]) < rule.step) flat++;
    }
    return open / all > rule.open && flat / open > rule.flat;
  }

  // 돌려주는 것: { field 점마다의 세기, isDrawn 이미 선으로 그린 그림인지 }
  //   least  획 하나의 세기를 모두 더한 값. 클수록 굵직한 획만 남는다.
  function draw({ rgba, width: w, height: h, least = 1.1 }) {
    const light = blur(Float32Array.from({ length: w * h }, (_, i) => toLight(rgba, i)), w, h, 0.9);
    // 가늘고 검은 것: 둘레의 밝은 빛으로 메웠을 때 크게 밝아지는 자리
    const close = (radius) => reach(reach(light, w, h, radius, 1), w, h, radius, -1);
    const closed = close(BLACK.radius);
    const readBlack = ({ drop, share }) => light.map((value, i) => Math.min(closed[i] - value - drop, closed[i] * share - value) * 0.25);
    const black = readBlack(BLACK);
    // 먹선이 없으면 옅은 연필 선으로 그린 그림인지도 본다.
    const [drawn] = [[black, DRAWN], [readBlack(PENCIL), PENCIL]].filter(([lines, rule]) => isLineArt(light, lines, w, h, rule)).map(([lines]) => lines);
    // 선으로 그린 그림은 원래 선만 쓴다. 색이 갈리는 자리에 선을 덧긋지 않는다.
    const field = drawn || followStrokes(light, readFlow(light, w, h), w, h).map((value, i) => Math.max(value - INK.weak, black[i]));
    const isDrawn = Boolean(drawn);
    if (isDrawn) {
      const around = close(PUPIL.radius);
      light.forEach((value, i) => { field[i] = Math.max(field[i], Math.min(around[i] - value - PUPIL.drop, PUPIL.light - value) * 0.25); });
    }
    return { field: keepLinked(field, w, h, isDrawn ? { strong: 0.004, size: 10 } : { strong: INK.strong - INK.weak, least }), isDrawn };
  }

  root.Pen = { draw, blur, keepLinked };
})(typeof window === "undefined" ? self : window);
