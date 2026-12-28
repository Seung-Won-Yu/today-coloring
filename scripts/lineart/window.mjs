// 유리창: 색유리를 납선으로 이은 창. 빛이 비치는 재료로 칠할 것을 생각하고, 유리 조각 하나하나를 칸으로 그린다.
import { H, W, createRandom, ellipse, facing, polar, rect } from "./kit.mjs";
import { TAU, bezier, circle, curve, lerp, range, toPath } from "./ink.mjs";

const UP = -Math.PI / 2;
const [BOLD, LEAD, THIN] = [9, 6.4, 5];
const pane = (page, tint, points, width = LEAD) => { page.tint(tint); page.shape(toPath(points), width); };
const disk = (page, tint, x, y, r, width = LEAD) => { page.tint(tint); page.shape(ellipse(x, y, r), width); };
const seam = (page, points, width = THIN) => page.line(toPath(points, false), width);
const inside = (page, tint, points, draw, width = LEAD) => { page.tint(tint); page.inside(toPath(points), draw, width); };
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };
const cycle = (list, i) => list[(i % list.length + list.length) % list.length];

// 끝이 뾰족한 아치
const arch = (x, top, w, bottom) => {
  const spring = top + w * 0.78;
  const left = bezier([x - w / 2, spring], [x - w / 2, spring - w * 0.42], [x - w * 0.24, top + w * 0.16], [x, top]);
  return [[x - w / 2, bottom], ...left, ...left.slice(0, -1).reverse().map(([px, py]) => [2 * x - px, py]), [x + w / 2, bottom]];
};
// 둥근 잎이 n 장 붙은 고딕 창살의 구멍
const foil = (x, y, r, n, turn = UP) => range(n * 12, (i) => polar(x, y, r * (0.62 + 0.38 * Math.abs(Math.cos(i / 12 * Math.PI)) ** 0.7), turn + i / (n * 12) * TAU));

// ── 장미창 ──

function drawRose(page) {
  sheet(page, ["navy", "night"]);
  range(34, (i) => [1, -1].forEach((side) => seam(page, [[-960 + i * 84, 0], [-960 + i * 84 + side * 900, 1200]])));
  const [cx, cy] = [W / 2, 442];
  [[84, 84], [W - 84, 84]].forEach(([x, y]) => {
    disk(page, "tan", x, y, 64);
    disk(page, "teal", x, y, 50);
    pane(page, "sun", foil(x, y, 42, 4), THIN);
    disk(page, "red", x, y, 14, THIN);
  });
  disk(page, "tan", cx, cy, 428, BOLD);
  range(24, (i) => disk(page, i % 2 ? "sun" : "red", ...polar(cx, cy, 404, UP + i * TAU / 24), 14, THIN));
  disk(page, "blue", cx, cy, 380, BOLD);
  range(12, (i) => {
    const [x, y] = polar(cx, cy, 311, UP + i * TAU / 12);
    disk(page, i % 2 ? "red" : "purple", x, y, 66);
    pane(page, i % 2 ? "yellow" : "sky", foil(x, y, 53, i % 2 ? 4 : 5, UP + i * TAU / 12), THIN);
    disk(page, i % 2 ? "teal" : "rose", x, y, 17, THIN);
  });
  disk(page, "skyDeep", cx, cy, 240);
  range(12, (i) => {
    const map = facing(cx, cy, UP + (i + 0.5) * TAU / 12);
    const petal = (from, to, half) => { const side = bezier([from, -half * 0.42], [lerp(from, to, 0.4), -half * 1.1], [lerp(from, to, 0.74), -half * 1.14], [to, 0]); return [...side, ...side.slice(0, -1).reverse().map(([u, v]) => [u, -v])].map(([u, v]) => map(u, v)); };
    pane(page, i % 2 ? "navy" : "plum", petal(104, 284, 48));
    inside(page, i % 2 ? ["coral", "sun"] : ["yellow", "orange"], petal(122, 258, 32), () => seam(page, [map(186, -60), map(200, 0), map(186, 60)]), THIN);
  });
  disk(page, "red", cx, cy, 112);
  range(12, (i) => {
    const map = facing(cx, cy, UP + i * TAU / 12);
    pane(page, i % 2 ? "cream" : "sun", curve([[42, 0], [66, -14], [98, 0], [66, 14]], true, 5).map(([u, v]) => map(u, v)), THIN);
  });
  disk(page, "blue", cx, cy, 44);
  pane(page, "cream", foil(cx, cy, 34, 6), THIN);
  disk(page, "red", cx, cy, 12, THIN);

  range(5, (i) => {
    const [x, top, w] = [cx + (i - 2) * 174, i % 4 ? 906 : 846, 150];
    pane(page, "tan", arch(x, top, w, H + 30), BOLD);
    const ground = [["night", "navy"], ["red", "brick"], ["blue", "night"]][Math.min(i, 4 - i)];
    inside(page, ground, arch(x, top + 26, w - 32, H + 30), () => {
      range(9, (k) => [1, -1].forEach((side) => seam(page, [[x - 60 * side, top + 10 + k * 46], [x + 60 * side, top + 80 + k * 46]])));
      range(3, (k) => {
        const y = top + 118 + k * 104;
        disk(page, i % 2 ? "yellow" : "coral", x, y, 40);
        pane(page, i % 2 ? "teal" : "cream", foil(x, y, 31, 4, UP + Math.PI / 4), THIN);
        disk(page, i % 2 ? "cream" : "sun", x, y, 10, THIN);
      });
    }, LEAD);
  });
}

// ── 돔 천장 ──

// 올려다본 유리 돔. 가운데 구멍이 위쪽으로 치우쳐 있어 기울어진 깊이가 생긴다.
function drawDome(page) {
  const COUNT = 16;
  const at = (r, angle) => [W / 2 + r * Math.cos(angle), 440 + r * 0.2 + r * Math.sin(angle)];
  const hoop = (r) => range(96, (i) => at(r, i / 96 * TAU));
  const radii = [62, 128, 212, 318, 450, 612, 860];
  sheet(page, "night");
  const inCell = (row, i) => (u, v) => at(lerp(radii[row], radii[row + 1], u), UP + (i + 0.5 + v / 2) * TAU / COUNT);
  // 끝이 뾰족한 꽃잎. lean 만큼 옆으로 기운다.
  const petal = (map, from, to, wide, lean = 0) => {
    const side = (sign) => bezier([from, 0], [lerp(from, to, 0.16), sign * wide * 1.36 + lean * 0.2], [lerp(from, to, 0.72), sign * wide * 1.06 + lean * 0.8], [to, lean], 0.04);
    return [...side(-1), ...side(1).slice(1, -1).reverse()].map(([u, v]) => map(u, v));
  };
  const rows = [
    () => {},
    (map, i) => { pane(page, i % 2 ? "coral" : "sun", petal(map, 0.08, 0.96, 0.8)); },
    (map, i) => { pane(page, "sky", petal(map, 0.36, 0.95, 0.86)); [-1, 1].forEach((side) => pane(page, "leaf", petal(map, 0.08, 0.66, 0.34, side * 0.62), THIN)); pane(page, i % 2 ? "rose" : "plum", petal(map, 0.12, 0.84, 0.4)); },
    (map, i) => { seam(page, [map(0, 0), map(1, 0)]); disk(page, i % 2 ? "cream" : "yellow", ...map(0.6, 0), 36); disk(page, i % 2 ? "coral" : "teal", ...map(0.6, 0), 20, THIN); range(2, (k) => pane(page, "mint", petal(map, 0.06, 0.4, 0.26, (k * 2 - 1) * 0.4), THIN)); },
    (map, i) => {
      [-1, 1].forEach((side) => { pane(page, "leafDark", petal(map, 0.1, 0.72, 0.3, side * 0.74)); pane(page, "leafLight", petal(map, 0.06, 0.48, 0.22, side * 0.34), THIN); });
      pane(page, i % 2 ? "red" : "purple", petal(map, 0.16, 0.95, 0.62));
      pane(page, i % 2 ? "dusk" : "lilac", petal(map, 0.24, 0.78, 0.36), THIN);
      pane(page, "sun", petal(map, 0.3, 0.54, 0.16), THIN);
    },
    (map, i) => {
      seam(page, [map(0, 0), map(1, 0)]);
      range(3, (k) => seam(page, range(9, (_, t) => map(0.24 + k * 0.26 - Math.sin(t * Math.PI) * 0.08, t * 2 - 1))));
      disk(page, i % 2 ? "sun" : "coral", ...map(0.34, 0), 50);
      pane(page, i % 2 ? "red" : "cream", foil(...map(0.34, 0), 40, 5, UP + (i + 0.5) * TAU / COUNT), THIN);
      disk(page, i % 2 ? "cream" : "teal", ...map(0.34, 0), 12, THIN);
    }
  ];
  const grounds = [["yellow", "cream"], ["skyDeep", "water"], ["blue", "skyDeep"], ["teal", "waterDeep"], ["sky", "skyDeep"], ["navy", "night", "blue"]];
  rows.map((draw, row) => row).reverse().forEach((row) => {
    pane(page, grounds[row], hoop(radii[row + 1]), row > 3 ? BOLD : LEAD);
    range(COUNT, (i) => seam(page, [at(radii[row], UP + i * TAU / COUNT), at(radii[row + 1], UP + i * TAU / COUNT)], LEAD));
    range(COUNT, (i) => rows[row](inCell(row, i), i));
  });
  // 살과 테
  [612, 450, 318, 212].forEach((r) => {
    const thick = 7 + r * 0.026;
    page.tint("sun");
    page.shape(toPath(hoop(r + thick)) + toPath(hoop(r - thick).reverse()), LEAD);
    range(COUNT * 2, (i) => seam(page, [at(r - thick, UP + i * TAU / COUNT / 2), at(r + thick, UP + i * TAU / COUNT / 2)]));
  });
  range(COUNT, (i) => {
    const angle = UP + i * TAU / COUNT;
    const wide = (r) => (4 + r * 0.017) / r;
    pane(page, "tan", [at(212, angle - wide(212)), at(900, angle - wide(900)), at(900, angle + wide(900)), at(212, angle + wide(212))]);
  });
  pane(page, "sun", hoop(72));
  inside(page, ["cream", "yellow"], hoop(56), () => range(4, (i) => seam(page, [at(60, UP + i * TAU / 8), at(60, UP + (i + 4) * TAU / 8)])));
}

// ── 해 지는 강 ──

function leafPane(page, tint, x, y, angle, long, half, hasRib = true) {
  const map = facing(x, y, angle);
  const side = bezier([0, 0], [long * 0.24, -half * 1.3], [long * 0.7, -half * 1.05], [long, 0], 8);
  inside(page, tint, [...side, ...side.slice(1, -1).reverse().map(([u, v]) => [u, -v])].map(([u, v]) => map(u, v)), () => { if (hasRib) seam(page, [map(0, 0), map(long * 0.5, half * 0.1), map(long, 0)], 4.4); }, LEAD);
}

function iris(page, x, y, s, [light, deep]) {
  const p = (u, v) => [x + u * s, y + v * s];
  const petal = (tint, points) => pane(page, tint, curve(points.map(([u, v]) => p(u, v)), true, 7));
  petal(deep, [[0, -10], [-34, -52], [-38, -104], [-12, -138], [4, -92]]);
  petal(deep, [[0, -10], [34, -52], [38, -104], [12, -138], [-4, -92]]);
  petal(light, [[0, 0], [-26, -48], [-18, -112], [0, -146], [18, -112], [26, -48]]);
  petal(light, [[0, -8], [-46, -30], [-92, -8], [-104, 44], [-74, 74], [-38, 40]]);
  petal(light, [[0, -8], [46, -30], [92, -8], [104, 44], [74, 74], [38, 40]]);
  petal(deep, [[0, -12], [-36, 24], [-42, 82], [0, 122], [42, 82], [36, 24]]);
  petal("sun", [[0, 2], [-12, 28], [0, 62], [12, 28]]);
}

function drawRiver(page) {
  const random = createRandom(41);
  const [sx, sy] = [462, 470];
  sheet(page, "purple");
  const rings = ["purple", "mauve", "rose", "coral", "dusk", "peach", "yellow", "cream"];
  rings.forEach((tint, i) => {
    const [outer, inner] = [820 - i * 94, 726 - i * 94];
    disk(page, tint, sx, sy, outer);
    if (i < 7) range(18, (k) => { const angle = (k + (i % 2) / 2) * TAU / 18 + 0.09; seam(page, [polar(sx, sy, inner, angle), polar(sx, sy, outer, angle)]); });
  });
  disk(page, "sun", sx, sy, 66);
  const hills = [
    [["lilac", "mauve"], [[-60, 548], [80, 470], [210, 522], [340, 456], [470, 538], [610, 470], [740, 516], [860, 440], [960, 520]]],
    [["dawn", "night"], [[-60, 604], [110, 560], [280, 606], [430, 572], [580, 612], [740, 566], [960, 610]]],
    [["pine", "leafDark"], [[-60, 664], [120, 632], [320, 668], [500, 648], [680, 672], [960, 630]]]
  ];
  hills.forEach(([tints, ridge], row) => {
    const top = curve(ridge, false, 12);
    inside(page, tints, [...top, [W + 60, H], [-60, H]], () => range(12, (i) => { const x = -20 + i * 84 + row * 30; seam(page, [[x, 420], [x + (i % 2 ? 26 : -22), 700]]); }));
  });
  // 들판은 강이 시작되는 먼 자리로 모인다.
  inside(page, ["leaf", "leafLight", "sage", "leafDark"], [...curve([[-60, 700], [200, 684], [448, 694], [700, 682], [960, 700]], false, 14), [W + 40, H + 40], [-40, H + 40]], () => {
    range(12, (i) => seam(page, [[540, 500], [lerp(-1500, 2500, i / 11), H + 60]]));
    [752, 836, 950, 1090].forEach((y, i) => seam(page, curve([[-60, y + 14], [220, y - 12], [448, y + 10], [700, y - 14], [960, y + 12]], false, 14)));
  });
  const [left, right] = [[[486, 676], [548, 732], [452, 792], [250, 870], [236, 980], [400, 1090], [470, 1240]], [[590, 676], [668, 730], [644, 806], [500, 880], [520, 970], [760, 1070], [930, 1240]]].map((side) => curve(side, false, 10));
  inside(page, (x, y) => { const lane = Math.abs(x - 470 - (y - 690) * 0.1) < 62; const row = Math.floor(y / 30) % 3; return lane ? ["yellow", "dusk", "peach"][row] : ["skyDeep", "water", "waterDeep"][row]; }, [...left, ...right.reverse()], () => {
    range(12, (i) => { const y = 716 + i * (27 + i * 1.3); seam(page, curve(range(12, (k) => [180 + k * 72, y + (k % 2 ? 7 : -7) * (0.5 + i * 0.08)]), false, 12)); });
    range(7, (i) => seam(page, [[548 + (i - 3) * 30, 668], [560 + (i - 3) * 132, H + 40]]));
  }, BOLD);
  // 앞을 감싸는 두 그루
  const trunk = (points, base, top) => {
    const middle = curve(points, false, 14);
    const edge = (side) => middle.map(([x, y], i) => [x + side * lerp(base, top, (i / (middle.length - 1)) ** 0.6), y]);
    inside(page, ["bark", "wood", "cocoa"], [...edge(-1), ...edge(1).reverse()], () => {
      [-0.3, 0.32].forEach((share) => seam(page, middle.map(([x, y], i) => [x + share * lerp(base, top, (i / (middle.length - 1)) ** 0.6) + Math.sin(y * 0.02 + share * 9) * 5, y])));
      range(8, (i) => { const [x, y] = middle[Math.floor((i + 0.5) / 8 * middle.length)]; seam(page, [[x - 90, y + 18], [x + 90, y - 22]]); });
    }, BOLD);
  };
  trunk([[70, 1260], [96, 980], [70, 700], [104, 420], [60, 140], [80, -40]], 84, 34);
  trunk([[838, 1260], [806, 1020], [836, 760], [796, 500], [832, 220], [806, -40]], 78, 32);
  const spots = [];
  for (let i = 0; i < 2600 && spots.length < 74; i++) {
    const [x, y] = [random.between(-20, W + 20), random.between(-30, 430)];
    const roof = 96 + 330 * Math.abs((x - 452) / 452) ** 1.7;
    if (y < roof && spots.every(([px, py]) => Math.hypot(px - x, py - y) > 54)) spots.push([x, y]);
  }
  spots.sort((a, b) => b[1] - a[1]).forEach(([x, y], i) => leafPane(page, cycle(["leafDark", "leaf", "sun", "pine", "leafLight", "orange"], Math.floor(random() * 6) + i), x, y, Math.PI / 2 + (x - 448) / 448 * 0.9 + random.between(-0.5, 0.5), random.between(86, 112), random.between(24, 31)));
  // 앞의 붓꽃
  [[60, 1220, -1.75], [150, 1230, -1.5], [236, 1230, -1.38], [330, 1230, -1.7], [610, 1230, -1.46], [700, 1230, -1.68], [790, 1230, -1.5], [868, 1230, -1.36]].forEach(([x, y, angle], i) => leafPane(page, i % 2 ? "leafDark" : "leaf", x, y, angle, 230 + i % 3 * 34, 17, false));
  [[106, 1020, 0.92, 0], [286, 1088, 0.8, 1], [646, 1092, 0.78, 1], [796, 1024, 0.94, 0]].forEach(([x, y, s, kind]) => iris(page, x, y, s, kind ? ["lilac", "purple"] : ["skyDeep", "night"]));
}

// ── 목련 ──

function magnolia(page, x, y, s, angle, open = 1) {
  const map = facing(x, y, angle, s);
  const petal = (turn, long, half, [tip, root]) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const to = ([u, v]) => map(u * cos - v * sin, u * sin + v * cos);
    const outline = (share, wide) => curve([[0, 0], [long * share * 0.28, -half * 0.74 * wide], [long * share * 0.62, -half * wide], [long * share * 0.9, -half * 0.52 * wide], [long * share, 0], [long * share * 0.9, half * 0.52 * wide], [long * share * 0.62, half * wide], [long * share * 0.28, half * 0.74 * wide]], true, 9).map(to);
    pane(page, tip, outline(1, 1));
    pane(page, root, outline(0.6, 0.56), THIN);
  };
  const [pale, deep] = [["blush", "pink"], ["pink", "rose"]];
  [-0.98, 0.98].forEach((turn) => petal(turn * open, 176, 44, deep));
  [-0.5, 0.5].forEach((turn) => petal(turn * open, 206, 52, pale));
  petal(0, 214, 54, deep);
  [-0.74, 0.74].forEach((turn) => petal(turn * open, 150, 44, pale));
  petal(-0.24 * open, 160, 46, ["cream", "pink"]);
  petal(0.28 * open, 150, 46, ["blush", "rose"]);
  pane(page, "leafDark", curve([[-26, 0], [-6, -26], [30, -20], [44, 0], [30, 20], [-6, 26]], true, 7).map(([u, v]) => map(u, v)));
}

function drawMagnolia(page) {
  const bands = ["navy", "night", "blue", "dawn", "lilac", "blush", "peach", "yellow"];
  sheet(page, (x, y) => cycle(bands, Math.min(7, Math.floor((y + Math.sin(x * 0.008) * 40 + 20) / 152))));
  range(15, (i) => seam(page, curve(range(9, (k) => [-60 + k * 128, 40 + i * 78 + Math.sin(k * 0.9 + i * 1.3) * 26]), false, 14)));
  range(8, (i) => seam(page, curve(range(9, (k) => [60 + i * 116 + Math.sin(k * 1.1 + i * 2) * 24, -40 + k * 160]), false, 14)));
  const [mx, my] = [604, 318];
  disk(page, "cream", mx, my, 232, BOLD);
  inside(page, ["yellow", "cream", "paper"], circle(mx, my, 206), () => { range(5, (i) => seam(page, [polar(mx, my, 210, i * TAU / 10 + 0.2), polar(mx, my, 210, (i + 5) * TAU / 10 + 0.2)])); page.shape(ellipse(mx, my, 96), LEAD); }, LEAD);
  const limb = (points, from, to) => {
    const middle = curve(points, false, 12);
    const edge = (side) => middle.map(([x, y], i) => { const [a, b] = [middle[Math.max(0, i - 1)], middle[Math.min(middle.length - 1, i + 1)]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const wide = lerp(from, to, i / (middle.length - 1)) * side; return [x - (b[1] - a[1]) / long * wide, y + (b[0] - a[0]) / long * wide]; });
    inside(page, ["bark", "cocoa", "wood"], [...edge(-1), ...edge(1).reverse()], () => range(Math.floor(middle.length / 9), (i) => { const [x, y] = middle[i * 9 + 5]; seam(page, [[x - 44, y - 16], [x + 44, y + 22]]); }), LEAD);
  };
  limb([[300, 900], [220, 760], [196, 640]], 15, 8);
  limb([[470, 690], [600, 700], [716, 640]], 15, 8);
  limb([[520, 560], [430, 420], [372, 300]], 13, 7);
  limb([[640, 330], [720, 300], [790, 190]], 10, 6);
  limb([[230, 1010], [430, 1040], [560, 990]], 16, 8);
  limb([[-50, 1120], [150, 1030], [320, 880], [440, 720], [530, 540], [640, 330], [700, 60], [720, -40]], 34, 10);
  [[90, 1000, -2.2, 130], [380, 860, 0.3, 140], [560, 470, 0.1, 128], [250, 800, -2.7, 128], [676, 200, -2.5, 118], [500, 1046, 0.9, 136]].forEach(([x, y, angle, long], i) => leafPane(page, i % 2 ? "leafDark" : "leaf", x, y, angle, long, 34));
  magnolia(page, 190, 640, 1.06, -1.86);
  magnolia(page, 372, 296, 0.92, -1.8, 0.86);
  magnolia(page, 716, 640, 1.08, -1.05);
  magnolia(page, 566, 990, 1.02, -0.62, 1.04);
  magnolia(page, 792, 184, 0.72, -1.2, 0.5);
}

// ── 포도 덩굴 ──

function drawVine(page) {
  const random = createRandom(23);
  sheet(page, (x, y) => cycle(["yellow", "cream", "peach", "sky", "foam"], Math.floor(x / 150 + y / 210 + Math.sin(x * 0.01 + y * 0.013))));
  range(9, (i) => seam(page, curve(range(8, (k) => [-60 + k * 150, 60 + i * 142 + Math.sin(k * 1.4 + i) * 34]), false, 14)));
  range(9, (i) => seam(page, curve(range(8, (k) => [30 + i * 108 + Math.sin(k * 1.2 + i * 1.7) * 26, -60 + k * 200]), false, 14)));
  // 나무 시렁
  const slat = (points, turns) => { inside(page, ["tan", "wood"], points, () => turns.forEach((cut) => seam(page, cut)), BOLD); };
  [150, 746].forEach((x) => slat([[x - 19, -20], [x + 19, -20], [x + 19, H + 20], [x - 19, H + 20]], range(5, (i) => [[x - 30, 130 + i * 250], [x + 30, 150 + i * 250]])));
  [120, 620, 1096].forEach((y) => slat([[-20, y - 19], [W + 20, y - 19], [W + 20, y + 19], [-20, y + 19]], range(5, (i) => [[60 + i * 196, y - 30], [76 + i * 196, y + 30]])));
  const vine = (points, wide) => { page.tint("bark"); page.tube(toPath(curve(points, false, 12), false), wide, LEAD); };
  vine([[-40, 1010], [120, 930], [240, 760], [180, 560], [320, 380], [520, 300], [700, 180], [940, 120]], 22);
  vine([[240, 760], [430, 720], [600, 800], [760, 740], [940, 800]], 16);
  vine([[320, 380], [220, 260], [90, 210], [-40, 240]], 14);
  // 다섯 갈래 잎
  const lobe = (x, y, s, angle, tints) => {
    const map = facing(x, y, angle, s);
    const tips = [[0, 158], [1.02, 134], [-1.02, 134], [2.06, 100], [-2.06, 100]];
    const outline = range(120, (i) => {
      const a = -Math.PI + i / 120 * TAU;
      const reach = Math.max(...tips.map(([to, long]) => { const off = Math.abs(a - to) / 0.62; return off < 1 ? 52 + (long - 52) * (1 - off) ** 0.72 : 0; }), 52 * Math.min(1, (Math.PI - Math.abs(a)) / 0.5));
      return polar(0, 0, reach * (1 + 0.045 * Math.cos(a * 22)), a);
    });
    inside(page, tints, outline.map(([u, v]) => map(u, v)), () => tips.forEach(([a, long]) => seam(page, [map(0, 0), map(...polar(0, 0, long * 1.05, a))])));
  };
  const greens = ["leaf", "leafDark", "sage"];
  const golds = ["leafLight", "sun", "leaf"];
  const reds = ["orange", "coral", "sun"];
  [[250, 250, 1.02, 2.5, greens], [560, 240, 1.06, -0.5, golds], [330, 460, 1.1, 0.5, greens], [86, 420, 0.98, 2.2, reds], [760, 330, 1.06, 0.7, greens], [610, 480, 0.94, 0.2, reds], [130, 700, 1.02, 2.8, golds], [470, 640, 1.02, -0.7, greens], [820, 640, 1.0, -0.4, golds], [300, 880, 1.06, 1.0, reds], [90, 1040, 1.0, 2.0, greens], [650, 900, 1.06, 1.3, greens], [820, 1000, 1.0, 0.6, reds], [420, 1080, 0.98, 1.6, golds], [420, 90, 0.96, -1.7, reds], [110, 90, 0.96, -2.4, greens], [800, 90, 0.92, -1.0, golds]].forEach((spot) => lobe(...spot));
  const cluster = (x, y, rows, r, tints) => {
    page.tint("bark");
    page.tube(toPath([[x + 6, y - r * 3.2], [x, y - r * 0.6]], false), 8, LEAD);
    range(rows.length, (row) => range(rows[row], (k) => [x + (k - (rows[row] - 1) / 2) * r * 1.82 + random.between(-3, 3), y + row * r * 1.55 + random.between(-3, 3)])).flat().reverse().forEach(([gx, gy], i) => disk(page, cycle(tints, Math.floor(random() * tints.length) + i), gx, gy, r));
  };
  const dark = ["purple", "plum", "night", "mauve"];
  cluster(214, 560, [4, 5, 5, 4, 3, 2, 1], 27, dark);
  cluster(676, 560, [4, 5, 4, 4, 3, 2, 1], 27, dark);
  cluster(452, 860, [4, 5, 5, 4, 3, 2, 1], 27, ["purple", "plum", "rose", "mauve"]);
  cluster(446, 340, [3, 4, 4, 3, 2, 1], 25, ["leafLight", "sage", "yellow"]);
}

// ── 기하 창 ──

function drawPrairie(page) {
  const box = (tint, x, y, w, h, width = LEAD) => { page.tint(tint); page.shape(rect(x, y, w, h), width); };
  sheet(page, ["foam", "cream"]);
  range(8, (i) => seam(page, [[0, 60 + i * 156], [W, 60 + i * 156]]));
  [98, 328, W - 328, W - 98].forEach((x) => seam(page, [[x, 0], [x, H]]));
  [[98, 0], [328, 0], [W - 328, 0], [W - 98, 0]].forEach(([x], i) => [84, 1000].forEach((y) => box(i % 3 ? "teal" : "sun", x - 19, y, 38, 38, THIN)));
  // 테두리
  [[0, 1], [W, -1]].forEach(([edge, side]) => range(20, (i) => {
    const x = side > 0 ? edge : edge - 54;
    box(cycle(["sun", "cream", "brick", "cream"], i), x, i * 60, 54, 60, THIN);
    if (i % 4 === 2) box("yellow", x + 14, i * 60 + 17, 26, 26, THIN);
  }));
  const column = (x, top, bottom, half, tints) => {
    const steps = 7;
    const rise = half * 0.78;
    const pitch = 46;
    // 곧은 줄기 다발
    range(5, (k) => box(cycle(["leafDark", "cream", "sun", "cream", "leafDark"], k), x - 40 + k * 16, top + 120, 16, bottom - top - 120, THIN));
    // 위로 벌어진 갈매기 무늬. 아래 것부터 놓아 위가 앞으로 나온다.
    range(steps, (i) => {
      const y = top + (steps - 1 - i) * pitch;
      const wide = half - (steps - 1 - i) * 7;
      const strip = (from, to, tint) => pane(page, tint, [[x - wide, y + from - rise], [x, y + from], [x + wide, y + from - rise], [x + wide, y + to - rise], [x, y + to], [x - wide, y + to - rise]], THIN);
      strip(0, pitch - 14, cycle(tints, i));
      strip(pitch - 14, pitch, "cream");
      [-1, 1].forEach((side) => seam(page, [[x + side * wide * 0.5, y - rise * 0.5], [x + side * wide * 0.5, y - rise * 0.5 + pitch]]));
    });
    pane(page, "yellow", [[x - half, top - rise], [x - half * 0.44, top - rise * 1.5], [x, top - rise * 0.62], [x + half * 0.44, top - rise * 1.5], [x + half, top - rise], [x, top]], LEAD);
    pane(page, "brick", [[x, top - rise * 1.62], [x + half * 0.3, top - rise * 1.12], [x, top - rise * 0.62], [x - half * 0.3, top - rise * 1.12]], LEAD);
    // 뿌리 쪽의 네모들
    range(3, (row) => range(5, (k) => {
      const size = 38;
      box((row + k) % 2 ? cycle(["sun", "teal"], row) : cycle(["cream", "brick", "yellow"], row + k), x + (k - 2.5) * size, bottom + (row - 3) * size, size, size, THIN);
    }));
  };
  const autumn = ["leafDark", "leaf", "sun", "orange", "brick", "leaf", "teal"];
  column(208, 372, 1010, 134, autumn);
  column(W - 208, 372, 1010, 134, autumn);
  column(W / 2, 270, 960, 118, ["teal", "leafDark", "leaf", "leafLight", "sun", "orange", "brick"]);
  // 받침
  range(14, (i) => box(cycle(["brick", "sun", "cream", "teal", "cream", "sun", "brick"], i), 54 + i * 56.3, 1046, 56.3, 42, THIN));
  range(7, (i) => box(cycle(["leafDark", "cream", "sun", "cream"], i < 4 ? i : 6 - i), 54 + i * 112.6, 1088, 112.6, 72));
  range(7, (i) => { const x = 54 + (i + 0.5) * 112.6; pane(page, i % 2 ? "brick" : "yellow", [[x, 1100], [x + 24, 1124], [x, 1148], [x - 24, 1124]], THIN); });
  range(14, (i) => box(cycle(["cream", "teal"], i), 54 + i * 56.3, 1160, 56.3, 50, THIN));
  range(14, (i) => box(cycle(["teal", "cream", "brick", "cream"], i < 7 ? i : 13 - i), 54 + i * 56.3, -4, 56.3, 48, THIN));
  page.line(toPath([[54, 0], [54, H]], false), BOLD);
  page.line(toPath([[W - 54, 0], [W - 54, H]], false), BOLD);
  page.line(toPath([[54, 44], [W - 54, 44]], false), BOLD);
  page.line(toPath([[54, 1046], [W - 54, 1046]], false), BOLD);
}

export const windows = [
  { title: "장미창", set: "dancheong", level: "hard", draw: drawRose },
  { title: "유리 돔", set: "sea", level: "hard", draw: drawDome },
  { title: "해 지는 강", set: "sunset", level: "hard", draw: drawRiver },
  { title: "달밤의 목련", set: "blossom", level: "hard", draw: drawMagnolia },
  { title: "포도 덩굴", set: "autumn", level: "hard", draw: drawVine },
  { title: "들판의 창", set: "autumn", level: "hard", draw: drawPrairie }
];
