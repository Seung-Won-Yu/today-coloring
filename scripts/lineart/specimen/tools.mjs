// 표본 도안이 함께 쓰는 것: 면 채우기, 곡선 위의 자리, 날개의 그물 좌표, 동판화의 빗금
import { W, H, rect } from "../kit.mjs";
import { body, circle, curve, lerp, mix, range, stroke, toPath, within } from "../ink.mjs";

export const UP = -Math.PI / 2;
export const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };
// 색을 정하고 그린다: 선만 두른 면, 그늘선이 있는 면, 안에 무늬가 있는 면
export const fill = (page, tint, points, width) => { page.tint(tint); page.shape(toPath(points), width); };
export const solid = (page, tint, points, style) => { page.tint(tint); body(page, points, style); };
export const panel = (page, tint, points, draw, style) => { page.tint(tint); within(page, points, draw, style); };
export const pickFrom = (list, i) => list[i % list.length];
// 여러 곡선을 이어 모서리가 살아 있는 윤곽을 만든다. 이름난 점을 m 으로 옮긴다.
export const outline = (m, ...runs) => runs.flatMap((run) => curve(run.map(([u, v]) => m(u, v)), false, 8));
// 좌우로 한 번씩
export const both = (m, draw) => [1, -1].forEach((s) => draw((u, v) => m(u * s, v), s));

// 곡선 위에서 길이로 고르게 나눈 자리 (t 0 ~ 1)
export function along(points) {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return (t) => {
    const goal = Math.min(1, Math.max(0, t)) * far[far.length - 1];
    let i = 1;
    while (i < far.length - 1 && far[i] < goal) i++;
    return mix(points[i - 1], points[i], (goal - far[i - 1]) / (far[i] - far[i - 1] || 1));
  };
}

// 날개의 그물 좌표. 앞 가장자리(front)·뒤 가장자리(back)는 뿌리에서 나가고, 바깥 가장자리(edge)가 둘을 잇는다.
// t 는 앞(0)에서 뒤(1), r 은 뿌리(0)에서 끝(1).
export function patch(front, back, edge) {
  const [f, b, e] = [front, back, edge].map(along);
  const [e0, e1] = [e(0), e(1)];
  const at = (t, r) => {
    const [p, q, o] = [f(r), b(r), e(t)];
    return [0, 1].map((k) => lerp(p[k], q[k], t) + r * (o[k] - lerp(e0[k], e1[k], t)));
  };
  at.outline = [...front, ...edge.slice(1), ...[...back].reverse().slice(1)];
  at.vein = (t, r0, r1, bend = 0) => range(14, (_, k) => at(t + bend * Math.sin(k * Math.PI), lerp(r0, r1, k)));
  at.arc = (r, t0 = 0, t1 = 1, count = 60) => range(count, (_, k) => { const t = lerp(t0, t1, k); return at(t, typeof r === "function" ? r(t) : r); });
  at.band = (r0, r1, t0 = 0, t1 = 1, count = 60) => [...at.arc(r0, t0, t1, count), ...at.arc(r1, t0, t1, count).reverse()];
  return at;
}

// 동판화의 빗금 여러 줄을 한 길로 묶는다.
export function etch(page, strokes, { from = 2.6, mid = 2.2, to = 0.5, peak = 0.12 } = {}) {
  const bag = [];
  strokes.forEach((points) => stroke({ ink: (d) => bag.push(d) }, points, { from, mid, to, peak }));
  if (bag.length) page.ink(bag.join(""));
}
export const eye = (page, x, y, rings, squash = 1) => rings.forEach(([r, tint, dx = 0]) => {
  if (!tint) return page.ink(toPath(circle(x + dx, y, r)));
  solid(page, tint, circle(x + dx, y, r).map(([a, b]) => [a, y + (b - y) * squash]), { width: 3.8, weight: 1.6 });
});
