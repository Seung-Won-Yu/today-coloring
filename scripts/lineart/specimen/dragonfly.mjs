// 잠자리
import { facing } from "../kit.mjs";
import { TAU, body, curve, lerp, line, range, stroke, toPath, within } from "../ink.mjs";
import { fill, solid, panel, outline, patch, etch } from "./tools.mjs";

// 날개 한 장. 굵은 세로맥 사이를 엇갈린 가로맥이 막아 육각에 가까운 칸이 된다.
function gauze(page, p, { front, back, edge, tint }) {
  const at = patch(outline(p, front), outline(p, back), outline(p, edge));
  const zones = [
    { from: -0.02, to: 0.24, rows: [0, 0.26, 0.58, 1], counts: [3, 3, 3] },
    { from: 0.24, to: 1, rows: [0, 0.13, 0.29, 0.5, 0.74, 1], counts: [12, 10, 10, 10, 10] }
  ];
  panel(page, tint, at.outline, () => {
    zones.forEach(({ from, to, rows, counts }) => {
      const cuts = counts.map((n, row) => range(n - 1, (i) => lerp(from, to, (i + (row % 2 ? 1.2 : 0.7)) / n)));
      // 가로맥이 닿는 자리마다 세로맥이 수직으로 살짝 꺾여 육각이 된다.
      const push = [0, 1.4, 4, 5.4, 6];
      const knot = (k, q, way) => { const [p0, p1, o] = [at(rows[k], q - 0.01), at(rows[k], q + 0.01), at(rows[k], q)]; const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; const [nx, ny] = [-(p1[1] - p0[1]) / l, (p1[0] - p0[0]) / l]; const down = at(1, q); const side = Math.sign((down[0] - o[0]) * nx + (down[1] - o[1]) * ny) || 1; const d = k === 0 || k === rows.length - 1 ? 0 : push[k] * way * side; return [o[0] + nx * d, o[1] + ny * d]; };
      rows.slice(1, -1).forEach((_, i) => { const k = i + 1; line(page, [at(rows[k], from), ...[...cuts[k - 1].map((q) => [q, -1]), ...cuts[k].map((q) => [q, 1])].sort((a, b) => a[0] - b[0]).map(([q, way]) => knot(k, q, way)), at(rows[k], to)], k < 3 ? 4 : 3); });
      cuts.forEach((list, row) => list.forEach((q) => line(page, [knot(row, q, 1), knot(row + 1, q, -1)], 2.8)));
      if (from > 0) line(page, at.arc(from, 0, 1, 12), 3.6);
    });
    fill(page, "coral", at.band(0.835, 0.905, -0.05, 0.13, 8), 3.4);
  }, { width: 5, weight: 3 });
  // 앞 가장자리의 굵은 맥과 마디
  stroke(page, outline(p, front), { from: 8, mid: 6, to: 3 });
  stroke(page, [at(0, 0.5377), at(0.13, 0.5377)], { from: 9, mid: 7, to: 3 });
}

export function dragonfly(page, x, y, angle, S = 1) {
  const m = facing(x, y, angle, S);
  const wing = (root, sweep, s) => (a, c) => m(root + a * Math.sin(sweep) + c * Math.cos(sweep), s * (18 + a * Math.cos(sweep) - c * Math.sin(sweep)));
  const glow = ([ox, oy]) => { const pale = (px, py) => { const far = Math.hypot(px - ox, py - oy) / S; return far < 105 ? "sun" : far < 190 ? "yellow" : far > 430 ? "waterDeep" : (Math.floor(px / 31) + Math.floor(py / 37)) % 3 ? "foam" : "sky"; }; return pale; };
  [1, -1].forEach((s) => {
    const hind = wing(34, 0.2, s);
    gauze(page, hind, { tint: glow(hind(0, 0)), front: [[0, -14], [130, -30], [250, -30], [400, -20], [488, 4]], edge: [[488, 4], [506, 26], [496, 56], [462, 84]], back: [[0, 58], [40, 100], [130, 134], [270, 136], [390, 116], [462, 84]] });
    const fore = wing(-22, -0.15, s);
    gauze(page, fore, { tint: glow(fore(0, 0)), front: [[0, -14], [140, -34], [270, -34], [420, -22], [520, 4]], edge: [[520, 4], [538, 26], [526, 52], [490, 76]], back: [[0, 30], [70, 66], [180, 96], [320, 106], [430, 96], [490, 76]] });
  });
  // 배: 열 마디
  const half = (u) => 15 + 5 * Math.cos(u / 60) * Math.exp(-u / 120) - 5.4 * Math.sin(Math.min(1, u / 260) * Math.PI) + (u > 400 ? 3.4 * Math.sin((u - 400) / 110 * Math.PI) : 0);
  const spine = (u, v) => m(u + 52, v * 1.34 * half(u) + 26 * Math.sin(u / 510 * 1.9) * (u / 510));
  page.tint("navy");
  [1, -1].forEach((s) => body(page, [spine(500, 0.2 * s), spine(516, 1.1 * s), spine(544, 0.9 * s), spine(546, 0.5 * s), spine(520, 0)], { width: 3.8, weight: 1.4 }));
  const cuts = [0, 34, 88, 148, 208, 268, 328, 384, 432, 472, 506];
  range(10, (i) => {
    const [a, b] = [cuts[i], cuts[i + 1]];
    panel(page, "teal", [...range(8, (_, t) => spine(lerp(a, b, t), 1)), spine(b + 4, 0), ...range(8, (_, t) => spine(lerp(b, a, t), -1)), spine(a + 4, 0)], () => {
      fill(page, i % 2 ? "sun" : "navy", curve([[a - 6, 0], [lerp(a, b, 0.3), 0.62], [b - 5, 0], [lerp(a, b, 0.3), -0.62]].map(([u, v]) => spine(u, v)), true, 6), 3.4);
      etch(page, [1, -1].flatMap((s) => range(Math.round((b - a) / 7), (_, t) => [spine(lerp(a, b, t), s * 1.05), spine(lerp(a, b, t) + 2, s * 0.7)])));
    }, { width: 4.4, weight: 2.4 });
  });
  // 가슴
  panel(page, "teal", outline(m, [[-62, 0], [-56, 22], [-24, 36], [26, 34], [58, 20], [64, 0]], [[64, 0], [58, -20], [26, -34], [-24, -36], [-56, -22], [-62, 0]]), () => {
    page.tint("sun");
    [1, -1].forEach((s) => [[-46, -10], [4, 38]].forEach(([a, b]) => page.shape(toPath(outline(m, [[a, 0], [b, 44 * s]], [[b, 44 * s], [b + 16, 44 * s]], [[b + 16, 44 * s], [a + 20, 0], [a, 0]])), 3.4)));
    fill(page, "navy", outline(m, [[-70, 0], [-30, 9], [30, 9], [70, 0]], [[70, 0], [30, -9], [-30, -9], [-70, 0]]), 3.4);
  }, { width: 5, weight: 3.4 });
  // 겹눈이 맞닿은 머리
  const h = (u, v) => m(-56 + (u + 60) * 1.36, v * 1.36);
  [1, -1].forEach((s) => stroke(page, curve([h(-108, 6 * s), h(-124, 9 * s), h(-138, 20 * s)], false, 5), { from: 5, mid: 4, to: 1 }));
  solid(page, "yellow", outline(h, [[-66, 20], [-92, 26], [-110, 14], [-115, 0], [-110, -14], [-92, -26], [-66, -20], [-66, 20]]), { width: 4.6, weight: 2 });
  line(page, outline(h, [[-100, 22], [-105, 0], [-100, -22]]), 3.4);
  [1, -1].forEach((s) => {
    page.tint("coral");
    const lens = curve([[-60, 4], [-55, 22], [-65, 41], [-86, 40], [-99, 23], [-97, 6], [-78, 0.6]].map(([u, v]) => h(u, v * s)), true, 6);
    within(page, lens, () => etch(page, range(19, (i) => { const a = 0.3 + i * 0.13; return [h(-76 + 36 * Math.cos(a), (20 + 32 * Math.sin(a)) * s), h(-77 + 19 * Math.cos(a), (19 + 15 * Math.sin(a)) * s)]; }), { from: 3 }), { width: 4.8, weight: 3 });
  });
}

// 물에 뜬 수련 잎과 꽃
export function lilyPad(page, x, y, R, notch, tint = ["leafDark", "leaf"]) {
  const at = (q, a) => [x + Math.cos(a) * q * R, y + Math.sin(a) * q * R * 0.42];
  panel(page, tint, [at(0.08, notch), ...range(70, (_, t) => { const a = notch + 0.2 + t * (TAU - 0.4); return at(1 + 0.015 * Math.sin(a * 9), a); })], () => {
    range(9, (i) => { const a = notch + 0.2 + (i + 1) / 10 * (TAU - 0.4); line(page, [at(0.08, notch), at(1.05, a)], 3.4); });
    etch(page, range(50, (i, t) => { const a = notch + 0.24 + t * (TAU - 0.48); return [at(1, a), at(0.88 - (i % 2) * 0.05, a)]; }));
  }, { width: 4.8, weight: 3.4 });
}
export function waterLily(page, x, y, R, tints = ["blush", "rose"]) {
  [[7, 1, 0.42, 0], [6, 0.86, 0.68, 0.5], [3, 0.72, 0.96, 0]].forEach(([n, q, lift, shift], row) => range(n, (i) => (i % 2 ? n - 1 - (i >> 1) : i >> 1)).forEach((i) => {
    const a = Math.PI + (i + 0.5 + shift * 0.2) / n * Math.PI;
    const tip = [x + Math.cos(a) * R * q, y + Math.sin(a) * R * q * lift - R * 0.1 * row];
    const m = facing(x, y, Math.atan2(tip[1] - y, tip[0] - x), Math.hypot(tip[0] - x, tip[1] - y) / 100);
    const wide = 21 + row * 4;
    panel(page, tints[row % 2], outline(m, [[0, 0], [40, -wide], [78, -wide * 0.8], [100, 0]], [[100, 0], [78, wide * 0.8], [40, wide], [0, 0]]), () => etch(page, range(5, (_, t) => [m(100, lerp(-6, 6, t)), m(66, lerp(-11, 11, t))])), { width: 4.4, weight: 2.4 });
  }));
  solid(page, "sun", outline((u, v) => [x + u * R, y + v * R], [[-0.2, -0.08], [-0.16, -0.3], [0, -0.36], [0.16, -0.3], [0.2, -0.08], [0, 0], [-0.2, -0.08]]), { width: 4, weight: 2 });
}

// 부들: 줄기 끝의 갈색 이삭
export function cattail(page, x, base, top, w, lean = 0) {
  const at = (v, u = 0) => [x + lean * ((base - v) / (base - top)) ** 1.6 + u, v];
  page.tint("leaf");
  page.tube(toPath(range(20, (_, t) => at(lerp(base, top - 40, t))), false), w * 0.16, 3.6);
  solid(page, "peach", outline((u, v) => at(top + v, u), [[-w * 0.1, 4], [-w * 0.13, -40], [0, -88]], [[0, -88], [w * 0.13, -40], [w * 0.1, 4]]), { width: 3.8, weight: 1.6 });
  const cob = outline((u, v) => at(top + v, u), [[-w * 0.46, 20], [-w * 0.36, 3], [0, -4], [w * 0.36, 3], [w * 0.46, 20]], [[w * 0.46, 20], [w * 0.5, 120], [w * 0.46, 214]], [[w * 0.46, 214], [w * 0.34, 231], [0, 238], [-w * 0.34, 231], [-w * 0.46, 214]], [[-w * 0.46, 214], [-w * 0.5, 120], [-w * 0.46, 20]]);
  panel(page, "cocoa", cob, () => {
    etch(page, range(26, (i) => [at(top + 4 + i * 9, w * 0.52), at(top + 7 + i * 9, w * (0.16 - (i % 3) * 0.07))]), { from: 3 });
    etch(page, range(26, (i) => [at(top + 8 + i * 9, -w * 0.52), at(top + 10 + i * 9, -w * (0.34 - (i % 2) * 0.06))]));
  }, { width: 5, weight: 3 });
}

// 길고 좁은 잎. 가운데 접힌 줄이 두 칸으로 나눈다.
export function blade(page, points, w, tint = ["leafDark", "leaf"]) {
  const path = curve(points, false, 14);
  const side = (k) => path.map(([x, y], i) => { const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const q = k * w * (1 - (i / (path.length - 1)) ** 2.2); return [x - (b[1] - a[1]) / l * q, y + (b[0] - a[0]) / l * q]; });
  panel(page, tint, [...side(0.5), ...side(-0.5).reverse()], () => line(page, side(-0.08), 3.4), { width: 4.4, weight: 2.4 });
}
