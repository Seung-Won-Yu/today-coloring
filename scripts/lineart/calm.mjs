// 금방 끝나는 그림: 칸이 크고 적은 그림. 굵은 선으로 덩어리만 남긴다.
import { H, W, polar, rect } from "./kit.mjs";
import { TAU, body, circle, curve, lerp, line, range, stroke, toPath, within } from "./ink.mjs";

const UP = -Math.PI / 2;
const BOLD = { width: 7, weight: 6 };
const PLAIN = { width: 6, weight: 0 };
const CENTER = W / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };
const area = (page, tint, points, style = BOLD) => { page.tint(tint); body(page, points, style); };
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
// 화면 아래까지 채우는 언덕이나 물결
const ground = (page, tint, points, style = PLAIN) => area(page, tint, [...curve(points, false, 14), [W + 20, H + 20], [-20, H + 20]], style);
const disc = (page, tint, x, y, r, style = PLAIN) => area(page, tint, circle(x, y, r, Math.max(24, Math.round(r / 2))), style);
const crease = (page, points, mid = 6) => stroke(page, curve(points, false, 8), { from: 1.4, mid, to: 1.4 });

// 왼쪽 절반의 외곽선을 좌우 대칭인 한 덩어리로 잇는다.
const mirror = (points, step = 9) => {
  const left = curve(points, false, step);
  return [...left, ...left.map(([x, y]) => [W - x, y]).reverse().slice(1, -1)];
};
// 벽지의 세로 줄무늬. 양 끝 선은 종이 밖으로 내보낸다. 끝에 걸치면 종이 가장자리에 실금으로 남는다.
const stripes = (page, count, tints, bottom) => {
  const size = (W + 4) / count;
  range(count, (i) => {
    const from = i === 0 ? -20 : i * size - 2;
    const to = i === count - 1 ? W + 20 : (i + 1) * size - 2;
    area(page, tints[i % 2], box(from, -10, to - from, bottom), PLAIN);
  });
};
// 물결치는 띠
const wavy = (from, to) => {
  const edge = (y) => range(60, (_, t) => [t * W, y + Math.sin(t * 40) * 9]);
  return [...edge(from), ...edge(to).reverse()];
};

// 오려 붙인 듯한 큰 잎. 가운데 줄이 잎을 두 칸으로 나눈다.
function blade(page, from, to, width, tints, { bend = 0.12, fat = 0.45 } = {}) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const middle = [from[0] + dx / 2 - dy * bend, from[1] + dy / 2 + dx * bend];
  const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * (1 - t) * t * middle[k] + t * t * to[k]);
  const size = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / size, dx / size];
  const half = (t) => width / 2 * Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(fat))) ** 0.9;
  const edge = (s) => range(31, (_, t) => { const [x, y] = at(t); return [x + nx * half(t) * s, y + ny * half(t) * s]; });
  const spine = range(31, (_, t) => at(t));
  area(page, tints[0], [...edge(1), ...spine.slice(1, -1).reverse()], PLAIN);
  area(page, tints[1] || tints[0], [...edge(-1), ...spine.slice(1, -1).reverse()], PLAIN);
}

function vase(page) {
  sheet(page, "peach");
  // 창밖의 해와 언덕
  area(page, "paper", box(196, 70, 504, 700));
  area(page, "sky", box(230, 104, 436, 632), PLAIN);
  page.tint("sky");
  within(page, box(230, 104, 436, 632), () => {
    disc(page, "sun", 552, 250, 84);
    ground(page, "sage", [[200, 600], [340, 520], [500, 560], [700, 470]]);
    ground(page, "leaf", [[200, 690], [400, 630], [560, 670], [700, 640]]);
  }, PLAIN);
  area(page, "paper", box(434, 104, 28, 632), PLAIN);
  area(page, "coral", box(-10, 900, W + 20, 310));
  line(page, [[0, 1040], [W, 1040]], 6);
  // 잎이 꽂힌 화병
  const root = [CENTER, 720];
  [[[150, 560], 170, ["leafDark", "leaf"], 0.16], [[744, 540], 170, ["leaf", "leafDark"], -0.16], [[256, 300], 170, ["teal", "mint"], 0.1], [[640, 296], 170, ["mint", "teal"], -0.1], [[CENTER, 170], 176, ["leaf", "leafDark"], 0]].forEach(([tip, width, tints, bend]) => blade(page, root, tip, width, tints, { bend, fat: 0.6 }));
  const outline = mirror([[CENTER, 690], [386, 690], [372, 716], [388, 760], [318, 830], [290, 930], [330, 1036], [388, 1078], [426, 1088], [CENTER, 1088]]);
  page.tint("blue");
  within(page, outline, () => {
    [["cream", 806, 880], ["skyDeep", 880, 960], ["cream", 960, 1030]].forEach(([tint, from, to]) => area(page, tint, wavy(from, to), PLAIN));
  }, BOLD);
}

function goldfish(page, x, y, k, s, tints) {
  const m = (points) => points.map(([u, v]) => [x + u * k * s, y + v * k]);
  area(page, tints[1], m(curve([[70, 0], [150, -70], [236, -96], [206, -30], [232, 10], [206, 44], [226, 104], [140, 70]], true)), PLAIN);
  area(page, tints[1], m(curve([[-40, -62], [10, -128], [92, -112], [76, -40]], true)), PLAIN);
  page.tint(tints[0]);
  within(page, m(curve([[-160, 6], [-112, -56], [-20, -78], [70, -44], [118, 0], [64, 48], [-26, 76], [-112, 54]], true)), () => {
    area(page, tints[2], m(curve([[-190, -90], [-86, -90], [-62, 0], [-90, 90], [-190, 90]], true)), PLAIN);
  }, BOLD);
  area(page, tints[1], m(curve([[-34, 20], [30, 22], [70, 74], [8, 84]], true)), PLAIN);
  page.ink(toPath(m(circle(-112, -10, 11, 20))));
  crease(page, m([[14, -30], [30, 0], [14, 26]]), 5);
}

function fishbowl(page) {
  sheet(page, "blush");
  stripes(page, 5, ["cream", "blush"], 900);
  area(page, "teal", box(-10, 880, W + 20, 330));
  ground(page, "mint", [[-20, 1090], [200, 1060], [448, 1080], [700, 1060], [W + 20, 1090]]);
  const bowl = mirror([[CENTER, 236], [286, 240], [262, 262], [278, 300], [150, 420], [92, 600], [128, 790], [230, 920], [340, 962], [CENTER, 970]]);
  page.tint("foam");
  within(page, bowl, () => {
    area(page, "water", [...range(50, (_, t) => [t * W, 420 + Math.sin(t * 22) * 12]), [W, 1000], [0, 1000]], PLAIN);
    ground(page, "sand", [[0, 1010], [190, 900], [300, 862], [450, 890], [610, 864], [716, 900], [W, 1010]]);
    [[210, 900, 190, 560, 74, "leaf"], [268, 910, 300, 660, 66, "leafDark"], [700, 900, 716, 600, 74, "leaf"], [640, 910, 610, 720, 62, "leafDark"]].forEach(([x0, y0, x1, y1, w, tint]) => blade(page, [x0, y0], [x1, y1], w, [tint, tint], { bend: 0.08 }));
    goldfish(page, 400, 560, 1.12, 1, ["orange", "coral", "yellow"]);
    goldfish(page, 520, 762, 0.82, -1, ["coral", "dusk", "cream"]);
    [[250, 500, 20], [276, 452, 13], [676, 660, 18], [700, 610, 12]].forEach(([x, y, r]) => disc(page, "paper", x, y, r));
  }, BOLD);
  crease(page, [[156, 700], [136, 600], [172, 482]], 10);
  area(page, "paper", mirror([[CENTER, 214], [290, 220], [258, 246], [292, 272], [CENTER, 280]]), PLAIN);
}

function pear(page, x, y, k, lean, tints) {
  const turn = ([u, v]) => [x + (u * Math.cos(lean) - v * Math.sin(lean)) * k, y + (u * Math.sin(lean) + v * Math.cos(lean)) * k];
  const m = (points) => points.map(turn);
  const outline = m(curve([[0, -196], [-48, -172], [-66, -100], [-104, -18], [-138, 70], [-112, 164], [-36, 204], [44, 202], [116, 160], [138, 66], [102, -20], [66, -100], [48, -172]], true));
  stroke(page, m(curve([[4, -186], [10, -232], [34, -268]])), { from: 12, mid: 11, to: 15 });
  page.tint(tints[0]);
  within(page, outline, () => area(page, tints[1], m(curve([[30, -230], [36, -120], [58, -20], [70, 80], [30, 230], [220, 230], [220, -230]], true)), PLAIN), BOLD);
  crease(page, m([[-84, 30], [-98, 84], [-78, 136]]), 8);
}

function pears(page) {
  sheet(page, "sage");
  disc(page, "cream", CENTER, 470, 380);
  area(page, "cream", box(-10, 800, W + 20, 410));
  // 앞으로 올수록 넓어지는 식탁보 줄무늬
  const spread = (x) => [CENTER + (x - CENTER) * 1.5, 1210];
  range(4, (i) => { const x = i * 240 + 28; area(page, "coral", [[x, 800], [x + 120, 800], spread(x + 120), spread(x)], PLAIN); });
  area(page, "skyDeep", circle(CENTER, 936, 372, 120).map(([x, y]) => [x, 936 + (y - 936) * 0.3]));
  area(page, "foam", circle(CENTER, 920, 290, 100).map(([x, y]) => [x, 920 + (y - 920) * 0.26]), PLAIN);
  pear(page, 268, 690, 1.12, -0.12, ["yellow", "sun"]);
  pear(page, 632, 694, 1.1, 0.16, ["leafLight", "leaf"]);
  blade(page, [470, 420], [690, 300], 120, ["leaf", "leafDark"], { bend: -0.14 });
  pear(page, 446, 740, 1.22, 0.02, ["coral", "red"]);
}

function teapot(page) {
  sheet(page, "yellow");
  stripes(page, 6, ["yellow", "cream"], 760);
  area(page, "teal", box(-10, 740, W + 20, 470));
  area(page, "mint", circle(CENTER, 980, 420, 120).map(([x, y]) => [x, 980 + (y - 980) * 0.42]), PLAIN);
  // 손잡이와 주둥이
  area(page, "skyDeep", [...curve([[250, 420], [120, 400], [76, 520], [120, 660], [250, 720]], false), ...curve([[250, 660], [168, 612], [142, 520], [170, 462], [250, 480]], false)]);
  area(page, "skyDeep", [...curve([[600, 660], [700, 600], [726, 470], [800, 384]], false), ...curve([[846, 420], [796, 520], [766, 640], [600, 740]], false)]);
  const pot = mirror([[CENTER, 330], [326, 346], [214, 440], [186, 580], [236, 730], [330, 810], [CENTER, 826]]);
  page.tint("sky");
  within(page, pot.map(([x, y]) => [x - 14, y]), () => {
    area(page, "blue", [...range(50, (_, t) => [t * W, 700 + Math.sin(t * 34) * 10]), [W, 900], [0, 900]], PLAIN);
    // 큰 꽃 한 송이
    range(6, (i) => { const a = UP + i / 6 * TAU; const [x, y] = polar(434, 560, 62, a); area(page, i % 2 ? "pink" : "blush", circle(x, y, 44, 40), PLAIN); });
    disc(page, "sun", 434, 560, 38);
    [[-1, 250], [1, 618]].forEach(([s, x]) => blade(page, [434 + s * 108, 590], [x, 520], 84, ["leaf", "leafDark"], { bend: 0.16 * s }));
  }, BOLD);
  area(page, "blue", mirror([[CENTER, 262], [360, 278], [306, 330], [318, 366], [CENTER, 376]]).map(([x, y]) => [x - 14, y]));
  disc(page, "coral", 434, 236, 34, BOLD);
  // 찻잔
  area(page, "coral", [...curve([[748, 912], [822, 900], [838, 972], [786, 1024], [716, 1020]], false), ...curve([[724, 984], [776, 986], [798, 958], [782, 932], [742, 944]], false)]);
  area(page, "blush", mirror([[CENTER, 1076], [292, 1070], [250, 1050], [292, 1034], [CENTER, 1030]]).map(([x, y]) => [x + 134, y + 34]));
  area(page, "paper", [...curve([[414, 870], [430, 980], [500, 1076], [582, 1090], [664, 1076], [734, 980], [750, 870]], false)]);
  area(page, "tan", circle(582, 872, 168, 80).map(([x, y]) => [x, 872 + (y - 872) * 0.24]), PLAIN);
  line(page, curve([[428, 960], [500, 984], [582, 990], [664, 984], [736, 960]], false), 6);
}

function cat(page) {
  sheet(page, "mint");
  area(page, "cream", box(120, 60, 656, 470));
  page.tint("dawn");
  within(page, box(152, 92, 592, 406), () => {
    disc(page, "yellow", 600, 220, 78);
    ground(page, "night", [[100, 430], [300, 360], [480, 410], [800, 330]]);
  }, PLAIN);
  area(page, "wood", box(-10, 780, W + 20, 430));
  area(page, "coral", circle(CENTER, 946, 408, 140).map(([x, y]) => [x, 946 + (y - 946) * 0.42]));
  area(page, "blush", circle(CENTER, 908, 372, 130).map(([x, y]) => [x, 908 + (y - 908) * 0.36]), PLAIN);
  // 몸을 만 고양이
  page.tint("orange");
  within(page, curve([[150, 850], [140, 700], [230, 560], [400, 500], [580, 530], [710, 640], [760, 790], [720, 900], [560, 960], [360, 960], [210, 930]], true), () => {
    [[300, 480, 330, 640], [430, 460, 440, 620], [560, 470, 540, 640], [680, 540, 632, 690]].forEach(([x0, y0, x1, y1]) => blade(page, [x0, y0], [x1, y1], 70, ["brick", "brick"], { bend: 0.04, fat: 0.35 }));
  }, BOLD);
  // 앞으로 감은 꼬리
  area(page, "dusk", curve([[748, 776], [774, 880], [696, 968], [540, 1002], [420, 994], [376, 956], [410, 914], [520, 922], [630, 894], [690, 826]], true));
  crease(page, [[560, 924], [580, 960], [574, 992]], 8);
  crease(page, [[648, 894], [676, 926], [684, 962]], 8);
  // 머리
  [[-1, "orange"], [1, "orange"]].forEach(([s, tint]) => {
    const m = (points) => points.map(([u, v]) => [318 + u * s, 800 + v]);
    area(page, tint, m(curve([[30, -90], [70, -176], [118, -190], [142, -120], [136, -40]], false)));
    area(page, "blush", m(curve([[72, -104], [98, -150], [116, -112], [110, -70]], true)), PLAIN);
  });
  page.tint("orange");
  const head = curve([[318, 694], [212, 712], [158, 790], [178, 876], [250, 926], [318, 934], [386, 926], [458, 876], [478, 790], [424, 712]], true);
  within(page, head, () => {
    area(page, "cream", curve([[318, 800], [250, 836], [226, 890], [270, 950], [366, 950], [410, 890], [386, 836]], true), PLAIN);
    [-1, 0, 1].forEach((i) => blade(page, [318 + i * 46, 680], [318 + i * 30, 764], 34, ["brick", "brick"], { bend: 0, fat: 0.35 }));
  }, BOLD);
  [-1, 1].forEach((s) => {
    stroke(page, curve([[318 + s * 116, 806], [318 + s * 86, 830], [318 + s * 52, 812]], false, 6), { from: 3, mid: 9, to: 3 });
    stroke(page, curve([[318, 872], [318 + s * 18, 886], [318 + s * 42, 874]], false, 5), { from: 6, mid: 6, to: 2 });
    [0, 1].forEach((i) => stroke(page, curve([[318 + s * 92, 858 + i * 20], [318 + s * 150, 852 + i * 26], [318 + s * 214, 862 + i * 34]], false, 8), { from: 5, mid: 4, to: 1 }));
  });
  area(page, "cocoa", curve([[318, 868], [298, 850], [306, 840], [330, 840], [338, 850]], true), { width: 5, weight: 0 });
}

function sailboat(page) {
  sheet(page, "peach");
  disc(page, "yellow", 640, 330, 300);
  disc(page, "sun", 640, 330, 200);
  disc(page, "coral", 640, 330, 104);
  [["skyDeep", 760], ["water", 850]].forEach(([tint, y], i) => ground(page, tint, range(8, (k) => [k * 140 - 40, y + (k % 2 ? 22 : -22) * (i ? 1 : -1)])));
  // 돛
  // 돛의 안쪽 끝을 덮는 너비. 더 좁으면 돛과 돛대 사이에 칠하기 어려운 실틈이 생긴다.
  const mast = [[428, 110], [468, 110], [468, 850], [428, 850]];
  area(page, "paper", [...curve([[430, 150], [300, 420], [130, 720]], false), ...curve([[130, 720], [280, 752], [430, 744]], false).slice(1)]);
  line(page, curve([[232, 560], [330, 574], [430, 568]], false), 6);
  line(page, curve([[332, 360], [380, 370], [430, 364]], false), 6);
  page.tint("red");
  within(page, [...curve([[466, 190], [640, 420], [706, 720]], false), ...curve([[706, 720], [590, 752], [466, 744]], false).slice(1)], () => {
    area(page, "cream", [[400, 420], [760, 420], [760, 560], [400, 560]], PLAIN);
  }, BOLD);
  area(page, "bark", mast, { width: 6, weight: 2 });
  area(page, "coral", curve([[448, 50], [520, 70], [580, 56], [562, 94], [520, 116], [448, 110]], false), PLAIN);
  // 배
  const hull = [...curve([[110, 800], [300, 826], [560, 826], [780, 780]], false), ...curve([[720, 930], [600, 1010], [280, 1010], [170, 920]], false)];
  page.tint("wood");
  within(page, hull, () => area(page, "cream", [...curve([[60, 850], [300, 884], [560, 884], [840, 830]], false), ...curve([[840, 880], [560, 934], [300, 934], [60, 900]], false)], PLAIN), BOLD);
  [["waterDeep", 960], ["blue", 1050], ["navy", 1136]].forEach(([tint, y], i) => ground(page, tint, range(8, (k) => [k * 140 - 60, y + (k % 2 ? 24 : -24) * (i % 2 ? 1 : -1)]), BOLD));
}

function tulips(page) {
  sheet(page, "lilac");
  range(4, (i) => { const y = 260 + i * 210; ground(page, ["blush", "peach", "cream", "leafLight"][i], [[-20, y], [240, y - 50 + i * 12], [520, y + 30], [W + 20, y - 40]]); });
  const bloom = (x, y, k, tints) => {
    const m = (points) => points.map(([u, v]) => [x + u * k, y + v * k]);
    area(page, tints[1], m(curve([[-20, 130], [-124, 60], [-140, -60], [-120, -170], [-40, -80]], true)));
    area(page, tints[1], m(curve([[20, 130], [124, 60], [140, -60], [120, -170], [40, -80]], true)));
    area(page, tints[0], m([...curve([[0, 156], [-84, 100], [-96, -10], [-54, -120], [0, -196]], false), ...curve([[0, -196], [54, -120], [96, -10], [84, 100], [0, 156]], false).slice(1, -1)]));
    crease(page, m([[0, 110], [-6, 0], [0, -110]]), 8);
  };
  const stem = (x0, y0, x1) => { page.tint("leaf"); area(page, "leaf", [...curve([[x0 - 13, y0], [lerp(x0, x1, 0.5) - 19, 860], [x1 - 14, H + 20]], false), ...curve([[x1 + 14, H + 20], [lerp(x0, x1, 0.5) + 7, 860], [x0 + 13, y0]], false)], PLAIN); };
  stem(214, 560, 300); stem(690, 520, 600); stem(452, 420, 450);
  blade(page, [330, H + 40], [70, 700], 190, ["leafDark", "leaf"], { bend: -0.1, fat: 0.55 });
  blade(page, [570, H + 40], [830, 690], 190, ["leaf", "leafDark"], { bend: 0.1, fat: 0.55 });
  bloom(214, 470, 0.98, ["yellow", "sun"]);
  bloom(690, 440, 0.98, ["coral", "red"]);
  blade(page, [420, H + 40], [330, 760], 150, ["leaf", "sage"], { bend: 0.08, fat: 0.55 });
  blade(page, [480, H + 40], [580, 740], 150, ["sage", "leaf"], { bend: -0.08, fat: 0.55 });
  bloom(452, 330, 1.18, ["pink", "rose"]);
}

function whale(page) {
  sheet(page, "navy");
  disc(page, "cream", 650, 250, 170);
  crease(page, [[720, 130], [780, 240], [740, 350]], 8);
  [[110, 120, 32], [290, 200, 27], [420, 90, 30], [96, 370, 27]].forEach(([x, y, r]) => area(page, "yellow", range(10, (k) => polar(x, y, k % 2 ? r * 0.46 : r * 1.3, UP + k * TAU / 10)), PLAIN));
  ground(page, "night", [[-20, 520], [220, 480], [500, 540], [W + 20, 470]]);
  ground(page, "blue", [[-20, 640], [260, 600], [560, 660], [W + 20, 600]]);
  page.group("translate(-30 0)", () => {
    // 고래
    const outline = curve([[96, 760], [120, 640], [240, 556], [420, 540], [580, 600], [680, 690], [760, 660], [772, 560], [716, 480], [800, 486], [840, 540], [900, 470], [880, 600], [832, 690], [770, 800], [640, 900], [440, 940], [240, 920], [130, 860]], true);
    page.tint("skyDeep");
    within(page, outline, () => {
      area(page, "foam", curve([[60, 790], [240, 800], [440, 800], [600, 830], [720, 800], [640, 960], [300, 1000], [60, 920]], true), PLAIN);
      range(4, (i) => stroke(page, curve([[190 + i * 92, 814 + i * 3], [230 + i * 96, 870], [290 + i * 92, 940]], false, 8), { from: 7, mid: 6, to: 2 }));
    }, BOLD);
    area(page, "blue", curve([[420, 790], [540, 800], [600, 900], [570, 1000], [470, 930]], true));
    page.ink(toPath(circle(214, 730, 15, 24)));
    crease(page, [[172, 706], [214, 690], [256, 710]], 8);
    // 물줄기
    [[-1, "sky"], [1, "foam"]].forEach(([s, tint]) => area(page, tint, [...curve([[330, 540], [326 + s * 4, 440], [330 + s * 60, 372], [330 + s * 118, 410]], false), ...curve([[330 + s * 122, 452], [330 + s * 66, 432], [330 + s * 28, 480], [330 + s * 16, 540]], false)], PLAIN));
  });
  [["water", 960], ["waterDeep", 1050], ["teal", 1130]].forEach(([tint, y], i) => ground(page, tint, range(8, (k) => [k * 140 - 60, y + (k % 2 ? 24 : -24) * (i % 2 ? 1 : -1)]), BOLD));
}

export const calm = [
  { title: "창가의 화병", category: "꽃과 식물", set: "forest", level: "easy", draw: vase },
  { title: "어항 속 금붕어", category: "동물과 자연", set: "sea", level: "easy", draw: fishbowl },
  { title: "접시에 담은 배", category: "음식과 소품", set: "autumn", level: "easy", draw: pears },
  { title: "차 한 잔", category: "음식과 소품", set: "rain", level: "easy", draw: teapot },
  { title: "낮잠 자는 고양이", category: "동물과 자연", set: "sunset", level: "easy", draw: cat },
  { title: "노을 속 돛단배", category: "풍경 여행", set: "sunset", level: "easy", draw: sailboat },
  { title: "튤립 세 송이", category: "꽃과 식물", set: "blossom", level: "easy", draw: tulips },
  { title: "밤바다의 고래", category: "동물과 자연", set: "night", level: "easy", draw: whale }
];
