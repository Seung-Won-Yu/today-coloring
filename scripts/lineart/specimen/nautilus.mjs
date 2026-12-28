// 앵무조개
import { facing, polar } from "../kit.mjs";
import { TAU, accent, body, circle, curve, lerp, line, mix, range, toPath, within } from "../ink.mjs";
import { fill, solid, panel, outline, along, patch, etch } from "./tools.mjs";

// 로그 나선 위의 자리. a 는 나선을 따라간 각, u 는 바깥벽(0)에서 안쪽 벽(1).
const whorl = (x, y, R, end, grow) => (a, u = 0) => polar(x, y, R * grow ** ((a - end) / TAU - u), a);

export function nautilus(page, x, y, R, end) {
  const at = whorl(x, y, R, end, 3);
  const size = (a) => 3 ** ((a - end) / TAU);
  const septum = (a, u) => at(a - 0.2 * Math.sin(Math.PI * u) ** 0.8 + 0.1 * u, u);
  const wall = (a0, a1, u = 0, count = 40) => range(count, (_, t) => at(lerp(a0, a1, t), u));
  const first = end - 1.75;
  // 몸이 살던 가장 큰 방
  const lip = curve([at(end, 0), at(end + 0.03, 0.3), at(end - 0.05, 0.62), at(end + 0.02, 1)], false, 8);
  panel(page, "blush", [...wall(first - 0.2, end), ...lip, ...wall(first - 0.2, end, 1).reverse()], () => {
    const flow = (u) => range(50, (_, t) => at(lerp(first - 0.4, end + 0.1, t), u + 0.05 * Math.sin(t * 5 + u * 6) * Math.min(1, u * 6)));
    [["peach", 0.2], ["cream", 0.42], ["paper", 0.62], ["cream", 0.82]].forEach(([tint, u]) => { fill(page, tint, [...flow(u), ...wall(first - 0.4, end + 0.1, 1.05).reverse()], 3.4); });
    etch(page, range(90, (i, t) => { const a = lerp(first - 0.1, end, t); return [at(a, 1), at(a + 0.02, 0.91 - (i % 3) * 0.02)]; }));
    etch(page, range(110, (i, t) => { const a = lerp(first - 0.1, end, t); return [at(a, 0), at(a - 0.012, 0.045 + (i % 3) * 0.012)]; }));
  }, { width: 6, weight: 3 });
  // 안으로 갈수록 붉어지는 방
  const shades = ["cream", "peach", "dusk", "coral", "brick", "plum"];
  const doors = [first];
  while (size(doors[doors.length - 1]) > 0.036) { const a = doors[doors.length - 1]; doors.push(a - Math.max(TAU / 17, 1700 / (R * size(a)) ** 2)); }
  doors.slice(0, -1).forEach((a, i) => {
    const step = a - doors[i + 1];
    const s = size(a);
    const shade = Math.min(4, i / (doors.length - 1) * 5);
    page.tint(shades[Math.floor(shade)]);
    const chamber = [...range(24, (_, u) => septum(a, u)), ...wall(a + 0.1, a - step + 0.1, 1, 8), ...range(24, (_, u) => septum(a - step, 1 - u)), ...wall(a - step, a, 0, 8)];
    within(page, chamber, () => {
      if (s > 0.14) { fill(page, shades[Math.floor(shade) + 1], [...range(24, (_, u) => septum(a, u)), ...range(24, (_, u) => septum(a - step * 0.4, 1 - u))], 3.4); }
      if (s > 0.08) etch(page, range(Math.round(12 + 34 * s), (k, t) => { const u = lerp(0.04, 0.96, t); return [septum(a - step, u), septum(a - step * (0.8 - (k % 2) * 0.07), u)]; }));
    }, { width: Math.max(3, 5 * s ** 0.3), weight: 0 });
  });
  page.ink(toPath(circle(x, y, R * size(doors[doors.length - 1]) * 0.98)));
  // 방을 꿰는 금빛 관
  const thread = range(260, (_, t) => { const a = lerp(first, first - TAU * 0.86, t); return [septum(a, 0.5), 9.5 * size(a) ** 0.36 * (1 - 0.32 * Math.cos((first - a) * 17) ** 6)]; });
  const side = (s) => thread.map(([[px, py], w], i) => { const [q] = thread[Math.min(i + 1, 259)]; const [o] = thread[Math.max(i - 1, 0)]; const l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [px - (q[1] - o[1]) / l * w * s, py + (q[0] - o[0]) / l * w * s]; });
  solid(page, "sun", [...side(1), ...side(-1).reverse()], { width: 3.6, weight: 1 });
  // 바깥 껍데기의 불꽃 줄무늬
  const rim = (a) => 0.058 * (1 - 0.42 * (end - a) / TAU);
  range(29, (i) => {
    const [a0, a1] = [i + 1, i].map((k) => end - TAU * (k / 35) ** 1.18 * 1.01);
    fill(page, i % 2 ? "paper" : "brick", [...wall(a0, a1, 0, 8), ...range(8, (_, t) => at(lerp(a1, a0, t), -rim(a1)))], 3.6);
  });
  accent(page, range(120, (_, t) => at(end - TAU * 0.78 * t, -rim(end - TAU * 0.78 * t))), 5, false);
}

export function ammonite(page, x, y, R, turn, tints = ["sand", "tan"]) {
  const at = whorl(x, y, R, turn, 2.25);
  page.tint(tints[0]);
  for (let a = turn, i = 0; 2.25 ** ((a - turn) / TAU) > 0.1; i++) {
    const size = 2.25 ** ((a - turn) / TAU);
    const b = a - Math.max(TAU / 27, 1300 / (R * size) ** 2);
    page.tint(tints[i % 2]);
    const rib = (q, u) => at(q + 0.16 * Math.sin(u * Math.PI * 0.9) - 0.12 * u, u);
    body(page, [...range(12, (_, u) => rib(a, u)), ...range(12, (_, u) => rib(b, 1 - u))], { width: Math.max(3, 4.6 * size ** 0.4), weight: 0 });
    if (size > 0.25) etch(page, range(Math.round(11 * size ** 0.4), (_, t) => { const u = lerp(0.5, 0.96, t); return [rib(b, u), rib(b + 0.12, u)]; }));
    a = b;
  }
  page.ink(toPath(circle(x, y, R * 0.085)));
  accent(page, range(90, (_, t) => at(turn - TAU * t)), 5, false);
}

export function scallop(page, x, y, R, angle, tints = ["blush", "pink", "rose"]) {
  const m = facing(x, y, angle, R / 100);
  solid(page, tints[2], outline(m, [[-20, -30], [-6, -27], [10, -10], [10, 10], [-6, 27], [-20, 30], [-20, -30]]), { width: 4.6, weight: 2 });
  etch(page, range(9, (_, t) => [m(-19, lerp(-26, 26, t)), m(-8, lerp(-20, 20, t))]));
  const ribs = 13;
  const spread = 1.16;
  const fan = patch(outline(m, [[-14, 0], [2, -36], [23.5, -73.3]]), outline(m, [[-14, 0], [2, 36], [23.5, 73.3]]), range(130, (_, t) => { const a = lerp(-spread, spread, t); const q = 100 - 13 * Math.abs(a / spread) ** 3 + 2.6 * Math.abs(Math.sin(t * ribs * Math.PI)); return m(-14 + q * Math.cos(a) * 1.08, q * Math.sin(a) * 0.92); }));
  within(page, fan.outline, () => {
    [[0.86, 1.02, 0], [0.68, 0.86, 1], [0.5, 0.68, 0], [0, 0.5, 1]].forEach(([r0, r1, i]) => { fill(page, tints[i], fan.band((t) => r0 + 0.012 * Math.abs(Math.sin(t * ribs * Math.PI)), r1, 0, 1, 100), 3.4); });
    range(ribs - 1, (i) => line(page, fan.vein((i + 1) / ribs, 0.24, 1.03), 3.4));
    etch(page, range(ribs * 3, (i) => { const t = (i + 0.5) / ribs / 3; return [fan(t, 1.01), fan(t, 0.93)]; }));
    etch(page, range(ribs * 3, (i) => { const t = (i + 0.5) / ribs / 3; return [fan(t, 0.68), fan(t, 0.61)]; }));
  }, { width: 5.4, weight: 4 });
}

export function starfish(page, x, y, R, turn, tints = ["sun", "orange"]) {
  const at = (q, a) => polar(x, y, q * R, a + turn);
  const arm = TAU / 5;
  page.tint(tints[0]);
  const rim = curve(range(5, (i) => [at(0.31, (i - 0.5) * arm), at(0.62, i * arm - 0.2), at(0.97, i * arm - 0.075), at(1, i * arm + 0.05), at(0.62, i * arm + 0.2)]).flat(), true, 7);
  within(page, rim, () => {
    fill(page, tints[1], curve(range(5, (i) => [at(0.18, (i - 0.5) * arm), at(0.5, i * arm - 0.15), at(0.86, i * arm), at(0.5, i * arm + 0.15)]).flat(), true, 7), 3.6);
    range(5, (i) => {
      range(7, (k) => page.ink(toPath(circle(...at(0.08 + k * 0.11, i * arm), R * (0.028 - k * 0.002), 12))));
      etch(page, [-1, 1].flatMap((s) => range(13, (_, t) => [at(lerp(0.3, 0.92, t), i * arm + s * lerp(0.7, 0.09, t ** 0.42)), at(lerp(0.29, 0.9, t), i * arm + s * lerp(0.46, 0.05, t ** 0.42))])));
    });
  }, { width: 5.4, weight: 4 });
}

// 성게 껍데기: 다섯 갈래로 나뉜 돌기 줄
export function urchin(page, x, y, R, turn = 0, tints = ["lilac", "purple"]) {
  panel(page, tints[0], circle(x, y, R), () => {
    range(10, (i) => {
      const a = turn + i * TAU / 10;
      fill(page, tints[i % 2], [polar(x, y, R * 0.17, a), ...curve([polar(x, y, R * 0.17, a - 0.3), polar(x, y, R * 0.6, a - 0.33), polar(x, y, R * 1.02, a - 0.31)], false, 8), ...curve([polar(x, y, R * 1.02, a + 0.31), polar(x, y, R * 0.6, a + 0.33), polar(x, y, R * 0.17, a + 0.3)], false, 8)], 3.6);
      [-1, 1].forEach((s) => range(6, (k) => page.ink(toPath(circle(...polar(x, y, R * (0.34 + k * 0.115), a + s * 0.15), R * (0.022 + 0.034 * Math.sin((k + 1) / 7 * Math.PI)), 12)))));
    });
  }, { width: 5.4, weight: 4 });
  solid(page, "sun", circle(x, y, R * 0.17), { width: 4, weight: 1.4 });
}

// 가지를 치며 자라는 산호. 모든 가지를 한 길로 묶어 안쪽이 한 칸이 된다.
export function coral(page, random, x, y, angle, length, thick, tint, depth = 4) {
  const paths = [];
  const dots = [];
  const grow = (px, py, a, l, level) => {
    const end = polar(px, py, l, a);
    const bow = polar(...mix([px, py], end, 0.5), l * random.between(-0.16, 0.16), a + TAU / 4);
    const path = curve([[px, py], bow, end], false, 8);
    paths.push(toPath(path, false));
    range(Math.floor(l / 15), (i) => dots.push(polar(...along(path)((i + 0.6) * 15 / l), thick * 0.16 * (i % 2 ? 1 : -1), a + TAU / 4)));
    if (level > 0) [-1, 1].forEach((s) => grow(...end, a + s * random.between(0.32, 0.6), l * random.between(0.68, 0.86), level - 1));
  };
  grow(x, y, angle, length, depth);
  page.tint(tint);
  page.tube(paths.join(""), thick, 4.4);
  page.ink(dots.map(([a, b]) => toPath(circle(a, b, 2.2, 7))).join(""));
}
