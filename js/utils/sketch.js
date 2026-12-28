// 손그림이나 스캔한 그림을 색칠 도안으로 바꾼다. 종이의 그늘을 걷어 내고 선만 또렷하게 남긴다. 사진은 photo-art.js 가 맡는다.
// 워커에서 돈다. 칸을 셀 때만 캔버스를 쓰고 나머지는 순수 계산이라 node 시험에서도 돈다.
//
// 결과는 흰 바탕에 검은 선만 있는 그림이고, 칸은 PaintPage.readOwnArt 가 다시 읽는다.
(function(root) {
  // 선 그림에서 종이보다 이만큼(0~1) 어두우면 선으로 보기 시작하고, 다음 값부터 완전한 선이다.
  const INK_RANGES = { bold: [0.3, 0.52], normal: [0.14, 0.36], faint: [0.05, 0.2] };
  const smoothstep = (from, to, value) => {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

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

  function toPixels(ink) {
    const rgba = new Uint8ClampedArray(ink.length * 4);
    for (let pos = 0, idx = 0; pos < ink.length; pos++, idx += 4) {
      rgba[idx] = rgba[idx + 1] = rgba[idx + 2] = 255 * (1 - ink[pos]);
      rgba[idx + 3] = 255;
    }
    return rgba;
  }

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
    const depth = root.PaintPage.measureOpenness(open, width, height);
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
    return toPixels(ink);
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

  const countCells = (rgba, width, height) => root.PaintPage.createPaintPage(root.PaintPage.readOwnArt(rgba, width, height)).cells.length;

  // 도안을 화면에 그릴 때와 똑같이 그린 뒤 칸을 센다. 워커에서 그림을 그릴 수 없는 브라우저면 null
  function countDrawn({ lines, ink }, width, height) {
    const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(width, height) : typeof document === "object" ? Object.assign(document.createElement("canvas"), { width, height }) : null;
    const context = canvas && canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    drawArt(context, { lines, ink }, width, height);
    return countCells(context.getImageData(0, 0, width, height).data, width, height);
  }

  // 흰 종이에 도안의 선을 그린다.
  function drawArt(context, { lines, ink }, width, height) {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.strokeStyle = context.fillStyle = "#000";
    context.lineCap = context.lineJoin = "round";
    lines.forEach((line) => {
      context.lineWidth = line.width;
      context.stroke(new Path2D(line.path));
    });
    if (ink) context.fill(new Path2D(ink), "evenodd");
  }

  // 사진이나 그림 한 장을 도안으로 바꾼다.
  //   kind    outline 일반 도안 · glass 유리 조각 · lines 손그림의 선. 비워 두면 outline 과 lines 가운데 보고 정한다.
  //   detail  outline 과 glass 면 칸 크기(large·medium·small), lines 면 선을 어디까지 살릴지(bold·normal·faint)
  //   faces   얼굴로 볼 자리 [{ x, y, size }] (0~1). 비워 두면 알아서 찾는다.
  // 돌려주는 것
  //   outline·glass  { kind, cells, svg, lines, ink, plan, colors, faces }. 색 없는 선 그림이면 plan 과 colors 가, 이미 외곽선이 있는 그림이면 faces 가 null 이다.
  //   lines          { kind, cells, rgba }
  function convert({ rgba, width, height, kind, detail, faces: wanted }) {
    const shape = kind || (looksLikeLines(rgba, width, height) ? "lines" : "outline");
    if (shape === "lines") {
      const lines = drawLines(rgba, width, height, detail);
      return { kind: shape, cells: countCells(lines, width, height), rgba: lines };
    }
    const { svg, lines, ink, plan, colors, faces, isDrawn, isPlain } = root.PhotoArt.draw({ rgba, width, height, style: shape, detail, faces: wanted });
    return { kind: shape, cells: countDrawn({ lines, ink }, width, height), svg, lines, ink, faces: isDrawn ? null : faces, plan: isPlain ? null : plan, colors: isPlain ? null : colors };
  }

  root.Sketch = { convert, countDrawn, looksLikeLines };
})(typeof window === "undefined" ? self : window);

// 워커로 열렸을 때
if (typeof window === "undefined" && typeof importScripts === "function") {
  self.window = self;
  importScripts(...["paint-page.js", "pen.js", "../data/face-model.js", "face-finder.js", "mouth.js", "features.js", "faces.js", "regions.js", "tracing.js", "glass-cuts.js", "photo-art.js"].map((file) => file + self.location.search));
  self.onmessage = ({ data: { id, ...request } }) => {
    try {
      const made = self.Sketch.convert(request);
      self.postMessage({ id, ...made }, made.rgba ? [made.rgba.buffer] : []);
    } catch (error) {
      self.postMessage({ id, error: String(error) });
    }
  };
}
