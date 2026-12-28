// 별과 카드: 오래된 점성술 책의 장식 카드 여섯 장.
import { W, H, createRandom, ellipse, facing, polar, poly, rect } from "./kit.mjs";
import { TAU, bezier, body, circle, curve, lerp, line, mix, range, smooth, stroke, toPath, within } from "./ink.mjs";

const CX = W / 2;
const UP = -Math.PI / 2;
const SIDES = [-1, 1];
const flip = (points) => points.map(([x, y]) => [W - x, y]);
const on = (side, points) => side < 0 ? points : flip(points);
const dot = (page, x, y, r) => page.ink(ellipse(x, y, r));

// 색을 정하고 흰 면과 외곽선을 놓는다.
const put = (page, tint, points, width = 4.4, weight = 0) => { page.tint(tint); body(page, points, { width, weight }); };

// 왼쪽 절반의 외곽선(위에서 아래로)을 좌우 대칭인 한 덩어리로 잇는다.
const whole = (points, step = 7) => { const left = curve(points, false, step); return [...left, ...flip(left).reverse().slice(1, -1)]; };

// 가운데 선을 따라 폭이 변하는 띠. at(t, s) 는 길이 t(0~1), 폭 s(-1~1) 의 자리. 불꽃·깃털·물줄기·뱀이 모두 이것이다.
function ribbon(spine, half) {
  const n = spine.length - 1;
  const at = (t, s = 0) => {
    const q = Math.max(0, Math.min(1, t)) * n; const i = Math.min(n - 1, Math.floor(q)); const [x, y] = mix(spine[i], spine[i + 1], q - i);
    const [a, b] = [spine[Math.max(0, i - 1)], spine[Math.min(n, i + 2)]]; const k = half(t) * s / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    return [x + (b[1] - a[1]) * k, y - (b[0] - a[0]) * k];
  };
  const side = (s, from = 0, to = 1) => range(Math.max(3, Math.ceil(n * (to - from))) + 1, (_, t) => at(lerp(from, to, t), s));
  // 끝이 둥글게 닫히도록 끝 쪽을 더 촘촘히 찍는다.
  const edge = (s) => range(Math.max(22, Math.ceil(n * 1.5)), (_, t) => at(1 - (1 - t) ** 1.9, s));
  return { at, side, outline: [...edge(1), ...edge(-1).reverse()], cross: (t, bend = 0) => range(9, (_, u) => at(t + bend * (1 - (2 * u - 1) ** 2), 2 * u - 1)) };
}
const sway = (from, to, bend) => bezier(from, [lerp(from[0], to[0], 0.33) - (to[1] - from[1]) * bend, lerp(from[1], to[1], 0.33) + (to[0] - from[0]) * bend], [lerp(from[0], to[0], 0.7) - (to[1] - from[1]) * bend, lerp(from[1], to[1], 0.7) + (to[0] - from[0]) * bend], to, 8);

// 깃털이나 꽃잎 한 장
function plume(page, from, to, width, { bend = 0.08, fat = 0.45, root = 0.4, flow = 0, rib = false, veins = 0, thick = 4.2, weight = 3 } = {}) {
  const half = (t) => width / 2 * (t < fat ? lerp(root, 1, Math.sin(t / fat * Math.PI / 2)) : Math.max(0, Math.cos((t - fat) / (1 - fat) * Math.PI / 2)) ** 0.7); const shape = ribbon(sway(from, to, bend), half);
  within(page, shape.outline, () => {
    if (rib) line(page, shape.side(0), thick * 0.8);
    range(veins, (i) => SIDES.forEach((s) => { const t = lerp(0.12, 0.72, i / veins); stroke(page, [shape.at(t, 0), shape.at(t + 0.07, s * 0.42), shape.at(t + 0.12, s * 0.8)], { from: 4, mid: 3, to: 0.6, peak: 0.1 }); }));
    range(flow, (i) => { const s = flow === 1 ? 0 : lerp(-0.45, 0.45, i / (flow - 1)); stroke(page, shape.side(s, 0.02, 0.6 + (i % 2) * 0.12), { from: 4, mid: 3, to: 0.6, peak: 0.2 }); });
  }, { width: thick, weight });
}

// 결정처럼 면이 갈라진 별. 뾰족한 끝마다 밝은 쪽과 어두운 쪽이 있다.
function star(page, x, y, r, { n = 8, waist = 0.36, long = [1, 0.66], turn = 0, tints = ["yellow", "sun"], width = 4.4 } = {}) {
  range(n).sort((a, b) => b % 2 - a % 2 || a - b).forEach((i) => {
    const a = UP + turn + i / n * TAU; const tip = polar(x, y, r * long[i % long.length], a);
    SIDES.forEach((s) => { page.tint(tints[(s + 1) / 2]); body(page, [[x, y], polar(x, y, r * waist, a + s * Math.PI / n), tip], { width, weight: 0 }); });
  });
}
// 오목한 네 갈래 작은 별
const twinkle = (page, x, y, r, tint = "yellow", width = 3.6) => { page.tint(tint); body(page, range(4).flatMap((i) => bezier(polar(x, y, r, UP + i * TAU / 4), polar(x, y, r * 0.4, UP + i * TAU / 4), polar(x, y, r * 0.4, UP + (i + 1) * TAU / 4), polar(x, y, r, UP + (i + 1) * TAU / 4), 5).slice(1)), { width, weight: 0 }); };
const rays = (page, [x, y], n, tints, { turn = 0, r0 = 0, r1 = 1300, width = 4.4 } = {}) => range(n, (i) => {
  const a = turn + i / n * TAU;
  page.tint(tints[i % tints.length]); page.shape(poly([polar(x, y, r0, a), polar(x, y, r1, a), polar(x, y, r1, a + TAU / n), polar(x, y, r0, a + TAU / n)]), width);
});

function eye(page, x, y, w, { iris = ["teal", "water"], white = "paper", open = 0.6 } = {}) {
  const lid = (k) => bezier([x - w, y], [x - w * 0.5, y - w * k], [x + w * 0.5, y - w * k], [x + w, y], 5);
  page.tint(white); within(page, [...lid(open * 1.36), ...lid(-open * 1.2).reverse().slice(1, -1)], () => {
    put(page, iris[0], circle(x, y - w * 0.03, w * 0.43, 48)); put(page, iris[1], circle(x, y - w * 0.03, w * 0.29, 36), 3.4);
    range(20, (i) => stroke(page, [polar(x, y - w * 0.03, w * 0.42, i / 20 * TAU), polar(x, y - w * 0.03, w * 0.36, i / 20 * TAU), polar(x, y - w * 0.03, w * 0.33, i / 20 * TAU)], { from: 3, mid: 2.6, to: 0.6 }));
    dot(page, x, y - w * 0.03, w * 0.19);
  }, { width: 5, weight: 0 });
  page.tint("paper"); page.shape(toPath(circle(x - w * 0.12, y - w * 0.16, w * 0.075, 14)), 1); stroke(page, lid(open * 1.4), { from: 3, mid: w * 0.1, to: 3, peak: 0.5 });
}

// ── 액자 ── 겹테두리는 여섯 장이 같고, 테두리 무늬(unit)와 모서리(corner)가 카드마다 다르다.
const corners = (draw) => SIDES.forEach((sx) => SIDES.forEach((sy) => draw((points) => points.map(([u, v]) => [sx < 0 ? u : W - u, sy < 0 ? v : H - v]))));
const almond = (m, h, k) => [...bezier(m(-h, 0), m(-h * 0.45, -k), m(h * 0.45, -k), m(h, 0), 6), ...bezier(m(h, 0), m(h * 0.45, k), m(-h * 0.45, k), m(-h, 0), 6).slice(1, -1)];
const hoop = (a, b) => `M${a} ${a}H${W - a}V${H - a}H${a}ZM${b} ${b}V${H - b}H${W - b}V${b}Z`;
function frame(page, { tints: [edge, ground, lip], counts, unit, corner, size = 118 }) {
  page.tint(lip); page.shape(hoop(20, 82), 6); page.tint(ground); page.shape(hoop(20, 66), 5); page.tint(edge); page.shape(hoop(-12, 20), 6);
  [[CX, 43, 0, W, counts[0]], [CX, H - 43, Math.PI, W, counts[0]], [43, H / 2, UP, H, counts[1]], [W - 43, H / 2, -UP, H, counts[1]]].forEach(([x, y, angle, length, count]) => {
    const step = (length - size * 2) / count; const m = facing(x, y, angle);
    range(count, (i) => unit((u, v) => m((i + 0.5 - count / 2) * step + u, v), step, i));
  });
  corners(corner);
}
// 모서리에서 부챗살로 퍼지는 꽃잎 (0,0 이 바깥 모서리)
function fan(page, m, { r0 = 44, r1 = 128, n = 5, tints, heart, at = 12, kind = "round" }) {
  range(n).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2)).forEach((i) => {
    const a = (i + 0.5) / n * TAU / 4; const h = TAU / 4 / n * 0.62;
    page.tint(tints[i % tints.length]);
    const p = (r, k) => polar(at, at, r, a + k * h);
    body(page, m([p(0, 0), ...(kind === "round" ? bezier(p(r0, -0.8), p(r1 * 0.86, -1.15), p(r1 * 1.03, -0.8), p(r1, 0), 6) : bezier(p(r0, -0.9), p(r1 * 0.6, -1.3), p(r1 * 0.8, -0.3), p(r1, 0), 6)), ...(kind === "round" ? bezier(p(r1, 0), p(r1 * 1.03, 0.8), p(r1 * 0.86, 1.15), p(r0, 0.8), 6) : bezier(p(r1, 0), p(r1 * 0.8, 0.3), p(r1 * 0.6, 1.3), p(r0, 0.9), 6)).slice(1)]), { width: 4.4, weight: 0 });
  });
  put(page, heart, m([[-14, -14], ...range(13, (_, t) => polar(at, at, r0, lerp(-0.45, TAU / 4 + 0.45, t)))]), 5);
}

// ── 1. 해 ──
function sunflower(page, x, y, r, { turn = 0, petals = 14 } = {}) {
  [[1, 0.5, "orange"], [0.92, 0, "yellow"]].forEach(([k, shift, tint]) => {
    page.tint(tint);
    range(petals, (i) => { const a = turn + (i + shift) / petals * TAU; plume(page, polar(x, y, r * 0.36, a), polar(x, y, r * k, a), r * 0.36, { bend: i % 2 ? 0.07 : -0.05, flow: 1, fat: 0.4, thick: 4.4, weight: shift ? 0 : 3 }); });
  });
  put(page, "brick", circle(x, y, r * 0.44), 5, 4); put(page, "cocoa", circle(x, y, r * 0.24), 3.6);
  range(54, (i) => { const q = Math.sqrt((i + 20) / 74) * r * 0.4; if (q > r * 0.27) dot(page, ...polar(x, y, q, i * 2.39996), r * 0.014 + q * 0.014); });
}

function sun(page) {
  const c = [CX, 452];
  rays(page, c, 24, ["teal", "waterDeep"], { turn: TAU / 48 });
  frame(page, { tints: ["brick", "cream", "orange"], counts: [6, 8],
    unit(m, step) { page.tint("coral"); const h = step / 2; body(page, [...bezier(m(-h, -21), m(-h * 0.5, -14), m(-h * 0.3, 2), m(0, 21), 6), ...bezier(m(0, 21), m(h * 0.3, 2), m(h * 0.5, -14), m(h, -21), 6).slice(1)], { width: 4, weight: 0 }); },
    corner: (m) => fan(page, m, { tints: ["orange", "yellow"], heart: "brick", r1: 140 })
  });
  const flame = (i, n, r1, wave, w) => {
    const a = UP + i / n * TAU; const spine = curve(range(8, (_, t) => polar(...c, lerp(150, r1, t), a + Math.sin(t * Math.PI * 1.9) * wave)), false, 8); const shape = ribbon(spine, (t) => w * (1 - t) ** 0.72);
    within(page, shape.outline, () => stroke(page, shape.side(0, 0, 0.8), { from: 4.4, mid: 4, to: 0.6, peak: 0.2 }), { width: 5, weight: 4 });
  };
  page.tint("red"); range(16, (i) => flame(i + 0.5, 16, 330, -0.1, 30)); star(page, ...c, 408, { n: 16, waist: 0.46, long: [1, 0.001], tints: ["yellow", "orange"], width: 5 });
  page.tint("coral"); range(8, (i) => flame(i + 0.5, 8, 392, 0.13, 40)); put(page, "orange", circle(...c, 196), 6, 5); put(page, "cream", circle(...c, 166), 5);
  range(48, (i) => stroke(page, [polar(...c, 193, i / 48 * TAU), polar(...c, 182, i / 48 * TAU), polar(...c, i % 2 ? 176 : 171, i / 48 * TAU)], { from: 5, mid: 4, to: 0.6 })); page.tint(["orange", "yellow"]);
  range(16, (i) => { const a = UP + (i + 0.5) / 16 * TAU; plume(page, polar(...c, 70, a), polar(...c, 164, a), 44, { bend: 0, root: 0.7, thick: 4 }); }); put(page, "coral", circle(...c, 112), 5);
  range(11, (i) => { const a = lerp(-0.86, 0.86, i / 10); const [x, y] = [c[0] + Math.sin(a) * 104, c[1] - 20 - Math.cos(a) * 46]; stroke(page, [[x, y], [x + Math.sin(a) * 13, y - 14], [x + Math.sin(a) * 24, y - 26 + Math.abs(a) * 8]], { from: 6, mid: 5, to: 0.6, peak: 0.1 }); });
  range(7, (i) => dot(page, c[0] + (i - 3) * 22, c[1] + 82 - Math.abs(i - 3) ** 2 * 3.4, 5 - Math.abs(i - 3) * 0.7)); eye(page, ...c, 104, { iris: ["teal", "waterDeep"] });
  put(page, "leafDark", [[-20, H + 20], ...curve([[-20, 990], [200, 960], [CX, 1000], [696, 960], [916, 990]]), [916, H + 20]], 4.6); page.tint(["leaf", "leafDark"]);
  SIDES.forEach((s) => [[[318, 1130], [346, 838], 108, -0.12], [[90, 1130], [58, 850], 104, 0.1], [[160, 1130], [128, 822], 104, -0.08]].forEach(([a, b, w, bend]) => plume(page, on(s, [a])[0], on(s, [b])[0], w, { bend: -s * bend, rib: true, veins: 4, root: 0.8, thick: 4.6 })));
  [[232, 912, 92], [664, 912, 92]].forEach(([x, y, r]) => sunflower(page, x, y, r, { petals: 9, turn: 0.1 }));
  sunflower(page, 118, 1100, 168, { turn: 0.1 }); sunflower(page, 778, 1100, 168, { turn: 0.1 }); sunflower(page, 448, 1078, 206, { petals: 16 });
}

// ── 2. 달을 받친 가재 ──
function phase(page, x, y, r, k) {
  // k: -1 그믐 → 0 보름 → 1 초승. 밝은 쪽이 바깥을 본다.
  put(page, "purple", circle(x, y, r));
  if (!k) put(page, "cream", circle(x, y, r), 4.4, 2);
  if (!k || Math.abs(k) === 1) return;
  const s = Math.sign(k); const q = 1 - Math.abs(k) * 2;
  put(page, "cream", [...range(17, (_, t) => polar(x, y, r, UP + s * t * Math.PI)), ...range(15, (_, t) => { const a = Math.PI / 2 - (t * 0.94 + 0.03) * Math.PI; return [x - s * Math.cos(a) * r * q, y + Math.sin(a) * r]; })]);
}

function lobster(page) {
  // 더듬이와 다리는 몸 뒤로
  SIDES.forEach((s) => {
    stroke(page, on(s, curve([[424, 610], [340, 566], [262, 640], [196, 800], [128, 930], [118, 1040], [176, 1078], [206, 1030], [174, 1004]], false, 8)), { from: 9, mid: 7, to: 3, peak: 0.2 }); page.tint(["coral", "orange"]);
    range(4, (i) => {
      const [x, y] = [370 + i * 5, 700 + i * 26]; const [knee, foot] = [[232 - i * 4 + (i === 3 ? 14 : 0), 716 + i * 60], [150 + i * 10, 818 + i * 74]];
      const leg = ribbon(on(s, curve([[x, y], mix([x, y], knee, 0.6).map((v, k) => v - k * 16), knee, mix(knee, foot, 0.5).map((v, k) => v - (k ? 6 : 10)), foot], false, 8)), (t) => lerp(15, 2, t ** 1.4) + (Math.abs(t - 0.56) < 0.05 ? 3 : 0));
      within(page, leg.outline, () => line(page, leg.cross(0.56), 4), { width: 4.4, weight: 3 });
    });
  });
  // 꼬리 부채
  [[-1.16, 152, 74], [1.16, 152, 74], [-0.6, 160, 78], [0.6, 160, 78], [0, 158, 70]].forEach(([a, r, w], i) => { page.tint(i === 4 ? "orange" : i < 2 ? "red" : "coral"); plume(page, polar(CX, 976, 30, -UP - a), polar(CX, 976, r, -UP - a), w, { bend: 0, fat: 0.66, root: 0.3, flow: 3, rib: false, thick: 5 }); });
  range(6, (k) => 5 - k).forEach((i) => {
    const [y, w] = [826 + i * 31, 88 - i * 6.4];
    page.tint(i % 2 ? "red" : "coral"); within(page, whole([[CX, y - 34], [CX - w * 0.7, y - 28], [CX - w, y - 4], [CX - w - 16, y + 34], [CX - w * 0.72, y + 20], [CX - w * 0.4, y + 26], [CX, y + 30]]), () => SIDES.forEach((s) => stroke(page, on(s, curve([[CX - w * 0.74, y + 18], [CX - w * 0.6, y + 2], [CX - w * 0.6, y - 20]])), { from: 4, mid: 3, to: 0.6 })), { width: 4.8, weight: 3 });
    put(page, "yellow", whole([[CX, y - 6], [CX - 13, y + 8], [CX, y + 22]], 4), 3.6);
  });
  // 팔과 집게
  SIDES.forEach((s) => {
    const part = (points, tint, draw = () => {}) => { page.tint(tint); within(page, on(s, curve(points, true, 7)), draw, { width: 5, weight: 4 }); };
    part([[392, 640], [330, 626], [286, 660], [262, 690], [282, 716], [330, 690], [388, 684]], "coral");
    part([[296, 664], [262, 640], [222, 612], [180, 612], [172, 648], [214, 684], [256, 714], [292, 706]], "red", () => range(3, (i) => dot(page, on(s, [[214 + i * 22, 640 + i * 15]])[0][0], 640 + i * 15, 5)));
    const m = facing(196, 626, -1.42, 1.06); const finger = [m(128, 30), m(126, 62), m(172, 76), m(228, 62), m(284, 16), m(232, 30), m(214, 22), m(196, 32), m(176, 22), m(156, 26)];
    part(finger, "orange", () => stroke(page, on(s, curve([m(140, 52), m(180, 58), m(226, 46), m(262, 26)])), { from: 4, mid: 3.4, to: 0.6 }));
    part([m(0, -24), m(36, -58), m(100, -80), m(176, -72), m(246, -40), m(296, 4), m(248, -10), m(230, -2), m(210, -14), m(190, -4), m(168, -14), m(150, 8), m(138, 40), m(96, 54), m(44, 48), m(0, 24)], "red", () => {
      put(page, "coral", on(s, curve([m(24, -8), m(52, -44), m(108, -56), m(136, -30), m(118, 20), m(78, 34), m(40, 26)], true, 6)), 4);
      twinkle(page, ...on(s, [m(80, -10)])[0], 33, "yellow", 3.6); stroke(page, on(s, curve([m(150, -48), m(200, -38), m(246, -20)])), { from: 4, mid: 3.4, to: 0.6 });
    });
  });
  // 등딱지
  page.tint("red"); within(page, whole([[CX, 512], [430, 566], [398, 600], [362, 664], [352, 732], [368, 800], [410, 834], [CX, 842]]), () => {
    put(page, "coral", whole([[CX, 560], [430, 600], [404, 660], [398, 700], [420, 716], [CX, 700]])); put(page, "orange", whole([[CX, 722], [396, 738], [380, 772], [408, 812], [CX, 822]]));
    range(3, (i) => SIDES.forEach((s) => dot(page, CX + s * (76 - i), 668 + i * 24, 4.4)));
  }, { width: 6, weight: 5 });
  twinkle(page, CX, 770, 38, "yellow", 4); phase(page, CX, 648, 24, 0); SIDES.forEach((s) => { dot(page, CX + s * 40, 588, 12); page.tint("paper"); page.shape(toPath(circle(CX + s * 40 - 4, 584, 3.4, 10)), 1); });
}

function moon(page) {
  const c = [CX, 366];
  rays(page, c, 20, ["navy", "night"], { turn: TAU / 40 }); put(page, "purple", circle(...c, 292), 5); put(page, "navy", circle(...c, 218), 5);
  // 물결. 봉우리마다 끝이 말린다.
  range(8, (i) => {
    const y = 616 + i * 74; const step = W / 4;
    page.tint(["waterDeep", "teal", "skyDeep"][i % 3]);
    const crest = range(6, (k) => { const x = (k - (i % 2 ? 0.5 : 0)) * step - 40; return bezier([x, y + 26], [x + step * 0.5, y + 30], [x + step * 0.7, y - 26], [x + step, y + 26], 9); }).flat();
    body(page, [[-40, H + 40], ...crest, [W + 80, H + 40]], { width: 4.6, weight: 0 });
    range(6, (k) => { const x = (k - (i % 2 ? 0.5 : 0)) * step - 40; [[16, 0.3, 1.02], [30, 0.46, 0.9]].forEach(([low, a, b]) => stroke(page, bezier([x, y + 26 + low], [x + step * 0.5, y + 30 + low], [x + step * 0.7, y - 26 + low], [x + step, y + 26 + low], 9).filter((_, j, all) => j / all.length > a && j / all.length < b), { from: 0.6, mid: 4, to: 0.6 })); });
  });
  frame(page, { tints: ["navy", "cream", "sun"], counts: [7, 10],
    unit(m, step) { const h = step / 2; [[1, "waterDeep"], [0.52, "red"]].forEach(([k, tint]) => { put(page, tint, [...range(15, (_, t) => { const a = Math.PI * t; return m(-Math.cos(a) * h * k, -21 + Math.sin(a) * 38 * k); })], 4); }); },
    corner(m) { put(page, "night", m([[-14, -14], [128, -14], ...range(13, (_, t) => polar(20, 20, 112, t * TAU / 4)), [-14, 128]]), 5); put(page, "cream", m(circle(62, 62, 40))); put(page, "purple", m(circle(72, 72, 26)), 4); }
  });
  range(9, (i) => phase(page, ...polar(...c, 255, UP + (i - 4) * 0.36), Math.abs(i - 4) === 4 ? 26 : 30, (i - 4) / 4)); range(5, (i) => twinkle(page, ...polar(...c, i === 2 ? 0 : 176, UP + (i - 2) * 0.48), 25, "yellow", 3.2));
  // 누운 초승달
  const outer = range(60, (_, t) => polar(...c, 172, lerp(-0.42, Math.PI + 0.42, t))); const [tipR, tipL] = [outer[0], outer[59]];
  const bowl = (k, shrink = 1) => range(40, (_, t) => { const a = lerp(Math.PI, 0, t); return [CX + Math.cos(a) * (tipR[0] - CX) * shrink, tipL[1] + Math.sin(a) * k]; });
  page.tint("cream"); within(page, [...outer, ...bowl(128).slice(1, -1)], () => {
    range(15, (i) => { const a = lerp(0.12, Math.PI - 0.12, i / 14); stroke(page, [polar(...c, 170, a), polar(...c, 156, a), polar(...c, 146, a)], { from: 5, mid: 4, to: 0.6 }); });
    put(page, "yellow", [...bowl(128), ...bowl(172, 0.93).reverse()], 4);
  }, { width: 6, weight: 5 });
  star(page, CX, 330, 122, { n: 8, waist: 0.34, long: [1, 0.62], tints: ["yellow", "sun"] }); put(page, "coral", circle(CX, 330, 20), 4); lobster(page);
}

// ── 3. 별 ──
const spandrel = (points) => `M82 82H${W - 82}V${H - 82}H82Z` + toPath(points);
function jar(page, s, x, y, angle, k) {
  const m = facing(x, y, angle, k);
  const half = (sign) => curve([[-150, 0], [-150, 24], [-142, 32], [-130, 24], [-118, 13], [-98, 24], [-56, 54], [-10, 66], [28, 52], [52, 24], [84, 17], [112, 22], [126, 40], [132, 40], [132, 0]].map(([u, v]) => m(u, v * sign)), false, 5);
  SIDES.forEach((sign) => { page.tint("yellow"); page.tube(toPath(on(s, bezier(m(78, sign * 14), m(106, sign * 100), m(30, sign * 124), m(6, sign * 58))), false), 10, 5); });
  page.tint("rose"); within(page, on(s, [...half(1), ...half(-1).reverse()]), () => {
    const across = (u) => bezier(m(u, -90), m(u - 14, -40), m(u - 14, 40), m(u, 90)); const band = (a, b, tint) => { put(page, tint, on(s, [...across(a), ...across(b).reverse()])); };
    band(-104, 26, "blush"); band(-28, 2, "cream"); range(5, (i) => dot(page, ...on(s, [m(-22, (i - 2) * 24)])[0], 6));
    page.tint("rose"); [-1, 0, 1].forEach((i) => body(page, on(s, [m(-114, i * 7 - 4), m(-114, i * 7 + 4), m(-34, i * 34 + 15), m(-34, i * 34 - 15)]), { width: 4.4, weight: 0 }));
    band(50, 66, "yellow"); band(110, 150, "yellow"); band(-160, -128, "yellow");
  }, { width: 5.4, weight: 5 });
}

function stars(page) {
  const c = [CX, 372];
  // 별에서 번져 나가는 하늘
  [[700, "purple"], [376, "mauve"], [284, "blush"], [208, "cream"]].forEach(([r, tint], i) => {
    put(page, tint, range(256, (k) => polar(...c, r + Math.abs(Math.cos(k / 256 * TAU * 8 + (i % 2) * Math.PI / 2)) ** 0.7 * 26, UP + k / 256 * TAU)), 4.6);
  });
  // 못의 물결
  range(2, (i) => { page.tint(["navy", "night"][i % 2]); const y = 806 + i * 150; body(page, [[-20, H + 20], ...range(40, (_, t) => [lerp(-20, W + 20, t), y + Math.sin(t * Math.PI) * -56 + Math.sin(t * 34 + i * 2) * 5]), [W + 20, H + 20]], { width: 4.2, weight: 0 }); });
  // 못가의 붓꽃 잎
  SIDES.forEach((s) => [[70, 1150, 118, 700, 0.1], [176, 1150, 104, 850, -0.1]].forEach(([x0, y0, x1, y1, bend], i) => { page.tint("pine"); plume(page, ...on(s, [[x0, y0], [x1, y1]]), 46, { bend: bend * -s, flow: 2, root: 0.8, fat: 0.3, thick: 4.4 }); }));
  frame(page, { tints: ["plum", "cream", "yellow"], counts: [4, 6],
    unit(m, step) {
      const h = step / 2; put(page, "purple", almond(m, h, 20), 4);
      range(5, (i) => dot(page, ...m((i - 2) * h * 0.3, 0), [3, 4.4, 7, 4.4, 3][i]));
    },
    corner() {}
  });
  const arc = range(80, (_, t) => polar(CX, 452, 352, lerp(0, -Math.PI, t)));
  page.tint("plum"); page.shape(spandrel([...arc, [CX - 352, H - 96], [CX + 352, H - 96]]), 5);
  SIDES.forEach((s) => range(3, (i) => { page.tint(["blush", "rose", "blush"][i]); plume(page, ...on(s, [[96, 96], polar(88, 88, i === 1 ? 150 : 128, 0.24 + i * 0.545)]), i === 1 ? 62 : 48, { bend: 0, fat: 0.6, flow: 1, thick: 4.4 }); }));
  corners((at) => { put(page, "plum", at([[-14, -14], [112, -14], [112, 112], [-14, 112]]), 5); put(page, "yellow", at(range(16, (i) => polar(52, 52, i % 2 ? 26 : i % 4 ? 44 : 54, i * TAU / 16)))); put(page, "rose", at(circle(52, 52, 13)), 4); });
  star(page, ...c, 316, { n: 8, waist: 0.25, long: [1, 0.62], tints: ["yellow", "sun"], width: 5 }); put(page, "rose", circle(...c, 60), 5, 3);
  page.tint("cream"); range(6, (i) => plume(page, polar(...c, 14, UP + i * TAU / 6), polar(...c, 55, UP + i * TAU / 6), 42, { bend: 0, root: 0.6, thick: 3.6, weight: 0 })); put(page, "sun", circle(...c, 17), 4);
  // 두 병에서 쏟아진 물이 가운데로 떨어졌다가 바깥으로 말려 나간다
  SIDES.forEach((s) => {
    const flow = (points, hub, r, turns, wide, tints) => {
      const spine = smooth([...curve([...points, polar(...hub, r, 0)], false, 8).slice(0, -1), ...range(110, (_, t) => polar(...hub, lerp(r, wide * 0.42, t ** 0.92), t * turns))], false, 6);
      const from = points.length * 0.07; const water = ribbon(on(s, spine), (t) => t < from ? lerp(wide * 0.55, wide, Math.sin(t / from * Math.PI / 2)) : lerp(wide, 3, ((t - from) / (1 - from)) ** 1.1)); const n = tints.length;
      tints.forEach((tint, i) => { put(page, tint, [...water.side(i / n * 2 - 1), ...water.side((i + 1) / n * 2 - 1).reverse()], 3.6); });
      SIDES.forEach((k) => line(page, water.side(k), 5.4));
    };
    flow([[262, 698], [296, 726], [314, 772]], [224, 832], 86, 7.4, 33, ["water", "foam", "teal"]); flow([[266, 692], [322, 716], [374, 782], [388, 880]], [256, 980], 126, 9.2, 45, ["teal", "foam", "water", "teal"]);
  });
  SIDES.forEach((s) => jar(page, s, 186, 640, 0.62, 1));
  [[-0.9, 118], [0.9, 118], [-0.45, 138], [0.45, 138], [0, 150]].forEach(([a, r], i) => { page.tint(i < 2 ? "rose" : i < 4 ? "blush" : "cream"); plume(page, [CX, 1132], polar(CX, 1132, r, UP + a), 74, { bend: 0, fat: 0.55, flow: 2, thick: 4.8 }); });
  [[158, 330], [250, 196], [250, 500]].forEach(([x, y], i) => SIDES.forEach((s) => twinkle(page, s < 0 ? x : W - x, y, i ? 30 : 36, "yellow"))); twinkle(page, CX, 742, 34, "yellow");
}

// ── 4. 행운의 수레바퀴 ──
// 황도 열두 별자리의 기호. 숫자 하나짜리는 속을 채운 점이다.
const SIGNS = [
  [[[0, 1], [0, 0], [-0.15, -0.7], [-0.55, -1], [-0.95, -0.75], [-0.85, -0.3]], [[0, 1], [0, 0], [0.15, -0.7], [0.55, -1], [0.95, -0.75], [0.85, -0.3]]],
  [[[-0.85, -1], [-0.55, -0.35], [0, -0.12], [0.55, -0.35], [0.85, -1]], [[0, -0.12], [-0.6, 0.12], [-0.6, 0.8], [0, 1], [0.6, 0.8], [0.6, 0.12], [0, -0.12]]],
  [[[-0.36, -0.75], [-0.36, 0.75]], [[0.36, -0.75], [0.36, 0.75]], [[-0.9, -1], [0, -0.7], [0.9, -1]], [[-0.9, 1], [0, 0.7], [0.9, 1]]],
  [[[-0.9, -0.3], [-0.4, -0.85], [0.3, -0.85], [0.95, -0.5]], [[0.9, 0.3], [0.4, 0.85], [-0.3, 0.85], [-0.95, 0.5]], [-0.6, -0.25], [0.6, 0.25]],
  [[[-0.45, 0.4], [-0.6, -0.3], [-0.25, -0.95], [0.3, -0.9], [0.45, -0.35], [0.2, 0.35], [0.35, 0.9], [0.85, 0.7]], [-0.55, 0.45]],
  [[[-0.95, -0.8], [-0.7, -0.6], [-0.7, 0.75]], [[-0.7, -0.5], [-0.4, -0.9], [-0.15, -0.55], [-0.15, 0.75]], [[-0.15, -0.5], [0.15, -0.9], [0.4, -0.55], [0.4, 0.5], [0.95, 1]], [[0.78, -0.5], [1, -0.05], [0.7, 0.55], [0.05, 1.05]]],
  [[[-0.95, 0.85], [0.95, 0.85]], [[-0.95, 0.38], [-0.35, 0.38], [-0.55, -0.25], [0, -0.85], [0.55, -0.25], [0.35, 0.38], [0.95, 0.38]]],
  [[[-0.95, -0.8], [-0.7, -0.6], [-0.7, 0.75]], [[-0.7, -0.5], [-0.4, -0.9], [-0.15, -0.55], [-0.15, 0.75]], [[-0.15, -0.5], [0.15, -0.9], [0.4, -0.55], [0.4, 0.6], [0.95, 0.65]], [[0.7, 0.35], [0.97, 0.65], [0.75, 1]]],
  [[[-0.85, 0.85], [0.85, -0.85]], [[0.1, -0.88], [0.85, -0.85], [0.88, -0.1]], [[-0.6, 0], [0, 0.6]]],
  [[[-0.95, -0.75], [-0.6, -0.5], [-0.55, 0.45]], [[-0.55, -0.3], [-0.2, -0.85], [0.1, -0.4], [0.1, 0.5], [-0.35, 1]], [[0.1, 0.3], [0.5, -0.05], [0.9, 0.35], [0.5, 0.75], [0.1, 0.4]]],
  [[[-1, -0.1], [-0.55, -0.6], [-0.2, -0.1], [0.2, -0.6], [0.55, -0.1], [1, -0.6]], [[-1, 0.6], [-0.55, 0.1], [-0.2, 0.6], [0.2, 0.1], [0.55, 0.6], [1, 0.1]]],
  [[[-0.85, -0.95], [-0.35, 0], [-0.85, 0.95]], [[0.85, -0.95], [0.35, 0], [0.85, 0.95]], [[-0.85, 0], [0.85, 0]]]
];
const gear = (x, y, r, n, depth, turn = 0) => range(n, (i) => [[0, 0], [0.12, 1], [0.44, 1], [0.56, 0]].map(([k, d]) => polar(x, y, r + d * depth, turn + (i + k) / n * TAU))).flat();
// 여러 덩이가 한 몸으로 붙은 구름. 테두리를 모두 그은 뒤 안쪽을 덮어 한 칸으로 만든다.
function cloud(page, x, y, k, s, tint) {
  const lobes = [[-104, 34, 44], [-62, -18, 50], [6, -50, 62], [74, -12, 50], [116, 36, 42]].map(([u, v, r]) => [x + u * k * s, y + v * k, r * k]); const base = (gap) => rect(x - 136 * k + gap, y - 6 * k, 272 * k - gap * 2, H);
  page.tint(tint); page.shape(base(0), 5.4); lobes.forEach((lobe) => page.shape(ellipse(...lobe), 5.4)); page.shape(base(2.6), 0); lobes.forEach(([a, b, r]) => page.shape(ellipse(a, b, r - 2.6), 0));
  lobes.slice(1, 4).forEach(([a, b, r], i) => stroke(page, range(40, (_, t) => polar(a, b + r * 0.04, r * lerp(0.76, 0.1, t), UP - s * (i ? 1.5 : 2) + s * t * 9)), { from: 1, mid: 5, to: 1.6 }));
}

function wheel(page) {
  const c = [CX, 640];
  rays(page, c, 36, ["cream", "sand"]);
  frame(page, { tints: ["navy", "cream", "red"], counts: [8, 11],
    unit(m, step) { const h = step / 2; put(page, "teal", [m(-h, 21), m(0, -20), m(h, 21)], 4); put(page, "navy", [m(-h * 0.46, 21), m(0, 0), m(h * 0.46, 21)], 3.6); },
    corner(m) {
      put(page, "red", m([[-14, -14], [118, -14], [118, 118], [-14, 118]]), 5); put(page, "sun", m(gear(52, 52, 38, 10, 14))); put(page, "cream", m(circle(52, 52, 22)), 4);
      const [[x, y]] = m([[52, 52]]); dot(page, x, y, 7);
    }
  });
  // 날개 한 쌍이 바퀴를 품는다
  SIDES.forEach((s) => {
    const p = [404, 196];
    [[1, 11, 66, ["navy", "teal"]], [0.66, 9, 58, ["cream"]], [0.4, 7, 48, ["teal"]]].forEach(([k, n, w, tints]) => range(n, (i) => {
      const t = i / (n - 1); const a = lerp(1.75, 3.42, t); const length = k * (170 + 190 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) - 46 * t ** 3);
      page.tint(tints[i % tints.length]);
      plume(page, ...on(s, [polar(...p, 20, a), polar(...p, length, a)]), w, { bend: s * 0.1, fat: 0.7, root: 0.25, rib: k === 1, flow: k === 1 ? 0 : 1, thick: 4.6 });
    }));
  });
  SIDES.forEach((s) => { const [x, y] = on(s, [[142, 1004]])[0]; put(page, "brick", gear(x, y, 88, 14, 20), 5, 4); put(page, "sun", circle(x, y, 56), 4.6); range(6, (i) => line(page, [polar(x, y, 20, i * TAU / 6), polar(x, y, 56, i * TAU / 6)], 5)); put(page, "red", circle(x, y, 20), 4.6); });
  // 바퀴: 톱니 → 테 → 황도 열두 칸 → 눈금 → 바큇살 → 굴대
  put(page, "brick", gear(...c, 366, 36, 26, -0.05), 6, 6); put(page, "sun", circle(...c, 354), 5); range(36, (i) => dot(page, ...polar(...c, 342, (i + 0.5) / 36 * TAU), 4.4));
  SIGNS.forEach((sign, i) => {
    const a = UP + (i + 0.5) / 12 * TAU; const h = TAU / 24;
    put(page, ["navy", "teal"][i % 2], [...range(12, (_, t) => polar(...c, 330, a - h + t * h * 2)), ...range(10, (_, t) => polar(...c, 226, a + h - t * h * 2))], 5);
    const [x, y] = polar(...c, 280, a); const m = facing(x, y, a - UP, 25); put(page, "cream", circle(x, y, 41));
    sign.forEach((part) => { if (!Array.isArray(part[0])) dot(page, ...m(...part), 7.5); else line(page, part.length < 4 && part.length !== 3 ? part.map((q) => m(...q)) : curve(part.map((q) => m(...q)), false, 4), 5); });
  });
  put(page, "sun", circle(...c, 226), 5); range(72, (i) => line(page, [polar(...c, 224, i / 72 * TAU), polar(...c, i % 3 ? 216 : 210, i / 72 * TAU)], 3.6)); put(page, "red", circle(...c, 202), 5);
  range(8, (i) => { const a = UP + (i + 0.5) / 8 * TAU; page.tint("dusk"); plume(page, polar(...c, 78, a), polar(...c, 196, a), 104, { bend: 0, fat: 0.62, root: 0.4, thick: 4.4 }); twinkle(page, ...polar(...c, 146, a), 30, "cream"); });
  range(8, (i) => { const a = UP + i / 8 * TAU; const spoke = ribbon([polar(...c, 60, a), polar(...c, 100, a), polar(...c, 140, a), polar(...c, 204, a)].flatMap((q, k, all) => k < 3 ? range(8, (j) => mix(q, all[k + 1], j / 8)) : [q]), (t) => 7 + 8 * Math.sin(t * Math.PI) ** 2 + (t > 0.9 ? 5 : 0)); put(page, "cream", spoke.outline, 4.6, 2); });
  put(page, "navy", circle(...c, 90), 5.4, 4); star(page, ...c, 80, { n: 8, waist: 0.56, long: [1], tints: ["cream", "sun"], width: 4 }); put(page, "red", circle(...c, 22), 4.6);
  // 날개 사이의 해와 초승달
  put(page, "sun", range(32, (i) => polar(CX, 176, i % 2 ? 58 : 78, UP + i * TAU / 32)), 5, 3); put(page, "cream", circle(CX, 176, 46), 5); put(page, "navy", circle(CX, 164, 28));
  // 구름
  [[CX, 1044, 1.04, 1, "sky"], [266, 1072, 0.94, 1, "foam"], [636, 1072, 0.94, -1, "foam"], [88, 1096, 0.9, 1, "sky"], [808, 1096, 0.9, -1, "sky"], [348, 1140, 0.84, 1, "paper"], [548, 1140, 0.84, -1, "paper"], [176, 1176, 0.8, 1, "foam"], [720, 1176, 0.8, -1, "foam"], [CX, 1178, 0.74, 1, "sky"]].forEach((q) => cloud(page, ...q));
}

// ── 5. 은둔자의 등불 ──
function hermit(page) {
  const c = [226, 432];
  rays(page, c, 18, ["navy", "night"], { turn: 0.12 });
  // 등불빛은 멀어질수록 식는다. 고리마다 빛살이 반 칸씩 어긋난다.
  [[560, "purple"], [430, "mauve"], [312, "dusk"], [212, "yellow"]].forEach(([r, tint], i) => {
    put(page, tint, circle(...c, r), 4.8);
    if (i < 3) range(18, (k) => line(page, [polar(...c, r, 0.12 + (k + (i + 1) % 2 / 2) / 18 * TAU), polar(...c, [430, 312, 212][i], 0.12 + (k + (i + 1) % 2 / 2) / 18 * TAU)], 4.4));
    range(90, (k) => { const a = k / 90 * TAU; stroke(page, [polar(...c, r - 2, a), polar(...c, r - 9, a), polar(...c, r - (k % 2 ? 24 : 15), a)], { from: 3.6, mid: 3, to: 0.6, peak: 0.1 }); });
  });
  [[690, 176, 32], [560, 150, 26], [760, 318, 28], [716, 428, 27], [420, 128, 27]].forEach(([x, y, r]) => twinkle(page, x, y, r, "cream"));
  // 산. 등불 쪽 비탈이 밝다.
  const peak = (x, y, w, h, [light, dark, cap], seed) => {
    const random = createRandom(seed); const ridge = range(7, (_, t) => [x + (t ? random.between(-1, 1) * w * 0.06 : 0) + t * w * 0.06, y + h * t]);
    const [left, right] = SIDES.map((k) => range(7, (_, t) => [x + k * w / 2 * t + (t && t < 1 ? random.between(-1, 1) * w * 0.025 : 0), y + h * t ** 0.92]));
    put(page, light, [...left, ...ridge.slice().reverse()], 4.8); put(page, dark, [...right, ...ridge.slice().reverse()], 4.8);
    put(page, cap, [[x, y], left[1], left[2], ...[-22, 20, -10, 30, -16, 14, -14].map((v, i) => { const [a, b] = mix(left[2], right[2], (i + 1) / 8); return [a, b + v]; }), right[2], right[1]], 4.8);
    range(4, (i) => { const [a, b] = [ridge[i + 2], right[Math.min(6, i + 3)]]; stroke(page, [mix(a, b, 0.12), mix(a, b, 0.4), mix(a, b, 0.62)].map(([u, v], k) => [u, v + k * 8]), { from: 5, mid: 4, to: 0.6, peak: 0.2 }); });
  };
  peak(734, 560, 460, 560, ["lilac", "purple", "cream"], 5); peak(196, 760, 420, 420, ["lilac", "purple", "cream"], 9);
  // 골짜기의 안개
  [["cream", 962], ["lilac", 1012]].forEach(([tint, y], i) => { put(page, tint, [[-20, 1220], ...range(60, (_, t) => [lerp(-20, 916, t), y + Math.sin(t * 13 + i * 2.4) * 15]), [916, 1220]], 4.6); });
  frame(page, { tints: ["navy", "cream", "orange"], counts: [9, 13],
    unit(m, step, i) {
      const h = step / 2; const edge = (u) => bezier(m(u - 20, 21), m(u + 14, 14), m(u - 14, -14), m(u + 20, -21), 5);
      put(page, ["purple", "cream", "orange"][i % 3], [...edge(-h), ...edge(h).reverse()], 4.2);
    },
    corner(m) { put(page, "night", m([[-14, -14], [150, -14], [150, 20], [82, 82], [20, 150], [-14, 150]]), 5); put(page, "yellow", m(range(16, (i) => polar(50, 50, i % 2 ? 17 : i % 4 ? 26 : 42, i * TAU / 16))), 4); }
  });
  // 봉우리 끝의 바위
  const rock = [[196, 1220], [232, 1130], [300, 1080], [330, 1034], [420, 1012], [560, 1006], [690, 1030], [742, 1086], [800, 1122], [838, 1220]];
  page.tint("slate"); within(page, rock, () => {
    [["lilac", [[232, 1130], [300, 1080], [330, 1034], [420, 1012], [470, 1060], [400, 1110], [360, 1220], [196, 1220]]], ["slate", [[470, 1060], [560, 1006], [690, 1030], [640, 1100], [560, 1130], [400, 1110]]], ["lilac", [[640, 1100], [742, 1086], [800, 1122], [838, 1220], [600, 1220], [560, 1130]]]].forEach(([tint, points]) => { put(page, tint, points, 4.8); });
    [[250, 1140, 320, 1100], [280, 1180, 350, 1130], [430, 1150, 520, 1140], [660, 1150, 740, 1120], [450, 1040, 540, 1026]].forEach(([a, b, d, e]) => stroke(page, sway([a, b], [d, e], 0.08), { from: 0.8, mid: 5, to: 0.6 }));
  }, { width: 6, weight: 5 });
  // 지팡이와 갈고리
  page.tint("brick"); page.tube(toPath(curve([[352, 1064], [346, 800], [342, 500], [340, 280], [326, 190], [272, 150], [222, 172], [214, 214], [240, 228]], false, 8), false), 15, 5);
  // 바람에 날리는 망토. 주름 하나가 칸 하나다.
  const tops = curve([[430, 520], [480, 496], [560, 492], [640, 520]], false, 4); const hems = curve([[386, 1040], [470, 1072], [560, 1062], [648, 1026], [730, 968], [806, 890], [868, 790]], false, 6);
  const pick = (list, t) => { const q = t * (list.length - 1); const i = Math.min(list.length - 2, Math.floor(q)); return mix(list[i], list[i + 1], q - i); };
  const hem = (t) => { const [x, y] = pick(hems, t); return [x + Math.sin(t * 44) * 5, y + Math.sin(t * 44) * 13]; };
  const fold = (t) => { const [a, b] = [pick(tops, t), hem(t)]; return range(41, (_, q) => [0, 1].map((k) => { const p = [a, [lerp(a[0] - 30, a[0] + 50, t), lerp(a[1], b[1], 0.42)], [lerp(a[0], b[0], 0.3), lerp(a[1], b[1], 0.86) - t * 30], b]; return (1 - q) ** 3 * p[0][k] + 3 * (1 - q) ** 2 * q * p[1][k] + 3 * (1 - q) * q * q * p[2][k] + q ** 3 * p[3][k]; })); };
  page.tint("navy"); within(page, [...fold(0), ...range(90, (_, t) => hem(t)).slice(1, -1), ...fold(1).reverse()], () => {
    const n = 9;
    range(n, (i) => { put(page, ["teal", "navy"][i % 2], [...fold(i / n), ...range(10, (_, t) => hem(lerp(i / n, (i + 1) / n, t))), ...fold((i + 1) / n).reverse()], 4.8); });
    range(n, (i) => stroke(page, fold((i + 0.45) / n).slice(8, 32 - (i % 3) * 4), { from: 0.8, mid: 5, to: 0.6 }));
    const band = (q) => range(90, (_, t) => { const f = fold(t); return f[Math.round(40 * q)]; });
    put(page, "yellow", [...band(0.86), ...range(90, (_, t) => { const [x, y] = hem(t); return [x + 30 * t, y + 40]; }).reverse()], 4.8);
    page.tint("red"); range(11, (i) => { const f = fold((i + 0.5) / 11); const [x, y] = f[37]; const [u, v] = f[39]; const a = Math.atan2(v - y, u - x); const m = facing(x, y, a); body(page, [m(-21, 0), m(0, 17), m(21, 0), m(0, -17)], { width: 4, weight: 0 }); });
  }, { width: 6.4, weight: 6 });
  // 지팡이를 쥔 소매와 손
  page.tint("purple"); within(page, [...curve([[474, 500], [420, 520], [372, 534], [330, 548]]), ...curve([[322, 566], [330, 610], [356, 660], [404, 706], [462, 716]])], () => [[[338, 580], [400, 590], [460, 570]], [[352, 636], [404, 640], [460, 612]], [[336, 556], [330, 590], [350, 640]]].forEach((q) => stroke(page, curve(q), { from: 1, mid: 6, to: 0.8 })), { width: 6, weight: 6 });
  page.tint("dusk"); within(page, curve([[324, 540], [346, 532], [366, 542], [368, 570], [354, 590], [328, 588], [316, 566]], true, 5), () => range(3, (i) => line(page, [[318, 552 + i * 13], [344, 553 + i * 13]], 3.6)), { width: 5, weight: 3 });
  // 어깨 덮개
  const low = (t) => [lerp(394, 716, t), 664 + Math.sin(t * Math.PI) * 34 - t * 10];
  page.tint("purple"); within(page, [...curve([[508, 466], [456, 500], [416, 566], [394, 664]]), ...range(6, (i) => { const [u, v] = [low(i / 6), low((i + 1) / 6)]; return bezier(u, [u[0] + 6, u[1] + 38], [v[0] - 6, v[1] + 38], v, 6).slice(1); }).flat(), ...curve([[716, 654], [686, 566], [650, 502], [600, 466]])], () => {
    const trim = (k) => range(40, (_, t) => { const [x, y] = low(t * 1.1 - 0.05); return [x, y - k]; });
    put(page, "yellow", [...trim(34), ...trim(8).reverse()], 4.8);
    [[470, 520, 440, 612], [510, 540, 496, 640], [600, 540, 616, 640], [640, 530, 668, 612]].forEach(([a, b, d, e]) => stroke(page, sway([a, b], [d, e], 0.06), { from: 0.8, mid: 6, to: 0.6 }));
  }, { width: 6, weight: 6 });
  // 뒤에서 본 두건. 끝이 바람에 눕는다.
  page.tint("plum");
  const h = (points) => points.map(([u, v]) => [556 + (u - 556) * 0.78, 520 + (v - 520) * 0.8]);
  within(page, h(curve([[680, 292], [600, 284], [536, 300], [490, 350], [472, 420], [474, 486], [512, 524], [556, 536], [606, 522], [634, 482], [634, 420], [618, 366], [632, 322]], true, 8)), () => {
    put(page, "mauve", h([...bezier([686, 292], [560, 290], [510, 390], [536, 560]), ...bezier([584, 560], [606, 450], [574, 340], [686, 292])]), 4.8);
    [[[512, 350], [496, 410], [500, 470]], [[608, 380], [614, 430], [604, 480]], [[494, 492], [552, 512], [616, 494]]].forEach((q) => stroke(page, h(curve(q)), { from: 0.8, mid: 6, to: 0.6 }));
  }, { width: 6.4, weight: 6 });
  // 등불
  const x = c[0];
  const solid = (points, tint, draw = () => {}) => { page.tint(tint); const left = curve(points, false, 6); within(page, [...left, ...left.map(([u, v]) => [2 * x - u, v]).reverse()], draw, { width: 5.4, weight: 4 }); };
  page.tint("yellow"); page.tube(toPath(circle(x, 254, 21), true), 8, 4.6); solid([[x - 82, 536], [x - 92, 560], [x - 58, 576], [x - 22, 600], [x, 622]], "brick");
  put(page, "yellow", [[x - 76, 384], [x + 76, 384], [x + 86, 538], [x - 86, 538]], 6, 4); put(page, "cream", [[x - 58, 384], [x + 58, 384], [x + 66, 538], [x - 66, 538]], 5);
  star(page, x, 462, 76, { n: 6, waist: 0.56, long: [1], tints: ["yellow", "orange"], width: 4.2 }); put(page, "paper", circle(x, 462, 19), 4.2);
  solid([[x, 272], [x - 28, 282], [x - 42, 312], [x - 100, 376], [x - 92, 392]], "brick", () => { put(page, "orange", [...bezier([x - 8, 270], [x - 24, 320], [x - 34, 350], [x - 40, 400]), [x + 40, 400], ...bezier([x + 8, 270], [x + 24, 320], [x + 34, 350], [x + 40, 400]).reverse()]); });
  page.tint("yellow"); [[394, 98], [538, 102]].forEach(([v, w]) => body(page, [[x - w, v - 10], [x + w, v - 10], [x + w, v + 10], [x - w, v + 10]], { width: 5, weight: 0 }));
}

// ── 6. 손과 눈 ──
function rose(page, x, y, r, tints, turn = 0) {
  [[1, 7, 0.95], [0.78, 6, 1], [0.55, 5, 1.05]].forEach(([k, n, fat], row) => {
    page.tint(tints[row]);
    range(n, (i) => { const a = turn + row * 0.5 + i / n * TAU; plume(page, polar(x, y, r * 0.1, a), polar(x, y, r * k, a), r * k * fat, { bend: 0.06, fat: 0.68, root: 0.3, flow: row < 2 ? 1 : 0, thick: 4.6 }); });
  });
  put(page, tints[3], circle(x, y, r * 0.27), 4.6, 3); stroke(page, range(40, (_, t) => polar(x, y, r * 0.24 * t, turn + t * 11)), { from: 1, mid: 4, to: 3 });
}

function hand(page) {
  const c = [CX, 556];
  rays(page, c, 32, ["sun", "yellow"], { turn: TAU / 64 }); put(page, "night", circle(...c, 318), 5); range(72, (i) => dot(page, ...polar(...c, 297, i / 72 * TAU), 3.6)); put(page, "navy", circle(...c, 287), 4.6);
  // 손끝을 잇는 별자리
  const sky = [[222, 520], [276, 400], [374, 322], [486, 304], [590, 350], [668, 440], [696, 570]];
  line(page, sky, 4); sky.forEach(([x, y], i) => twinkle(page, x, y, i % 2 ? 34 : 28, "yellow")); [[286, 580], [650, 668]].forEach(([x, y]) => twinkle(page, x, y, 30, "yellow"));
  frame(page, { tints: ["leafDark", "cream", "red"], counts: [6, 8],
    unit(m, step) {
      const h = step / 2; put(page, "teal", almond(m, h, 26), 4);
      put(page, "cream", circle(...m(0, 0), 15), 4); dot(page, ...m(0, 0), 6);
    },
    corner: (m) => fan(page, m, { tints: ["leafDark", "leaf"], heart: "red", r0: 40, r1: 150, n: 5, kind: "point" })
  });
  // 뱀. 손목을 앞에서 감고 하늘을 한 바퀴 돌아 손가락 쪽을 본다.
  const spine = [...curve([[236, 1078], [262, 1016], [340, 976], [440, 984], [540, 966], [626, 900], polar(...c, 334, 0.66)], false, 8), ...range(120, (_, t) => polar(...c, 334, lerp(0.64, -3.74, t)))];
  const skin = ribbon(spine, (t) => t < 0.12 ? lerp(4, 27, t / 0.12) : 27 - Math.max(0, t - 0.95) * 120);
  const snake = () => {
    put(page, "leafDark", [...skin.side(1), ...skin.side(-1).reverse()], 5.6, 4);
    const n = 42; page.tint("leafLight");
    range(n, (i) => { const t = 0.07 + i / n * 0.9; const h = 0.44 / n; body(page, [skin.at(t - h * 0.94, 0), skin.at(t, 0.8), skin.at(t + h * 0.94, 0), skin.at(t, -0.8)], { width: 3.8, weight: 0 }); });
  };
  snake();
  const finger = (from, to, w) => {
    const f = ribbon(range(40, (_, t) => mix(from, to, t)), (t) => t > 0.86 ? w * Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : w * (1 + 0.05 * Math.cos(t * 14)));
    page.tint("cream"); within(page, f.outline, () => {
      put(page, "sun", [...f.cross(0.24, 0.02), ...f.cross(0.3, 0.02).reverse()], 4);
      [0.42, 0.68].forEach((t) => { stroke(page, f.cross(t, 0.02).slice(1, -1), { from: 1, mid: 4, to: 1 }); stroke(page, f.cross(t + 0.025, 0.02).slice(2, -2), { from: 0.6, mid: 3, to: 0.6 }); });
      range(3, (i) => dot(page, ...f.at(0.8 + i * 0.05, 0), 4.6 - i)); [-0.42, 0.42].forEach((k) => dot(page, ...f.at(0.8, k), 3));
    }, { width: 6, weight: 5 });
  };
  finger([552, 720], [606, 458], 27); finger([500, 700], [520, 352], 32); finger([436, 700], [432, 312], 33); finger([372, 720], [344, 372], 32); page.tint("cream"); within(page, curve([[372, 1100], [368, 1000], [346, 930], [296, 850], [236, 760], [196, 690], [190, 650], [214, 634], [246, 654], [296, 716], [330, 744], [340, 700], [342, 672], [372, 662], [404, 668], [436, 656], [468, 664], [500, 658], [532, 668], [560, 684], [582, 712], [590, 780], [572, 870], [538, 950], [524, 1010], [524, 1100]], true, 7), () => {
    [[[352, 742], [392, 734], [424, 704], [436, 668]], [[586, 752], [520, 722], [462, 730], [410, 704]], [[340, 770], [366, 830], [380, 900], [372, 960]], [[214, 672], [262, 736], [320, 790]]].forEach((q) => stroke(page, curve(q), { from: 1, mid: 5, to: 0.8 }));
    range(13, (i) => { const a = lerp(-1.15, 1.15, i / 12); stroke(page, [[462 + Math.sin(a) * 98, 838 - Math.cos(a) * 62], [462 + Math.sin(a) * 112, 838 - Math.cos(a) * 82], [462 + Math.sin(a) * 122, 838 - Math.cos(a) * 98]], { from: 7, mid: 5, to: 0.6, peak: 0.1 }); });
    range(5, (i) => dot(page, 462, 896 + i * 14, 5.4 - i * 0.8));
  }, { width: 6.4, weight: 6 });
  eye(page, 462, 838, 92, { iris: ["teal", "leafLight"] }); page.clip(rect(300, 925, 330, 110), snake);
  // 뱀 머리와 갈라진 혀
  const m = facing(...spine[spine.length - 1], 1.08, 1.45);
  SIDES.forEach((k) => stroke(page, curve([m(56, 0), m(84, 2), m(102, k * 12)]), { from: 5, mid: 5, to: 1 })); page.tint("leafDark"); within(page, curve([m(-26, -20), m(0, -32), m(34, -26), m(66, -8), m(70, 4), m(36, 24), m(0, 32), m(-26, 20)], true, 5), () => { put(page, "leafLight", curve([m(-16, 0), m(2, -14), m(30, -8), m(50, 0), m(30, 8), m(2, 14)], true, 4), 4); }, { width: 5.6, weight: 4 });
  SIDES.forEach((k) => dot(page, ...m(34, k * 18), 5));
  // 장미 덤불
  page.tint(["leaf", "leafDark"]);
  SIDES.forEach((s) => [[[150, 1060], [110, 880], 78], [[210, 1040], [262, 900], 66], [[290, 1110], [352, 1020], 60], [[60, 1080], [40, 960], 70]].forEach(([a, b, w], i) => plume(page, ...on(s, [a, b]), w, { bend: s * (i % 2 ? 0.12 : -0.12), rib: true, veins: 4, root: 0.6, thick: 4.6 })));
  SIDES.forEach((s) => { rose(page, ...on(s, [[298, 1134]])[0], 100, ["blush", "pink", "blush", "red"], s); rose(page, ...on(s, [[152, 1060]])[0], 128, ["red", "coral", "red", "sun"], s * 0.6); });
  rose(page, CX, 1130, 98, ["red", "coral", "red", "sun"], 0.2);
}

export const arcana = [
  { title: "눈을 뜬 해", set: "autumn", level: "hard", draw: sun },
  { title: "달을 받친 가재", set: "night", level: "hard", draw: moon },
  { title: "두 물병과 별", set: "candy", level: "normal", draw: stars },
  { title: "행운의 수레바퀴", set: "dancheong", level: "hard", draw: wheel },
  { title: "은둔자의 등불", set: "sunset", level: "normal", draw: hermit },
  { title: "손바닥의 눈", set: "tropic", level: "hard", draw: hand }
];
