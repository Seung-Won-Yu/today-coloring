// 색칠 엔진. 읽어 둔 도안(paint-page.js)에 색을 칠한다. 화면(DOM)을 전혀 모르는 순수 계산이라 node 시험에서 그대로 돌아간다.
// 바탕은 "칸 번호 → 색과 재료" 하나로 들고 있고, 그 위에 붓질과 그러데이션(ink.js)을 얹는다. 바뀐 칸 둘레만 다시 합성한다.
//
// 칠한 기록(fills)은 칠한 순서대로 쌓인다. 기록 하나의 모양은 다음과 같다.
//   칸 채우기    { x, y, color, m, v }
//   그러데이션    { x, y, color, m, v, to, g, k }   to 는 끝 색, g 는 [시작 가로, 세로, 끝 가로, 세로], k 1 은 둥글게
//   붓질        { x, y, color, m, v, s, w, o, f } s 는 점들(stroke.js), w 는 굵기, o 는 진하기(%), f 1 은 선을 넘어 칠하기
//   함께 쓰는 것  r [돌리는 수, 뒤집는지]  짝이 되는 자리에도 똑같이 칠한다 (symmetry.js)
//   m  재료 (materials.js). 없으면 고르게 칠하는 마카다. erase 는 지우개, blend 는 블렌딩.
//   v  칠하는 방식. 3 부터 결이 있는 재료에 명암이 들어가고, 4 부터 수채가 물처럼 번진다. 5 로 칠하기 시작한 그림은 윤곽선이 옆 색으로 물든다.
//      6 부터 붓질이 문지르는 만큼 쌓인다 (rub.js). 쌓이지 않는 지우개와 블렌딩의 붓질은 5 로 적는다.
//      7 부터 색연필과 크레용이 다른 재료 위에서도 제가 문지른 만큼만 짙어진다.
//      그보다 앞의 번호로 저장된 그림은 예전 모습 그대로 칠한다.
(function() {
  const { MIN_CELL_PIXELS, WHITE_LINE_ALPHA, UNDER_LINE_OFFSETS, findInner, findInside } = window.PaintPage;
  const { CODES, WASH } = window.Materials;
  const { SPREAD, tone, openSeams, stain, sheetOf } = window.LineColor;
  const UNDER_LINE_ALPHA = 18;
  const SIMILAR_COLOR_DISTANCE = 42;
  const HOLE_NEIGHBORS = 5;
  const HOLE_NEIGHBORS_IN_CELL = 8;
  const THIN_GAP_RADIUS = 2;
  const REDRAW_PADDING = 4;
  // 붓이 종이를 이만큼(0~255) 덮었으면 옆의 선이 다 물든다.
  const SOAKED = 140;
  // 색(24칸) 위로 칠했는지, 재료(3칸), 명암, 그러데이션인지를 한 숫자에 담는다.
  const PAINTED = 1 << 24;
  const MEDIUM_SHIFT = 25;
  const MEDIUM_MASK = 7;
  const SHADED = 1 << 28;
  const BLENDED = 1 << 29;
  // 재료의 세 칸이 다 찼다. 수채에 붙으면 물 번짐이 있는 수채, 재료가 비어 있는데 붙으면 유리다.
  const WASHED = 1 << 30;
  const SHADED_SINCE = 3;
  const WASHED_SINCE = 4;
  const STAINED_SINCE = 5;
  // 명암이 없던 때의 v
  const FLAT = 2;
  // 새로 칠할 때 적는 v
  const LATEST = window.Rub.LATEST;
  // 붓질을 새로 적을 때의 v. 쌓이지 않는 지우개와 블렌딩은 나중에 방식이 바뀌어도 그대로 열리도록 앞 번호로 적는다.
  const pickStrokeLook = (name) => window.Rub.canRub(name) ? LATEST : STAINED_SINCE;
  // 붓으로 이만큼 채운 칸은 칠한 칸으로 센다.
  const ENOUGH_COVER = 0.5;
  // 붓질을 바로 되돌릴 수 있게 들고 있는 긋기 전 모습의 크기 (픽셀)
  const PATCH_LIMIT = 9000000;
  // 첫 붓질이 멈칫하지 않게 미리 그어 보는 점의 수
  const REHEARSAL = 24;
  const NONE = [];
  // 명암을 뺀 색과 재료
  const LOOK_MASK = SHADED - 1;
  const mediumOf = (packed) => packed >>> MEDIUM_SHIFT & MEDIUM_MASK;
  const lookOf = (packed) => packed & (LOOK_MASK | BLENDED | (mediumOf(packed) ? 0 : WASHED));

  // 재료를 얹을 때의 번호 (materials.js)
  const codeOf = (packed) => !(packed & WASHED) ? mediumOf(packed) : mediumOf(packed) ? WASH : CODES.glass;

  const RING_OFFSETS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const GAP_DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  function packColor(hex) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    return match ? PAINTED | parseInt(match[1], 16) : 0;
  }

  // 유리 붓이 지나가 납선이 된 자리 (ink.js 의 touched)
  const { LEADED, MARK_MASK } = window.Ink;

  const isErasing = (fill) => fill.m === "erase";
  // 이 그림을 이어 칠할 때 쓸 v. 예전에 칠하던 그림의 느낌이 중간에 바뀌지 않게, 채운 칸들이 쓰던 방식을 따른다.
  // 붓질, 그러데이션, 지우개는 예전 그림에서도 늘 새 방식으로 적히므로 보지 않는다.
  function pickLook(fills) {
    const plain = fills.filter((fill) => !fill.s && !fill.to && !isErasing(fill));
    return plain.length === 0 ? LATEST : Math.max(FLAT, ...plain.map((fill) => fill.v || 0));
  }
  // 색을 얹은 기록의 수. 지우거나 섞기만 한 것은 칠한 것으로 치지 않는다.
  const countPaint = (fills) => fills.filter((fill) => !isErasing(fill) && fill.m !== "blend").length;

  function packFill(fill) {
    if (isErasing(fill)) return 0;
    const color = packColor(fill.to ? window.Ink.mixColors(fill.color, fill.to) : fill.color);
    if (!color) return 0;
    if (fill.m === "glass") return color | WASHED | (fill.to ? BLENDED : 0);
    const medium = CODES[fill.m] || 0;
    return color | medium << MEDIUM_SHIFT | (medium && fill.v >= SHADED_SINCE ? SHADED : 0) | (medium === CODES.water && fill.v >= WASHED_SINCE ? WASHED : 0) | (fill.to ? BLENDED : 0);
  }

  function colorDistance(a, b) {
    return Math.abs((a >> 16 & 255) - (b >> 16 & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));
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
      const fill = { ...point, color: colors[index * 3 % colors.length], v: LATEST };
      return CODES[medium] ? { ...fill, m: medium } : fill;
    }));
  }

  function createPaintSession(page) {
    const { width, height, base, lineAlpha, labels, regions, cells, anchors = labels } = page;
    // paint 는 검은 선 밑에 색만 얹은 그림, pixels 는 거기에 선까지 물들인 보여 줄 그림
    const paint = new Uint8ClampedArray(base);
    const pixels = new Uint8ClampedArray(base);
    const colors = new Uint32Array(regions.length || 1);
    const inner = page.inner || (page.inner = findInner(page));
    const materials = window.Materials.createMaterials(page, paint);
    const preparations = [...materials.preparations, () => { if (!page.isPicture) openSeams(page); }];
    // 칸마다 지금 얹혀 있는 기록들. 칸을 새로 채우면 그 앞의 것은 모두 덮인다.
    let layers = new Map();
    // 칠한 칸으로 세는지
    const filled = new Uint8Array(regions.length || 1);
    // 방금 그은 붓질들의 긋기 전 모습. 맨 끝부터 되돌린다.
    const patches = [];
    let ink = null;
    // 마지막으로 받은 기록
    let applied = NONE;
    // 윤곽선이 물드는 그림인지. 맨 처음 칠한 기록이 정한다. 예전에 칠하던 그림을 이어 칠해도 선이 갑자기 바뀌지 않는다.
    let isStained = false;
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

    // 붓질 겹은 처음 붓을 쓸 때 만든다. 칸만 채우는 그림에서는 메모리를 쓰지 않는다.
    function openInk() {
      if (ink) return ink;
      ink = window.Ink.createInk(page, paint, materials);
      // 이미 채운 칸은 종이가 다 가려진 것으로 적어 둔다. 그래야 지우개로 조금 지워도 칠한 칸으로 남는다.
      layers.forEach((stack, label) => { if (isBase(stack[0])) ink.clearCell(label, true); });
      return ink;
    }

    // 준비할 것을 하나씩 해 두고, 더 남았는지 알려 준다. tip 은 쥐고 있는 붓. 붓질하지 않을 때는 주지 않는다.
    const readyTips = new Set();
    function warmUp(tip) {
      const isWaiting = () => preparations.length > 0 || Boolean(tip) && !readyTips.has(tip);
      if (preparations.length > 0) preparations.shift()();
      else if (isWaiting()) {
        readyTips.add(tip);
        openInk();
        window.Rub.prepare(tip);
        rehearse(tip);
      }
      return isWaiting();
    }

    // 처음 도는 계산은 느려서 첫 붓질이 멈칫한다. 가장 넓은 칸에 한 번 그었다가 거두어 미리 익혀 둔다. 캔버스에는 옮기지 않는다.
    // 긋는 중에는 그 붓질과 자리를 나눠 쓰므로 하지 않는다.
    let isDrawing = false;
    function rehearse(tip) {
      if (isDrawing || !window.Rub.canRub(tip)) return;
      const widest = regions.reduce((best, region, label) => region && region.size > (best ? regions[best].size : 0) ? label : best, 0);
      if (!widest) return;
      // 고리처럼 가운데가 빈 칸도 있으므로, 가운데 줄에서 그 칸의 자리를 찾는다.
      const { minX, minY, maxX, maxY } = regions[widest];
      const cy = minY + maxY >> 1;
      const spots = Array.from({ length: maxX - minX + 1 }, (_, at) => minX + at).filter((x) => labels[cy * width + x] === widest);
      if (spots.length === 0) return;
      const cx = spots[spots.length >> 1];
      const fill = { x: cx, y: cy, color: "#808080", v: LATEST, w: 40, m: tip };
      if (applied.length === 0) chooseLines([fill]);
      const stroke = openInk().openStroke(fill);
      for (let step = 0; step < REHEARSAL; step++) {
        stroke.add({ x: cx + (step % 2 ? 40 : -40), y: cy + step * 2 - REHEARSAL, p: 0.6 });
        publish(stroke.flush());
      }
      publish(stroke.cancel());
    }

    // isChanged[칸 번호] 가 1 인 칸과, 그 색이 닿을 수 있는 둘레만 다시 그린다. 붓질이 얹힌 자리는 그대로 둔다.
    function compose(bounds, isChanged) {
      for (let y = bounds.minY; y <= bounds.maxY; y++) {
        for (let x = bounds.minX; x <= bounds.maxX; x++) {
          const pos = y * width + x;
          const label = labels[pos];
          if (!isChanged[label] && (colors[label] || inner[pos])) continue;
          if (ink && ink.touched[pos] && !isChanged[ink.owners[pos]]) continue;
          const color = visibleColor(x, y, pos);
          if (!color) {
            const idx = pos * 4;
            paint[idx] = base[idx];
            paint[idx + 1] = base[idx + 1];
            paint[idx + 2] = base[idx + 2];
            continue;
          }
          materials.tint(pos, x, y, color >> 16 & 255, color >> 8 & 255, color & 255, codeOf(color), (color & SHADED) !== 0);
        }
      }
    }

    // 물드는 그림인지 정한다. 정해진 것이 바뀌면 흰 종이에서 다시 칠해야 하므로 그때 true 를 돌려준다.
    function chooseLines(fills) {
      const next = fills.length > 0 ? fills[0].v >= STAINED_SINCE && !page.isPicture : isStained;
      if (next === isStained) return false;
      isStained = next;
      materials.setStained(next);
      return layers.size > 0;
    }

    function clearPaper() {
      paint.set(base);
      colors.fill(0);
      filled.fill(0);
      layers = new Map();
      patches.length = 0;
      previews.clear();
      ink = null;
    }

    // 선에 밸 색. fresh 는 방금 새로 채워 본 칸이라 그 위의 붓질을 보지 않는다. 유리는 납선이라 물들지 않는다.
    const readStain = (fresh) => (pos) => {
      const label = labels[pos];
      const laid = ink && label !== fresh ? ink.touched[pos] : 0;
      const packed = colors[label];
      if ((laid & MARK_MASK) === LEADED || !laid && (!packed || codeOf(packed) === CODES.glass)) return 0;
      tone[0] = laid ? paint[pos * 4] : packed >> 16 & 255;
      tone[1] = laid ? paint[pos * 4 + 1] : packed >> 8 & 255;
      tone[2] = laid ? paint[pos * 4 + 2] : packed & 255;
      // 물을 많이 탄 붓질처럼 옅게 덮은 자리도 선에는 또렷하게 밴다.
      return laid ? Math.min(1, ink.cover[pos] / SOAKED) : 1;
    };

    // 칠한 것을 보여 줄 그림으로 옮긴다. 물든 선은 칠한 자리보다 조금 더 나가므로 그만큼 넓힌 범위들을 돌려준다.
    function publish(areas, fresh = 0) {
      return areas.map((area) => {
        const wide = isStained ? widen(area, SPREAD) : area;
        for (let y = wide.minY; y <= wide.maxY; y++) {
          const [from, to] = [(y * width + wide.minX) * 4, (y * width + wide.maxX + 1) * 4];
          pixels.set(paint.subarray(from, to), from);
        }
        if (isStained) stain(page, pixels, wide, readStain(fresh));
        return wide;
      });
    }

    function labelAt(x, y) {
      return x < 0 || y < 0 || x >= width || y >= height ? 0 : labels[y * width + x];
    }

    // ── 기록을 그림으로 ──

    const isCell = (label) => label > 0 && Boolean(regions[label]);

    // 이 기록이 닿는 칸 번호들
    const reaches = new WeakMap();
    function labelsOf(fill) {
      if (!reaches.has(fill)) {
        const found = fill.r || fill.s ? openInk().imagesOf(fill).map(({ label }) => label) : [fill.x < 0 || fill.y < 0 || fill.x >= width || fill.y >= height ? 0 : anchors[fill.y * width + fill.x]];
        reaches.set(fill, fill.f ? findCrossed(fill) : [...new Set(found)].filter(isCell));
      }
      return reaches.get(fill);
    }

    // 선을 넘어 칠한 붓질이 지나간 칸들. 한 번 그어 보고 되돌려 알아낸다.
    function findCrossed(fill) {
      const stroke = openInk().openStroke(fill);
      window.Stroke.readPoints(fill.s).forEach(stroke.add);
      stroke.cancel();
      return [...stroke.labels()].filter(isCell);
    }

    // 칸 하나에 쌓이는 기록들. 칸을 통째로 바꾸는 기록이 오면 앞의 것은 버린다.
    function stackLayers(fills) {
      const next = new Map();
      for (const fill of fills) {
        if (!fill.s && !isErasing(fill) && !packFill(fill)) continue;
        for (const label of labelsOf(fill)) {
          const stack = next.get(label);
          if (!fill.s) next.set(label, isErasing(fill) ? NONE : [fill]);
          else if (stack && stack !== NONE) stack.push(fill);
          else next.set(label, [fill]);
        }
      }
      return next;
    }

    const isSame = (a, b) => a.length === b.length && a.every((fill, index) => fill === b[index]);
    const isBase = (fill) => Boolean(fill) && !fill.s;

    function countCell(label) {
      const stack = layers.get(label) || NONE;
      const strokes = isBase(stack[0]) ? stack.slice(1) : stack;
      filled[label] = strokes.length === 0 || isBase(stack[0]) && !strokes.some(isErasing) ? Number(isBase(stack[0])) : Number(ink.measureCover(label) >= ENOUGH_COVER);
    }

    // 마지막 붓질 하나를 되돌리는 것이면 다시 그리지 않고 긋기 전 모습을 붙인다.
    function undoStroke(changed, next) {
      const last = patches[patches.length - 1];
      if (!last || changed.length !== last.labels.length) return null;
      const fits = changed.every((label) => {
        const now = layers.get(label) || NONE;
        return now[now.length - 1] === last.fill && isSame(now.slice(0, -1), next.get(label) || NONE);
      });
      if (!fits) return null;
      patches.pop();
      ink.pastePatch(last.patch);
      return last.patch.map(({ area }) => area);
    }

    // 긋기 전 모습은 네모난 조각이라 둘레의 다른 칸도 들어 있다. 그 자리를 다시 그렸으면 그 조각과 그보다 앞의 조각은 버린다.
    function dropPatches(areas) {
      const isTouched = ({ patch }) => patch.some(({ area }) => areas.some((other) => area.minX <= other.maxX && other.minX <= area.maxX && area.minY <= other.maxY && other.minY <= area.maxY));
      for (let index = patches.length - 1; index >= 0; index--) {
        if (!isTouched(patches[index])) continue;
        patches.splice(0, index + 1);
        return;
      }
    }

    // 선을 넘어 섞은 자리는 옆 칸의 색도 가져다 쓴다. 한 칸을 다시 그리면 함께 섞은 칸들도 다시 그려야 한다.
    function joinBlended(drawn, next) {
      const found = new Set(drawn);
      // 도는 동안 늘어난 칸도 이어서 본다.
      for (const label of found) {
        for (const fill of [...(layers.get(label) || NONE), ...(next.get(label) || NONE)]) {
          if (!fill.f || fill.m !== "blend") continue;
          labelsOf(fill).forEach((other) => { if ((next.get(other) || NONE).includes(fill)) found.add(other); });
        }
      }
      return [...found];
    }

    // fills 전체를 받아 달라진 칸만 다시 그린다. 칠하기·되돌리기·처음부터가 모두 이 길을 쓴다.
    // 돌려주는 값은 다시 그린 범위이고, 바뀐 것이 없으면 null.
    function applyFills(fills) {
      applied = fills || NONE;
      return show(applied);
    }

    function show(fills) {
      const isRestarted = chooseLines(fills);
      if (isRestarted) clearPaper();
      const next = stackLayers(fills);
      const changed = [...new Set([...layers.keys(), ...next.keys()])].filter((label) => !isSame(layers.get(label) || NONE, next.get(label) || NONE));
      // 같은 색으로 다시 채운 칸처럼, 기록은 달라도 모습이 같은 칸은 그리지 않는다.
      const isPlain = (stack) => stack.length === 0 || stack.length === 1 && isBase(stack[0]) && !stack[0].to;
      const altered = changed.filter((label) => {
        const [now, then] = [layers.get(label) || NONE, next.get(label) || NONE];
        return !(isPlain(now) && isPlain(then) && colors[label] === (then[0] ? packFill(then[0]) : 0));
      });
      const undone = altered.length > 0 && ink ? undoStroke(altered, next) : null;
      const drawn = undone || !ink ? altered : joinBlended(altered, next);
      const areas = undone || redraw(drawn, next, fills);
      if (!undone && areas.length > 0) dropPatches(areas);
      layers = next;
      drawn.forEach(countCell);
      const shown = publish(isRestarted ? [{ minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 }] : areas);
      return shown.length > 0 ? shown.reduce(joinBounds) : null;
    }

    function redraw(labels, next, fills) {
      if (labels.length === 0) return NONE;
      const areas = [];
      const isChanged = new Uint8Array(colors.length);
      const repainted = [];
      // 기록 → 그 기록을 얹을 칸들
      const waiting = new Map();
      const layOn = (fill, label) => {
        if (!waiting.has(fill)) waiting.set(fill, new Set());
        waiting.get(fill).add(label);
      };
      labels.forEach((label) => {
        const now = layers.get(label) || NONE;
        const then = next.get(label) || NONE;
        const isAdded = then.length > now.length && now.every((fill, index) => fill === then[index]) && (now.length > 0 || !isBase(then[0]));
        if (isAdded) {
          then.slice(now.length).forEach((fill) => layOn(fill, label));
          return;
        }
        colors[label] = isBase(then[0]) ? packFill(then[0]) : 0;
        isChanged[label] = 1;
        repainted.push(label);
        areas.push(withPadding(regions[label]));
        if (ink) ink.clearCell(label, isBase(then[0]));
        then.forEach((fill) => { if (fill.s || fill.to) layOn(fill, label); });
      });
      if (repainted.length > 0) recompose(repainted, isChanged, areas);
      if (waiting.size > 0) {
        for (const fill of fills) {
          const cells = waiting.get(fill);
          if (!cells) continue;
          if (fill.s) {
            const stroke = openInk().openStroke(fill, (label) => cells.has(label));
            window.Stroke.readPoints(fill.s).forEach(stroke.add);
            areas.push(...stroke.end(false).areas);
          } else openInk().imagesOf(fill).forEach((image) => { if (cells.has(image.label)) ink.layGradient(fill, image); });
        }
      }
      return areas;
    }

    function recompose(labels, isChanged, areas) {
      const ready = labels.map((label) => previews.get(label)).filter((item) => item && item.color === colors[item.label]);
      // 옆 칸의 색에 따라 달라지는 픽셀이 있으므로, 그림이 바뀌면 계산해 둔 겹은 모두 버린다.
      previews.clear();
      if (ready.length === 1 && labels.length === 1) {
        pasteLayer(ready[0].under);
        return;
      }
      // 흩어진 칸 몇 개만 바뀌었으면 그 사이의 넓은 자리는 훑지 않는다.
      const bounds = areas.reduce(joinBounds);
      const isScattered = areas.reduce((sum, area) => sum + sizeOf(area), 0) < sizeOf(bounds);
      (isScattered ? areas : [bounds]).forEach((area) => compose(area, isChanged));
    }

    // 아직 기록으로 남기지 않은 것을 보여 주기만 한다. 끌어서 그러데이션의 방향을 정하는 동안 쓴다. null 을 주면 원래대로 돌아간다.
    const tryFill = (fill) => show(fill ? [...applied, fill] : applied);

    // 붓질 하나를 손에 맞춰 긋는다. 점을 더할 때마다 다시 그린 범위들을 돌려준다.
    function openStroke(fill) {
      if (applied.length === 0) chooseLines([fill]);
      const stroke = openInk().openStroke(fill);
      isDrawing = true;
      return {
        add(point) {
          stroke.add(point);
        },
        flush: () => publish(stroke.flush()),
        cancel() {
          isDrawing = false;
          return publish(stroke.cancel());
        },
        fullness: stroke.fullness,
        // text 는 다듬은 점들. 기록으로 남길 것을 돌려준다. 이미 그려져 있으므로 applyFills 가 다시 그리지 않는다.
        end(text) {
          const done = { ...fill, s: text };
          const { areas, patch } = stroke.end(true);
          isDrawing = false;
          const cells = (fill.f ? [...stroke.labels()] : labelsOf(done)).filter(isCell);
          reaches.set(done, cells);
          layers = new Map(layers);
          cells.forEach((label) => layers.set(label, [...(layers.get(label) || NONE), done]));
          applied = [...applied, done];
          cells.forEach(countCell);
          previews.clear();
          patches.push({ fill: done, labels: cells, patch });
          const weigh = () => patches.reduce((sum, item) => sum + item.patch.reduce((size, { colors: cut }) => size + cut.length, 0), 0);
          while (patches.length > 1 && weigh() > PATCH_LIMIT) patches.shift();
          return { fill: done, areas: publish(areas) };
        }
      };
    }

    const sizeOf = ({ minX, minY, maxX, maxY }) => (maxX - minX + 1) * (maxY - minY + 1);
    const joinBounds = (a, b) => ({ minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) });

    const widen = ({ minX, minY, maxX, maxY }, by) => ({ minX: Math.max(0, minX - by), minY: Math.max(0, minY - by), maxX: Math.min(width - 1, maxX + by), maxY: Math.min(height - 1, maxY + by) });
    const withPadding = (region) => widen(region, REDRAW_PADDING);

    function pasteLayer({ x, y, width: layerWidth, height: layerHeight, data }) {
      const from = new Uint32Array(data.buffer);
      const to = new Uint32Array(paint.buffer);
      for (let row = 0, pos = 0; row < layerHeight; row++) {
        for (let at = (y + row) * width + x, end = at + layerWidth; at < end; at++, pos++) if (from[pos]) to[at] = from[pos];
      }
    }

    const copyOut = (from, { minX, minY, maxX, maxY }) => {
      const size = maxX - minX + 1;
      const copy = new Uint32Array(size * (maxY - minY + 1));
      const all = new Uint32Array(from.buffer);
      for (let y = minY, to = 0; y <= maxY; y++, to += size) copy.set(all.subarray(y * width + minX, y * width + maxX + 1), to);
      return copy;
    };
    // area 에서 kept 와 달라진 픽셀만 오려 내고, 그림은 kept 로 되돌린다.
    function cutChanged(from, { minX, minY, maxX, maxY }, kept) {
      const size = maxX - minX + 1;
      const cut = new Uint32Array(kept.length);
      const all = new Uint32Array(from.buffer);
      for (let y = minY, row = 0; y <= maxY; y++, row += size) {
        const start = y * width + minX;
        for (let x = 0; x < size; x++) if (all[start + x] !== kept[row + x]) cut[row + x] = all[start + x];
        all.set(kept.subarray(row, row + size), start);
      }
      return { x: minX, y: minY, width: size, height: maxY - minY + 1, data: new Uint8ClampedArray(cut.buffer) };
    }

    // 칠했을 때 달라질 픽셀만 담은 투명한 한 겹. 붓이 지나간 자리부터 조금씩 보여 줄 때 쓴다. 지금 그림은 바꾸지 않는다.
    //   points  칸 안에 고르게 뿌린 점. 얼마나 문질렀는지 잰다.
    //   label   대칭으로 함께 칠해지는 칸이면 그 칸 번호
    function previewFill(fill, label = labelAt(fill.x, fill.y)) {
      const region = regions[label];
      const color = packFill(fill);
      if (!region || !color) return null;
      if (applied.length === 0) chooseLines([fill]);
      const drawn = withPadding(region);
      const [area] = isStained ? [widen(drawn, SPREAD)] : [drawn];
      const kept = [copyOut(paint, drawn), copyOut(pixels, area)];
      const previous = colors[label];
      colors[label] = color;
      const isChanged = new Uint8Array(colors.length);
      isChanged[label] = 1;
      compose(drawn, isChanged);
      publish([drawn], label);
      colors[label] = previous;
      const under = cutChanged(paint, drawn, kept[0]);
      const shown = cutChanged(pixels, area, kept[1]);
      const step = Math.max(2, Math.round(Math.sqrt(region.size / 220)));
      const points = [];
      for (let y = region.minY; y <= region.maxY; y += step) {
        for (let x = region.minX; x <= region.maxX; x += step) {
          if (labels[y * width + x] === label) points.push({ x, y });
        }
      }
      const layer = { label, size: region.size, ...shown, points };
      previews.set(label, { label, color, under });
      return layer;
    }

    // 아직 칠하지 않은 칸이면 그 번호, 아니면 0
    function emptyCellAt(x, y) {
      const label = labelAt(x, y);
      return label && !filled[label] && regions[label].size >= MIN_CELL_PIXELS ? label : 0;
    }

    // 둘레에서 가장 가까운 칸 안의 자리
    function findNearestCell(x, y, radius, accept = () => true) {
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
    function findTarget(x, y, color, reach = 1, medium) {
      const selected = packFill({ color, m: medium });
      const isSelected = (candidate) => lookOf(colors[candidate]) === selected && (layers.get(candidate) || NONE).length === 1;
      const label = labelAt(x, y);
      const region = regions[label];
      const isUnpainted = (candidate) => !filled[candidate];
      if (region && region.size > 0) {
        if (!isSelected(label)) return { x, y };
        // 이미 같은 색이면 바로 옆 작은 빈칸을 누르려던 것으로 본다.
        return findNearestCell(x, y, Math.max(26, Math.round(reach * 22)), isUnpainted);
      }
      const radius = Math.max(12, Math.round(reach * 12));
      const onLine = !label && labelAt(x, y) === 0 && x >= 0 && y >= 0 && x < width && y < height && lineAlpha[y * width + x] > 0;
      return findNearestCell(x, y, radius, onLine ? (candidate) => !isSelected(candidate) : isUnpainted);
    }

    function getProgress() {
      const done = cells.reduce((count, cell) => count + filled[cell.label], 0);
      const total = cells.length;
      // 한 칸이라도 남으면 100%로 반올림하지 않는다.
      const percent = total === 0 || done === total ? 100 : Math.min(99, Math.round(done / total * 100));
      return { done, total, left: total - done, percent };
    }

    // 위에서 아래로, 같은 줄에서는 왼쪽부터 읽는 순서로 돌려준다.
    function getRemainingCells() {
      const row = (cell) => Math.floor((cell.minY + cell.maxY) / 2 / height * 8);
      return cells.filter((cell) => !filled[cell.label]).sort((a, b) => row(a) - row(b) || a.minX - b.minX || a.minY - b.minY);
    }

    function paintRemainingMask(rgba, hex) {
      const color = packColor(hex);
      const left = new Uint8Array(colors.length);
      getRemainingCells().forEach((cell) => { left[cell.label] = 1; });
      for (let pos = 0, idx = 0; pos < labels.length; pos++, idx += 4) {
        const on = left[labels[pos]];
        rgba[idx] = color >> 16 & 255;
        rgba[idx + 1] = color >> 8 & 255;
        rgba[idx + 2] = color & 255;
        rgba[idx + 3] = on ? 255 : 0;
      }
    }

    // 그 자리에 칠해진 색. 종이의 결 때문에 픽셀마다 조금씩 달라, 둘레를 평균 낸다. 칠하지 않은 자리면 null
    function colorNear(x, y) {
      const label = labelAt(x, y);
      const sum = [0, 0, 0, 0];
      for (let py = Math.max(0, y - 3); py <= Math.min(height - 1, y + 3); py++) {
        for (let px = Math.max(0, x - 3); px <= Math.min(width - 1, x + 3); px++) {
          const pos = py * width + px;
          if (labels[pos] !== label || lineAlpha[pos] > WHITE_LINE_ALPHA) continue;
          for (let index = 0; index < 3; index++) sum[index] += pixels[pos * 4 + index];
          sum[3]++;
        }
      }
      const stack = layers.get(label) || NONE;
      if (!label || stack.length === 0 || sum[3] === 0) return null;
      // 채우기만 한 칸이면 고른 색을 그대로 돌려준다.
      if (stack.length === 1 && isBase(stack[0]) && !stack[0].to) return stack[0].color;
      return "#" + sum.slice(0, 3).map((value) => Math.round(value / sum[3]).toString(16).padStart(2, "0")).join("").toUpperCase();
    }

    // area 안의 선에 밴 색만 담은 불투명한 그림. 확대했을 때 또렷한 선에 입힌다 (sharp-lines.js).
    function readStains(area) {
      return sheetOf(page, area, readStain(0));
    }

    const getSymmetry = () => window.Symmetry.findSymmetry(page);
    // 채웠을 때 함께 칠해지는 칸들 [{ x, y, label }]
    const imagesOf = (fill) => fill.r ? openInk().imagesOf(fill).filter(({ label }, index, all) => isCell(label) && all.findIndex((other) => other.label === label) === index) : [{ x: fill.x, y: fill.y, label: labelAt(fill.x, fill.y) }];

    return { page, width, height, pixels, isStained: () => isStained, readStains, warmUp, applyFills, tryFill, previewFill, openStroke, findTarget, cellNear: findNearestCell, labelAt, colorNear, imagesOf, getSymmetry, emptyCellAt, getProgress, getRemainingCells, paintRemainingMask };
  }

  window.PaintEngine = { LATEST, pickStrokeLook, WASHED: WASHED_SINCE, FLAT, createPaintSession, suggestFills, countPaint, pickLook };
})();
