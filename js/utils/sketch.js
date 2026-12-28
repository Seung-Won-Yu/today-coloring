// 사진이나 그림 한 장을 색칠 도안으로 바꾼다. 화면(DOM)을 모르는 순수 계산이라 워커와 node 시험에서 그대로 돈다.
//
//   사진   비슷한 색끼리 묶어 칸을 먼저 만들고, 칸과 칸 사이에 선을 긋는다. 그래서 선이 끊기는 일이 없다.
//          눈매나 머리카락처럼 칸으로 나눌 수 없는 곳은 결을 따라 흐르는 가는 선으로 얹는다.
//   선 그림 종이의 그늘을 걷어 내고 선만 또렷하게 남긴다.
//
// 결과는 흰 바탕에 검은 선만 있는 그림이고, 칸은 PaintEngine.readLineArt 가 다시 읽는다.
(function(root) {
  // 사진을 단순하게 만드는 정도: 나타낼 색 수, 남길 칸 수, 가장 작은 칸, 붓의 폭, 경계를 둥글리는 폭
  const PHOTO_STEPS = {
    large: { colors: 10, cells: 60, smallest: 260, reach: 7, round: 5 },
    medium: { colors: 14, cells: 130, smallest: 110, reach: 4, round: 4 },
    small: { colors: 18, cells: 260, smallest: 60, reach: 3, round: 3 }
  };
  // 색 덩어리로 처음 나눌 때 이보다 작은 조각은 이웃에 붙인다.
  const FIRST_PIECE = 40;
  // 칸으로 나눌 수 없는 가는 선을 남기는 기준: 길이, 길이에 견준 굵기, 짧아도 남길 만큼 또렷한 세기
  const STROKE_MIN_LENGTH = 60;
  const STROKE_MAX_WIDTH = 9;
  const STROKE_CLEAR_DEPTH = 42;
  // 선 그림에서 종이보다 이만큼(0~1) 어두우면 선으로 보기 시작하고, 다음 값부터 완전한 선이다.
  const INK_RANGES = { bold: [0.3, 0.52], normal: [0.14, 0.36], faint: [0.05, 0.2] };
  const THIN_DARK_RADIUS = 3;
  // 경계의 색 차이는 이만큼 떨어진 두 점에서 잰다. 초점이 흐린 경계도 놓치지 않는다.
  const STEP_REACH = 2;
  // 경계선의 굵기. 양쪽 색이 많이 다를수록 굵다.
  const LINE_WIDTH = [1.15, 2.5];
  const PALETTE_SIZE = 8;
  const MIN_COLOR_GAP = 6;

  // ── 색 ──

  const LINEAR = new Float32Array(256);
  for (let i = 0; i < 256; i++) LINEAR[i] = i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4;
  const cubeRoot = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;

  function toLab(r, g, b) {
    const [lr, lg, lb] = [LINEAR[r], LINEAR[g], LINEAR[b]];
    const x = cubeRoot((lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047);
    const y = cubeRoot(lr * 0.2126 + lg * 0.7152 + lb * 0.0722);
    const z = cubeRoot((lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }

  function toHex([L, a, b]) {
    const fy = (L + 16) / 116;
    const back = (t) => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;
    const [x, y, z] = [back(fy + a / 500) * 0.95047, back(fy), back(fy - b / 200) * 1.08883];
    return "#" + [x * 3.2406 - y * 1.5372 - z * 0.4986, -x * 0.9689 + y * 1.8758 + z * 0.0415, x * 0.0557 - y * 0.204 + z * 1.057].map((value) => {
      const c = value <= 0.0031308 ? 12.92 * value : 1.055 * Math.max(value, 0) ** (1 / 2.4) - 0.055;
      return Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16).padStart(2, "0");
    }).join("").toUpperCase();
  }

  const smoothstep = (from, to, value) => {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  // ── 면 다루기 ──

  // 가로세로를 반으로 줄이며 Lab 으로 바꾼다.
  function readHalf(rgba, width, height) {
    const w = width >> 1;
    const h = height >> 1;
    const planes = [0, 1, 2].map(() => new Float32Array(w * h));
    for (let y = 0, pos = 0; y < h; y++) {
      for (let x = 0; x < w; x++, pos++) {
        const a = (y * 2 * width + x * 2) * 4;
        const b = a + width * 4;
        const mean = (c) => rgba[a + c] + rgba[a + 4 + c] + rgba[b + c] + rgba[b + 4 + c] >> 2;
        const lab = toLab(mean(0), mean(1), mean(2));
        for (let c = 0; c < 3; c++) planes[c][pos] = lab[c];
      }
    }
    return { w, h, planes };
  }

  // 반지름 r 안의 가장 큰 값(sign 1)이나 가장 작은 값(sign -1). 가로와 세로로 나눠 잰다.
  function spread(source, w, h, r, sign) {
    const pass = (input, length, lines, step, lineStep) => {
      const output = new Float32Array(input.length);
      for (let line = 0; line < lines; line++) {
        for (let i = 0; i < length; i++) {
          let best = -Infinity;
          for (let k = Math.max(0, i - r); k <= Math.min(length - 1, i + r); k++) best = Math.max(best, sign * input[line * lineStep + k * step]);
          output[line * lineStep + i * step] = sign * best;
        }
      }
      return output;
    };
    return pass(pass(source, w, h, 1, w), h, w, w, 1);
  }

  function blur(source, w, h, sigma) {
    const r = Math.ceil(sigma * 2.5);
    const kernel = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
    const sum = kernel.reduce((a, b) => a + b);
    const pass = (input, length, lines, step, lineStep) => {
      const output = new Float32Array(input.length);
      for (let line = 0; line < lines; line++) {
        for (let i = 0; i < length; i++) {
          let value = 0;
          for (let k = -r; k <= r; k++) value += kernel[k + r] * input[line * lineStep + Math.max(0, Math.min(length - 1, i + k)) * step];
          output[line * lineStep + i * step] = value / sum;
        }
      }
      return output;
    };
    return pass(pass(source, w, h, 1, w), h, w, w, 1);
  }

  // 경계는 두고 자잘한 결만 고르게 한다 (Gastal & Oliveira 2011, Domain Transform 의 재귀 필터).
  function flatten({ w, h, planes }, spatial, range) {
    const total = w * h;
    const across = new Float32Array(total);
    const down = new Float32Array(total);
    const gap = (p, q) => 1 + spatial / range * planes.reduce((sum, plane) => sum + Math.abs(plane[p] - plane[q]), 0);
    for (let y = 0, pos = 0; y < h; y++) {
      for (let x = 0; x < w; x++, pos++) {
        if (x > 0) across[pos] = gap(pos, pos - 1);
        if (y > 0) down[pos] = gap(pos, pos - w);
      }
    }
    const output = planes.map((plane) => Float32Array.from(plane));
    const PASSES = 3;
    for (let pass = 0; pass < PASSES; pass++) {
      const sigma = spatial * Math.sqrt(3) * 2 ** (PASSES - pass - 1) / Math.sqrt(4 ** PASSES - 1);
      const base = Math.exp(-Math.SQRT2 / sigma);
      const weightAcross = across.map((d) => base ** d);
      const weightDown = down.map((d) => base ** d);
      for (const plane of output) {
        for (let y = 0; y < h; y++) {
          for (let x = 1, pos = y * w + 1; x < w; x++, pos++) plane[pos] += weightAcross[pos] * (plane[pos - 1] - plane[pos]);
          for (let x = w - 2, pos = y * w + w - 2; x >= 0; x--, pos--) plane[pos] += weightAcross[pos + 1] * (plane[pos + 1] - plane[pos]);
        }
        for (let pos = w; pos < total; pos++) plane[pos] += weightDown[pos] * (plane[pos - w] - plane[pos]);
        for (let pos = total - w - 1; pos >= 0; pos--) plane[pos] += weightDown[pos + w] * (plane[pos + w] - plane[pos]);
      }
    }
    return { w, h, planes: output };
  }

  // ── 칸 나누기 ──

  function createGroups(count) {
    const parent = Int32Array.from({ length: count }, (_, i) => i);
    const find = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    return { parent, find };
  }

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

  // 합쳐도 그림이 가장 덜 달라지는 이웃부터 합쳐 정한 칸 수까지 줄인다.
  // 하늘처럼 서서히 변하는 곳은 경계의 색 차이가 작아 먼저 합쳐진다.
  function mergeRegions({ w, h, planes }, { labels, count }, target) {
    const regions = Array.from({ length: count }, () => ({ size: 0, sum: [0, 0, 0], near: new Map(), version: 0, alive: true }));
    const touch = (p, q, before, after) => {
      const a = labels[p];
      const b = labels[q];
      if (a === b) return;
      const step = Math.hypot(planes[0][before] - planes[0][after], planes[1][before] - planes[1][after], planes[2][before] - planes[2][after]);
      [[a, b], [b, a]].forEach(([one, other]) => {
        const border = regions[one].near.get(other) || { length: 0, step: 0 };
        border.length++;
        border.step += step;
        regions[one].near.set(other, border);
      });
    };
    for (let y = 0, pos = 0; y < h; y++) {
      for (let x = 0; x < w; x++, pos++) {
        const region = regions[labels[pos]];
        region.size++;
        for (let c = 0; c < 3; c++) region.sum[c] += planes[c][pos];
        if (x < w - 1) touch(pos, pos + 1, pos - Math.min(x, STEP_REACH), pos + Math.min(w - 1 - x, STEP_REACH + 1));
        if (y < h - 1) touch(pos, pos + w, pos - Math.min(y, STEP_REACH) * w, pos + Math.min(h - 1 - y, STEP_REACH + 1) * w);
      }
    }
    const mean = (region) => region.sum.map((value) => value / region.size);
    const heap = createHeap();
    const propose = (a, b) => {
      const [one, other] = [regions[a], regions[b]];
      const border = one.near.get(b);
      const [p, q] = [mean(one), mean(other)];
      const distance = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
      const weight = one.size * other.size / (one.size + other.size);
      const step = border.step / border.length;
      const sharp = 0.25 + (step / 14) ** 1.5;
      // 길게 맞닿은 이웃일수록 먼저 합쳐 가늘고 긴 조각을 없앤다.
      const contact = border.length / Math.sqrt(Math.min(one.size, other.size));
      heap.push({ cost: weight ** 0.8 * (distance + 6) * sharp / (0.5 + contact), a, b, versions: one.version + other.version });
    };
    regions.forEach((region, a) => region.near.forEach((_, b) => { if (a < b) propose(a, b); }));
    const { parent, find } = createGroups(count);
    let left = count;
    for (let next = heap.pop(); next; next = heap.pop()) {
      const { a, b } = next;
      const [one, other] = [regions[a], regions[b]];
      if (!one.alive || !other.alive || one.version + other.version !== next.versions) continue;
      if (left <= target) break;
      other.alive = false;
      parent[b] = a;
      one.size += other.size;
      one.version += other.version + 1;
      for (let c = 0; c < 3; c++) one.sum[c] += other.sum[c];
      one.near.delete(b);
      other.near.forEach((border, c) => {
        if (c === a) return;
        const known = one.near.get(c);
        const joined = known ? { length: known.length + border.length, step: known.step + border.step } : border;
        one.near.set(c, joined);
        regions[c].near.delete(b);
        regions[c].near.set(a, joined);
      });
      one.near.forEach((_, c) => propose(a, c));
      left--;
    }
    return labels.map((label) => find(label));
  }

  // 들쭉날쭉한 경계를 둥글린다. 둘레에서 가장 많은 쪽을 따른다.
  function smoothLabels(labels, w, h, r, passes) {
    let current = labels;
    const reach = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) reach.push([dx, dy]);
    for (let pass = 0; pass < passes; pass++) {
      const next = new Int32Array(current);
      for (let y = 0, pos = 0; y < h; y++) {
        for (let x = 0; x < w; x++, pos++) {
          const own = current[pos];
          if ((x < r || current[pos - r] === own) && (x >= w - r || current[pos + r] === own) && (y < r || current[pos - r * w] === own) && (y >= h - r || current[pos + r * w] === own)) continue;
          const votes = new Map();
          for (const [dx, dy] of reach) {
            const label = current[Math.max(0, Math.min(h - 1, y + dy)) * w + Math.max(0, Math.min(w - 1, x + dx))];
            votes.set(label, (votes.get(label) || 0) + 1);
          }
          let best = own;
          votes.forEach((count, label) => { if (count > (votes.get(best) || 0)) best = label; });
          next[pos] = best;
        }
      }
      current = next;
    }
    return current;
  }

  // 떨어져 나간 조각에 새 번호를 주고, 너무 작은 조각은 가장 길게 맞닿은 이웃에 붙인다.
  function tidyLabels(labels, w, h, minSize) {
    const total = w * h;
    const result = new Int32Array(total).fill(-1);
    const stack = new Int32Array(total);
    const pieces = [];
    for (let start = 0; start < total; start++) {
      if (result[start] >= 0) continue;
      const id = pieces.length;
      const members = [start];
      let size = 0;
      stack[size++] = start;
      result[start] = id;
      while (size > 0) {
        const pos = stack[--size];
        const x = pos % w;
        for (const near of [x > 0 ? pos - 1 : -1, x < w - 1 ? pos + 1 : -1, pos - w, pos + w]) {
          if (near < 0 || near >= total || result[near] >= 0 || labels[near] !== labels[pos]) continue;
          result[near] = id;
          members.push(near);
          stack[size++] = near;
        }
      }
      pieces.push(members);
    }
    // 붙여서 커진 조각은 더 붙이지 않는다. 그러지 않으면 자잘한 결만 있는 사진이 통째로 한 칸이 된다.
    const { parent, find } = createGroups(pieces.length);
    const sizes = pieces.map((members) => members.length);
    const order = pieces.map((_, id) => id).filter((id) => sizes[id] < minSize).sort((a, b) => sizes[a] - sizes[b]);
    order.forEach((id) => {
      if (find(id) !== id || sizes[id] >= minSize) return;
      const votes = new Map();
      for (const pos of pieces[id]) {
        const x = pos % w;
        for (const near of [x > 0 ? pos - 1 : -1, x < w - 1 ? pos + 1 : -1, pos - w, pos + w]) {
          if (near < 0 || near >= total) continue;
          const other = find(result[near]);
          if (other !== id) votes.set(other, (votes.get(other) || 0) + 1);
        }
      }
      let best = -1;
      votes.forEach((count, label) => { if (best < 0 || count > votes.get(best)) best = label; });
      if (best < 0) return;
      parent[id] = best;
      sizes[best] += sizes[id];
      if (sizes[best] < minSize) for (const pos of pieces[id]) pieces[best].push(pos);
    });
    // 번호는 0부터 빈틈없이 다시 매긴다. 이 번호로 남은 칸 수를 센다.
    const names = new Map();
    return result.map((id) => {
      const top = find(id);
      if (!names.has(top)) names.set(top, names.size);
      return names.get(top);
    });
  }

  // 두 배로 키우면서 경계를 매끈하게 잇는다.
  function enlargeLabels(labels, w, h) {
    const W = w * 2;
    const H = h * 2;
    const R = 3;
    const weights = Array.from({ length: R * 4 + 4 }, (_, i) => Math.exp(-((i / 2) ** 2) / 4.4));
    const output = new Int32Array(W * H);
    for (let Y = 0, pos = 0; Y < H; Y++) {
      const y = Y >> 1;
      for (let X = 0; X < W; X++, pos++) {
        const x = X >> 1;
        const own = labels[y * w + x];
        const [l, r, t, b] = [Math.max(0, x - 2), Math.min(w - 1, x + 2), Math.max(0, y - 2), Math.min(h - 1, y + 2)];
        if (labels[y * w + l] === own && labels[y * w + r] === own && labels[t * w + x] === own && labels[b * w + x] === own) {
          output[pos] = own;
          continue;
        }
        const votes = new Map();
        for (let py = Math.max(0, y - R); py <= Math.min(h - 1, y + R); py++) {
          const wy = weights[Math.abs(py * 2 + 0.5 - Y) | 0];
          for (let px = Math.max(0, x - R); px <= Math.min(w - 1, x + R); px++) {
            const label = labels[py * w + px];
            votes.set(label, (votes.get(label) || 0) + wy * weights[Math.abs(px * 2 + 0.5 - X) | 0]);
          }
        }
        let best = own;
        votes.forEach((count, label) => { if (count > (votes.get(best) || 0)) best = label; });
        output[pos] = best;
      }
    }
    return output;
  }

  // ── 선 긋기 ──

  // 칸과 칸 사이에 선을 긋는다. 색 차이가 큰 경계일수록 굵어 앞뒤가 살아난다.
  function drawBorders(labels, width, height, contrast) {
    const ink = new Float32Array(width * height);
    const stamp = (x, y, radius) => {
      const reach = Math.ceil(radius + 1);
      for (let py = Math.max(0, y - reach); py <= Math.min(height - 1, y + reach); py++) {
        for (let px = Math.max(0, x - reach); px <= Math.min(width - 1, x + reach); px++) {
          const value = Math.min(1, radius + 0.5 - Math.hypot(px - x, py - y));
          const pos = py * width + px;
          if (value > ink[pos]) ink[pos] = value;
        }
      }
    };
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        const label = labels[pos];
        const other = x < width - 1 && labels[pos + 1] !== label ? labels[pos + 1] : y < height - 1 && labels[pos + width] !== label ? labels[pos + width] : label;
        if (other !== label) stamp(x, y, contrast(label, other));
      }
    }
    return blur(ink, width, height, 0.9).map((value) => smoothstep(0.24, 0.74, value));
  }

  function enlarge(source, w, h) {
    const W = w * 2;
    const output = new Float32Array(W * h * 2);
    for (let Y = 0, pos = 0; Y < h * 2; Y++) {
      const fy = Math.max(0, Math.min(h - 1, (Y - 0.5) / 2));
      const y = Math.min(h - 2, fy | 0);
      for (let X = 0; X < W; X++, pos++) {
        const fx = Math.max(0, Math.min(w - 1, (X - 0.5) / 2));
        const x = Math.min(w - 2, fx | 0);
        const at = y * w + x;
        const top = source[at] + (source[at + 1] - source[at]) * (fx - x);
        const bottom = source[at + w] + (source[at + w + 1] - source[at + w]) * (fx - x);
        output[pos] = top + (bottom - top) * (fy - y);
      }
    }
    return output;
  }

  function toPixels(ink) {
    const rgba = new Uint8ClampedArray(ink.length * 4);
    for (let pos = 0, idx = 0; pos < ink.length; pos++, idx += 4) {
      rgba[idx] = rgba[idx + 1] = rgba[idx + 2] = 255 * (1 - ink[pos]);
      rgba[idx + 3] = 255;
    }
    return rgba;
  }

  // 어둡거나 뿌연 사진도 밝기가 고르게 퍼지게 한다.
  function balance(L) {
    const sorted = Float32Array.from(L).sort();
    const at = (share) => sorted[sorted.length * share | 0];
    const low = Math.min(at(0.01), 30);
    const high = Math.max(at(0.99), 70);
    const middle = Math.max(0.05, Math.min(0.95, (at(0.5) - low) / (high - low)));
    const power = Math.max(0.6, Math.min(1.15, Math.log(0.5) / Math.log(middle)));
    return L.map((value) => 100 * Math.max(0, Math.min(1, (value - low) / (high - low))) ** power);
  }

  // ── 사진 ──

  function drawPhoto(rgba, width, height, detail) {
    const { colors: colorCount, cells, smallest, reach, round } = PHOTO_STEPS[detail] || PHOTO_STEPS.medium;
    const half = readHalf(rgba, width, height);
    const { w, h } = half;
    const even = balance(half.planes[0]);
    const close = (plane) => spread(spread(plane, w, h, THIN_DARK_RADIUS, 1), w, h, THIN_DARK_RADIUS, -1);
    // 가늘고 어두운 선을 걷어 낸 면으로 칸을 나누고, 걷어 낸 선은 그 위에 되살린다.
    const thin = close(even).map((value, pos) => value - even[pos]);
    const closed = close(liftLocal(even, w, h));
    const calm = simplify({ w, h, planes: [closed, half.planes[1], half.planes[2]] }, reach);

    // 몇 가지 색으로만 나타내면 하늘과 물도 결이 있는 덩어리로 나뉜다.
    const centers = findColors(calm.planes, colorCount);
    const tones = smoothLabels(nearestColors(calm.planes, centers), w, h, 2, 2);
    const pieces = tidyLabels(tones, w, h, FIRST_PIECE);
    let labels = mergeRegions(calm, { labels: pieces, count: pieces.reduce((top, label) => Math.max(top, label), 0) + 1 }, cells);
    labels = tidyLabels(smoothLabels(labels, w, h, round, 4), w, h, smallest);

    const count = labels.reduce((top, label) => Math.max(top, label), 0) + 1;
    const sums = new Float64Array(count * 4);
    for (let pos = 0; pos < labels.length; pos++) {
      const at = labels[pos] * 4;
      sums[at]++;
      for (let c = 0; c < 3; c++) sums[at + 1 + c] += calm.planes[c][pos];
    }
    const mean = (label, c) => sums[label * 4 + 1 + c] / sums[label * 4];
    const widths = new Map();
    const contrast = (a, b) => {
      const key = a < b ? a * count + b : b * count + a;
      if (!widths.has(key)) {
        const distance = Math.hypot(mean(a, 0) - mean(b, 0), mean(a, 1) - mean(b, 1), mean(a, 2) - mean(b, 2));
        widths.set(key, LINE_WIDTH[0] + (LINE_WIDTH[1] - LINE_WIDTH[0]) * smoothstep(8, 46, distance));
      }
      return widths.get(key);
    };
    const ink = drawBorders(enlargeLabels(labels, w, h), width, height, contrast);
    const strokes = traceStrokes(thin, ink, w, h);
    for (let pos = 0; pos < ink.length; pos++) ink[pos] = Math.max(ink[pos], strokes[pos]);
    return { rgba: toPixels(ink), colors: pickColors(half) };
  }

  // 어두운 숲이나 그늘 속에서도 앞뒤가 갈리도록 둘레와의 밝기 차이를 키운다.
  function liftLocal(L, w, h) {
    const around = blur(blur(L, w, h, 12), w, h, 16);
    return L.map((value, pos) => value + (value - around[pos]) * 0.55 + (50 - around[pos]) * 0.18);
  }

  // 눈매, 안경테, 외곽선처럼 칸으로 나눌 수 없는 가늘고 어두운 선.
  // 잎이나 풀처럼 자잘한 곳일수록 더 또렷한 것만 긋고, 칸의 경계와 나란히 붙은 선은 겹쳐 굵어지므로 뺀다.
  function traceStrokes(thin, borders, w, h) {
    const soft = blur(thin, w, h, 0.8);
    const crowd = blur(soft.map((value) => smoothstep(14, 26, value)), w, h, 11);
    const strokes = enlarge(soft.map((value, pos) => {
      const from = 14 + 34 * smoothstep(0.08, 0.26, crowd[pos]);
      return smoothstep(from, from + 12, value);
    }), w, h);
    const beside = blur(spread(borders, w * 2, h * 2, 2, 1), w * 2, h * 2, 1.2);
    const kept = strokes.map((value, pos) => smoothstep(0.35, 0.75, value) * (1 - 0.9 * beside[pos]));
    // 짧은 선은 눈동자나 입처럼 아주 또렷할 때만 남긴다. 나머지는 티끌처럼 떠 보인다.
    removeSpecks(kept, w * 2, h * 2, (members) => {
      const spans = [(pos) => pos % (w * 2), (pos) => Math.floor(pos / (w * 2))].map((read) => {
        const [low, high] = members.reduce(([least, most], pos) => [Math.min(least, read(pos)), Math.max(most, read(pos))], [Infinity, -Infinity]);
        return high - low;
      });
      const length = Math.hypot(...spans);
      const depth = members.reduce((most, pos) => Math.max(most, soft[(Math.floor(pos / (w * 2)) >> 1) * w + (pos % (w * 2) >> 1)]), 0);
      return length >= STROKE_MIN_LENGTH && members.length < length * STROKE_MAX_WIDTH || depth >= STROKE_CLEAR_DEPTH && members.length >= 40;
    });
    return kept.map((value) => value < 0.2 ? 0 : value);
  }

  // 붓으로 넓게 칠한 것처럼 만든다. 둘레의 네 방향 가운데 가장 고른 쪽의 색을 따라, 잎이나 돌의 잔결은 뭉치고 윤곽은 남는다 (Kuwahara).
  function simplify(picture, reach) {
    const { w, h } = picture;
    let planes = flatten(picture, 18, 34).planes;
    const W = w + 1;
    for (let pass = 0; pass < 2; pass++) {
      const tables = planes.map((plane) => {
        const sum = new Float64Array(W * (h + 1));
        const square = new Float64Array(W * (h + 1));
        for (let y = 0; y < h; y++) {
          let row = 0;
          let rowSquare = 0;
          for (let x = 0; x < w; x++) {
            const value = plane[y * w + x];
            row += value;
            rowSquare += value * value;
            sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
            square[(y + 1) * W + x + 1] = square[y * W + x + 1] + rowSquare;
          }
        }
        return { sum, square };
      });
      const next = planes.map(() => new Float32Array(w * h));
      const box = (table, l, t, r, b) => table[b * W + r] - table[t * W + r] - table[b * W + l] + table[t * W + l];
      for (let y = 0, pos = 0; y < h; y++) {
        for (let x = 0; x < w; x++, pos++) {
          const total = [0, 0, 0];
          let weights = 0;
          for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
            const l = Math.max(0, x + dx * reach);
            const r = Math.min(w, x + dx * reach + reach + 1);
            const t = Math.max(0, y + dy * reach);
            const b = Math.min(h, y + dy * reach + reach + 1);
            const area = (r - l) * (b - t);
            let spreadOut = 0;
            const mean = tables.map(({ sum, square }) => {
              const average = box(sum, l, t, r, b) / area;
              spreadOut += box(square, l, t, r, b) / area - average * average;
              return average;
            });
            const weight = 1 / (0.5 + Math.max(0, spreadOut)) ** 4;
            weights += weight;
            for (let c = 0; c < 3; c++) total[c] += mean[c] * weight;
          }
          for (let c = 0; c < 3; c++) next[c][pos] = total[c] / weights;
        }
      }
      planes = next;
    }
    return { w, h, planes };
  }

  const colorDistance = (p, q) => ((p[0] - q[0]) * 0.8) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

  // 그림을 잘 나타내는 색을 count 개 고른다.
  function findColors([L, A, B], count) {
    const samples = [];
    for (let pos = 0; pos < L.length; pos += 37) samples.push([L[pos], A[pos], B[pos]]);
    let centers = [samples[samples.length >> 1]];
    const nearest = (sample) => centers.reduce((best, center) => Math.min(best, colorDistance(sample, center)), Infinity);
    while (centers.length < count) {
      // 이미 고른 색에서 멀고, 그림에 어느 정도 넓게 있는 색
      const scores = samples.map(nearest);
      const far = Math.max(...scores);
      const pool = samples.filter((_, index) => scores[index] > far * 0.55);
      centers.push([0, 1, 2].map((c) => pool.reduce((sum, sample) => sum + sample[c], 0) / pool.length));
    }
    for (let round = 0; round < 8; round++) {
      const sums = centers.map(() => [0, 0, 0, 0]);
      samples.forEach((sample) => {
        let best = 0;
        centers.forEach((center, index) => { if (colorDistance(sample, center) < colorDistance(sample, centers[best])) best = index; });
        sample.forEach((value, c) => { sums[best][c] += value; });
        sums[best][3]++;
      });
      centers = centers.map((center, index) => sums[index][3] ? sums[index].slice(0, 3).map((value) => value / sums[index][3]) : center);
    }
    return centers;
  }

  function nearestColors([L, A, B], centers) {
    const labels = new Int32Array(L.length);
    for (let pos = 0; pos < L.length; pos++) {
      let least = Infinity;
      for (let index = 0; index < centers.length; index++) {
        const center = centers[index];
        const distance = ((L[pos] - center[0]) * 0.8) ** 2 + (A[pos] - center[1]) ** 2 + (B[pos] - center[2]) ** 2;
        if (distance < least) [least, labels[pos]] = [distance, index];
      }
    }
    return labels;
  }

  // 사진의 색 가운데 서로 가장 다른 것들을 골라 밝은 것부터 늘어놓는다. 어두운 사진에서도 종이에 칠했을 때 탁하지 않게 밝고 맑게 한다.
  function pickColors({ planes }) {
    const pool = findColors(planes, PALETTE_SIZE * 3).map(([l, a, b]) => [Math.min(97, 30 + l * 0.72), a * 1.35, b * 1.35]);
    const picked = [pool.shift()];
    while (picked.length < PALETTE_SIZE) {
      const apart = pool.map((color) => Math.min(...picked.map((other) => colorDistance(color, other))));
      const farthest = apart.indexOf(Math.max(...apart));
      if (apart[farthest] < MIN_COLOR_GAP ** 2) break;
      picked.push(...pool.splice(farthest, 1));
    }
    return picked.sort((a, b) => b[0] - a[0]).map(toHex);
  }

  // ── 선 그림 ──

  function readLuminance(rgba) {
    const output = new Float32Array(rgba.length / 4);
    for (let pos = 0, idx = 0; pos < output.length; pos++, idx += 4) output[pos] = (rgba[idx] * 0.299 + rgba[idx + 1] * 0.587 + rgba[idx + 2] * 0.114) / 255;
    return output;
  }

  // 종이만 있을 때의 밝기. 8배로 줄여 둘레의 가장 밝은 값을 잇고 부드럽게 편다.
  function measurePaper(luminance, width, height) {
    const STEP = 8;
    const w = Math.ceil(width / STEP);
    const h = Math.ceil(height / STEP);
    const small = new Float32Array(w * h);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const at = (y / STEP | 0) * w + (x / STEP | 0);
      small[at] = Math.max(small[at], luminance[y * width + x]);
    }
    const bright = Float32Array.from(small).sort()[small.length * 0.9 | 0];
    // 넓혔다가 같은 만큼 되돌려, 그늘이 지는 쪽의 종이를 실제보다 밝게 보지 않는다.
    // 가장자리에서도 그늘이 이어지는 것처럼 바깥을 덧대고 잰다.
    const PAD = 8;
    const [wide, tall] = [w + PAD * 2, h + PAD * 2];
    const mirror = (i, length) => i < 0 ? -i : i >= length ? 2 * (length - 1) - i : i;
    const hold = (i, length) => Math.max(0, Math.min(length - 1, i));
    const padded = new Float32Array(wide * tall);
    for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
      const [sx, sy] = [x - PAD, y - PAD];
      const inside = small[hold(sy, h) * w + hold(sx, w)];
      padded[y * wide + x] = sx < 0 || sy < 0 || sx >= w || sy >= h ? 2 * inside - small[mirror(sy, h) * w + mirror(sx, w)] : inside;
    }
    const level = blur(spread(spread(padded, wide, tall, 4, 1), wide, tall, 4, -1), wide, tall, 2);
    const paper = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) paper[y * w + x] = level[(y + PAD) * wide + x + PAD];
    return (x, y) => {
      const fx = Math.max(0, Math.min(w - 1.001, (x + 0.5) / STEP - 0.5));
      const fy = Math.max(0, Math.min(h - 1.001, (y + 0.5) / STEP - 0.5));
      const at = (fy | 0) * w + (fx | 0);
      const top = paper[at] + (paper[at + 1] - paper[at]) * (fx % 1);
      const bottom = paper[at + w] + (paper[at + w + 1] - paper[at + w]) * (fx % 1);
      // 넓게 까만 곳을 어두운 종이로 잘못 보지 않게 한다.
      return Math.max(bright * 0.45, top + (bottom - top) * (fy % 1));
    };
  }

  // 종이를 찍은 사진을 전체 담기로 놓으면 둘레에 새하얀 여백이 남는다. 여백을 뺀 그림의 자리를 찾는다.
  function findFrame(luminance, width, height) {
    const isBlank = (pos) => luminance[pos] > 0.999;
    let [left, top, right, bottom] = [width, height, -1, -1];
    let blank = 0;
    for (let y = 0, pos = 0; y < height; y++) for (let x = 0; x < width; x++, pos++) {
      if (isBlank(pos)) { blank++; continue; }
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const area = (right - left + 1) * (bottom - top + 1);
    const outside = luminance.length - area;
    const whole = { left: 0, top: 0, right: width - 1, bottom: height - 1 };
    // 안쪽도 새하야면 처음부터 흰 종이에 그린 그림이다.
    if (right < 0 || outside === 0 || (blank - outside) / area > 0.2) return whole;
    const EDGE = 2;
    return { left: left > 0 ? left + EDGE : 0, top: top > 0 ? top + EDGE : 0, right: right < width - 1 ? right - EDGE : right, bottom: bottom < height - 1 ? bottom - EDGE : bottom };
  }

  function readInk(source, width, height) {
    const frame = findFrame(source, width, height);
    const isInside = (x, y) => x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom;
    // 여백은 가장 가까운 그림 가장자리의 밝기로 채워 두고 종이 밝기를 잰다.
    const luminance = new Float32Array(source.length);
    for (let y = 0, pos = 0; y < height; y++) for (let x = 0; x < width; x++, pos++) {
      luminance[pos] = source[Math.max(frame.top, Math.min(frame.bottom, y)) * width + Math.max(frame.left, Math.min(frame.right, x))];
    }
    const paper = measurePaper(luminance, width, height);
    const ink = new Float32Array(source.length);
    for (let y = 0, pos = 0; y < height; y++) for (let x = 0; x < width; x++, pos++) if (isInside(x, y)) ink[pos] = Math.max(0, 1 - luminance[pos] / paper(x, y));
    return ink;
  }

  // 이어진 조각마다 isKept 에 물어 남길 것만 남긴다.
  function removeSpecks(ink, width, height, isKept) {
    const seen = new Uint8Array(ink.length);
    for (let start = 0; start < ink.length; start++) {
      if (seen[start] || ink[start] < 0.2) continue;
      const members = [start];
      seen[start] = 1;
      for (let i = 0; i < members.length; i++) {
        const x = members[i] % width;
        const y = (members[i] - x) / width;
        for (let py = Math.max(0, y - 1); py <= Math.min(height - 1, y + 1); py++) for (let px = Math.max(0, x - 1); px <= Math.min(width - 1, x + 1); px++) {
          const near = py * width + px;
          if (seen[near] || ink[near] < 0.2) continue;
          seen[near] = 1;
          members.push(near);
        }
      }
      if (!isKept(members)) members.forEach((pos) => { ink[pos] = 0; });
    }
  }

  // ── 끊긴 선 잇기 ──
  // 손으로 그은 선은 군데군데 끊겨 있어 색이 새어 나간다. 넓은 자리 둘이 좁은 틈으로만 통하면 그 틈에 선을 긋는다.
  const MAX_GAP = 13;
  const GAP_CONTRAST = 2;
  const PEN_REACH = 2.1;

  function closeGaps(ink, width, height) {
    const open = Uint8Array.from(ink, (value) => value < 0.5 ? 1 : 0);
    const depth = root.PaintEngine.measureOpenness(open, width, height);
    // 벽에서 먼 자리부터 차례로 채우며, 따로 자라던 두 자리가 만나는 곳을 살핀다.
    const LEVELS = 4;
    const levelOf = (pos) => Math.min(4095, Math.round(depth[pos] * LEVELS));
    const starts = new Uint32Array(4097);
    for (let pos = 0; pos < ink.length; pos++) if (open[pos]) starts[4095 - levelOf(pos) + 1]++;
    for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1];
    const order = new Uint32Array(starts[4096]);
    for (let pos = 0; pos < ink.length; pos++) if (open[pos]) order[starts[4095 - levelOf(pos)]++] = pos;

    const labels = new Int32Array(ink.length);
    const parents = [0];
    const peaks = [0];
    const find = (label) => {
      while (parents[label] !== label) label = parents[label] = parents[parents[label]];
      return label;
    };
    const bridges = [];
    order.forEach((pos) => {
      const x = pos % width;
      const y = (pos - x) / width;
      let own = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const [px, py] = [x + dx, y + dy];
        if (px < 0 || py < 0 || px >= width || py >= height || !labels[py * width + px]) continue;
        const other = find(labels[py * width + px]);
        if (!own) own = other;
        if (other === own) continue;
        const [low, high] = peaks[own] < peaks[other] ? [own, other] : [other, own];
        const gap = depth[pos];
        if (gap <= MAX_GAP && peaks[low] >= Math.max(gap * GAP_CONTRAST, gap + 7)) {
          if (!bridges.some((bridge) => Math.hypot(bridge.x - x, bridge.y - y) < bridge.gap * 1.5 + 6)) bridges.push({ x, y, gap });
        } else {
          parents[low] = high;
          own = high;
        }
      }
      if (!own) {
        own = parents.length;
        parents.push(own);
        peaks.push(depth[pos]);
      }
      labels[pos] = own;
    });
    bridges.forEach((bridge) => drawBridge(ink, open, width, height, bridge));
  }

  // 틈 한가운데에서 가장 가까운 선과, 그 맞은편에서 가장 가까운 선을 잇는다.
  function drawBridge(ink, open, width, height, { x, y, gap }) {
    const findWall = (reach, isWanted) => {
      let best = null;
      for (let py = Math.max(0, Math.floor(y - reach)); py <= Math.min(height - 1, y + reach); py++) for (let px = Math.max(0, Math.floor(x - reach)); px <= Math.min(width - 1, x + reach); px++) {
        if (open[py * width + px]) continue;
        const distance = Math.hypot(px - x, py - y);
        if (distance <= reach && (!best || distance < best.distance) && isWanted(px - x, py - y, distance)) best = { x: px, y: py, distance };
      }
      return best;
    };
    const from = findWall(gap + 3, () => true);
    const to = from && findWall(gap * 2 + 5, (dx, dy, distance) => dx * (from.x - x) + dy * (from.y - y) < -0.4 * distance * from.distance);
    if (!to) return;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const length = dx * dx + dy * dy || 1;
    for (let py = Math.max(0, Math.min(from.y, to.y) - 4); py <= Math.min(height - 1, Math.max(from.y, to.y) + 4); py++) for (let px = Math.max(0, Math.min(from.x, to.x) - 4); px <= Math.min(width - 1, Math.max(from.x, to.x) + 4); px++) {
      const t = Math.max(0, Math.min(1, ((px - from.x) * dx + (py - from.y) * dy) / length));
      const distance = Math.hypot(px - from.x - dx * t, py - from.y - dy * t);
      ink[py * width + px] = Math.max(ink[py * width + px], Math.min(1, PEN_REACH + 0.5 - distance));
    }
  }

  function drawLines(rgba, width, height, strength) {
    const [from, to] = INK_RANGES[strength] || INK_RANGES.normal;
    const ink = readInk(readLuminance(rgba), width, height).map((value) => smoothstep(from, to, value));
    removeSpecks(ink, width, height, (members) => members.length >= 24);
    closeGaps(ink, width, height);
    return { rgba: toPixels(ink), colors: [] };
  }

  // 흰 종이에 어두운 선만 있는 그림인지. 종이가 넓고, 중간 밝기와 색이 거의 없으면 선 그림이다.
  function looksLikeLines(rgba, width, height) {
    const ink = readInk(readLuminance(rgba), width, height);
    let paper = 0;
    let middle = 0;
    let colored = 0;
    for (let pos = 0, idx = 0; pos < ink.length; pos++, idx += 4) {
      if (ink[pos] < 0.12) paper++;
      else if (ink[pos] < 0.4) middle++;
      if (Math.max(rgba[idx], rgba[idx + 1], rgba[idx + 2]) - Math.min(rgba[idx], rgba[idx + 1], rgba[idx + 2]) > 60) colored++;
    }
    return paper / ink.length > 0.6 && middle / ink.length < 0.16 && colored / ink.length < 0.12;
  }

  // kind   "photo" | "lines"
  // detail 사진이면 칸 크기(large·medium·small), 선 그림이면 선을 어디까지 살릴지(bold·normal·faint)
  function draw({ rgba, width, height, kind, detail }) {
    return kind === "lines" ? drawLines(rgba, width, height, detail) : drawPhoto(rgba, width, height, detail);
  }

  root.Sketch = { draw, looksLikeLines };
})(typeof window === "undefined" ? self : window);

// 워커로 열렸을 때: 부탁받은 그림을 바꾸고, 칠할 칸이 몇 개인지까지 세어 돌려준다.
if (typeof window === "undefined" && typeof importScripts === "function") {
  self.window = self;
  importScripts("paint.js" + self.location.search);
  self.onmessage = ({ data }) => {
    try {
      const kind = data.kind || (self.Sketch.looksLikeLines(data.rgba, data.width, data.height) ? "lines" : "photo");
      const { rgba, colors } = self.Sketch.draw({ ...data, kind });
      const cells = self.PaintEngine.createPaintPage(self.PaintEngine.readOwnArt(rgba, data.width, data.height)).cells.length;
      self.postMessage({ id: data.id, kind, rgba, colors, cells }, [rgba.buffer]);
    } catch (error) {
      self.postMessage({ id: data.id, error: String(error) });
    }
  };
}
