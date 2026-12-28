import { W, H, createRandom, ellipse, facing, flower, leaf, poly, polar, rect, ring, scatter, smooth, tinted, trace } from "./kit.mjs";

const TAU = Math.PI * 2;
const UP = -Math.PI / 2;

function tulip(page, x, y, s, turn = 0, tints = ["rose", "pink"]) {
  page.tint(tints[0]);
  const map = facing(x, y, UP + turn, s);
  page.shape(trace(map, [["M", 0, -20], ["C", 6, -78, 70, -74, 128, -62], ["C", 104, -30, 104, -10, 120, 0], ["C", 104, 10, 104, 30, 128, 62], ["C", 70, 74, 6, 78, 0, 20], ["Z"]]));
  page.tint(tints[1]);
  page.shape(trace(map, [["M", -4, 0], ["C", 18, -52, 88, -42, 126, 0], ["C", 88, 42, 18, 52, -4, 0], ["Z"]]));
}

function stem(page, points, inner = 9) { tinted(page, "leafDark", () => page.tube(smooth(points, false), inner, 6)); }

function monstera(page, x, y, angle, s, tint, hole) {
  page.tint([tint, "leaf"]);
  const map = facing(x, y, angle, s);
  const edge = (side) => [["C", -46, side * 60, 0, side * 178, 96, side * 172], ["L", 78, side * 84], ["L", 128, side * 172], ["C", 168, side * 166, 200, side * 150, 218, side * 134], ["L", 150, side * 62], ["L", 240, side * 118], ["C", 274, side * 88, 290, side * 60, 298, side * 40], ["L", 214, side * 34], ["L", 304, side * 22]];
  const right = edge(1);
  const pts = [["M", 0, 0], ...right, ["L", 318, 0]];
  const flat = [[0, 0]];
  right.forEach(([, ...v]) => { for (let i = 0; i < v.length; i += 2) flat.push([v[i], v[i + 1]]); });
  // 왼쪽 절반은 오른쪽 길을 거꾸로 되짚는다.
  const back = [];
  let end = right.length;
  const starts = [[0, 0]];
  right.forEach(([, ...v]) => starts.push(v.slice(-2)));
  back.push(["L", 304, -22]);
  while (end-- > 0) {
    const [command, ...v] = right[end];
    const [sx, sy] = starts[end];
    if (command === "L") back.push(["L", sx, -sy]);
    else back.push(["C", v[2], -v[3], v[0], -v[1], sx, -sy]);
  }
  page.shape(trace(map, [...pts, ...back, ["Z"]]));
  page.line(trace(map, [["M", 0, 0], ["L", 316, 0]]), 6);
  page.tint(hole);
  [[104, 30], [172, 22]].forEach(([u, v]) => [-1, 1].forEach((side) => page.shape(ellipse(...map(u - 40, side * (v + 12)), 12 * s, 12 * s), 5)));
}

function banana(page, x, y, angle, length, half, tints) {
  page.tint(tints);
  const map = facing(x, y, angle);
  const d = trace(map, [["M", 0, 0], ["C", length * 0.2, -half * 1.3, length * 0.75, -half * 1.25, length, 0], ["C", length * 0.75, half * 1.25, length * 0.2, half * 1.3, 0, 0], ["Z"]]);
  page.inside(d, () => {
    for (let i = 1; i < 8; i++) [-1, 1].forEach((side) => page.line(trace(map, [["M", length * (i / 8 - 0.05), 0], ["Q", length * (i / 8 + 0.02), side * half * 0.7, length * (i / 8 + 0.12), side * half * 1.4]]), 5));
    page.line(trace(map, [["M", 0, 0], ["L", length, 0]]), 6);
  });
}

function pot(page, x, y, w, h, pattern, tints) {
  page.tint(tints);
  const body = poly([[x - w / 2, y - h], [x + w / 2, y - h], [x + w * 0.38, y], [x - w * 0.38, y]]);
  page.inside(body, () => {
    if (pattern === "zigzag") {
      const steps = 6;
      [0.42, 0.78].forEach((v) => page.line(poly(Array.from({ length: steps * 2 + 1 }, (_, i) => [x - w / 2 + i * w / steps / 2, y - h + h * v + (i % 2 ? -14 : 14)]), false), 6));
    } else if (pattern === "stripe") [-0.24, -0.08, 0.08, 0.24].forEach((v) => page.line(poly([[x + w * v * 1.1, y - h], [x + w * v * 0.86, y]], false), 6));
    else if (pattern === "dots") page.tint(tints[1]), [[-0.24, 0.4], [0, 0.4], [0.24, 0.4], [-0.12, 0.72], [0.12, 0.72]].forEach(([u, v]) => page.shape(ellipse(x + w * u, y - h + h * v, 13), 6));
    else [0.42, 0.7].forEach((v) => page.line(poly([[x - w, y - h + h * v], [x + w, y - h + h * v]], false), 6));
  });
  page.tint(tints[0]);
  page.shape(rect(x - w * 0.56, y - h - 26, w * 1.12, 38, 8));
}

function ovalLeafSprig(page, points, count, length, half, opts = {}) {
  stem(page, points, 7);
  const at = (t) => {
    const k = t * (points.length - 1); const i = Math.min(points.length - 2, Math.floor(k)); const u = k - i;
    return [points[i][0] + (points[i + 1][0] - points[i][0]) * u, points[i][1] + (points[i + 1][1] - points[i][1]) * u, Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0])];
  };
  for (let i = 0; i < count; i++) {
    const t = (i + 0.6) / count; const [x, y, a] = at(t); const k = 1 - t * 0.35;
    [-1, 1].forEach((side) => leaf(page, x, y, a + side * (opts.open || 0.95), length * k, half * k, { width: 6, tint: opts.tint }));
  }
  const [x, y, a] = at(1);
  leaf(page, x, y, a, length * 0.66, half * 0.66, { width: 6, tint: opts.tint });
}

export const plants = [
  { title: "해바라기 가까이", set: "autumn", level: "normal", draw(page) {
    page.tint(["sky", "foam", "skyDeep"]);
    page.shape(rect(0, 0, W, H), 1);
    leaf(page, 470, 900, 0.75, 460, 150, { veins: 4, tint: ["leaf", "leafDark"] });
    leaf(page, 430, 900, Math.PI - 0.75, 460, 150, { veins: 4, tint: ["leaf", "leafDark"] });
    page.tint("leafDark");
    page.tube("M448 760L448 1260", 34, 7);
    page.tint("sun");
    ring(page, 448, 500, { kind: "leaf", n: 18, r0: 170, r1: 436, turn: Math.PI / 18, plump: 1.05 });
    page.tint(["yellow", "sun"]);
    ring(page, 448, 500, { kind: "leaf", n: 18, r0: 170, r1: 400, plump: 1.02, detail: "rib" });
    page.tint("cocoa");
    page.shape(ellipse(448, 500, 208));
    for (let i = 100; i >= 4; i--) {
      const r = 20 * Math.sqrt(i);
      if (r > 186) continue;
      page.tint(r > 130 ? "bark" : r > 70 ? "wood" : "orange");
      page.shape(ellipse(...polar(448, 500, r, i * 2.39996), 13 + r * 0.03), 5);
    }
    page.tint("leafLight");
    page.shape(ellipse(448, 500, 30), 6);
  } },
  { title: "꽃으로 엮은 리스", set: "blossom", level: "hard", redrawn: true, draw(page) {
    page.tint("mint");
    page.shape(rect(30, 30, W - 60, H - 60), 7);
    page.tint("cream");
    page.shape(rect(58, 58, W - 116, H - 116), 5);
    const c = [448, 600];
    page.tint("wood");
    page.shape(ellipse(...c, 318), 7);
    page.tint("foam");
    page.shape(ellipse(...c, 296), 7);
    for (let i = 0; i < 26; i++) {
      const a = i * TAU / 26;
      const out = i % 2;
      leaf(page, ...polar(...c, 306, a), a + (out ? 0.55 : Math.PI - 0.55), out ? 124 : 104, 30, { width: 6, tint: out ? "leafDark" : "leaf" });
    }
    [[0, 92, 8], [1, 62, 6], [2, 80, 10], [3, 60, 6], [4, 92, 8], [5, 62, 6], [6, 80, 10], [7, 60, 6]].forEach(([i, r, n]) => flower(page, ...polar(...c, 306, UP + i * TAU / 8), r, { petals: n, layers: r > 70 ? 2 : 1, heart: r > 70 ? 0.24 : 0.32, seeds: r > 85, tints: [["rose", "pink", "sun"], ["peach", "cream", "coral"], ["lilac", "mauve", "yellow"]][i % 4 === 0 ? 0 : i % 2 ? 1 : 2] }));
    page.tint("red");
    for (let i = 0; i < 8; i++) page.shape(ellipse(...polar(...c, 306, UP + (i + 0.5) * TAU / 8), 17), 6);
    flower(page, ...c, 128, { petals: 12, layers: 2, kind: "lotus", heart: 0.22, tints: ["coral", "peach", "sun"] });
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v]) => {
      const p = [u ? W - 58 : 58, v ? H - 58 : 58];
      const a = Math.atan2(v ? -1 : 1, u ? -1 : 1);
      [-0.55, 0, 0.55].forEach((t) => leaf(page, ...p, a + t, 170 - Math.abs(t) * 60, 34, { width: 6 }));
      page.tint("pink");
      page.shape(ellipse(...p, 34), 7);
    });
  } },
  { title: "열대 잎사귀", set: "tropic", level: "normal", draw(page) {
    page.tint("yellow");
    page.shape(rect(0, 0, W, H), 1);
    banana(page, 430, 640, -2.5, 620, 120, ["leafLight", "leaf"]);
    banana(page, 470, 640, -0.62, 620, 120, ["mint", "teal"]);
    banana(page, 450, 700, UP + 0.05, 680, 120, ["coral", "pink"]);
    monstera(page, 360, 560, -2.75, 1.1, "leafDark", "mint");
    monstera(page, 540, 610, -0.2, 1.1, "teal", "yellow");
    banana(page, 300, 1230, -1.95, 560, 110, ["orange", "sun"]);
    banana(page, 640, 1240, -1.15, 560, 110, ["leafLight", "leaf"]);
    monstera(page, 200, 1010, -2.1, 1.02, "teal", "mint");
    monstera(page, 690, 1050, -1.0, 1.02, "pine", "leafLight");
    monstera(page, 448, 1190, UP, 1.28, "leafDark", "yellow");
  } },
  { title: "연못의 연꽃", set: "rain", level: "normal", draw(page) {
    page.tint(["water", "skyDeep", "sky"]);
    page.shape(rect(0, 0, W, H), 1);
    for (let i = 0; i < 15; i++) {
      const y = 40 + i * 84;
      page.line(smooth(Array.from({ length: 10 }, (_, k) => [-40 + k * 110, y + Math.sin(k * 1.5 + i * 1.9) * 14]), false), 6);
    }
    const pad = (x, y, r, a) => {
      const d = `M${x} ${y}L${polar(x, y, r, a + 0.28).join(" ")}A${r} ${r} 0 1 1 ${polar(x, y, r, a - 0.28).join(" ")}Z`;
      page.tint(["leaf", "leafDark"]);
      page.inside(d, () => {
        for (let i = 1; i < 9; i++) page.line(poly([[x, y], polar(x, y, r, a + 0.28 + i * (TAU - 0.56) / 9)], false), 5);
        page.tint("leafLight");
        page.shape(ellipse(x, y, r * 0.2), 5);
      });
    };
    pad(190, 170, 150, 0.5); pad(700, 230, 176, 2.2); pad(130, 560, 132, 5.6); pad(790, 640, 140, 3.4); pad(210, 1030, 180, 5.4); pad(700, 1060, 160, 3.9); pad(450, 60, 92, 1.4);
    const lotus = (x, y, s, tints) => {
      [[-1.24, 190], [1.24, 190], [-0.92, 214], [0.92, 214], [-0.6, 228], [0.6, 228], [-0.3, 238], [0.3, 238], [0, 246]].forEach(([a, len]) => leaf(page, x, y, UP + a, len * s, 54 * s, { kind: "leaf", width: 7, tint: tints[0] }));
      [[-0.95, 140], [0.95, 140], [-0.5, 156], [0.5, 156], [0, 166]].forEach(([a, len]) => leaf(page, x, y + 6 * s, UP + a, len * s, 44 * s, { width: 6, tint: tints[1] }));
      page.tint("leafLight");
      page.shape(smooth([[x - 150 * s, y - 14 * s], [x - 60 * s, y + 34 * s], [x, y + 40 * s], [x + 60 * s, y + 34 * s], [x + 150 * s, y - 14 * s], [x + 60 * s, y - 8 * s], [x, y - 2 * s], [x - 60 * s, y - 8 * s]]), 7);
    };
    lotus(448, 730, 1.42, [["pink", "rose"], "blush"]);
    lotus(240, 340, 0.62, ["paper", "cream"]);
    lotus(560, 1130, 0.6, ["lilac", "blush"]);
  } },
  { title: "낙엽 줍기", set: "autumn", level: "normal", draw(page) {
    const random = createRandom(77);
    const spots = scatter(random, { count: 40, minGap: 176, inset: -20 });
    page.tint(["cream", "sand", "peach", "sage"]);
    page.shape(rect(0, 0, W, H), 1);
    page.line(smooth([[-20, 260], [300, 190], [600, 330], [920, 240]], false), 6);
    page.line(smooth([[-20, 640], [300, 720], [600, 580], [920, 680]], false), 6);
    page.line(smooth([[-20, 1010], [300, 930], [600, 1060], [920, 960]], false), 6);
    spots.forEach(([x, y], i) => {
      const a = random.between(0, TAU);
      const map = facing(x, y, a);
      const kind = i % 4;
      page.tint(["red", "orange", "sun", "wood"][kind]);
      if (kind === 0 && i % 8) page.tint("coral");
      if (kind === 0) {
        const lobes = [[0, 118], [0.72, 100], [-0.72, 100], [1.5, 74], [-1.5, 74]];
        const points = [];
        [[-2.5, 26], [-1.9, 66], [-1.6, 40], [-1.2, 88], [-0.72, 48], [-0.62, 100], [-0.32, 50], [0, 122], [0.32, 50], [0.62, 100], [0.72, 48], [1.2, 88], [1.6, 40], [1.9, 66], [2.5, 26]].forEach(([t, r]) => points.push(map(Math.cos(t) * r, Math.sin(t) * r)));
        page.line(poly([map(-18, 0), map(-78, 6)], false), 9);
        page.shape(poly(points));
        lobes.forEach(([t, r]) => page.line(poly([map(-20, 0), map(Math.cos(t) * r * 0.9, Math.sin(t) * r * 0.9)], false), 5));
      } else if (kind === 1) {
        page.line(poly([map(-60, 0), map(-104, 8)], false), 9);
        leaf(page, ...map(-66, 0), a, 176, 52, { veins: 3, tint: i % 8 === 1 ? ["leaf", "leafLight"] : ["orange", "dusk"] });
      } else if (kind === 2) {
        page.line(poly([map(-40, 0), map(-104, -6)], false), 9);
        const fan = [map(-44, 0)];
        for (let k = 0; k <= 12; k++) { const t = -1.05 + k * 0.175; fan.push(map(-44 + Math.cos(t) * (k === 6 ? 84 : 126 + (k % 2) * 8), Math.sin(t) * (126 + (k % 2) * 8))); }
        page.shape(poly(fan));
        [-0.7, -0.35, 0, 0.35, 0.7].forEach((t) => page.line(poly([map(-44, 0), map(-44 + Math.cos(t) * 78, Math.sin(t) * 78)], false), 5));
      } else {
        page.shape(ellipse(...map(-10, 0), 44, 44), 7);
        const cap = [[2, -54], [30, -52], [44, 0], [30, 52], [2, 54]].map(([u, v]) => map(u, v));
        page.tint("bark");
        page.shape(smooth(cap), 7);
        page.line(poly([map(42, 0), map(66, 4)], false), 10);
      }
    });
  } },
  { title: "버섯 숲", set: "forest", level: "normal", draw(page) {
    page.tint("night");
    page.shape(rect(0, 0, W, H), 1);
    page.tint("dawn");
    page.shape(ellipse(448, 420, 360), 6);
    page.tint("cream");
    page.shape(ellipse(448, 420, 270), 5);
    const mushroom = (x, y, s, dots, tint) => {
      page.tint("paper");
      const m = (u, v) => [x + u * s, y + v * s];
      page.shape(trace(m, [["M", -44, -190], ["C", -34, -110, -58, -50, -66, 0], ["L", 66, 0], ["C", 58, -50, 34, -110, 44, -190], ["Z"]]));
      page.line(trace(m, [["M", -8, -120], ["C", -8, -80, -14, -40, -16, -4]]), 5);
      page.line(trace(m, [["M", 20, -100], ["C", 20, -70, 24, -40, 26, -4]]), 5);
      page.tint(["tan", "sand"]);
      page.inside(trace(m, [["M", -166, -190], ["C", -100, -150, 100, -150, 166, -190], ["C", 100, -214, -100, -214, -166, -190], ["Z"]]), () => { for (let k = -5; k <= 5; k++) page.line(poly([m(k * 12, -214), m(k * 34, -140)], false), 5); });
      page.tint(tint);
      page.inside(trace(m, [["M", -174, -192], ["C", -190, -330, -80, -404, 0, -404], ["C", 80, -404, 190, -330, 174, -192], ["C", 100, -222, -100, -222, -174, -192], ["Z"]]), () => tinted(page, "paper", () => dots.forEach(([u, v, r]) => page.shape(ellipse(...m(u, v), r * s, r * s * 0.92), 6))));
    };
    const A = [[-90, -290, 34], [10, -340, 36], [96, -278, 32], [-14, -254, 24], [-150, -220, 22], [160, -216, 20], [-60, -390, 18]];
    const B = [[-60, -320, 40], [60, -290, 44], [-130, -240, 26], [-10, -230, 20], [146, -226, 22]];
    mushroom(448, 960, 1.62, A, "red");
    mushroom(180, 1040, 0.98, B, "orange");
    mushroom(720, 1050, 0.92, A, "rose");
    mushroom(330, 1110, 0.5, B, "coral");
    mushroom(590, 1120, 0.56, B, "sun");
    const random = createRandom(9);
    for (let i = 0; i < 24; i++) leaf(page, 10 + i * 38.5, 1215, UP + random.between(-0.42, 0.42), random.between(130, 220), 24, { width: 6, tint: ["leafDark", "leaf", "teal"][i % 3] });
  } },
  { title: "튤립 정원", set: "candy", level: "normal", draw(page) {
    page.tint("sky");
    page.shape(rect(0, 0, W, H), 1);
    page.tint("yellow");
    page.shape(ellipse(690, 190, 96), 7);
    page.tint(["mint", "leafLight"]);
    page.shape(`M-20 360C200 250 420 300 560 340C700 380 820 330 940 300L940 1220L-20 1220Z`);
    page.line("M-20 440C200 330 420 390 560 420C700 450 820 410 940 380", 6);
    [[560, 6, 0.8, 0], [770, 5, 1.05, 60], [1010, 4, 1.36, 0]].forEach(([y, n, s, shift], row) => {
      const gap = W / (n - 0.4 + (row % 2 ? 0.4 : 0));
      for (let i = 0; i < n; i++) {
        const x = 90 * s + shift + i * gap - (row === 2 ? 20 : 0);
        page.tint("leafDark");
        page.tube(`M${x} ${y}L${x} ${y + 300 * s}`, 10 * s, 6);
        [-1, 1].forEach((side) => leaf(page, x, y + 260 * s, UP + side * 0.36, 236 * s, 30 * s, { width: 6, tint: side < 0 ? "leaf" : "leafDark" }));
        tulip(page, x, y, s, (i % 3 - 1) * 0.06, [["rose", "pink"], ["sun", "yellow"], ["purple", "lilac"], ["red", "coral"]][(i + row * 2) % 4]);
      }
    });
  } },
  { title: "창가의 선인장", set: "tropic", level: "normal", draw(page) {
    page.tint("cream");
    page.shape(rect(0, 0, W, H), 1);
    page.tint("wood");
    page.shape(rect(60, 60, 776, 880), 8);
    page.tint((x, y) => y > 560 ? "tan" : y > 470 ? "dusk" : "sky");
    page.shape(rect(92, 92, 712, 816), 6);
    page.tint("sun");
    page.shape(ellipse(620, 260, 82), 6);
    page.line("M92 520C240 420 380 480 480 520C600 560 700 470 804 500", 6);
    page.line("M92 640C260 560 420 640 560 620C680 600 740 620 804 640", 6);
    page.tint("wood");
    [[436, 92, 24, 816], [92, 440, 712, 24]].forEach(([x, y, w, h]) => page.shape(rect(x, y, w, h), 6));
    page.tint(["tan", "wood"]);
    page.shape(rect(-10, 1080, 916, 140), 8);
    page.line("M-10 1120H906", 6);
    // 기둥 선인장
    const column = (x, base, w, h, ribs) => page.inside(`M${x - w / 2} ${base}V${base - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${base - h + w / 2}V${base}Z`, () => {
      for (let i = 1; i < ribs; i++) page.line(`M${x - w / 2 + i * w / ribs} ${base}V${base - h + w / 2}Q${x - w / 2 + i * w / ribs} ${base - h + 14} ${x} ${base - h}`, 5);
    });
    page.tint("leaf");
    page.tube("M190 780H98Q84 780 84 764V700", 44, 7);
    page.tube("M190 720H282Q296 720 296 704V620", 44, 7);
    page.tint(["leaf", "leafDark"]);
    column(190, 960, 116, 480, 5);
    flower(page, 190, 486, 40, { petals: 6, layers: 1, heart: 0.34 });
    pot(page, 190, 1090, 190, 150, "zigzag", ["coral", "cream"]);
    // 둥근 선인장
    page.tint(["teal", "mint"]);
    page.inside(ellipse(448, 880, 130, 118), () => [-0.72, -0.36, 0, 0.36, 0.72].forEach((k) => page.line(`M448 762Q${448 + k * 320} 880 448 1000`, 5)));
    [[-46, 0], [46, 0], [0, -18]].forEach(([u, v]) => flower(page, 448 + u, 768 + v, 34, { petals: 5, layers: 1, heart: 0.34, width: 6, tints: ["coral", "coral", "sun"] }));
    pot(page, 448, 1090, 210, 110, "dots", ["blue", "yellow"]);
    // 다육
    [[-1.3, 130], [1.3, 130], [-0.95, 168], [0.95, 168], [-0.6, 206], [0.6, 206], [-0.28, 236], [0.28, 236], [0, 262]].forEach(([a, len]) => {
      const map = facing(706, 960, UP + a);
      page.tint(["leafDark", "leafLight"]);
      page.inside(trace(map, [["M", 0, -26], ["Q", len * 0.6, -30, len, 0], ["Q", len * 0.6, 30, 0, 26], ["Z"]]), () => [0.35, 0.55, 0.75].forEach((k) => page.line(poly([map(len * k, -40), map(len * k, 40)], false), 5)));
    });
    pot(page, 706, 1090, 200, 140, "stripe", ["rose", "blush"]);
  } },
  { title: "들꽃 꽃병", set: "blossom", level: "hard", redrawn: true, draw(page) {
    page.tint(["peach", "cream"]);
    page.shape(rect(0, 0, W, H), 1);
    for (let x = 128; x < W; x += 128) page.line(`M${x} 0V960`, 5);
    page.tint(["tan", "wood"]);
    page.shape(rect(-10, 960, 916, 260), 7);
    page.line("M-10 1040H906", 6);
    const heads = [[448, 190, 118, 12, 2], [236, 300, 96, 8, 2], [664, 300, 100, 10, 2], [336, 420, 84, 6, 1], [560, 430, 88, 8, 2], [128, 480, 66, 6, 1], [772, 470, 70, 6, 1], [448, 560, 92, 10, 2]];
    [[90, 330, -2.3], [810, 310, -0.8], [330, 110, -2.0], [580, 100, -1.1], [60, 610, -2.8], [838, 610, -0.35]].forEach(([x, y, a], i) => ovalLeafSprig(page, [[448, 760], [(448 + x) / 2 + (x - 448) * 0.1, (760 + y) / 2 + 60], [x, y]], 5, 92, 26, { tint: i % 2 ? "sage" : "leafDark" }));
    heads.forEach(([x, y]) => stem(page, [[448, 780], [(448 + x) / 2 + (x - 448) * 0.12, (780 + y) / 2 + 40], [x, y]], 8));
    heads.forEach(([x, y, r, n, layers], i) => flower(page, x, y, r, { petals: n, layers, heart: 0.26, seeds: r > 90, turn: i * 0.3, detail: i % 3 === 1 && r > 95 ? "rib" : undefined, kind: i % 3 === 2 ? "lotus" : "round", tints: [["rose", "pink", "sun"], ["paper", "blush", "sun"], ["purple", "lilac", "yellow"], ["coral", "coral", "yellow"]][i % 4] }));
    const vase = "M376 700H520C516 760 520 780 566 830C640 910 610 1080 540 1100H356C286 1080 256 910 330 830C376 780 380 760 376 700Z";
    page.tint(["blue", "paper", "skyDeep"]);
    page.inside(vase, () => {
      [800, 850, 1010, 1056].forEach((y) => page.line(`M200 ${y}H700`, 6));
      for (let i = 0; i < 6; i++) flower(page, 268 + i * 72, 930, 40, { petals: 6, layers: 1, heart: 0.32, width: 6, turn: Math.PI / 6, tints: ["blue", "blue", "yellow"] });
    }, 8);
    page.tint("blue");
    page.shape(rect(364, 684, 168, 30, 10), 7);
  } },
  { title: "덩굴과 열매", set: "forest", level: "hard", draw(page) {
    page.tint("cream");
    page.shape(rect(0, 0, W, H), 1);
    page.line(rect(24, 24, W - 48, H - 48), 7);
    const lanes = [170, 448, 726];
    lanes.forEach((x0) => {
      const points = Array.from({ length: 9 }, (_, i) => [x0 + (i % 2 ? 58 : -58), 24 + i * 144]);
      page.tint("wood");
      page.tube(smooth(points, false), 9, 6);
      points.slice(0, 8).forEach(([x, y], i) => {
        const side = i % 2 ? -1 : 1;
        const mid = [x0, y + 72];
        leaf(page, ...mid, side > 0 ? 0.1 : Math.PI - 0.1, 122, 40, { veins: 2, width: 6, tint: ["leaf", "leafDark"] });
        leaf(page, x, y, side > 0 ? Math.PI + 0.5 : -0.5, 74, 24, { width: 6, tint: "leafLight" });
        if (i % 2 === (x0 === 448 ? 1 : 0)) tinted(page, x0 === 448 ? "purple" : "red", () => [[0, 0], [30, 12], [10, 32]].forEach(([u, v]) => page.shape(ellipse(x + side * (26 + u), y + 6 + v, 18), 6)));
        else flower(page, x + side * 26, y + 8, 42, { petals: 5, layers: 1, heart: 0.34, width: 6, tints: [x0 === 448 ? "pink" : "peach", "blush", "sun"] });
      });
    });
    page.tint("teal");
    page.shape(`M0 0H${W}V${H}H0ZM40 40V${H - 40}H${W - 40}V40Z`, 7);
  } },
  { title: "활짝 핀 작약", set: "blossom", level: "normal", draw(page) {
    page.tint("foam");
    page.shape(rect(0, 0, W, H), 1);
    [[0.5, 470], [Math.PI - 0.5, 470], [-0.75, 520], [Math.PI + 0.75, 520], [1.25, 560], [Math.PI - 1.25, 560]].forEach(([a, len]) => leaf(page, 448, 600, a, len + 130, 128, { veins: 4, tint: ["leaf", "leafDark"] }));
    for (let k = 7; k >= 0; k--) {
      const n = 6 + k;
      const r1 = 74 + k * 47;
      page.tint(["rose", "rose", "pink", "coral", "pink", "blush", "pink", "blush"][k]);
      for (const i of Array.from({ length: n }, (_, j) => j).sort((a, b) => b % 2 - a % 2)) {
        const map = facing(448, 600, i * TAU / n + k * 0.46);
        const h = r1 * Math.sin(Math.PI / n) * 1.3;
        page.shape(trace(map, [["M", 10, -h * 0.3], ["C", r1 * 0.4, -h * 1.3, r1 * 0.86, -h * 1.15, r1 * 0.97, -h * 0.42], ["Q", r1 * 1.05, -h * 0.16, r1 * 0.96, 0], ["Q", r1 * 1.05, h * 0.16, r1 * 0.97, h * 0.42], ["C", r1 * 0.86, h * 1.15, r1 * 0.4, h * 1.3, 10, h * 0.3], ["Z"]]));
      }
    }
    page.tint("sun");
    page.shape(ellipse(448, 600, 34), 6);
  } },
  { title: "민들레 들판", set: "rain", level: "hard", redrawn: true, draw(page) {
    page.tint((x, y) => y > 690 ? "leafLight" : "sky");
    page.shape(rect(0, 0, W, H), 1);
    page.tint("yellow");
    page.shape(ellipse(180, 190, 104), 7);
    page.line("M-10 700C200 640 420 740 620 690C740 660 840 690 906 676", 6);
    const puff = (x, y, r, n) => {
      page.tint("leaf");
      page.tube(`M${x} ${y}C${x + 24} ${y + 300} ${x - 20} ${y + 520} ${x} 1220`, 10, 6);
      page.tint(["skyDeep", "dawn"]);
      page.shape(ellipse(x, y, r), 7);
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n;
        page.line(poly([[x, y], polar(x, y, r * 0.7, a)], false), 5);
        if (r < 150) { page.tint("paper"); page.shape(ellipse(...polar(x, y, r * 0.76, a), r * 0.14), 5); continue; }
        flower(page, ...polar(x, y, r * 0.76, a), r * 0.19, { petals: 5, layers: 1, heart: 0.36, width: 5, tints: ["paper", "paper", "sun"] });
      }
      page.tint("tan");
      page.shape(ellipse(x, y, r * 0.24), 6);
    };
    puff(610, 330, 220, 14);
    puff(270, 580, 172, 12);
    puff(760, 760, 128, 10);
    const random = createRandom(4);
    for (let i = 0; i < 20; i++) leaf(page, 20 + i * 45, 1220, UP + random.between(-0.5, 0.5), random.between(170, 300), 28, { width: 6, tint: ["leafDark", "leaf", "teal"][i % 3] });
    [[90, 420, -0.4], [420, 120, -0.7], [350, 330, -0.5]].forEach(([x, y, a]) => { const m = facing(x, y, a); page.line(poly([m(0, 0), m(-70, 0)], false), 6); page.tint("tan"); page.shape(ellipse(...m(-78, 0), 12, 12), 6); [-0.8, -0.4, 0, 0.4, 0.8].forEach((t) => leaf(page, x, y, a + t, 62, 14, { width: 5, kind: "drop", tint: "paper" })); });
  } }
];
