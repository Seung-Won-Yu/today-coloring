// 도안 한 장을 읽어 칠할 수 있는 칸으로 나눈다. 화면(DOM)을 전혀 모르는 순수 계산이라 node 시험과 워커에서도 돌아간다.
//
// 도안 한 장(page)은 세 겹이다.
//   base      원본 그림 RGBA
//   lineAlpha 선의 진하기 (0 = 선 아님, 클수록 진한 선)
//   labels    픽셀마다 몇 번 칸인지 (0 = 칠할 수 없는 곳)
// 칸마다 재어 둔 값(명암, 물 자국, 번호를 적을 자리)도 여기서 만든다. 칠하는 일은 paint.js 가 맡는다.
(function(root) {
  // 이보다 작은 칸은 눈동자의 반짝임 같은 점이라 남은 칸으로 세지 않는다. 직접 누르면 칠해진다.
  const MIN_CELL_PIXELS = 200;
  const WHITE_LINE_ALPHA = 1;
  // 선으로 보는 밝기. 이보다 어두우면 칸을 나누는 벽이다.
  const WALL_LUMINANCE = 112;
  const WATER_EDGE = 9;
  // 명암. 빛은 왼쪽 위에서 온다. 칸 가장자리(RIM)와 그늘 쪽(SIDE)이 진해지고 나머지는 옅어진다.
  //   SHADE_REACH  가장자리 그늘이 안쪽으로 번지는 가장 먼 거리
  //   SHADE_FROM, SHADE_FULL  칸이 좁으면 명암이 얼룩처럼 보이므로 이 반지름 사이에서 서서히 넣는다.
  const LIGHT = { x: 0.45, y: 0.75 };
  const SHADE_RIM = 0.62;
  const SHADE_SIDE = 0.52;
  const SHADE_MIDDLE = 0.42;
  const SHADE_STRENGTH = 0.62;
  const SHADE_REACH = 64;
  const SHADE_FROM = 3;
  const SHADE_FULL = 20;
  const SHADE_UNIT = 200;
  const SPOT_PULL = 0.04;

  const UNDER_LINE_OFFSETS = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const distance = dx * dx + dy * dy;
      if (distance > 0 && distance <= 4) UNDER_LINE_OFFSETS.push({ dx, dy, distance });
    }
  }

  function decodeLabels(rgba) {
    const labels = new Uint16Array(rgba.length / 4);
    for (let pos = 0, idx = 0; pos < labels.length; pos++, idx += 4) labels[pos] = rgba[idx] | rgba[idx + 1] << 8;
    return labels;
  }

  function decodeLineAlpha(rgba) {
    const lineAlpha = new Uint8Array(rgba.length / 4);
    for (let pos = 0, idx = 0; pos < lineAlpha.length; pos++, idx += 4) lineAlpha[pos] = rgba[idx];
    return lineAlpha;
  }

  // 벽(검은 선)에서 얼마나 떨어졌는지. 가로·세로 1, 대각선 1.4 로 어림한다.
  function measureOpenness(open, width, height) {
    const depth = new Float32Array(open.length);
    const FAR = width + height;
    const DIAGONAL = Math.SQRT2;
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        if (!open[pos]) continue;
        let best = FAR;
        if (x > 0) best = Math.min(best, depth[pos - 1] + 1);
        if (y > 0) best = Math.min(best, depth[pos - width] + 1);
        if (x > 0 && y > 0) best = Math.min(best, depth[pos - width - 1] + DIAGONAL);
        if (x < width - 1 && y > 0) best = Math.min(best, depth[pos - width + 1] + DIAGONAL);
        depth[pos] = best;
      }
    }
    for (let y = height - 1, pos = width * height - 1; y >= 0; y--) {
      for (let x = width - 1; x >= 0; x--, pos--) {
        if (!open[pos]) continue;
        let best = depth[pos];
        if (x < width - 1) best = Math.min(best, depth[pos + 1] + 1);
        if (y < height - 1) best = Math.min(best, depth[pos + width] + 1);
        if (x < width - 1 && y < height - 1) best = Math.min(best, depth[pos + width + 1] + DIAGONAL);
        if (x > 0 && y < height - 1) best = Math.min(best, depth[pos + width - 1] + DIAGONAL);
        depth[pos] = best;
      }
    }
    return depth;
  }

  // 번호가 있는 자리에서 가까운 순서로 번호를 퍼뜨린다. canEnter 가 허락하는 자리만 지난다.
  function spreadLabels(labels, width, height, canEnter, steps) {
    const total = labels.length;
    let front = [];
    const reach = (pos, visit) => {
      const x = pos % width;
      if (x > 0) visit(pos - 1);
      if (x < width - 1) visit(pos + 1);
      if (pos >= width) visit(pos - width);
      if (pos < total - width) visit(pos + width);
    };
    for (let pos = 0; pos < total; pos++) if (labels[pos]) reach(pos, (near) => { if (!labels[near] && canEnter(near) && front[front.length - 1] !== pos) front.push(pos); });
    for (let step = 0; step < steps && front.length > 0; step++) {
      const next = [];
      for (const pos of front) reach(pos, (near) => {
        if (labels[near] || !canEnter(near)) return;
        labels[near] = labels[pos];
        next.push(near);
      });
      front = next;
    }
  }

  // 사람이 올린 그림에서 칸을 읽는다. 손으로 그은 선은 조금씩 끊겨 있으므로, 좁은 틈은 막힌 것으로 본다.
  // 너무 작은 칸은 까맣게 메우지 않고 가장 가까운 칸에 붙여 함께 칠해지게 한다.
  const BRIDGE_REACH = 3.2;
  const ADOPT_REACH = 14;
  function readOwnArt(rgba, width, height) {
    const total = width * height;
    const lineAlpha = new Uint8Array(total);
    const open = new Uint8Array(total);
    for (let pos = 0, idx = 0; pos < total; pos++, idx += 4) {
      lineAlpha[pos] = rgba[idx] > 250 ? 0 : 255 - rgba[idx];
      open[pos] = rgba[idx] > WALL_LUMINANCE ? 1 : 0;
    }
    const depth = measureOpenness(open, width, height);
    const wide = depth.map((value) => value > BRIDGE_REACH ? 1 : 0);
    const { labels, count } = labelAreas(wide, width, height);
    spreadLabels(labels, width, height, (pos) => open[pos] === 1, Math.ceil(BRIDGE_REACH) + 2);
    const sizes = new Uint32Array(count + 1);
    for (let pos = 0; pos < total; pos++) if (lineAlpha[pos] <= WHITE_LINE_ALPHA) sizes[labels[pos]]++;
    for (let pos = 0; pos < total; pos++) if (sizes[labels[pos]] < MIN_CELL_PIXELS) labels[pos] = 0;
    const isInk = open.map((value) => 1 - value);
    const own = Uint16Array.from(labels);
    spreadLabels(own, width, height, () => true, ADOPT_REACH);
    for (let pos = 0; pos < total; pos++) if (!isInk[pos]) labels[pos] = own[pos];
    return { width, height, base: rgba, lineAlpha, labels };
  }

  // 이어진 자리끼리 같은 번호를 준다. open 은 다 쓰고 나면 비어 있다.
  function labelAreas(open, width, height) {
    const total = width * height;
    const labels = new Uint16Array(total);
    const stack = new Int32Array(total);
    let count = 0;
    for (let start = 0; start < total; start++) {
      if (!open[start]) continue;
      if (++count > 0xFFFF) throw new Error("칸이 너무 많습니다");
      let size = 0;
      stack[size++] = start;
      open[start] = 0;
      while (size > 0) {
        const pos = stack[--size];
        labels[pos] = count;
        const x = pos % width;
        if (x > 0 && open[pos - 1]) { open[pos - 1] = 0; stack[size++] = pos - 1; }
        if (x < width - 1 && open[pos + 1]) { open[pos + 1] = 0; stack[size++] = pos + 1; }
        if (pos >= width && open[pos - width]) { open[pos - width] = 0; stack[size++] = pos - width; }
        if (pos < total - width && open[pos + width]) { open[pos + width] = 0; stack[size++] = pos + width; }
      }
    }
    return { labels, count };
  }

  // 흰 바탕에 검은 선만 있는 도안은 그림 한 장에서 선과 칸을 바로 읽는다.
  function readLineArt(rgba, width, height) {
    const total = width * height;
    const lineAlpha = new Uint8Array(total);
    const open = new Uint8Array(total);
    for (let pos = 0, idx = 0; pos < total; pos++, idx += 4) {
      const luminance = rgba[idx] * 0.299 + rgba[idx + 1] * 0.587 + rgba[idx + 2] * 0.114;
      lineAlpha[pos] = luminance > 250 ? 0 : Math.round(255 - luminance);
      open[pos] = luminance > WALL_LUMINANCE ? 1 : 0;
    }
    const { labels, count } = labelAreas(open, width, height);
    const sizes = new Uint32Array(count + 1);
    for (let pos = 0; pos < total; pos++) if (lineAlpha[pos] <= WHITE_LINE_ALPHA) sizes[labels[pos]]++;
    const { owners, between, shines } = findOwners(labels, sizes, width, height);
    const isKept = Uint8Array.from(owners, (owner, label) => owner || shines.has(label) ? 1 : 0);
    const isCell = (pos) => labels[pos] && isKept[labels[pos]];
    for (let pos = 0; pos < total; pos++) {
      if (!labels[pos] || isCell(pos)) continue;
      // 틈의 흐린 테두리까지 함께 메운다. 이웃한 칸은 건드리지 않는다.
      const x = pos % width;
      const y = (pos - x) / width;
      for (let py = Math.max(0, y - 2); py <= Math.min(height - 1, y + 2); py++) {
        for (let px = Math.max(0, x - 2); px <= Math.min(width - 1, x + 2); px++) {
          const near = py * width + px;
          if (isCell(near)) continue;
          lineAlpha[near] = 255;
          rgba.fill(0, near * 4, near * 4 + 3);
        }
      }
    }
    for (let pos = 0; pos < total; pos++) labels[pos] = owners[labels[pos]];
    return { width, height, base: rgba, lineAlpha, labels, between, shines: [...shines.values()].flat() };
  }

  // 도안의 선이 만나는 곳에는 칸이 되기에 너무 작은 틈이 많다. 까맣게 메우면 그림이 뭉쳐 보이므로 이웃한 칸의 색이 이어지게 한다.
  // 작은 틈이 어느 칸을 따라 칠해질지 정한다.
  //   owners   번호 → 따라갈 칸의 번호 (칸은 제 번호, 0 = 잉크로 메움)
  //   shines   눈동자의 반짝임. 흰 종이로 남긴다. 틈의 번호 → 픽셀들
  //   between  여러 칸 사이에 낀 틈. 틈의 번호 → { owner, pixels }. 한 칸 안에 든 창살이나 점무늬는 넣지 않는다.
  //   GAP.least, GAP.peel  이보다 작은 점이나, 이만큼 벗겨 내면 남는 것이 없는 가는 틈은 눈에 안 띄므로 잉크로 메운다.
  //   GAP.past   가장 가까운 칸에 닿은 뒤 이만큼 더 나가며 둘레의 칸을 찾는다.
  //   GAP.inside 한 칸이 둘레의 이만큼을 차지하면 그 칸 안에 든 것으로 본다.
  //   GAP.share  가장 많이 맞닿은 칸의 이만큼 넘게 닿은 칸들 가운데, 많이 닿고 넓은 칸을 따른다. 틈은 대개 뒤의 바탕이 비치는 자리다.
  const GAP = { least: 12, peel: 1, past: 3, inside: 0.85, share: 0.45 };
  const SHINE = { oval: 1.35, area: [22, 130], full: [0.66, 0.92], even: 0.6, ink: 11, sides: 7 };
  function findOwners(labels, sizes, width, height) {
    const owners = Uint16Array.from(sizes, (size, label) => label && size >= MIN_CELL_PIXELS ? label : 0);
    const total = labels.length;
    const gaps = new Map();
    for (let pos = 0; pos < total; pos++) {
      const label = labels[pos];
      if (!label || owners[label]) continue;
      if (!gaps.has(label)) gaps.set(label, []);
      gaps.get(label).push(pos);
    }
    const around = (pos, visit) => {
      const x = pos % width;
      if (x > 0) visit(pos - 1);
      if (x < width - 1) visit(pos + 1);
      if (pos >= width) visit(pos - width);
      if (pos < total - width) visit(pos + width);
    };
    // 동그랗고, 둘레의 몇 방향으로는 선보다 두꺼운 먹(눈동자)에 닿아 있는 틈
    const isShine = (pixels) => {
      if (pixels.length < SHINE.area[0] || pixels.length > SHINE.area[1]) return false;
      const xs = pixels.map((pos) => pos % width);
      const ys = pixels.map((pos) => pos / width | 0);
      const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const [w, h] = [right - left + 1, bottom - top + 1];
      if (Math.max(w, h) > Math.min(w, h) * SHINE.oval || pixels.length < w * h * SHINE.full[0] || pixels.length > w * h * SHINE.full[1]) return false;
      // 반 바퀴 돌려도 겹쳐야 동그라미다.
      const has = new Set(pixels);
      if (pixels.filter((pos, at) => has.has((top + bottom - ys[at]) * width + left + right - xs[at])).length < pixels.length * SHINE.even) return false;
      let count = 0;
      for (let turn = 0; turn < 24; turn++) {
        const [dx, dy] = [Math.cos(turn * Math.PI / 12), Math.sin(turn * Math.PI / 12)];
        let isInk = true;
        for (let far = 2; far <= SHINE.ink && isInk; far++) {
          const x = Math.round((left + right) / 2 + dx * (w / 2 + far));
          const y = Math.round((top + bottom) / 2 + dy * (h / 2 + far));
          isInk = x >= 0 && y >= 0 && x < width && y < height && !labels[y * width + x];
        }
        if (isInk) count++;
      }
      return count >= SHINE.sides;
    };
    const isWide = (pixels) => {
      let left = new Set(pixels);
      for (let step = 0; step < GAP.peel && left.size > 0; step++) {
        const inside = [...left].filter((pos) => {
          let isIn = true;
          around(pos, (near) => { if (!left.has(near)) isIn = false; });
          return isIn;
        });
        left = new Set(inside);
      }
      return left.size > 0;
    };
    const between = new Map();
    const shines = new Map();
    const chosen = new Map();
    // 마지막으로 다녀간 틈의 번호
    const seen = new Uint16Array(total);
    gaps.forEach((pixels, label) => {
      if (pixels.length < GAP.least || !isWide(pixels)) return;
      if (isShine(pixels)) {
        shines.set(label, pixels);
        return;
      }
      const votes = new Map();
      pixels.forEach((pos) => { seen[pos] = label; });
      let front = pixels;
      for (let step = 0, last = ADOPT_REACH; step < last && front.length > 0; step++) {
        const next = [];
        front.forEach((pos) => around(pos, (near) => {
          if (seen[near] === label) return;
          seen[near] = label;
          const cell = owners[labels[near]];
          if (cell) votes.set(cell, (votes.get(cell) || 0) + 1);
          else next.push(near);
        }));
        if (votes.size > 0) last = Math.min(last, step + 1 + GAP.past);
        front = next;
      }
      const most = Math.max(0, ...votes.values());
      let best = 0;
      votes.forEach((count, cell) => {
        const pull = count * Math.sqrt(sizes[cell]);
        if (count < most * GAP.share || pull <= best) return;
        best = pull;
        chosen.set(label, cell);
      });
      const all = [...votes.values()].reduce((sum, count) => sum + count, 0);
      if (best > 0 && most < all * GAP.inside) between.set(label, { owner: chosen.get(label), pixels });
    });
    chosen.forEach((cell, label) => { owners[label] = cell; });
    return { owners, between, shines };
  }

  function createPaintPage({ width, height, base, lineAlpha, labels, between, shines }) {
    const regions = [];
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        const label = labels[pos];
        if (!label) continue;
        let region = regions[label];
        if (!region) region = regions[label] = { label, size: 0, minX: x, minY: y, maxX: x, maxY: y };
        if (lineAlpha[pos] <= WHITE_LINE_ALPHA) region.size++;
        if (x < region.minX) region.minX = x;
        if (x > region.maxX) region.maxX = x;
        if (y > region.maxY) region.maxY = y;
      }
    }
    return { width, height, base, lineAlpha, labels, between, shines, regions, cells: regions.filter((region) => region && region.size >= MIN_CELL_PIXELS) };
  }

  // 칸과 칸 사이의 윤곽선을 지우고 두 칸을 맞붙인다. 한 칸 안에 그은 선(수염, 잎맥)과 까맣게 칠한 자리(눈동자)는 남긴다.
  // 칸의 번호는 그대로이고, 기록이 가리키는 칸은 넓히기 전의 번호표(anchors)로 찾으므로 같은 기록으로 칠할 수 있다.
  const LINE_REACH = 7;
  // 윤곽선을 지우고 남은 토막. 이만큼 길게 이어졌거나(LONG) 점처럼 도톰할 때만(DOT) 그림의 일부로 보고 남긴다.
  const LONG = 240;
  const DOT = { size: 40, depth: 3 };
  // 선보다 두껍게(BLOT) 까맣게 메운 자리. 한 칸 안에 있거나(inside), 칸에 걸쳤어도 동그랗거나(눈동자), 아주 크면(huge) 그림의 일부라 둥글게 다듬어 남기고,
  // 칸과 칸 사이의 틈이면 둘레의 색이 그 자리까지 번지게 한다. tiny 보다 작은 칸은 눈동자의 반짝임 같은 것이라 이웃으로 치지 않는다.
  const BLOT = { depth: 7, huge: 20, tiny: 600, inside: 0.8, mostly: 0.6, round: 5 };
  // kept 는 남길 자리까지의 거리(없으면 null), gaps 는 틈에 든 픽셀들
  function findBlots({ width, height, lineAlpha, regions }, joined) {
    const thick = measureOpenness(Uint8Array.from(lineAlpha, (alpha) => alpha > 60 ? 1 : 0), width, height);
    const isFar = new Uint8Array(thick.length).fill(1);
    // 마지막으로 다녀간 덩어리의 번호
    const seen = new Uint16Array(thick.length);
    const gaps = [];
    let isEmpty = true;
    let turn = 0;
    for (let start = 0; start < thick.length; start++) {
      if (thick[start] <= BLOT.depth || seen[start]) continue;
      turn++;
      const core = [start];
      seen[start] = turn;
      // 두꺼운 자리는 종이 끝에 닿지 않으므로 줄이 바뀌는 것을 따로 보지 않는다.
      const visit = (list, pos, least) => {
        for (const to of [pos + 1, pos - 1, pos + width, pos - width]) if (thick[to] > least && seen[to] !== turn) {
          seen[to] = turn;
          list.push(to);
        }
      };
      for (let at = 0; at < core.length; at++) visit(core, core[at], BLOT.depth);
      const blot = core.slice();
      for (let ring = 0, from = 0; ring < BLOT.depth * 2.5; ring++) {
        const end = blot.length;
        for (; from < end; from++) visit(blot, blot[from], 0);
      }
      const counts = new Map();
      let total = 0;
      blot.forEach((pos) => {
        const region = regions[joined[pos]];
        if (!region || region.size < BLOT.tiny) return;
        total++;
        counts.set(region, (counts.get(region) || 0) + 1);
      });
      const deepest = core.reduce((most, pos) => Math.max(most, thick[pos]), 0);
      const share = Math.max(0, ...counts.values()) / Math.max(1, total);
      // 원이면 3.1, 세모나 뾰족한 틈이면 5를 넘는다.
      const isRound = core.length < BLOT.round * (deepest - BLOT.depth) ** 2;
      if (deepest > BLOT.huge || share >= BLOT.inside || share >= BLOT.mostly && isRound) {
        isEmpty = false;
        core.forEach((pos) => { isFar[pos] = 0; });
      } else gaps.push(...blot);
    }
    return { kept: isEmpty ? null : measureOpenness(isFar, width, height), gaps };
  }

  function removeLines({ width, height, base, lineAlpha, labels, regions, between = new Map(), shines = [] }) {
    // 칸 사이에 낀 틈은 다른 칸처럼 보아 둘레의 선을 지우고, 다 지운 뒤에 따라갈 칸으로 되돌린다.
    const joined = Uint16Array.from(labels);
    between.forEach(({ pixels }, label) => pixels.forEach((pos) => { joined[pos] = label; }));
    const next = { base: Uint8ClampedArray.from(base), lineAlpha: Uint8Array.from(lineAlpha) };
    const isNear = (pos, to) => to >= 0 && to < joined.length && Math.abs(to % width - pos % width) <= 1;
    const steps = [1, -1, width, -width];
    let edge = [];
    for (let pos = 0; pos < joined.length; pos++) if (joined[pos] && steps.some((step) => isNear(pos, pos + step) && !joined[pos + step])) edge.push(pos);
    for (let far = 0; far < LINE_REACH + BLOT.huge && edge.length > 0; far++) {
      const fresh = [];
      edge.forEach((pos) => steps.forEach((step) => {
        const to = pos + step;
        if (!isNear(pos, to) || joined[to]) return;
        joined[to] = joined[pos];
        fresh.push(to);
      }));
      edge = fresh;
    }
    const isBetween = (pos) => {
      const x = pos % width;
      const y = (pos - x) / width;
      for (const reach of [2, 4, LINE_REACH]) {
        let first = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
          const px = x + Math.round(dx * reach);
          const py = y + Math.round(dy * reach);
          // 종이 끝에 닿은 선은 테두리다.
          if (px < 0 || py < 0 || px >= width || py >= height) return true;
          const label = joined[py * width + px];
          if (label && first && label !== first) return true;
          first = first || label;
        }
      }
      return false;
    };
    const erase = (pos) => {
      next.lineAlpha[pos] = 0;
      next.base.fill(255, pos * 4, pos * 4 + 3);
    };
    const isApart = Uint8Array.from(joined, (label, pos) => label && lineAlpha[pos] && isBetween(pos) ? 1 : 0);
    for (let pos = 0; pos < joined.length; pos++) if (between.has(joined[pos])) joined[pos] = between.get(joined[pos]).owner;
    const { kept, gaps } = findBlots({ width, height, lineAlpha, regions }, joined);
    gaps.forEach((pos) => { if (joined[pos]) erase(pos); });
    for (let pos = 0; pos < joined.length; pos++) {
      if (!next.lineAlpha[pos] || !isApart[pos]) continue;
      const ink = kept ? Math.min(lineAlpha[pos], Math.max(0, Math.min(1, BLOT.depth + 1 - kept[pos])) * 255 | 0) : 0;
      if (ink === 0) erase(pos);
      else if (ink < lineAlpha[pos]) {
        next.lineAlpha[pos] = ink;
        next.base.fill(255 - ink, pos * 4, pos * 4 + 3);
      }
    }
    if (kept) kept.forEach((far, pos) => { if (far < BLOT.depth && lineAlpha[pos] === 255) joined[pos] = 0; });
    const isLeft = Uint8Array.from(next.lineAlpha, (alpha) => alpha > 60 ? 1 : 0);
    const thick = measureOpenness(isLeft, width, height);
    const stack = [];
    for (let start = 0; start < isLeft.length; start++) {
      if (isLeft[start] !== 1) continue;
      const piece = [];
      let deepest = 0;
      stack.push(start);
      isLeft[start] = 2;
      while (stack.length > 0) {
        const pos = stack.pop();
        piece.push(pos);
        deepest = Math.max(deepest, thick[pos]);
        steps.forEach((step) => { if (isNear(pos, pos + step) && isLeft[pos + step] === 1) { isLeft[pos + step] = 2; stack.push(pos + step); } });
      }
      if (piece.length < LONG && (piece.length < DOT.size || deepest < DOT.depth)) piece.filter((pos) => joined[pos]).forEach((pos) => { isLeft[pos] = 0; erase(pos); });
    }
    // 남긴 선에 닿지 않은 흐린 테두리도 함께 지운다.
    for (let pos = 0; pos < joined.length; pos++) if (next.lineAlpha[pos] && !isLeft[pos] && joined[pos] && !steps.some((step) => isNear(pos, pos + step) && isLeft[pos + step])) erase(pos);
    shines.forEach((pos) => { joined[pos] = 0; });
    return { ...createPaintPage({ width, height, ...next, labels: joined }), anchors: labels };
  }

  // 칸 가장자리에서 얼마나 들어왔는지 (0 ~ WATER_EDGE). 물감이 가장자리에 고이는 모습에 쓴다.
  function measureEdge({ width, height, lineAlpha, labels }) {
    const edge = new Uint8Array(width * height);
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        if (!labels[pos] || lineAlpha[pos] > 60) continue;
        edge[pos] = Math.min(WATER_EDGE, 1 + Math.min(x ? edge[pos - 1] : WATER_EDGE, y ? edge[pos - width] : WATER_EDGE));
      }
    }
    for (let y = height - 1, pos = width * height - 1; y >= 0; y--) {
      for (let x = width - 1; x >= 0; x--, pos--) {
        if (edge[pos]) edge[pos] = Math.min(edge[pos], 1 + Math.min(x < width - 1 ? edge[pos + 1] : WATER_EDGE, y < height - 1 ? edge[pos + width] : WATER_EDGE));
      }
    }
    return edge;
  }

  // 둘레 2픽셀까지 모두 같은 칸인 자리. 옆 칸의 색이 닿지 않으므로 제 칸이 바뀔 때만 다시 그리면 된다.
  const INNER_REACH = 2;
  function findInner({ width, height, labels }) {
    const isRow = new Uint8Array(width * height);
    const inner = new Uint8Array(width * height);
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0, run = 0; x < width; x++, pos++) {
        run = x > 0 && labels[pos] === labels[pos - 1] ? run + 1 : 1;
        if (labels[pos] && run > INNER_REACH * 2) isRow[pos - INNER_REACH] = 1;
      }
    }
    const run = new Uint16Array(width);
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        run[x] = !isRow[pos] ? 0 : y > 0 && labels[pos] === labels[pos - width] ? run[x] + 1 : 1;
        if (run[x] > INNER_REACH * 2) inner[pos - INNER_REACH * width] = 1;
      }
    }
    return inner;
  }

  const easeBetween = (from, to, value) => {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };

  // 칸 안쪽으로 얼마나 깊은 자리인지. 명암과 번호 자리가 함께 쓴다.
  function openDepth(page) {
    if (!page.depth) page.depth = measureOpenness(page.labels.map((label, pos) => label && page.lineAlpha[pos] <= 60 ? 1 : 0), page.width, page.height);
    return page.depth;
  }

  // 칸마다 가장 넓게 트인 자리 { x, y, r }. 번호를 적는 곳이다. 비슷하게 넓으면 칸의 한가운데에 가까운 쪽을 고른다.
  function findSpots(page) {
    const { width, height, labels, regions } = page;
    const depth = openDepth(page);
    const spots = [];
    for (let pos = 0; pos < labels.length; pos++) {
      const label = labels[pos];
      if (!label) continue;
      const { minX, minY, maxX, maxY } = regions[label];
      const x = pos % width;
      const y = (pos - x) / width;
      // 종이 끝에서 잘린 칸은 숫자가 종이 밖으로 나가지 않는 자리를 고른다.
      const r = Math.min(depth[pos], x, y, width - 1 - x, height - 1 - y);
      const score = r - Math.hypot(x - (minX + maxX) / 2, y - (minY + maxY) / 2) * SPOT_PULL;
      if (!spots[label] || score > spots[label].score) spots[label] = { x, y, r, score };
    }
    return spots;
  }

  // 자리마다 얼마나 진하게(+) 또는 옅게(-) 칠할지. SHADE_UNIT 으로 나눠 쓴다.
  function measureShade(page) {
    const { width, height, lineAlpha, labels, regions } = page;
    const depth = openDepth(page);
    const radius = new Float32Array(regions.length || 1);
    for (let pos = 0; pos < depth.length; pos++) if (depth[pos] > radius[labels[pos]]) radius[labels[pos]] = depth[pos];
    const shade = new Int8Array(width * height);
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        const label = labels[pos];
        if (!label) continue;
        const { minX, minY, maxX, maxY } = regions[label];
        const amount = easeBetween(SHADE_FROM, SHADE_FULL, radius[label]);
        const rim = 1 - easeBetween(0, Math.min(SHADE_REACH, radius[label] * 0.95), depth[pos]);
        const across = (x - (minX + maxX) / 2) / ((maxX - minX) / 2 + 1) * LIGHT.x + (y - (minY + maxY) / 2) / ((maxY - minY) / 2 + 1) * LIGHT.y;
        const side = Math.max(-1, Math.min(1, across)) / 2 + 0.5;
        shade[pos] = Math.round((rim * SHADE_RIM + side * SHADE_SIDE - SHADE_MIDDLE) * SHADE_STRENGTH * amount * SHADE_UNIT);
      }
    }
    // 선 밑으로 밀어 넣은 색도 옆 칸과 같은 진하기로 이어지게 한다.
    for (let pos = 0; pos < labels.length; pos++) {
      if (labels[pos] || lineAlpha[pos] === 255) continue;
      const x = pos % width;
      const near = UNDER_LINE_OFFSETS.find(({ dx, dy }) => x + dx >= 0 && x + dx < width && labels[pos + dy * width + dx]);
      if (near) shade[pos] = shade[pos + near.dy * width + near.dx];
    }
    return shade;
  }

  // 칸 안의 한 점. 가운데 줄에서 가장 길게 이어진 자리의 한가운데를 고른다.
  function findInside({ width, labels, lineAlpha }, { label, minX, minY, maxX, maxY }) {
    const middle = minY + maxY >> 1;
    for (let step = 0; step <= maxY - minY + 1; step++) {
      const y = middle + (step % 2 ? 1 : -1) * (step + 1 >> 1);
      if (y < minY || y > maxY) continue;
      let best = 0;
      let bestX = 0;
      let run = 0;
      for (let x = minX; x <= maxX + 1; x++) {
        const pos = y * width + x;
        if (x <= maxX && labels[pos] === label && lineAlpha[pos] <= WHITE_LINE_ALPHA) {
          run++;
          continue;
        }
        if (run > best) {
          best = run;
          bestX = x - 1 - (run >> 1);
        }
        run = 0;
      }
      if (best > 0) return { x: bestX, y };
    }
    return null;
  }

  root.PaintPage = {
    MIN_CELL_PIXELS, WHITE_LINE_ALPHA, WATER_EDGE, SHADE_UNIT, UNDER_LINE_OFFSETS,
    decodeLabels, decodeLineAlpha, readLineArt, readOwnArt, createPaintPage, removeLines,
    measureOpenness, measureEdge, measureShade, openDepth, findInner, findInside, findSpots
  };
})(typeof window === "undefined" ? self : window);
