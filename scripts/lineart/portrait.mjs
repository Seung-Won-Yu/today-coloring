// 동물 초상: 정면을 보는 얼굴. 왼쪽 절반을 그리면 오른쪽이 거울처럼 따라온다.
import { H, W, polar, rect } from "./kit.mjs";
import { TAU, bezier, body, circle, curve, lerp, line, range, stroke, toPath, within } from "./ink.mjs";
import { leaf } from "./garden.mjs";

const CX = W / 2;
const UP = -Math.PI / 2;
const SIDES = [-1, 1];
const flip = (points) => points.map(([x, y]) => [W - x, y]);
const on = (side, points) => side < 0 ? points : flip(points);
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };

// 왼쪽 절반의 외곽선(위에서 아래로)을 좌우 대칭인 한 덩어리로 잇는다.
const whole = (points, step = 9) => {
  const left = curve(points, false, step);
  return [...left, ...flip(left).reverse().slice(1, -1)];
};

// 가운데에서 왼쪽 끝까지의 선을 좌우로 이은 열린 선. 입이나 주름에 쓴다.
const across = (points, step = 5) => {
  const left = curve(points, false, step);
  return [...left.slice().reverse(), ...flip(left).slice(1)];
};

// 가운데 선 (from → to) 을 따라 휘는 털 뭉치나 꽃잎. fat 은 가장 넓은 자리, flow 는 안쪽 결의 수.
function tuft(page, from, to, width, { bend = 0.1, fat = 0.42, flow = 2, root = 0.5, weight = 3.4, line: thick = 4.4 } = {}) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const middle = [from[0] + dx * 0.55 - dy * bend, from[1] + dy * 0.55 + dx * bend];
  const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * (1 - t) * t * middle[k] + t * t * to[k]);
  const normal = (t) => {
    const [a, b] = [at(Math.max(0, t - 0.01)), at(Math.min(1, t + 0.01))];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
  };
  const half = (t) => width / 2 * (t < fat ? lerp(root, 1, Math.sin(t / fat * Math.PI / 2)) : Math.cos((t - fat) / (1 - fat) * Math.PI / 2) ** 0.82);
  const p = (t, s) => { const [x, y] = at(t); const [nx, ny] = normal(t); return [x + nx * half(t) * s, y + ny * half(t) * s]; };
  const count = Math.max(12, Math.round(Math.hypot(dx, dy) / 10));
  const edge = (s) => range(count + 1, (_, t) => p(t, s));
  within(page, [...edge(1), ...edge(-1).reverse().slice(1)], () => range(flow, (i) => {
    const s = flow === 1 ? 0 : lerp(-0.42, 0.42, i / (flow - 1));
    stroke(page, range(16, (_, t) => p(lerp(0.02, 0.62 + (i % 2) * 0.12, t), s)), { from: 4.4, mid: 3.2, to: 0.6, peak: 0.2 });
  }), { width: thick, weight });
}

// 얼굴을 둘러싼 갈기 한 겹. 하나 걸러 하나씩 위로 올려 좌우가 같아진다.
function mane(page, [x, y], { n, r0, r1, width, turn = 0, squash = 1, tint, flow = 2, sway = 0.1 }) {
  page.tint(tint);
  const spots = range(n, (i) => turn + UP + (i + 0.5) / n * TAU);
  range(n).sort((a, b) => b % 2 - a % 2).forEach((i) => {
    const point = (r) => { const [px, py] = polar(0, 0, r, spots[i]); return [x + px, y + py * squash]; };
    const side = Math.cos(spots[i]) < 0 ? -1 : 1;
    tuft(page, point(r0), point(r1), width, { bend: sway * side, flow });
  });
}

// 눈 하나. w 는 눈의 반 너비, tilt 는 눈꼬리가 올라간 정도.
function eye(page, side, [x, y], w, { tilt = 0.18, open = 0.62, iris = "sun", pupil = 0.5, round = true, look = 0 } = {}) {
  const m = (u, v) => [x - u * w, y + v * w - u * tilt * w];
  const top = bezier(m(-1.05, 0.16), m(-0.62, -open * 1.05), m(0.42, -open * 1.5), m(1.08, -0.02), 5);
  const bottom = bezier(m(1.08, -0.02), m(0.62, open * 0.92), m(-0.5, open * 1.12), m(-1.05, 0.16), 5);
  const r = w * 0.66;
  const center = m(look, -0.06);
  page.tint("paper");
  within(page, on(side, [...top, ...bottom.slice(1, -1)]), () => {
    page.tint(iris);
    body(page, on(side, circle(...center, r, 40)), { width: 4, weight: 0 });
    page.ink(toPath(on(side, circle(...center, r * pupil, 32).map(([px, py]) => [center[0] + (px - center[0]) * (round ? 1 : 0.52), center[1] + (py - center[1]) * (round ? 1 : 1.5)]))));
  }, { width: 5, weight: 0 });
  // 빛이 비친 자리는 두 눈 모두 왼쪽 위에 둔다.
  const [px, py] = on(side, [center])[0];
  page.tint("paper");
  page.shape(toPath(circle(px - r * 0.3, py - r * 0.36, r * 0.2, 16)), 1);
  // 두꺼운 위 눈꺼풀과 눈꼬리
  stroke(page, on(side, [m(-1.32, 0.42), ...top, m(1.3, -0.1)]), { from: 3, mid: 13, to: 2, peak: 0.6 });
  stroke(page, on(side, bezier(m(-0.9, -0.5), m(-0.4, -open * 1.5), m(0.5, -open * 1.95), m(1.26, -0.5), 6)), { from: 1, mid: 5, to: 1 });
  stroke(page, on(side, bezier(m(1.0, 0.2), m(0.6, open * 1.3), m(-0.3, open * 1.42), m(-0.9, 0.5), 6)), { from: 0.8, mid: 4, to: 0.8 });
}

function nose(page, [x, y], w, tint) {
  page.tint(tint);
  const shape = whole([[x, y - w * 0.36], [x - w * 0.56, y - w * 0.4], [x - w * 0.98, y - w * 0.16], [x - w * 0.8, y + w * 0.24], [x - w * 0.34, y + w * 0.52], [x, y + w * 0.66]], 5);
  body(page, shape, { width: 5, weight: 3 });
  SIDES.forEach((side) => stroke(page, on(side, bezier([x - w * 0.76, y + w * 0.02], [x - w * 0.6, y - w * 0.16], [x - w * 0.36, y - w * 0.06], [x - w * 0.32, y + w * 0.16], 4)), { from: 2, mid: w * 0.18, to: 1.4 }));
}

const whiskers = (page, side, spots) => spots.forEach(([x, y, r]) => page.ink(toPath(on(side, circle(x, y, r, 14)))));

// 이마와 콧등을 따라 내려오는 물방울 장식
function gem(page, x, y, w, h, tint, { core } = {}) {
  page.tint(tint);
  const outline = (k) => whole([[x, y - h * k], [x - w * 0.5 * k, y - h * 0.3 * k], [x - w * k, y + h * 0.24 * k], [x - w * 0.62 * k, y + h * 0.78 * k], [x, y + h * k]], 5);
  body(page, outline(1), { width: 4.4, weight: 2.4 });
  if (!core) return;
  page.tint(core);
  body(page, outline(0.5), { width: 3.6, weight: 0 });
}

function rays(page, [x, y], count, tints, turn = 0) {
  range(count, (i) => {
    const [a, b] = [i, i + 1].map((k) => turn + UP + k / count * TAU);
    page.tint(tints[Math.min(i, count - 1 - i) % tints.length]);
    page.shape(toPath([[x, y], polar(x, y, 1100, a), polar(x, y, 1100, b)]), 4);
  });
}

// 왼쪽 외곽선을 따라 바깥으로 뻗은 짧은 털. 얼굴이 가면처럼 떨어져 보이지 않게 한다. lean 은 아래로 눕는 정도.
function ruff(page, outline, { count, length, width, tint, from = 0, to = 1, lean = 0.35, flow = 1 }) {
  page.tint(tint);
  const path = curve(outline, false, 6);
  const spots = range(count, (i) => {
    const at = Math.round(lerp(from, to, count > 1 ? i / (count - 1) : 0) * (path.length - 3)) + 1;
    const [a, b] = [path[at - 1], path[at + 1]];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: path[at][0], y: path[at][1], along: [(b[0] - a[0]) / size, (b[1] - a[1]) / size] };
  });
  spots.forEach(({ x, y, along: [ax, ay] }, i) => {
    const k = length * (0.84 + 0.16 * Math.sin(i * 2.3));
    const root = [x + ay * 22, y - ax * 22];
    const tip = [x - ay * k + ax * k * lean, y + ax * k + ay * k * lean];
    SIDES.forEach((side) => tuft(page, ...on(side, [root, tip]), width, { bend: 0.12 * -side, flow }));
  });
}

// 뿔이나 가지. 뿌리에서 끝으로 가늘어진다.
function horn(page, points, from, to, { width = 4.6, weight = 3 } = {}) {
  const path = curve(points, false, 9);
  const side = (s) => path.map((point, i) => {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = lerp(from, to, i / (path.length - 1)) / 2 * s;
    return [point[0] - (b[1] - a[1]) / size * half, point[1] + (b[0] - a[0]) / size * half];
  });
  body(page, [...side(1), ...side(-1).reverse()], { width, weight });
}

function blossom(page, [x, y], r, { petals = 5, turn = 0, tints = ["blush", "pink", "sun"] } = {}) {
  range(petals, (i) => {
    page.tint(tints[0]);
    const angle = turn + UP + i / petals * TAU;
    tuft(page, polar(x, y, r * 0.12, angle), polar(x, y, r, angle), r * 0.98, { bend: 0, fat: 0.62, root: 0.3, flow: 3, weight: 2.4, line: 4 });
  });
  page.tint(tints[2]);
  body(page, circle(x, y, r * 0.24, 22), { width: 4, weight: 1.6 });
}

const pair = (page, make) => SIDES.forEach((side) => make((x, y) => on(side, [[x, y]])[0], side));

function lion(page) {
  sheet(page, "peach");
  const center = [CX, 640];
  rays(page, center, 28, ["yellow", "peach", "cream", "peach"]);
  mane(page, center, { n: 24, r0: 300, r1: 590, width: 138, tint: "brick", squash: 1.06, sway: 0.14 });
  mane(page, center, { n: 22, r0: 260, r1: 486, width: 124, tint: "orange", turn: TAU / 44, squash: 1.06, sway: -0.12 });
  mane(page, center, { n: 20, r0: 200, r1: 392, width: 112, tint: "sun", squash: 1.08, sway: 0.12 });
  SIDES.forEach((side) => {
    page.tint("wood");
    body(page, on(side, curve([[316, 470], [244, 452], [188, 398], [196, 330], [250, 304], [314, 330], [352, 400]], true)), { width: 5, weight: 5 });
    page.tint("cocoa");
    within(page, on(side, curve([[310, 446], [258, 432], [224, 394], [230, 352], [264, 338], [304, 362]], true)), () => {
      page.tint("cream");
      range(4, (i) => tuft(page, ...on(side, [[330 - i * 8, 462 - i * 12], [238 + i * 16, 398 - i * 18]]), 24, { bend: 0.1 * side, flow: 0, weight: 1.6, line: 3.4 }));
    });
  });
  const outline = [[CX, 424], [CX - 92, 430], [CX - 170, 474], [CX - 208, 556], [CX - 210, 650], [CX - 192, 748], [CX - 150, 838], [CX - 88, 896], [CX, 916]];
  ruff(page, outline, { count: 11, length: 62, width: 58, tint: "cream", from: 0.1, to: 0.94, lean: 0.5 });
  page.tint("tan");
  body(page, whole(outline), { width: 5, weight: 2 });
  // 눈 둘레와 볼의 밝은 털
  SIDES.forEach((side) => {
    page.tint("cream");
    body(page, on(side, curve([[392, 668], [340, 690], [280, 660], [262, 690], [276, 752], [330, 772], [386, 742]], true)), { width: 4.4, weight: 2 });
    page.tint("sand");
    body(page, on(side, curve([[398, 586], [366, 538], [306, 536], [270, 574], [306, 570], [352, 582]], true)), { width: 4.4, weight: 2 });
  });
  // 이마의 털이 부채처럼 퍼진다.
  [["brick", 0.94, 132, 42], ["orange", 0.62, 156, 48], ["sun", 0.3, 172, 50]].forEach(([tint, turn, r, w]) => {
    page.tint(tint);
    SIDES.forEach((side) => tuft(page, polar(CX, 604, 44, UP + turn * side), polar(CX, 604, r, UP + turn * side), w, { bend: 0.06 * side, flow: 1 }));
  });
  page.tint("yellow");
  tuft(page, [CX, 566], [CX, 424], 56, { bend: 0, flow: 1 });
  // 콧등
  page.tint("sand");
  body(page, whole([[CX, 556], [CX - 38, 584], [CX - 46, 640], [CX - 62, 706], [CX - 74, 752], [CX, 772]]), { width: 4.6, weight: 2 });
  gem(page, CX, 614, 18, 36, "brick", { core: "yellow" });
  range(2, (i) => { page.tint("orange"); body(page, circle(CX, 678 + i * 33, 14 - i * 2, 18), { width: 3.6, weight: 0 }); });
  SIDES.forEach((side) => eye(page, side, [350, 624], 52, { iris: "sun", tilt: 0.2 }));
  // 주둥이
  page.tint("cream");
  body(page, whole([[CX, 846], [CX - 50, 862], [CX - 56, 900], [CX, 930]]), { width: 4.6, weight: 3 });
  SIDES.forEach((side) => {
    page.tint("paper");
    body(page, on(side, curve([[CX, 778], [CX - 60, 758], [CX - 114, 786], [CX - 120, 838], [CX - 78, 872], [CX - 26, 864], [CX, 838]], true)), { width: 5, weight: 3 });
    whiskers(page, side, [[388, 800, 4.6], [368, 818, 4.6], [392, 828, 4.6], [352, 796, 4], [414, 812, 4]]);
  });
  stroke(page, [[CX, 772], [CX, 800], [CX, 842]], { from: 3, mid: 6, to: 4 });
  nose(page, [CX, 752], 58, "cocoa");
}

function stag(page) {
  sheet(page, "dawn");
  // 뒤에 뜬 달무리
  [[470, "skyDeep"], [400, "sky"], [330, "foam"], [262, "cream"]].forEach(([r, tint]) => { page.tint(tint); body(page, circle(CX, 400, r, 120), { width: 4.4, weight: 0 }); });
  // 아래 모서리의 고사리
  pair(page, (m, side) => [[[20, 1190], [92, 800], 44]].forEach(([from, to, w]) => {
    range(5, (i, t) => SIDES.forEach((leafSide) => {
      const spot = [lerp(from[0], to[0], t * 0.86), lerp(from[1], to[1], t * 0.86)];
      const length = lerp(128, 62, t);
      page.tint(i % 2 ? "leaf" : "leafDark");
      tuft(page, m(...spot), m(spot[0] + leafSide * length, spot[1] - length * 0.66), w * lerp(1.3, 0.8, t), { bend: 0.1 * leafSide * -side, flow: 1, root: 0.3, weight: 2.4, line: 4 });
    }));
    page.tint("leafDark");
    tuft(page, m(lerp(from[0], to[0], 0.84), lerp(from[1], to[1], 0.84)), m(...to), w, { bend: 0, flow: 1, root: 0.3, weight: 2.4, line: 4 });
  }));
  // 어깨와 가슴 털
  page.tint("wood");
  body(page, whole([[CX, 800], [CX - 110, 830], [CX - 190, 960], [CX - 300, 1080], [CX - 340, 1230], [CX, 1240]]), { width: 5, weight: 4 });
  [[4, 1130, 150, "sand"], [3, 1040, 140, "cream"], [2, 950, 130, "sand"]].forEach(([n, y, w, tint]) => {
    page.tint(tint);
    range(n, (i) => SIDES.forEach((side) => { const x = CX - 4 - (i + 0.5) * 62; tuft(page, ...on(side, [[x, y - 90 - i * 6], [x - 16 - i * 8, y + 96 - i * 16]]), 78, { bend: 0.08 * side, flow: 2, root: 0.12 }); }));
  });
  // 뿔
  page.tint("sand");
  pair(page, (m) => {
    horn(page, [m(318, 356), m(372, 290), m(392, 196)], 28, 7);
    horn(page, [m(246, 300), m(288, 214), m(284, 116)], 28, 7);
    horn(page, [m(180, 226), m(216, 140), m(206, 44)], 26, 7);
    horn(page, [m(222, 284), m(126, 268), m(70, 208), m(48, 124)], 28, 7);
    horn(page, [m(412, 474), m(360, 400), m(300, 340), m(228, 286), m(168, 210), m(134, 120), m(130, 30)], 46, 9, { width: 5, weight: 4 });
  });
  // 귀
  SIDES.forEach((side) => {
    page.tint("wood");
    tuft(page, ...on(side, [[372, 520], [128, 430]]), 116, { bend: -0.16 * side, flow: 0, fat: 0.5 });
    page.tint("blush");
    tuft(page, ...on(side, [[340, 510], [168, 446]]), 62, { bend: -0.16 * side, flow: 2, fat: 0.5 });
  });
  // 얼굴
  const outline = [[CX, 432], [CX - 70, 440], [CX - 112, 490], [CX - 118, 566], [CX - 104, 650], [CX - 78, 740], [CX - 68, 806], [CX - 50, 858], [CX, 878]];
  ruff(page, outline, { count: 5, length: 56, width: 56, tint: "tan", from: 0.42, to: 0.72, lean: 0.7 });
  page.tint("wood");
  body(page, whole(outline), { width: 5, weight: 4 });
  page.tint("sand");
  body(page, whole([[CX, 520], [CX - 30, 560], [CX - 42, 640], [CX - 50, 730], [CX - 62, 800], [CX, 830]]), { width: 4.4, weight: 0 });
  SIDES.forEach((side) => {
    page.tint("cream");
    body(page, on(side, curve([[388, 640], [352, 652], [340, 620], [336, 668], [362, 716], [394, 706]], true)), { width: 4, weight: 0 });
    eye(page, side, [366, 598], 36, { iris: "bark", tilt: 0.34, pupil: 0.62, open: 0.7 });
  });
  page.tint("cream");
  body(page, whole([[CX, 786], [CX - 48, 800], [CX - 60, 838], [CX - 38, 870], [CX, 884]]), { width: 4.6, weight: 3 });
  stroke(page, across([[CX, 846], [CX - 24, 850], [CX - 46, 838]], 4), { from: 1, mid: 5, to: 1 });
  stroke(page, [[CX, 810], [CX, 830], [CX, 846]], { from: 4, mid: 5, to: 3 });
  nose(page, [CX, 786], 40, "cocoa");
  [["pink", 0], ["blush", 1], ["pink", 2]].forEach(([tint, i]) => gem(page, CX, 640 + i * 46, 15 - i * 2, 20 - i * 2, tint));
  // 뿔 사이에 얹은 꽃과 잎
  const wreath = [[CX, 420, 78], [340, 426, 66], [252, 366, 60], [170, 292, 54]];
  pair(page, (m) => {
    [[[330, 470], [246, 486], 48], [[404, 372], [386, 268], 52], [[300, 340], [330, 262], 44], [[210, 330], [122, 372], 50], [[150, 280], [66, 316], 48]].forEach(([from, to, w], i) => leaf(page, m(...from), m(...to), w, { veins: 0, tint: i % 2 ? "leafDark" : "leaf", bend: 0.12 }));
  });
  wreath.slice().reverse().forEach(([x, y, r], i) => (x === CX ? [1] : SIDES).forEach((side) => blossom(page, side < 0 ? [x, y] : [W - x, y], r, { turn: i * 0.4 * side, tints: i % 2 ? ["rose", "pink", "yellow"] : ["blush", "pink", "sun"] })));
}

function tiger(page) {
  sheet(page, "mint");
  // 대숲
  range(7, (i) => {
    const x = 30 + i * 139;
    page.tint(i % 2 ? "sage" : "leafLight");
    // 양 끝 대나무는 종이 밖까지 이어 그린다. 옆선이 끝에 걸치면 종이 가장자리에 실금으로 남는다.
    const left = i === 0 ? -20 : x - 27;
    const right = i === 6 ? W + 20 : x + 27;
    page.shape(rect(left, -20, right - left, H + 40), 5);
    range(5, (k) => line(page, [[left, 96 + k * 262 + (i % 3) * 70], [right, 96 + k * 262 + (i % 3) * 70]], 5));
  });
  pair(page, (m) => [[[170, 60], [20, 210], 62], [[180, 50], [170, 256], 60], [[190, 40], [310, 200], 62], [[60, 300], [-50, 460], 62], [[70, 300], [90, 480], 56], [[20, 830], [120, 980], 64], [[42, 850], [36, 1010], 56], [[90, 1010], [210, 1150], 66], [[80, 1020], [40, 1200], 60], [[384, 20], [440, 168], 54]].forEach(([from, to, w], i) => leaf(page, m(...from), m(...to), w, { veins: 0, tint: i % 2 ? "leafDark" : "leaf", bend: 0.1 })));
  // 가슴
  page.tint("orange");
  body(page, whole([[CX, 900], [CX - 210, 930], [CX - 330, 1060], [CX - 372, 1230], [CX, 1240]]), { width: 5, weight: 4 });
  page.tint("char");
  pair(page, (m, side) => [[[150, 1130], [262, 1096], 40], [[122, 1206], [270, 1172], 42], [[216, 1022], [300, 1040], 34]].forEach(([from, to, w]) => tuft(page, m(...from), m(...to), w, { bend: 0.16 * -side, flow: 0, fat: 0.3 })));
  page.tint("cream");
  [[3, 1160], [2, 1060]].forEach(([n, y]) => range(n, (i) => SIDES.forEach((side) => { const x = CX - 6 - (i + 0.5) * 66; tuft(page, ...on(side, [[x, y - 110], [x - 8 - i * 14, y + 96 - i * 18]]), 84, { bend: 0.08 * side, flow: 2, root: 0.12 }); })));
  // 귀
  SIDES.forEach((side) => {
    page.tint("orange");
    body(page, on(side, curve([[300, 420], [206, 410], [146, 344], [152, 260], [216, 226], [296, 262], [348, 346]], true)), { width: 5, weight: 5 });
    page.tint("char");
    body(page, on(side, curve([[186, 262], [152, 300], [164, 352], [198, 386], [190, 320], [222, 256]], true)), { width: 4.4, weight: 0 });
    page.tint("blush");
    within(page, on(side, curve([[300, 402], [240, 396], [200, 350], [208, 296], [250, 276], [300, 312]], true)), () => {
      page.tint("paper");
      range(4, (i) => tuft(page, ...on(side, [[330 - i * 8, 432 - i * 14], [222 + i * 17, 360 - i * 24]]), 26, { bend: 0.1 * side, flow: 0, weight: 1.6, line: 3.4 }));
    });
  });
  const outline = [[CX, 350], [CX - 110, 356], [CX - 206, 416], [CX - 252, 510], [CX - 262, 620], [CX - 246, 730], [CX - 194, 840], [CX - 108, 920], [CX, 946]];
  ruff(page, outline, { count: 8, length: 108, width: 84, tint: "cream", from: 0.42, to: 0.9, lean: 0.8, flow: 2 });
  page.tint("orange");
  body(page, whole(outline), { width: 5, weight: 3 });
  // 흰 털
  SIDES.forEach((side) => {
    page.tint("paper");
    body(page, on(side, curve([[404, 566], [380, 504], [318, 484], [262, 516], [240, 566], [300, 560], [356, 574]], true)), { width: 4.6, weight: 2 });
    body(page, on(side, curve([[388, 672], [320, 690], [250, 652], [208, 690], [218, 772], [276, 840], [352, 850], [400, 780]], true)), { width: 4.6, weight: 2 });
  });
  // 줄무늬
  page.tint("char");
  pair(page, (m, side) => [
    [[330, 380], [276, 468], 34, 0.2],
    [[194, 552], [262, 590], 30, -0.2], [[186, 624], [252, 646], 30, -0.14], [[192, 704], [276, 712], 34, 0.1], [[212, 772], [296, 768], 34, 0.16], [[254, 846], [326, 812], 32, 0.2], [[262, 520], [316, 512], 20, 0.2]
  ].forEach(([from, to, w, bend]) => tuft(page, m(...from), m(...to), w, { bend: bend * side, flow: 0, fat: 0.3, root: 0.36, weight: 0, line: 4 })));
  [[392, 32, 104], [436, 30, 84], [478, 26, 62]].forEach(([y, thick, w]) => body(page, whole([[CX, y - thick * 0.16], [CX - w * 0.5, y - thick * 0.3], [CX - w * 0.9, y - thick * 0.62], [CX - w * 0.62, y + thick * 0.34], [CX, y + thick * 0.5]], 5), { width: 4, weight: 0 }));
  // 콧등
  page.tint("dusk");
  body(page, whole([[CX, 520], [CX - 34, 556], [CX - 44, 630], [CX - 66, 700], [CX - 82, 760], [CX, 782]]), { width: 4.6, weight: 2 });
  range(3, (i) => stroke(page, across([[CX, 640 + i * 26], [CX - 16, 636 + i * 26], [CX - 32 - i * 4, 626 + i * 26]], 4), { from: 1, mid: 5, to: 1 }));
  SIDES.forEach((side) => eye(page, side, [334, 614], 58, { iris: "yellow", tilt: 0.24, pupil: 0.44 }));
  page.tint("paper");
  body(page, whole([[CX, 868], [CX - 58, 884], [CX - 66, 926], [CX, 962]]), { width: 4.6, weight: 3 });
  SIDES.forEach((side) => {
    body(page, on(side, curve([[CX, 792], [CX - 66, 766], [CX - 130, 796], [CX - 140, 856], [CX - 92, 896], [CX - 30, 886], [CX, 856]], true)), { width: 5, weight: 3 });
    whiskers(page, side, [[380, 818, 5], [356, 838, 5], [384, 850, 5], [338, 812, 4.4], [410, 830, 4.4]]);
  });
  stroke(page, [[CX, 784], [CX, 816], [CX, 860]], { from: 3, mid: 6, to: 4 });
  nose(page, [CX, 762], 62, "coral");
}

function fox(page) {
  sheet(page, "dusk");
  page.tint("yellow");
  body(page, circle(CX, 520, 400, 120), { width: 4.6, weight: 0 });
  page.tint("cream");
  body(page, circle(CX, 520, 330, 110), { width: 4.4, weight: 0 });
  // 가을 가지가 양쪽에서 감싼다.
  pair(page, (m, side) => {
    page.tint("bark");
    horn(page, [m(200, 1230), m(70, 1000), m(26, 700), m(70, 380), m(190, 130)], 38, 24);
    [[62, 940, -60, 830, 78], [60, 930, 178, 830, 74], [30, 780, -70, 660, 74], [32, 770, 144, 650, 78], [34, 600, -60, 470, 74], [36, 590, 150, 480, 76], [62, 420, -30, 290, 72], [66, 410, 186, 330, 72], [112, 270, 20, 130, 70], [120, 262, 236, 210, 68], [190, 130, 170, -10, 66], [190, 130, 306, 70, 66]].forEach(([x0, y0, x1, y1, w], i) => leaf(page, m(x0, y0), m(x1, y1), w, { veins: 0, tint: ["red", "orange", "coral", "brick"][i % 4], bend: 0.12 * side }));
    page.tint("red");
    [[104, 1010, 20], [70, 1060, 17], [140, 1050, 16]].forEach(([x, y, r]) => body(page, circle(...m(x, y), r, 22), { width: 4.4, weight: 2.4 }));
  });
  // 가슴 털
  page.tint("orange");
  body(page, whole([[CX, 860], [CX - 170, 900], [CX - 262, 1040], [CX - 300, 1230], [CX, 1240]]), { width: 5, weight: 4 });
  page.tint("paper");
  [[3, 1150], [2, 1050]].forEach(([n, y]) => range(n, (i) => SIDES.forEach((side) => { const x = CX - 6 - (i + 0.5) * 62; tuft(page, ...on(side, [[x, y - 110], [x - 8 - i * 14, y + 96 - i * 18]]), 80, { bend: 0.08 * side, flow: 2, root: 0.12 }); })));
  // 귀
  SIDES.forEach((side) => {
    page.tint("orange");
    body(page, on(side, curve([[236, 566], [204, 420], [214, 260], [246, 176], [308, 246], [376, 356], [414, 470]], true)), { width: 5, weight: 5 });
    page.tint("cocoa");
    body(page, on(side, [...curve([[211, 290], [222, 226], [246, 176], [282, 214], [312, 252]]), ...curve([[312, 252], [282, 270], [262, 262], [240, 292], [211, 290]]).slice(1, -1)]), { width: 4.4, weight: 0 });
    page.tint("blush");
    within(page, on(side, curve([[262, 520], [240, 420], [250, 320], [274, 296], [320, 362], [366, 452]], true)), () => {
      page.tint("cream");
      range(5, (i) => tuft(page, ...on(side, [[262 + i * 26, 560 - i * 8], [252 + i * 22, 372 + i * 14]]), 34, { bend: 0.1 * side, flow: 1, weight: 1.6, line: 3.6 }));
    });
  });
  const outline = [[CX, 450], [CX - 90, 456], [CX - 178, 506], [CX - 228, 590], [CX - 262, 690], [CX - 214, 760], [CX - 132, 830], [CX - 62, 906], [CX, 934]];
  ruff(page, outline, { count: 7, length: 78, width: 64, tint: "cream", from: 0.42, to: 0.82, lean: 0.9 });
  page.tint("orange");
  body(page, whole(outline), { width: 5, weight: 3 });
  SIDES.forEach((side) => {
    // 볼의 흰 털은 끝이 갈라진다.
    page.tint("paper");
    body(page, on(side, [...curve([[404, 700], [352, 690], [296, 668], [230, 640], [190, 688]]), ...curve([[190, 688], [232, 756], [316, 824], [388, 902], [CX, 932]]).slice(1), [CX, 800]]), { width: 4.6, weight: 2 });
    range(3, (i) => stroke(page, on(side, bezier([232 + i * 42, 700 + i * 30], [264 + i * 40, 716 + i * 30], [290 + i * 36, 738 + i * 30], [312 + i * 30, 768 + i * 32])), { from: 1, mid: 4.4, to: 0.8 }));
    page.tint("cream");
    body(page, on(side, curve([[392, 566], [360, 536], [308, 536], [286, 560], [330, 566], [372, 590]], true)), { width: 4.4, weight: 2 });
  });
  // 이마 장식
  [["brick", 0.74, 120, 38], ["red", 0.4, 136, 42]].forEach(([tint, turn, r, w]) => {
    page.tint(tint);
    SIDES.forEach((side) => tuft(page, polar(CX, 590, 36, UP + turn * side), polar(CX, 590, r, UP + turn * side), w, { bend: 0.06 * side, flow: 1 }));
  });
  page.tint("yellow");
  tuft(page, [CX, 556], [CX, 452], 46, { bend: 0, flow: 1 });
  page.tint("dusk");
  body(page, whole([[CX, 556], [CX - 30, 586], [CX - 38, 660], [CX - 40, 740], [CX - 46, 810], [CX, 836]]), { width: 4.6, weight: 2 });
  gem(page, CX, 624, 14, 28, "red");
  SIDES.forEach((side) => eye(page, side, [334, 632], 48, { iris: "sun", tilt: 0.36, open: 0.56, pupil: 0.6, round: false }));
  stroke(page, across([[CX, 890], [CX - 26, 892], [CX - 62, 866]], 4), { from: 1, mid: 6, to: 1 });
  stroke(page, [[CX, 850], [CX, 870], [CX, 890]], { from: 4, mid: 6, to: 4 });
  SIDES.forEach((side) => whiskers(page, side, [[386, 826, 4.4], [368, 806, 4.4], [398, 800, 4]]));
  nose(page, [CX, 828], 44, "cocoa");
}

function elephant(page) {
  sheet(page, "rose");
  // 꼭대기가 뾰족한 아치와 둘레 장식
  const arch = (k) => whole([[CX, 40 + k], [CX - 74, 118 + k * 0.94], [CX - 220, 176 + k * 0.9], [CX - 352 + k * 0.5, 300 + k * 0.7], [CX - 404 + k, 480], [CX - 404 + k, 900], [CX - 404 + k, 1230]]);
  page.tint("sun");
  body(page, arch(0), { width: 5, weight: 3 });
  page.tint("yellow");
  body(page, arch(26), { width: 4.4, weight: 0 });
  page.tint("mint");
  body(page, arch(60), { width: 4.4, weight: 0 });
  pair(page, (m, side) => {
    blossom(page, m(98, 118), 74, { petals: 8, tints: ["blush", "pink", "yellow"] });
    [[[176, 90], [300, 40], 54], [[90, 206], [62, 330], 54]].forEach(([from, to, w]) => leaf(page, m(...from), m(...to), w, { veins: 0, tint: "leafLight", bend: 0.1 * side }));
  });
  // 귀: 물결 테두리 안에 결이 층층이 있다.
  SIDES.forEach((side) => {
    const ear = (k) => curve([[356, 470], [270, 392], [160, 392], [84, 480], [72, 610], [108, 730], [160, 830], [226, 880], [282, 820], [330, 700]].map(([x, y]) => [lerp(330, x, k), lerp(600, y, k)]), true, 7);
    page.tint("stone");
    body(page, on(side, ear(1)), { width: 5, weight: 5 });
    page.tint("blush");
    within(page, on(side, ear(0.8)), () => {
      [["pink", 0.7], ["cream", 0.56], ["blush", 0.42]].forEach(([tint, k]) => { page.tint(tint); body(page, on(side, ear(k)), { width: 4.4, weight: 0 }); });
      range(7, (i) => { const a = Math.PI * (0.74 + i * 0.115); line(page, on(side, [[330 + Math.cos(a) * 150, 610 - Math.sin(a) * 150], [330 + Math.cos(a) * 330, 610 - Math.sin(a) * 330]]), 4); });
    });
    range(7, (i) => { const [x, y] = ear(0.905)[Math.round(lerp(0.2, 0.86, i / 6) * (ear(0.905).length - 1))]; page.tint("sun"); body(page, on(side, circle(x, y, 14, 20)), { width: 3.6, weight: 0 }); });
  });
  // 발치의 연꽃
  pair(page, (m, side) => {
    [[[130, 1240], [60, 1020], 74], [[180, 1240], [330, 1100], 76]].forEach(([from, to, w]) => leaf(page, m(...from), m(...to), w, { veins: 0, tint: "leaf", bend: 0.1 * side }));
    [["blush", 1.05, 128, 60], ["pink", 0.7, 144, 62], ["blush", 0.36, 158, 62], ["pink", 0, 168, 62]].forEach(([tint, turn, r, w]) => {
      page.tint(tint);
      (turn ? SIDES : [1]).forEach((s) => tuft(page, m(...polar(166, 1210, 20, UP + turn * s)), m(...polar(166, 1210, r, UP + turn * s)), w, { bend: 0.06 * s, flow: 1 }));
    });
  });
  // 상아
  page.tint("paper");
  pair(page, (m) => horn(page, [m(352, 800), m(312, 900), m(300, 1000), m(330, 1090)], 46, 8, { width: 5, weight: 4 }));
  // 머리와 코
  const outline = [[CX, 270], [CX - 60, 276], [CX - 130, 330], [CX - 150, 430], [CX - 158, 540], [CX - 170, 650], [CX - 150, 760], [CX - 104, 860], [CX - 82, 960], [CX - 74, 1080], [CX - 80, 1230], [CX, 1240]];
  page.tint("mist");
  body(page, whole(outline), { width: 5, weight: 5 });
  range(9, (i) => stroke(page, across([[CX, 880 + i * 40], [CX - 42, 874 + i * 40], [CX - 88 + Math.min(i, 3) * 6, 856 + i * 40]], 6), { from: 1, mid: 5.4, to: 1 }));
  SIDES.forEach((side) => {
    page.tint("stone");
    body(page, on(side, curve([[388, 640], [332, 600], [288, 640], [292, 700], [336, 726], [384, 700]], true)), { width: 4.4, weight: 2 });
    eye(page, side, [334, 660], 34, { iris: "wood", tilt: 0.16, pupil: 0.6, open: 0.66 });
    range(3, (i) => stroke(page, on(side, bezier([300 + i * 8, 742 + i * 18], [326 + i * 6, 756 + i * 18], [350 + i * 4, 752 + i * 18], [378, 736 + i * 18])), { from: 0.8, mid: 4, to: 0.8 }));
  });
  // 머리 덮개
  const cloth = (k) => whole([[CX, 236 + k * 0.4], [CX - 74 + k * 0.5, 262 + k * 0.4], [CX - 146 + k, 336 + k * 0.3], [CX - 150 + k, 440], [CX - 96 + k * 0.8, 566 - k * 0.4], [CX - 40 + k * 0.4, 690 - k], [CX, 770 - k * 1.5]]);
  page.tint("sun");
  body(page, cloth(0), { width: 5, weight: 4 });
  page.tint("teal");
  body(page, cloth(24), { width: 4.4, weight: 0 });
  page.tint("coral");
  body(page, cloth(50), { width: 4.4, weight: 0 });
  range(8, (i) => {
    page.tint(i % 2 ? "yellow" : "cream");
    const angle = UP + i / 8 * TAU;
    tuft(page, polar(CX, 420, 30, angle), polar(CX, 420, 82, angle), 52, { bend: 0, flow: 1, fat: 0.56 });
  });
  page.tint("red");
  body(page, circle(CX, 420, 30, 30), { width: 4.4, weight: 1.6 });
  page.tint("yellow");
  body(page, circle(CX, 420, 15, 20), { width: 3.6, weight: 0 });
  gem(page, CX, 570, 26, 44, "yellow", { core: "teal" });
  // 머리 꼭대기 깃과 구슬 줄
  [["teal", 0.62, 104, 40], ["coral", 0.32, 128, 46]].forEach(([tint, turn, r, w]) => { page.tint(tint); SIDES.forEach((side) => tuft(page, polar(CX, 280, 24, UP + turn * side), polar(CX, 280, r, UP + turn * side), w, { bend: 0.1 * side, flow: 1 })); });
  page.tint("yellow");
  tuft(page, [CX, 256], [CX, 132], 50, { bend: 0, flow: 1 });
  page.tint("red");
  body(page, circle(CX, 266, 22, 24), { width: 4.4, weight: 1.6 });
  pair(page, (m) => range(5, (i) => { page.tint(i % 2 ? "sun" : "red"); const [x, y] = bezier([298, 430], [286, 500], [292, 552], [330, 590], 1)[Math.round(i / 4 * 150)] || [330, 590]; body(page, circle(...m(x, y), 11, 18), { width: 4, weight: 1 }); }));
}

function owl(page) {
  sheet(page, "navy");
  // 달과 밤하늘의 고리
  [[430, "night"], [340, "dawn"], [250, "cream"]].forEach(([r, tint]) => { page.tint(tint); body(page, circle(CX, 330, r, 120), { width: 4.4, weight: 0 }); });
  range(9, (i) => {
    const [x, y, r] = [[70, 90, 34], [190, 170, 27], [62, 330, 30], [826, 90, 34], [706, 170, 27], [834, 330, 30], [48, 560, 28], [848, 560, 28], [CX, 44, 28]][i];
    page.tint("yellow");
    body(page, range(10, (k) => polar(x, y, k % 2 ? r * 0.44 : r, UP + k * TAU / 10)), { width: 4, weight: 1.4 });
  });
  // 몸통 깃털
  page.tint("bark");
  const outline = [[CX, 250], [CX - 170, 280], [CX - 268, 420], [CX - 300, 640], [CX - 316, 860], [CX - 300, 1080], [CX - 250, 1240], [CX, 1250]];
  within(page, whole(outline), () => range(8, (row) => {
    const y = 1190 - row * 66;
    range(7, (i) => {
      const x = CX + (i - 3 + (row % 2 ? 0.5 : 0)) * 78;
      page.tint(["cream", "sand", "tan"][row % 3]);
      tuft(page, [x, y - 84], [x, y + 62], 92, { bend: 0, fat: 0.6, root: 0.8, flow: 1 });
    });
  }), { width: 5, weight: 5 });
  // 접은 날개
  pair(page, (m, side) => [["bark", 214, 1150, 96, 88], ["wood", 178, 1080, 104, 92], ["tan", 152, 1000, 108, 92], ["wood", 140, 910, 104, 88], ["bark", 146, 820, 92, 80]].forEach(([tint, x, y, w, l]) => {
    page.tint(tint);
    tuft(page, m(x + 44, y - l * 1.9), m(x - 20, y + l * 0.8), w, { bend: 0.1 * side, fat: 0.56, root: 0.7, flow: 2 });
  }));
  // 귀깃
  pair(page, (m, side) => [["bark", [330, 420], [128, 150], 92], ["wood", [350, 410], [196, 170], 84], ["tan", [380, 400], [268, 214], 76]].forEach(([tint, from, to, w]) => { page.tint(tint); tuft(page, m(...from), m(...to), w, { bend: -0.12 * side, flow: 2 }); }));
  // 얼굴판: 두 눈을 둘러싼 깃
  const spots = SIDES.map((side) => [CX + side * 132, 500]);
  [["bark", 196, 18, 72], ["sand", 160, 16, 62], ["cream", 126, 14, 54]].forEach(([tint, r, n, w], ring) => spots.forEach(([x, y], k) => {
    page.tint(tint);
    range(n, (i) => (i + 0.5) / n * TAU).forEach((turn, i, all) => {
      const angle = UP + (k ? all[i] : -all[i]);
      tuft(page, polar(x, y, 50, angle), polar(x, y, r, angle), w, { bend: (k ? 0.08 : -0.08) * (ring % 2 ? -1 : 1), flow: 1, fat: 0.6 });
    });
  }));
  spots.forEach(([x, y]) => {
    [["sun", 74], ["yellow", 60]].forEach(([tint, r]) => { page.tint(tint); body(page, circle(x, y, r, 54), { width: 5, weight: 2.4 }); });
    page.ink(toPath(circle(x, y, 36, 40)));
    page.tint("paper");
    page.shape(toPath(circle(x - 13, y - 14, 10, 18)), 1);
  });
  // 이마와 부리
  [["wood", 0.5, 176, 48], ["tan", 0.24, 196, 48]].forEach(([tint, turn, r, w]) => { page.tint(tint); SIDES.forEach((side) => tuft(page, polar(CX, 520, 40, UP + turn * side), polar(CX, 520, r, UP + turn * side), w, { bend: 0.06 * side, flow: 1 })); });
  page.tint("sand");
  tuft(page, [CX, 500], [CX, 304], 50, { bend: 0, flow: 1 });
  page.tint("orange");
  body(page, whole([[CX, 494], [CX - 26, 516], [CX - 36, 558], [CX - 20, 612], [CX, 646]], 5), { width: 5, weight: 4 });
  stroke(page, across([[CX, 566], [CX - 16, 562], [CX - 32, 548]], 4), { from: 1, mid: 4, to: 1 });
  // 앉은 가지와 솔잎
  page.tint("wood");
  body(page, [...curve([[-30, 1128], [200, 1112], [448, 1124], [700, 1110], [930, 1130]], false, 16), ...curve([[930, 1240], [-30, 1240]], false, 16)], { width: 5, weight: 5 });
  range(3, (i) => stroke(page, curve([[30 + i * 280, 1150 + (i % 2) * 14], [120 + i * 280, 1140 + (i % 2) * 14], [220 + i * 280, 1152 + (i % 2) * 14]]), { from: 0.8, mid: 4, to: 0.8 }));
  pair(page, (m) => {
    range(3, (i) => { page.tint("sun"); tuft(page, m(330 + i * 34, 1092), m(326 + i * 38, 1178), 36, { bend: 0, fat: 0.4, root: 0.9, flow: 0 }); });
    range(7, (i) => { page.tint(i % 2 ? "pine" : "leafDark"); const angle = -2.9 + i * 0.36; tuft(page, polar(...m(96, 1140), 10, m(0, 0)[0] ? Math.PI - angle : angle), polar(...m(96, 1140), 150, m(0, 0)[0] ? Math.PI - angle : angle), 30, { bend: 0.04, flow: 1, fat: 0.4 }); });
  });
}

export const portraits = [
  { title: "갈기를 두른 사자", set: "autumn", level: "normal", draw: lion },
  { title: "꽃을 얹은 사슴", set: "blossom", level: "normal", draw: stag },
  { title: "대숲의 호랑이", set: "dancheong", level: "normal", draw: tiger },
  { title: "단풍 속 여우", set: "autumn", level: "normal", draw: fox },
  { title: "축제날의 코끼리", set: "candy", level: "normal", draw: elephant },
  { title: "달밤의 부엉이", set: "night", level: "normal", draw: owl }
];
