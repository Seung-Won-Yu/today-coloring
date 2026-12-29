// 문지르는 만큼 쌓이는 붓질 (v 6 부터). 재료마다 쌓이는 모습이 다르다. 화면(DOM)을 모르는 순수 계산이다.
//   색연필  옅은 막이 깔리고 종이의 볼록한 자리부터 묻는다. 겹쳐 그을수록 오목한 자리까지 메워지며 진해진다. 그은 방향으로 심의 줄이 남는다.
//   수채    평평한 물막이 깔리고 가장자리에 테가 진다. 문지를수록 물이 불어 짙어지고, 물감이 밀려간 자국이 안쪽에 남는다.
//   유화    두툼한 물감 덩이를 밀어 골을 내고, 덧칠할수록 두꺼워져 빛을 받아 번들거린다. 붓이 되돌아오는 끝은 둥글게 말리고, 마르지 않은 밑색이 조금 섞인다.
//
// 묻은 양은 "몇 번 지나갔는지"로 잰다. 보통 힘으로 한 번 그으면 한가운데가 1 이다.
// ink.js 가 도장 하나마다 give 로 묻는 양을 묻고, 그림에 얹을 때 lay 로 색을 정한다.
(function() {
  const { shadeOf, oilChannel } = window.Materials;
  // 이 v 부터 문지르는 만큼 쌓인다.
  const SINCE = 6;
  const LINES = 256;
  const LEADS = 8;
  // 왼쪽 위에서 비추는 빛
  const LIGHT = [-0.62, -0.78];
  // 이보다 여러 번 지나가도 더 쌓이지 않는다.
  const MOST = 14;
  // 쌓인 두께(body)는 0~255 로 적는다. 색연필은 한 번 지나갈 때마다 이만큼이다.
  const PASS = 24;

  //   size   살살 그었을 때와 꾹 눌렀을 때의 굵기   step 도장 사이의 간격 (붓 굵기에 대한 비율)
  //   force  살살 그었을 때와 꾹 눌렀을 때 묻는 양
  //   reach  이만큼 떨어진 자리의 두께까지 보고 색을 정한다 (px)
  //   spins  손이 되돌아올 때 붓이 도는 데 드는 거리 (반지름에 대한 비율). 없으면 돌리지 않고 그대로 왔다 갔다 한다.
  const TIPS = {
    pencil: { size: [0.72, 1.16], step: 0.09, force: [0.45, 1.35], reach: 0 },
    water: { size: [0.86, 1.6], step: 0.07, force: [0.75, 1.2], reach: 0 },
    oil: { size: [0.78, 1.15], step: 0.05, force: [0.6, 1.25], reach: 4, spins: 1.1 }
  };

  const clamp = (value, low, high) => value < low ? low : value > high ? high : value;
  const ease = (from, to, value) => {
    const t = value <= from ? 0 : value >= to ? 1 : (value - from) / (to - from);
    return t * t * (3 - 2 * t);
  };
  function createRandom(seed) {
    let state = seed;
    return () => {
      state = state + 0x6D2B79F5 | 0;
      let t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // 색연필 심의 생김새. 심마다 도드라진 줄이 달라 그은 방향으로 가는 줄이 남는다. 평균은 1 쯤이다.
  let leads = null;
  const openLeads = () => leads || (leads = Array.from({ length: LEADS }, (_, index) => {
    const random = createRandom(907 + index * 53);
    const raw = Float32Array.from({ length: LINES }, random);
    // 굵은 줄과 가는 줄이 섞여야 손으로 그은 선처럼 보인다.
    return raw.map((value, at) => {
      const near = (raw[at - 1 & LINES - 1] + value + raw[at + 1 & LINES - 1]) / 3;
      const group = (raw[at + 90 & LINES - 1 & ~3] + raw[at + 93 & LINES - 1 & ~3]) / 2;
      return 0.2 + (near * 0.6 + value * 0.2 + group * 0.2) ** 2.2 * 3.4;
    });
  }));

  // 붓이 놓인 방향. 심이나 물붓은 왔다 갔다 해도 돌려 잡은 것이 아니므로 거꾸로 갈 때도 같은 방향으로 본다.
  // spins 가 있는 붓은 가는 쪽으로 조금씩 돈다.
  function turn(print, x, y, radius, spins) {
    if (!print.heading) print.heading = { x, y, angle: 0, cos: 1, sin: 0, isKnown: false };
    const heading = print.heading;
    const [dx, dy] = [x - heading.x, y - heading.y];
    const far = Math.hypot(dx, dy);
    if (far < 0.4) return;
    let off = Math.atan2(dy, dx) - heading.angle;
    off -= Math.round(off / Math.PI / (spins ? 2 : 1)) * Math.PI * (spins ? 2 : 1);
    // 손이 떨려도 결이 흔들리지 않게, 붓 굵기만큼 가는 동안 조금씩 돌린다.
    heading.angle += heading.isKnown ? off * Math.min(1, far / (radius * (spins || 0.9) + 1)) : off;
    [heading.x, heading.y, heading.cos, heading.sin, heading.isKnown] = [x, y, Math.cos(heading.angle), Math.sin(heading.angle), true];
  }

  const toneTile = (tile, size, x, y) => tile[(y & size - 1) * size + (x & size - 1)] / 255;

  function openPencil({ fill, color: [r, g, b], pixels, paper, body, before, opacity }) {
    const T = window.PaintTexture;
    const tooth = T.getSketchTile();
    const lead = openLeads()[Math.abs(fill.x * 31 + fill.y * 17) % LEADS];
    const FLOW = TIPS.pencil.step / 0.7;
    return {
      // 얼마나 쌓였는지 (0~1). 소리와 진동이 따라간다.
      fullness: (pos, wet) => Math.min(1, (before.body[pos] / PASS + wet) / 6),
      give({ heading }, dx, dy, radius) {
        const far = Math.sqrt(dx * dx + dy * dy) / radius;
        const line = heading.isKnown ? lead[Math.round(dy * heading.cos - dx * heading.sin) + 128 & LINES - 1] : 1;
        return FLOW * (1 - ease(0.6, 1, far)) * line;
      },
      lay(pos, x, y, below, wet) {
        const laid = before.body[pos] / PASS;
        const filled = Math.max(Math.min(1, laid * 0.4), before.cover[pos] / 255 * 0.8);
        // 오목한 자리일수록 여러 번 지나가야 묻는다. 이미 메워진 종이에는 바로 묻는다.
        const need = toneTile(tooth, T.TOOTH_SIZE, x, y) * 1.7 * (1 - filled * 0.8);
        // 심이 스치기만 해도 옅은 막이 깔리고, 그 위에 결이 선다.
        const film = 0.26 * (1 - 1 / (1 + wet * 1.6));
        const amount = (film + (1 - film) * ease(need - 0.5, need + 1.6, wet)) * 0.96 * opacity;
        const total = Math.min(MOST, Math.max(laid, before.cover[pos] / 255) + wet);
        body[pos] = Math.min(255, (laid + wet) * PASS);
        // 겹칠수록 같은 색이 한 번 더 얹힌 것처럼 깊어진다. 검정을 섞지 않아 탁해지지 않는다.
        const deep = total > 0.7 ? 1 - 1 / (1 + (total - 0.7) * 0.24) : 0;
        const keep = 1 - amount;
        const light = paper(pos) * 0.72;
        const idx = pos * 4;
        const channel = (value, under) => {
          const pigment = value * (1 - deep) + value * value / 255 * deep;
          return under * keep + (pigment * light + under * pigment / 255 * 0.28) * amount;
        };
        pixels[idx] = channel(r, below & 255);
        pixels[idx + 1] = channel(g, below >> 8 & 255);
        pixels[idx + 2] = channel(b, below >> 16 & 255);
        // 종이의 하얀 골이 남아 있어도, 한 번 지나간 자리는 칠한 자리로 센다.
        return Math.min(1, wet * 0.9) * opacity;
      }
    };
  }

  function openWater({ color: [r, g, b], pixels, opacity }) {
    const T = window.PaintTexture;
    const [tooth, cloud] = [T.getPaperTile(), T.getPoolTile()];
    const { DEPTHS, DEEPEST, openFilm } = window.Painterly;
    const film = openFilm();
    const FLOW = TIPS.water.step / 0.5;
    // 물이 이만큼 고여야 젖은 자리가 된다.
    const SHORE = 0.085;
    return {
      fullness: (pos, wet) => Math.min(1, wet / 6),
      // 물은 평평하게 깔리고 가장자리에서만 얇아진다.
      give(print, dx, dy, radius) {
        const t = Math.min(1, (1 - Math.sqrt(dx * dx + dy * dy) / radius) / 0.55);
        return FLOW * t * t * (3 - 2 * t);
      },
      lay(pos, x, y, below, wet) {
        const flow = toneTile(cloud, T.WATER_SIZE, x, y);
        const water = wet * (0.8 + flow * 0.4);
        if (water <= SHORE) return 0;
        const deep = Math.sqrt(water / SHORE);
        const soaked = ease(1, 1.4, deep);
        const load = Math.sqrt(water);
        // 마르면서 물감이 가장자리로 밀려 테가 생긴다.
        const rim = Math.max(0, 1 - Math.abs(deep - 1.5) / 0.6);
        // 물이 불수록 웅덩이가 넓어져, 먼저 밀려난 물감이 안쪽에 물결 같은 자국으로 남는다.
        const shore = (flow - 1.24 + Math.min(load, 3) * 0.3) / 0.045;
        const tide = shore > -1 && shore < 5 ? (shore < 0 ? 1 + shore : 1 - shore / 5) * ease(0.9, 1.7, load) : 0;
        const hollow = toneTile(tooth, T.TOOTH_SIZE, x, y) - 0.5;
        const stain = (flow - 0.5) * 0.23 * Math.min(1.7, load) + hollow * 0.07 * Math.min(2, load);
        const depth = soaked * (0.13 + load * 0.4 + stain + rim * 0.42 + tide * 0.17) * opacity;
        const level = (clamp(depth, 0, DEEPEST) / DEEPEST * (DEPTHS - 1) + 0.5 | 0) * 256;
        const idx = pos * 4;
        pixels[idx] = (below & 255) * film[level + r] / 255;
        pixels[idx + 1] = (below >> 8 & 255) * film[level + g] / 255;
        pixels[idx + 2] = (below >> 16 & 255) * film[level + b] / 255;
        return soaked * Math.min(1, 0.4 + load * 0.3) * opacity;
      }
    };
  }

  // 유화 붓의 생김새. 가로로 둥근 물감 덩이 위에 굵은 골 몇 줄과 가는 털 자국이 얹힌다. load 는 털이 머금은 물감, streak 는 털마다 다른 물감의 짙고 옅음이다.
  let brushes = null;
  const openOilBrushes = () => brushes || (brushes = Array.from({ length: LEADS }, (_, index) => {
    const random = createRandom(1301 + index * 41);
    const smooth = (list, reach) => list.map((__, at) => {
      let sum = 0;
      for (let step = -reach; step <= reach; step++) sum += list[at + step & LINES - 1];
      return sum / (reach * 2 + 1);
    });
    const raw = Float32Array.from({ length: LINES }, random);
    const wide = smooth(smooth(smooth(raw, 3), 3), 2);
    const fine = smooth(raw, 1);
    const other = smooth(smooth(Float32Array.from({ length: LINES }, random), 2), 2);
    const ridge = raw.map((value, at) => clamp(0.5 + (wide[at] - 0.5) * 3.6 + (fine[at] - 0.5) * 0.34, 0, 1));
    return {
      ridge,
      load: raw.map((value, at) => clamp(0.18 + ridge[at] * 0.95 + (value * 0.7 + raw[at + 1 & LINES - 1] * 0.3 - 0.5) * 1.1, 0.02, 1.25)),
      streak: raw.map((value, at) => clamp(0.5 + (other[at] - 0.5) * 2.2 + (value - 0.5) * 0.22, 0, 1))
    };
  }));

  // 유화. body 가 물감의 두께이고, 붓이 지나갈 때마다 다시 빚어진다. 붓이 되돌아올 때는 손목처럼 돌아 끝이 둥글게 말린다.
  function openOil({ fill, color: [r, g, b], pixels, paper, body, before, notes, wetOf, sameCell, width, opacity }) {
    const { ridge, load, streak } = openOilBrushes()[Math.abs(fill.x * 31 + fill.y * 17) % LEADS];
    const FLOW = TIPS.oil.step / 0.42;
    const shade = shadeOf(r, g, b);
    let tint = 0;
    let shape = 0;
    return {
      fullness: (pos) => Math.min(1, body[pos] / 210),
      give({ heading }, dx, dy, radius) {
        const across = dy * heading.cos - dx * heading.sin;
        const along = (dx * heading.cos + dy * heading.sin) / radius;
        const side = Math.abs(across) / radius;
        // 털 사이도 이어서 읽어야 붓이 비스듬히 돌 때 격자 무늬가 생기지 않는다.
        const line = Math.floor(across);
        const [at, next, share] = [line + 128 & LINES - 1, line + 129 & LINES - 1, across - line];
        const hair = ridge[at] + (ridge[next] - ridge[at]) * share;
        tint = (streak[at] + (streak[next] - streak[at]) * share) * 255;
        const length = heading.isKnown ? 0.4 + hair * 0.2 : 0.5;
        const reach = heading.isKnown ? length - Math.abs(along) : length - Math.sqrt(dx * dx + dy * dy) / radius;
        if (reach <= 0) return 0;
        // 물감은 붓의 한가운데가 두툼하고, 양옆과 앞으로 밀려난 것이 둑처럼 솟는다. 앞의 둑은 붓이 지나가며 다시 눌리고, 멈춘 자리에만 남는다.
        const dome = 1 - side * side * side * side;
        const lip = Math.max(0, 1 - Math.abs(side - 0.8) / 0.16) * 0.3;
        const front = heading.isKnown ? ease(length * 0.35, length * 0.85, along) * 0.42 : 0;
        shape = dome * (0.3 + hair * 0.52) + lip + front * dome;
        return FLOW * Math.min(1, reach / 0.26) * 1.2 * (load[at] + (load[next] - load[at]) * share) * (1 - ease(0.93, 1, side));
      },
      // 물감을 밀어 모양을 낸다. 겹칠수록 두꺼워진다.
      press(pos, given, isFirst) {
        const thick = Math.min(250, 120 + before.body[pos] * 0.3 + wetOf(pos) * 16);
        const share = Math.min(1, given * 3.2);
        const now = notes[pos];
        notes[pos] = isFirst ? tint : now + (tint - now) * share;
        body[pos] += (Math.min(255, thick * shape) - body[pos]) * share;
      },
      lay(pos, x, y, below, wet) {
        const amount = ease(0.05, 0.4, wet) * 0.99 * opacity;
        const here = body[pos];
        const read = (at) => sameCell(pos, at) ? body[at] : here;
        const slope = (read(pos - 2) - read(pos + 2)) * LIGHT[0] + (read(pos - width * 2) - read(pos + width * 2)) * LIGHT[1];
        const relief = clamp(slope * 0.0115, -0.9, 1);
        // 둘레보다 솟은 골마루는 밝고, 파인 골은 물감이 짙게 고인다.
        const rise = here - (read(pos - 4) + read(pos + 4) + read(pos - width * 4) + read(pos + width * 4)) / 4;
        const grain = notes[pos] / 255 - 0.5;
        const tone = clamp(rise * 0.006 + grain * 0.62 + 0.06, -0.5, 0.46);
        const [lit, tint] = [relief < 0 ? relief * shade : relief, tone < 0 ? tone * shade : tone];
        // 젖은 물감의 번들거림. 빛을 바로 받는 비탈에만 맺힌다.
        const gloss = ease(0.42, 0.95, relief) * 58;
        const keep = 1 - amount;
        const light = paper(pos) * amount;
        // 밑에 마르지 않은 물감이 있으면 털을 따라 섞여 나온다. 문지를수록 새 색만 남는다.
        const drawn = before.body[pos] > 24 ? (0.5 - grain) * 0.3 / (1 + wet * 0.6) : 0;
        const own = 1 - drawn;
        const idx = pos * 4;
        const channel = (value, index, under) => {
          const paint = oilChannel(value * own + under * drawn, index, tint, tint * 0.6, lit) + gloss;
          return under * keep + (paint > 255 ? 255 : paint) * light;
        };
        pixels[idx] = channel(r, 0, below & 255);
        pixels[idx + 1] = channel(g, 1, below >> 8 & 255);
        pixels[idx + 2] = channel(b, 2, below >> 16 & 255);
        return amount;
      }
    };
  }

  const OPENS = { pencil: openPencil, water: openWater, oil: openOil };
  // 문질러 쌓이는 재료인지. 아직 아닌 재료는 예전 방식(v 5)으로 적는다.
  const canRub = (name) => Boolean(OPENS[name]);

  // 처음 문지르는 순간 멈칫하지 않도록 결을 미리 만들어 둔다.
  const TILES = {
    pencil: () => [window.PaintTexture.getSketchTile(), openLeads()],
    water: () => [window.PaintTexture.getPaperTile(), window.PaintTexture.getPoolTile(), window.Painterly.openFilm()],
    oil: openOilBrushes
  };
  const prepare = (name) => { if (TILES[name]) TILES[name](); };

  window.Rub = { SINCE, TIPS, MOST, canRub, prepare, turn, openRub: (name, tools) => OPENS[name](tools) };
})();
