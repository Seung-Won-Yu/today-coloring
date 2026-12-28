// 벌새
import { facing, polar } from "../kit.mjs";
import { TAU, body, circle, curve, lerp, mix, range, stroke, toPath } from "../ink.mjs";
import { solid, panel, outline, along, patch, etch } from "./tools.mjs";

// 깃 한 장. 깃대는 끝에 닿지 않아 한 칸으로 남고, 한쪽 가장자리에 깃가지 결이 있다.
function quill(page, base, tip, w, { bend = 0, blunt = 0.86, root = 0.3, barbs = 16, width = 4.4, shaft = 5 } = {}) {
  const angle = Math.atan2(tip[1] - base[1], tip[0] - base[0]);
  const l = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
  const f = facing(...base, angle);
  const m = (u, v) => f(u * l, v * w / 2 + bend * l * Math.sin(u * Math.PI));
  const rim = (s) => [[0, root * s], [0.25, lerp(root, 1, 0.6) * s], [0.6, s], [blunt, 0.84 * s], [lerp(blunt, 1, 0.8), 0.42 * s], [1, 0]];
  body(page, outline(m, rim(1), rim(-1).reverse()), { width, weight: 2.6 });
  if (shaft) stroke(page, range(16, (_, t) => m(t * 0.93, 0)), { from: shaft, mid: shaft * 0.7, to: 0.8 });
  etch(page, range(barbs, (i, t) => { const u = lerp(0.36, 0.95, t); const e = u < 0.6 ? 0.96 : 0.96 - 0.5 * ((u - 0.6) / 0.38) ** 2; return [m(u, e), m(u - 0.07, e * (0.5 + (i % 2) * 0.16))]; }));
}

// 날개: 팔(arm)에서 깃끝(tips)으로 뻗은 날개깃 위에 덮깃을 겹겹이 얹는다.
export function spreadWing(page, arm, tips, n, tints, bend) {
  const [a, b] = [along(curve(arm)), along(curve(tips))];
  const at = (t, q) => mix(a(t), b(t), q);
  [[1, n, 1.36, 24, tints[0]], [0.52, n - 3, 1.3, 9, tints[1]], [0.33, n - 3, 1.3, 7, tints[2]]].forEach(([reach, count, plump, barbs, tint], row) => range(count, (i) => {
    const t = lerp(1, 0.02, (i + (row === 2 ? 0.5 : 0)) / (count - (row === 2 ? 0.5 : 1)));
    const d = 0.5 / count;
    const [near, far] = [at(Math.max(0, t - d), reach), at(Math.min(1, t + d), reach)];
    const w = Math.hypot(near[0] - far[0], near[1] - far[1]) / (Math.min(1, t + d) - Math.max(0, t - d)) * 2 * d * plump;
    page.tint(tint);
    quill(page, a(t), at(t, reach), w, { bend: row ? 0 : bend, blunt: row ? 0.78 : 0.9, root: row ? 0.42 : 0.3, barbs, width: row ? 4 : 4.6, shaft: row ? 0 : 5 });
  }));
  // 앞 가장자리를 덮는 잔깃
  const path = range(60, (_, t) => a(t));
  const side = Math.sign((path[59][0] - path[0][0]) * (b(0.5)[1] - path[0][1]) - (path[59][1] - path[0][1]) * (b(0.5)[0] - path[0][0]));
  const off = (i, d) => { const [p, q] = [path[Math.max(0, i - 1)], path[Math.min(59, i + 1)]]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [path[i][0] - (q[1] - p[1]) / l * d * side, path[i][1] + (q[0] - p[0]) / l * d * side]; };
  const hem = (i, k = 1) => off(i, k * (38 - i * 0.24 + 7 * Math.abs(Math.sin(i / 59 * n * 0.8 * Math.PI))));
  const [end, prev] = [path[59], path[56]];
  const cap = [end[0] + (end[0] - prev[0]) * 1.5, end[1] + (end[1] - prev[1]) * 1.5];
  const foot = [path[0][0] * 2 - path[4][0], path[0][1] * 2 - path[4][1]];
  panel(page, tints[3], [...range(60, (i) => off(i, -14)), ...curve([off(59, -14), cap, hem(59)], false, 5), ...range(60, (i) => hem(59 - i)), ...curve([hem(0), foot, off(0, -14)], false, 5)], () => etch(page, range(58, (i) => [hem(i), hem(i, 0.62 - (i % 2) * 0.12)])), { width: 4.8, weight: 2.4 });
}

export function passionflower(page, x, y, R, turn, squash = 1) {
  const at = (q, a) => [x + Math.cos(a + turn) * q * R * squash, y + Math.sin(a + turn) * q * R];
  const ring = (q, tint, width = 4) => { solid(page, tint, range(80, (i) => at(q, i / 80 * TAU)), { width, weight: 0 }); };
  [[0.31, "sage"], [0, "blush"]].forEach(([shift, tint]) => range(5, (i) => {
    const a = (i + (shift ? 0.5 : 0)) / 5 * TAU;
    const rim = (s) => [at(0.2, a + 0.3 * s), at(0.5, a + 0.31 * s), at(0.8, a + 0.2 * s), at(0.95, a + 0.09 * s), at(1, a)];
    panel(page, tint, [...curve(rim(1)), ...curve(rim(-1)).reverse()], () => {
      etch(page, range(11, (k, t) => { const v = lerp(-0.2, 0.2, t); return [at(0.99 - Math.abs(v), a + v), at(0.84 - (k % 2) * 0.05, a + v * 1.1)]; }));
      stroke(page, [at(0.5, a), at(0.8, a)], { from: 4.4, mid: 3, to: 0.6 });
    }, { width: 4.8, weight: 3 });
  }));
  // 실처럼 갈라진 덧꽃부리
  solid(page, "purple", range(88, (i) => at(i % 2 ? 0.7 : 0.62 + 0.015 * Math.sin(i), i / 88 * TAU)), { width: 3.4, weight: 0 });
  etch(page, range(44, (i) => { const a = i / 44 * TAU; return [at(0.63, a), at(0.575, a)]; }), { from: 3.4, mid: 2.6 });
  ring(0.53, "paper", 3.6);
  etch(page, range(44, (i) => { const a = (i + 0.5) / 44 * TAU; return [at(0.53, a), at(0.455, a)]; }), { from: 3, mid: 2.6 });
  ring(0.43, "lilac", 3.6);
  ring(0.275, "rose");
  range(5, (i) => {
    const a = (i + 0.25) / 5 * TAU;
    stroke(page, [at(0.225, a), at(0.36, a)], { from: 5, mid: 6, to: 6 });
    page.tint("sun");
    const m = facing(...at(0.352, a), Math.atan2(at(0.4, a)[1] - at(0.3, a)[1], at(0.4, a)[0] - at(0.3, a)[0]) + 0.3, R / 100);
    body(page, circle(0, 0, 1, 26).map(([u, v]) => m(u * 5.6, v * 11)), { width: 3.8, weight: 2 });
  });
  ring(0.19, "leaf");
  range(3, (i) => { const a = i / 3 * TAU + 0.5; stroke(page, curve([at(0, a), at(0.08, a + 0.3), at(0.14, a)]), { from: 5, mid: 5, to: 5 }); page.ink(toPath(circle(...at(0.14, a), R * 0.03))); });
}

// 뒤를 채우는 넓은 잎. 잎맥은 잦아드는 먹선이라 잎 하나가 한 칸이다.
export function broadLeaf(page, base, tip, w, bend, tint) {
  const l = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
  const f = facing(...base, Math.atan2(tip[1] - base[1], tip[0] - base[0]));
  const m = (u, v) => f(u * l, v * w / 2 + bend * l * Math.sin(u * Math.PI));
  const half = [[0, 0], [0.14, 0.7], [0.4, 1], [0.7, 0.74], [0.9, 0.26], [1, 0]];
  const rim = (s) => half.map(([u, v]) => [u, v * s]);
  const full = (u) => { const i = half.findIndex(([q]) => q > u); return i < 1 ? 0 : lerp(half[i - 1][1], half[i][1], (u - half[i - 1][0]) / (half[i][0] - half[i - 1][0])); };
  panel(page, tint, outline(m, rim(1), rim(-1).reverse()), () => {
    stroke(page, range(20, (_, t) => m(t * 0.92, 0)), { from: 8, mid: 5, to: 1 });
    etch(page, range(10, (i) => [1, -1].map((s) => curve([m(0.05 + i * 0.08, 0), m(0.1 + i * 0.08, 0.36 * s * full(0.1 + i * 0.08)), m(0.17 + i * 0.076, 0.7 * s * full(0.17 + i * 0.076))]))).flat(), { from: 3.4, mid: 2.6 });
  }, { width: 4.4, weight: 2.4 });
}
// 줄기에서 나와 말리는 덩굴손
export const curl = (page, from, dir, size, flip = 1, turns = 1.7) => { const [x, y] = polar(...from, size, dir); stroke(page, range(60, (_, t) => polar(x, y, size * (1 - t) ** 1.15 + 3, dir + Math.PI + flip * t * turns * TAU)), { from: 5, mid: 4.6, to: 3.4 }); };

// 세 갈래 잎
export function lobedLeaf(page, x, y, angle, size, tint = "leafDark") {
  const m = facing(x, y, angle, size / 100);
  const lobes = [[-0.95, 78], [0, 104], [0.95, 78]];
  const tipOf = ([a, l]) => [Math.cos(a) * l, Math.sin(a) * l];
  panel(page, tint, outline(m, [[0, 0], [-6, -26], [14, -52], tipOf(lobes[0])], [tipOf(lobes[0]), [50, -46], [42, -20]], [[42, -20], [70, -21], tipOf(lobes[1])], [tipOf(lobes[1]), [70, 21], [42, 20]], [[42, 20], [50, 46], tipOf(lobes[2])], [tipOf(lobes[2]), [14, 52], [-6, 26], [0, 0]]), () => {
    lobes.forEach((lobe) => { const [u, v] = tipOf(lobe); stroke(page, [m(0, 0), m(u * 0.9, v * 0.9)], { from: 6, mid: 4.6, to: 1 }); etch(page, range(5, (k) => [1, -1].map((s) => { const q = 0.36 + k * 0.12; const a = lobe[0] + s * 0.75; return [m(u * q, v * q), m(u * q + Math.cos(a) * 17, v * q + Math.sin(a) * 17)]; })).flat(), { from: 3, mid: 2.4 }); });
  }, { width: 4.8, weight: 3.4 });
}

export function hummingbird(page) {
  const m = (u, v) => [u, v];
  // 꼬리
  range(7, (i) => (i % 2 ? 6 - (i >> 1) : i >> 1)).forEach((i) => {
    page.tint(["teal", "pine"][i % 2]);
    const a = lerp(1.52, 2.56, i / 6);
    quill(page, polar(246, 880, 20, a), polar(246, 880, 268 - 9 * Math.abs(i - 3), a), 70, { bend: (i - 3) * 0.012, barbs: 18, blunt: 0.9 });
  });
  // 몸: 등과 배 사이의 비늘깃을 꼬리 쪽부터 얹는다.
  const back = [[470, 458], [412, 450], [362, 496], [328, 590], [280, 715], [226, 840], [204, 916]];
  const front = [[506, 520], [520, 560], [516, 630], [488, 712], [424, 800], [340, 872], [286, 924]];
  const at = patch(curve(back), curve(front), [[204, 916], [240, 936], [286, 924]]);
  panel(page, "leaf", outline(m, [[508, 508], [470, 458], [412, 450], [362, 496], [328, 590], [280, 715], [226, 840], [204, 916], [240, 940], [286, 924], [340, 872], [424, 800], [488, 712], [516, 630], [520, 560], [512, 524]], [[512, 524], [508, 508]]), () => {
    range(9, (row) => {
      const r = 0.93 - row * 0.086;
      const n = row < 3 ? 2 : 3;
      range(n + 1, (i) => {
        const t = (i + (row % 2 ? 0 : 0.5)) / n;
        if (t > 1.05) return;
        const [o, q] = [at(t, r - 0.1), at(t, r + 0.072)];
        const [l0, l1] = [at(t - 0.5 / n, r), at(t + 0.5 / n, r)];
        page.tint(t < 0.36 ? ["leaf", "teal"][row % 2] : r < 0.5 ? ["rose", "coral"][row % 2] : ["foam", "cream"][row % 2]);
        quill(page, o, q, Math.hypot(l1[0] - l0[0], l1[1] - l0[1]) * (t > 0.8 && t < 0.9 ? 1.6 : 1.1), { barbs: 8, shaft: 0, blunt: 0.8, width: 4.2 });
      });
    });
    // 머리
    solid(page, "leaf", outline(m, [[540, 548], [470, 556], [400, 548], [350, 520], [350, 430], [470, 430], [540, 480], [540, 548]]), { width: 4, weight: 0 });
    solid(page, "teal", outline(m, [[520, 506], [470, 492], [420, 506], [372, 522], [340, 480], [410, 420], [500, 440], [520, 506]]), { width: 4, weight: 0 });
    etch(page, range(16, (i, t) => [m(lerp(392, 500, t), 470 - 20 * Math.sin(t * 3)), m(lerp(380, 486, t), 486 - 14 * Math.sin(t * 3))]));
  }, { width: 5.6, weight: 4 });
  solid(page, "paper", circle(462, 516, 19), { width: 4, weight: 1.6 });
  page.ink(toPath(circle(463, 516, 13)));
  page.shape(toPath(circle(468, 511, 3.4)), 0);
  // 부리
  solid(page, "navy", outline(m, [[506, 511], [600, 518], [748, 552]], [[748, 552], [600, 539], [508, 533]], [[508, 532], [500, 522], [506, 512]]), { width: 4, weight: 2 });
}
