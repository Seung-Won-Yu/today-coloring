// 채운 칸 위에 얹는 겹: 붓질과 그러데이션. 칸 밖으로는 나가지 않는다. 화면(DOM)을 모르는 순수 계산이다.
// paint.js 가 만든 그림(pixels)에 바로 얹고, 얹은 자리는 touched 에 적어 채우기가 덮지 않게 한다.
(function() {
  const { WHITE_LINE_ALPHA, UNDER_LINE_OFFSETS } = window.PaintPage;
  const { CODES, WASH, TIPS } = window.Materials;
  const RAMP = 64;
  const TILE = 64;
  // 블렌딩이 둘레의 색을 가져오는 거리 (붓 반지름에 대한 비율)
  const BLEND_REACH = 0.55;
  const MAX_BLEND = 14;
  const MIN_RADIUS = 0.8;
  // touched 에 적는 값. 유리 붓이 지나간 자리의 선은 납선이라 물들지 않는다. 그 위의 칸에는 맨 위에 얹힌 재료의 번호를 적는다.
  const [LAID, LEADED] = [1, 2];
  const MARK_MASK = 3;
  const TOP_SHIFT = 2;
  // 종이를 이만큼(0~255) 가렸으면 칠한 자리로 센다.
  const COVERED = 90;

  const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

  // 사람 눈에 고르게 섞이는 색 공간(OKLab)에서 두 색을 잇는다. 그냥 섞으면 가운데가 탁해진다.
  const toLinear = (value) => value <= 10.31475 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4;
  const toGamma = (value) => 255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055);
  function toLab(hex) {
    const [r, g, b] = channels(hex).map(toLinear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromLab([lightness, a, b]) {
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .map((value) => Math.max(0, Math.min(255, toGamma(Math.max(0, value)))));
  }
  function createRamp(from, to) {
    const [a, b] = [toLab(from), toLab(to)];
    return Array.from({ length: RAMP + 1 }, (_, index) => fromLab(a.map((value, at) => value + (b[at] - value) * index / RAMP)));
  }
  const toHex = (color) => "#" + color.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("").toUpperCase();
  // 같은 색의 밝고 어두운 단계들. 밝은 쪽은 조금 맑게, 어두운 쪽은 조금 진하게 해서 명암을 넣을 때 바로 쓸 수 있다.
  function createTones(hex) {
    const [lightness, a, b] = toLab(hex);
    const [bright, dark] = [Math.max(lightness, 0.95), Math.min(lightness, 0.26)];
    return [0.75, 0.5, 0.25, 0, -0.22, -0.44, -0.66].map((step) => {
      if (step === 0) return hex;
      const share = Math.abs(step);
      const next = lightness + ((step > 0 ? bright : dark) - lightness) * share;
      const vivid = step > 0 ? 1 - share * 0.72 : 1 + share * 0.12;
      return toHex(fromLab([next, a * vivid, b * vivid]));
    });
  }
  // 두 색의 한가운데 색
  const mixColors = (from, to) => toHex(createRamp(from, to)[RAMP / 2]);

  // 선에 가린 자리까지 포함해 픽셀마다 어느 칸의 것인지. 선 밑까지 색이 들어가야 칸과 선 사이에 흰 틈이 없다.
  function openOwners(page) {
    if (page.owners) return page.owners;
    const { width, height, labels, lineAlpha } = page;
    const owners = Uint16Array.from(labels);
    const near = [...UNDER_LINE_OFFSETS].sort((a, b) => a.distance - b.distance);
    for (let y = 0, pos = 0; y < height; y++) {
      for (let x = 0; x < width; x++, pos++) {
        if (labels[pos] || lineAlpha[pos] === 255) continue;
        const found = near.find(({ dx, dy }) => x + dx >= 0 && y + dy >= 0 && x + dx < width && y + dy < height && labels[(y + dy) * width + x + dx]);
        if (found) owners[pos] = labels[(y + found.dy) * width + x + found.dx];
      }
    }
    page.owners = owners;
    return owners;
  }

  function createInk(page, pixels, materials) {
    // anchors 는 기록이 가리키는 칸을 찾는 번호표. 윤곽선을 지운 도안에만 따로 있다.
    const { width, height, labels, lineAlpha, regions, anchors = labels } = page;
    const owners = openOwners(page);
    const total = width * height;
    const colors = new Uint32Array(pixels.buffer, pixels.byteOffset, total);
    // 붓질이나 그러데이션이 닿은 자리, 그 자리가 종이를 가린 정도
    const touched = new Uint8Array(total);
    const cover = new Uint8Array(total);
    // 쌓인 물감의 두께. 문질러 쌓는 재료만 적는다.
    const body = new Uint8Array(total);
    // 지금 긋는 붓질 하나만 쓰는 자리: 묻은 양과, 긋기 전의 모습
    const wet = new Float32Array(total);
    const before = { colors: new Uint32Array(total), touched: new Uint8Array(total), cover: new Uint8Array(total), body: new Uint8Array(total) };
    const mixed = new Uint32Array(total);

    const rowsOf = ({ minX, minY, maxX, maxY }, visit) => {
      for (let y = minY; y <= maxY; y++) visit(y * width + minX, y * width + maxX + 1);
    };
    const clip = ({ minX, minY, maxX, maxY }) => ({ minX: Math.max(0, minX), minY: Math.max(0, minY), maxX: Math.min(width - 1, maxX), maxY: Math.min(height - 1, maxY) });
    const around = (region) => clip({ minX: region.minX - 2, minY: region.minY - 2, maxX: region.maxX + 2, maxY: region.maxY + 2 });

    // 기록 하나가 그려지는 자리들. 대칭이면 여러 군데다.
    const images = new WeakMap();
    function imagesOf(fill) {
      if (!images.has(fill)) {
        images.set(fill, window.Symmetry.listTurns(page, fill.r).map((turn) => {
          // 칸을 채운 기록의 자리는 픽셀 번호라서 그 한가운데를 옮긴다.
          const { x, y } = turn(fill.x + 0.5, fill.y + 0.5);
          const [px, py] = [Math.floor(x), Math.floor(y)];
          return { turn, x: px, y: py, label: px >= 0 && py >= 0 && px < width && py < height ? anchors[py * width + px] : 0 };
        }));
      }
      return images.get(fill);
    }

    // 블렌딩: 긋기 전의 그림에서 같은 칸 안의 둘레 색을 평균 낸다. 붓이 닿는 자리만 조각조각 계산한다.
    function createMixer(radius, isOpen) {
      const reach = Math.max(2, Math.min(MAX_BLEND, Math.round(radius * BLEND_REACH)));
      const done = new Set();
      const read = (pos) => wet[pos] > 0 ? before.colors[pos] : colors[pos];
      return (pos, label) => {
        const x = pos % width;
        const y = (pos - x) / width;
        const [tx, ty] = [x / TILE | 0, y / TILE | 0];
        const key = (ty * 64 + tx) * 65536 + label;
        if (!done.has(key)) {
          done.add(key);
          const area = clip({ minX: tx * TILE, minY: ty * TILE, maxX: tx * TILE + TILE - 1, maxY: ty * TILE + TILE - 1 });
          const span = area.maxX - area.minX + 1;
          const top = Math.max(0, area.minY - reach);
          const bottom = Math.min(height - 1, area.maxY + reach);
          // 가로로 한 번, 세로로 한 번
          const rows = new Float32Array(span * (bottom - top + 1) * 4);
          for (let row = top; row <= bottom; row++) {
            const sum = [0, 0, 0, 0];
            const add = (px, sign) => {
              const at = row * width + px;
              if (px < 0 || px >= width || lineAlpha[at] > WHITE_LINE_ALPHA || !isOpen(labels[at], label)) return;
              const color = read(at);
              sum[0] += sign * (color & 255);
              sum[1] += sign * (color >> 8 & 255);
              sum[2] += sign * (color >> 16 & 255);
              sum[3] += sign;
            };
            for (let px = area.minX - reach; px < area.minX + reach; px++) add(px, 1);
            for (let px = area.minX, to = (row - top) * span * 4; px <= area.maxX; px++, to += 4) {
              add(px + reach, 1);
              rows.set(sum, to);
              add(px - reach, -1);
            }
          }
          for (let px = 0; px < span; px++) {
            const sum = [0, 0, 0, 0];
            const add = (row, sign) => {
              if (row < top || row > bottom) return;
              const at = ((row - top) * span + px) * 4;
              for (let index = 0; index < 4; index++) sum[index] += sign * rows[at + index];
            };
            for (let row = area.minY - reach; row < area.minY + reach; row++) add(row, 1);
            for (let row = area.minY; row <= area.maxY; row++) {
              add(row + reach, 1);
              const at = row * width + area.minX + px;
              if (isOpen(owners[at], label)) mixed[at] = sum[3] > 0 ? (sum[0] / sum[3] | 0) | (sum[1] / sum[3] | 0) << 8 | (sum[2] / sum[3] | 0) << 16 : read(at);
              add(row - reach, -1);
            }
          }
        }
        return mixed[pos];
      };
    }

    // 붓질 하나를 시작한다. 점을 받을 때마다 자국을 넓혀 가고, flush 를 부르면 그림에 얹는다.
    //   allows(칸 번호)  이 칸들에만 얹는다. 되돌리기 뒤에 일부 칸만 다시 그릴 때 쓴다.
    function openStroke(fill, allows = () => true) {
      const name = fill.m || "marker";
      const { Rub } = window;
      const isRubbed = fill.v >= Rub.SINCE && Rub.canRub(name);
      const tip = isRubbed ? Rub.TIPS[name] : TIPS[name];
      const code = CODES[name];
      const [r, g, b] = channels(fill.color);
      const ink = { code, r, g, b, opacity: (fill.o || 100) / 100 };
      const mark = (code === CODES.glass ? LEADED : LAID) | code << TOP_SHIFT;
      const isMark = code === CODES.erase || code === CODES.blend;
      const isFree = Boolean(fill.f);
      const prints = imagesOf(fill).filter(({ label }) => isFree || label && allows(label)).map(({ turn, label }) => ({ turn, label, fresh: null, area: null }));
      const seen = new Set();
      const opened = isFree ? new Uint8Array(regions.length || 1).map((_, label) => label && allows(label) ? 1 : 0) : null;
      const isOpen = isFree ? (owner) => opened[owner] === 1 : (owner, label) => owner === label;
      const mix = name === "blend" ? createMixer(fill.w / 2, isOpen) : null;
      const comb = tip.hasBristles ? window.Painterly.createComb(fill) : null;
      const rub = isRubbed ? Rub.openRub(name, {
        fill, color: [r, g, b], opacity: ink.opacity, pixels, width, body, before, notes: mixed, glassAt: materials.glassAt,
        // 같은 재료로 먼저 문질러 둔 만큼. 다른 재료 위에서는 처음부터 다시 쌓인다.
        rubbedOf: (pos) => before.touched[pos] >> TOP_SHIFT === code ? before.body[pos] : 0,
        paper: (pos) => 1 - lineAlpha[pos] / 255,
        wetOf: (pos) => wet[pos],
        sameCell: (pos, at) => at >= 0 && at < total && owners[at] === owners[pos]
      }) : null;
      const between = ([low, high], p) => low + (high - low) * p;
      const radiusAt = (p) => Math.max(MIN_RADIUS, fill.w / 2 * between(tip.size, p));
      const join = (area, minX, minY, maxX, maxY) => area
        ? { minX: Math.min(area.minX, minX), minY: Math.min(area.minY, minY), maxX: Math.max(area.maxX, maxX), maxY: Math.max(area.maxY, maxY) }
        : { minX, minY, maxX, maxY };

      const keepBefore = (pos, owner) => {
        before.colors[pos] = colors[pos];
        before.touched[pos] = touched[pos];
        before.cover[pos] = cover[pos];
        before.body[pos] = body[pos];
        seen.add(owner);
      };
      const boxOf = (cx, cy, radius) => [Math.max(0, Math.floor(cx - radius)), Math.max(0, Math.floor(cy - radius)), Math.min(width - 1, Math.ceil(cx + radius)), Math.min(height - 1, Math.ceil(cy + radius))];

      // 지금 문지르는 자리에 얼마나 쌓였는지 (0~1)
      let fullness = 0;
      let taps = 0;
      let lastTap = null;
      // 문질러 쌓는 도장. 지나갈 때마다 묻은 양을 더한다.
      const soak = (point) => {
        taps++;
        lastTap = point;
        const radius = radiusAt(point.p);
        const force = between(tip.force, point.p);
        for (const print of prints) {
          const { x: cx, y: cy } = print.turn(point.x, point.y);
          const [minX, minY, maxX, maxY] = boxOf(cx, cy, radius);
          Rub.turn(print, cx, cy, radius, tip.spins);
          if (minX > maxX || minY > maxY) continue;
          for (let y = minY; y <= maxY; y++) {
            const dy = y + 0.5 - cy;
            for (let x = minX, pos = y * width + minX; x <= maxX; x++, pos++) {
              const owner = owners[pos];
              if (isFree ? !opened[owner] : owner !== print.label) continue;
              const dx = x + 0.5 - cx;
              if (dx * dx + dy * dy >= radius * radius) continue;
              const given = rub.give(print, dx, dy, radius) * force;
              if (given <= 0) continue;
              const isFirst = wet[pos] === 0;
              if (isFirst) keepBefore(pos, owner);
              wet[pos] = Math.min(Rub.MOST, wet[pos] + given);
              if (rub.press) rub.press(pos, given, isFirst);
            }
          }
          const middle = Math.floor(cy) * width + Math.floor(cx);
          if (print === prints[0] && wet[middle] > 0) fullness = rub.fullness(middle, wet[middle]);
          print.fresh = join(print.fresh, minX, minY, maxX, maxY);
          print.area = join(print.area, minX, minY, maxX, maxY);
        }
      };

      const stamp = (point) => {
        const radius = radiusAt(point.p);
        const flow = Math.min(1, tip.flow * between(tip.force, point.p));
        // 가는 붓은 가장자리를 한 픽셀에 걸쳐 풀어 계단이 보이지 않게 한다.
        const core = Math.min(tip.core, 1 - 1 / (radius + 1)) * radius;
        const soft = radius - core;
        for (const print of prints) {
          const { x: cx, y: cy } = print.turn(point.x, point.y);
          const [minX, minY, maxX, maxY] = boxOf(cx, cy, radius);
          if (comb) comb.turn(print, cx, cy);
          if (minX > maxX || minY > maxY) continue;
          for (let y = minY; y <= maxY; y++) {
            const dy = y + 0.5 - cy;
            for (let x = minX, pos = y * width + minX; x <= maxX; x++, pos++) {
              const owner = owners[pos];
              if (isFree ? !opened[owner] : owner !== print.label) continue;
              const dx = x + 0.5 - cx;
              const far = Math.sqrt(dx * dx + dy * dy);
              if (far >= radius) continue;
              const t = far <= core ? 1 : (radius - far) / soft;
              let strength = (tip.core === 0 && !tip.builds ? t : t * t * (3 - 2 * t)) * flow;
              if (comb) {
                const relief = comb.read(print, dx / radius, dy / radius, radius);
                if (comb.load === 0) continue;
                mixed[pos] = relief;
                strength *= comb.load;
              }
              const now = wet[pos];
              if (now === 0) keepBefore(pos, owner);
              if (tip.builds) wet[pos] = now + (1 - now) * strength;
              else if (strength > now) wet[pos] = strength;
            }
          }
          print.fresh = join(print.fresh, minX, minY, maxX, maxY);
          print.area = join(print.area, minX, minY, maxX, maxY);
        }
      };
      const path = window.Stroke.createPath(rub ? soak : stamp, (p) => Math.max(0.6, radiusAt(p) * 2 * tip.step));

      const flush = () => prints.filter((print) => print.fresh).map((print) => {
        // 둘레의 두께를 보고 빛을 정하는 재료는 바뀐 자리의 바로 옆까지 다시 얹는다.
        const spread = rub ? tip.reach : 0;
        const area = clip({ minX: print.fresh.minX - spread, minY: print.fresh.minY - spread, maxX: print.fresh.maxX + spread, maxY: print.fresh.maxY + spread });
        print.fresh = null;
        for (let y = area.minY; y <= area.maxY; y++) {
          for (let x = area.minX, pos = y * width + area.minX; x <= area.maxX; x++, pos++) {
            const amount = wet[pos];
            if (amount === 0 || !isFree && owners[pos] !== print.label) continue;
            const laid = rub ? rub.lay(pos, x, y, before.colors[pos], amount) : materials.lay(pos, x, y, before.colors[pos], amount, ink, mix ? mix(pos, isFree ? 0 : print.label) : mixed[pos]);
            if (code === CODES.blend) cover[pos] = before.cover[pos];
            else cover[pos] = code === CODES.erase ? before.cover[pos] * (1 - laid) : before.cover[pos] + (255 - before.cover[pos]) * laid;
            if (code === CODES.erase) body[pos] = before.body[pos] * (1 - laid);
            touched[pos] = isMark ? before.touched[pos] || LAID : mark;
          }
        }
        return area;
      });
      const dry = () => prints.forEach(({ area }) => { if (area) rowsOf(area, (from, to) => wet.fill(0, from, to)); });

      return {
        add: path.add,
        flush,
        labels: () => seen,
        fullness: () => fullness,
        // 다 그었다. 되돌릴 때 쓸 긋기 전의 모습을 돌려준다.
        end(keepsPatch) {
          path.end();
          while (lastTap && taps < Rub.TAPS) soak(lastTap);
          const areas = flush();
          const patch = keepsPatch ? prints.filter(({ area }) => area).map(({ area }) => {
            const size = area.maxX - area.minX + 1;
            const total = size * (area.maxY - area.minY + 1);
            const cut = { area, colors: new Uint32Array(total), touched: new Uint8Array(total), cover: new Uint8Array(total), body: new Uint8Array(total) };
            let to = 0;
            // 줄째로 옮긴 뒤, 이 붓질이 닿은 자리만 긋기 전의 값으로 바꾼다.
            rowsOf(area, (from, end) => {
              cut.colors.set(colors.subarray(from, end), to);
              cut.touched.set(touched.subarray(from, end), to);
              cut.cover.set(cover.subarray(from, end), to);
              cut.body.set(body.subarray(from, end), to);
              for (let pos = from; pos < end; pos++, to++) if (wet[pos] > 0) {
                cut.colors[to] = before.colors[pos];
                cut.touched[to] = before.touched[pos];
                cut.cover[to] = before.cover[pos];
                cut.body[to] = before.body[pos];
              }
            });
            return cut;
          }) : null;
          dry();
          return { areas, patch };
        },
        // 긋던 것을 없던 일로 한다. 끝까지 그어 보고 거두므로, 그 뒤의 labels 는 이 붓질이 닿는 칸 전부다.
        cancel() {
          path.end();
          const areas = prints.filter(({ area }) => area).map(({ area }) => area);
          areas.forEach((area) => rowsOf(area, (from, to) => {
            for (let pos = from; pos < to; pos++) if (wet[pos] > 0) {
              colors[pos] = before.colors[pos];
              touched[pos] = before.touched[pos];
              cover[pos] = before.cover[pos];
              body[pos] = before.body[pos];
            }
          }));
          dry();
          return areas;
        }
      };
    }

    function pastePatch(patch) {
      patch.forEach(({ area, ...saved }) => {
        const size = area.maxX - area.minX + 1;
        let row = 0;
        rowsOf(area, (from) => {
          const cut = (key) => saved[key].subarray(row * size, (row + 1) * size);
          colors.set(cut("colors"), from);
          touched.set(cut("touched"), from);
          cover.set(cut("cover"), from);
          body.set(cut("body"), from);
          row++;
        });
      });
    }

    // 칸 하나를 두 색으로 잇는다. g 는 [시작 가로, 시작 세로, 끝 가로, 끝 세로], k 가 1 이면 시작 자리에서 둥글게 퍼진다.
    function layGradient(fill, { turn, label }) {
      const ramp = createRamp(fill.color, fill.to);
      const code = fill.m === "water" ? WASH : CODES[fill.m] || 0;
      const [a, b] = [turn(fill.g[0], fill.g[1]), turn(fill.g[2], fill.g[3])];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const length = Math.max(1, dx * dx + dy * dy);
      const { minX, minY, maxX, maxY } = around(regions[label]);
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX, pos = y * width + minX; x <= maxX; x++, pos++) {
          if (owners[pos] !== label) continue;
          const [px, py] = [x + 0.5 - a.x, y + 0.5 - a.y];
          const t = fill.k ? Math.sqrt((px * px + py * py) / length) : (px * dx + py * dy) / length;
          const color = ramp[t <= 0 ? 0 : t >= 1 ? RAMP : t * RAMP | 0];
          materials.tint(pos, x, y, color[0], color[1], color[2], code, true);
          touched[pos] = code === CODES.glass ? LEADED : LAID;
          cover[pos] = 255;
          body[pos] = 0;
        }
      }
    }

    // 칸에 얹은 것을 걷어 낸다. isFilled 는 그 밑이 색으로 찬 칸인지.
    function clearCell(label, isFilled) {
      const area = around(regions[label]);
      rowsOf(area, (from, to) => {
        for (let pos = from; pos < to; pos++) if (owners[pos] === label) {
          touched[pos] = 0;
          cover[pos] = isFilled ? 255 : 0;
          body[pos] = 0;
        }
      });
    }

    // 붓질로 칸을 얼마나 채웠는지 (0~1)
    function measureCover(label) {
      const { size, ...area } = regions[label];
      let count = 0;
      rowsOf(area, (from, to) => { for (let pos = from; pos < to; pos++) if (labels[pos] === label && cover[pos] > COVERED && lineAlpha[pos] <= WHITE_LINE_ALPHA) count++; });
      return count / Math.max(1, size);
    }

    return { owners, touched, cover, imagesOf, openStroke, pastePatch, layGradient, clearCell, measureCover, around };
  }

  window.Ink = { LEADED, MARK_MASK, openOwners, createInk, createTones, mixColors, toLab, fromLab: (lab) => toHex(fromLab(lab)) };
})();
