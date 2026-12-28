// 세밀한 표본: 박물 도감의 동판화처럼 뼈대와 결을 따라 그린 도안
import { W, H, createRandom, poly, polar, rect } from "../kit.mjs";
import { TAU, body, circle, contours, createNoise, curve, line, range, toPath } from "../ink.mjs";
import { UP, sheet, fill, solid, panel, pickFrom, both, etch } from "./tools.mjs";
import { moonflower, heartLeaf, tendril, vine, twistBud, star, luna } from "./moth.mjs";
import { beetles } from "./beetles.mjs";
import { nautilus, ammonite, scallop, starfish, urchin, coral } from "./nautilus.mjs";
import { dragonfly, lilyPad, waterLily, cattail, blade } from "./dragonfly.mjs";
import { spreadWing, passionflower, broadLeaf, curl, lobedLeaf, hummingbird } from "./hummingbird.mjs";
import { plume, peacock } from "./feathers.mjs";

export const specimens = [
  { title: "달밤의 긴꼬리산누에나방", set: "night", level: "hard", draw(page) {
    sheet(page, "navy");
    range(9, (i) => { fill(page, pickFrom(["navy", "night"], i), circle(448, 250, 1010 - i * 82), 4); });
    // 달의 얼룩은 우연한 높낮이의 등고선이다.
    const noise = createNoise(createRandom(23));
    panel(page, ["cream", "yellow"], circle(448, 250, 290), () => contours((x, y) => noise(x / 120, y / 84) + 0.4 * noise(x / 50 + 9, y / 40), [0.12], { x0: 150, x1: 746, y0: -20, y1: 420 })[0].forEach((sea) => { if (sea.points.length > 22) line(page, sea.points, 3.4); }), { width: 6, weight: 0 });
    etch(page, range(120, (i) => { const a = i / 120 * TAU; return [polar(448, 250, 290, a), polar(448, 250, 272 - (i % 2) * 9, a)]; }));
    both((u, v) => [448 + u, v], (p, s) => {
      const lean = (a) => s > 0 ? a : Math.PI - a;
      const leafAt = (u, v, a, size) => heartLeaf(page, ...p(u, v), lean(a), size, ["leafDark", "teal"]);
      [[318, 62, 24], [404, 600, 25], [62, 742, 26], [100, 884, 25]].forEach(([u, v, r]) => star(page, ...p(u, v), r));
      vine(page, [[20, 1230], [90, 1150], [180, 1190], [250, 1230]].map(([u, v]) => p(u, v)));
      vine(page, [[470, 1230], [390, 1130], [330, 1010], [400, 880], [424, 740], [400, 650]].map(([u, v]) => p(u, v)));
      tendril(page, ...p(312, 838), lean(0.5), 48, 1.5, -s);
      leafAt(404, 860, -0.4, 120);
      leafAt(350, 960, 2.7, 96);
      leafAt(384, 1130, -0.7, 130);
      leafAt(120, 1170, -0.5, 104);
      leafAt(66, 1060, -0.95, 104);
      leafAt(440, 60, 1.9, 74);
      leafAt(400, 6, 2.75, 100);
    });
    luna(page, 448, 400);
    both((u, v) => [448 + u, v], (p, s) => {
      moonflower(page, ...p(384, 1076), 98, s);
      moonflower(page, ...p(404, 780), 68, s * 2);
      twistBud(page, ...p(404, 690), s > 0 ? UP - 0.25 : UP + 0.25, 104);
      moonflower(page, ...p(424, 26), 62, s * 2.6);
    });
    moonflower(page, 448, 1118, 104, UP);
  } },
  { title: "보석 딱정벌레 아홉", set: "dancheong", level: "hard", draw: beetles },
  { title: "앵무조개의 방", category: "동물과 자연", set: "sea", level: "hard", draw(page) {
    const random = createRandom(11);
    page.tint(["navy", "waterDeep"]);
    page.shape(rect(0, 0, W, H), 1);
    // 껍데기를 비껴 흐르는 물살
    contours((x, y) => { const [u, v] = [x - 575, y - 480]; return v * (1 - 270 ** 2 / Math.max(240 ** 2, u * u + v * v)); }, range(17, (i) => -470 + i * 66), { step: 12 }).flat().forEach(({ points }) => line(page, points, 3.6));
    coral(page, random, 850, 330, UP - 0.1, 92, 18, "coral");
    coral(page, random, 60, 430, UP + 0.1, 100, 18, "coral");
    starfish(page, 118, 124, 158, 0.3);
    nautilus(page, 505, 420, 600, TAU * 0.42);
    coral(page, random, 440, 1240, UP - 0.05, 98, 18, "coral");
    urchin(page, 440, 1130, 92, 0.2);
    scallop(page, 176, 1130, 236, UP + 0.14);
    ammonite(page, 706, 1040, 214, 0.35);
  } },
  { title: "노을 연못의 잠자리", set: "sunset", level: "hard", draw(page) {
    const noise = createNoise(createRandom(5));
    const dusk = ["plum", "mauve", "rose", "coral", "peach"];
    page.tint((x, y) => dusk[Math.min(4, Math.max(0, Math.round((y - 10) / 145)))]);
    page.shape(rect(0, 0, W, H), 1);
    contours((x, y) => y + 64 * noise(x / 330, y / 150) + 20 * noise(x / 120 + 5, y / 60), range(11, (i) => 80 + i * 80), { step: 12 }).flat().forEach(({ points }) => { if (points.length > 14) line(page, points, 3.8); });
    solid(page, "yellow", circle(300, 700, 232), { width: 5, weight: 0 });
    solid(page, "sun", circle(300, 700, 186), { width: 4, weight: 0 });
    page.tint("plum");
    [[[-19, 905], [80, 868], [200, 880], [330, 846], [470, 876], [640, 850], [780, 872], [912, 840]], [[-19, 940], [150, 908], [330, 918], [520, 900], [700, 916], [912, 890]]].forEach((ridge) => body(page, [...curve(ridge), [912, 1000], [-19, 1000]], { width: 4.4, weight: 0 }));
    // 물
    panel(page, ["waterDeep", "teal"], [[-19, 948], [912, 948], [912, 1216], [-19, 1216]], () => range(6, (i) => line(page, range(60, (_, t) => [t * W, 982 + i * (32 + i * 3) + 7 * Math.sin(t * 13 + i * 2.1) + 4 * Math.sin(t * 29 + i)]), 3.6)), { width: 5, weight: 0 });
    lilyPad(page, 300, 1016, 92, 0.4);
    lilyPad(page, 560, 1000, 74, 2.4);
    lilyPad(page, 330, 1152, 150, -0.5);
    lilyPad(page, 566, 1136, 140, 2.7);
    waterLily(page, 446, 1140, 150);
    [[[60, 1230], [70, 900], [40, 620], [-30, 420]], [[150, 1230], [140, 940], [170, 700], [250, 520]], [[20, 1230], [30, 1080], [110, 960], [240, 930], [330, 990]], [[800, 1230], [790, 960], [764, 840], [720, 740]], [[860, 1230], [850, 960], [872, 800], [910, 690]], [[700, 1230], [710, 1010], [690, 860], [640, 740]]].forEach((v) => blade(page, v, 36));
    cattail(page, 110, 1230, 560, 62, -20);
    cattail(page, 760, 1230, 700, 58, 20);
    cattail(page, 850, 1230, 560, 64, 10);
    dragonfly(page, 540, 420, 2.13, 1.12);
  } },
  { title: "벌새와 시계꽃", category: "꽃과 식물", set: "tropic", level: "normal", draw(page) {
    sheet(page, "cream");
    // 옅고 넓은 잎이 뒤를 채운다.
    [[[322, -110], [330, 420], 230, 0.04], [[-70, 620], [216, -60], 270, -0.06], [[980, 480], [470, 60], 330, 0.1], [[-90, 960], [330, 690], 250, 0.1], [[960, 980], [480, 690], 300, -0.1], [[-60, 1290], [262, 990], 270, -0.1]]
      .forEach(([a, b, w, bend], i) => broadLeaf(page, a, b, w, bend, pickFrom(["mint", "foam", "sage"], i)));
    page.tint("leaf");
    const climb = [[400, 1250], [440, 1160], [530, 1090], [640, 976], [800, 860], [850, 700], [850, 560], [872, 380], [826, 210], [800, 90], [850, -20]];
    page.tube(toPath(curve(climb, false, 10), false), 11, 4.4);
    curl(page, [452, 1146], 2.9, 50, 1);
    spreadWing(page, [[430, 640], [486, 540], [530, 440], [560, 350]], [[566, 690], [660, 600], [722, 460], [742, 300], [722, 160], [676, 34]], 8, ["waterDeep", "teal", "leaf", "pine"], 0.04);
    passionflower(page, 796, 556, 180, 0.3, 0.86);
    hummingbird(page);
    spreadWing(page, [[352, 668], [300, 548], [264, 440], [236, 350]], [[262, 846], [150, 780], [58, 650], [18, 480], [22, 270], [78, 26]], 11, ["waterDeep", "teal", "leaf", "pine"], -0.04);
    lobedLeaf(page, 838, 726, 0.8, 160);
    lobedLeaf(page, 800, 1090, 0.75, 180);
    lobedLeaf(page, 462, 1140, 0.95, 130);
    lobedLeaf(page, 842, 270, 2.5, 128);
    passionflower(page, 640, 976, 186, 0);
  } },
  { title: "깃털 도감", set: "autumn", level: "normal", draw(page) {
    const heart = [448, 1290];
    range(28, (i) => { page.tint(pickFrom(["cream", "peach"], i)); page.shape(poly([heart, polar(...heart, 1500, Math.PI * (1 + (i - 0.5) / 27)), polar(...heart, 1500, Math.PI * (1 + (i + 0.5) / 27))]), 3.6); });
    const paint = (tint, points, width = 3.6) => { fill(page, tint, points, width); };
    const bars = (at, list, tint, wave = 0) => list.forEach(([a, b]) => paint(tint, at.band(a, b).map(([x, y], i) => [x, y + wave * Math.sin(i * 0.9)])));
    // 홍학과 청둥오리
    plume(page, [[430, 1210], [320, 1080], [170, 1010], [-10, 1030]], { wide: [74, 74], fluff: 0.05, tints: "coral", mark: (at) => at.barbs(0.9, 0.4, 50) });
    plume(page, [[466, 1210], [576, 1080], [726, 1010], [906, 1030]], { wide: [70, 70], tints: "tan", mark: (at) => { bars(at, [[0.34, 0.41], [0.72, 0.79]], "cream"); bars(at, [[0.41, 0.72]], "teal"); } });
    // 뿔닭과 딱따구리
    plume(page, [[430, 1210], [350, 980], [220, 810], [26, 730]], { wide: [86, 86], notches: [[0.62, 1]], tints: "navy", mark: (at) => range(6, (i) => [-0.72, -0.3, 0.3, 0.72].forEach((v, k) => paint("cream", circle(...at(0.22 + i * 0.118 + (k % 3 ? 0.05 : 0), v), 12.4)))) });
    plume(page, [[466, 1210], [546, 980], [676, 810], [870, 730]], { wide: [84, 84], notches: [[0.7, -1]], tints: "cocoa", rib: "sun", mark: (at) => range(6, (i) => [1, -1].forEach((v) => { const s = 0.24 + i * 0.11; paint("sun", curve([at(s, v * 1.2), at(s, v * 0.5), at(s + 0.035, v * 0.36), at(s + 0.066, v * 0.5), at(s + 0.066, v * 1.2)])); })) });
    // 금강앵무와 어치
    plume(page, [[436, 1210], [380, 880], [250, 600], [28, 420]], { wide: [92, 70], notches: [[0.5, 1], [0.8, -1]], tints: "red", mark: (at) => { bars(at, [[0.46, 1.1]], "sun"); bars(at, [[0.6, 1.1]], "teal"); bars(at, [[0.78, 1.1]], "blue"); } });
    plume(page, [[460, 1210], [516, 880], [646, 600], [868, 420]], { wide: [88, 78], notches: [[0.6, 1]], tints: "tan", mark: (at) => { paint("foam", at.band(0, 1.1, -1.2, 0)); range(9, (i) => paint("blue", at.band(0.19 + i * 0.086, 0.232 + i * 0.086, -1.2, 0))); } });
    // 올빼미와 꿩
    plume(page, [[442, 1210], [410, 800], [310, 410], [84, 110]], { wide: [98, 98], fluff: 0.01, notches: [[0.44, -1], [0.71, 1]], tints: "cream", mark: (at) => bars(at, range(7, (i) => [0.2 + i * 0.112, 0.256 + i * 0.112]), "brick", 2.4) });
    plume(page, [[454, 1210], [486, 800], [586, 410], [812, 110]], { wide: [84, 84], lag: 0.12, tail: 0.24, notches: [[0.56, -1]], tints: "tan", mark: (at) => { range(8, (i) => paint("cocoa", at.band(0.12 + i * 0.105, 0.156 + i * 0.105))); } });
    peacock(page, [[448, 1210], [440, 900], [454, 600], [448, 244]], 1.12);
    // 밑동을 덮는 솜깃
    [[2.72, 200], [0.42, 200], [2.3, 230], [0.84, 230], [1.57, 196]].forEach(([a, l], i) => plume(page, [[448, 1236], polar(448, 1236, l * 0.55, -a - 0.12 * Math.sign(1.57 - a)), polar(448, 1236, l, -a)], { wide: [52, 52], from: 0.04, fluff: 0.03, tail: 0.4, lag: 0.16, tints: pickFrom(["coral", "blush"], i >> 1) }));
  } }
];
