import { W, H, createRandom, ellipse, facing, flower, poly, polar, rect, ring, smooth, trace } from "./kit.mjs";

const TAU = Math.PI * 2;

// 종이 전체를 한 가지 무늬로 채운다.
function grid(stepX, stepY, draw, shift = 0) {
  for (let row = -1; row * stepY < H + stepY; row++) {
    for (let column = -1; column * stepX < W + stepX; column++) draw((column + (row % 2 ? shift : 0)) * stepX, row * stepY, column, row);
  }
}

function patchwork(page, seed, smallest) {
  const random = createRandom(seed);
  const cut = (x, y, w, h, depth) => {
    const canSplitX = w > smallest * 2;
    const canSplitY = h > smallest * 2;
    if ((canSplitX || canSplitY) && (depth < 3 || random() < 0.82)) {
      const share = random.pick([0.38, 0.5, 0.62]);
      if (canSplitX && (!canSplitY || w > h * random.between(0.7, 1.4))) {
        cut(x, y, w * share, h, depth + 1);
        cut(x + w * share, y, w * (1 - share), h, depth + 1);
      } else {
        cut(x, y, w, h * share, depth + 1);
        cut(x, y + h * share, w, h * (1 - share), depth + 1);
      }
      return;
    }
    page.shape(rect(x, y, w, h), 7);
    const roll = random();
    if (Math.min(w, h) < smallest * 0.9) return;
    if (roll < 0.26) page.line(poly([[x, y], [x + w, y + h]], false), 6);
    else if (roll < 0.42) page.line(poly([[x + w, y], [x, y + h]], false), 6);
    else if (roll < 0.54) page.shape(poly([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]]), 6);
  };
  const margin = 46;
  page.shape(rect(margin / 2, margin / 2, W - margin, H - margin), 7);
  cut(margin, margin, W - margin * 2, H - margin * 2, 0);
}

function hexagon(x, y, r, turn = 0) {
  return poly(Array.from({ length: 6 }, (_, i) => polar(x, y, r, turn + i * TAU / 6)));
}

export const patches = [
  { title: "모시 조각보", set: "rain", level: "normal", draw: (page) => patchwork(page, 12, 92) },
  { title: "비단 조각보", set: "dancheong", level: "hard", draw: (page) => patchwork(page, 31, 66) },
  { title: "여의주 조각보", set: "blossom", level: "hard", draw(page) {
    const s = 149.4;
    grid(s, s, (x, y) => {
      const lens = (x0, y0, x1, y1) => { const r = s * 0.7072; return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}A${r} ${r} 0 0 1 ${x0} ${y0}Z`; };
      page.shape(lens(x, y, x + s, y), 6);
      page.shape(lens(x, y, x, y + s), 6);
    });
    grid(s, s, (x, y) => page.shape(poly([[x + s / 2, y + s * 0.34], [x + s * 0.66, y + s / 2], [x + s / 2, y + s * 0.66], [x + s * 0.34, y + s / 2]]), 5));
  } },
  { title: "바람개비 조각보", set: "candy", level: "normal", draw(page) {
    const s = 224;
    const top = (H - s * 5) / 2;
    for (let row = 0; row < 5; row++) for (let column = 0; column < 4; column++) {
      const x = column * s; const y = top + row * s; const c = [x + s / 2, y + s / 2];
      page.shape(rect(x, y, s, s), 7);
      [[x, y, x + s / 2, y], [x + s, y, x + s, y + s / 2], [x + s, y + s, x + s / 2, y + s], [x, y + s, x, y + s / 2]].forEach(([ax, ay, bx, by]) => page.shape(poly([[ax, ay], [bx, by], c]), 6));
    }
    [0, H - top].forEach((y) => page.shape(rect(0, y, W, top), 7));
  } },
  { title: "꽃살문", set: "dancheong", level: "hard", draw(page) {
    const s = 179.2;
    grid(s, s * 0.866, (x, y) => [0, 1, 2].forEach((i) => page.line(poly([polar(x, y, s, i * TAU / 6), [x, y]], false), 7)), 0.5);
    grid(s, s * 0.866, (x, y) => flower(page, x, y, s * 0.4, { petals: 6, layers: 1, heart: 0.32, width: 6, turn: TAU / 12 }), 0.5);
  } },
  { title: "거북등 문살", set: "forest", level: "hard", draw(page) {
    const r = 129.3;
    grid(r * 1.732, r * 1.5, (x, y) => {
      page.shape(hexagon(x, y, r, Math.PI / 6), 8);
      page.shape(hexagon(x, y, r * 0.72, Math.PI / 6), 6);
      flower(page, x, y, r * 0.46, { petals: 6, layers: 1, heart: 0.34, width: 5, kind: "lotus" });
    }, 0.5);
  } },
  { title: "한옥 창문", set: "autumn", level: "hard", draw(page) {
    page.shape(rect(26, 26, W - 52, H - 52), 9);
    [[58, 58], [456, 58]].forEach(([x, y]) => {
      page.shape(rect(x, y, 382, 1084), 8);
      page.inside(rect(x + 30, y + 34, 322, 660), () => {
        for (let k = 1; k < 5; k++) page.line(poly([[x + 30 + k * 64.4, y], [x + 30 + k * 64.4, y + 760]], false), 6);
        for (let k = 1; k < 10; k++) if (k % 5 !== 3) page.line(poly([[x, y + 34 + k * 66], [x + 400, y + 34 + k * 66]], false), 6);
      }, 8);
      page.inside(rect(x + 30, y + 728, 322, 322), () => {
        const c = [x + 191, y + 889];
        [[x + 30, y + 728], [x + 352, y + 728], [x + 30, y + 1050], [x + 352, y + 1050]].forEach(([px, py]) => { page.shape(ellipse(px, py, 92), 6); page.shape(ellipse(px, py, 52), 6); });
        flower(page, ...c, 132, { petals: 8, layers: 2, kind: "lotus", heart: 0.24 });
      }, 8);
    });
    [[437, 590]].forEach(([x, y]) => page.shape(ellipse(x + 11, y, 24), 7));
  } }
];

function waves(page, r, from, rings = 3) {
  for (let row = 0; from + row * r * 0.5 < H + r; row++) {
    for (let column = -1; column * r * 2 < W + r * 2; column++) {
      const x = column * r * 2 + (row % 2 ? r : 0);
      const y = from + row * r * 0.5 + r;
      for (let k = 0; k < rings; k++) page.shape(ellipse(x, y, r * (1 - k * 0.3)), k ? 5 : 7);
    }
  }
}

export const tiles = [
  { title: "잔잔한 물결", set: "sea", level: "hard", draw: (page) => waves(page, 149.4, -220) },
  { title: "파도와 해", set: "sunset", level: "hard", draw(page) {
    for (let i = 0; i < 26; i++) page.line(poly([[448, 520], polar(448, 520, 1000, Math.PI + i * Math.PI / 25)], false), 6);
    [300, 232, 160].forEach((r) => page.shape(ellipse(448, 520, r), 7));
    waves(page, 128, 470);
  } },
  { title: "리스본 타일", set: "sea", level: "hard", draw(page) {
    const s = 298.7;
    const top = (H - s * 4) / 2;
    for (let row = 0; row < 4; row++) for (let column = 0; column < 3; column++) {
      const x = column * s; const y = top + row * s;
      page.inside(rect(x, y, s, s), () => {
        [[0, 0], [s, 0], [0, s], [s, s]].forEach(([dx, dy]) => { page.shape(ellipse(x + dx, y + dy, s * 0.4), 7); page.shape(ellipse(x + dx, y + dy, s * 0.29), 5); page.shape(ellipse(x + dx, y + dy, s * 0.13), 5); });
        ring(page, x + s / 2, y + s / 2, { kind: "lotus", n: 4, r0: 24, r1: s * 0.48, plump: 0.5, turn: 0 });
        ring(page, x + s / 2, y + s / 2, { kind: "leaf", n: 4, r0: 20, r1: s * 0.4, plump: 0.42, turn: Math.PI / 4, detail: "rib" });
        page.shape(ellipse(x + s / 2, y + s / 2, s * 0.12), 6);
      }, 7);
    }
  } },
  { title: "별 타일", set: "tropic", level: "normal", draw(page) {
    const s = 224;
    grid(s, s, (x, y) => {
      const c = [x + s / 2, y + s / 2];
      const star = Array.from({ length: 16 }, (_, i) => polar(...c, i % 2 ? s * 0.383 : s * 0.5, i * TAU / 16));
      page.shape(poly(star), 7);
      page.shape(poly(Array.from({ length: 16 }, (_, i) => polar(...c, i % 2 ? s * 0.2 : s * 0.34, i * TAU / 16))), 6);
      page.shape(ellipse(...c, s * 0.1), 6);
      page.shape(poly([[x, y - s * 0.16], [x + s * 0.16, y], [x, y + s * 0.16], [x - s * 0.16, y]]), 6);
    });
  } },
  { title: "비늘 타일", set: "tropic", level: "hard", draw(page) {
    const r = 112;
    for (let row = -2; row * r < H + r; row++) for (let column = -1; column * r * 2 < W + 2 * r; column++) {
      const x = column * r * 2 + (row & 1 ? r : 0); const y = row * r;
      const scale = `M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}A${r} ${r} 0 0 0 ${x} ${y + r}A${r} ${r} 0 0 0 ${x - r} ${y}Z`;
      page.inside(scale, () => {
        page.shape(ellipse(x, y - r * 0.12, r * 0.6), 5);
        page.shape(ellipse(x, y - r * 0.12, r * 0.3), 5);
      }, 7);
    }
  } },
  { title: "쌓은 상자", set: "candy", level: "normal", draw(page) {
    const r = 129.3;
    grid(r * 1.732, r * 1.5, (x, y) => {
      const p = (i, k = 1) => polar(x, y, r * k, Math.PI / 6 + i * TAU / 6);
      page.shape(poly([0, 1, 2, 3, 4, 5].map((i) => p(i))), 7);
      [0, 2, 4].forEach((i) => page.line(poly([[x, y], p(i)], false), 7));
      const inset = (points) => { const c = points.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]); return points.map((q) => [c[0] + (q[0] - c[0]) * 0.5, c[1] + (q[1] - c[1]) * 0.5]); };
      page.shape(poly(inset([[x, y], p(4), p(5), p(0)])), 5);
      page.shape(poly(inset([[x, y], p(2), p(3), p(4)])), 5);
      page.shape(poly(inset([[x, y], p(0), p(1), p(2)])), 5);
    }, 0.5);
  } },
  { title: "부채 무늬", set: "autumn", level: "hard", draw(page) {
    const r = 149.4;
    for (let row = -1; row * r * 0.86 < H + r; row++) for (let column = -1; column * r * 2 < W + r * 2; column++) {
      const x = column * r * 2 + (row & 1 ? r : 0); const y = row * r * 0.86 + r;
      page.shape(`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}Z`, 7);
      for (let i = 1; i < 6; i++) page.line(poly([[x, y], polar(x, y, r, Math.PI + i * Math.PI / 6)], false), 5);
      page.shape(`M${x - r * 0.62} ${y}A${r * 0.62} ${r * 0.62} 0 0 1 ${x + r * 0.62} ${y}Z`, 6);
      page.shape(`M${x - r * 0.3} ${y}A${r * 0.3} ${r * 0.3} 0 0 1 ${x + r * 0.3} ${y}Z`, 6);
    }
  } },
  { title: "모래 언덕", set: "sunset", level: "easy", draw(page) {
    const random = createRandom(5);
    page.shape(rect(0, 0, W, H), 1);
    page.shape(ellipse(610, 250, 150), 7);
    page.shape(ellipse(610, 250, 98), 6);
    [[150, 130, 34], [290, 300, 24], [110, 380, 22], [380, 110, 22]].forEach(([x, y, r]) => page.shape(poly(Array.from({ length: 8 }, (_, i) => polar(x, y, i % 2 ? r * 0.42 : r, i * TAU / 8 - Math.PI / 2))), 6));
    for (let i = 0; i < 9; i++) {
      const y = 470 + i * 88;
      const phase = i * 2.1 + random();
      const points = Array.from({ length: 9 }, (_, k) => [-60 + k * 128, y + Math.sin(phase + k * 0.8) * (46 - i * 2)]);
      page.shape(smooth(points, false) + `L${W + 60} ${H + 60}L-60 ${H + 60}Z`, 7);
    }
  } },
  { title: "색유리 창", set: "night", level: "normal", draw(page) {
    const c = [448, 448];
    const arch = "M56 1150V448A392 392 0 0 1 840 448V1150Z";
    page.inside(arch, () => {
      for (let i = 0; i < 16; i++) page.line(poly([c, polar(...c, 900, i * TAU / 16)], false), 7);
      [330, 236].forEach((r) => page.shape(ellipse(...c, r), 7));
      for (let i = 0; i < 16; i++) page.line(poly([c, polar(...c, 330, (i + 0.5) * TAU / 16)], false), 6);
      ring(page, ...c, { kind: "lotus", n: 8, r0: 60, r1: 236, detail: "rib" });
      flower(page, ...c, 104, { petals: 8, layers: 1, heart: 0.36 });
      page.shape(rect(40, 812, 820, 400), 8);
      for (let k = 0; k < 4; k++) {
        const x = 56 + k * 196;
        page.shape(rect(x, 812, 196, 350), 7);
        page.shape(poly([[x + 98, 836], [x + 172, 981], [x + 98, 1126], [x + 24, 981]]), 6);
        page.shape(ellipse(x + 98, 981, 40), 6);
      }
    }, 9);
  } }
];
