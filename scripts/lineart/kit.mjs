// 선 도안을 그리는 도구. 뒤에 있는 것부터 흰 면과 검은 선으로 겹쳐 그린다.
export const W = 896;
export const H = 1200;
const f = (n) => String(Math.round(n * 10) / 10);
const TAU = Math.PI * 2;

export function createRandom(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    between: (a, b) => a + (b - a) * next(),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (list) => list[Math.floor(next() * list.length)]
  });
}

// 색 번호는 검은 선과 헷갈리지 않게 16 부터 센다.
export const TINT_FROM = 16;

// isTinted 이면 흰 면 대신 색 번호로 채운 그림이 나온다. 칸마다 어떤 색이 어울리는지 읽어 내는 데만 쓴다 (guide.mjs).
export function createPage({ isTinted = false } = {}) {
  const out = [];
  const tints = [null];
  let tint = null;
  let ground = null;
  let clips = 0;
  const numberOf = (next) => {
    if (!tints.includes(next)) tints.push(next);
    return "#" + (tints.indexOf(next) + TINT_FROM).toString(16).padStart(6, "0");
  };
  const paint = () => isTinted ? ` fill="${numberOf(tint)}"` : "";
  const page = {
    tints,
    // 지금부터 그리는 면의 색을 정하고, 앞의 색을 돌려준다. 그림의 모양은 바뀌지 않는다.
    //   "leaf"             tones.mjs 의 색 하나
    //   ["leaf", "sage"]   면이 선으로 여러 칸이 되면 이웃끼리 다른 색
    //   (x, y) => "leaf"   칸의 자리에 따라
    //   이름 대신 숫자를 쓰면 그 도안에 권하는 색 조합(set)의 몇 번째 색이다.
    tint(next) {
      const before = tint;
      tint = next;
      return before;
    },
    // 아무 면도 덮지 않은 맨 종이의 색
    paper(next) { ground = next; },
    shape(d, width = 7) { out.push(`<path d="${d}" stroke-width="${width}"${paint()}/>`); },
    line(d, width = 5) { out.push(`<path d="${d}" stroke-width="${width}" fill="none"/>`); },
    // 굵기가 변하는 선은 선이 아니라 검은 면으로 그린다 (ink.mjs).
    ink(d) { out.push(`<path d="${d}" fill="#000" stroke="none"/>`); },
    // 속이 빈 굵은 줄기나 끈. 검은 선 위에 흰 선을 덮어 안쪽이 한 칸이 된다.
    tube(d, inner, width = 7) { out.push(`<path d="${d}" stroke-width="${inner + width * 2}" fill="none"/><path d="${d}" stroke="${isTinted ? numberOf(tint) : "#fff"}" stroke-width="${inner}" fill="none"/>`); },
    // 면 안쪽에만 무늬를 그리고, 테두리를 다시 긋는다.
    inside(d, draw, width = 7) {
      const id = "c" + ++clips;
      out.push(`<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" stroke="none"${paint()}/><g clip-path="url(#${id})">`);
      draw();
      out.push("</g>");
      page.line(d, width);
    },
    // 테두리를 긋지 않고 안쪽에만 그린다.
    clip(d, draw) {
      const id = "c" + ++clips;
      out.push(`<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">`);
      draw();
      out.push("</g>");
    },
    group(transform, draw) {
      out.push(`<g transform="${transform}">`);
      draw();
      out.push("</g>");
    },
    toSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="M0 0H${W}V${H}H0Z" fill="${isTinted ? numberOf(ground) : "#fff"}"/><g fill="#fff" stroke="#000" stroke-linejoin="round" stroke-linecap="round">${out.join("").replace(/\d+\.\d{2,}/g, (number) => f(Number(number)))}</g></svg>\n`
  };
  return page;
}

// 이 안에서 그리는 면만 tint 색으로 정한다. 그림의 모양과는 상관없다 (kit.mjs 의 page.tint).
export function tinted(page, tint, draw) {
  const before = page.tint(tint);
  draw();
  page.tint(before);
}

// ── 길 만들기 ──
export const poly = (points, closed = true) => "M" + points.map(([x, y]) => f(x) + " " + f(y)).join("L") + (closed ? "Z" : "");
export const ellipse = (x, y, rx, ry = rx) => `M${f(x - rx)} ${f(y)}a${f(rx)} ${f(ry)} 0 1 0 ${f(rx * 2)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-rx * 2)} 0Z`;
export const rect = (x, y, w, h, r = 0) => r
  ? `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}q${f(r)} 0 ${f(r)} ${f(r)}v${f(h - 2 * r)}q0 ${f(r)} ${f(-r)} ${f(r)}h${f(2 * r - w)}q${f(-r)} 0 ${f(-r)} ${f(-r)}v${f(2 * r - h)}q0 ${f(-r)} ${f(r)} ${f(-r)}Z`
  : `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
export const smooth = (points, closed = true) => {
  const n = points.length;
  const at = (i) => closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? "Z" : "");
};
// 한 점에서 angle 쪽을 앞(u)으로 보는 좌표
export const facing = (x, y, angle, scale = 1) => (u, v) => [x + (u * Math.cos(angle) - v * Math.sin(angle)) * scale, y + (u * Math.sin(angle) + v * Math.cos(angle)) * scale];
export const trace = (map, steps) => steps.map(([command, ...values]) => {
  let text = command;
  for (let i = 0; i < values.length; i += 2) text += (i ? " " : "") + map(values[i], values[i + 1]).map(f).join(" ");
  return text;
}).join("");
export const polar = (x, y, r, angle) => [x + r * Math.cos(angle), y + r * Math.sin(angle)];

// ── 꽃잎과 잎 (뿌리 r0, 끝 r1, 반 너비 h) ──
const mirrored = (r0, side, tip, r1) => {
  const [a, b, c, d] = tip;
  return [["M", r0, -side], ["C", a, -b, c, -d, r1, 0], ["C", c, d, a, b, r0, side], ["Z"]];
};
export const PETALS = {
  round: (r0, r1, h) => mirrored(r0, h * 0.34, [r0 + (r1 - r0) * 0.32, h * 1.32, r1 + (r1 - r0) * 0.02, h * 1.2], r1),
  lotus: (r0, r1, h) => mirrored(r0, h * 0.5, [r0 + (r1 - r0) * 0.38, h * 1.42, r0 + (r1 - r0) * 0.76, h * 0.62], r1),
  leaf: (r0, r1, h) => mirrored(r0, 0, [r0 + (r1 - r0) * 0.3, h * 1.34, r0 + (r1 - r0) * 0.72, h * 1.1], r1),
  arch: (r0, r1, h) => [["M", r0, -h], ["L", r0 + (r1 - r0) * 0.45, -h], ["C", r0 + (r1 - r0) * 0.82, -h, r1, -h * 0.6, r1, 0], ["C", r1, h * 0.6, r0 + (r1 - r0) * 0.82, h, r0 + (r1 - r0) * 0.45, h], ["L", r0, h], ["Z"]],
  point: (r0, r1, h) => [["M", r0, -h], ["L", r1, 0], ["L", r0, h], ["Z"]],
  diamond: (r0, r1, h) => [["M", r0, 0], ["L", (r0 + r1) / 2, -h], ["L", r1, 0], ["L", (r0 + r1) / 2, h], ["Z"]],
  drop: (r0, r1, h) => [["M", r0, 0], ["C", r0 + (r1 - r0) * 0.4, -h * 0.25, r0 + (r1 - r0) * 0.42, -h, r0 + (r1 - r0) * 0.68, -h], ["C", r0 + (r1 - r0) * 0.88, -h, r1, -h * 0.5, r1, 0], ["C", r1, h * 0.5, r0 + (r1 - r0) * 0.88, h, r0 + (r1 - r0) * 0.68, h], ["C", r0 + (r1 - r0) * 0.42, h, r0 + (r1 - r0) * 0.4, h * 0.25, r0, 0], ["Z"]],
  heart: (r0, r1, h) => [["M", r0, 0], ["C", r0 + (r1 - r0) * 0.3, -h * 0.9, r0 + (r1 - r0) * 0.6, -h * 1.25, r0 + (r1 - r0) * 0.88, -h * 0.9], ["C", r1 + (r1 - r0) * 0.08, -h * 0.55, r1, -h * 0.1, r0 + (r1 - r0) * 0.8, 0], ["C", r1, h * 0.1, r1 + (r1 - r0) * 0.08, h * 0.55, r0 + (r1 - r0) * 0.88, h * 0.9], ["C", r0 + (r1 - r0) * 0.6, h * 1.25, r0 + (r1 - r0) * 0.3, h * 0.9, r0, 0], ["Z"]]
};

// 둥글게 늘어놓은 꽃잎 한 바퀴. detail: inner(안쪽에 한 겹 더) · rib(가운데 줄) · dot(끝에 동그라미)
export function ring(page, x, y, { kind = "round", n, r0, r1, turn = 0, plump = 0.98, detail, width = 7 }) {
  const h = Math.sin(Math.PI / n) * (r0 * 0.38 + r1 * 0.62) * plump;
  // 하나 걸러 하나씩 위로 올려, 겹친 꽃잎이 어느 쪽에서 보아도 대칭이 되게 한다.
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => b % 2 - a % 2);
  for (const i of order) {
    const map = facing(x, y, turn + i * TAU / n - Math.PI / 2);
    page.shape(trace(map, PETALS[kind](r0, r1, h)), width);
    const length = r1 - r0;
    if (detail === "inner") page.shape(trace(map, PETALS[kind](r0 + length * 0.16, r1 - length * 0.24, h * 0.54)), width - 2);
    if (detail === "rib") page.line(trace(map, [["M", r0, 0], ["L", r1, 0]]), width - 2);
    if (detail === "dot") page.shape(ellipse(...map(r0 + length * 0.62, 0), Math.min(h * 0.42, length * 0.2)), width - 2);
  }
}
export function beads(page, x, y, r, n, size, width = 6) {
  for (let i = 0; i < n; i++) page.shape(ellipse(...polar(x, y, r, i * TAU / n - Math.PI / 2), size), width);
}

// 줄기에서 뻗은 잎. veins 가 있으면 잎맥이 칸을 나눈다.
export function leaf(page, x, y, angle, length, half, { veins = 0, width = 7, kind = "leaf", tint = "leaf" } = {}) {
  const before = page.tint(tint);
  const map = facing(x, y, angle);
  const d = trace(map, PETALS[kind](0, length, half));
  if (!veins) {
    page.shape(d, width);
    page.line(trace(map, [["M", 0, 0], ["L", length * 0.98, 0]]), width - 2);
    page.tint(before);
    return;
  }
  page.inside(d, () => {
    page.line(trace(map, [["M", 0, 0], ["L", length, 0]]), width - 2);
    for (let i = 1; i <= veins; i++) {
      const u = length * (i / (veins + 1)) * 0.92;
      [-1, 1].forEach((side) => page.line(trace(map, [["M", u, 0], ["Q", u + half * 0.55, side * half * 0.6, u + half * 1.15, side * half * 1.5]]), width - 2));
    }
  }, width);
  page.tint(before);
}

export function flower(page, x, y, r, { petals = 8, layers = 2, kind = "round", turn = 0, heart = 0.26, detail, seeds = false, width = 7, tints = ["pink", "blush", "sun"] } = {}) {
  const before = page.tint(tints[0]);
  for (let i = 0; i < layers; i++) {
    page.tint(tints[i % 2]);
    const outer = r * (1 - i * (0.78 - heart) / layers);
    ring(page, x, y, { kind, n: petals, r0: r * heart * 0.55, r1: outer, turn: turn + (i % 2 ? Math.PI / petals : 0), detail: i === 0 ? detail : undefined, width });
  }
  page.tint(tints[2]);
  page.shape(ellipse(x, y, r * heart), width);
  if (seeds) page.shape(ellipse(x, y, r * heart * 0.5), width - 2);
  page.tint(before);
}

export function cloud(page, x, y, w, width = 7) {
  const s = w / 200;
  const before = page.tint("paper");
  page.shape(trace((u, v) => [x + u * s, y + v * s], [["M", -84, 30], ["C", -118, 30, -116, -16, -76, -14], ["C", -74, -58, -14, -66, 2, -34], ["C", 22, -58, 66, -46, 64, -12], ["C", 108, -20, 116, 30, 78, 30], ["Z"]]), width);
  page.tint(before);
}

// 가까이 붙지 않게 흩어 놓은 자리
export function scatter(random, { count, minGap, inset = 0, area = [0, 0, W, H], tries = 4000 }) {
  const spots = [];
  for (let i = 0; i < tries && spots.length < count; i++) {
    const spot = [random.between(area[0] + inset, area[2] - inset), random.between(area[1] + inset, area[3] - inset)];
    if (spots.every(([x, y]) => Math.hypot(spot[0] - x, spot[1] - y) >= minGap)) spots.push(spot);
  }
  return spots;
}
