// 재료. 색이 종이에 어떤 모습으로 얹히는지를 픽셀 하나 단위로 정한다. 화면(DOM)을 모르는 순수 계산이다.
//   칸을 통째로 채울 때(tint)와 붓으로 그을 때(lay)가 같은 결을 쓴다.
(function() {
  const { WATER_EDGE, SHADE_UNIT, measureEdge, measureShade } = window.PaintPage;

  // 저장된 기록의 m. 없으면 고르게 칠하는 마카다.
  const CODES = { marker: 0, pencil: 1, water: 2, crayon: 3, air: 4, metal: 5, glitter: 6, oil: 7, erase: 8, blend: 9, glass: 11 };
  const { pencil: PENCIL, water: WATER, crayon: CRAYON, air: AIR, metal: METAL, glitter: GLITTER, oil: OIL } = CODES;
  // 물 번짐이 있는 수채. 기록의 m 은 water 그대로이고, v 를 보고 가른다 (paint.js).
  const WASH = 10;
  const { glass: GLASS } = CODES;

  // 채울 때 겹쳐 칠해 진해지는 정도. slope 는 빠르기, most 는 한계, least 는 가장 옅은 자리에 남는 색
  const LAYERING = {
    [PENCIL]: { slope: 1.7, most: 0.85, least: 0.3 },
    [WATER]: { slope: 0.9, most: 0.55, least: 0.34 },
    [CRAYON]: { slope: 1.3, most: 0.6, least: 0.16 },
    [AIR]: { slope: 1.35, most: 0.66, least: 0.2 }
  };

  // 붓으로 그을 때의 모양.
  //   builds  문지를수록 쌓이는지. 아니면 한 번 그은 자리는 아무리 문질러도 같다.
  //   core    붓 자국에서 고르게 진한 안쪽의 비율. 나머지는 바깥으로 갈수록 옅어진다.
  //   flow    도장 한 번에 묻는 양        step  도장 사이의 간격 (붓 굵기에 대한 비율)
  //   size, force  살살 눌렀을 때와 꾹 눌렀을 때의 굵기와 진하기
  const TIPS = {
    pencil: { builds: true, core: 0.35, flow: 0.24, step: 0.09, size: [0.62, 1.1], force: [0.26, 1] },
    crayon: { builds: true, core: 0.62, flow: 0.4, step: 0.12, size: [0.8, 1.12], force: [0.4, 1] },
    marker: { builds: false, core: 0.92, flow: 1, step: 0.05, size: [0.9, 1.05], force: [1, 1] },
    water: { builds: false, core: 0, flow: 1, step: 0.06, size: [0.55, 1.25], force: [0.8, 1] },
    air: { builds: true, core: 0, flow: 0.15, step: 0.07, size: [0.85, 1.1], force: [0.2, 1.1] },
    oil: { builds: false, core: 0.8, flow: 1, step: 0.05, size: [0.7, 1.15], force: [0.55, 1], hasBristles: true },
    metal: { builds: false, core: 0.86, flow: 1, step: 0.05, size: [0.35, 1.2], force: [1, 1] },
    glitter: { builds: true, core: 0.2, flow: 0.24, step: 0.12, size: [0.7, 1.15], force: [0.5, 1] },
    glass: { builds: false, core: 0.9, flow: 1, step: 0.05, size: [0.85, 1.1], force: [1, 1] },
    erase: { builds: false, core: 0.7, flow: 1, step: 0.06, size: [0.7, 1.1], force: [1, 1] },
    blend: { builds: true, core: 0.1, flow: 0.3, step: 0.12, size: [0.9, 1.1], force: [0.5, 1] }
  };

  const ease = (from, to, value) => {
    const t = value <= from ? 0 : value >= to ? 1 : (value - from) / (to - from);
    return t * t * (3 - 2 * t);
  };

  // 번쩍이는 자리의 빛깔. 순백보다 조금 따뜻해야 쇠처럼 보인다.
  const GLINT = [255, 251, 236];
  // value(0~1) 만큼 빛을 받은 금박과 반짝이의 한 채널
  function shine(channel, index, value, isFoil) {
    if (isFoil) {
      if (value < 0.58) return channel * (0.6 + value * 0.69);
      const light = (value - 0.58) / 0.42;
      return channel + (GLINT[index] - channel) * light * light * 0.88;
    }
    if (value < 0.78) return channel * (0.7 + value * 0.44);
    return channel + (GLINT[index] - channel) * (0.45 + (value - 0.78) * 2.3);
  }

  // 선이 물들지 않던 때의 그림에서 물감 밑에 깔린 선. 그때도 유화와 번지는 수채의 선에는 색이 조금 비쳤다.
  const LINE_DEPTH = { [OIL]: 0.34, [WASH]: 0.3 };
  const SUNLIT = [255, 236, 190];
  // 기름에 갠 물감은 색연필보다 색이 깊다.
  const OIL_VIVID = 1.24;

  // 밝은 물감일수록 그늘을 옅게 한다. 흰색과 노랑이 회색이나 흙빛으로 탁해지지 않는다.
  const shadeOf = (r, g, b) => 1 - 0.66 * ease(150, 250, r * 0.3 + g * 0.59 + b * 0.11);
  const soften = (level, shade) => level < 128 ? (level - 128) / 127 * shade : (level - 128) / 127;
  // 유화 물감 한 점. tone 은 밝기, warmth 는 빛깔의 기울기, relief 는 두께에 닿은 빛 (모두 -1~1)
  function oilChannel(value, index, tone, warmth, relief) {
    let paint = tone < 0 ? value * (1 + tone * 1.15) + value * value / 255 * -tone * 0.5 : value * (1 + tone * 0.34) + (SUNLIT[index] - value) * tone * 0.36;
    paint += (index === 0 ? 17 : index === 2 ? -19 : 1) * warmth;
    paint = paint < 0 ? 0 : paint > 255 ? 255 : paint;
    return relief > 0 ? paint + (255 - paint) * relief * 0.55 : paint * (1 + relief * 0.55);
  }

  // page 한 장에 색을 얹는 도구. 결은 처음 쓸 때 한 번만 준비한다.
  function createMaterials(page, pixels) {
    const { width, base, lineAlpha, labels } = page;
    const T = window.PaintTexture;
    // 선이 물드는 그림이면 여기서는 검은 선만 남긴다. 선의 색은 line-color.js 가 나중에 더한다.
    let isStained = false;
    const keepLine = (paper, medium) => isStained ? paper : paper + (1 - paper) * LINE_DEPTH[medium];
    let tiles = null;
    const openTiles = () => {
      if (!page.edge) page.edge = measureEdge(page);
      tiles = { pencil: T.getPencilTiles(), water: T.getWaterTile() };
    };
    const openShade = () => page.shade || (page.shade = measureShade(page));

    const paperTone = (tile, x, y) => tile[(y & T.TOOTH_SIZE - 1) * T.TOOTH_SIZE + (x & T.TOOTH_SIZE - 1)] / 255;
    const foilTone = (x, y) => T.getFoilTile()[(y & T.FOIL_SIZE - 1) * T.FOIL_SIZE + (x & T.FOIL_SIZE - 1)] / 255;

    // 1보다 작으면 그만큼 종이가 비치고, 1보다 크면 물감이 고여 진해진다.
    function depthAt(medium, x, y, pos) {
      const label = labels[pos];
      if (medium === PENCIL) {
        const size = T.PENCIL_SIZE;
        return tiles.pencil[label & 3][(y + label * 53 & size - 1) * size + (x + label * 97 & size - 1)] / 255;
      }
      if (medium === WATER) {
        const size = T.WATER_SIZE;
        const cloud = tiles.water[(y + label * 71 & size - 1) * size + (x + label * 131 & size - 1)] / 255;
        const pooled = page.edge[pos] ? (WATER_EDGE - page.edge[pos]) / WATER_EDGE : 0;
        return 0.5 + cloud * 0.62 + pooled * pooled * 0.34;
      }
      if (medium === CRAYON) {
        const hollow = paperTone(T.getCrayonTile(), x + label * 97, y + label * 53);
        return 1.14 - hollow * hollow * hollow * 0.9;
      }
      return 1 + (paperTone(T.getPaperTile(), x, y) - 0.5) * 0.05;
    }

    let oil = null;
    let wash = null;
    let film = null;
    let glass = null;
    const glassAt = (pos, x, y, r, g, b) => (glass || (glass = window.Painterly.openGlass(page))).paint(pos, x, y, r, g, b);

    function tintOil(pos, r, g, b, paper) {
      if (!oil) oil = window.Painterly.openOil(page);
      const label = labels[pos] || owners()[pos];
      if (!oil.done[label]) oil.paintCell(label);
      const shade = shadeOf(r, g, b);
      const tone = soften(oil.tone[pos], shade);
      const warmth = (oil.warmth[pos] - 128) / 127;
      const relief = soften(oil.relief[pos], shade);
      const keep = keepLine(paper, OIL);
      const idx = pos * 4;
      const grey = (r * 0.3 + g * 0.59 + b * 0.11) * (1 - OIL_VIVID);
      [r, g, b] = [r * OIL_VIVID + grey, g * OIL_VIVID + grey, b * OIL_VIVID + grey];
      pixels[idx] = oilChannel(r, 0, tone, warmth, relief) * keep;
      pixels[idx + 1] = oilChannel(g, 1, tone, warmth, relief) * keep;
      pixels[idx + 2] = oilChannel(b, 2, tone, warmth, relief) * keep;
    }

    function tintWash(pos, x, y, r, g, b, paper) {
      if (!wash) [wash, film] = [window.Painterly.openWash(page), window.Painterly.openFilm()];
      const { DEPTHS, DEEPEST } = window.Painterly;
      const level = (wash.depth(pos, x, y) / DEEPEST * (DEPTHS - 1) + 0.5 | 0) * 256;
      // 물이 번진 쪽으로 빛깔이 조금 흐른다.
      const drift = wash.drift(pos, x, y) * 13;
      const keep = keepLine(paper, WASH);
      const idx = pos * 4;
      const channel = (value) => film[level + (value < 0 ? 0 : value > 255 ? 255 : value | 0)] * keep;
      pixels[idx] = channel(r + drift);
      pixels[idx + 1] = channel(g);
      pixels[idx + 2] = channel(b - drift);
    }
    const owners = () => page.owners || window.Ink.openOwners(page);

    // 칸을 채울 때의 픽셀 하나
    function tint(pos, x, y, r, g, b, medium, isShaded) {
      const idx = pos * 4;
      const paper = 1 - lineAlpha[pos] / 255;
      if (medium === OIL) return tintOil(pos, r, g, b, paper);
      if (medium === WASH) return tintWash(pos, x, y, r, g, b, paper);
      if (medium === GLASS) {
        [pixels[idx], pixels[idx + 1], pixels[idx + 2]] = glassAt(pos, x, y, r, g, b);
        return;
      }
      if (medium === METAL || medium === GLITTER) {
        const isFoil = medium === METAL;
        const value = Math.max(0, Math.min(1, isFoil ? foilTone(x, y) - openShade()[pos] / SHADE_UNIT * 0.4 : paperTone(T.getGlitterTile(), x, y)));
        pixels[idx] = Math.round(shine(r, 0, value, isFoil) * paper);
        pixels[idx + 1] = Math.round(shine(g, 1, value, isFoil) * paper);
        pixels[idx + 2] = Math.round(shine(b, 2, value, isFoil) * paper);
        return;
      }
      if (medium && !tiles) openTiles();
      const depth = medium ? depthAt(medium, x, y, pos) : 1;
      if (medium && isShaded) {
        shadePixel(idx, r, g, b, depth + openShade()[pos] / SHADE_UNIT, paper, LAYERING[medium]);
        return;
      }
      const white = depth < 1 ? 255 * (1 - depth) : 0;
      const strength = (depth < 1 ? depth : 1 - (depth - 1) * 0.75) * paper;
      pixels[idx] = Math.round(r * strength + white * paper);
      pixels[idx + 1] = Math.round(g * strength + white * paper);
      pixels[idx + 2] = Math.round(b * strength + white * paper);
    }

    // 진한 자리는 검정을 섞지 않고 같은 색을 한 번 더 겹친 것처럼 만든다. 그래야 탁해지지 않는다.
    function shadePixel(idx, r, g, b, depth, paper, { slope, most, least }) {
      const cover = Math.max(least, Math.min(1, depth));
      const layered = Math.max(0, Math.min(most, (depth - 1) * slope));
      const channel = (value) => Math.round((value * (1 - layered) + value * value / 255 * layered) * cover * paper + 255 * (1 - cover) * paper);
      pixels[idx] = channel(r);
      pixels[idx + 1] = channel(g);
      pixels[idx + 2] = channel(b);
    }

    // 붓이 지나간 픽셀 하나. below 는 붓질을 시작하기 전의 색, cover 는 붓이 묻힌 양(0~1).
    // mixed 는 둘레를 섞은 색(블렌딩), 유화면 붓털이 남긴 두께(아래 8비트)와 밝기(그 위 8비트)다.
    // 종이를 얼마나 가렸는지(0~1)를 돌려준다.
    function lay(pos, x, y, below, cover, { code, r, g, b, opacity }, mixed) {
      const idx = pos * 4;
      const paper = 1 - lineAlpha[pos] / 255;
      let amount = cover;
      // 밑의 색이 비쳐 곱해지는 비율. 0 이면 덮고, 1 이면 유리처럼 겹친다.
      let glaze = 0;
      if (code === PENCIL) {
        const hollow = paperTone(T.getPaperTile(), x, y);
        amount = ease(hollow * 0.72 - 0.2, hollow * 0.72 + 0.4, cover) * 0.95;
        glaze = 0.3;
      } else if (code === CRAYON) {
        const hollow = paperTone(T.getCrayonTile(), x, y);
        amount = ease(hollow - 0.12, hollow + 0.07, cover * 1.02) * 0.97;
        glaze = 0.12;
      } else if (code === 0) {
        amount = cover * 0.94;
        glaze = 0.42;
      } else if (code === WATER) {
        const size = T.WATER_SIZE;
        const cloud = T.getWaterTile()[(y & size - 1) * size + (x & size - 1)] / 255;
        const wet = cover + (paperTone(T.getPaperTile(), x, y) - 0.5) * 0.05 + (cloud - 0.5) * 0.16;
        const body = ease(0.06, 0.24, wet);
        // 물감은 마르면서 가장자리로 밀려나 테를 남긴다.
        const ring = Math.max(0, 1 - Math.abs(wet - 0.24) / 0.13);
        amount = Math.min(1, body * (0.36 + cloud * 0.42) + ring * body * 0.3);
        glaze = 1;
      } else if (code === AIR) {
        amount = Math.min(1, cover * (0.94 + paperTone(T.getPaperTile(), x, y) * 0.12));
      } else if (code === GLASS) {
        amount = ease(0.2, 0.6, cover);
      } else if (code === GLITTER) {
        amount = ease(0.05, 0.5, cover - paperTone(T.getPaperTile(), y, x) * 0.42);
      }
      const isOil = code === OIL;
      if (isOil) amount = ease(0.1, 0.62, cover) * 0.98;
      amount *= opacity;
      const keep = 1 - amount;
      let cr = r;
      let cg = g;
      let cb = b;
      let light = paper;
      if (code === METAL || code === GLITTER) {
        const isFoil = code === METAL;
        const value = isFoil ? foilTone(x, y) : paperTone(T.getGlitterTile(), x, y);
        cr = shine(r, 0, value, isFoil);
        cg = shine(g, 1, value, isFoil);
        cb = shine(b, 2, value, isFoil);
      } else if (isOil) {
        const shade = shadeOf(r, g, b);
        const relief = soften(mixed & 255, shade);
        const tone = soften(mixed >> 8 & 255, shade);
        cr = oilChannel(r, 0, tone, tone, relief);
        cg = oilChannel(g, 1, tone, tone, relief);
        cb = oilChannel(b, 2, tone, tone, relief);
        light = keepLine(paper, OIL);
      } else if (code === GLASS) {
        [cr, cg, cb] = glassAt(pos, x, y, r, g, b);
        light = 1;
      } else if (code === CODES.erase) {
        cr = base[idx];
        cg = base[idx + 1];
        cb = base[idx + 2];
        light = 1;
      } else if (code === CODES.blend) {
        cr = mixed & 255;
        cg = mixed >> 8 & 255;
        cb = mixed >> 16 & 255;
      }
      const br = below & 255;
      const bg = below >> 8 & 255;
      const bb = below >> 16 & 255;
      const solid = (1 - glaze) * light;
      pixels[idx] = br * keep + (cr * solid + br * cr / 255 * glaze) * amount;
      pixels[idx + 1] = bg * keep + (cg * solid + bg * cg / 255 * glaze) * amount;
      pixels[idx + 2] = bb * keep + (cb * solid + bb * cb / 255 * glaze) * amount;
      return amount;
    }

    // 처음 문지르는 순간 멈칫하지 않도록 미리 준비해 두는 것들
    const preparations = [T.getPencilTiles, T.getWaterTile, T.getPaperTile, openTiles, () => window.PaintPage.openDepth(page), openShade];
    return { tint, lay, glassAt, preparations, setStained: (next) => { isStained = next; } };
  }

  window.Materials = { CODES, WASH, TIPS, shadeOf, oilChannel, shine, createMaterials };
})();
