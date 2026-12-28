// 굵기가 변하는 펜 선. 빛이 왼쪽 위에서 온다고 보고, 그늘진 쪽의 외곽선을 도톰하게 눌러 긋는다.
import { W, H } from "./kit.mjs";

export const TAU = Math.PI * 2;
const LIGHT = [-0.55, -0.83];

export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = ([ax, ay], [bx, by], t) => [lerp(ax, bx, t), lerp(ay, by, t)];
export const range = (count, make = (i) => i) => Array.from({ length: count }, (_, i) => make(i, count > 1 ? i / (count - 1) : 0));

// 딱 나누어떨어지는 길이가 컴퓨터마다 다른 끝자리 때문에 한 칸 늘지 않게 올림한다.
const countUp = (value) => Math.ceil(value - 1e-7);

// 점을 잇는 매끈한 곡선을 촘촘한 점으로 바꾼다 (Catmull-Rom).
export function curve(points, closed = false, step = 9) {
  const n = points.length;
  const at = (i) => closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  const output = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const parts = Math.max(1, countUp(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      output.push([0, 1].map((axis) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3)));
    }
  }
  if (!closed) output.push(points[n - 1]);
  return output;
}

export function bezier(a, b, c, d, step = 9) {
  const parts = Math.max(4, countUp((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(d[0] - c[0], d[1] - c[1])) / step));
  return range(parts + 1, (_, t) => [0, 1].map((k) => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k]));
}

// 거의 곧은 곳의 점을 덜어 낸다 (Douglas-Peucker). 눈에 보이지 않을 만큼만 어긋난다.
function thin(points, slack = 0.22) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const spans = [[0, points.length - 1]];
  while (spans.length > 0) {
    const [from, to] = spans.pop();
    const [ax, ay] = points[from];
    const [dx, dy] = [points[to][0] - ax, points[to][1] - ay];
    const length = Math.hypot(dx, dy);
    let [far, worst] = [-1, slack];
    for (let i = from + 1; i < to; i++) {
      const [x, y] = [points[i][0] - ax, points[i][1] - ay];
      const gap = length > 0.01 ? Math.abs(x * dy - y * dx) / length : Math.hypot(x, y);
      if (gap > worst) [far, worst] = [i, gap];
    }
    if (far > 0) {
      keep[far] = 1;
      spans.push([from, far], [far, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// 점 목록을 짧은 상대 좌표로 적는다. 파일이 절반 아래로 줄어든다.
export function toPath(points, closed = true) {
  const near = thin(points).map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
  const number = (value) => String(value / 10).replace(/^(-?)0\./, "$1.");
  let d = `M${number(near[0][0])} ${number(near[0][1])}l`;
  for (let i = 1; i < near.length; i++) {
    const dx = near[i][0] - near[i - 1][0];
    const dy = near[i][1] - near[i - 1][1];
    if (!dx && !dy) continue;
    d += (dx < 0 || d.endsWith("l") ? "" : " ") + number(dx) + (dy < 0 ? "" : " ") + number(dy);
  }
  return d.replace(/l$/, "") + (closed ? "Z" : "");
}

export const isNear = (points, margin = 20) => points.some(([x, y]) => x > -margin && y > -margin && x < W + margin && y < H + margin);

const normalAt = (points, i, closed) => {
  const n = points.length;
  const a = closed ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
  const b = closed ? points[(i + 1) % n] : points[Math.min(n - 1, i + 1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
};

const areaOf = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + x * ny - nx * y;
}, 0);

// 붓으로 한 번에 그은 선. from → mid → to 로 굵기가 변한다.
export function stroke(page, points, { from = 0.6, mid = 4, to = 0.6, peak = 0.45 } = {}) {
  if (points.length < 2 || !isNear(points)) return;
  const width = (t) => (t < peak ? lerp(from, mid, Math.sin(t / peak * Math.PI / 2)) : lerp(to, mid, Math.cos((t - peak) / (1 - peak) * Math.PI / 2))) / 2;
  const sides = [[], []];
  points.forEach((point, i) => {
    const [nx, ny] = normalAt(points, i, false);
    const w = width(i / (points.length - 1));
    sides[0].push([point[0] + nx * w, point[1] + ny * w]);
    sides[1].push([point[0] - nx * w, point[1] - ny * w]);
  });
  page.ink(toPath([...sides[0], ...sides[1].reverse()]));
}

// 그늘진 쪽에만 덧긋는 도톰한 선
export function accent(page, points, weight, closed = true) {
  if (!weight || !isNear(points)) return;
  const side = !closed || areaOf(points) > 0 ? 1 : -1;
  const n = points.length;
  const extra = points.map((_, i) => {
    const [nx, ny] = normalAt(points, i, closed);
    return Math.max(0, -(nx * LIGHT[0] + ny * LIGHT[1]) * side - 0.1) / 0.9 * weight;
  });
  const start = closed ? Math.max(0, extra.findIndex((value) => value === 0)) : 0;
  let run = [];
  const flush = () => {
    if (run.length > 2) {
      const outer = run.map((i) => {
        const [nx, ny] = normalAt(points, i, closed);
        return [points[i][0] + nx * extra[i] * side, points[i][1] + ny * extra[i] * side];
      });
      page.ink(toPath([...run.map((i) => points[i]), ...outer.reverse()]));
    }
    run = [];
  };
  for (let k = 0; k <= n - (closed ? 0 : 1); k++) {
    const i = (start + k) % n;
    if (extra[i] > 0) run.push(i);
    else flush();
  }
  flush();
}

// 흰 면과 외곽선. weight 만큼 그늘 쪽이 굵어진다.
export function body(page, points, { width = 4, weight = 3.4 } = {}) {
  if (!isNear(points)) return;
  page.shape(toPath(points), width);
  accent(page, points, weight);
}

// 면 안쪽에만 그리고 외곽선을 다시 긋는다.
export function within(page, points, draw, { width = 4, weight = 3.4 } = {}) {
  if (!isNear(points)) return;
  page.inside(toPath(points), draw, width);
  accent(page, points, weight);
}

export const line = (page, points, width = 3.6) => { if (isNear(points)) page.line(toPath(points, false), width); };

export const circle = (x, y, r, count = Math.max(16, Math.round(r / 2.2))) => range(count, (i) => [x + r * Math.cos(i / count * TAU), y + r * Math.sin(i / count * TAU)]);

// 부드럽게 이어지는 우연. 값은 -1 ~ 1
export function createNoise(random) {
  const table = range(256, () => random() * 2 - 1);
  const pick = (x, y) => table[(x * 73 + y * 151 + (x * y & 63)) & 255];
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y = 0) => {
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [ease(x - ix), ease(y - iy)];
    return lerp(lerp(pick(ix, iy), pick(ix + 1, iy), fx), lerp(pick(ix, iy + 1), pick(ix + 1, iy + 1), fx), fy);
  };
}

// 모서리를 둥글게 깎는다.
export function smooth(points, closed, rounds = 2) {
  let output = points;
  for (let round = 0; round < rounds; round++) {
    output = output.map((point, i, all) => {
      const [a, b] = closed ? [all[(i - 1 + all.length) % all.length], all[(i + 1) % all.length]] : [all[i - 1], all[i + 1]];
      return a && b ? [(a[0] + 2 * point[0] + b[0]) / 4, (a[1] + 2 * point[1] + b[1]) / 4] : point;
    });
  }
  return output;
}

// 높이가 같은 곳을 이은 선 (marching squares). 여러 높이의 선을 점 목록으로 돌려준다.
export function contours(height, levels, { x0 = -10, y0 = -10, x1 = W + 10, y1 = H + 10, step = 9 } = {}) {
  const cols = Math.ceil((x1 - x0) / step);
  const rows = Math.ceil((y1 - y0) / step);
  const grid = range(rows + 1, (j) => range(cols + 1, (i) => height(x0 + i * step, y0 + j * step)));
  return levels.map((level) => {
    const links = new Map();
    const add = (p, q) => {
      [[p, q], [q, p]].forEach(([a, b]) => { if (!links.has(a)) links.set(a, []); links.get(a).push(b); });
    };
    const spot = new Map();
    const cross = (i, j, k, l) => {
      const key = `${i},${j},${k},${l}`;
      if (!spot.has(key)) {
        const [a, b] = [grid[j][i], grid[l][k]];
        const t = (level - a) / (b - a);
        spot.set(key, [x0 + lerp(i, k, t) * step, y0 + lerp(j, l, t) * step]);
      }
      return key;
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const corners = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]].map((value) => value > level);
      const edges = [];
      if (corners[0] !== corners[1]) edges.push(cross(i, j, i + 1, j));
      if (corners[1] !== corners[2]) edges.push(cross(i + 1, j, i + 1, j + 1));
      if (corners[3] !== corners[2]) edges.push(cross(i, j + 1, i + 1, j + 1));
      if (corners[0] !== corners[3]) edges.push(cross(i, j, i, j + 1));
      for (let k = 0; k + 1 < edges.length; k += 2) add(edges[k], edges[k + 1]);
    }
    const lines = [];
    const walk = (start) => {
      const points = [spot.get(start)];
      let current = start;
      for (;;) {
        const next = links.get(current).pop();
        if (next === undefined) break;
        const back = links.get(next);
        back.splice(back.indexOf(current), 1);
        points.push(spot.get(next));
        current = next;
      }
      return { points, isClosed: current === start && points.length > 3 };
    };
    links.forEach((near, key) => { if (near.length === 1) lines.push(walk(key)); });
    links.forEach((near, key) => { if (near.length > 0) lines.push(walk(key)); });
    return lines.map(({ points, isClosed }) => ({ isClosed, points: isClosed ? points.slice(0, -1) : points }));
  });
}
