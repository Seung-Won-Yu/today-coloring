// 그림물감과 색유리. 유화와 수채, 유리가 칸 안에 얹히는 모습을 정한다. 화면(DOM)을 모르는 순수 계산이다.
//   유화  칸의 생김새를 따라 붓자국을 겹겹이 깔고, 자국마다 밝기와 빛깔, 물감의 두께를 정한다.
//   수채  물이 고인 자리와 번진 자리의 농도를 정한다. 색은 농도만큼 종이를 가린다.
//   유리  뒤에서 비추는 빛이 유리의 두께만큼 색을 머금고 나온다. 칸마다 결의 방향과 유리의 종류가 다르고, 윤곽선은 납선이 된다.
// 같은 도안의 같은 칸은 늘 같은 모습이라, 다시 열어도 저장한 그림과 똑같이 보인다.
(function() {
  const { SHADE_UNIT, WATER_EDGE, openDepth, measureShade, measureEdge } = window.PaintPage;
  const BRISTLES = 256;
  const BRUSHES = 12;
  // 왼쪽 위에서 비추는 빛
  const LIGHT = [-0.62, -0.78];
  // 붓자국의 폭 (px)
  const BRUSH = { least: 7, most: 30 };
  // 흐름을 재는 거리 (px)
  const FLOW_REACH = 5;
  const MIDDLE = 128;

  function createRandom(seed) {
    let state = seed;
    return () => {
      state = state + 0x6D2B79F5 | 0;
      let t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const clamp = (value, low, high) => value < low ? low : value > high ? high : value;

  // 붓마다 다른 털의 결. 붓의 폭과 상관없이 털의 굵기는 같으므로 px 단위로 잰다.
  //   height 는 물감의 두께(0~1), slope 는 옆으로 갈 때 두께가 달라지는 정도, ragged 는 털마다 물감이 끊기는 자리
  let brushes = null;
  function openBrushes() {
    if (brushes) return brushes;
    brushes = Array.from({ length: BRUSHES }, (_, index) => {
      const random = createRandom(501 + index * 37);
      const smooth = (list, reach) => list.map((__, at) => {
        let sum = 0;
        for (let step = -reach; step <= reach; step++) sum += list[at + step + BRISTLES & BRISTLES - 1];
        return sum / (reach * 2 + 1);
      });
      const raw = Float32Array.from({ length: BRISTLES }, random);
      const [thin, thick] = [smooth(raw, 1), smooth(smooth(raw, 3), 2)];
      const height = thin.map((value, at) => clamp(0.5 + (value - 0.5) * 0.7 + (thick[at] - 0.5) * 2.6, 0, 1));
      return { height, slope: height.map((value, at) => height[at + 1 & BRISTLES - 1] - height[at - 1 + BRISTLES & BRISTLES - 1]), ragged: thick.map((value) => clamp(0.82 + (value - 0.5) * 1.5, 0.55, 1)) };
    });
    return brushes;
  }

  // 유화 한 장분의 붓자국. paintCell(칸 번호) 을 부르면 그 칸의 자국이 채워진다.
  //   tone    밝기 (128 이 가운데)     warmth  따뜻하고 차가운 정도     relief  물감 두께에 닿은 빛
  function openOil(page) {
    if (page.oil) return page.oil;
    const { width, height, regions } = page;
    const total = width * height;
    const oil = { tone: new Uint8Array(total).fill(MIDDLE), warmth: new Uint8Array(total).fill(MIDDLE), relief: new Uint8Array(total).fill(MIDDLE), done: new Uint8Array(regions.length || 1) };
    const owners = window.Ink.openOwners(page);

    // 칸이 길게 뻗은 방향
    function findAxis({ minX, minY, maxX, maxY }, label) {
      const step = Math.max(1, Math.round(Math.sqrt((maxX - minX) * (maxY - minY)) / 40));
      let [n, sx, sy, xx, yy, xy] = [0, 0, 0, 0, 0, 0];
      for (let y = minY; y <= maxY; y += step) for (let x = minX; x <= maxX; x += step) if (owners[y * width + x] === label) {
        n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y;
      }
      if (n < 3) return { angle: 0, pull: 0 };
      const [a, b, c] = [xx / n - (sx / n) ** 2, yy / n - (sy / n) ** 2, xy / n - sx / n * (sy / n)];
      const spread = Math.hypot(a - b, 2 * c);
      return { angle: Math.atan2(2 * c, a - b) / 2, pull: spread / (a + b + 1) };
    }

    function paintCell(label) {
      oil.done[label] = 1;
      const region = regions[label];
      if (!region) return;
      const depth = openDepth(page);
      const shade = page.shade || (page.shade = measureShade(page));
      const set = openBrushes();
      const random = createRandom(label * 7919 + 13);
      const [minX, minY] = [Math.max(0, region.minX - 2), Math.max(0, region.minY - 2)];
      const [maxX, maxY] = [Math.min(width - 1, region.maxX + 2), Math.min(height - 1, region.maxY + 2)];
      let radius = 1;
      for (let y = region.minY; y <= region.maxY; y += 2) for (let x = region.minX; x <= region.maxX; x += 2) {
        const pos = y * width + x;
        if (depth[pos] > radius && owners[pos] === label) radius = depth[pos];
      }
      const axis = findAxis(region, label);
      // 넓은 칸일수록 붓이 물결치며 지나간다.
      const sway = clamp((radius - 18) / 60, 0, 1);
      const phase = random() * 6.28;
      const depthAt = (x, y) => {
        if (x < 0 || y < 0 || x >= width || y >= height) return 0;
        const pos = y * width + x;
        return owners[pos] === label ? depth[pos] : 0;
      };
      const flowAt = (x, y) => {
        const gx = depthAt(x + FLOW_REACH, y) - depthAt(x - FLOW_REACH, y);
        const gy = depthAt(x, y + FLOW_REACH) - depthAt(x, y - FLOW_REACH);
        const steep = Math.hypot(gx, gy) / (FLOW_REACH * 2);
        // 가장자리에서는 윤곽을 따라, 안쪽에서는 칸이 뻗은 쪽으로
        const near = clamp(1 - depthAt(x, y) / (radius * 0.6 + 4), 0, 1) * clamp(steep * 1.6, 0, 1);
        const inner = axis.angle + sway * 0.9 * Math.sin(x * 0.013 + phase + Math.sin(y * 0.017 + phase) * 1.4);
        const along = Math.atan2(gx, -gy);
        const pull = 0.35 + axis.pull;
        return Math.atan2(Math.sin(along * 2) * near + Math.sin(inner * 2) * pull * (1 - near), Math.cos(along * 2) * near + Math.cos(inner * 2) * pull * (1 - near)) / 2;
      };

      const sweep = (wide, long, spread, contrast, share) => {
        const [stepX, stepY] = [Math.max(3, wide * spread), Math.max(3, wide * spread)];
        for (let gy = minY + stepY * 0.3; gy <= maxY; gy += stepY) for (let gx = minX + stepX * 0.3; gx <= maxX; gx += stepX) {
          if (random() > share) continue;
          const cx = clamp(Math.round(gx + (random() - 0.5) * stepX), 0, width - 1);
          const cy = clamp(Math.round(gy + (random() - 0.5) * stepY), 0, height - 1);
          const at = cy * width + cx;
          if (owners[at] !== label) continue;
          const angle = flowAt(cx, cy) + (random() - 0.5) * 0.3;
          const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
          const half = wide * (0.42 + random() * 0.2);
          const reach = long * (0.36 + random() * 0.28);
          const curve = (random() - 0.5) * 0.5 / reach;
          const { height: bristle, slope, ragged } = set[random() * BRUSHES | 0];
          const start = random() * BRISTLES | 0;
          const lift = clamp(-shade[at] / SHADE_UNIT * 0.9 + (random() - 0.5) * contrast, -1, 1);
          const warm = clamp(lift * 0.7 + (random() - 0.5) * 1.1, -1, 1);
          const load = 0.6 + random() * 0.7;
          // 붓의 옆면이 빛을 받는 정도와, 붓을 뗀 끝에 남은 둑
          const facing = -sin * LIGHT[0] + cos * LIGHT[1];
          const ending = cos * LIGHT[0] + sin * LIGHT[1];
          const box = Math.ceil(Math.max(Math.abs(cos) * reach + Math.abs(sin) * half, Math.abs(sin) * reach + Math.abs(cos) * half) + 2);
          for (let y = Math.max(minY, cy - box); y <= Math.min(maxY, cy + box); y++) {
            for (let x = Math.max(minX, cx - box), pos = y * width + x; x <= Math.min(maxX, cx + box); x++, pos++) {
              if (owners[pos] !== label) continue;
              const [dx, dy] = [x - cx, y - cy];
              const u = dx * cos + dy * sin;
              const v = dy * cos - dx * sin - curve * u * u;
              if (v <= -half || v >= half) continue;
              const k = v + half + start & BRISTLES - 1;
              const t = u / reach;
              const far = t < 0 ? -t : t;
              if (far > ragged[k]) continue;
              const thick = bristle[k];
              // 물감은 붓의 양옆과 뗀 끝으로 밀려 둑을 이룬다.
              const side = half - (v < 0 ? -v : v);
              const ridge = side < 2 ? (v < 0 ? 1 : -1) * facing * (2 - side) * 0.3 : 0;
              const end = far > ragged[k] - 3 / reach ? (t < 0 ? 1 : -1) * ending * 0.24 : 0;
              oil.tone[pos] = clamp(MIDDLE + (lift + (thick - 0.5) * 0.2) * 127, 1, 255);
              oil.warmth[pos] = MIDDLE + warm * 100;
              oil.relief[pos] = clamp(MIDDLE + (slope[k] * facing * 0.66 + ridge + end) * load * 127, 1, 255);
            }
          }
        }
      };
      const wide = clamp(radius * 0.8, BRUSH.least, BRUSH.most);
      // 좁은 칸에서는 자국끼리의 차이를 줄인다. 그대로 두면 색이 얼룩덜룩해 보인다.
      const calm = 0.45 + 0.55 * clamp((radius - 6) / 22, 0, 1);
      sweep(wide * 1.3, Math.max(44, wide * 4.4), 0.6, 0.34 * calm, 1);
      sweep(wide * 0.8, Math.max(36, wide * 3.6), 0.8, 0.62 * calm, 0.5);
    }

    oil.paintCell = paintCell;
    page.oil = oil;
    return oil;
  }

  // ── 수채 ──

  // 농도에 따라 종이를 얼마나 가리는지. 색유리를 겹치듯 곱해져야 옅어도 맑다.
  const DEPTHS = 96;
  const DEEPEST = 2.4;
  let film = null;
  function openFilm() {
    if (film) return film;
    film = new Uint8Array(256 * DEPTHS);
    for (let level = 0; level < DEPTHS; level++) {
      const thick = level / (DEPTHS - 1) * DEEPEST;
      for (let value = 0; value < 256; value++) film[level * 256 + value] = Math.round(255 * Math.max(0.012, value / 255) ** thick);
    }
    return film;
  }

  // 물 얼룩 한 장. 넓은 번짐과, 다 마른 뒤에 남는 물 자국의 테
  const POOL = 512;
  let pools = null;
  function openPools() {
    if (pools) return pools;
    const T = window.PaintTexture;
    const [wide, middle, fine] = [[5, 211], [13, 223], [40, 227]].map(([cells, seed]) => T.createClouds(POOL, cells, seed));
    const spread = new Uint8Array(POOL * POOL);
    const tide = new Uint8Array(POOL * POOL);
    const drift = new Uint8Array(POOL * POOL);
    for (let pos = 0; pos < spread.length; pos++) {
      const flow = wide[pos] * 0.62 + middle[pos] * 0.28 + fine[pos] * 0.1;
      spread[pos] = clamp((flow - 0.18) / 0.64, 0, 1) * 255;
      const gap = middle[pos] * 0.6 + wide[pos] * 0.3 + fine[pos] * 0.1 - 0.6;
      tide[pos] = gap < 0 ? MIDDLE + 110 * Math.max(0, 1 + gap / 0.02) : MIDDLE - 70 * Math.min(1, gap / 0.09);
      drift[pos] = clamp(MIDDLE + (wide[(pos + POOL * 170 + 90) % spread.length] - 0.5) * 340, 0, 255);
    }
    pools = { spread, tide, drift };
    return pools;
  }

  function openWash(page) {
    if (page.wash) return page.wash;
    if (!page.edge) page.edge = measureEdge(page);
    if (!page.shade) page.shade = measureShade(page);
    const { labels, edge, shade } = page;
    const { spread, tide, drift } = openPools();
    const grain = window.PaintTexture.getPaperTile();
    const size = window.PaintTexture.TOOTH_SIZE;
    const owners = window.Ink.openOwners(page);
    page.wash = {
      drift: (pos, x, y) => { const label = owners[pos]; return (drift[(y + label * 71 & POOL - 1) * POOL + (x + label * 131 & POOL - 1)] - MIDDLE) / 127; },
      depth(pos, x, y) {
        const label = owners[pos];
        const at = (y + label * 71 & POOL - 1) * POOL + (x + label * 131 & POOL - 1);
        const tooth = grain[(y & size - 1) * size + (x & size - 1)] / 255;
        const own = labels[pos] ? edge[pos] : 1;
        const rim = own > 0 ? clamp((WATER_EDGE - own) / WATER_EDGE, 0, 1) : 0;
        const wet = 0.4 + spread[at] / 255 * 0.72 + (tide[at] - MIDDLE) / 127 * 0.24;
        return clamp(wet + shade[pos] / SHADE_UNIT * 0.72 + rim * rim * rim * 0.5 + (0.5 - tooth) * 0.26 * wet, 0.12, DEEPEST);
      }
    };
    return page.wash;
  }

  // ── 유리 ──

  // 유리의 결 두 가지. 녹은 유리가 흘러 굳은 줄과, 롤러로 눌러 생긴 잔물결
  const PANE = 512;
  // 결을 돌리는 방향의 수. 칸마다 하나를 쓴다.
  const TURNS = Array.from({ length: 16 }, (_, index) => [Math.cos(index * 2.4) * 256 | 0, Math.sin(index * 2.4) * 256 | 0]);
  // 납선에서 빛을 받는 쪽의 색
  const LEAD = [118, 119, 128];
  // 같은 색이라도 유리 조각마다 두께가 다르다.
  const pieceOf = (label) => (Math.imul(label, 2654435761) >>> 24) / 255 - 0.5;
  let panes = null;
  function openPanes() {
    if (panes) return panes;
    const { createClouds } = window.PaintTexture;
    const [wide, middle, fine, bump] = [[4, 311], [8, 317], [16, 331], [34, 337]].map(([cells, seed]) => createClouds(PANE, cells, seed));
    const LAST = PANE - 1;
    const streaks = new Float32Array(PANE * PANE);
    const ripples = new Float32Array(PANE * PANE);
    for (let y = 0, pos = 0; y < PANE; y++) {
      const row = y * PANE;
      const lower = (y + 40 & LAST) * PANE;
      for (let x = 0; x < PANE; x++, pos++) {
        const bent = x + (wide[pos] - 0.5) * 150 | 0;
        streaks[pos] = clamp((middle[row + (bent * 3 & LAST)] * 0.62 + fine[row + (bent * 5 & LAST)] * 0.38 - 0.2) / 0.6, 0, 1);
        ripples[pos] = bump[pos] * 0.7 + fine[lower + (x + 90 & LAST)] * 0.3;
      }
    }
    // 높이(위 8비트)와, 왼쪽 위에서 온 빛이 결의 비탈에 닿은 정도(아래 8비트)를 한 값에 담는다.
    const pack = (tile, reach, strength) => {
      const packed = new Uint16Array(PANE * PANE);
      for (let y = 0, pos = 0; y < PANE; y++) {
        const below = (y + reach & LAST) * PANE;
        const above = (y - reach & LAST) * PANE;
        for (let x = 0; x < PANE; x++, pos++) {
          const slope = clamp((tile[below + (x + reach & LAST)] - tile[above + (x - reach & LAST)]) * strength, -1, 1);
          packed[pos] = Math.round(clamp(tile[pos], 0, 1) * 255) << 8 | Math.round((slope + 1) * 127);
        }
      }
      return packed;
    };
    panes = [pack(streaks, 1, 6), pack(ripples, 2, 3.2)];
    return panes;
  }

  function openGlass(page) {
    if (page.glass) return page.glass;
    if (!page.shade) page.shade = measureShade(page);
    if (!page.edge) page.edge = measureEdge(page);
    const { width, height, lineAlpha, labels, edge, shade } = page;
    const sheets = openPanes();
    const owners = window.Ink.openOwners(page);
    const out = [0, 0, 0];
    const lineAt = (x, y) => x < 0 || y < 0 || x >= width || y >= height ? 0 : lineAlpha[y * width + x];
    page.glass = {
      out,
      // 이 자리의 유리 빛깔을 out 에 적는다. 납선이 덮은 만큼 납의 색이 된다.
      paint(pos, x, y, r, g, b) {
        const label = owners[pos];
        const [cos, sin] = TURNS[label * 7 & 15];
        const kind = label * 13 % 5 < 3 ? 0 : 1;
        const u = (x * cos + y * sin >> 8) + label * 131;
        const v = (y * cos - x * sin >> 8) + label * 71;
        const grain = sheets[kind][(v & PANE - 1) * PANE + (u & PANE - 1)];
        const flow = (grain >> 8) / 255 - 0.5;
        const glint = (grain & 255) / 127 - 1;
        const rim = labels[pos] ? clamp((WATER_EDGE - edge[pos]) / WATER_EDGE, 0, 1) : 1;
        const shadow = shade[pos] / SHADE_UNIT;
        // 두꺼운 자리는 색이 깊고, 얇은 자리는 빛이 많이 든다.
        const thick = clamp(0.92 + pieceOf(label) * 0.5 + flow * (kind ? 0.5 : 0.9) + shadow * 0.95 + rim * rim * 0.42, 0.34, 2.2);
        const light = clamp(-shadow * 0.62 + 0.12 - flow * 0.18, 0, 0.55) + (glint > 0.35 ? (glint - 0.35) * (kind ? 0.3 : 0.22) : 0);
        const veil = 1 - Math.max(0, thick - 0.7) * 0.075;
        const alpha = lineAlpha[pos] / 255;
        // 납선은 둥글게 솟아 있어 왼쪽 위가 밝다.
        const lead = alpha > 0 ? clamp(0.1 + (lineAt(x + 2, y + 2) - lineAt(x - 2, y - 2)) / 255, 0.1, 1) : 0;
        for (let index = 0; index < 3; index++) {
          const value = (index === 0 ? r : index === 1 ? g : b) / 255;
          const through = Math.max(0.02, value) ** thick * veil;
          out[index] = 255 * (through + (1 - through) * light * (0.35 + value * 0.65)) * (1 - alpha) + LEAD[index] * lead * alpha;
        }
        return out;
      }
    };
    return page.glass;
  }

  // 손으로 긋는 유화 붓. 지나가는 쪽을 따라 털의 결이 남고, 털마다 길이가 달라 붓질의 처음과 끝이 갈라진다.
  // 납작붓이 종이에 닿는 길이 (반지름이 1). 아직 어느 쪽으로 가는지 모를 때는 둥글게 찍는다.
  const FLAT = { least: 0.3, more: 0.64, soft: 0.14, dab: 0.5 };
  function createComb(fill) {
    const set = openBrushes();
    const seed = Math.abs(Math.round(fill.x * 31 + fill.y * 17));
    const { height, slope } = set[seed % BRUSHES];
    const comb = {
      load: 1,
      // print 는 대칭으로 함께 긋는 자국 하나. 제 방향을 따로 기억한다.
      turn(print, x, y) {
        if (!print.heading) print.heading = { x, y, cos: 1, sin: 0, facing: LIGHT[1], isKnown: false };
        const heading = print.heading;
        const [dx, dy] = [x - heading.x, y - heading.y];
        const far = Math.hypot(dx, dy);
        if (far < 0.4) return;
        // 손이 떨려도 결이 흔들리지 않게 조금씩 돌린다.
        const turned = heading.isKnown ? 0.14 : 1;
        heading.isKnown = true;
        const [cos, sin] = [heading.cos * (1 - turned) + dx / far * turned, heading.sin * (1 - turned) + dy / far * turned];
        const size = Math.hypot(cos, sin) || 1;
        [heading.x, heading.y, heading.cos, heading.sin] = [x, y, cos / size, sin / size];
        heading.facing = -heading.sin * LIGHT[0] + heading.cos * LIGHT[1];
      },
      // dx, dy 는 붓 한가운데에서 떨어진 정도 (반지름이 1)
      read({ heading }, dx, dy, radius) {
        const across = (dy * heading.cos - dx * heading.sin) * radius;
        const k = Math.round(across) + 128 & BRISTLES - 1;
        const reach = heading.isKnown ? FLAT.least + height[k] * FLAT.more - Math.abs(dx * heading.cos + dy * heading.sin) : FLAT.dab - Math.hypot(dx, dy);
        comb.load = clamp(reach / FLAT.soft, 0, 1) * (0.5 + height[k] * 0.7);
        const relief = clamp(MIDDLE + slope[k] * heading.facing * 0.95 * 127, 1, 255) | 0;
        return relief | (clamp(MIDDLE + (height[k] - 0.5) * 70, 1, 255) | 0) << 8;
      }
    };
    return comb;
  }

  window.Painterly = { BRUSHES, openBrushes, createComb, DEPTHS, DEEPEST, openOil, openWash, openFilm, openGlass };
})();
