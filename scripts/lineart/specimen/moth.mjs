// 나방
import { facing, poly, polar } from "../kit.mjs";
import { TAU, body, circle, curve, lerp, line, mix, range, stroke, toPath } from "../ink.mjs";
import { UP, fill, solid, panel, outline, both, along, patch, etch, eye } from "./tools.mjs";

// 밤에 피는 박꽃. 다섯 갈래 주름이 별 모양으로 접힌다.
export function moonflower(page, x, y, r, turn = 0, squash = 0.9, tints = ["paper", "lilac", "yellow"]) {
  const at = (q, a) => [x + Math.cos(a + turn) * q * r, y + Math.sin(a + turn) * q * r * squash];
  const fold = r > 80 ? 0.15 : 0.24;
  const rim = range(100, (i) => { const a = i / 100 * TAU; return at(1 + 0.055 * Math.cos(a * 5) + 0.012 * Math.sin(a * 15), a); });
  panel(page, tints[0], rim, () => {
    page.tint(tints[1]);
    range(5, (i) => {
      const a = i / 5 * TAU;
      body(page, [...curve([at(0.12, a - 0.6), at(0.5, a - fold), at(1.08, a)], false, 8), ...curve([at(1.08, a), at(0.5, a + fold), at(0.12, a + 0.6)], false, 8).slice(1)], { width: 3.6, weight: 0 });
    });
    etch(page, range(45, (i) => { const a = (i + 0.5) / 45 * TAU; return [at(1.08, a), at(0.86 - (i % 3 === 1 ? 0.12 : 0), a)]; }));
  }, { width: 5, weight: 3.6 });
  solid(page, tints[2], circle(x, y, r * 0.2).map(([a, b]) => [a, y + (b - y) * squash]), { width: 4, weight: 2 });
  if (r > 80) etch(page, range(5, (i) => [at(0.02, i / 5 * TAU + 0.6), at(0.13, i / 5 * TAU + 0.6)]), { from: 3, mid: 5, to: 5 });
}

export function heartLeaf(page, x, y, angle, size, tint) {
  const m = facing(x, y, angle, size / 100);
  const half = (s) => [[0, 0], [-22, 20 * s], [-20, 52 * s], [8, 68 * s], [44, 52 * s], [78, 22 * s], [112, 0]];
  panel(page, tint, outline(m, half(1), half(-1).reverse()), () => {
    line(page, outline(m, [[0, 0], [50, 3], [112, 0]]), 3.8);
    [1, -1].forEach((s) => [[2, 4, -14, 60], [14, 10, 24, 68], [36, 8, 60, 50]].forEach(([a, , c, d]) => line(page, outline(m, [[a, 0], [lerp(a, c, 0.5) + 6, d * 0.42 * s], [c, d * s]]), 3.2)));
  }, { width: 4.8, weight: 3.4 });
}
export const tendril = (page, x, y, angle, size, turns = 1.6, flip = 1) => line(page, range(46, (_, t) => polar(x, y, size * (1 - t) ** 1.2 + 2, angle + flip * t * turns * TAU)), 4);
export const vine = (page, points, tint = "leaf", inner = 9) => { page.tint(tint); page.tube(toPath(curve(points, false, 10), false), inner, 4); };

// 꼬여 말린 꽃봉오리
export function twistBud(page, x, y, angle, size, tint = "lilac") {
  const m = facing(x, y, angle, size / 100);
  panel(page, tint, outline(m, [[0, -9], [40, -15], [70, -24], [96, -10], [116, 0]], [[116, 0], [96, 10], [70, 24], [40, 15], [0, 9]]), () => [30, 58, 82].forEach((u) => line(page, outline(m, [[u - 14, -30], [u + 4, 0], [u + 26, 30]]), 3.2)), { width: 4.4, weight: 2.4 });
  page.tint("leafDark");
  [-1, 1].forEach((s) => body(page, outline(m, [[-8, 0], [6, 20 * s], [44, 22 * s]], [[44, 22 * s], [26, 6 * s], [-8, 0]]), { width: 3.8, weight: 1.6 }));
}
export const star = (page, x, y, r, tint = "yellow") => { page.tint(tint); page.shape(poly(range(8, (i) => polar(x, y, i % 2 ? r * 0.36 : r * (i % 4 ? 0.74 : 1), UP + i * TAU / 8))), 3.6); };

export function luna(page, cx, cy) {
  const m = (u, v) => [cx + u, cy + v];
  const wave = (n, deep, base) => (t) => base + deep * Math.cos(t * n * TAU);
  const lunule = (n, deep, base) => (t) => base - deep * Math.abs(Math.sin(t * n * Math.PI));
  both(m, (p) => {
    // 뒷날개와 꼬리
    const hind = outline(p, [[14, 10], [150, -10], [290, 30], [338, 84], [346, 156], [320, 236], [264, 316], [226, 400], [204, 486], [208, 566], [238, 640], [278, 704], [288, 752], [262, 780], [220, 762], [178, 692], [150, 600], [138, 500], [126, 400], [92, 288], [44, 190], [14, 120]]);
    const lobe = patch(outline(p, [[14, 10], [150, -10], [290, 30], [338, 84]]), outline(p, [[14, 60], [40, 170], [84, 280], [122, 372]]), outline(p, [[338, 84], [348, 156], [322, 236], [270, 306], [200, 350], [122, 372]]));
    panel(page, "leafLight", hind, () => {
      range(7, (i) => line(page, lobe.vein((i + 1) / 8, 0.3, i > 3 ? 1.02 : 1.05), 3.4));
      fill(page, "mint", lobe.band(0.76, lunule(8, -0.07, 0.83), 0, 1, 120), 3.2);
      range(7, (i) => line(page, lobe.vein((i + 1) / 8, 0.76, 0.86), 3.4));
      fill(page, "yellow", lobe.band(wave(8, 0.016, 0.7), wave(8, 0.016, 0.79), -0.04, 1.04), 3.4);
      fill(page, "sage", lobe.band(0, lunule(8, -0.05, 0.36)), 3.4);
      fill(page, "mint", outline(p, [[176, 372], [200, 420], [178, 500], [184, 580], [212, 660], [240, 730]], [[240, 730], [196, 660], [164, 580], [158, 500], [168, 420], [176, 372]]), 3.4);
      fill(page, "yellow", outline(p, [[150, 640], [200, 652], [250, 630]], [[300, 700], [300, 800], [200, 790], [150, 700]]), 3.4);
      fill(page, "rose", outline(p, [[160, 690], [222, 696], [270, 672]], [[310, 700], [310, 800], [200, 800], [150, 700]]), 3.4);
      etch(page, range(48, (i, t) => [lobe(t * 0.76, 1.01), lobe(t * 0.76, 0.945 - (i % 2) * 0.02)]));
      etch(page, range(48, (i, t) => [lobe(t, lunule(8, -0.05, 0.36)(t)), lobe(t, 0.27 - (i % 2) * 0.05)]));
      etch(page, range(26, (i, t) => { const q = 400 + t * 220; const u = 138 + 0.0009 * (q - 500) ** 2 - (q < 480 ? 6 : 0); return [p(u - 6, q), p(u + 9 + (i % 2) * 4, q + 5)]; }));
    }, { width: 6, weight: 4 });
    const [ex, ey] = lobe(0.4, 0.55);
    eye(page, ex, ey, [[34, "plum"], [25, "yellow"], [15, "rose"], [6, null, 4]]);
    // 앞날개
    const fore = patch(outline(p, [[12, -26], [104, -132], [220, -218], [340, -262], [430, -262]]), outline(p, [[12, 44], [110, 66], [230, 78], [338, 86]]), outline(p, [[430, -262], [432, -226], [402, -150], [368, -70], [348, 10], [338, 86]]));
    panel(page, "leafLight", fore.outline, () => {
      range(8, (i) => line(page, fore.vein((i + 1) / 9, 0.3, 1.03), 3.4));
      fill(page, "mint", curve([fore(0.34, 0), fore(0.34, 0.3), fore(0.37, 0.46), fore(0.5, 0.56), fore(0.64, 0.48), fore(0.667, 0.3), fore(0.6, 0)]), 3.6);
      fill(page, "yellow", fore.band(wave(9, 0.013, 0.71), wave(9, 0.013, 0.78)), 3.6);
      fill(page, "blush", fore.band(lunule(9, 0.022, 0.92), 1.02), 3.6);
      range(8, (i) => line(page, fore.vein((i + 1) / 9, 0.88, 1.03), 3.4));
      fill(page, "sage", fore.band(0, wave(5, 0.012, 0.3)), 3.4);
      etch(page, range(72, (i, t) => [fore(t, lunule(9, 0.022, 0.92)(t)), fore(t, 0.862 - (i % 2) * 0.02)]));
      etch(page, range(52, (i, t) => [fore(t, wave(5, 0.012, 0.3)(t)), fore(t, 0.21 - (i % 2) * 0.05)]));
      etch(page, range(26, (i, t) => [fore(lerp(0.4, 0.6, t), 0.55 - 0.2 * (t - 0.5) ** 2), fore(lerp(0.4, 0.6, t), 0.48 - (i % 2) * 0.03)]));
    }, { width: 6, weight: 4 });
    // 앞 가장자리의 자줏빛 띠
    solid(page, "plum", outline(p, [[12, -26], [104, -132], [220, -218], [340, -262], [432, -262]], [[432, -262], [344, -246], [230, -199], [118, -112], [18, -4]]), { width: 5, weight: 2 });
    const [fx, fy] = fore(0.25, 0.6);
    eye(page, fx, fy, [[28, "plum"], [20, "yellow"], [11, "rose"], [5, null, 3]]);
    // 빗살 더듬이
    const spine = outline(p, [[10, -66], [36, -118], [78, -152], [124, -160]]);
    const rod = along(spine);
    const comb = (s) => curve(range(17, (_, t) => { const [a, b] = [rod(Math.max(0, t - 0.02)), rod(Math.min(1, t + 0.02))]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const w = 24 * Math.sin(Math.PI * (0.1 + t * 0.86)) ** 0.8 * s; const q = rod(t); return [q[0] - (b[1] - a[1]) / l * w, q[1] + (b[0] - a[0]) / l * w]; }));
    solid(page, "sun", [...comb(1), ...comb(-1).reverse()], { width: 3.6, weight: 1.4 });
    [along(comb(1)), along(comb(-1))].forEach((side) => etch(page, range(16, (_, t) => [rod(t * 0.88), mix(rod(0.05 + t * 0.9), side(0.08 + t * 0.9), 0.74)]), { from: 2.4, mid: 2, to: 1 }));
    stroke(page, spine, { from: 6, mid: 4.6, to: 3 });
  });
  // 배
  panel(page, ["cream", "paper"], outline(m, [[0, 262], [-22, 236], [-34, 170], [-36, 90], [-26, 20], [0, 6], [26, 20], [36, 90], [34, 170], [22, 236], [0, 262]]), () => range(6, (i) => {
    const y = 74 + i * 31;
    line(page, outline(m, [[-44, y - 10], [0, y + 8], [44, y - 10]]), 3.8);
    etch(page, range(11, (_, t) => { const u = lerp(-32, 32, t); const v = y + 7 - (u / 34) ** 2 * 15; return [m(u, v), m(u * 0.97, v + 13)]; }));
  }), { width: 5.4, weight: 4 });
  // 가슴의 털과 머리
  page.tint("paper");
  const fur = range(60, (i) => { const a = i / 60 * TAU; const q = i % 2 ? 1 : 0.93; return m(Math.cos(a) * 44 * q, -4 + Math.sin(a) * 62 * q); });
  body(page, fur, { width: 4.8, weight: 3.4 });
  etch(page, range(3, (row) => range(9, (i, t) => { const u = lerp(-28, 28, t) * (1 - row * 0.1); return [m(u, -34 + row * 26), m(u * 1.12, -12 + row * 27)]; })).flat(), { mid: 3 });
  solid(page, "plum", outline(m, [[-30, -44], [0, -30], [30, -44], [26, -62], [0, -68], [-26, -62], [-30, -44]]), { width: 4.4, weight: 2 });
  solid(page, "cream", circle(...m(0, -74), 17), { width: 4.4, weight: 2 });
  both(m, (p) => page.ink(toPath(circle(...p(13, -78), 7))));
}
