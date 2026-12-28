// 깃털
import { facing } from "../kit.mjs";
import { body, curve, lerp, line, mix, range } from "../ink.mjs";
import { solid, panel, outline, along, etch } from "./tools.mjs";

// 깃털 하나. at(s, v) 는 깃가지를 따라간 자리다: s 는 뿌리에서 끝, v 는 깃대(0)에서 가장자리(±1).
export function plume(page, points, { wide, lag = 0.09, from = 0.16, notches = [], tints, rib = "cream", fluff = 0, tail = 0.5, mark }) {
  const path = curve(points, false, 9);
  const spine = along(path);
  const long = path.length * 8 * (1 - from);
  const normal = (s) => { const [a, b] = [spine(Math.max(0, s - 0.012)), spine(Math.min(1, s + 0.012))]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const swell = (s) => { const k = Math.min(1, Math.max(0, (s - from) / (1 - from))); return Math.min(1, k * 7) ** 0.6 * (k > tail ? Math.sqrt(Math.max(0, 1 - ((k - tail) / (1 - tail)) ** 2.6)) : lerp(0.8, 1, k / tail)); };
  const edge = (s, v) => { const [x, y] = spine(s); const [nx, ny] = normal(s); const w = swell(s) * (v < 0 ? wide[0] : wide[1]) * v; return [x + nx * w, y + ny * w]; };
  const at = (s, v) => edge(Math.min(1, s + lag * Math.abs(v)), v);
  const rim = (side) => range(Math.round(long / (fluff ? 9 : 7)), (i, t) => { const s = lerp(from, 1, 1 - (1 - t) ** 1.35); const near = notches.find(([q, d]) => d === side && Math.abs(q - s) < 0.011); return near ? at(near[0] - lag, side * 0.42) : edge(s, side * (1 + fluff * (i % 2 ? 1 : -1))); });
  const walk = (p, q) => range(26, (_, t) => at(lerp(p[0], q[0], t), lerp(p[1], q[1], t)));
  at.band = (s0, s1, v0 = -1.1, v1 = 1.1) => [...walk([s0, v0], [s0, (v0 + v1) / 2]), ...walk([s0, (v0 + v1) / 2], [s0, v1]), ...walk([s0, v1], [s1, v1]), ...walk([s1, v1], [s1, (v0 + v1) / 2]), ...walk([s1, (v0 + v1) / 2], [s1, v0]), ...walk([s1, v0], [s0, v0])];
  at.barbs = (v0, v1, count = 60, s0 = from, s1 = 0.97) => etch(page, range(count, (i, t) => { const s = lerp(s0, s1, t) - lag * Math.abs(v0); return [at(s, v0), at(s, lerp(v0, v1, 0.6)), at(s, v1 + (i % 2) * (v0 - v1) * 0.3)]; }));
  panel(page, tints, [...rim(1), ...rim(-1).reverse()], () => {
    line(page, range(60, (_, t) => spine(lerp(from * 0.6, 1, t))), 3.6);
    mark?.(at, edge);
    [1, -1].forEach((side) => { at.barbs(side, side * 0.8, Math.round(long / 12)); at.barbs(side * 0.04, side * 0.19, Math.round(long / 17)); });
  }, { width: 5.2, weight: 3.4 });
  // 깃대
  const shaft = (k) => range(50, (_, t) => { const s = t * 0.97; const [x, y] = spine(s); const [nx, ny] = normal(s); const w = k * lerp(8.5, 1.6, t ** 0.8); return [x + nx * w, y + ny * w]; });
  solid(page, rib, [...shaft(1), ...shaft(-1).reverse()], { width: 3.4, weight: 1 });
}

// 공작 꽁지깃: 성긴 깃가지가 양쪽으로 휘고, 끝에 눈알 무늬가 있다.
export function peacock(page, points, size) {
  const spine = along(curve(points));
  const [ex, ey] = spine(1);
  range(17, (i) => {
    const s = 0.8 - i * 0.042;
    const [p, q] = [spine(s), spine(s + 0.02)];
    const m = facing(...p, Math.atan2(q[1] - p[1], q[0] - p[0]), size * (1.2 - i * 0.016));
    [1, -1].forEach((k) => {
      solid(page, ["leaf", "teal"][i % 2], outline(m, [[-6, 0], [16, 44 * k], [58, 84 * k], [118, 104 * k]], [[118, 104 * k], [70, 62 * k], [38, 24 * k], [22, 0]]), { width: 4, weight: 2.4 });
      etch(page, range(7, (_, t) => { const u = lerp(20, 84, t); const v = 45 + (u - 16) * 0.74; return [m(u, v * k), m(u + 9, (v - 11) * k)]; }), { from: 2.4, mid: 2 });
    });
  });
  page.tint("tan");
  const shaft = (k) => range(40, (_, t) => { const [x, y] = spine(t); return [x + k * lerp(9, 4, t), y]; });
  body(page, [...shaft(1), ...shaft(-1).reverse()], { width: 3.6, weight: 1 });
  const drop = (k, dy = 0) => curve([[0, -132], [66, -98], [92, -24], [66, 58], [0, 108], [-66, 58], [-92, -24], [-66, -98]].map(([u, v]) => [ex + u * k * size, ey + (dy + v * k) * size]), true, 6);
  page.tint("leaf");
  const [fringe, near] = [along([...drop(1.52), drop(1.52)[0]]), along([...drop(1.12), drop(1.12)[0]])];
  body(page, range(108, (i) => mix(near(i / 108), fringe(i / 108), i % 2 ? 1 : 0.72)), { width: 4, weight: 2.4 });
  etch(page, range(54, (i) => [fringe((i + 0.5) / 54), near((i + 0.5) / 54)].map((p, k) => mix(p, [ex, ey], k ? 0 : 0.04))), { from: 1, mid: 3, to: 1, peak: 0.6 });
  [[1.06, 0, "sun"], [0.86, 2, "teal"], [0.68, 5, "orange"], [0.5, 12, "blue"]].forEach(([k, dy, tint]) => { solid(page, tint, drop(k, dy), { width: 4, weight: 1.4 }); });
  solid(page, "navy", curve([[0, -30], [20, -46], [38, -24], [30, 20], [0, 46], [-30, 20], [-38, -24], [-20, -46]].map(([u, v]) => [ex + u * size, ey + (16 + v) * size]), true, 6), { width: 4, weight: 1.4 });
}
