// 문지르는 만큼 쌓이는 붓질 (v 6 부터). 재료마다 쌓이는 모습이 다르다. 화면(DOM)을 모르는 순수 계산이다.
//   색연필  종이의 볼록한 자리부터 묻고, 겹쳐 그을수록 오목한 자리까지 메워지며 진해진다. 그은 방향으로 심의 줄이 남는다.
//   수채    문지를수록 물이 불어 웅덩이가 넓어지고, 물감이 짙어져 가장자리와 종이 골에 고인다.
//   유화    붓털이 물감을 밀어 골을 내고, 덧칠할수록 두꺼워져 빛을 받는다. 처음 한 겹은 밑의 색이 비친다.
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
  const TIPS = {
    pencil: { size: [0.72, 1.16], step: 0.09, force: [0.45, 1.35], reach: 0 },
    water: { size: [0.86, 1.6], step: 0.07, force: [0.75, 1.2], reach: 0 },
    oil: { size: [0.78, 1.15], step: 0.05, force: [0.6, 1.25], reach: 3 }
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
    return raw.map((value, at) => 0.16 + (value * 0.72 + raw[at + 1 & LINES - 1] * 0.28) ** 1.5 * 2.1);
  }));

  // 붓이 놓인 방향. 왔다 갔다 해도 붓을 돌려 잡은 것이 아니므로, 거꾸로 갈 때도 같은 방향으로 본다.
  function turn(print, x, y, radius) {
    if (!print.heading) print.heading = { x, y, cos: 1, sin: 0, isKnown: false };
    const heading = print.heading;
    const [dx, dy] = [x - heading.x, y - heading.y];
    const far = Math.hypot(dx, dy);
    if (far < 0.4) return;
    const side = heading.isKnown && dx * heading.cos + dy * heading.sin < 0 ? -1 : 1;
    // 손이 떨려도 결이 흔들리지 않게, 붓 굵기만큼 가는 동안 조금씩 돌린다.
    const turned = heading.isKnown ? Math.min(1, far / (radius * 0.9 + 1)) : 1;
    const cos = heading.cos * (1 - turned) + dx / far * side * turned;
    const sin = heading.sin * (1 - turned) + dy / far * side * turned;
    const size = Math.hypot(cos, sin) || 1;
    [heading.x, heading.y, heading.cos, heading.sin, heading.isKnown] = [x, y, cos / size, sin / size, true];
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
        return FLOW * (1 - ease(0.42, 1, far)) * line;
      },
      lay(pos, x, y, below, wet) {
        const laid = before.body[pos] / PASS;
        const filled = Math.max(Math.min(1, laid * 0.4), before.cover[pos] / 255 * 0.8);
        // 오목한 자리일수록 여러 번 지나가야 묻는다. 이미 메워진 종이에는 바로 묻는다.
        const need = toneTile(tooth, T.TOOTH_SIZE, x, y) * 2.1 * (1 - filled * 0.8);
        const amount = ease(need - 1.15, need + 1.3, wet) * 0.96 * opacity;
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
    const [tooth, cloud] = [T.getPaperTile(), T.getWaterTile()];
    const { DEPTHS, DEEPEST, openFilm } = window.Painterly;
    const film = openFilm();
    const FLOW = TIPS.water.step / 0.5;
    // 물이 이만큼 고여야 젖은 자리가 된다.
    const SHORE = 0.085;
    return {
      fullness: (pos, wet) => Math.min(1, wet / 6),
      give(print, dx, dy, radius) {
        const t = 1 - Math.sqrt(dx * dx + dy * dy) / radius;
        return FLOW * t * t * (3 - 2 * t);
      },
      lay(pos, x, y, below, wet) {
        const flow = toneTile(cloud, T.WATER_SIZE, x, y);
        const hollow = toneTile(tooth, T.TOOTH_SIZE, x, y);
        const water = wet * (0.62 + flow * 0.76) + (hollow - 0.5) * 0.03;
        if (water <= SHORE) return 0;
        const deep = Math.sqrt(water / SHORE);
        const soaked = ease(1, 1.45, deep);
        const load = Math.sqrt(water);
        // 마르면서 물감이 가장자리로 밀려 테가 생기고, 물이 많을수록 얼룩과 종이 골의 알갱이가 또렷해진다.
        const rim = Math.max(0, 1 - Math.abs(deep - 1.62) / 0.55);
        const stain = (flow - 0.5) * 0.34 * load + (hollow - 0.5) * 0.2 * Math.min(1.6, load);
        const depth = soaked * (0.16 + load * 0.42 + stain + rim * 0.3) * opacity;
        const level = (clamp(depth, 0, DEEPEST) / DEEPEST * (DEPTHS - 1) + 0.5 | 0) * 256;
        const idx = pos * 4;
        pixels[idx] = (below & 255) * film[level + r] / 255;
        pixels[idx + 1] = (below >> 8 & 255) * film[level + g] / 255;
        pixels[idx + 2] = (below >> 16 & 255) * film[level + b] / 255;
        return soaked * Math.min(1, 0.4 + load * 0.3) * opacity;
      }
    };
  }

  // 유화. body 가 물감의 두께이고, 붓이 지나갈 때마다 털의 골을 따라 다시 빚어진다.
  function openOil({ fill, color: [r, g, b], pixels, paper, body, before, wetOf, sameCell, width, opacity }) {
    const { height: ridge } = window.Painterly.openBrushes()[Math.abs(fill.x * 31 + fill.y * 17) % window.Painterly.BRUSHES];
    const FLOW = TIPS.oil.step / 0.42;
    const shade = shadeOf(r, g, b);
    let hair = 0;
    let edge = 0;
    return {
      fullness: (pos) => Math.min(1, body[pos] / 210),
      give({ heading }, dx, dy, radius) {
        const across = dy * heading.cos - dx * heading.sin;
        const along = Math.abs(dx * heading.cos + dy * heading.sin) / radius;
        hair = ridge[Math.round(across) + 128 & LINES - 1];
        edge = Math.abs(across) / radius;
        const reach = heading.isKnown ? 0.3 + hair * 0.34 - along : 0.5 - Math.sqrt(dx * dx + dy * dy) / radius;
        if (reach <= 0) return 0;
        return FLOW * Math.min(1, reach / 0.16) * (0.34 + hair * 0.9) * (1 - ease(0.9, 1, edge));
      },
      // 물감을 밀어 골을 낸다. 겹칠수록 두꺼워지고, 밀려난 물감은 붓의 양 끝에 둑처럼 남는다.
      press(pos, given) {
        const thick = Math.min(236, 92 + before.body[pos] * 0.3 + wetOf(pos) * 20);
        const lip = (1 - Math.min(1, Math.abs(edge - 0.84) / 0.13)) * 0.42;
        const shape = thick * (0.16 + hair * 0.62 + lip);
        body[pos] += (Math.min(255, shape) - body[pos]) * Math.min(1, given * 3.4);
      },
      lay(pos, x, y, below, wet) {
        const amount = ease(0.06, 0.95, wet) * 0.985 * opacity;
        const here = body[pos];
        const read = (at) => sameCell(pos, at) ? body[at] : here;
        const slope = (read(pos - 1) - read(pos + 1)) * LIGHT[0] + (read(pos - width) - read(pos + width)) * LIGHT[1];
        const relief = clamp(slope * 0.012, -1, 1);
        // 둘레보다 솟은 골마루는 밝고, 파인 골은 물감이 짙게 고인다.
        const rise = here - (read(pos - 3) + read(pos + 3) + read(pos - width * 3) + read(pos + width * 3)) / 4;
        const tone = clamp(rise * 0.0105 + (here / 255 - 0.42) * 0.3, -0.5, 0.34);
        const [lit, tint] = [relief < 0 ? relief * shade : relief, tone < 0 ? tone * shade : tone];
        const keep = 1 - amount;
        const light = paper(pos) * amount;
        const idx = pos * 4;
        pixels[idx] = (below & 255) * keep + oilChannel(r, 0, tint, tint * 0.4, lit) * light;
        pixels[idx + 1] = (below >> 8 & 255) * keep + oilChannel(g, 1, tint, tint * 0.4, lit) * light;
        pixels[idx + 2] = (below >> 16 & 255) * keep + oilChannel(b, 2, tint, tint * 0.4, lit) * light;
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
    water: () => [window.PaintTexture.getPaperTile(), window.PaintTexture.getWaterTile(), window.Painterly.openFilm()],
    oil: () => window.Painterly.openBrushes()
  };
  const prepare = (name) => { if (TILES[name]) TILES[name](); };

  window.Rub = { SINCE, TIPS, MOST, canRub, prepare, turn, openRub: (name, tools) => OPENS[name](tools) };
})();
