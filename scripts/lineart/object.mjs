import { W, H, createRandom, ellipse, facing, flower, leaf, poly, polar, rect, ring, scatter, smooth, tinted, trace } from "./kit.mjs";

const TAU = Math.PI * 2;
const UP = -Math.PI / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };

const BOOKS = [["red", "cream"], ["teal", "yellow"], ["sun", "coral"], ["navy", "sky"], ["blush", "rose"], ["leaf", "cream"], ["purple", "lilac"], ["orange", "cream"], ["skyDeep", "paper"]];
const UMBRELLAS = [["red", "blush", "yellow"], ["yellow", "sun", "coral"], ["teal", "foam", "yellow"], ["purple", "lilac", "cream"], ["orange", "cream", "red"], ["blue", "paper", "red"], ["pink", "rose", "cream"]];
const ICING = [["pink", "blush"], ["cocoa", "cream"], ["yellow", "coral"], ["lilac", "purple"], ["paper", "sky"], ["coral", "cream"], ["cream", "wood"]];
const BUTTONS = [["coral", "blush", "peach"], ["teal", "mint", "foam"], ["sun", "yellow", "cream"], ["purple", "lilac", "blush"], ["blue", "sky", "foam"], ["wood", "tan", "sand"], ["red", "pink", "cream"]];
const SPRINKLES = ["red", "sun", "teal", "blue"];

export const objects = [
  { title: "책장 정리", set: "autumn", level: "normal", draw(page) {
    const random = createRandom(21);
    sheet(page, "bark");
    page.tint("wood"); page.shape(rect(24, 24, W - 48, H - 48), 8);
    let count = 0;
    for (let shelf = 0; shelf < 4; shelf++) {
      const top = 56 + shelf * 282; const bottom = top + 246;
      page.tint("cream"); page.shape(rect(54, top, W - 108, 246), 7);
      let x = 62;
      const gapAt = shelf % 2 ? 330 : 560;
      while (x < W - 100) {
        if (x > gapAt && x < gapAt + 90) {
          if (shelf === 0) { page.tint("water"); page.shape(ellipse(x + 80, bottom - 62, 58), 7); page.tint("wood"); page.shape(rect(x + 44, bottom - 14, 72, 14), 6); page.line(`M${x + 26} ${bottom - 82}Q${x + 80} ${bottom - 56} ${x + 134} ${bottom - 82}M${x + 80} ${bottom - 120}V${bottom - 4}`, 5); x += 160; }
          else if (shelf === 1) { [0, 1, 2, 3].forEach((i) => leaf(page, x + 76, bottom - 74, UP + (i - 1.5) * 0.56, 128, 28, { width: 6, tint: i % 2 ? "leaf" : "leafDark" })); page.tint("coral"); page.shape(poly([[x + 24, bottom - 84], [x + 128, bottom - 84], [x + 112, bottom], [x + 40, bottom]]), 7); x += 156; }
          else if (shelf === 2) { [0, 1, 2].forEach((i) => { page.tint([["teal", "mint"], ["sun", "yellow"], ["rose", "blush"]][i]); page.shape(rect(x + 6 + i * 8, bottom - 44 * (i + 1), 168 - i * 16, 44), 7); page.line(`M${x + 34 + i * 8} ${bottom - 44 * (i + 1)}v44M${x + 140 - i * 4} ${bottom - 44 * (i + 1)}v44`, 5); }); page.tint("red"); page.shape(ellipse(x + 90, bottom - 160, 28), 6); x += 184; }
          else { page.tint("cocoa"); page.shape(rect(x + 10, bottom - 150, 130, 150), 7); page.tint("foam"); page.shape(rect(x + 30, bottom - 130, 90, 110), 6); flower(page, x + 75, bottom - 75, 38, { petals: 6, layers: 1, heart: 0.34, width: 5 }); x += 152; }
          continue;
        }
        const w = Math.min(random.between(38, 74), W - 62 - x); const h = random.between(150, 226);
        if (w < 26) break;
        const kind = random.int(0, 3);
        const [cover, label] = BOOKS[count++ * 4 % BOOKS.length];
        page.tint(kind % 2 ? cover : [cover, label]);
        page.shape(rect(x, bottom - h, w, h), 7);
        page.tint(label);
        if (kind === 0) page.line(`M${x} ${bottom - h + 34}h${w}M${x} ${bottom - 34}h${w}`, 5);
        else if (kind === 1) page.shape(rect(x + w * 0.24, bottom - h * 0.74, w * 0.52, h * 0.42), 5);
        else if (kind === 2) page.line(`M${x} ${bottom - h * 0.66}h${w}M${x} ${bottom - h * 0.34}h${w}`, 5);
        else page.shape(ellipse(x + w / 2, bottom - h * 0.7, w * 0.24), 5);
        x += w;
      }
    }
  } },
  { title: "향긋한 찻잔", set: "blossom", level: "normal", redrawn: true, draw(page) {
    sheet(page, ["blush", "cream"]);
    for (let i = 1; i < 8; i++) page.line(`M${i * 112} 0V820`, 5);
    page.tint("mint"); page.shape(rect(-10, 820, 916, 400), 7);
    for (let y = 0; y < 3; y++) for (let x = -1; x < 8; x++) page.tint(["paper", "foam"][(x + 1 + y) % 2]), page.shape(poly([[x * 128 + (y % 2) * 64, 900 + y * 110], [x * 128 + 64 + (y % 2) * 64, 846 + y * 110], [x * 128 + 128 + (y % 2) * 64, 900 + y * 110], [x * 128 + 64 + (y % 2) * 64, 954 + y * 110]]), 5);
    page.tint("paper");
    [[330, 0], [448, 1], [566, 0]].forEach(([x, k]) => page.shape(smooth([[x - 16, 330], [x - 52, 260], [x - 4, 180 - k * 40], [x - 24, 90 - k * 40], [x + 26, 170 - k * 40], [x - 14, 262], [x + 18, 330]]), 6));
    page.tint("skyDeep"); page.shape(ellipse(430, 926, 380, 92), 8);
    page.tint("sky"); page.shape(ellipse(430, 914, 290, 62), 6);
    page.tint("skyDeep"); page.tube("M650 500C800 460 860 560 800 660C760 720 690 740 620 730", 34, 7);
    const cup = "M170 400H690C690 640 650 860 520 920H340C210 860 170 640 170 400Z";
    page.tint((x, y) => y < 470 || y > 760 ? "skyDeep" : "paper"); page.inside(cup, () => {
      page.line("M150 470H710M150 760H710", 6);
      for (let i = 0; i < 5; i++) { flower(page, 208 + i * 111, 614, 78, { petals: 8, layers: 2, heart: 0.28, width: 6, tints: ["rose", "pink", "sun"] }); }
      for (let i = 0; i < 5; i++) { page.tint("leaf"); [-1, 1].forEach((s) => page.shape(ellipse(263 + i * 111, 614 + s * 74, 17), 5)); }
      page.tint("yellow");
      for (let i = 0; i < 12; i++) page.shape(poly([[170 + i * 48, 760], [194 + i * 48, 800], [218 + i * 48, 760]]), 5);
    }, 8);
    page.tint("paper"); page.shape(ellipse(430, 402, 260, 56), 8);
    page.tint("orange"); page.shape(ellipse(430, 408, 222, 38), 6);
    page.tint("yellow");
    page.shape(ellipse(400, 406, 22, 13), 5);
    [[740, 1010], [820, 1060]].forEach(([x, y], i) => { page.tint("tan"); ring(page, x, y, { kind: "round", n: 12, r0: 40, r1: 88, width: 6 }); page.tint("sand"); page.shape(ellipse(x, y, 62), 6); page.tint("cocoa"); [[-24, -14], [20, -20], [6, 22], [-20, 24]].forEach(([u, v]) => page.shape(ellipse(x + u, y + v, 11), 5)); });
  } },
  { title: "비 오는 날 우산", set: "rain", level: "hard", draw(page) {
    sheet(page, "foam");
    const random = createRandom(3);
    const spots = [[170, 150, 178], [560, 130, 158], [820, 330, 150], [400, 420, 186], [90, 540, 140], [690, 640, 190], [280, 790, 168], [840, 930, 150], [560, 960, 160], [110, 1050, 176], [390, 1160, 130], [720, 1180, 130]];
    for (let i = 0; i < 60; i++) { const x = random.between(0, W); const y = random.between(0, H); if (spots.some(([a, b, r]) => Math.hypot(a - x, b - y) < r + 34)) continue; page.tint("skyDeep"); page.shape(`M${x} ${y - 28}C${x + 26} ${y + 4} ${x + 18} ${y + 26} ${x} ${y + 26}C${x - 18} ${y + 26} ${x - 26} ${y + 4} ${x} ${y - 28}Z`, 6); }
    spots.forEach(([x, y, r], i) => {
      const n = 8; const t = i * 0.37;
      const p = (k, rr) => polar(x, y, rr, t + k * TAU / n);
      let d = "M" + p(0, r).join(" ");
      for (let k = 0; k < n; k++) d += `Q${p(k + 0.5, r * 1.02).join(" ")} ${p(k + 1, r).join(" ")}`;
      const [cloth, other, trim] = UMBRELLAS[i * 3 % UMBRELLAS.length];
      page.tint([cloth, other]);
      page.inside(d + "Z", () => {
        page.tint(trim);
        const style = i % 4;
        if (style === 0) [0.72, 0.42].forEach((q) => { let e = "M" + p(0, r * q).join(" "); for (let k = 0; k < n; k++) e += `Q${p(k + 0.5, r * q * 1.02).join(" ")} ${p(k + 1, r * q).join(" ")}`; page.line(e, 5); });
        if (style === 1) for (let k = 0; k < n; k++) page.shape(ellipse(...p(k + 0.5, r * 0.62), r * 0.12), 5);
        if (style === 2) { let e = "M" + p(0, r * 0.8).join(" "); for (let k = 0; k < n; k++) e += `Q${p(k + 0.5, r * 0.82).join(" ")} ${p(k + 1, r * 0.8).join(" ")}`; page.line(e, 5); }
        for (let k = 0; k < n; k++) page.line(poly([[x, y], p(k, r * 1.1)], false), 6);
        if (style === 3) for (let k = 0; k < n; k += 1) page.shape(poly([p(k + 0.5, r * 0.36), p(k + 0.68, r * 0.56), p(k + 0.5, r * 0.76), p(k + 0.32, r * 0.56)]), 5);
      });
      page.tint("slate"); page.shape(ellipse(x, y, r * 0.09), 6);
    });
  } },
  { title: "달콤한 도넛", set: "candy", level: "normal", draw(page) {
    sheet(page, "mint");
    const spots = [[150, 160, 172], [500, 140, 158], [806, 280, 164], [330, 440, 176], [660, 560, 174], [110, 640, 160], [400, 790, 172], [790, 870, 170], [150, 990, 172], [500, 1100, 160], [830, 1190, 130]];
    spots.forEach(([x, y, r], i) => {
      const [icing, topping] = ICING[i % ICING.length];
      page.tint("tan");
      page.shape(ellipse(x, y, r), 8);
      const wavy = smooth(Array.from({ length: 18 }, (_, k) => polar(x, y, r * (0.84 + (k % 2 ? 0.05 : -0.04)), k * TAU / 18 + i)));
      const style = i % 4;
      page.tint(style % 2 ? [icing, topping] : icing);
      page.inside(wavy, () => {
        page.tint(topping);
        if (style === 0) for (let k = 0; k < 22; k++) { const a = k * 2.4 + i; const q = r * (0.44 + (k * 0.618 % 1) * 0.34); const [u, v] = polar(x, y, q, a); const m = facing(u, v, k * 1.3); page.tint(SPRINKLES[k % 4]); page.shape(trace(m, [["M", -15, -8], ["L", 15, -8], ["C", 26, -8, 26, 8, 15, 8], ["L", -15, 8], ["C", -26, 8, -26, -8, -15, -8], ["Z"]]), 5); }
        if (style === 1) [-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].forEach((k) => page.line(smooth(Array.from({ length: 9 }, (_, j) => [x - r + j * r / 4, y + k * r + (j % 2 ? 13 : -13)]), false), 6));
        if (style === 2) for (let k = 0; k < 10; k++) page.shape(ellipse(...polar(x, y, r * 0.6, k * TAU / 10), r * 0.1), 5);
        if (style === 3) for (let k = 0; k < 12; k++) page.line(poly([polar(x, y, r * 0.2, k * TAU / 12), polar(x, y, r, k * TAU / 12 + 0.5)], false), 6);
      }, 6);
      page.tint("sand"); page.shape(ellipse(x, y, r * 0.34), 7);
      page.tint("mint"); page.shape(ellipse(x, y, r * 0.24), 6);
    });
  } },
  { title: "유리병 속 정원", set: "forest", level: "normal", draw(page) {
    sheet(page, "peach");
    page.tint(["tan", "wood"]); page.shape(rect(-10, 1010, 916, 200), 7);
    page.line("M-10 1070H906", 6);
    page.tint(["wood", "tan"]); page.shape("M270 60H626V150H270Z", 8);
    page.line("M270 90H626M270 120H626", 5);
    const jar = "M292 150H604V210C604 250 780 270 780 420V960C780 1050 740 1090 660 1090H236C156 1090 116 1050 116 960V420C116 270 292 250 292 210Z";
    page.tint("foam"); page.inside(jar, () => {
      leaf(page, 448, 860, UP, 520, 100, { veins: 5, tint: ["leaf", "leafDark"] });
      leaf(page, 430, 870, UP - 0.5, 470, 88, { veins: 4, tint: ["leafLight", "leaf"] });
      leaf(page, 466, 870, UP + 0.5, 470, 88, { veins: 4, tint: ["leafLight", "leaf"] });
      leaf(page, 400, 880, UP - 1.0, 330, 66, { veins: 3, tint: ["teal", "mint"] });
      leaf(page, 496, 880, UP + 1.0, 330, 66, { veins: 3, tint: ["teal", "mint"] });
      [[250, 780, 60, 7], [650, 780, 60, 7], [350, 850, 56, 6], [546, 850, 56, 6], [448, 800, 70, 8]].forEach(([x, y, r, n], i) => { page.tint("leafDark"); page.tube(`M${x} ${y}V900`, 8, 6); flower(page, x, y, r, { petals: n, layers: 1, heart: 0.34, tints: [["coral", "coral", "sun"], ["purple", "purple", "yellow"], ["sun", "sun", "wood"], ["paper", "paper", "sun"], ["pink", "pink", "yellow"]][i] }); });
      page.tint(["wood", "bark", "tan"]); page.shape("M100 890C220 850 330 900 448 876C580 850 680 900 800 880V1100H100Z", 7);
      page.line("M100 950C260 920 380 970 520 940C640 916 720 950 800 940", 6);
      page.line("M100 1010C240 990 420 1030 560 1004C680 986 740 1010 800 1004", 6);
      page.tint("mist"); [[180, 1050, 26], [260, 1056, 30], [350, 1052, 26], [440, 1058, 30], [530, 1052, 26], [620, 1056, 30], [710, 1050, 26]].forEach(([x, y, r]) => page.shape(ellipse(x, y, r * 1.3, r), 6));
    }, 9);
    page.line("M170 430C170 390 190 360 220 340", 7);
  } },
  { title: "털실과 스웨터", set: "autumn", level: "normal", draw(page) {
    sheet(page, ["cream", "peach"]);
    for (let i = 0; i < 8; i++) page.line(`M0 ${150 * i + 60}H896`, 5);
    const sleeve = (s) => { const p = (u, v) => [448 + s * u, v]; page.tint(["coral", "cream"]); page.inside(trace(p, [["M", 220, 250], ["C", 330, 290, 380, 420, 420, 800], ["L", 296, 830], ["C", 290, 700, 270, 560, 230, 480], ["Z"]]), () => { [0, 1, 2, 3, 4, 5].forEach((i) => page.line(poly([p(180, 380 + i * 80), p(460, 330 + i * 80)], false), 6)); page.line(poly([p(280, 786), p(440, 756)], false), 6); [306, 334, 362, 390].forEach((u) => page.line(poly([p(u, 790), p(u + 6, 860)], false), 5)); }, 8); };
    sleeve(-1); sleeve(1);
    page.tint((x, y) => y > 830 ? "red" : y > 700 ? "cream" : y > 620 ? "teal" : y > 420 ? "cream" : "coral"); page.inside("M300 210C340 260 556 260 596 210L690 250V880H206V250Z", () => {
      page.line("M190 830H710", 6);
      for (let x = 230; x < 690; x += 34) page.line(`M${x} 830V890`, 5);
      page.line("M190 420H710M190 620H710M190 700H710", 6);
      page.tint("red");
      for (let i = 0; i < 4; i++) { const x = 260 + i * 126; ring(page, x, 520, { kind: "diamond", n: 6, r0: 12, r1: 76, plump: 0.66, width: 6 }); }
      page.tint("yellow");
      for (let i = 0; i < 13; i++) page.shape(poly([[206 + i * 42, 620], [227 + i * 42, 660], [248 + i * 42, 620]]), 5);
      page.tint("yellow");
      for (let i = 0; i < 9; i++) page.shape(poly([[228 + i * 56, 340], [252 + i * 56, 376], [228 + i * 56, 412], [204 + i * 56, 376]]), 5);
      page.tint("teal");
      for (let i = 0; i < 8; i++) page.shape(ellipse(238 + i * 61, 764, 22), 5);
    }, 8);
    page.tint(["red", "coral"]); page.inside("M296 214C300 170 596 170 600 214C560 276 336 276 296 214Z", () => { for (let x = 310; x < 600; x += 30) page.line(`M${x} 160V290`, 5); });
    const yarn = (x, y, r, t, tints) => tinted(page, tints, () => page.inside(ellipse(x, y, r), () => {
      const m = facing(x, y, t);
      [-0.6, -0.3, 0, 0.3, 0.6].forEach((k) => page.line(trace(m, [["M", -r, k * r], ["Q", 0, k * r * 1.9, r, k * r]]), 6));
      page.shape(trace(m, [["M", -r * 0.2, -r * 1.1], ["Q", r * 0.5, 0, -r * 0.2, r * 1.1], ["L", r * 0.5, r * 1.1], ["Q", r * 1.1, 0, r * 0.5, -r * 1.1], ["Z"]]), 6);
      [0.12, 0.34].forEach((k) => page.line(trace(m, [["M", r * k, -r * 1.1], ["Q", r * (k + 0.66), 0, r * k, r * 1.1]]), 5));
    }));
    yarn(170, 1040, 120, 0.4, ["teal", "mint"]); yarn(430, 1070, 104, -0.6, ["sun", "yellow"]); yarn(690, 1040, 126, 1.1, ["purple", "lilac"]);
    page.tint("purple"); page.tube("M800 960C860 900 880 960 840 1010C820 1060 880 1100 910 1080", 9, 6);
  } },
  { title: "단추 상자", set: "candy", level: "hard", draw(page) {
    sheet(page, "cream");
    const random = createRandom(8);
    const spots = [];
    [132, 104, 82, 60, 42, 28].forEach((r) => { for (let i = 0; i < 900; i++) { const x = random.between(0, W); const y = random.between(0, H); if (spots.every(([a, b, q]) => Math.hypot(a - x, b - y) > q + r + 7)) spots.push([x, y, r]); } });
    spots.forEach(([x, y, r], i) => {
      const [rim, face, middle] = BUTTONS[i * 3 % BUTTONS.length];
      page.tint(rim);
      page.shape(ellipse(x, y, r), 7);
      page.tint(face);
      if (r < 40) { page.shape(ellipse(x, y, r * 0.44), 6); return; }
      const style = i % 4;
      if (style === 0 && r > 70) ring(page, x, y, { kind: "round", n: 10, r0: r * 0.42, r1: r * 0.92, width: 5 });
      if (style === 1 && r > 70) for (let k = 0; k < 14; k++) page.line(poly([polar(x, y, r * 0.6, k * TAU / 14), polar(x, y, r, k * TAU / 14)], false), 5);
      page.tint(middle); page.shape(ellipse(x, y, r * (style === 3 ? 0.76 : 0.6)), 6);
      const t = i * 0.7;
      const holes = i % 3 ? 4 : 2;
      page.tint("cocoa");
      for (let k = 0; k < holes; k++) page.shape(ellipse(...polar(x, y, r * 0.26, t + k * TAU / holes), Math.max(9, r * 0.11)), 5);
    });
  } },
  { title: "여름 아이스크림", set: "candy", level: "normal", draw(page) {
    sheet(page, ["foam", "mint"]);
    for (let i = 0; i < 20; i++) page.line(poly([[448, 560], polar(448, 560, 1100, (i + 0.5) * TAU / 20)], false), 5);
    page.tint(["tan", "wood"]); page.inside(poly([[222, 640], [674, 640], [448, 1170]]), () => { for (let i = -10; i < 16; i++) { page.line(`M${i * 78} 600L${i * 78 + 330} 1200`, 6); page.line(`M${896 - i * 78} 600L${896 - i * 78 - 330} 1200`, 6); } }, 8);
    const scoop = (x, y, r, style, tint, top) => {
      const wavy = `M${x - r * 0.95} ${y + r * 0.5}A${r * 1.06} ${r * 1.06} 0 1 1 ${x + r * 0.95} ${y + r * 0.5}` + [0, 1, 2, 3, 4].map((k) => `Q${x + r * 0.95 - (k + 0.5) * r * 0.38} ${y + r * (k % 2 ? 0.98 : 0.86)} ${x + r * 0.95 - (k + 1) * r * 0.38} ${y + r * 0.5}`).join("") + "Z";
      page.tint(tint); page.inside(wavy, () => {
        page.tint(top);
        if (style === 0) [[-0.5, -0.3], [0.1, -0.6], [0.56, -0.2], [-0.1, 0], [-0.66, 0.2], [0.4, 0.3]].forEach(([u, v]) => page.shape(ellipse(x + u * r, y + v * r, r * 0.13), 6));
        if (style === 1) [-0.5, -0.1, 0.3].forEach((k) => page.line(`M${x - r * 1.2} ${y + k * r}Q${x} ${y + (k + 0.4) * r} ${x + r * 1.2} ${y + k * r}`, 6));
        if (style === 2) [[-0.4, -0.4], [0.36, -0.44], [0, 0.04], [-0.66, 0.14], [0.66, 0.1]].forEach(([u, v]) => flower(page, x + u * r, y + v * r, r * 0.22, { petals: 5, layers: 1, heart: 0.36, width: 5, tints: [top, top, "yellow"] }));
      });
    };
    scoop(318, 520, 158, 1, ["cream", "yellow"], "sun"); scoop(578, 520, 158, 0, "leafLight", "cocoa"); scoop(448, 320, 166, 2, "blush", "coral");
    page.tint(["tan", "sand"]); page.shape("M214 604H682C700 604 700 668 682 668H214C196 668 196 604 214 604Z", 8);
    for (let i = 1; i < 9; i++) page.line(`M${208 + i * 53} 604V668`, 5);
    page.tint("red"); page.shape(ellipse(448, 112, 46), 7);
    page.line("M452 68C460 40 490 26 520 24", 7);
    leaf(page, 506, 28, 0.5, 90, 24, { width: 6 });
    page.tint(["wood", "tan"]); page.inside(poly([[640, 100], [716, 130], [610, 400], [552, 378]]), () => [160, 220, 280, 340].forEach((y) => page.line(`M520 ${y - 20}L730 ${y + 40}`, 5)));
    scoop(448, 320, 166, 2, "blush", "coral");
  } }
];

export const heritage = [
  { title: "모란 접부채", set: "dancheong", level: "normal", draw(page) {
    page.tint("teal"); page.shape(rect(26, 26, W - 52, H - 52), 7);
    page.tint("cream"); page.shape(rect(54, 54, W - 108, H - 108), 5);
    const c = [448, 860];
    const n = 14; const a0 = Math.PI + 0.24; const a1 = TAU - 0.24;
    const outer = 384; const inner = 170;
    const at = (k, r) => polar(...c, r, a0 + (a1 - a0) * k / n);
    page.tint("wood");
    for (let k = 0; k <= n; k++) page.tube(poly([c, at(k, inner + 20)], false), 9, 5);
    const paper = "M" + Array.from({ length: n + 1 }, (_, k) => at(k, outer + (k % 2 ? 10 : 0)).join(" ")).join("L") + "L" + Array.from({ length: n + 1 }, (_, k) => at(n - k, inner).join(" ")).join("L") + "Z";
    page.tint(["paper", "foam"]); page.inside(paper, () => {
      for (let k = 1; k < n; k++) page.line(poly([at(k, inner), at(k, outer + 20)], false), 5);
      page.line(ellipse(...c, outer - 34), 6);
      [[2.6, 270, 0.6], [11.4, 270, 2.5]].forEach(([k, r, a]) => [-0.8, 0, 0.8].forEach((t) => leaf(page, ...at(k, r), a + t, 120, 32, { width: 6, tint: "leafDark" })));
      flower(page, ...at(7, 268), 98, { petals: 10, layers: 3, heart: 0.2, tints: ["red", "coral", "sun"] });
      flower(page, ...at(3.2, 268), 66, { petals: 8, layers: 2, heart: 0.24, tints: ["pink", "blush", "sun"] });
      flower(page, ...at(10.8, 268), 66, { petals: 8, layers: 2, heart: 0.24, tints: ["pink", "blush", "sun"] });
    }, 8);
    page.tint("wood"); page.shape(ellipse(...c, 30), 7);
    page.tint("sun"); page.shape(ellipse(...c, 13), 5);
    page.tint("red"); page.tube("M448 890C448 940 430 950 448 980", 8, 6);
    page.tint("sun"); page.shape(ellipse(448, 990, 24), 6);
    page.tint(["red", "coral"]); page.inside(poly([[424, 1010], [472, 1010], [484, 1120], [412, 1120]]), () => [430, 448, 466].forEach((x) => page.line(`M448 990L${448 + (x - 448) * 1.9} 1130`, 5)));
    page.tint(["teal", "mint"]); ring(page, 448, 260, { kind: "lotus", n: 12, r0: 50, r1: 150, detail: "rib" });
    page.tint("yellow"); ring(page, 448, 260, { kind: "round", n: 8, r0: 26, r1: 84 });
    page.tint("red"); page.shape(ellipse(448, 260, 30), 6);
    page.tint("skyDeep"); [[160, 180, 1], [736, 180, -1]].forEach(([x, y, s]) => { [0, 1, 2].forEach((i) => page.shape(ellipse(x + s * (i - 1) * 46, y + (i % 2 ? -26 : 0), 36), 6)); page.shape(`M${x - 100} ${y + 16}H${x + 100}C${x + 100} ${y + 56} ${x - 100} ${y + 56} ${x - 100} ${y + 16}Z`, 6); });
  } },
  { title: "방패연", set: "dancheong", level: "normal", draw(page) {
    sheet(page, "sky");
    page.tint("paper"); [[150, 160], [770, 240], [130, 980], [760, 1060]].forEach(([x, y]) => { [[-56, 6, 44], [0, -24, 56], [58, 4, 44]].forEach(([u, v, r]) => page.shape(ellipse(x + u, y + v, r), 6)); page.shape(`M${x - 130} ${y + 22}H${x + 130}C${x + 130} ${y + 66} ${x - 130} ${y + 66} ${x - 130} ${y + 22}Z`, 6); });
    page.line("M448 520C430 760 520 900 480 1210", 6);
    page.tint("blue"); page.shape(rect(178, 170, 540, 700), 8);
    page.tint("cream"); page.shape(rect(210, 202, 476, 636), 6);
    page.line("M178 170L718 870M718 170L178 870M448 170V870M178 520H718", 6);
    page.tint("navy"); page.shape(ellipse(448, 520, 176), 8);
    page.tint("cream"); page.shape(ellipse(448, 520, 140), 6);
    // 삼태극
    page.tint(["red", "blue", "sun"]); page.inside(ellipse(448, 520, 140), () => {
      for (let i = 0; i < 3; i++) {
        const a = UP + i * TAU / 3;
        const m = facing(448, 520, a);
        page.line(trace(m, [["M", 0, 0], ["C", 20, -70, 100, -70, 140, 0]]), 7);
      }
    }, 7);
    page.tint("cream");
    [[178, 170, 0], [718, 170, 1], [718, 870, 2], [178, 870, 3]].forEach(([x, y, k]) => page.inside(rect(k === 0 || k === 3 ? 178 : 578, k < 2 ? 170 : 730, 140, 140), () => [130, 92, 54].forEach((r, i) => { page.tint(["teal", "sun", "red"][i]); page.shape(ellipse(x, y, r), 6); }), 6));
    page.tint("blush"); page.shape("M448 214C486 214 510 246 510 276C510 306 486 330 448 330C410 330 386 306 386 276C386 246 410 214 448 214Z", 6);
    flower(page, 448, 272, 48, { petals: 5, layers: 1, heart: 0.34, width: 6, tints: ["rose", "rose", "sun"] });
    flower(page, 448, 776, 60, { petals: 8, layers: 1, heart: 0.3, width: 6, tints: ["coral", "coral", "sun"] });
    [[200, 1], [696, -1]].forEach(([x, s]) => tinted(page, s > 0 ? "red" : "teal", () => page.shape(smooth([[x - 16, 872], [x - 16 + s * 30, 960], [x - 16 - s * 24, 1060], [x + s * 10, 1160], [x + 20 - s * 16, 1060], [x + 20 + s * 30, 960], [x + 16, 872]]), 6)));
  } },
  { title: "구름과 매화 항아리", set: "sea", level: "normal", draw(page) {
    sheet(page, ["blush", "cream"]);
    page.tint(["wood", "tan"]); page.shape(rect(-10, 1010, 916, 210), 7);
    page.line("M-10 1060H906", 6);
    for (let i = 1; i < 6; i++) page.line(`M${i * 150} 0V1010`, 5);
    const body = "M340 150H556C552 210 560 236 610 262C740 330 790 440 760 580C726 740 620 860 598 1000C594 1050 604 1070 612 1090H284C292 1070 302 1050 298 1000C276 860 170 740 136 580C106 440 156 330 286 262C336 236 344 210 340 150Z";
    page.tint((x, y) => { const v = y - 28 * (1 - ((x - 448) / 368) ** 2); return v > 1020 || (v > 770 && v < 810) ? "skyDeep" : v > 300 && v < 340 ? "sky" : "paper"; }); page.inside(body, () => {
      [300, 340, 770, 810, 1020].forEach((y) => page.line(`M80 ${y}Q448 ${y + 56} 816 ${y}`, 6));
      for (let i = 0; i < 9; i++) { const x = 130 + i * 80; page.shape(poly([[x, 300 + 4], [x + 40, 338 + 8], [x + 80, 304]]).replace("Z", ""), 5); }
      const spots = [[260, 450], [448, 430], [636, 450], [350, 570], [546, 570], [448, 690], [230, 630], [666, 630], [310, 730], [586, 730]];
      spots.forEach(([x, y], i) => {
        if (i % 2) { page.tint("sky"); [[-30, 6, 24], [0, -10, 30], [32, 6, 24]].forEach(([u, v, r]) => page.shape(ellipse(x + u, y + v, r), 6)); page.shape(`M${x - 62} ${y + 12}H${x + 62}C${x + 62} ${y + 38} ${x - 62} ${y + 38} ${x - 62} ${y + 12}Z`, 5); return; }
        page.tint("cream"); page.shape(ellipse(x, y, 60), 6);
        flower(page, x, y, 46, { petals: 5, layers: 1, heart: 0.34, width: 6, tints: ["blue", "blue", "sun"] });
      });
      for (let i = 0; i < 11; i++) leaf(page, 208 + i * 48, 1036, UP, 190, 27, { width: 6, tint: i % 2 ? "blue" : "water" });
    }, 9);
    page.tint("sky"); page.shape(ellipse(448, 150, 124, 26), 8);
    page.tint("waterDeep"); page.shape(ellipse(448, 152, 92, 14), 5);
  } },
  { title: "복주머니", set: "dancheong", level: "normal", draw(page) {
    sheet(page, "cream");
    for (let row = 0; row < 8; row++) for (let c = 0; c < 7; c++) { const x = c * 150 + (row % 2 ? 75 : 0); const y = row * 172; page.tint("yellow"); page.shape(ellipse(x, y, 40), 5); page.tint("dusk"); page.shape(ellipse(x, y, 18), 5); }
    page.tint(["coral", "rose"]); page.inside("M300 380C260 300 230 240 250 180C300 210 330 190 350 160C380 200 420 200 448 160C476 200 516 200 546 160C566 190 596 210 646 180C666 240 636 300 596 380Z", () => [300, 350, 400, 448, 496, 546, 596].forEach((x) => page.line(`M${448 + (x - 448) * 1.5} 140L${448 + (x - 448) * 0.92} 400`, 6)), 8);
    const bag = "M300 400C180 480 100 640 130 800C160 980 300 1030 448 1030C596 1030 736 980 766 800C796 640 716 480 596 400Z";
    page.tint((x, y) => { const v = y - 40 * (1 - ((x - 448) / 348) ** 2); return v < 560 ? "rose" : v < 600 ? "sun" : v < 900 ? "red" : "blue"; }); page.inside(bag, () => {
      page.line("M100 560Q448 640 796 560M90 600Q448 680 806 600", 6);
      page.line("M90 900Q448 990 806 900", 6);
      page.tint("paper");
      for (let i = 0; i < 9; i++) page.shape(ellipse(150 + i * 75, 578 + Math.sin(i * Math.PI / 8) * 40 + 6, 10), 5);
      [[-0.5, 200], [Math.PI + 0.5, 200], [0.4, 190], [Math.PI - 0.4, 190]].forEach(([a, l]) => leaf(page, 448, 780, a, l + 60, 58, { veins: 2, width: 6, tint: ["leaf", "leafLight"] }));
      flower(page, 448, 780, 136, { petals: 10, layers: 3, heart: 0.2, tints: ["yellow", "cream", "sun"] });
      [[200, 760], [696, 760]].forEach(([x, y]) => flower(page, x, y, 50, { petals: 5, layers: 1, heart: 0.34, width: 6, tints: ["blush", "blush", "sun"] }));
      for (let i = 0; i < 9; i++) page.line(`M${180 + i * 68} 390L${120 + i * 82} 566`, 5);
    }, 8);
    page.tint("teal"); page.shape(rect(286, 372, 324, 46, 22), 8);
    [-1, 1].forEach((s) => {
      page.tint("sun");
      page.tube(`M${448 + s * 20} 396C${448 + s * 120} 300 ${448 + s * 230} 360 ${448 + s * 150} 430C${448 + s * 100} 470 ${448 + s * 40} 430 ${448 + s * 10} 400`, 13, 6);
      page.tube(`M${448 + s * 12} 410C${448 + s * 40} 470 ${448 + s * 70} 500 ${448 + s * 74} 560`, 13, 6);
      page.tint(["teal", "mint"]); page.inside(poly([[448 + s * 74 - 22, 566], [448 + s * 74 + 22, 566], [448 + s * 74 + 30, 650], [448 + s * 74 - 30, 650]]), () => [-10, 10].forEach((k) => page.line(`M${448 + s * 74 + k * 0.8} 560L${448 + s * 74 + k * 1.2} 660`, 5)), 6);
      page.tint("red"); page.shape(ellipse(448 + s * 74, 560, 20), 6);
    });
    page.tint("red"); page.shape(ellipse(448, 398, 27), 7);
  } }
];
