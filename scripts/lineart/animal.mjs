import { W, H, createRandom, ellipse, facing, flower, leaf, poly, polar, rect, ring, scatter, smooth, trace } from "./kit.mjs";

const TAU = Math.PI * 2;
const UP = -Math.PI / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };

function eye(page, x, y, r) {
  page.tint("paper");
  page.shape(ellipse(x, y, r), 6);
  page.shape(ellipse(x, y, r * 0.42), r * 0.5);
}

function scales(page, x0, y0, x1, y1, r) {
  for (let row = 0; y0 + row * r < y1 + r; row++) for (let i = 0; x0 + i * r * 2 < x1 + r * 2; i++) page.shape(ellipse(x0 + i * r * 2 + (row % 2 ? r : 0), y0 + row * r, r, r * 1.15), 6);
}
// 아래에서 위로 겹치는 깃털
function feathers(page, x0, x1, top, bottom, r) {
  for (let y = bottom, row = 0; y > top - r; y -= r * 1.1, row++) for (let x = x0 - r; x < x1 + r * 2; x += r * 2) {
    const cx = x + (row % 2 ? r : 0);
    page.shape(`M${cx - r} ${y - r * 1.2}H${cx + r}V${y - r * 0.2}A${r} ${r} 0 0 1 ${cx - r} ${y - r * 0.2}Z`, 6);
  }
}

function fish(page, x, y, s, turn, kind, [body, fin, face]) {
  page.tint(fin);
  const m = facing(x, y, turn, s);
  page.inside(trace(m, [["M", -120, 0], ["C", -170, -30, -200, -90, -236, -96], ["C", -214, -40, -214, 40, -236, 96], ["C", -200, 90, -170, 30, -120, 0], ["Z"]]), () => [-0.7, -0.25, 0.25, 0.7].forEach((k) => page.line(poly([m(-110, 0), m(-250, k * 100)], false), 5)));
  page.shape(trace(m, [["M", -60, -74], ["C", -30, -150, 50, -150, 80, -76], ["Z"]]));
  page.shape(trace(m, [["M", -40, 74], ["C", -40, 120, 10, 140, 34, 78], ["Z"]]));
  page.tint(body);
  page.inside(trace(m, [["M", 160, 0], ["C", 120, -80, 40, -104, -20, -88], ["C", -80, -74, -110, -40, -134, 0], ["C", -110, 40, -80, 74, -20, 88], ["C", 40, 104, 120, 80, 160, 0], ["Z"]]), () => {
    if (kind === 0) for (let u = -5; u < 4; u++) for (let v = -4; v < 5; v++) page.shape(ellipse(...m(40 - (u + 5) * 0 + u * 30 - 4, v * 34 + (u % 2 ? 17 : 0)), 19 * s, 19 * s), 5);
    if (kind === 1) [-96, -58, -20, 18, 56].forEach((u) => page.line(trace(m, [["M", u, -110], ["Q", u + 30, 0, u, 110]]), 6));
    if (kind === 2) [-54, -18, 18, 54].forEach((v) => page.line(trace(m, [["M", -140, v * 0.6], ["Q", 0, v * 1.5, 90, v * 0.9]]), 6));
    page.tint(face);
    page.shape(trace(m, [["M", 70, -120], ["Q", 40, 0, 70, 120], ["L", 180, 120], ["L", 180, -120], ["Z"]]), 6);
  });
  eye(page, ...m(104, -20), 17 * s);
  page.tint(fin);
  page.shape(trace(m, [["M", 34, 6], ["C", 10, -26, -34, -16, -44, 14], ["C", -30, 44, 14, 40, 34, 6], ["Z"]]), 6);
}

const FISH = [
  [["orange", "dusk"], "red", "yellow"], [["yellow", "blue"], "sun", "yellow"], [["pink", "rose"], "plum", "blush"],
  [["coral", "peach"], "sun", "orange"], [["paper", "plum"], "lilac", "lilac"], [["sun", "yellow"], "orange", "coral"], [["red", "paper"], "coral", "orange"]
];

export const animals = [
  { title: "숲속 부엉이", set: "autumn", level: "hard", draw(page) {
    sheet(page, ["cream", "peach"]);
    [[120, 120, 0.7], [776, 120, Math.PI - 0.7], [90, 420, 0.3], [806, 420, Math.PI - 0.3], [120, 700, -0.2], [776, 700, Math.PI + 0.2]].forEach(([x, y, a], i) => [-0.7, 0, 0.7].forEach((t) => leaf(page, x - Math.cos(a) * 110, y - Math.sin(a) * 110, a + t, 190, 46, { veins: 2, width: 6, tint: [["leaf", "leafDark"], ["orange", "dusk"]][(i + (i >> 1)) % 2] })));
    page.tint(["wood", "bark"]); page.inside(poly([[380, 900], [516, 900], [500, 1130], [448, 1170], [396, 1130]]), () => { [414, 448, 482].forEach((x) => page.line(`M${x} 880V1180`, 6)); });
    page.tint(["tan", "sand", "wood"]); page.inside("M448 210C560 210 660 270 676 420C694 600 660 880 448 990C236 880 202 600 220 420C236 270 336 210 448 210Z", () => {
      feathers(page, 200, 700, 500, 1000, 40);
      page.tint("wood"); page.shape("M448 160C620 160 720 300 700 480C640 560 520 560 448 500C376 560 256 560 196 480C176 300 276 160 448 160Z", 7);
    });
    [-1, 1].forEach((side) => {
      const wing = `M${448 + side * 222} 470C${448 + side * 300} 620 ${448 + side * 270} 830 ${448 + side * 120} 930C${448 + side * 150} 800 ${448 + side * 130} 620 ${448 + side * 222} 470Z`;
      page.tint(["bark", "cocoa"]); page.inside(wing, () => { for (let i = 0; i < 6; i++) page.shape(ellipse(448 + side * (228 - i * 14), 560 + i * 78, 84, 64), 6); page.shape(ellipse(448 + side * 224, 500, 96, 72), 6); });
      page.tint("bark"); page.shape(`M${448 + side * 96} 236C${448 + side * 150} 190 ${448 + side * 206} 150 ${448 + side * 236} 128C${448 + side * 244} 210 ${448 + side * 236} 280 ${448 + side * 214} 326Z`);
      const c = [448 + side * 112, 386];
      page.tint("cream"); ring(page, ...c, { kind: "round", n: 14, r0: 66, r1: 118, width: 6 });
      page.tint("orange"); page.shape(ellipse(...c, 78));
      page.tint("yellow"); page.shape(ellipse(...c, 52), 6);
      page.shape(ellipse(...c, 18), 22);
    });
    page.tint("sun"); page.shape("M448 420C478 440 474 480 448 520C422 480 418 440 448 420Z");
    page.tint("coral"); page.shape("M448 214C480 250 480 290 448 330C416 290 416 250 448 214Z", 6);
    page.tint("cocoa"); page.tube("M-20 1010C200 980 300 1010 448 1000C620 990 740 1030 920 990", 62, 7);
    page.line("M40 1000C120 992 180 994 230 1002M620 1002C700 1000 760 1010 840 1006", 5);
    page.tint("sun");
    [-1, 1].forEach((side) => [-1, 0, 1].forEach((k) => page.shape(rect(448 + side * 86 + k * 32 - 15, 944, 30, 72, 14), 6)));
  } },
  { title: "나비의 날개", set: "sunset", level: "normal", draw(page) {
    sheet(page, ["foam", "cream"]);
    [[60, 60], [836, 60], [60, 1140], [836, 1140]].forEach(([x, y]) => flower(page, x, y, 132, { petals: 10, layers: 2, heart: 0.26, seeds: true, tints: ["coral", "peach", "sun"] }));
    [[448, 70, 60], [448, 1130, 60]].forEach(([x, y, r]) => flower(page, x, y, r, { petals: 6, layers: 1, heart: 0.34, tints: ["lilac", "lilac", "yellow"] }));
    [-1, 1].forEach((s) => {
      const p = (u, v) => [448 + s * u, v];
      const T = (list) => trace(p, list);
      const lower = T([["M", 16, 640], ["C", 120, 640, 330, 680, 330, 830], ["C", 330, 960, 220, 1030, 150, 980], ["C", 90, 930, 30, 800, 16, 700], ["Z"]]);
      page.tint(["orange", "coral"]); page.inside(lower, () => {
        [[330, 700], [360, 830], [300, 960], [210, 1040], [110, 1020]].forEach(([u, v]) => page.line(poly([p(16, 660), p(u, v)], false), 6));
        page.tint(["yellow", "sun"]); page.shape(T([["M", 16, 660], ["C", 100, 670, 220, 720, 226, 820], ["C", 220, 900, 160, 920, 120, 890], ["C", 70, 840, 30, 760, 16, 700], ["Z"]]), 6);
        page.tint("cream"); [[318, 750], [330, 850], [290, 950], [200, 1000]].forEach(([u, v]) => page.shape(ellipse(...p(u - 34, v), 28), 6));
        page.tint("plum"); page.shape(ellipse(...p(142, 800), 46), 6); page.tint("cream"); page.shape(ellipse(...p(142, 800), 22), 5);
      });
      const upper = T([["M", 16, 620], ["C", 40, 440, 200, 220, 380, 220], ["C", 440, 230, 420, 380, 396, 480], ["C", 370, 590, 250, 660, 16, 640], ["Z"]]);
      page.tint(["blue", "purple"]); page.inside(upper, () => {
        [[240, 200], [330, 190], [440, 260], [440, 380], [430, 500], [360, 600]].forEach(([u, v]) => page.line(poly([p(16, 630), p(u, v)], false), 6));
        page.tint(["skyDeep", "lilac"]); page.shape(T([["M", 16, 620], ["C", 50, 480, 160, 330, 290, 330], ["C", 340, 350, 330, 430, 310, 490], ["C", 280, 570, 180, 640, 16, 634], ["Z"]]), 6);
        page.tint("yellow"); [[300, 262], [372, 282], [390, 370], [374, 460], [330, 550]].forEach(([u, v]) => page.shape(ellipse(...p(u, v), 27), 6));
        page.tint("coral"); page.shape(trace((u, v) => p(u, v), [["M", 60, 590], ["C", 90, 500, 170, 400, 250, 390], ["C", 280, 420, 250, 520, 60, 590], ["Z"]]), 6);
        page.tint("cream"); page.shape(ellipse(...p(196, 462), 34), 6);
      });
      page.line(T([["M", 8, 520], ["C", 30, 420, 60, 330, 120, 290]]), 8);
      page.tint("cocoa"); page.shape(ellipse(...p(128, 282), 16), 6);
    });
    page.tint(["cocoa", "wood"]); page.inside("M448 500C486 500 488 560 480 620C492 760 474 900 448 960C422 900 404 760 416 620C408 560 410 500 448 500Z", () => [600, 650, 700, 750, 800, 850].forEach((y) => page.line(`M390 ${y}Q448 ${y + 20} 506 ${y}`, 6)));
  } },
  { title: "느긋한 거북이", set: "forest", level: "normal", draw(page) {
    sheet(page, ["water", "skyDeep", "sky"]);
    for (let i = 0; i < 14; i++) page.line(smooth(Array.from({ length: 10 }, (_, k) => [-40 + k * 110, 50 + i * 90 + Math.sin(k * 1.2 + i * 1.7) * 18]), false), 5);
    const flipper = (a, len, half, x, y) => {
      const m = facing(x, y, a);
      page.tint(["leafLight", "sage"]); page.inside(trace(m, [["M", 0, -half * 0.7], ["C", len * 0.4, -half * 1.4, len, -half, len, half * 0.2], ["C", len * 0.8, half * 1.1, len * 0.3, half * 1.2, 0, half * 0.7], ["Z"]]), () => { for (let u = 0; u < 7; u++) for (let v = -3; v < 4; v++) page.shape(ellipse(...m(u * 44 + (v % 2 ? 22 : 0), v * 36), 24), 5); });
    };
    flipper(-2.62, 270, 76, 270, 430); flipper(-0.52, 270, 76, 626, 430);
    flipper(2.3, 200, 60, 300, 860); flipper(0.84, 200, 60, 596, 860);
    page.tint("sage"); page.shape("M418 960C420 1010 436 1040 448 1066C460 1040 476 1010 478 960Z");
    page.tint(["sage", "leafLight"]); page.inside("M448 90C520 90 548 150 544 220C540 290 510 330 448 330C386 330 356 290 352 220C348 150 376 90 448 90Z", () => {
      page.tint("leaf"); page.shape(poly([[448, 130], [484, 170], [470, 224], [426, 224], [412, 170]]), 6);
      [[448, 130, 448, 60], [484, 170, 570, 140], [470, 224, 540, 290], [426, 224, 356, 290], [412, 170, 326, 140]].forEach(([a, b, c, d]) => page.line(`M${a} ${b}L${c} ${d}`, 6));
    });
    eye(page, 366, 200, 15); eye(page, 530, 200, 15);
    const shell = "M448 280C640 280 748 440 740 640C730 850 600 980 448 980C296 980 166 850 156 640C148 440 256 280 448 280Z";
    page.tint(["leafDark", "leaf"]); page.inside(shell, () => {
      for (let i = 0; i < 26; i++) page.line(poly([[448, 630], polar(448, 630, 520, i * TAU / 26)], false), 6);
      page.tint("wood"); page.shape("M448 330C606 330 692 470 686 640C678 810 574 930 448 930C322 930 218 810 210 640C204 470 290 330 448 330Z", 6);
      const r = 104;
      const hex = (x, y) => {
        [1, 0.62, 0.28].forEach((k, i) => { page.tint(["wood", "tan", "yellow"][i]); page.shape(poly(Array.from({ length: 6 }, (_, j) => polar(x, y, r * k, UP + j * TAU / 6))), i ? 5 : 7); });
      };
      page.inside("M448 330C606 330 692 470 686 640C678 810 574 930 448 930C322 930 218 810 210 640C204 470 290 330 448 330Z", () => {
        for (let row = -2; row <= 2; row++) for (let c = -2; c <= 2; c++) hex(448 + c * r * 1.732 + (row % 2 ? r * 0.866 : 0), 630 + row * r * 1.5);
      }, 6);
    }, 8);
  } },
  { title: "고래의 꿈", set: "sea", level: "normal", redrawn: true, draw(page) {
    sheet(page, "dawn");
    page.tint("yellow"); [[120, 110, 34], [330, 200, 24], [790, 90, 38], [640, 210, 22], [90, 330, 22]].forEach(([x, y, r]) => page.shape(poly(Array.from({ length: 10 }, (_, i) => polar(x, y, i % 2 ? r * 0.45 : r, UP + i * TAU / 10))), 6));
    page.group("translate(8 104) scale(.9)", () => {
    page.tint("foam"); [-1.0, -0.5, 0, 0.5, 1.0].forEach((a) => { const m = facing(350, 440, UP + a * 0.9); page.shape(trace(m, [["M", 0, -8], ["C", 90, -26, 150, -30, 178, a * 40], ["C", 190, a * 60 + 20, 160, a * 60 + 40, 150, a * 30 + 20], ["C", 130, 6, 70, 8, 0, 8], ["Z"]]), 6); });
    page.tint("blue"); page.shape("M780 560C740 470 640 440 590 470C620 540 700 590 770 610Z");
    page.shape("M780 560C800 460 870 420 930 420C930 500 880 580 800 616Z");
    const body = "M60 700C60 520 200 440 360 440C560 440 620 600 780 556L812 612C800 800 640 930 420 930C200 930 60 860 60 700Z";
    page.tint(["blue", "water", "skyDeep"]); page.inside(body, () => {
      page.line("M40 560C200 640 360 560 480 640C600 700 720 640 830 600", 6);
      page.line("M40 640C200 720 360 640 480 710C600 770 720 720 830 660", 6);
      page.tint("yellow");
      for (let i = 0; i < 9; i++) page.shape(ellipse(176 + i * 74, 560 + (i > 1 ? 22 : 0) + (i > 3 ? 40 : 0) + (i > 5 ? 26 : 0) - (i > 7 ? 30 : 0), 21), 5);
      page.tint(["foam", "paper"]); page.shape("M40 770C220 800 420 790 640 740C600 900 460 960 300 960L40 960Z", 6);
      [806, 842, 878, 914].forEach((y) => page.line(`M40 ${y}C240 ${y + 30} 440 ${y + 10} 660 ${y - 60}`, 5));
    }, 8);
    page.tint(["waterDeep", "blue"]); page.inside("M330 780C300 900 330 1000 400 1030C450 960 460 860 440 770Z", () => [820, 870, 920, 970].forEach((y) => page.line(`M290 ${y}Q390 ${y + 30} 480 ${y - 10}`, 5)));
    eye(page, 150, 716, 22);
    });
    const r = 112;
    for (let row = 0; row < 6; row++) for (let c = -1; c < 6; c++) [1, 0.7, 0.4].forEach((k, i) => { page.tint(["waterDeep", "teal", "foam"][i]); page.shape(ellipse(c * r * 2 + (row % 2 ? r : 0), 1080 + row * 56, r * k), i ? 5 : 7); });
  } },
  { title: "물고기 떼", set: "tropic", level: "normal", draw(page) {
    sheet(page, "skyDeep");
    const weed = (x, h, way) => page.shape(smooth([[x - 22, 1230], [x - 22 + way * 26, 1230 - h * 0.35], [x - 18 - way * 20, 1230 - h * 0.7], [x + way * 16, 1230 - h], [x + 18 - way * 10, 1230 - h * 0.7], [x + 22 + way * 30, 1230 - h * 0.35], [x + 26, 1230]]), 6);
    [[60, 420, 1], [130, 300, -1], [210, 380, 1], [700, 330, -1], [780, 460, 1], [850, 300, -1]].forEach(([x, h, w], i) => { page.tint(["leaf", "teal", "leafDark"][i % 3]); weed(x, h, w); });
    [[300, 190, 1.18, 0.08, 0], [690, 330, 0.9, -0.1, 1], [220, 460, 0.86, 0.12, 2], [600, 590, 1.24, -0.06, 0], [230, 740, 0.92, 0, 1], [670, 850, 0.86, 0.14, 2], [370, 980, 1.02, -0.08, 1]].forEach((a, i) => fish(page, ...a, FISH[i]));
    page.tint("foam"); [[790, 90, 34], [740, 160, 20], [560, 90, 22], [80, 320, 28], [120, 380, 16], [420, 340, 24], [840, 480, 26], [420, 680, 22], [60, 620, 24], [840, 720, 30]].forEach(([x, y, r]) => { page.shape(ellipse(x, y, r), 6); });
    page.tint("sand"); page.shape("M-20 1130C200 1080 420 1160 620 1110C760 1080 840 1110 920 1096V1230H-20Z", 7);
    [[120, 1160, 24], [300, 1150, 30], [520, 1165, 22], [740, 1150, 28]].forEach(([x, y, r], i) => { page.tint(i % 2 ? "stone" : "tan"); page.shape(ellipse(x, y, r * 1.3, r), 6); });
  } },
  { title: "공작 깃털", set: "tropic", level: "hard", draw(page) {
    sheet(page, "cream");
    const feather = (x, y, s) => {
      const eyeY = y - 30 * s;
      page.tint(["teal", "leaf", "mint"]); page.inside(`M${x} ${y - 150 * s}C${x + 96 * s} ${y - 140 * s} ${x + 112 * s} ${y - 10 * s} ${x + 72 * s} ${y + 70 * s}C${x + 50 * s} ${y + 130 * s} ${x + 14 * s} ${y + 190 * s} ${x} ${y + 330 * s}C${x - 14 * s} ${y + 190 * s} ${x - 50 * s} ${y + 130 * s} ${x - 72 * s} ${y + 70 * s}C${x - 112 * s} ${y - 10 * s} ${x - 96 * s} ${y - 140 * s} ${x} ${y - 150 * s}Z`, () => {
        page.line(`M${x} ${y}V${y + 340 * s}`, 6);
        for (let i = 0; i < 14; i++) page.line(poly([[x, eyeY + 20 * s], polar(x, eyeY + 20 * s, 240 * s, i * TAU / 14 + 0.22)], false), 5);
        page.tint("sun"); page.shape(ellipse(x, eyeY, 66 * s, 78 * s), 6);
        page.tint("skyDeep"); page.shape(ellipse(x, eyeY + 6 * s, 46 * s, 54 * s), 6);
        page.tint("navy"); page.shape(`M${x} ${eyeY + 46 * s}C${x - 46 * s} ${eyeY + 20 * s} ${x - 34 * s} ${eyeY - 34 * s} ${x} ${eyeY - 12 * s}C${x + 34 * s} ${eyeY - 34 * s} ${x + 46 * s} ${eyeY + 20 * s} ${x} ${eyeY + 46 * s}Z`, 6);
      });
    };
    for (let row = 0; row < 5; row++) for (let c = 0; c < 5; c++) feather(c * 298.7 + (row % 2 ? 0 : 149.3), 130 + row * 268, 1.5);
  } },
  { title: "달팽이의 산책", set: "rain", level: "normal", draw(page) {
    sheet(page, "foam");
    [[90, 130, 0.9], [420, 60, 1.5], [800, 150, 2.2]].forEach(([x, y, a]) => leaf(page, x, y - 90, a, 260, 72, { veins: 3, tint: ["leaf", "leafLight"] }));
    for (let i = 0; i < 9; i++) { const x = 70 + (i * 197) % 830; const y = 330 + (i * 131) % 330; if (x > 190 && y > 380) continue; page.tint("skyDeep"); page.shape(`M${x} ${y - 34}C${x + 34} ${y + 6} ${x + 22} ${y + 34} ${x} ${y + 34}C${x - 22} ${y + 34} ${x - 34} ${y + 6} ${x} ${y - 34}Z`, 6); }
    page.tint("tan"); page.shape("M120 960C240 940 330 920 520 930C660 936 700 900 716 800C720 740 740 700 790 700C850 704 860 770 846 840C826 960 740 1010 600 1010H170C130 1010 100 980 120 960Z");
    page.line("M760 710C740 650 730 620 716 590M812 704C820 650 834 620 850 594", 9);
    page.tint("wood"); page.shape(ellipse(712, 578, 22), 7); page.shape(ellipse(856, 582, 22), 7);
    page.line("M800 800Q822 806 834 790", 6);
    const c = [420, 690];
    page.tint(["coral", "peach", "sun", "rose"]); page.shape(ellipse(...c, 268), 8);
    // 바깥 테에서 안으로 감기는 줄과, 한 바퀴 안쪽까지 이어지는 마디
    const spiral = (a) => polar(...c, Math.max(0, 268 - a * 15.2), 0.6 - a);
    page.line(smooth(Array.from({ length: 66 }, (_, i) => spiral(i * 0.25)), false), 7);
    for (let a = 0.42; 268 - (a + TAU) * 15.2 > 34; a += 0.42 + a * 0.024) page.line(poly([spiral(a), spiral(a + TAU)], false), 5);
    page.tint("leafLight"); page.shape("M-20 1010C200 990 420 1030 620 1004C760 990 840 1010 920 1000V1230H-20Z", 7);
    for (let i = 0; i < 9; i++) flower(page, 60 + i * 100, 1100 + (i % 2) * 40, 48, { petals: 5 + i % 3, layers: 1, heart: 0.34, width: 6, tints: [["pink", "pink", "sun"], ["paper", "paper", "sun"], ["purple", "purple", "yellow"]][i % 3] });
  } },
  { title: "창가의 고양이", set: "sunset", level: "easy", draw(page) {
    sheet(page, "cream");
    page.tint("wood"); page.shape(rect(50, 40, 796, 860), 8);
    page.tint((x, y) => y > 690 ? "leaf" : y > 552 ? "sage" : "dusk"); page.shape(rect(84, 74, 728, 792), 6);
    page.tint("yellow"); page.shape(ellipse(640, 240, 104), 6);
    page.line("M84 560C200 500 300 560 420 540C560 520 640 580 812 530", 6);
    page.line("M84 680C240 640 380 700 520 660C640 630 740 690 812 660", 6);
    page.tint("wood"); page.shape(rect(430, 74, 36, 792), 6);
    page.tint(["blush", "pink"]);
    [[50, -1], [846, 1]].forEach(([x, s]) => page.inside(`M${x + s * 60} 0H${x - s * 130}C${x - s * 130} 300 ${x - s * 90} 480 ${x + s * 20} 560C${x - s * 10} 700 ${x + s * 0} 800 ${x + s * 20} 960H${x + s * 60}Z`, () => [-94, -58, -22].forEach((k) => page.line(`M${x + s * k * 1} 0C${x + s * (k + 6)} 300 ${x + s * (k + 40)} 460 ${x + s * 20} 560`, 5))));
    page.tint("wood"); page.shape(rect(-10, 900, 916, 60), 8);
    page.tint(["mint", "foam"]); page.inside(rect(-10, 960, 916, 260), () => { for (let i = 0; i < 9; i++) page.line(`M${i * 112} 960V1220`, 6); });
    page.tint("orange"); page.tube("M560 880C700 900 720 1000 660 1060C620 1096 580 1070 596 1040", 40, 7);
    const cat = "M300 910C260 760 300 620 360 560C330 500 330 420 350 330L420 390C440 384 480 384 500 390L570 330C590 420 590 500 560 560C620 620 660 760 620 910Z";
    page.tint("orange"); page.inside(cat, () => {
      page.line("M330 580C400 624 520 624 590 580", 7);
      [660, 720, 780].forEach((y, i) => { page.line(`M250 ${y}C300 ${y + 6} 330 ${y + 20} 350 ${y + 50}`, 6); page.line(`M670 ${y}C620 ${y + 6} 590 ${y + 20} 570 ${y + 50}`, 6); });
      page.line("M410 370L424 440M460 370V450M510 370L496 440", 6);
      page.tint("cream"); page.shape("M460 640C520 640 550 740 540 920H380C370 740 400 640 460 640Z", 6);
    }, 8);
    page.tint("blush"); page.shape("M364 356L366 420L406 394Z", 5); page.shape("M556 356L554 420L514 394Z", 5);
    [[410, 482], [510, 482]].forEach(([x, y]) => { page.tint("leafLight"); page.shape(ellipse(x, y, 25, 27), 6); page.shape(ellipse(x, y, 5, 13), 9); });
    page.tint("rose"); page.shape("M446 518H474L460 536Z", 6);
    page.line("M460 536V548M460 548Q440 566 426 550M460 548Q480 566 494 550", 5);
    page.line("M380 530L300 516M380 544L304 556M540 530L620 516M540 544L616 556", 5);
    page.tint("cream"); [[408, 906], [512, 906]].forEach(([x, y]) => page.shape(rect(x - 44, y - 34, 88, 46, 22), 7));
    flower(page, 160, 780, 52, { petals: 6, layers: 1, heart: 0.34, tints: ["purple", "purple", "sun"] });
    page.tint("leafDark"); page.tube("M160 836V850", 8, 6);
    page.tint("blue"); page.shape(poly([[104, 830], [216, 830], [200, 904], [120, 904]]), 7);
  } }
];
