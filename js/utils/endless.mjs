// 끝없는 도안. 누를 때마다 새 무늬를 그린다. 같은 씨앗(seed)이면 언제나 같은 그림이다.
// 앱에 든 도안을 그린 도구(scripts/lineart/)를 그대로 쓰므로 선의 굵기와 결이 같다.
import { H, W, createPage, createRandom, ellipse, flower, leaf, poly, polar, rect, scatter } from "../../scripts/lineart/kit.mjs";
import { TAU, createNoise, curve, mix, range, toPath } from "../../scripts/lineart/ink.mjs";
import { make as makeMandala } from "../../scripts/lineart/mandala.mjs";
import { chooseColors } from "../../scripts/lineart/guide.mjs";

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const UP = -Math.PI / 2;
const PLAN_SCALE = 2;
const INK = 0x2B2A2E;
const EASY_CELLS = 60;
const HARD_CELLS = 200;

const far = ([x, y], [cx, cy]) => Math.hypot(x - cx, y - cy);
const sheet = (page) => page.shape(rect(0, 0, W, H), 1);
const shuffle = (random, list) => list.map((item) => [random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

// ── 면 나누기: 가장 가까운 점끼리 모은 칸 (보로노이) ──
function split(points, margin = 24) {
  return points.map((p) => {
    let cell = [[-margin, -margin], [W + margin, -margin], [W + margin, H + margin], [-margin, H + margin]];
    const near = points.filter((q) => q !== p).map((q) => ({ q, d: far(p, q) })).sort((a, b) => a.d - b.d);
    for (const { q, d } of near) {
      if (d > Math.max(...cell.map((corner) => far(corner, p))) * 2) break;
      const m = mix(p, q, 0.5);
      const side = ([x, y]) => (x - m[0]) * (q[0] - p[0]) + (y - m[1]) * (q[1] - p[1]);
      cell = cell.flatMap((a, i) => {
        const b = cell[(i + 1) % cell.length];
        const [sa, sb] = [side(a), side(b)];
        return [...(sa <= 0 ? [a] : []), ...(sa * sb < 0 ? [mix(a, b, sa / (sa - sb))] : [])];
      });
    }
    return cell;
  });
}
const middleOf = (cell) => cell.reduce(([x, y], [px, py]) => [x + px / cell.length, y + py / cell.length], [0, 0]);
// 칸 크기가 고르게 되도록 점을 칸 가운데로 옮긴다.
const relax = (points, rounds) => rounds ? relax(split(points).map(middleOf), rounds - 1) : points;

// ── 면을 채우는 결 ── 정해진 상자를 무늬로 덮는다. 부르는 쪽이 모양대로 오려 낸다.
const across = ([x0, y0, x1, y1], angle, gap, draw) => {
  const c = [(x0 + x1) / 2, (y0 + y1) / 2];
  const reach = Math.hypot(x1 - x0, y1 - y0) / 2 + gap;
  for (let u = -reach; u <= reach; u += gap) draw((v) => [c[0] + u * Math.cos(angle + Math.PI / 2) + v * Math.cos(angle), c[1] + u * Math.sin(angle + Math.PI / 2) + v * Math.sin(angle)], reach);
};
const straight = (page, box, angle, gap) => across(box, angle, gap, (at, reach) => page.line(poly([at(-reach), at(reach)], false), 4.4));
const FILLS = {
  stripes: (page, random, box, unit) => straight(page, box, random.between(0, Math.PI), unit * 0.72),
  checks(page, random, box, unit) {
    const angle = random.pick([0, Math.PI / 4, random.between(0, 1.5)]);
    [0, Math.PI / 2].forEach((turn) => straight(page, box, angle + turn, unit));
  },
  triangles(page, random, box, unit) {
    const angle = random.between(0, 1);
    [0, TAU / 6, TAU / 3].forEach((turn) => straight(page, box, angle + turn, unit * 1.12));
  },
  waves(page, random, box, unit) {
    const [angle, high, long] = [random.pick([0, 0.4, -0.4, Math.PI / 2]), unit * 0.34, unit * random.between(1.6, 2.6)];
    across(box, angle, unit * 0.8, (at, reach) => page.line(toPath(range(Math.ceil(reach / 6), (i, t) => {
      const v = -reach + t * reach * 2;
      const [x, y] = at(v);
      return [x - Math.sin(angle) * Math.sin(v / long * TAU) * high, y + Math.cos(angle) * Math.sin(v / long * TAU) * high];
    }), false), 4.4));
  },
  zigzag(page, random, box, unit) {
    across(box, 0, unit * 0.86, (at, reach) => page.line(poly(range(Math.ceil(reach * 2 / unit) + 2, (i) => { const [x, y] = at(-reach + i * unit); return [x, y + (i % 2 ? unit * 0.5 : 0)]; }), false), 4.4));
  },
  scales(page, random, [x0, y0, x1, y1], unit) {
    const r = unit * 0.74;
    for (let y = y1 + r, row = 0; y > y0 - r * 2; y -= r, row++) for (let x = x0 - r * 2 + (row % 2 ? r : 0); x < x1 + r * 2; x += r * 2) page.line(ellipse(x, y0 + y1 - y, r), 0.01);
    for (let y = y0 - r, row = 0; y < y1 + r * 2; y += r * 0.86, row++) for (let x = x0 - r * 2 + (row % 2 ? r : 0); x < x1 + r * 2; x += r * 2) page.line(`M${x - r} ${y}a${r} ${r} 0 0 0 ${r * 2} 0`, 4.4);
  },
  ripples(page, random, [x0, y0, x1, y1], unit) {
    const c = [random.between(x0, x1), random.between(y0, y1)];
    for (let r = unit * 0.6; r < Math.hypot(x1 - x0, y1 - y0); r += unit * 0.72) page.line(ellipse(...c, r), 4.4);
  },
  web(page, random, [x0, y0, x1, y1], unit) {
    const c = [random.between(x0, x1), random.between(y0, y1)];
    const reach = Math.hypot(x1 - x0, y1 - y0);
    const n = random.pick([10, 12, 14]);
    range(n, (i) => page.line(poly([c, polar(...c, reach, i * TAU / n)], false), 4.4));
    for (let r = unit; r < reach; r += unit * 1.3) page.line(poly(range(n, (i) => polar(...c, r, i * TAU / n))), 4.4);
  },
  bubbles(page, random, area, unit) {
    [[0.95, 60], [0.56, 90], [0.34, 120]].reduce((spots, [size, count]) => {
      const next = [...spots];
      for (let i = 0; i < count * 6 && next.length < spots.length + count; i++) {
        const spot = [random.between(area[0], area[2]), random.between(area[1], area[3]), unit * size * random.between(0.8, 1.05)];
        if (next.every(([x, y, r]) => Math.hypot(spot[0] - x, spot[1] - y) > spot[2] + r + 5)) next.push(spot);
      }
      next.slice(spots.length).forEach(([x, y, r]) => { page.line(ellipse(x, y, r), 4.4); if (r > 26) page.line(ellipse(x, y, r * 0.52), 4); });
      return next;
    }, []);
  },
  petals(page, random, [x0, y0, x1, y1], unit) {
    const s = unit * 1.5;
    const lens = (ax, ay, bx, by) => { const r = s * 0.7072; return `M${ax} ${ay}A${r} ${r} 0 0 1 ${bx} ${by}A${r} ${r} 0 0 1 ${ax} ${ay}`; };
    for (let y = y0; y < y1 + s; y += s) for (let x = x0; x < x1 + s; x += s) [lens(x, y, x + s, y), lens(x, y, x, y + s)].forEach((d) => page.line(d, 4.4));
  },
  bricks(page, random, [x0, y0, x1, y1], unit) {
    for (let y = y0, row = 0; y < y1 + unit; y += unit * 0.8, row++) {
      page.line(poly([[x0, y], [x1, y]], false), 4.4);
      for (let x = x0 + (row % 2 ? unit * 0.8 : 0); x < x1 + unit; x += unit * 1.6) page.line(poly([[x, y], [x, y + unit * 0.8]], false), 4.4);
    }
  }
};
// 이웃한 면이 같은 무늬가 되지 않게 돌아가며 준다.
function dealFills(random, names = Object.keys(FILLS)) {
  let deck = [];
  return () => {
    if (deck.length === 0) deck = shuffle(random, names);
    return FILLS[deck.pop()];
  };
}
const boxOf = (points) => [Math.min(...points.map(([x]) => x)), Math.min(...points.map(([, y]) => y)), Math.max(...points.map(([x]) => x)), Math.max(...points.map(([, y]) => y))];
const textured = (page, random, points, fill, unit, width = 7) => page.inside(toPath(points), () => fill(page, random, boxOf(points), unit), width);
const someTones = (random, tones, count) => shuffle(random, tones).slice(0, count);

// ── 무늬의 종류 ──
// draw(page, random, level, tones)
//   level  0 큼직하게, 1 보통, 2 촘촘하게
//   tones  이 그림의 색 조합을 밝은 것부터 늘어놓은 번호
export const KINDS = [
  { id: "mandala", name: "만다라", isRadial: true, draw(page, random, level) {
    const heart = random.between(34, 60);
    const shares = range([2, 3, 5][level] + random.int(0, 1), () => random.between(0.7, 1.35));
    const total = shares.reduce((a, b) => a + b, 0);
    let [r, n] = [heart, random.pick([6, 8, 8, 10, 12])];
    const rings = shares.map((share, i) => {
      const width = share / total * (404 - heart);
      const from = r;
      r += width;
      if (i > 0 && width < 74 && random() < 0.7) {
        const many = Math.round(TAU * (from + width / 2) / (width * 0.95));
        return { r: from, band: width, [random.pick(["beads", "teeth", "slits"])]: many };
      }
      if (i > 0 && TAU * r / n > 150) n *= 2;
      const room = TAU * r / n;
      const detail = room > 74 && width > 80 ? random.pick(["inner", "rib", "dot", "inner", undefined]) : room > 44 ? random.pick(["rib", undefined]) : undefined;
      return { kind: random.pick(["round", "lotus", "leaf", "arch", "point", "diamond", "drop", "heart"]), n, r0: i ? Math.max(heart, from - width * 0.28) : heart, r1: r, half: i % 2 === 1, detail };
    });
    makeMandala(random.pick(["small", "wide", "rays", "rows"]), rings, heart)(page);
  } },
  { id: "hills", name: "겹친 언덕", draw(page, random, level, tones) {
    const unit = [78, 58, 44][level];
    const next = dealFills(random, ["stripes", "checks", "waves", "zigzag", "scales", "bubbles", "petals", "triangles", "bricks"]);
    const count = [4, 6, 8][level];
    const sun = [random.between(200, 700), random.between(170, 320), random.between(80, 130)];
    page.tint([tones[0], tones[1]]);
    page.inside(rect(0, 0, W, H), () => {
      if (random() < 0.5) FILLS.waves(page, random, [0, 0, W, H], unit * 1.6);
      else range(18, (i) => page.line(poly([sun, polar(sun[0], sun[1], 1500, i * TAU / 18)], false), 5));
    });
    [2.1, 1.5, 1].forEach((k, i) => { page.tint(tones[[1, 2, 3][i]]); page.shape(ellipse(sun[0], sun[1], sun[2] * k), 6.4); });
    range(count, (i, t) => {
      const noise = createNoise(random);
      const top = 430 + t * 590;
      const ridge = range(50, (k, u) => [u * (W + 60) - 30, top + noise(u * 3.2) * 130 + noise(u * 8 + 5) * 26]);
      const at = 1 + Math.round(t * (tones.length - 3));
      page.tint([tones[at], tones[at + 1], tones[(at + 4) % tones.length]]);
      textured(page, random, [...ridge, [W + 40, H + 40], [-40, H + 40]], next(), unit, 8);
    });
  } },
  { id: "kaleido", name: "만화경", draw(page, random, level, tones) {
    const n = random.pick([[6, 8], [6, 8, 8, 10], [8, 10, 12]][level]);
    const count = [4, 8, 15][level];
    // 거울에 비친 짝(a, -a)이 너무 붙으면 가는 조각이 생긴다. 거울 위에 놓거나 넉넉히 떨어뜨린다.
    const seeds = range(count, (i) => {
      const r = 96 + 720 * Math.sqrt((i + random.between(0.2, 0.8)) / count);
      const half = Math.PI / n;
      const room = 34 / r;
      const side = random.pick([0, half, null, null]);
      return { r, a: side ?? (room < half - room ? random.between(room, half - room) : i % 2 * half) };
    });
    const [middle, heart] = [[W / 2, H / 2], random.between(92, 128)];
    const turned = seeds.map(({ r, a }) => range(n, (k) => [a, -a].filter((_, side) => side === 0 || a > 1e-6 && a < Math.PI / n - 1e-6).map((angle) => polar(...middle, r, k * TAU / n + angle + UP))).flat());
    const owner = turned.flatMap((points, seed) => points.map(() => seed));
    const cells = split(relax(turned.flat(), 2));
    // 안에서 바깥으로 갈수록 색이 돌아가서, 맞닿은 고리가 같은 색이 되지 않는다.
    const shift = random.int(0, tones.length - 1);
    const styles = seeds.map((_, i) => ({ tone: tones[(shift + i * 3) % tones.length], inner: tones[(shift + i * 3 + 2) % tones.length], core: tones[(shift + i * 3 + 5) % tones.length], kind: random.int(0, 3) }));
    cells.forEach((cell, index) => {
      if (cell.length < 3) return;
      const { tone, inner, core, ...style } = styles[owner[index]];
      const c = middleOf(cell);
      const size = Math.min(...cell.map((corner, i) => far(mix(corner, cell[(i + 1) % cell.length], 0.5), c)));
      // 작은 조각에 잎을 넣으면 칠할 수 없을 만큼 잘아진다.
      const kind = style.kind === 1 && size < 46 ? 0 : style.kind;
      const shrink = (k) => cell.map((corner) => mix(c, corner, k));
      const petal = (k) => toPath(curve(shrink(k), true, 5));
      page.tint(tone);
      page.shape(poly(cell), 6.4);
      if (size < 24) return;
      page.tint(inner);
      if (kind === 0) page.shape(petal(0.72), 5.4);
      if (kind === 1) cell.forEach((corner) => leaf(page, ...c, Math.atan2(corner[1] - c[1], corner[0] - c[0]), far(corner, c) * 0.86, size * 0.36, { width: 5, tint: inner }));
      if (kind === 2) page.shape(poly(shrink(0.62)), 5.4);
      if (kind === 3) page.shape(petal(0.8), 5.4);
      page.tint(core);
      if (size > 34 && far(c, middle) > heart + size * 0.3) page.shape(kind === 3 ? petal(0.44) : ellipse(...c, size * [0.3, 0.24, 0.26][kind]), 5);
    });
    flower(page, ...middle, heart, { petals: n, layers: 2, kind: random.pick(["lotus", "leaf", "round", "drop"]), heart: 0.26, width: 6, tints: [tones[(shift + 1) % tones.length], tones[(shift + 4) % tones.length], tones[(shift + 6) % tones.length]] });
  } },
  { id: "garden", name: "꽃밭", draw(page, random, level, tones) {
    const unit = [230, 172, 132][level];
    const spots = scatter(random, { count: 160, minGap: unit, inset: -unit * 0.4 });
    const greens = shuffle(random, tones).slice(0, 3);
    const bright = tones.filter((tone) => !greens.includes(tone));
    page.paper(greens[0]);
    // 꽃 사이의 빈자리에는 줄기 끝의 열매가 놓인다.
    scatter(random, { count: 400, minGap: unit * 0.3, inset: -20 }).filter((spot) => spots.every((other) => far(spot, other) > unit * 0.6)).forEach(([x, y]) => {
      const near = spots.reduce((a, b) => far([x, y], b) < far([x, y], a) ? b : a);
      page.line(poly([near, [x, y]], false), 6);
      page.tint(random.pick(bright));
      page.shape(ellipse(x, y, unit * random.between(0.09, 0.14)), 6);
    });
    spots.forEach(([x, y]) => range(random.int(4, 6), (i) => leaf(page, x, y, i * TAU / 5 + random.between(-0.4, 0.4), unit * random.between(0.7, 0.98), unit * random.between(0.15, 0.22), { veins: level === 2 && random() < 0.4 ? 3 : 0, width: 6, tint: greens[1 + i % 2] })));
    spots.forEach(([x, y]) => {
      const r = unit * random.between(0.4, 0.58);
      flower(page, x, y, r, { petals: random.pick([5, 6, 8, 8, 10, 12].slice(0, 4 + level)), layers: random.int(1, level + 1), kind: random.pick(["round", "round", "lotus", "heart", "leaf", "drop"]), turn: random.between(0, 1), heart: random.between(0.2, 0.32), detail: r > 66 ? random.pick([undefined, "rib", "inner"]) : undefined, seeds: level > 0 && r > 60, width: 6, tints: shuffle(random, bright).slice(0, 3) });
    });
  } },
  { id: "spiral", name: "소용돌이", draw(page, random, level, tones) {
    const [a, b] = [[5, 8], [8, 13], [13, 21]][level];
    const grow = TAU / (Math.sqrt(5) * a * b);
    const [c, turn, motif] = [[random.between(330, 566), random.between(430, 770)], random.between(0, TAU), random.int(0, 3)];
    const way = random.pick([-1, 1]);
    const at = (i) => polar(...c, 20 * Math.exp(grow * i), turn + way * i * GOLDEN);
    const colors = range(a, (i) => shuffle(random, tones)[0] ?? i);
    page.tint(tones[tones.length - 2]);
    sheet(page);
    // 바깥 것부터 그려 안쪽이 위로 올라온다.
    let core = 24;
    for (let i = Math.ceil(Math.log(1100 / 20) / grow); i >= 0; i--) {
      const corners = [at(i), at(i + a), at(i + a + b), at(i + b)];
      const center = middleOf(corners);
      const size = far(corners[0], corners[2]) / 2;
      // 너무 잘아서 칠할 수 없는 가운데는 동그라미 하나로 덮는다.
      if (size < 13) { core = far(at(i + a + b), c) * 0.96; break; }
      const width = Math.max(3, Math.min(6.4, size / 11));
      if (center[0] < -size || center[1] < -size || center[0] > W + size || center[1] > H + size) continue;
      const shrink = (k) => corners.map((corner) => mix(center, corner, k));
      page.tint(colors[i % a]);
      page.shape(motif === 1 ? toPath(curve(shrink(1.02), true, 7)) : poly(corners), width);
      if (size < 40) continue;
      page.tint(colors[(i + 2) % a]);
      if (motif === 0) page.shape(poly(shrink(0.56)), width * 0.8);
      if (motif === 1) page.shape(toPath(curve(shrink(0.56), true, 7)), width * 0.8);
      if (motif === 2) page.shape(ellipse(...center, size * 0.36), width * 0.8);
      if (motif === 3) page.line(poly([corners[0], corners[2]], false), width * 0.8);
    }
    page.tint(tones[2]);
    page.shape(ellipse(...c, core), 5);
    if (core > 40) page.shape(ellipse(...c, core * 0.55), 5);
  } },
  { id: "doodle", name: "낙서 무늬", draw(page, random, level, tones) {
    const noise = createNoise(random);
    const warp = ([x, y]) => [x + noise(x / 190, y / 190) * 62, y + noise(x / 190 + 30, y / 190 + 9) * 62];
    const next = dealFills(random);
    split(relax(range([6, 11, 18][level], () => [random.between(0, W), random.between(0, H)]), 2), 120).forEach((cell) => {
      const edge = cell.flatMap((a, i) => { const b = cell[(i + 1) % cell.length]; const parts = Math.ceil(far(a, b) / 14); return range(parts, (k) => warp(mix(a, b, k / parts))); });
      page.tint(someTones(random, tones, 3));
      textured(page, random, edge, next(), [74, 58, 44][level], 8);
    });
  } }
];

const lightness = (hex) => { const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114; };

// { kind, seed, level } 하나가 도안 한 장이다. 돌려주는 set 은 어울리는 색 조합의 이름
export function sketch({ kind, seed, level }, sets, options) {
  const { draw } = KINDS.find((item) => item.id === kind);
  const set = sets[createRandom(seed ^ 0x5bd1e995).int(0, sets.length - 1)];
  const tones = set.colors.map((_, index) => index).sort((a, b) => lightness(set.colors[b].c) - lightness(set.colors[a].c));
  const page = createPage(options);
  draw(page, createRandom(seed), level, tones);
  return { svg: page.toSvg(), tints: page.tints, set };
}

// 칸마다 칠할 색을 정한다. plain 과 tinted 는 같은 도안을 그냥 그린 것과 색 번호로 그린 것의 RGBA. 화면을 모르는 계산이라 워커에서도 돈다.
function planColors(pattern, sets, plain, tinted) {
  const { createPaintPage, readLineArt } = globalThis.PaintPage;
  const { tints, set } = sketch(pattern, sets, { isTinted: true });
  const page = createPaintPage(readLineArt(plain, W, H));
  const { isRadial = false } = KINDS.find((item) => item.id === pattern.kind);
  return { page, picks: chooseColors(page, { tinted, tints, set: set.colors, isRadial }) };
}

// 칸마다 정한 색을 평평하게 칠한 작은 그림의 RGBA
function paintFlat({ labels, cells }, picks, line) {
  const [width, height] = [W / PLAN_SCALE, H / PLAN_SCALE];
  const colorOf = new Map(cells.map((cell, index) => [cell.label, parseInt(picks[index].color.slice(1), 16)]));
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
    const value = colorOf.get(labels[y * PLAN_SCALE * W + x * PLAN_SCALE]) ?? line;
    data[at] = value >> 16;
    data[at + 1] = value >> 8 & 255;
    data[at + 2] = value & 255;
    data[at + 3] = 255;
  }
  return { data, width, height };
}

// 칸의 색을 선 밑까지 밀어 넣는다. 그래야 화면에 겹쳤을 때 선 옆에 흰 틈이 보이지 않고, 선에 그 색이 밴다.
function reachUnderLines(labels) {
  const REACH = 9;
  let current = labels;
  [1, W].forEach((step) => {
    const next = Uint16Array.from(current);
    current.forEach((label, pos) => {
      for (let k = 1; !label && !next[pos] && k <= REACH; k++) next[pos] = current[pos - k * step] || current[pos + k * step] || 0;
    });
    current = next;
  });
  return current;
}

// 물감이 고이는 칸의 가장자리 (작은 그림의 px)
const POOL = 6;
// 평평한 색에 수채의 농담을 입힌다. 칸마다 번진 자리가 다르고, 선에 가까운 곳에 물감이 고인다. 칠하는 화면의 수채(painterly.js)를 가볍게 줄인 것이다.
function soak({ data, width, height }, labels) {
  const { WATER_SIZE, TOOTH_SIZE, getWaterTile, getPaperTile } = globalThis.PaintTexture;
  const [water, paper] = [getWaterTile(), getPaperTile()];
  const labelAt = (x, y) => labels[y * PLAN_SCALE * W + x * PLAN_SCALE];
  const inner = new Uint8Array(width * height);
  const step = (x, y, pos, a, b) => { inner[pos] = labelAt(x, y) ? Math.min(inner[pos] || POOL, a + 1, b + 1) : 0; };
  for (let y = 0, pos = 0; y < height; y++) for (let x = 0; x < width; x++, pos++) step(x, y, pos, x ? inner[pos - 1] : POOL, y ? inner[pos - width] : POOL);
  for (let y = height - 1, pos = inner.length - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--, pos--) step(x, y, pos, x < width - 1 ? inner[pos + 1] : POOL, y < height - 1 ? inner[pos + width] : POOL);
  // 농도마다 색이 얼마나 짙어지는지 미리 적어 둔다.
  const LEVELS = 64;
  const film = new Uint8Array(256 * LEVELS);
  for (let level = 0; level < LEVELS; level++) for (let value = 0; value < 256; value++) film[level * 256 + value] = 255 * Math.max(0.012, value / 255) ** (0.3 + level / LEVELS * 1.7);
  for (let y = 0, pos = 0; y < height; y++) for (let x = 0; x < width; x++, pos++) {
    const label = labelAt(x, y);
    const cloud = water[(y * 2 + label * 71 & WATER_SIZE - 1) * WATER_SIZE + (x * 2 + label * 131 & WATER_SIZE - 1)] / 255;
    const rim = 1 - inner[pos] / POOL;
    const depth = 0.42 + (cloud - 0.22) * 1.25 + rim * rim * 0.42 + (0.5 - paper[(y & TOOTH_SIZE - 1) * TOOTH_SIZE + (x & TOOTH_SIZE - 1)] / 255) * 0.24;
    const level = Math.max(0, Math.min(LEVELS - 1, (depth - 0.3) / 1.7 * LEVELS | 0)) * 256;
    for (let at = pos * 4; at < pos * 4 + 3; at++) data[at] = film[level + data[at]];
  }
}

// 벽에 거는 모습. 다른 표지처럼 수채로 칠해 둔다.
export function preview(pattern, sets, plain, tinted) {
  const { page, picks } = planColors(pattern, sets, plain, tinted);
  const flat = paintFlat({ cells: page.cells, labels: reachUnderLines(page.labels) }, picks, 0xFFFFFF);
  soak(flat, page.labels);
  return flat;
}

// ── 여기부터는 화면(DOM)이 있어야 돈다 ──

export async function rasterize(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, W, H);
    return context.getImageData(0, 0, W, H).data;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toPng({ data, width, height }) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? blob.arrayBuffer().then(resolve, reject) : reject(new Error("그림을 저장할 수 없습니다")), "image/png"));
}

// 내 도안으로 저장할 모양으로 만든다 (js/utils/own-art.js 의 add).
export async function finish(pattern, sets) {
  const { svg, set } = sketch(pattern, sets);
  const [plain, tinted] = await Promise.all([svg, sketch(pattern, sets, { isTinted: true }).svg].map(rasterize));
  const { page, picks } = planColors(pattern, sets, plain, tinted);
  const count = page.cells.length;
  return {
    line: await new Blob([svg]).arrayBuffer(),
    // 예시의 색을 여기서 읽는다.
    photo: await toPng(paintFlat(page, picks, INK)),
    colors: null,
    set: set.id,
    isVector: true,
    difficulty: count <= EASY_CELLS ? "easy" : count <= HARD_CELLS ? "normal" : "hard"
  };
}
