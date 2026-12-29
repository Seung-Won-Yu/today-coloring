// 물드는 선. 검은 윤곽선에 바로 옆에 칠한 색이 짙게 배어들게 한다. 화면(DOM)을 모르는 순수 계산이다.
// 칠하지 않은 칸 옆의 선은 검은 잉크 그대로이고, 붓으로 조금만 칠했으면 그 옆의 선만 물든다.
(function() {
  const { WHITE_LINE_ALPHA } = window.PaintPage;
  // 선의 한가운데가 칸에서 THIN 보다 가까우면 다 물들고, THICK 보다 멀면 물들지 않는다. 눈동자처럼 까맣게 메운 자리는 먹으로 남는다.
  const THIN = 8.5;
  const THICK = 11;
  // 선 너머의 칸을 찾아 보는 거리
  const ACROSS = 14;
  // 선에 바로 붙은 자리에는 물감이 고이거나 선이 비친다. 색은 그보다 이만큼 안쪽에서 가져온다.
  const INWARD = 2;
  // 물든 선이 닿는 가장 먼 거리
  const SPREAD = ACROSS + INWARD + 1;
  // 선의 색: 옆에 칠한 색을 VIVID 만큼 맑게, DARK 만큼 어둡게. 흰색에 가까울수록 조금 더 어둡게 해서 선이 흐려지지 않는다.
  const VIVID = 1.35;
  const DARK = 0.42;
  const PALE = 0.1;
  // 양쪽 색이 다르면 짙은 쪽을 따른다. 흰색이 갖는 몫이 1 이면 검정은 HEAVY 배쯤이다.
  const HEAVY = 8;
  // 한쪽만 칠했을 때 물드는 정도
  const ONE_SIDE = 1.6;

  // 선의 픽셀마다 어느 자리의 색이 배는지. 줄마다 rows[y] 부터 rows[y + 1] 앞까지 들어 있다.
  //   at 선의 픽셀   near, far 색을 가져올 두 자리   share near 의 몫 (0~255)   fade 물드는 정도 (0~255)
  function openSeams(page) {
    if (page.seams) return page.seams;
    const { width, height, labels, lineAlpha } = page;
    const total = width * height;
    const nearest = new Int32Array(total).fill(-1);
    const isLine = (pos) => lineAlpha[pos] > WHITE_LINE_ALPHA;
    let count = 0;
    for (let pos = 0; pos < total; pos++) if (isLine(pos)) count++;
    const lines = new Uint32Array(count);
    for (let pos = 0, to = 0; pos < total; pos++) {
      if (isLine(pos)) lines[to++] = pos;
      else if (labels[pos]) nearest[pos] = pos;
    }
    const gap = (x, y, from) => {
      const fromX = from % width;
      const dx = fromX - x;
      const dy = (from - fromX) / width - y;
      return dx * dx + dy * dy;
    };
    // 가장 가까운 칸의 자리를 옆에서 옆으로 물려받는다. 칸에 걸친 흐린 테두리는 제 칸의 색만 받는다.
    // side 가 1 이면 위에서 아래로 훑으며 왼쪽과 위에서, -1 이면 거꾸로 훑으며 오른쪽과 아래에서 받는다.
    const inherit = (pos, x, y, from) => {
      if (from < 0 || labels[pos] && labels[from] !== labels[pos]) return;
      if (nearest[pos] < 0 || gap(x, y, from) < gap(x, y, nearest[pos])) nearest[pos] = from;
    };
    const sweep = (side) => {
      for (let step = 0; step < count; step++) {
        const pos = lines[side > 0 ? step : count - 1 - step];
        const x = pos % width;
        const y = (pos - x) / width;
        if (side > 0 ? x > 0 : x < width - 1) inherit(pos, x, y, nearest[pos - side]);
        const row = pos - side * width;
        if (row < 0 || row >= total) continue;
        inherit(pos, x, y, nearest[row]);
        if (x > 0) inherit(pos, x, y, nearest[row - 1]);
        if (x < width - 1) inherit(pos, x, y, nearest[row + 1]);
      }
    };
    sweep(1);
    sweep(-1);

    const at = new Uint32Array(count);
    const depth = new Float32Array(count);
    const rows = new Uint32Array(height + 1);
    // 두꺼운 먹 둘레의 선은 물드는 정도를 줄인다.
    const black = new Uint8Array(total);
    const spill = (x, y, reach, level) => {
      for (let py = Math.max(0, y - reach); py <= Math.min(height - 1, y + reach); py++) {
        for (let px = Math.max(0, x - reach); px <= Math.min(width - 1, x + reach); px++) {
          if ((px - x) * (px - x) + (py - y) * (py - y) <= reach * reach && black[py * width + px] < level) black[py * width + px] = level;
        }
      }
    };
    let size = 0;
    for (let index = 0; index < count; index++) {
      const pos = lines[index];
      const x = pos % width;
      const y = (pos - x) / width;
      if (nearest[pos] >= 0) {
        const distance = Math.sqrt(gap(x, y, nearest[pos]));
        at[size] = pos;
        depth[size++] = distance;
        if (distance > THIN) spill(x, y, Math.ceil(Math.min(THICK * 2, distance)), Math.min(1, (distance - THIN) / (THICK - THIN)) * 255);
      }
      rows[y + 1] = size;
    }
    // 선이 없는 줄은 앞줄에서 끝난 자리를 그대로 쓴다.
    for (let y = 0; y < height; y++) if (rows[y + 1] < rows[y]) rows[y + 1] = rows[y];

    const inside = (from, dx, dy) => {
      const pos = from + Math.round(dy * INWARD) * width + Math.round(dx * INWARD);
      return labels[pos] === labels[from] && !isLine(pos) ? pos : from;
    };
    const [near, far] = [new Uint32Array(size), new Uint32Array(size)];
    const [share, fade] = [new Uint8Array(size).fill(255), new Uint8Array(size)];
    for (let index = 0; index < size; index++) {
      const pos = at[index];
      const from = nearest[pos];
      const x = pos % width;
      const y = (pos - x) / width;
      const [dx, dy] = [(from % width - x) / depth[index], ((from / width | 0) - y) / depth[index]];
      near[index] = far[index] = inside(from, dx, dy);
      fade[index] = 255 - black[pos];
      // 가까운 칸의 반대쪽으로 선을 건너가 본다.
      for (let step = 1; step <= ACROSS; step++) {
        const [px, py] = [Math.round(x - dx * step), Math.round(y - dy * step)];
        if (px < 0 || py < 0 || px >= width || py >= height) break;
        const over = py * width + px;
        if (!labels[over] || isLine(over)) continue;
        far[index] = inside(over, -dx, -dy);
        share[index] = step / (depth[index] + step) * 255;
        break;
      }
    }
    page.seams = { rows, at: at.slice(0, size), near, far, share, fade };
    return page.seams;
  }

  // area 안의 선마다 밴 색을 put(자리, r, g, b) 로 알려 준다.
  // read(자리) 는 그 자리에 칠한 색을 tone 에 적고, 얼마나 칠했는지(0~1)를 돌려준다.
  // 그림을 열 때 수십만 번 도는 자리라 배열을 새로 만들지 않는다.
  const tone = new Float64Array(3);
  function eachStain(page, { minX, minY, maxX, maxY }, read, put) {
    const { rows, at, near, far, share, fade } = openSeams(page);
    const { width } = page;
    for (let y = minY; y <= maxY; y++) {
      const left = y * width + minX;
      const right = y * width + maxX;
      for (let index = rows[y]; index < rows[y + 1]; index++) {
        const pos = at[index];
        if (pos < left || pos > right) continue;
        const part = share[index] / 255;
        let r = 0;
        let g = 0;
        let b = 0;
        let weight = 0;
        let amount = 0;
        for (let side = 0; side < 2; side++) {
          const taken = side === 0 ? part : 1 - part;
          const painted = taken > 0 ? read(side === 0 ? near[index] : far[index]) * taken : 0;
          if (painted === 0) continue;
          const pull = painted * (HEAVY - (HEAVY - 1) * (tone[0] * 0.3 + tone[1] * 0.59 + tone[2] * 0.11) / 255);
          r += tone[0] * pull;
          g += tone[1] * pull;
          b += tone[2] * pull;
          weight += pull;
          amount += painted;
        }
        if (amount === 0) continue;
        r /= weight;
        g /= weight;
        b /= weight;
        const grey = r * 0.3 + g * 0.59 + b * 0.11;
        const light = Math.min(1, amount * ONE_SIDE) * fade[index] / 255 * (DARK - PALE * grey / 255);
        const base = grey * (1 - VIVID);
        put(pos, Math.max(0, base + r * VIVID) * light, Math.max(0, base + g * VIVID) * light, Math.max(0, base + b * VIVID) * light);
      }
    }
  }

  // 검은 선이 있는 그림에 밴 색을 더한다. 화소는 0~255 를 벗어나면 끝값으로 맞춰진다.
  function stain(page, pixels, area, read) {
    const { lineAlpha } = page;
    eachStain(page, area, read, (pos, r, g, b) => {
      const ink = lineAlpha[pos] / 255;
      pixels[pos * 4] += r * ink;
      pixels[pos * 4 + 1] += g * ink;
      pixels[pos * 4 + 2] += b * ink;
    });
  }

  // 밴 색만 담은 area 크기의 불투명한 그림. 선이 아닌 자리는 검다.
  function sheetOf(page, area, read) {
    const size = area.maxX - area.minX + 1;
    const sheet = new Uint8ClampedArray(size * (area.maxY - area.minY + 1) * 4);
    new Uint32Array(sheet.buffer).fill(0xFF000000);
    eachStain(page, area, read, (pos, r, g, b) => {
      const x = pos % page.width;
      const idx = (((pos - x) / page.width - area.minY) * size + x - area.minX) * 4;
      sheet[idx] = r;
      sheet[idx + 1] = g;
      sheet[idx + 2] = b;
    });
    return sheet;
  }

  window.LineColor = { SPREAD, tone, openSeams, stain, sheetOf };
})();
