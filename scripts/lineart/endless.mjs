// 끝없는 무늬: 계산으로만 그릴 수 있는 무늬들.
import { W, H, createRandom, facing, poly, polar, rect } from "./kit.mjs";
import { TAU, body, circle, contours, createNoise, curve, lerp, line, mix, range, smooth, toPath, within } from "./ink.mjs";

const UP = -Math.PI / 2;
const sheet = (page) => page.shape(rect(0, 0, W, H), 1);

// ── 마블링: 물 위에 물감을 한 방울씩 떨어뜨리고 빗으로 끈다. 넓이가 보존되는 변형이라 칸이 서로 겹치지 않는다. ──
export function createBath() {
  let shapes = [];
  const refine = (points, closed) => points.flatMap((point, i) => {
    const next = points[i + 1] || (closed ? points[0] : null);
    if (!next) return [point];
    const parts = Math.min(12, Math.ceil(Math.hypot(next[0] - point[0], next[1] - point[1]) / 9));
    return range(parts, (k) => mix(point, next, k / parts));
  });
  const bath = {
    transform(move) { shapes = shapes.map(({ points, closed }) => ({ closed, points: refine(refine(points, closed).map(move), closed) })); },
    drop(x, y, r) {
      bath.transform(([px, py]) => {
        const d = Math.hypot(px - x, py - y) || 0.01;
        const k = Math.sqrt(1 + r * r / (d * d));
        return [x + (px - x) * k, y + (py - y) * k];
      });
      shapes.push({ closed: true, points: circle(x, y, r, 90) });
    },
    add(points) { shapes.push({ closed: false, points }); },
    // 빗살 하나를 (x, y) 에서 angle 쪽으로 끈다.
    comb(x, y, angle, pull, reach) {
      const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
      bath.transform(([px, py]) => {
        const d = Math.abs((px - x) * uy - (py - y) * ux);
        const k = pull * reach / (d + reach);
        return [px + ux * k, py + uy * k];
      });
    },
    swirl(x, y, r, pull, reach) {
      bath.transform(([px, py]) => {
        const d = Math.hypot(px - x, py - y) || 0.01;
        const turn = pull * reach / (Math.abs(d - r) + reach) / d;
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        return [x + (px - x) * c - (py - y) * s, y + (px - x) * s + (py - y) * c];
      });
    },
    draw(page, width = 4.4) { shapes.forEach(({ points, closed }) => page.line(toPath(points, closed), width)); }
  };
  return bath;
}

// ── 쌍곡 평면: 원 안에 정다각형을 끝없이 이어 붙인다 ──
function hyperbolic(p, q, depth) {
  const r = Math.sqrt(Math.cos(Math.PI / p + Math.PI / q) / Math.cos(Math.PI / p - Math.PI / q));
  const first = range(p, (i) => polar(0, 0, r, UP + Math.PI / p + i * TAU / p));
  const geodesic = (a, b) => {
    const [ax, ay] = a; const [bx, by] = b;
    const d = 2 * (ax * by - ay * bx);
    if (Math.abs(d) < 1e-6) return null;
    const [ka, kb] = [1 + ax * ax + ay * ay, 1 + bx * bx + by * by];
    const c = [(ka * by - kb * ay) / d, (kb * ax - ka * bx) / d];
    return { c, r2: c[0] ** 2 + c[1] ** 2 - 1 };
  };
  const reflect = (g, [x, y]) => {
    const k = g.r2 / ((x - g.c[0]) ** 2 + (y - g.c[1]) ** 2);
    return [g.c[0] + (x - g.c[0]) * k, g.c[1] + (y - g.c[1]) * k];
  };
  const edge = (a, b) => {
    const g = geodesic(a, b);
    if (!g) return [a, b];
    const from = Math.atan2(a[1] - g.c[1], a[0] - g.c[0]);
    let turn = Math.atan2(b[1] - g.c[1], b[0] - g.c[0]) - from;
    if (turn > Math.PI) turn -= TAU;
    if (turn < -Math.PI) turn += TAU;
    const parts = Math.max(2, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * 44));
    return range(parts + 1, (i) => polar(g.c[0], g.c[1], Math.sqrt(g.r2), from + turn * i / parts));
  };
  const middle = (points) => points.reduce((sum, [x, y]) => [sum[0] + x / points.length, sum[1] + y / points.length], [0, 0]);
  const key = (points) => middle(points).map((v) => Math.round(v * 400)).join();
  const tiles = [{ points: first, center: [0, 0] }];
  const seen = new Set([key(first)]);
  let front = tiles;
  for (let level = 0; level < depth; level++) {
    const next = [];
    front.forEach(({ points, center }) => points.forEach((a, i) => {
      const g = geodesic(a, points[(i + 1) % p]);
      if (!g) return;
      const image = points.map((point) => reflect(g, point)).reverse();
      if (seen.has(key(image))) return;
      seen.add(key(image));
      next.push({ points: image, center: reflect(g, center) });
    }));
    tiles.push(...next);
    front = next;
  }
  return { tiles, edge };
}

// ── 펜로즈: 두 가지 마름모를 황금비로 쪼개 나간다 ──
function penrose(size, depth, center) {
  const G = (1 + Math.sqrt(5)) / 2;
  let triangles = range(10, (i) => {
    const [a, b] = [polar(...center, size, (2 * i - 1) * Math.PI / 10), polar(...center, size, (2 * i + 1) * Math.PI / 10)];
    return [0, center, ...(i % 2 ? [a, b] : [b, a])];
  });
  const toward = (a, b) => [a[0] + (b[0] - a[0]) / G, a[1] + (b[1] - a[1]) / G];
  for (let level = 0; level < depth; level++) {
    triangles = triangles.flatMap(([kind, a, b, c]) => {
      if (kind === 0) {
        const p = toward(a, b);
        return [[0, c, p, b], [1, p, c, a]];
      }
      const q = toward(b, a);
      const r = toward(b, c);
      return [[1, r, c, a], [1, q, r, b], [0, r, q, a]];
    });
  }
  return triangles;
}

// ── 원 속의 원 (아폴로니우스) ──
function gasket(outer, smallest) {
  const found = [];
  const [X, Y, R] = outer;
  // 서로 닿는 원 셋에 모두 닿는 원은 둘이다. 하나(d)를 알면 나머지는 덧셈으로 나온다 (데카르트의 정리).
  const next = (a, b, c, d) => {
    const k = 2 * (a.k + b.k + c.k) - d.k;
    const z = [0, 1].map((i) => (2 * (a.k * a.z[i] + b.k * b.z[i] + c.k * c.z[i]) - d.k * d.z[i]) / k);
    return { k, z };
  };
  const out = { k: -1, z: [0, 0] };
  const r = 2 * Math.sqrt(3) - 3;
  const three = range(3, (i) => ({ k: 1 / r, z: polar(0, 0, 1 - r, UP + i * TAU / 3) }));
  const k4 = three[0].k * 3 - 1 + 2 * Math.sqrt(3 * three[0].k ** 2 - 3 * three[0].k);
  const core = { k: k4, z: [0, 0] };
  const push = ({ k, z }) => found.push([X + z[0] * R, Y + z[1] * R, R / k]);
  three.forEach(push);
  push(core);
  const dive = (a, b, c, d) => {
    const e = next(a, b, c, d);
    if (R / e.k < smallest) return;
    push(e);
    dive(a, b, e, c);
    dive(a, c, e, b);
    dive(b, c, e, a);
  };
  range(3, (i) => {
    const [a, b] = [three[i], three[(i + 1) % 3]];
    const rest = three[(i + 2) % 3];
    dive(a, b, core, rest);
    dive(a, b, out, rest);
  });
  return found;
}

export const endless = [
  { title: "마노의 결", set: "sea", level: "normal", draw(page) {
    sheet(page);
    // 마노를 얇게 자른 면처럼, 세 알의 심에서 띠가 번져 나와 서로 맞닿는다.
    const noise = createNoise(createRandom(64));
    const cores = [[250, 330, 1.1], [660, 740, 1.2], [130, 1000, 0.9], [800, 130, 0.8], [820, 1140, 0.7]];
    const flow = (x, y) => {
      const [u, v] = [x + noise(x / 170, y / 170) * 62, y + noise(x / 170 + 40, y / 170 + 7) * 62];
      const near = cores.map(([cx, cy, k]) => Math.hypot((u - cx) * 1.12, v - cy) / k);
      return -40 * Math.log(near.reduce((sum, d) => sum + Math.exp(-d / 40), 0)) + noise(x / 90, y / 90 + 20) * 9;
    };
    const levels = [];
    for (let level = 20, i = 0; level < 620; i++) { levels.push(level); level += [36, 19, 30, 21, 40, 20][i % 6]; }
    contours(flow, levels, { step: 7 }).forEach((group, i) => group.forEach(({ points, isClosed }) => {
      if (points.length > 14) page.line(toPath(smooth(points, isClosed), isClosed), i % 3 ? 4 : 5.4);
    }));
  } },
  { title: "깃털 마블링", set: "dancheong", level: "easy", draw(page) {
    page.tint([0, 3, 4, 6, 1]);
    sheet(page);
    const bath = createBath();
    for (let y = -520; y < H + 520; y += 66) bath.add(range(60, (i) => [-60 + i * 17.5, y]));
    range(4, (i) => bath.comb(112 + i * 224, 0, i % 2 ? UP : -UP, 210, 64));
    range(5, (i) => bath.comb(i * 224, 0, i % 2 ? -UP : UP, 120, 40));
    bath.draw(page, 4.6);
  } },
  { title: "원 속의 끝없는 별", set: "night", level: "hard", draw(page) {
    sheet(page);
    const c = [448, 600]; const R = 424;
    range(48, (i) => page.line(poly([polar(...c, R + 10, i * TAU / 48), polar(...c, 900, i * TAU / 48)], false), 5));
    page.shape(toPath(circle(...c, R + 18)), 6);
    page.shape(toPath(circle(...c, R)), 8);
    const { tiles, edge } = hyperbolic(5, 4, 4);
    const place = ([x, y]) => [c[0] + x * R, c[1] + y * R];
    tiles.forEach(({ points, center }) => {
      const size = Math.max(...points.map(([x, y]) => Math.hypot(x - center[0], y - center[1]))) * R;
      if (size < 26) return;
      const loop = points.flatMap((a, i) => edge(a, points[(i + 1) % points.length]).slice(0, -1));
      const width = size > 120 ? 6 : size > 50 ? 4.4 : 3;
      if (size < 74) { body(page, loop.map(place), { width, weight: 0 }); return; }
      // 가운데와 꼭짓점, 변의 가운데를 이어 별을 만든다.
      const middles = points.map((a, i) => { const arc = edge(a, points[(i + 1) % points.length]); return arc[arc.length >> 1]; });
      body(page, loop.map(place), { width, weight: size > 60 ? 2 : 0 });
      const star = points.flatMap((a, i) => [mix(center, a, 0.97), mix(center, middles[i], 0.52)]);
      body(page, star.map(place), { width: width * 0.8, weight: 0 });
      if (size > 44) points.forEach((a, i) => { line(page, [place(center), place(mix(center, middles[i], 0.52))], width * 0.7); line(page, [place(center), place(mix(center, a, 0.97))], width * 0.7); });
      if (size > 90) body(page, circle(...place(center), size * 0.17), { width: width * 0.8, weight: 1 });
    });
  } },
  { title: "펜로즈의 별", set: "tropic", level: "hard", draw(page) {
    sheet(page);
    const parts = penrose(1080, 5, [448, 600]);
    const seen = new Set();
    parts.forEach(([kind, a, b, c]) => {
      // 삼각형 둘이 마름모 하나다. 맞붙은 변의 가운데로 짝을 찾는다.
      const d = [b[0] + c[0] - a[0], b[1] + c[1] - a[1]];
      const key = [b[0] + c[0], b[1] + c[1]].map((v) => Math.round(v / 2)).join();
      if (seen.has(key)) return;
      seen.add(key);
      const rhomb = [a, b, d, c];
      const center = mix(b, c, 0.5);
      if (center[0] < -70 || center[1] < -70 || center[0] > W + 70 || center[1] > H + 70) return;
      page.shape(poly(rhomb), 6);
      if (kind === 0) page.line(poly([a, d], false), 3.8);
      else {
        const small = rhomb.map((point) => mix(center, point, 0.56));
        page.shape(poly(small), 3.8);
        [0, 2].forEach((k) => page.line(poly([rhomb[k], small[k]], false), 3.8));
      }
    });
  } },
  { title: "구슬 속 구슬", set: "candy", level: "hard", draw(page) {
    sheet(page);
    const outer = [448, 600, 420];
    // 바탕은 가운데 원에서 퍼지는 물결
    range(14, (i) => page.shape(toPath(circle(448, 600, 860 - i * 32)), 4.4));
    range(36, (i) => range(13, (k) => { if ((i + k) % 2 === 0) page.line(poly([polar(448, 600, 444 + k * 32, i * TAU / 36), polar(448, 600, 476 + k * 32, i * TAU / 36)], false), 4.4); }));
    page.shape(toPath(circle(448, 600, 436)), 6);
    page.shape(toPath(circle(448, 600, 420)), 6);
    gasket(outer, 13).forEach(([x, y, r], index) => {
      const c = [x, y];
      const ring = circle(x, y, r - 1.5);
      if (r < 34) { body(page, ring, { width: 3.4, weight: r > 18 ? 2 : 0 }); return; }
      if (r < 64) { [1, 0.6].forEach((k) => body(page, circle(x, y, (r - 1.5) * k), { width: 4, weight: k === 1 ? 2.4 : 0 })); return; }
      const n = r > 120 ? 16 : r > 80 ? 10 : 8;
      const kind = index % 4;
      within(page, ring, () => {
        if (kind === 0) {
          range(n, (i) => body(page, petal(c, r * 0.2, r * 0.96, r * 0.96 * Math.sin(Math.PI / n) * 0.98, i * TAU / n), { width: 4, weight: 1.6 }));
          body(page, circle(x, y, r * 0.3), { width: 4, weight: 1.6 });
          body(page, circle(x, y, r * 0.15), { width: 3.4, weight: 0 });
        } else if (kind === 1) {
          range(n * 2, (i) => line(page, range(16, (k, t) => polar(x, y, r * t, i * TAU / n / 2 + t * 1.5)), 3.6));
          body(page, circle(x, y, r * 0.66), { width: 4, weight: 0 });
          range(n, (i) => line(page, range(16, (k, t) => polar(x, y, r * 0.66 * t, i * TAU / n - t * 1.5)), 3.6));
          body(page, circle(x, y, r * 0.22), { width: 4, weight: 1.6 });
        } else if (kind === 2) {
          [0.8, 0.6, 0.4, 0.2].forEach((k) => body(page, circle(x, y + r * (1 - k) * 0.42, r * k), { width: 4, weight: 1.6 }));
        } else {
          range(n, (i) => body(page, circle(...polar(x, y, r * 0.74, i * TAU / n), r * 0.74 * Math.sin(Math.PI / n)), { width: 4, weight: 1.6 }));
          range(n, (i) => body(page, petal(c, 0, r * 0.52, r * 0.1, i * TAU / n), { width: 3.4, weight: 0 }));
        }
      }, { width: 6, weight: 3.4 });
    });
  } },
  { title: "돌돌 말린 잎", set: "forest", level: "hard", draw(page) {
    sheet(page);
    // 가지런한 잎 무늬를 로그 나선으로 말아 넣는다. 안으로 갈수록 끝없이 작아진다.
    const arms = 9; const steps = 7;
    const [gu, gv] = [Math.log(1.55), TAU / arms];
    const at = (u, v) => polar(448, 600, Math.exp(u * gu) * 26, v * gv + u * gu * 1.05);
    const items = range(arms * (steps + 4), (i) => ({ u: Math.floor(i / arms) - 1 + (i % arms) * 0, v: i % arms }));
    items.sort((a, b) => b.u - a.u).forEach(({ u, v }) => {
      const shift = u % 2 ? 0.5 : 0;
      const p = (a, b) => at(u + a, v + shift + b);
      const right = range(15, (_, t) => p(t * 1.95, 0.52 * Math.sin(Math.PI * t ** 0.78)));
      const left = range(15, (_, t) => p(t * 1.95, -0.52 * Math.sin(Math.PI * t ** 0.78))).reverse();
      const size = Math.exp(u * gu) * 26;
      const width = Math.max(2.6, Math.min(6, size / 26));
      within(page, [...right, ...left.slice(1, -1)], () => {
        if (size < 30) return;
        line(page, range(12, (_, t) => p(t * 1.95, 0)), width * 0.8);
        if (size > 60) [0.3, 0.62, 0.95, 1.28].forEach((t) => [-1, 1].forEach((s) => line(page, range(6, (_, k) => p(t + k * 0.34, s * k * 0.62)), width * 0.62)));
      }, { width, weight: Math.min(5, size / 24) });
    });
    body(page, circle(448, 600, 17), { width: 3.4, weight: 0 });
  } },
  { title: "부풀어 오른 무늬", set: "sunset", level: "hard", draw(page) {
    sheet(page);
    // 바둑판 위에 유리구슬 셋을 올려놓고 들여다본 모습
    const lenses = [[310, 370, 300], [610, 890, 280], [150, 1010, 140], [770, 150, 140]];
    const bend = ([x, y]) => {
      let [px, py] = [x, y];
      lenses.forEach(([cx, cy, r]) => {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= r || d === 0) return;
        const push = lerp(1, Math.sin(d / r * Math.PI / 2) * r / d, 0.86);
        px += (x - cx) * (push - 1);
        py += (y - cy) * (push - 1);
      });
      return [px, py];
    };
    const s = 64;
    // 구슬에 걸치지 않은 곳은 곧은 선이라 점을 줄여도 된다.
    const isFlat = ([x, y]) => lenses.every(([cx, cy, r]) => Math.hypot(x - cx, y - cy) > r + 60);
    const edge = (a, b) => isFlat(a) ? [a] : range(8, (_, t) => bend(mix(a, b, t))).slice(0, -1);
    for (let j = -1; j < 20; j++) for (let i = -1; i < 15; i++) {
      const [x, y] = [i * s, j * s - 8];
      const isOdd = (i + j) % 2 !== 0;
      const inside = lenses.some(([cx, cy, r]) => Math.hypot(x + s / 2 - cx, y + s / 2 - cy) < r);
      const [ground, mark] = inside ? isOdd ? [5, 1] : [3, 7] : isOdd ? [7, 2] : [0, 4];
      const corners = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
      page.tint(ground);
      body(page, corners.flatMap((a, k) => edge(a, corners[(k + 1) % 4])), { width: 4.6, weight: 0 });
      const c = [x + s / 2, y + s / 2];
      page.tint(mark);
      if (isOdd) body(page, circle(...c, s * 0.34, 26).map(bend), { width: 3.8, weight: 1.8 });
      else body(page, range(4, (k) => polar(...c, s * 0.42, k * TAU / 4)).flatMap((a, k, list) => range(6, (_, t) => bend(mix(a, list[(k + 1) % 4], t))).slice(0, -1)), { width: 3.8, weight: 1.2 });
    }
  } },
  { title: "엇갈린 리본", set: "blossom", level: "normal", draw(page) {
    page.tint([7, 3]);
    sheet(page);
    for (let i = -20; i < 34; i++) page.line(poly([[i * 56, 0], [i * 56 + 900, H]], false), 4);
    const FOLDS = 4; const WIDTH = 104;
    const ribbon = (points, tints) => {
      const path = curve(points, false, 20);
      const side = (k) => path.map((point, i) => {
        const a = path[Math.max(0, i - 1)]; const b = path[Math.min(path.length - 1, i + 1)];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [point[0] - (b[1] - a[1]) / l * k * WIDTH, point[1] + (b[0] - a[0]) / l * k * WIDTH];
      });
      const sides = range(FOLDS + 1, (i) => side(-0.5 + i / FOLDS));
      // near 를 주면 그 언저리만 다시 그린다.
      return (near) => {
        const pick = near ? path.flatMap(([x, y], i) => Math.hypot(x - near[0], y - near[1]) < 190 ? [i] : []) : path.map((_, i) => i);
        const cut = sides.map((points) => pick.map((i) => points[i]));
        page.tint(tints);
        page.shape(toPath([...cut[0], ...[...cut[FOLDS]].reverse()]), 0.1);
        cut.forEach((points, i) => line(page, points, i % FOLDS ? 4 : 6.4));
      };
    };
    // 가로 리본과 세로 리본이 번갈아 위아래로 지나간다. 만나는 자리는 두 물결이 함께 정한다.
    const node = (i, j) => [20 + i * 214 + (j % 2 ? 40 : -40), 4 + j * 200 + (i % 2 ? 40 : -40)];
    const rows = range(7, (j) => ribbon(range(7, (i) => node(i - 1, j)), j % 2 ? [6, 5] : [4, 3]));
    const columns = range(5, (i) => ribbon(range(9, (j) => node(i, j - 1)), i % 2 ? [2, 0] : [1, 7]));
    rows.forEach((draw) => draw());
    columns.forEach((draw) => draw());
    rows.forEach((draw, j) => range(5, (i) => { if ((i + j) % 2) page.clip(toPath(circle(...node(i, j), 130)), () => draw(node(i, j))); }));
  } }
];

function petal([x, y], r0, r1, h, angle) {
  const map = facing(x, y, angle);
  const side = (s) => range(12, (_, t) => map(lerp(r0, r1, t), s * h * Math.sin(Math.PI * t ** 1.25) ** 0.8));
  return [...side(1), ...side(-1).reverse().slice(1, -1)];
}
