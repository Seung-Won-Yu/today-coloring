import { W, H, beads, createRandom, ellipse, polar, poly, ring } from "./kit.mjs";

const CX = W / 2;
const CY = H / 2;

// 가운데에서 바깥으로 겹겹이 쌓은 무늬. 바깥 것부터 그려 안쪽이 위로 올라온다.
function rosette(page, x, y, rings, heart) {
  rings.slice().reverse().forEach((item) => {
    if (item.band) {
      page.shape(ellipse(x, y, item.r + item.band), 7);
      if (item.teeth) {
        const n = item.teeth;
        for (let i = 0; i < n; i++) {
          const at = (k, r) => polar(x, y, r, (i + k) * Math.PI * 2 / n - Math.PI / 2);
          page.line(poly([at(0, item.r), at(0.5, item.r + item.band), at(1, item.r)], false), 5);
        }
      }
      if (item.slits) for (let i = 0; i < item.slits; i++) page.line(poly([polar(x, y, item.r, i * Math.PI * 2 / item.slits), polar(x, y, item.r + item.band, i * Math.PI * 2 / item.slits)], false), 5);
      if (item.beads) beads(page, x, y, item.r + item.band / 2, item.beads, item.band * 0.3, 5);
      page.shape(ellipse(x, y, item.r), 7);
      return;
    }
    ring(page, x, y, { ...item, turn: item.half ? Math.PI / item.n : 0 });
    page.shape(ellipse(x, y, item.r0), 7);
  });
  page.shape(ellipse(x, y, heart), 7);
}

function corners(page, style, n) {
  const small = [
    { kind: "lotus", n, r0: 62, r1: 168, detail: "rib" },
    { kind: "round", n: n / 2 * 2, r0: 30, r1: 92, half: true }
  ];
  const wide = [{ kind: "arch", n: n * 2, r0: 150, r1: 218 }, ...small];
  [[0, 0], [W, 0], [0, H], [W, H]].forEach(([x, y]) => rosette(page, x, y, style === "wide" ? wide : small, 30));
  if (style !== "wide") [[CX, 0], [CX, H]].forEach(([x, y]) => rosette(page, x, y, [{ kind: "round", n: 12, r0: 44, r1: 112, detail: "dot" }], 44));
}

// 바탕이 한 칸으로 남지 않게 그림 둘레에 테를 두르고 나눈다.
function halo(page, n) {
  rays(page, n);
  ring(page, CX, CY, { kind: "arch", n: 36, r0: 380, r1: 442, width: 6 });
}

function rays(page, n) {
  for (let i = 0; i < n; i++) page.line(poly([[CX, CY], polar(CX, CY, 900, (i + 0.5) * Math.PI * 2 / n - Math.PI / 2)], false), 6);
}

const back = {
  small(page) { halo(page, 8); corners(page, "small", 12); },
  wide(page) { halo(page, 4); corners(page, "wide", 12); },
  rays: (page) => rays(page, 24),
  rows(page) {
    halo(page, 12);
    for (let x = -28; x < W + 60; x += 118) [0, H].forEach((y) => ring(page, x, y, { kind: "lotus", n: 8, r0: 24, r1: 96, turn: Math.PI / 8, detail: "rib" }));
    [0, H].forEach((y) => { for (let x = -28; x < W + 60; x += 118) page.shape(ellipse(x, y, 30), 7); });
  }
};

export const make = (background, rings, heart) => (page) => {
  back[background](page);
  rosette(page, CX, CY, rings, heart);
};

export const mandalas = [
  { title: "첫눈 만다라", set: "night", level: "normal", draw: make("small", [{ kind: "round", n: 8, r0: 46, r1: 132 }, { kind: "lotus", n: 8, r0: 120, r1: 262, half: true, detail: "inner" }, { kind: "lotus", n: 16, r0: 236, r1: 392, detail: "rib" }], 46) },
  { title: "연꽃 만다라", set: "blossom", level: "normal", draw: make("rays", [{ kind: "lotus", n: 8, r0: 40, r1: 146 }, { kind: "lotus", n: 8, r0: 104, r1: 244, half: true }, { kind: "lotus", n: 16, r0: 190, r1: 330 }, { kind: "lotus", n: 16, r0: 280, r1: 420, half: true }], 52) },
  { title: "해바라기 만다라", set: "autumn", level: "hard", draw: make("small", [{ band: 46, r: 62, beads: 10 }, { kind: "leaf", n: 20, r0: 108, r1: 236, detail: "rib" }, { band: 40, r: 226, teeth: 24 }, { kind: "arch", n: 20, r0: 266, r1: 396, detail: "inner" }], 62) },
  { title: "하트 만다라", set: "candy", level: "normal", draw: make("wide", [{ kind: "heart", n: 8, r0: 36, r1: 158 }, { band: 44, r: 162, beads: 18 }, { kind: "heart", n: 12, r0: 202, r1: 396, detail: "inner" }], 36) },
  { title: "별빛 만다라", set: "night", level: "normal", draw: make("rays", [{ kind: "point", n: 8, r0: 52, r1: 150 }, { band: 34, r: 150, slits: 24 }, { kind: "point", n: 12, r0: 184, r1: 306, detail: "rib" }, { kind: "diamond", n: 12, r0: 236, r1: 416, half: true, plump: 0.7 }], 52) },
  { title: "물방울 만다라", set: "sea", level: "hard", draw: make("small", [{ kind: "drop", n: 10, r0: 34, r1: 150 }, { band: 42, r: 156, teeth: 20 }, { kind: "drop", n: 20, r0: 198, r1: 300, detail: "dot" }, { kind: "round", n: 20, r0: 288, r1: 392, half: true }], 38) },
  { title: "꽃잎 만다라", set: "blossom", level: "hard", draw: make("rows", [{ kind: "round", n: 6, r0: 34, r1: 128, detail: "dot" }, { kind: "round", n: 12, r0: 110, r1: 218 }, { kind: "round", n: 12, r0: 194, r1: 316, half: true, detail: "inner" }, { kind: "round", n: 24, r0: 300, r1: 398 }], 44) },
  { title: "나뭇잎 만다라", set: "forest", level: "hard", draw: make("wide", [{ kind: "leaf", n: 8, r0: 30, r1: 172, detail: "rib" }, { kind: "leaf", n: 16, r0: 140, r1: 280, detail: "rib" }, { band: 44, r: 272, beads: 24 }, { kind: "leaf", n: 24, r0: 314, r1: 410 }], 40) },
  { title: "왕관 만다라", set: "dancheong", level: "hard", draw: make("small", [{ band: 40, r: 52, slits: 12 }, { kind: "arch", n: 12, r0: 92, r1: 196, detail: "dot" }, { band: 40, r: 196, teeth: 24 }, { kind: "lotus", n: 12, r0: 236, r1: 402, detail: "inner" }], 52) },
  { title: "보석 만다라", set: "tropic", level: "normal", draw: make("rays", [{ kind: "diamond", n: 6, r0: 20, r1: 150, plump: 0.8 }, { kind: "diamond", n: 12, r0: 98, r1: 232, plump: 0.92 }, { band: 36, r: 232, slits: 36 }, { kind: "diamond", n: 18, r0: 268, r1: 412, plump: 1.05, detail: "rib" }], 40) },
  { title: "솔잎 만다라", set: "forest", level: "hard", draw: make("rows", [{ kind: "leaf", n: 12, r0: 44, r1: 150 }, { kind: "point", n: 12, r0: 136, r1: 236, half: true }, { kind: "leaf", n: 24, r0: 214, r1: 318 }, { kind: "arch", n: 24, r0: 310, r1: 394 }], 50) },
  { title: "달무리 만다라", set: "rain", level: "normal", draw: make("rays", [{ kind: "round", n: 10, r0: 78, r1: 176 }, { band: 28, r: 176 }, { kind: "arch", n: 14, r0: 204, r1: 300, detail: "inner" }, { band: 44, r: 300, beads: 28 }, { kind: "round", n: 28, r0: 342, r1: 410 }], 78) },
  { title: "나비 날개 만다라", set: "sunset", level: "normal", draw: make("wide", [{ kind: "drop", n: 6, r0: 24, r1: 140, detail: "dot" }, { kind: "heart", n: 6, r0: 92, r1: 250, half: true, detail: "inner" }, { kind: "lotus", n: 18, r0: 232, r1: 326 }, { kind: "round", n: 18, r0: 300, r1: 410, half: true, detail: "dot" }], 34) },
  { title: "과자 만다라", set: "candy", level: "hard", draw: make("small", [{ kind: "round", n: 5, r0: 30, r1: 118 }, { band: 52, r: 122, beads: 14 }, { kind: "arch", n: 14, r0: 174, r1: 270, detail: "dot" }, { band: 46, r: 270, beads: 26 }, { kind: "arch", n: 28, r0: 316, r1: 396 }], 42) },
  { title: "바람개비 만다라", set: "sea", level: "easy", draw(page) {
    rays(page, 16);
    const count = 16;
    [[392, 250, 1], [262, 130, -1], [140, 44, 1]].forEach(([outer, inner, way], layer) => {
      const n = count - layer * 4;
      page.shape(ellipse(CX, CY, outer), 7);
      for (let i = 0; i < n; i++) {
        const a = i * Math.PI * 2 / n;
        const [x0, y0] = polar(CX, CY, inner, a);
        const [x1, y1] = polar(CX, CY, outer, a + way * 0.5);
        const [qx, qy] = polar(CX, CY, (inner + outer) / 2 * 1.06, a + way * 0.04);
        page.line(`M${x0.toFixed(1)} ${y0.toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`, 6);
      }
      page.shape(ellipse(CX, CY, inner), 7);
    });
    ring(page, CX, CY, { kind: "round", n: 6, r0: 12, r1: 44, width: 6 });
    page.shape(ellipse(CX, CY, 13), 6);
  } },
  { title: "겹꽃 만다라", set: "sunset", level: "normal", draw(page) {
    halo(page, 8);
    corners(page, "wide", 12);
    for (let i = 6; i >= 0; i--) ring(page, CX, CY, { kind: "round", n: 14, r0: 20 + i * 20, r1: 96 + i * 52, turn: i % 2 ? Math.PI / 14 : 0 });
    page.shape(ellipse(CX, CY, 40), 7);
  } }
];
