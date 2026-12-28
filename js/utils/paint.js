// 색칠 엔진. 화면(DOM)을 전혀 모르는 순수 계산이라 node 시험에서 그대로 돌아간다.
//
// 도안 한 장(page)은 세 겹이다.
//   base      원본 그림 RGBA
//   lineAlpha 선의 진하기 (0 = 선 아님, 클수록 진한 선)
//   labels    픽셀마다 몇 번 칸인지 (0 = 칠할 수 없는 곳)
// 칠한 결과는 "칸 번호 → 색" 하나로만 들고 있고, 바뀐 칸 둘레만 다시 합성한다.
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

  function createPaintSession(page) {
    const { width, height, base, lineAlpha, labels, regions, cells } = page;
    const pixels = new Uint8ClampedArray(base);
    const colors = new Uint32Array(regions.length || 1);
    let painted = new Map();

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
      if (own) return own;
      if (lineAlpha[pos] >= UNDER_LINE_ALPHA) return colorUnderLine(x, y);
      const inCell = labels[pos] && lineAlpha[pos] <= WHITE_LINE_ALPHA;
      return colorAroundHole(x, y, inCell ? HOLE_NEIGHBORS_IN_CELL : HOLE_NEIGHBORS) || colorAcrossGap(x, y, pos);
    }

    function compose(bounds) {
      for (let y = bounds.minY; y <= bounds.maxY; y++) {
        for (let x = bounds.minX; x <= bounds.maxX; x++) {
          const pos = y * width + x;
          const idx = pos * 4;
          const color = visibleColor(x, y, pos);
          if (!color) {
            pixels[idx] = base[idx];
            pixels[idx + 1] = base[idx + 1];
            pixels[idx + 2] = base[idx + 2];
            continue;
          }
          const paper = 1 - lineAlpha[pos] / 255;
          pixels[idx] = Math.round((color >> 16 & 255) * paper);
          pixels[idx + 1] = Math.round((color >> 8 & 255) * paper);
          pixels[idx + 2] = Math.round((color & 255) * paper);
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
        const color = packColor(fill.color);
        if (label && color) next.set(label, color);
      }
      let dirty = null;
      const change = (label, color) => {
        colors[label] = color;
        const region = regions[label];
        if (!dirty) dirty = { minX: region.minX, minY: region.minY, maxX: region.maxX, maxY: region.maxY };
        dirty.minX = Math.min(dirty.minX, region.minX);
        dirty.minY = Math.min(dirty.minY, region.minY);
        dirty.maxX = Math.max(dirty.maxX, region.maxX);
        dirty.maxY = Math.max(dirty.maxY, region.maxY);
      };
      painted.forEach((_, label) => { if (!next.has(label)) change(label, 0); });
      next.forEach((color, label) => { if (colors[label] !== color) change(label, color); });
      painted = next;
      if (!dirty) return null;
      const bounds = {
        minX: Math.max(0, dirty.minX - REDRAW_PADDING),
        minY: Math.max(0, dirty.minY - REDRAW_PADDING),
        maxX: Math.min(width - 1, dirty.maxX + REDRAW_PADDING),
        maxY: Math.min(height - 1, dirty.maxY + REDRAW_PADDING)
      };
      compose(bounds);
      return bounds;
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
    function findTarget(x, y, color, reach = 1) {
      const selected = packColor(color);
      const label = labelAt(x, y);
      const region = regions[label];
      const isUnpainted = (candidate) => !colors[candidate];
      if (region && region.size > 0) {
        if (colors[label] !== selected) return { x, y };
        // 이미 같은 색이면 바로 옆 작은 빈칸을 누르려던 것으로 본다.
        return findNearestCell(x, y, Math.max(26, Math.round(reach * 22)), isUnpainted);
      }
      const radius = Math.max(12, Math.round(reach * 12));
      const onLine = !label && labelAt(x, y) === 0 && x >= 0 && y >= 0 && x < width && y < height && lineAlpha[y * width + x] > 0;
      return findNearestCell(x, y, radius, onLine ? (candidate) => colors[candidate] !== selected : isUnpainted);
    }

    function getProgress() {
      const done = cells.reduce((count, cell) => count + (colors[cell.label] ? 1 : 0), 0);
      const total = cells.length;
      // 한 칸이라도 남으면 100%로 반올림하지 않는다.
      const percent = total === 0 || done === total ? 100 : Math.min(99, Math.round(done / total * 100));
      return { done, total, left: total - done, percent };
    }

    // 위에서 아래로, 같은 줄에서는 왼쪽부터 읽는 순서로 돌려준다.
    function getRemainingCells() {
      const row = (cell) => Math.floor((cell.minY + cell.maxY) / 2 / height * 8);
      return cells.filter((cell) => !colors[cell.label]).sort((a, b) => row(a) - row(b) || a.minX - b.minX || a.minY - b.minY);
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

    return { width, height, pixels, applyFills, findTarget, getProgress, getRemainingCells, paintRemainingMask };
  }

  window.PaintEngine = { MIN_CELL_PIXELS, decodeLabels, decodeLineAlpha, createPaintPage, createPaintSession };
})();
