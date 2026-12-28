// 색칠 엔진. 화면(DOM)을 전혀 모르는 순수 계산이라 node 시험에서 그대로 돌아간다.
//
// 도안 한 장(page)은 세 겹이다.
//   base      원본 그림 RGBA
//   lineAlpha 선의 진하기 (0 = 선 아님, 클수록 진한 선)
//   labels    픽셀마다 몇 번 칸인지 (0 = 칠할 수 없는 곳)
// 칠한 결과는 "칸 번호 → 색과 재료" 하나로만 들고 있고, 바뀐 칸 둘레만 다시 합성한다.
// 칠한 기록 하나(fill)는 { x, y, color, m, v }.
//   m  재료(pencil, water). 없으면 고르게 칠하는 마카다.
//   v  칠하는 방식. 3 부터 색연필과 수채에 명암이 들어간다. 2 로 저장된 그림은 예전처럼 고르게 칠한다.
(function() {
  // 이보다 작은 칸은 눈동자의 반짝임 같은 점이라 남은 칸으로 세지 않는다. 직접 누르면 칠해진다.
  const MIN_CELL_PIXELS = 200;
  const WHITE_LINE_ALPHA = 1;
  const UNDER_LINE_ALPHA = 18;
  const SIMILAR_COLOR_DISTANCE = 42;
  const HOLE_NEIGHBORS = 5;
  const HOLE_NEIGHBORS_IN_CELL = 8;
  const THIN_GAP_RADIUS = 2;
  const REDRAW_PADDING = 4;
  const PAINTED = 0x1000000;
  const MEDIUM_SHIFT = 25;
  const MEDIA = { pencil: 1, water: 2 };
  const MEDIUM_MASK = 3;
  const SHADED = 1 << 27;
  const SHADED_SINCE = 3;
  // 다른 번호의 칸을 눌렀을 때 고른 번호의 칸을 찾아 보는 거리 (화면 px)
  const NEARBY = 8;
  const anyCell = () => true;
  // 명암을 뺀 색과 재료
  const LOOK_MASK = SHADED - 1;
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
  // 겹쳐 칠해 진해지는 정도. slope 는 빠르기, most 는 한계
  const LAYERING = { 1: { slope: 1.7, most: 0.85, least: 0.3 }, 2: { slope: 0.9, most: 0.55, least: 0.34 } };

  const UNDER_LINE_OFFSETS = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const distance = dx * dx + dy * dy;
      if (distance > 0 && distance <= 4) UNDER_LINE_OFFSETS.push({ dx, dy, distance });
    }
  }
  const RING_OFFSETS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const GAP_DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  function packColor(hex) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    return match ? PAINTED | parseInt(match[1], 16) : 0;
  }

  function packFill(fill) {
    const color = packColor(fill.color);
    if (!color) return 0;
    const medium = MEDIA[fill.m] || 0;
    return color | medium << MEDIUM_SHIFT | (medium && fill.v >= SHADED_SINCE ? SHADED : 0);
  }

  function colorDistance(a, b) {
    return Math.abs((a >> 16 & 255) - (b >> 16 & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));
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
    // 선이 만나는 곳의 눈에 안 띄는 틈은 칠할 칸이 아니라 잉크로 본다.
    const sizes = new Uint32Array(count + 1);
    for (let pos = 0; pos < total; pos++) if (lineAlpha[pos] <= WHITE_LINE_ALPHA) sizes[labels[pos]]++;
    const isCell = (pos) => labels[pos] && sizes[labels[pos]] >= MIN_CELL_PIXELS;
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
    for (let pos = 0; pos < total; pos++) if (!isCell(pos)) labels[pos] = 0;
    return { width, height, base: rgba, lineAlpha, labels };
  }

  function createPaintPage({ width, height, base, lineAlpha, labels }) {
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
    return { width, height, base, lineAlpha, labels, regions, cells: regions.filter((region) => region && region.size >= MIN_CELL_PIXELS) };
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

  // 견본 칠하기. 닮은 칸은 같은 색으로 묶어, 안에서 바깥 순서로 돌려준다.
  //   isRadial  가운데에서 퍼지는 그림이면 같은 거리에 있는 칸끼리, 되풀이되는 무늬면 모양이 같은 칸끼리 묶는다.
  function suggestFills(page, colors, medium, isRadial) {
    const groups = new Map();
    page.cells.forEach((cell) => {
      const point = findInside(page, cell);
      if (!point) return;
      const distance = Math.hypot((cell.minX + cell.maxX) / 2 - page.width / 2, (cell.minY + cell.maxY) / 2 - page.height / 2);
      const key = isRadial
        ? Math.round(distance / 18) + "|" + Math.round(Math.log2(cell.size) * 1.5)
        : [cell.maxX - cell.minX, cell.maxY - cell.minY].map((length) => Math.round(length / 12)).join("|") + "|" + Math.round(Math.log2(cell.size) * 2);
      if (!groups.has(key)) groups.set(key, { distance, points: [], cells: [] });
      groups.get(key).points.push(point);
      groups.get(key).cells.push(cell);
    });
    // 거의 모든 칸이 같은 모양이면 한 색이 되어 버린다. 이웃한 자리끼리 번갈아 네 묶음으로 나눈다.
    const list = [...groups.values()].flatMap((group) => {
      if (group.points.length < page.cells.length * 0.6) return [group];
      const parts = Array.from({ length: 4 }, (_, part) => ({ distance: group.distance + part, points: [] }));
      group.cells.forEach((cell, index) => {
        const column = Math.round(cell.minX / (cell.maxX - cell.minX + 1));
        const row = Math.round(cell.minY / (cell.maxY - cell.minY + 1));
        parts[(column + row) % 2 * 2 + index % 2].points.push(group.points[index]);
      });
      return parts;
    });
    return list.sort((a, b) => a.distance - b.distance).map(({ points }, index) => points.map((point) => {
      const fill = { ...point, color: colors[index * 3 % colors.length], v: SHADED_SINCE };
      return MEDIA[medium] ? { ...fill, m: medium } : fill;
    }));
  }

  function createPaintSession(page) {
    const { width, height, base, lineAlpha, labels, regions, cells } = page;
    const pixels = new Uint8ClampedArray(base);
    const colors = new Uint32Array(regions.length || 1);
    const inner = page.inner || (page.inner = findInner(page));
    let painted = new Map();
    // previewFill 로 계산해 둔 겹 (칸 번호 → { color, layer }). 그 칸이 정말 칠해지면 다시 계산하지 않고 옮겨 쓴다.
    const previews = new Map();

    function colorAt(x, y) {
      return x < 0 || y < 0 || x >= width || y >= height ? 0 : colors[labels[y * width + x]];
    }

    // 선 밑으로 색을 살짝 밀어 넣어 칸과 선 사이에 흰 틈이 보이지 않게 한다.
    function colorUnderLine(x, y) {
      let best = 0;
      let bestDistance = Infinity;
      for (const offset of UNDER_LINE_OFFSETS) {
        if (offset.distance >= bestDistance) continue;
        const color = colorAt(x + offset.dx, y + offset.dy);
        if (!color) continue;
        best = color;
        bestDistance = offset.distance;
      }
      return best;
    }

    // 사방이 칠해진 점 하나짜리 구멍을 메운다.
    function colorAroundHole(x, y, needed) {
      const near = [];
      for (const [dx, dy] of RING_OFFSETS) {
        const color = colorAt(x + dx, y + dy);
        if (color) near.push({ color, distance: dx * dx + dy * dy });
      }
      if (near.length < needed) return 0;
      let best = 0;
      let bestCount = 0;
      let bestDistance = Infinity;
      for (const ref of near) {
        let count = 0;
        let nearest = ref;
        for (const other of near) {
          if (colorDistance(ref.color, other.color) > SIMILAR_COLOR_DISTANCE) continue;
          count++;
          if (other.distance < nearest.distance) nearest = other;
        }
        if (count < needed) continue;
        if (count > bestCount || count === bestCount && nearest.distance < bestDistance) {
          best = nearest.color;
          bestCount = count;
          bestDistance = nearest.distance;
        }
      }
      return best;
    }

    function firstColorToward(x, y, dx, dy) {
      for (let distance = 1; distance <= THIN_GAP_RADIUS; distance++) {
        const color = colorAt(x + dx * distance, y + dy * distance);
        if (color) return { color, distance };
      }
      return null;
    }

    function isLightBasePixel(pos) {
      const idx = pos * 4;
      const r = base[idx];
      const g = base[idx + 1];
      const b = base[idx + 2];
      return r * 0.299 + g * 0.587 + b * 0.114 >= 220 && Math.max(r, g, b) - Math.min(r, g, b) <= 72;
    }

    // 같은 색 사이에 낀 1~3픽셀 틈을 메운다.
    function colorAcrossGap(x, y, pos) {
      let best = null;
      for (const [dx, dy] of GAP_DIRECTIONS) {
        const before = firstColorToward(x, y, -dx, -dy);
        if (!before) continue;
        const after = firstColorToward(x, y, dx, dy);
        if (!after || colorDistance(before.color, after.color) > SIMILAR_COLOR_DISTANCE) continue;
        const span = before.distance + after.distance;
        const nearest = before.distance <= after.distance ? before : after;
        if (!best || span < best.span || span === best.span && nearest.distance < best.nearest.distance) best = { span, nearest };
      }
      if (!best || !labels[pos] && !isLightBasePixel(pos)) return 0;
      return best.nearest.color;
    }

    function visibleColor(x, y, pos) {
      const own = colors[labels[pos]];
      if (own || inner[pos]) return own;
      if (lineAlpha[pos] >= UNDER_LINE_ALPHA) return colorUnderLine(x, y);
      const inCell = labels[pos] && lineAlpha[pos] <= WHITE_LINE_ALPHA;
      return colorAroundHole(x, y, inCell ? HOLE_NEIGHBORS_IN_CELL : HOLE_NEIGHBORS) || colorAcrossGap(x, y, pos);
    }

    // 재료의 결은 처음 쓸 때 한 번만 준비한다.
    let texture = null;
    function openTexture() {
      const { PENCIL_SIZE, WATER_SIZE, getPencilTiles, getWaterTile } = window.PaintTexture;
      if (!page.edge) page.edge = measureEdge(page);
      return { pencilSize: PENCIL_SIZE, waterSize: WATER_SIZE, pencil: getPencilTiles(), water: getWaterTile(), edge: page.edge };
    }

    function pencilDepth(x, y, label) {
      const size = texture.pencilSize;
      const tile = texture.pencil[label & 3];
      return tile[(y + label * 53 & size - 1) * size + (x + label * 97 & size - 1)] / 255;
    }

    function waterDepth(x, y, pos) {
      const size = texture.waterSize;
      const { edge } = texture;
      const label = labels[pos];
      const cloud = texture.water[(y + label * 71 & size - 1) * size + (x + label * 131 & size - 1)] / 255;
      const pooled = edge[pos] ? (WATER_EDGE - edge[pos]) / WATER_EDGE : 0;
      return 0.5 + cloud * 0.62 + pooled * pooled * 0.34;
    }

    const openShade = () => page.shade || (page.shade = measureShade(page));

    // 진한 자리는 검정을 섞지 않고 같은 색을 한 번 더 겹친 것처럼 만든다. 그래야 탁해지지 않는다.
    function shadePixel(idx, color, depth, paper, { slope, most, least }) {
      const cover = Math.max(least, Math.min(1, depth));
      const layered = Math.max(0, Math.min(most, (depth - 1) * slope));
      for (let channel = 0; channel < 3; channel++) {
        const value = color >> 16 - channel * 8 & 255;
        pixels[idx + channel] = Math.round((value * (1 - layered) + value * value / 255 * layered) * cover * paper + 255 * (1 - cover) * paper);
      }
    }

    // 처음 문지르는 순간 멈칫하지 않도록 결과 명암을 미리 준비한다.
    // 한 번 부를 때마다 한 가지만 준비하고, 더 준비할 것이 있으면 true 를 돌려준다. 그 사이에 손의 움직임을 받을 수 있다.
    const preparations = [
      () => window.PaintTexture.getPencilTiles(),
      () => window.PaintTexture.getWaterTile(),
      () => { texture = texture || openTexture(); },
      () => openDepth(page),
      openShade
    ];
    function warmUp() {
      if (preparations.length > 0) preparations.shift()();
      return preparations.length > 0;
    }

    // isChanged[칸 번호] 가 1 인 칸과, 그 색이 닿을 수 있는 둘레만 다시 그린다.
    function compose(bounds, isChanged) {
      for (let y = bounds.minY; y <= bounds.maxY; y++) {
        for (let x = bounds.minX; x <= bounds.maxX; x++) {
          const pos = y * width + x;
          const label = labels[pos];
          if (!isChanged[label] && (colors[label] || inner[pos])) continue;
          const idx = pos * 4;
          const color = visibleColor(x, y, pos);
          if (!color) {
            pixels[idx] = base[idx];
            pixels[idx + 1] = base[idx + 1];
            pixels[idx + 2] = base[idx + 2];
            continue;
          }
          const paper = 1 - lineAlpha[pos] / 255;
          const medium = color >>> MEDIUM_SHIFT & MEDIUM_MASK;
          if (medium && !texture) texture = openTexture();
          // 1보다 작으면 그만큼 종이가 비치고, 1보다 크면 물감이 고여 진해진다.
          const depth = medium === 0 ? 1 : medium === MEDIA.pencil ? pencilDepth(x, y, labels[pos]) : waterDepth(x, y, pos);
          if (color & SHADED) {
            shadePixel(idx, color, depth + openShade()[pos] / SHADE_UNIT, paper, LAYERING[medium]);
            continue;
          }
          const white = depth < 1 ? 255 * (1 - depth) : 0;
          const strength = (depth < 1 ? depth : 1 - (depth - 1) * 0.75) * paper;
          pixels[idx] = Math.round((color >> 16 & 255) * strength + white * paper);
          pixels[idx + 1] = Math.round((color >> 8 & 255) * strength + white * paper);
          pixels[idx + 2] = Math.round((color & 255) * strength + white * paper);
        }
      }
    }

    function labelAt(x, y) {
      return x < 0 || y < 0 || x >= width || y >= height ? 0 : labels[y * width + x];
    }

    // fills 전체를 받아 달라진 칸만 다시 그린다. 칠하기·되돌리기·처음부터가 모두 이 길을 쓴다.
    // 돌려주는 값은 다시 그린 범위이고, 바뀐 것이 없으면 null.
    function applyFills(fills) {
      const next = new Map();
      for (const fill of fills || []) {
        const label = labelAt(fill.x, fill.y);
        const color = packFill(fill);
        if (label && color) next.set(label, color);
      }
      const isChanged = new Uint8Array(colors.length);
      const areas = [];
      const change = (label, color) => {
        colors[label] = color;
        isChanged[label] = 1;
        areas.push(withPadding(regions[label]));
      };
      painted.forEach((_, label) => { if (!next.has(label)) change(label, 0); });
      next.forEach((color, label) => { if (colors[label] !== color) change(label, color); });
      painted = next;
      if (areas.length === 0) return null;
      const bounds = areas.reduce(joinBounds);
      const ready = areas.length === 1 && previews.get(isChanged.indexOf(1));
      // 옆 칸의 색에 따라 달라지는 픽셀이 있으므로, 그림이 바뀌면 계산해 둔 겹은 모두 버린다.
      previews.clear();
      if (ready && ready.color === colors[ready.layer.label]) {
        pasteLayer(ready.layer);
        return bounds;
      }
      // 흩어진 칸 몇 개만 바뀌었으면 그 사이의 넓은 자리는 훑지 않는다.
      const isScattered = areas.reduce((sum, area) => sum + sizeOf(area), 0) < sizeOf(bounds);
      (isScattered ? areas : [bounds]).forEach((area) => compose(area, isChanged));
      return bounds;
    }

    const sizeOf = ({ minX, minY, maxX, maxY }) => (maxX - minX + 1) * (maxY - minY + 1);
    const joinBounds = (a, b) => ({ minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) });

    function withPadding({ minX, minY, maxX, maxY }) {
      return {
        minX: Math.max(0, minX - REDRAW_PADDING),
        minY: Math.max(0, minY - REDRAW_PADDING),
        maxX: Math.min(width - 1, maxX + REDRAW_PADDING),
        maxY: Math.min(height - 1, maxY + REDRAW_PADDING)
      };
    }

    function pasteLayer({ x, y, width: layerWidth, height: layerHeight, data }) {
      const from = new Uint32Array(data.buffer);
      const to = new Uint32Array(pixels.buffer);
      for (let row = 0, pos = 0; row < layerHeight; row++) {
        for (let at = (y + row) * width + x, end = at + layerWidth; at < end; at++, pos++) if (from[pos]) to[at] = from[pos];
      }
    }

    // 칠했을 때 달라질 픽셀만 담은 투명한 한 겹. 붓이 지나간 자리부터 조금씩 보여 줄 때 쓴다. 지금 그림은 바꾸지 않는다.
    //   points  칸 안에 고르게 뿌린 점. 얼마나 문질렀는지 잰다.
    function previewFill(fill) {
      const label = labelAt(fill.x, fill.y);
      const region = regions[label];
      const color = packFill(fill);
      if (!region || !color) return null;
      const { minX, minY, maxX, maxY } = withPadding(region);
      const layerWidth = maxX - minX + 1;
      const layerHeight = maxY - minY + 1;
      const rows = Array.from({ length: layerHeight }, (_, row) => {
        const from = ((minY + row) * width + minX) * 4;
        return pixels.slice(from, from + layerWidth * 4);
      });
      const previous = colors[label];
      colors[label] = color;
      const isChanged = new Uint8Array(colors.length);
      isChanged[label] = 1;
      compose({ minX, minY, maxX, maxY }, isChanged);
      colors[label] = previous;
      const data = new Uint8ClampedArray(layerWidth * layerHeight * 4);
      rows.forEach((row, index) => {
        const from = ((minY + index) * width + minX) * 4;
        const to = index * layerWidth * 4;
        for (let i = 0; i < row.length; i += 4) {
          if (pixels[from + i] === row[i] && pixels[from + i + 1] === row[i + 1] && pixels[from + i + 2] === row[i + 2]) continue;
          data[to + i] = pixels[from + i];
          data[to + i + 1] = pixels[from + i + 1];
          data[to + i + 2] = pixels[from + i + 2];
          data[to + i + 3] = 255;
        }
        pixels.set(row, from);
      });
      const step = Math.max(2, Math.round(Math.sqrt(region.size / 220)));
      const points = [];
      for (let y = region.minY; y <= region.maxY; y += step) {
        for (let x = region.minX; x <= region.maxX; x += step) {
          if (labels[y * width + x] === label) points.push({ x, y });
        }
      }
      const layer = { label, size: region.size, x: minX, y: minY, width: layerWidth, height: layerHeight, data, points };
      previews.set(label, { color, layer });
      return layer;
    }

    // 아직 칠하지 않은 칸이면 그 번호, 아니면 0
    // allows(칸 번호) 를 주면 그 칸들만 본다. 번호 따라 칠할 때 고른 번호의 칸이다.
    function emptyCellAt(x, y, allows = anyCell) {
      const label = labelAt(x, y);
      return label && !colors[label] && regions[label].size >= MIN_CELL_PIXELS && allows(label) ? label : 0;
    }

    function findNearestCell(x, y, radius, accept) {
      let best = null;
      let bestDistance = Infinity;
      const look = (px, py) => {
        if (px < 0 || py < 0 || px >= width || py >= height) return;
        const pos = py * width + px;
        const region = regions[labels[pos]];
        if (!region || region.size < MIN_CELL_PIXELS || lineAlpha[pos] > WHITE_LINE_ALPHA || !accept(region.label)) return;
        const distance = (px - x) * (px - x) + (py - y) * (py - y);
        if (distance < bestDistance) {
          best = { x: px, y: py };
          bestDistance = distance;
        }
      };
      for (let r = 1; r <= radius && !best; r++) {
        for (let d = -r; d <= r; d++) {
          look(x + d, y - r);
          look(x + d, y + r);
          look(x - r, y + d);
          look(x + r, y + d);
        }
      }
      return best;
    }

    // 누른 자리에서 실제로 칠할 점을 고른다. 칠할 곳이 없으면 null.
    // reach 는 화면 1px 이 그림에서 몇 픽셀인지로, 손가락 굵기만큼의 여유를 정한다.
    function findTarget(x, y, color, reach = 1, medium, allows = anyCell) {
      const selected = packFill({ color, m: medium });
      const isSame = (candidate) => (colors[candidate] & LOOK_MASK) === selected;
      const label = labelAt(x, y);
      const region = regions[label];
      const isUnpainted = (candidate) => !colors[candidate] && allows(candidate);
      // 다른 번호의 칸을 눌렀으면, 손가락 바로 옆에 있는 고른 번호의 칸만 칠한다.
      if (region && !allows(label)) return findNearestCell(x, y, Math.round(reach * NEARBY), isUnpainted);
      if (region && region.size > 0) {
        if (!isSame(label)) return { x, y };
        // 이미 같은 색이면 바로 옆 작은 빈칸을 누르려던 것으로 본다.
        return findNearestCell(x, y, Math.max(26, Math.round(reach * 22)), isUnpainted);
      }
      const radius = Math.max(12, Math.round(reach * 12));
      const onLine = !label && labelAt(x, y) === 0 && x >= 0 && y >= 0 && x < width && y < height && lineAlpha[y * width + x] > 0;
      return findNearestCell(x, y, radius, onLine ? (candidate) => !isSame(candidate) && allows(candidate) : isUnpainted);
    }

    function getProgress() {
      const done = cells.reduce((count, cell) => count + (colors[cell.label] ? 1 : 0), 0);
      const total = cells.length;
      // 한 칸이라도 남으면 100%로 반올림하지 않는다.
      const percent = total === 0 || done === total ? 100 : Math.min(99, Math.round(done / total * 100));
      return { done, total, left: total - done, percent };
    }

    // 위에서 아래로, 같은 줄에서는 왼쪽부터 읽는 순서로 돌려준다.
    function getRemainingCells(allows = anyCell) {
      const row = (cell) => Math.floor((cell.minY + cell.maxY) / 2 / height * 8);
      return cells.filter((cell) => !colors[cell.label] && allows(cell.label)).sort((a, b) => row(a) - row(b) || a.minX - b.minX || a.minY - b.minY);
    }

    function paintRemainingMask(rgba, hex, allows) {
      const color = packColor(hex);
      const left = new Uint8Array(colors.length);
      getRemainingCells(allows).forEach((cell) => { left[cell.label] = 1; });
      for (let pos = 0, idx = 0; pos < labels.length; pos++, idx += 4) {
        const on = left[labels[pos]];
        rgba[idx] = color >> 16 & 255;
        rgba[idx + 1] = color >> 8 & 255;
        rgba[idx + 2] = color & 255;
        rgba[idx + 3] = on ? 255 : 0;
      }
    }

    return { page, width, height, pixels, warmUp, applyFills, previewFill, findTarget, labelAt, emptyCellAt, getProgress, getRemainingCells, paintRemainingMask };
  }

  window.PaintEngine = { decodeLabels, decodeLineAlpha, readLineArt, readOwnArt, createPaintPage, createPaintSession, suggestFills, findInside, findSpots, measureOpenness };
})();
