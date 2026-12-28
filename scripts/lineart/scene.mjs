import { W, H, cloud, createRandom, ellipse, facing, flower, leaf, poly, polar, rect, ring, smooth, trace } from "./kit.mjs";

const TAU = Math.PI * 2;
const UP = -Math.PI / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };
const star = (x, y, r, n = 5, dent = 0.44, turn = 0) => poly(Array.from({ length: n * 2 }, (_, i) => polar(x, y, i % 2 ? r * dent : r, UP + turn + i * Math.PI / n)));

function fir(page, x, base, s, tiers = 4, tints = ["pine", "leafDark"]) {
  page.tint("bark");
  page.shape(rect(x - 13 * s, base - 34 * s, 26 * s, 40 * s), 6);
  for (let i = 0; i < tiers; i++) {
    page.tint(tints[i % 2]);
    const y = base - 26 * s - i * 62 * s;
    const w = (116 - i * 84 / tiers) * s;
    const h = 108 * s;
    page.shape(`M${x} ${y - h}C${x + w * 0.3} ${y - h * 0.5} ${x + w * 0.7} ${y - h * 0.14} ${x + w} ${y - 2}Q${x + w * 0.75} ${y + 16 * s} ${x + w * 0.5} ${y}Q${x + w * 0.25} ${y + 18 * s} ${x} ${y}Q${x - w * 0.25} ${y + 18 * s} ${x - w * 0.5} ${y}Q${x - w * 0.75} ${y + 16 * s} ${x - w} ${y - 2}C${x - w * 0.7} ${y - h * 0.14} ${x - w * 0.3} ${y - h * 0.5} ${x} ${y - h}Z`, 7);
  }
}

function snowflake(page, x, y, r) {
  page.tint("paper");
  // 작은 눈송이는 꽃잎이 너무 좁아 까맣게 뭉치므로 별 한 칸으로 그린다.
  if (r < 54) { page.shape(star(x, y, r, 6, 0.42), 6); return; }
  ring(page, x, y, { kind: "diamond", n: 6, r0: r * 0.2, r1: r, plump: 0.62, width: 6 });
  page.tint("sky");
  page.shape(poly(Array.from({ length: 6 }, (_, i) => polar(x, y, r * 0.3, i * TAU / 6))), 6);
}

function house(page, x, base, w, h, { roof = "tile", windows = 2, floors = 2, door = true, tall = 0.5, tints: [wall, tiles, leafDoor = "wood"] = ["cream", ["red", "orange"]] } = {}) {
  page.tint(wall);
  const top = base - h;
  page.shape(rect(x, top, w, h), 7);
  const eave = w * 0.09;
  const rh = w * tall;
  const roofShape = roof === "step"
    ? poly([[x, top], [x, top - rh * 0.3], [x + w * 0.17, top - rh * 0.3], [x + w * 0.17, top - rh * 0.65], [x + w * 0.34, top - rh * 0.65], [x + w * 0.34, top - rh], [x + w * 0.66, top - rh], [x + w * 0.66, top - rh * 0.65], [x + w * 0.83, top - rh * 0.65], [x + w * 0.83, top - rh * 0.3], [x + w, top - rh * 0.3], [x + w, top]])
    : poly([[x - eave, top], [x + w / 2, top - rh], [x + w + eave, top]]);
  page.tint(tiles);
  page.inside(roofShape, () => {
    if (roof === "tile") for (let r = 0; r * 34 < rh; r++) for (let k = -1; k < w / 38 + 2; k++) page.shape(ellipse(x - eave + k * 40 + (r % 2 ? 20 : 0), top - rh + 24 + r * 34 - 20, 20, 30), 5);
    if (roof === "line") for (let k = 1; k * 32 < rh; k++) page.line(`M${x - w} ${top - k * 32}H${x + w * 2}`, 5);
    if (roof === "step") page.shape(ellipse(x + w / 2, top - rh * 0.45, w * 0.13), 6);
  });
  const cw = w / windows;
  const floorHeight = h / floors;
  for (let f = 0; f < floors; f++) for (let c = 0; c < windows; c++) {
    if (door && f === floors - 1 && c === windows - 1) continue;
    const ww = cw * 0.5; const wh = floorHeight * 0.52;
    const wx = x + cw * c + (cw - ww) / 2; const wy = top + f * floorHeight + floorHeight * 0.22;
    page.tint("yellow");
    page.shape(rect(wx, wy, ww, wh, f % 2 ? 0 : 0), 6);
    page.line(`M${wx + ww / 2} ${wy}V${wy + wh}M${wx} ${wy + wh / 2}H${wx + ww}`, 5);
    page.tint("wood");
    page.shape(rect(wx - 6, wy + wh, ww + 12, 14), 5);
  }
  if (door) {
    const dw = cw * 0.54; const dh = floorHeight * 0.74;
    const dx = x + w - cw + (cw - dw) / 2;
    page.tint(leafDoor);
    page.shape(`M${dx} ${base}V${base - dh + dw / 2}A${dw / 2} ${dw / 2} 0 0 1 ${dx + dw} ${base - dh + dw / 2}V${base}Z`, 6);
    page.line(`M${dx} ${base - dh + dw / 2}H${dx + dw}`, 5);
  }
}

function hills(page, y, depth, phase, tint, step = 0.8) {
  page.tint(tint);
  page.shape(smooth(Array.from({ length: 9 }, (_, k) => [-60 + k * 128, y + Math.sin(phase + k * step) * depth]), false) + `L${W + 60} ${H + 60}L-60 ${H + 60}Z`, 7);
}

function balloon(page, x, y, r, stripes, pattern, tints) {
  const d = `M${x} ${y + r * 1.32}C${x - r * 0.34} ${y + r * 1.1} ${x - r} ${y + r * 0.62} ${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}C${x + r} ${y + r * 0.62} ${x + r * 0.34} ${y + r * 1.1} ${x} ${y + r * 1.32}Z`;
  page.line(poly([[x - r * 0.16, y + r * 1.2], [x - r * 0.14, y + r * 1.62]], false), 6);
  page.line(poly([[x + r * 0.16, y + r * 1.2], [x + r * 0.14, y + r * 1.62]], false), 6);
  page.tint(tints[0]);
  page.inside(d, () => {
    for (let i = 1; i < stripes; i++) {
      const k = Math.cos(i * Math.PI / stripes);
      page.line(`M${x} ${y - r}C${x + k * r * 1.14} ${y - r * 0.7} ${x + k * r * 1.14} ${y + r * 0.6} ${x + k * r * 0.2} ${y + r * 1.34}`, 6);
    }
    if (pattern) {
      page.tint(tints[1]);
      page.shape(`M${x - r * 1.1} ${y - r * 0.18}Q${x} ${y + r * 0.1} ${x + r * 1.1} ${y - r * 0.18}V${y + r * 0.26}Q${x} ${y + r * 0.56} ${x - r * 1.1} ${y + r * 0.26}Z`, 6);
      const n = 7;
      page.tint(tints[2]);
      for (let i = 0; i < n; i++) {
        const u = -0.86 + i * 1.72 / (n - 1);
        page.shape(star(x + u * r, y + r * (0.18 - u * u * 0.14), r * 0.135, 5, 0.5), 5);
      }
    }
  });
  page.tint("wood");
  page.shape(rect(x - r * 0.2, y + r * 1.6, r * 0.4, r * 0.3, r * 0.06), 7);
  page.line(`M${x - r * 0.2} ${y + r * 1.7}H${x + r * 0.2}`, 5);
}

function waves(page, from, r) {
  for (let row = 0; from + row * r * 0.5 < H + r; row++) for (let column = -1; column * r * 2 < W + r * 2; column++) {
    const x = column * r * 2 + (row % 2 ? r : 0);
    const y = from + row * r * 0.5 + r;
    [1, 0.7, 0.4].forEach((k, i) => { page.tint(["waterDeep", "water", "foam"][i]); page.shape(ellipse(x, y, r * k), i ? 5 : 7); });
  }
}

export const scenes = [
  { title: "겹겹이 산", set: "sea", level: "normal", draw(page) {
    sheet(page, "peach");
    page.tint("yellow"); page.shape(ellipse(620, 240, 176), 6);
    page.tint("coral"); page.shape(ellipse(620, 240, 118), 7);
    cloud(page, 190, 190, 250);
    cloud(page, 420, 90, 150);
    const range = (peaks, base, tints) => {
      page.tint(tints);
      page.shape("M-20 " + (H + 20) + "L" + peaks.map(([x, y]) => `${x} ${y}`).join("L") + `L${W + 20} ${H + 20}Z`, 7);
      peaks.forEach(([x, y], i) => {
        if (i % 2 === 0 || i === peaks.length - 1) return;
        const [lx, ly] = peaks[i - 1]; const [rx, ry] = peaks[i + 1];
        const k = 0.34;
        const a = [x + (lx - x) * k, y + (ly - y) * k]; const b = [x + (rx - x) * k, y + (ry - y) * k];
        page.tint("paper"); page.shape(poly([[x, y], b, [b[0] - (b[0] - x) * 0.5, b[1] - 8], [x + 4, b[1] + 26], [a[0] - (a[0] - x) * 0.5, a[1] - 8], a]), 6);
        page.line(poly([[x + 4, b[1] + 26], [x - 24, base]], false), 5);
      });
    };
    range([[-20, 560], [150, 330], [330, 560], [500, 380], [680, 600], [830, 400], [916, 520]], 720, ["lilac", "mauve"]);
    range([[-20, 640], [60, 560], [250, 780], [420, 560], [640, 800], [790, 620], [916, 760]], 900, ["skyDeep", "blue"]);
    hills(page, 860, 34, 0.4, "sage");
    [[70, 930, 0.62], [200, 960, 0.78], [760, 950, 0.8], [860, 930, 0.6]].forEach(([x, y, s]) => fir(page, x, y, s));
    hills(page, 1000, 30, 2.4, "leaf");
    [[330, 1090, 0.92], [560, 1100, 0.86], [450, 1140, 1.1]].forEach(([x, y, s]) => fir(page, x, y, s));
    hills(page, 1120, 22, 4.2, "leafLight");
  } },
  { title: "골목길 지붕들", set: "candy", level: "hard", draw(page) {
    sheet(page, "sky");
    page.tint("yellow"); page.shape(ellipse(700, 150, 84), 7);
    cloud(page, 200, 140, 240);
    cloud(page, 470, 240, 170);
    house(page, 30, 760, 190, 300, { roof: "line", floors: 3, door: false, tall: 0.7, tints: ["mint", ["slate", "stone"]] });
    house(page, 250, 760, 170, 380, { roof: "step", floors: 3, door: false, tall: 0.6, tints: ["blush", "coral", "wood"] });
    house(page, 450, 760, 200, 280, { roof: "tile", floors: 2, door: false, tall: 0.62, tints: ["cream", ["orange", "red"]] });
    house(page, 690, 760, 180, 360, { roof: "line", floors: 3, door: false, tall: 0.8, tints: ["lilac", ["plum", "purple"]] });
    house(page, -40, 1100, 250, 400, { roof: "tile", floors: 2, tall: 0.56, tints: ["peach", ["red", "brick"], "teal"] });
    house(page, 236, 1100, 200, 330, { roof: "line", floors: 2, tall: 0.66, tints: ["paper", ["blue", "skyDeep"], "red"] });
    house(page, 462, 1100, 214, 440, { roof: "step", floors: 3, tall: 0.5, tints: ["coral", "rose", "navy"] });
    house(page, 702, 1100, 236, 360, { roof: "tile", floors: 2, tall: 0.6, tints: ["cream", ["teal", "mint"], "wood"] });
    page.tint(["tan", "sand"]); page.shape(rect(-10, 1100, 916, 110), 7);
    page.line("M-10 1130H906", 6);
    for (let i = 0; i < 8; i++) page.line(`M${40 + i * 118} 1130L${10 + i * 124} 1210`, 5);
  } },
  { title: "등대와 파도", set: "sea", level: "normal", draw(page) {
    sheet(page, "night");
    page.tint("cream");
    [[0.12, 0.3], [Math.PI - 0.3, Math.PI - 0.12]].forEach(([a, b]) => page.shape(poly([[448, 254], polar(448, 254, 900, a), polar(448, 254, 900, b)]), 6));
    [[-0.3, -0.12], [Math.PI + 0.12, Math.PI + 0.3]].forEach(([a, b]) => page.shape(poly([[448, 254], polar(448, 254, 900, a), polar(448, 254, 900, b)]), 6));
    page.tint("yellow"); [[120, 90, 30], [280, 170, 22], [640, 80, 26], [170, 560, 24], [770, 540, 26]].forEach(([x, y, r]) => page.shape(star(x, y, r), 6));
    cloud(page, 190, 420, 230);
    cloud(page, 740, 400, 200);
    page.tint(["stone", "mist"]); page.shape("M120 1010C200 860 300 820 448 820C600 820 700 860 790 1010L790 1220H120Z", 7);
    page.line("M250 900C300 880 330 900 350 940M560 900C610 880 650 910 680 950", 6);
    page.tint(["red", "paper"]); page.inside(poly([[372, 330], [524, 330], [574, 850], [322, 850]]), () => [0, 1, 2, 3, 4].forEach((i) => page.line(poly([[280, 434 + i * 100], [620, 388 + i * 100]], false), 7)));
    page.tint("yellow"); [[448, 480], [448, 660]].forEach(([x, y]) => { page.shape(rect(x - 20, y - 32, 40, 64, 18), 6); });
    page.tint("wood"); page.shape("M412 850V790A36 36 0 0 1 484 790V850Z", 6);
    page.tint("slate"); page.shape(rect(340, 306, 216, 30, 6), 7);
    page.tint("sun"); page.shape(rect(394, 200, 108, 106), 7);
    page.line("M430 200V306M466 200V306", 6);
    page.tint("red"); page.shape("M380 202C400 130 430 118 448 118C466 118 496 130 516 202Z", 7);
    page.tint("sun"); page.shape(ellipse(448, 104, 15), 6);
    waves(page, 940, 112);
  } },
  { title: "하늘을 나는 열기구", set: "sunset", level: "normal", draw(page) {
    sheet(page, "peach");
    page.tint("yellow"); page.shape(ellipse(150, 190, 90), 6);
    page.tint("sun"); page.shape(ellipse(150, 190, 56), 6);
    cloud(page, 690, 610, 300);
    balloon(page, 470, 390, 270, 8, true, [["coral", "cream"], "blue", "yellow"]);
    cloud(page, 210, 560, 280);
    balloon(page, 760, 170, 96, 5, false, [["purple", "lilac"]]);
    balloon(page, 150, 760, 112, 6, false, [["teal", "yellow"]]);
    cloud(page, 820, 420, 200);
    hills(page, 1000, 36, 0.8, "sage");
    hills(page, 1080, 26, 3.2, "leafLight");
    [[90, 1090, 0.44], [170, 1110, 0.56], [650, 1100, 0.5], [740, 1120, 0.66], [830, 1100, 0.5]].forEach(([x, y, s]) => fir(page, x, y, s, 3));
    hills(page, 1150, 14, 5, "leaf");
  } },
  { title: "눈 내리는 전나무 숲", set: "night", level: "normal", redrawn: true, draw(page) {
    sheet(page, "dawn");
    [[110, 120, 54], [330, 70, 40], [560, 150, 60], [780, 90, 48], [220, 270, 44], [440, 300, 40], [730, 300, 52], [60, 380, 36], [640, 420, 34]].forEach(([x, y, r]) => snowflake(page, x, y, r));
    hills(page, 700, 26, 1, "blue");
    [[80, 780, 0.9], [240, 800, 1.05], [440, 790, 0.92], [640, 800, 1.1], [820, 790, 0.94]].forEach(([x, y, s]) => fir(page, x, y, s, 5, ["teal", "pine"]));
    hills(page, 830, 24, 3, "skyDeep");
    [[150, 1010, 1.3], [448, 1030, 1.5], [750, 1010, 1.32]].forEach(([x, y, s]) => fir(page, x, y, s, 5, ["teal", "pine"]));
    hills(page, 1040, 20, 5, "sky");
    house(page, 330, 1150, 170, 110, { roof: "line", floors: 1, tall: 0.5, tints: ["cream", ["red", "coral"], "wood"] });
    hills(page, 1140, 14, 1.6, "paper");
  } },
  { title: "우주 여행", set: "night", level: "normal", draw(page) {
    sheet(page, ["navy", "night"]);
    [640, 930, 1240].forEach((r) => page.line(ellipse(-60, 1300, r), 5));
    // 고리의 뒤쪽 → 행성 → 고리의 앞쪽 순서로 겹친다.
    const saturn = [560, 420];
    const tilt = facing(...saturn, -0.32);
    const arc = (rx, ry, from, to) => smooth(Array.from({ length: 33 }, (_, i) => { const a = from + (to - from) * i / 32; return tilt(Math.cos(a) * rx, Math.sin(a) * ry); }), false);
    page.tint(["sun", "yellow"]); page.shape(arc(330, 96, 0, TAU) + "Z", 7);
    page.line(arc(286, 80, 0, TAU) + "Z", 5);
    page.tint("night"); page.shape(arc(240, 62, 0, TAU) + "Z", 7);
    page.tint(["orange", "peach", "coral"]); page.inside(ellipse(...saturn, 190), () => [-110, -52, 6, 62, 118].forEach((v, i) => page.line(`M340 ${420 + v}Q560 ${420 + v + 54 - i * 6} 780 ${420 + v}`, 6)));
    page.tint(["sun", "yellow"]); page.shape(arc(330, 96, 0, Math.PI) + "L" + arc(240, 62, Math.PI, 0).slice(1) + "Z", 0);
    page.line(arc(330, 96, 0, Math.PI), 7);
    page.line(arc(286, 80, 0, Math.PI), 5);
    page.line(arc(240, 62, 0, Math.PI), 7);
    page.tint("mist"); page.inside(ellipse(180, 210, 112), () => [[150, 170, 30], [220, 230, 24], [150, 266, 20], [230, 150, 16]].forEach(([x, y, r]) => { page.tint("stone"); page.shape(ellipse(x, y, r), 6); }));
    page.tint(["teal", "mint"]); page.inside(ellipse(760, 860, 104), () => { page.line("M640 830C700 790 760 870 880 820M640 900C720 860 780 930 880 880", 6); });
    page.tint("rose"); page.shape(ellipse(120, 640, 58), 7);
    page.tint("blush"); page.shape(ellipse(120, 640, 34), 6);
    const m = facing(330, 860, -1.0, 1.15);
    page.tint("red");
    [-1, 1].forEach((side) => page.shape(trace(m, [["M", -70, side * 50], ["C", -130, side * 80, -150, side * 110, -160, side * 140], ["C", -90, side * 130, -20, side * 100, 10, side * 58], ["Z"]])));
    page.tint("orange"); page.shape(trace(m, [["M", -120, -34], ["C", -180, -40, -210, -10, -250, 0], ["C", -210, 10, -180, 40, -120, 34], ["Z"]]));
    page.tint("yellow"); page.shape(trace(m, [["M", -120, -18], ["C", -150, -20, -170, -6, -190, 0], ["C", -170, 6, -150, 20, -120, 18], ["Z"]]), 5);
    page.tint(["red", "paper"]); page.inside(trace(m, [["M", -120, -52], ["C", -40, -84, 120, -80, 210, 0], ["C", 120, 80, -40, 84, -120, 52], ["Z"]]), () => { page.line(trace(m, [["M", 118, -90], ["Q", 90, 0, 118, 90]]), 6); page.line(trace(m, [["M", -84, -90], ["Q", -100, 0, -84, 90]]), 6); });
    page.tint("blue"); page.shape(ellipse(...m(40, 0), 42), 7);
    page.tint("sky"); page.shape(ellipse(...m(40, 0), 26), 5);
    page.tint("yellow"); [[420, 90, 34], [820, 120, 40], [60, 440, 26], [262, 650, 26], [840, 640, 26], [580, 740, 34], [60, 850, 26], [560, 1070, 42], [74, 1130, 34], [800, 1090, 32], [400, 1140, 24], [300, 60, 20]].forEach(([x, y, r], i) => page.shape(star(x, y, r, i % 3 ? 5 : 4, i % 3 ? 0.46 : 0.36), 6));
  } },
  { title: "풍차 언덕", set: "forest", level: "hard", draw(page) {
    sheet(page, "sky");
    cloud(page, 170, 160, 260);
    cloud(page, 760, 330, 210);
    page.tint("yellow"); page.shape(ellipse(770, 130, 76), 7);
    hills(page, 780, 40, 1.4, "leafLight");
    page.tint(["tan", "sand", "cream"]); page.inside(poly([[366, 420], [530, 420], [586, 900], [310, 900]]), () => [500, 580, 660, 740, 820].forEach((y, i) => { page.line(`M280 ${y}H620`, 6); for (let k = 0; k < 5; k++) page.line(`M${300 + k * 76 + (i % 2 ? 36 : 0)} ${y}V${y + 80}`, 5); }));
    page.tint("wood"); page.shape("M410 900V800A38 38 0 0 1 486 800V900Z", 7);
    page.tint("yellow"); page.shape(rect(420, 600, 56, 70, 26), 6);
    page.tint("red"); page.shape("M350 424C356 330 400 296 448 296C496 296 540 330 546 424Z", 7);
    for (let i = 0; i < 4; i++) {
      const m = facing(448, 392, i * Math.PI / 2 + 0.38);
      page.tint(["paper", "blush"]); page.inside(poly([m(54, 6), m(330, 6), m(330, 92), m(54, 74)]), () => { [120, 190, 260].forEach((u) => page.line(poly([m(u, 0), m(u, 100)], false), 5)); page.line(poly([m(54, 44), m(330, 50)], false), 5); });
      page.tint("bark"); page.tube(poly([m(0, 0), m(340, 0)], false), 7, 6);
    }
    page.tint("sun"); page.shape(ellipse(448, 392, 27), 7);
    hills(page, 900, 22, 3.8, "leaf");
    [980, 1070].forEach((y, row) => { for (let i = 0; i < 8; i++) { const x = 50 + i * 118 + (row ? 40 : 0); page.tint("leafDark"); page.tube(`M${x} ${y}V${y + 200}`, 7, 6); leaf(page, x, y + 110, UP - 0.6, 86, 20, { width: 6, tint: "leafDark" }); leaf(page, x, y + 120, UP + 0.6, 86, 20, { width: 6, tint: "leafDark" }); flower(page, x, y, 46, { petals: row ? 7 : 6, layers: 1, heart: 0.36, width: 6, tints: [["coral", "coral", "sun"], ["paper", "paper", "sun"], ["purple", "purple", "yellow"]][(i + row) % 3] }); } });
  } },
  { title: "달밤의 구름", set: "night", level: "normal", draw(page) {
    sheet(page, ["night", "navy", "blue"]);
    [440, 560].forEach((r) => page.line(ellipse(470, 410, r), 5));
    const d = "M560 150A290 290 0 1 0 700 640A236 236 0 1 1 560 150Z";
    page.tint(["yellow", "cream", "sun"]); page.inside(d, () => {
      for (let i = 0; i < 16; i++) page.line(poly([[450, 410], polar(450, 410, 420, i * TAU / 16 + 0.1)], false), 5);
      page.line(ellipse(480, 410, 262), 6);
    }, 8);
    flower(page, 620, 400, 92, { petals: 8, layers: 2, heart: 0.28, kind: "lotus", tints: ["pink", "blush", "sun"] });
    page.tint("sun"); [[120, 120, 40], [760, 130, 46], [820, 420, 34], [90, 480, 30], [690, 250, 22], [300, 80, 26], [780, 640, 28]].forEach(([x, y, r]) => { page.shape(star(x, y, r), 6); });
    const swirl = (x, y, r, way) => {
      page.shape(ellipse(x, y, r), 7);
      page.line(smooth(Array.from({ length: 20 }, (_, i) => polar(x, y, r * (1 - i * 0.043), UP + way * i * 0.62)), false), 5);
    };
    for (let row = 0; row < 5; row++) for (let i = -1; i < 7; i++) {
      const r = 96 + ((i * 7 + row * 5) % 3) * 12;
      page.tint(["sky", "skyDeep", "foam", "lilac", "paper"][(i + 1 + row * 2) % 5]);
      swirl(20 + i * 160 + (row % 2 ? 80 : 0), 780 + row * 112, r, (i + row) % 2 ? 1 : -1);
    }
  } }
];
