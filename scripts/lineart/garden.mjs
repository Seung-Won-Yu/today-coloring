// 펜화 정원: 화면 가득 가까이 들여다본 꽃과 풀.
import { W, H, createRandom, facing, poly, polar, rect } from "./kit.mjs";
import { TAU, bezier, body, circle, curve, lerp, line, mix, range, stroke, toPath, within } from "./ink.mjs";

const UP = -Math.PI / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };
const pickFrom = (list, i) => list[i % list.length];

// 가운데 선을 따라 휘는 잎. 잎맥이 칸을 나눈다.
export function leaf(page, from, to, width, { bend = 0.18, veins = 5, serrate = 0, line: weight = 4.6, tip = 0.42, tint = "leaf" } = {}) {
  const before = page.tint(tint);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const control = [from[0] + dx * 0.5 - dy * bend, from[1] + dy * 0.5 + dx * bend];
  const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * (1 - t) * t * control[k] + t * t * to[k]);
  const normal = (t) => {
    const [a, b] = [at(Math.max(0, t - 0.01)), at(Math.min(1, t + 0.01))];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  const half = (t) => width / 2 * Math.sin(Math.PI * t ** (tip + 0.38)) ** 0.86;
  const p = (t, s) => { const [x, y] = at(t); const [nx, ny] = normal(t); return [x + nx * half(t) * s, y + ny * half(t) * s]; };
  const count = Math.max(16, Math.round(Math.hypot(dx, dy) / 11));
  const edge = (s) => range(count + 1, (i, t) => p(t, s * (serrate && i > 1 && i < count - 1 ? 1 + (i % 2 ? serrate : -serrate * 0.4) : 1)));
  within(page, [...edge(1), ...edge(-1).reverse().slice(1, -1)], () => {
    line(page, range(14, (_, t) => at(t * 0.97)), weight * 0.9);
    range(veins, (i) => {
      const t = lerp(0.12, 0.74, i / Math.max(1, veins - 1));
      [1, -1].forEach((s) => line(page, bezier(at(t), p(t + 0.06, s * 0.4), p(t + 0.13, s * 0.8), p(Math.min(0.99, t + 0.2), s * 1.12)), weight * 0.74));
    });
  }, { width: weight, weight: 4 });
  page.tint(before);
}

// 물결치는 꽃잎 한 장. squash 는 비스듬히 볼 때 눌리는 정도.
function rufflePetal(page, [x, y], r0, r1, spread, angle, { squash = 1, ruffle = 0.05, waves = 5, seed = 0, veins = 3, width = 4.6 } = {}) {
  const at = (r, a) => [x + Math.cos(angle + a) * r, y + Math.sin(angle + a) * r * squash];
  const edge = (u) => r1 * (1 - 0.2 * u ** 4 + ruffle * Math.sin(u * waves * 2.1 + seed) + ruffle * 0.34 * Math.sin(u * waves * 4.3 + seed * 2.3));
  const side = (s) => bezier(at(r0, s * spread * 0.42), at(lerp(r0, r1, 0.4), s * spread * 0.66), at(lerp(r0, r1, 0.72), s * spread * 1.16), at(edge(s), s * spread), 9);
  const outline = [...side(-1), ...range(40, (_, t) => at(edge(t * 2 - 1), (t * 2 - 1) * spread)).slice(1), ...side(1).reverse().slice(1)];
  within(page, outline, () => range(veins, (i) => {
    const u = veins === 1 ? 0 : lerp(-0.56, 0.56, i / (veins - 1));
    stroke(page, bezier(at(r1 * 0.98, u * spread * 1.05), at(r1 * 0.86, u * spread), at(r1 * 0.78, u * spread * 0.92), at(r1 * (0.68 - (i % 2) * 0.06), u * spread * 0.86)), { from: 4, mid: 3, to: 0.6, peak: 0.1 });
  }), { width, weight: 4.4 });
}

function stamens(page, x, y, r, count, squash = 1) {
  page.tint("sun");
  range(count, (i) => {
    const a = i / count * TAU + 0.2; const q = r * (i % 2 ? 0.74 : 1);
    const end = [x + Math.cos(a) * q, y + Math.sin(a) * q * squash];
    line(page, [[x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3 * squash], end], 3.4);
    body(page, circle(...end, r * 0.13, 14), { width: 3.4, weight: 0 });
  });
  page.tint("yellow");
  body(page, circle(x, y, r * 0.34).map(([px, py]) => [px, y + (py - y) * squash]), { width: 4, weight: 1.6 });
}

function peony(page, x, y, r, { turn = 0, squash = 0.92, tints = ["blush", "pink", "blush", "pink", "rose"] } = {}) {
  const layers = [[1, 8, 0.5], [0.84, 8, 0.48], [0.68, 7, 0.54], [0.52, 6, 0.6], [0.38, 5, 0.72]];
  layers.forEach(([k, count, spread], row) => {
    page.tint(tints[row]);
    const center = [x, y - r * 0.05 * row];
    const order = range(count, (i) => i).sort((a, b) => Math.sin(turn + a / count * TAU + row * 0.4) - Math.sin(turn + b / count * TAU + row * 0.4));
    order.forEach((i) => rufflePetal(page, center, r * 0.08, r * k * (1 + 0.05 * Math.sin(i * 2.7 + row)), spread, turn + (i + (row % 2) / 2) / count * TAU + row * 0.12, { squash, ruffle: 0.05, waves: 3, seed: i * 1.9 + row * 3.1, veins: row < 3 ? 3 : 1, width: r > 150 ? 5 : 4.2 }));
  });
  stamens(page, x, y - r * 0.24, r * 0.17, 9, squash);
}

function bud(page, x, y, r, angle) {
  const m = facing(x, y, angle, r / 100);
  page.tint("rose");
  const half = (s) => bezier(m(-70, 0), m(-60, s * 78), m(40, s * 82), m(100, 0));
  body(page, [...half(1), ...half(-1).reverse().slice(1, -1)], { width: 4.6, weight: 4 });
  [[-1, 0.45], [1, 0.3]].forEach(([s, k]) => line(page, bezier(m(-60, s * 26), m(-10, s * 66 * k), m(50, s * 46 * k), m(98, 0)), 4));
  page.tint("leafDark");
  [-1, 0, 1].forEach((s) => body(page, [...bezier(m(-86, s * 6 - 10), m(-60, s * 60 - 22), m(-20, s * 74 - 12), m(16, s * 58), 7), ...bezier(m(16, s * 58), m(-24, s * 50 + 20), m(-60, s * 26 + 24), m(-86, s * 6 + 10), 7).slice(1)], { width: 4, weight: 2 }));
}

const stem = (page, points, width, tint = "leaf") => {
  page.tint(tint);
  const path = curve(points, false, 14);
  const side = (k) => path.map((point, i) => { const a = path[Math.max(0, i - 1)]; const b = path[Math.min(path.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const w = width * (typeof k === "number" ? k : 1); return [point[0] - (b[1] - a[1]) / l * w, point[1] + (b[0] - a[0]) / l * w]; });
  body(page, [...side(0.5), ...side(-0.5).reverse()], { width: 4.2, weight: 2.4 });
};

export const garden = [
  { title: "모란 세 송이", set: "blossom", level: "normal", draw(page) {
    sheet(page, "cream");
    // 뒤쪽 잎부터 화면을 채운다.
    [[[448, 380], [60, 40], 150, 0.12], [[500, 330], [470, -40], 140, -0.1], [[560, 380], [880, 110], 170, 0.14], [[640, 480], [940, 420], 150, -0.2], [[250, 640], [-40, 470], 150, 0.16], [[600, 700], [930, 610], 150, 0.12],
      [[300, 900], [-30, 740], 140, -0.12], [[420, 1010], [60, 1190], 170, 0.16], [[520, 1010], [440, 1260], 160, 0.1], [[680, 1000], [860, 1240], 160, -0.12], [[760, 860], [950, 1040], 130, 0.14], [[230, 980], [-40, 1010], 130, 0.1], [[560, 960], [650, 1250], 130, -0.1], [[330, 250], [230, -30], 130, 0.16], [[700, 260], [690, -30], 120, 0.1]]
      .forEach(([a, b, w, bend], i) => leaf(page, a, b, w, { bend, veins: 5, serrate: 0.05, tint: pickFrom([["leaf", "leafLight"], ["leafDark", "teal"], ["sage", "leaf"]], i) }));
    stem(page, [[760, 250], [770, 190], [800, 150]], 16);
    bud(page, 812, 128, 74, UP + 0.5);
    peony(page, 640, 830, 292, { turn: 0.5, tints: ["peach", "coral", "peach", "coral", "red"] });
    peony(page, 210, 800, 216, { turn: 1.4, tints: ["cream", "peach", "cream", "peach", "coral"] });
    peony(page, 390, 390, 318, { turn: 0.1 });
  } },
  { title: "고사리와 버섯", set: "forest", level: "normal", draw(page) {
    sheet(page, "mint");
    range(11, (i) => { page.tint(["mint", "foam", "mint", "foam", "mint", "cream", "foam", "cream", "yellow", "cream", "sun"][i]); page.shape(toPath(circle(470, 300, 860 - i * 72)), 4.2); });
    const frond = (from, to, bend, size, tint) => {
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const c = [from[0] + dx * 0.4 - dy * bend, from[1] + dy * 0.6 + dx * bend];
      const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * (1 - t) * t * c[k] + t * t * to[k]);
      const count = Math.round(Math.hypot(dx, dy) / (size * 0.29));
      const path = range(30, (_, t) => at(t));
      range(count, (i) => {
        const t = lerp(0.16, 0.95, i / (count - 1));
        const [a, b] = [at(t - 0.01), at(t + 0.01)];
        const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const length = size * Math.sin(Math.PI * lerp(0.36, 0.88, t)) ** 0.9;
        [-1, 1].forEach((s) => {
          const tip = polar(...at(t), length, angle + s * lerp(1.25, 0.7, t));
          leaf(page, at(t), tip, Math.min(size * 0.29, length * 0.42), { bend: -s * 0.12, veins: 0, line: 3.8, tip: 0.24, tint });
        });
      });
      const [near, end] = [at(0.97), at(1)];
      leaf(page, near, polar(...near, size * 0.42, Math.atan2(end[1] - near[1], end[0] - near[0])), size * 0.17, { bend: 0, veins: 0, line: 3.8, tint });
      stroke(page, path, { from: 13, mid: 9, to: 2, peak: 0.2 });
    };
    frond([200, 1000], [60, 150], 0.12, 190, "leafDark");
    frond([720, 1000], [850, 120], -0.12, 190, "leafDark");
    frond([450, 900], [520, 90], 0.1, 170, "leaf");
    frond([130, 1060], [-10, 620], 0.2, 130, "teal");
    frond([800, 1060], [930, 640], -0.2, 130, "teal");
    const mushroom = (x, y, s, lean = 0, tint = "red") => {
      page.tint("cream");
      const p = (u, v) => [x + (u + lean * (-v / 300) * 40) * s, y + v * s];
      body(page, [...bezier(p(-34, 0), p(-20, -80), p(-30, -160), p(-26, -240)), p(26, -240), ...bezier(p(26, -240), p(24, -160), p(26, -80), p(46, 0)), ...bezier(p(46, 0), p(20, 16), p(-16, 16), p(-34, 0)).slice(1, -1)], { width: 5, weight: 4 });
      range(2, (i) => stroke(page, bezier(p(-6 + i * 14, -20), p(-4 + i * 12, -70), p(-8 + i * 12, -120), p(-6 + i * 12, -150)), { mid: 4 }));
      body(page, [...bezier(p(-46, -176), p(-20, -156), p(24, -156), p(48, -176)), ...bezier(p(48, -176), p(40, -196), p(34, -210), p(28, -214)), p(-28, -214)], { width: 4.4, weight: 2 });
      // 갓 아래 주름
      page.tint(["tan", "sand"]);
      const under = [...bezier(p(-150, -236), p(-80, -196), p(80, -196), p(150, -236)), ...bezier(p(150, -236), p(80, -262), p(-80, -262), p(-150, -236)).slice(1, -1)];
      within(page, under, () => range(9, (i, t) => line(page, [p(lerp(-46, 46, t), -250), p(lerp(-150, 150, t), -196)], 3.6)), { width: 4.4, weight: 0 });
      const cap = [...bezier(p(-158, -236), p(-150, -350), p(-70, -410), p(0, -412)), ...bezier(p(0, -412), p(70, -410), p(150, -350), p(158, -236)).slice(1), ...bezier(p(158, -236), p(80, -268), p(-80, -268), p(-158, -236)).slice(1, -1)];
      page.tint(tint);
      within(page, cap, () => { page.tint("paper"); [[-88, -300, 24], [-30, -360, 30], [44, -312, 34], [104, -286, 18], [-24, -284, 15], [58, -384, 17], [-128, -262, 13]].forEach(([u, v, r]) => body(page, circle(...p(u, v), r * s).map(([a, b]) => [a, p(u, v)[1] + (b - p(u, v)[1]) * 0.78]), { width: 4, weight: 2 })); }, { width: 5.6, weight: 6 });
    };
    mushroom(640, 1070, 0.9, 0.5, "coral");
    mushroom(270, 1080, 0.76, -0.5, "orange");
    mushroom(452, 1130, 1.16, 0.1);
    mushroom(770, 1130, 0.5, 0.6, "orange");
    mushroom(140, 1140, 0.46, -0.6, "coral");
    // 이끼 언덕
    const random = createRandom(12);
    range(3, (row) => range(12, (i) => { page.tint(["leafLight", "leaf", "leafDark"][(row + i) % 3]); body(page, circle(i * 86 - 20 + row * 34, 1140 + row * 36, 50 + random() * 16), { width: 4.6, weight: 3 }); }));
  } },
  { title: "달밤의 매화", set: "night", level: "easy", draw(page) {
    sheet(page, "navy");
    page.tint("cream");
    body(page, circle(560, 400, 330), { width: 5.6, weight: 4 });
    // 달을 가르는 안개 띠
    [[250, 210, 1], [560, 640, -1], [120, 900, 1], [640, 1040, -1]].forEach(([x, y, s], i) => range(3, (k) => {
      page.tint(["dawn", "lilac", "night"][(i + k) % 3]);
      const [w, h] = [300 - k * 50, 23];
      const [cx, cy] = [x + s * k * 60, y + k * 46];
      body(page, [...range(16, (_, t) => polar(cx + w, cy, h, UP + t * Math.PI)), ...range(16, (_, t) => polar(cx - w, cy, h, -UP + t * Math.PI))], { width: 4.4, weight: i % 2 ? 2 : 2 });
    }));
    const random = createRandom(9);
    const branch = (points, from, to) => {
      page.tint("bark");
      const path = curve(points, false, 14);
      const width = (t) => lerp(from, to, t) * (1 + 0.16 * Math.sin(t * 21 + from) + 0.1 * Math.sin(t * 47));
      const side = (k) => path.map((point, i) => { const a = path[Math.max(0, i - 1)]; const b = path[Math.min(path.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const w = width(i / (path.length - 1)) * k; return [point[0] - (b[1] - a[1]) / l * w, point[1] + (b[0] - a[0]) / l * w]; });
      const [a, b] = [side(0.5), side(-0.5)];
      within(page, [...a, ...[...b].reverse()], () => {
        if (from < 40) return;
        range(4, (k) => { const u = lerp(-0.3, 0.3, k / 3); const s = side(u); const start = Math.floor(s.length * (0.04 + k * 0.17)); stroke(page, s.slice(start, start + Math.floor(s.length * 0.36)), { mid: 5 }); });
      }, { width: 5, weight: 5 });
    };
    branch([[610, 660], [690, 560], [760, 420], [850, 330]], 30, 10);
    branch([[330, 820], [250, 640], [230, 470], [150, 330]], 34, 10);
    branch([[470, 730], [520, 560], [490, 400], [560, 230]], 32, 10);
    branch([[-60, 1130], [120, 980], [280, 860], [470, 740], [640, 640], [800, 610], [960, 520]], 118, 26);
    const blossom = (x, y, r, a) => {
      page.tint(r > 85 ? "pink" : "blush");
      range(5, (i) => {
        const angle = a + i * TAU / 5;
        const m = facing(x, y, angle, r / 100);
        const shape = [...bezier(m(10, -12), m(30, -66), m(92, -62), m(98, -8)), ...bezier(m(98, -8), m(94, -2), m(94, 2), m(98, 8), 4).slice(1), ...bezier(m(98, 8), m(92, 62), m(30, 66), m(10, 12)).slice(1)];
        body(page, shape, { width: 4.6, weight: 3.4 });
      });
      range(10, (i) => { const angle = a + (i + 0.5) * TAU / 10; const end = polar(x, y, r * (i % 2 ? 0.44 : 0.54), angle); stroke(page, [polar(x, y, r * 0.12, angle), mix([x, y], end, 0.6), end], { from: 3, mid: 3, to: 3 }); page.ink(toPath(circle(...end, r * 0.05, 10))); });
      page.tint("yellow");
      body(page, circle(x, y, r * 0.15, 18), { width: 3.6, weight: 0 });
    };
    const small = (x, y, r, a) => {
      page.tint("rose");
      const m = facing(x, y, a, r / 100);
      body(page, [...bezier(m(-60, 0), m(-60, 70), m(60, 76), m(74, 0)), ...bezier(m(74, 0), m(60, -76), m(-60, -70), m(-60, 0)).slice(1, -1)], { width: 4.4, weight: 3 });
      line(page, bezier(m(74, 0), m(40, 30), m(0, 30), m(-40, 10)), 3.8);
      page.tint("plum");
      body(page, [...bezier(m(-86, 0), m(-80, 46), m(-40, 60), m(-16, 52)), ...bezier(m(-16, 52), m(-34, 20), m(-34, -20), m(-16, -52)).slice(1), ...bezier(m(-16, -52), m(-40, -60), m(-80, -46), m(-86, 0)).slice(1, -1)], { width: 4, weight: 2 });
    };
    [[150, 330, 34, -2], [186, 420, 30, -2.6], [850, 326, 34, -0.8], [560, 226, 36, -1.3], [806, 452, 28, 0.2], [232, 560, 28, -0.3], [520, 356, 28, -0.2], [900, 560, 34, -0.4]].forEach((item) => small(...item));
    [[250, 660, 74, 0.2], [706, 540, 82, 0.9], [494, 480, 84, 0.4], [410, 780, 98, 1.1], [610, 660, 92, 0], [190, 930, 104, 0.5], [780, 630, 78, 1.4], [320, 560, 58, 0.8], [40, 1070, 92, 0.1], [580, 330, 60, 1]].forEach(([x, y, r, a]) => blossom(x, y, r, a + random.between(-0.2, 0.2)));
    // 떨어진 꽃잎
    page.tint("pink");
    [[360, 1080, 0.6], [520, 960, 2.2], [700, 880, 1.1], [820, 1130, 2.8], [540, 1140, 0.1], [260, 1150, 1.7]].forEach(([x, y, a]) => { const m = facing(x, y, a, 0.5); body(page, [...bezier(m(-46, 0), m(-20, -52), m(46, -46), m(50, 0)), ...bezier(m(50, 0), m(46, 46), m(-20, 52), m(-46, 0)).slice(1, -1)], { width: 4.4, weight: 3 }); });
  } },
  { title: "양귀비 들판", set: "sunset", level: "normal", draw(page) {
    sheet(page, ["peach", "dusk"]);
    range(28, (i) => page.line(poly([polar(640, 250, 100, i * TAU / 28), polar(640, 250, 1300, i * TAU / 28)], false), 4.2));
    page.tint("cream");
    body(page, circle(640, 250, 146), { width: 4.4, weight: 0 });
    page.tint("sun");
    body(page, circle(640, 250, 108), { width: 5, weight: 4 });
    [[430, 40], [540, -30], [660, 30]].forEach(([y, tilt], i) => { page.tint(["mauve", "lilac", "sage"][i]); body(page, [...curve([[-60, y + tilt], [200, y - 34], [470, y + 26], [700, y - 30 - tilt], [960, y + 10]], false, 14), [960, H + 60], [-60, H + 60]], { width: 5, weight: i ? 0 : 0 }); });
    const random = createRandom(31);
    // 풀잎
    range(30, (i) => {
      const x = (i * 71) % 960 - 30; const h = random.between(240, 520); const lean = random.between(-120, 120);
      page.tint(["leaf", "leafDark", "leafLight"][i % 3]);
      body(page, [...bezier([x - 13, 1230], [x - 12, 1230 - h * 0.4], [x + lean * 0.4, 1230 - h * 0.8], [x + lean, 1230 - h], 14), ...bezier([x + lean, 1230 - h], [x + lean * 0.4 + 14, 1230 - h * 0.7], [x + 16, 1230 - h * 0.4], [x + 14, 1230], 14).slice(1)], { width: 4, weight: 2.4 });
    });
    const poppy = (x, y, r, a, root, tints = ["red", "coral"]) => {
      stem(page, [[x, y + r * 0.2], [lerp(x, root, 0.3) + 14, lerp(y, 1260, 0.4)], [root, 1270]], 13);
      const m = (angle) => a + angle;
      page.tint(tints[0]);
      rufflePetal(page, [x, y], r * 0.05, r * 1.02, 0.86, m(UP), { ruffle: 0.045, waves: 5, seed: x, veins: 5, squash: 0.86 });
      page.tint(tints[1]);
      rufflePetal(page, [x, y], r * 0.05, r * 0.98, 0.78, m(UP - 1.45), { ruffle: 0.045, waves: 5, seed: x + 2, veins: 4, squash: 0.9 });
      rufflePetal(page, [x, y], r * 0.05, r * 0.98, 0.78, m(UP + 1.45), { ruffle: 0.045, waves: 5, seed: x + 4, veins: 4, squash: 0.9 });
      rufflePetal(page, [x, y], r * 0.05, r * 0.9, 0.98, m(-UP), { ruffle: 0.045, waves: 5, seed: x + 6, veins: 5, squash: 0.76 });
      stamens(page, x, y - r * 0.02, r * 0.34, 16, 0.8);
      line(page, [[x - r * 0.1, y - r * 0.02], [x + r * 0.1, y - r * 0.02]], 3.4);
      line(page, [[x, y - r * 0.1], [x, y + r * 0.07]], 3.4);
    };
    const pod = (x, y, r, root) => {
      stem(page, [[x, y + r], [lerp(x, root, 0.4) - 12, lerp(y, 1260, 0.5)], [root, 1270]], 11);
      page.tint(["leafLight", "sage"]);
      const shape = [...bezier([x - r * 0.24, y + r], [x - r * 1.1, y + r * 0.5], [x - r * 0.9, y - r * 0.7], [x - r * 0.5, y - r * 0.8]), ...bezier([x + r * 0.5, y - r * 0.8], [x + r * 0.9, y - r * 0.7], [x + r * 1.1, y + r * 0.5], [x + r * 0.24, y + r])];
      within(page, shape, () => [-0.45, 0, 0.45].forEach((u) => line(page, bezier([x + u * r * 0.4, y + r], [x + u * r * 1.5, y + r * 0.4], [x + u * r * 1.4, y - r * 0.4], [x + u * r * 0.7, y - r]), 3.6)), { width: 4.4, weight: 3 });
      page.tint("tan");
      body(page, range(18, (i) => [x + Math.cos(i / 18 * TAU) * r * 0.86, y - r * 0.86 + Math.sin(i / 18 * TAU) * r * 0.24 * (i % 2 ? 1 : 1.3)]), { width: 4.2, weight: 1.6 });
    };
    pod(92, 610, 46, 160); pod(420, 500, 38, 440); pod(836, 700, 46, 800); pod(560, 850, 40, 600);
    poppy(270, 640, 158, 0.16, 300);
    poppy(664, 620, 176, -0.14, 640, ["rose", "pink"]);
    poppy(120, 890, 150, -0.2, 130, ["rose", "pink"]);
    poppy(800, 950, 166, 0.14, 780);
    poppy(440, 960, 204, 0.02, 450);
  } },
  { title: "보랏빛 등나무", set: "candy", level: "hard", draw(page) {
    sheet(page, "foam");
    // 등나무 뒤로 보이는 둥근 문
    const gate = [448, 640];
    range(4, (i) => { page.tint([["tan", "sand"], ["sand", "tan"], "wood", "peach"][i]); body(page, circle(...gate, 420 - i * 36), { width: 4.6, weight: i === 0 || i === 3 ? 3 : 0 }); });
    range(40, (i) => page.line(poly([polar(...gate, 348, i * TAU / 40), polar(...gate, 420, i * TAU / 40)], false), 4));
    range(3, (i) => { page.tint(["mint", "sage", "leaf"][i]); body(page, [...curve([[120, 760 + i * 70], [300, 720 + i * 80], [500, 780 + i * 66], [780, 730 + i * 76]], false, 12).filter(([x, y]) => Math.hypot(x - gate[0], y - gate[1]) < 312), ...range(20, (_, t) => polar(...gate, 311, lerp(0.35 + i * 0.22, Math.PI - 0.35 - i * 0.22, t)))], { width: 4.4, weight: 0 }); });
    page.tint(["mist", "stone"]);
    range(10, (i) => range(4, (k) => { const [x, y] = [i * 100 - (k % 2) * 50, 1080 + k * 40]; body(page, [[x, y], [x + 100, y], [x + 100, y + 40], [x, y + 40]], { width: 4.2, weight: 0 }); }));
    const floret = (x, y, r, a, tint) => {
      page.tint(tint);
      const m = facing(x, y, a, r / 40);
      body(page, [...bezier(m(-26, 0), m(-30, -46), m(16, -44), m(20, -4), 6), ...bezier(m(20, -4), m(18, 0), m(18, 0), m(20, 4), 6).slice(1), ...bezier(m(20, 4), m(16, 44), m(-30, 46), m(-26, 0), 6).slice(1, -1)], { width: 3.8, weight: 2.4 });
      page.tint(tint === "purple" ? "mauve" : "purple");
      body(page, [...bezier(m(-20, 0), m(-10, -20), m(20, -16), m(34, 0), 6), ...bezier(m(34, 0), m(20, 16), m(-10, 20), m(-20, 0), 6).slice(1, -1)], { width: 3.6, weight: 1.6 });
    };
    const cluster = (x, y, length, size, lean = 0) => {
      const rows = Math.round(length / (size * 0.94));
      stroke(page, range(10, (_, t) => [x + lean * t, y - 30 + (length + 30) * t]), { from: 6, mid: 5, to: 2 });
      range(rows, (row) => {
        const t = 1 - row / (rows - 1);
        const w = Math.sin(Math.PI * lerp(0.98, 0.3, t < 0.12 ? 0.6 : 1 - t)) * size * 1.7;
        const count = t > 0.86 ? 1 : t > 0.56 ? 2 : 3;
        range(count, (i) => {
          const u = count === 1 ? 0 : lerp(-1, 1, i / (count - 1));
          floret(x + lean * t + u * w * lerp(1, 0.4, t), y + length * t + (Math.abs(u) - 0.5) * size * 0.4, size * lerp(1, 0.84, t), -UP + u * -0.75, t > 0.6 ? "purple" : (row + i) % 2 ? "lilac" : "mauve");
        });
      });
    };
    const spray = (x, y, a, size, tint) => {
      const end = polar(x, y, size, a);
      range(5, (i) => [-1, 1].forEach((s) => { const p = mix([x, y], end, 0.12 + i * 0.19); leaf(page, p, polar(...p, size * lerp(0.46, 0.3, i / 4), a + s * 1.05), size * 0.19, { veins: 0, line: 4, bend: -s * 0.14, tint }); }));
      leaf(page, mix([x, y], end, 0.9), polar(x, y, size * 1.3, a), size * 0.17, { veins: 0, line: 4, tint });
      stroke(page, [[x, y], mix([x, y], end, 0.5), end], { from: 6, mid: 5, to: 2 });
    };
    // 옹이 진 굵은 줄기와 거기 감긴 가는 덩굴
    page.tint(["wood", "bark"]);
    const trunk = curve([[-60, 190], [160, 104], [400, 150], [640, 84], [960, 140]], false, 14);
    const thick = (i) => 34 + 7 * Math.sin(i * 0.5) + 4 * Math.sin(i * 1.3);
    within(page, [...trunk.map(([x, y], i) => [x, y - thick(i)]), ...trunk.map(([x, y], i) => [x, y + thick(i + 3)]).reverse()], () => range(3, (k) => line(page, trunk.map(([x, y], i) => [x, y + (k - 1) * 19 + Math.sin(i * 0.42 + k * 2) * 8]), 4)), { width: 5.4, weight: 5 });
    [70, 250, 440, 620, 800].forEach((x, k) => { const [, y] = trunk.find(([px]) => px >= x); stem(page, [[x - 30, y + 56], [x - 14, y + 20], [x + 16, y - 20], [x + 34, y - 58]], 20 + (k % 2) * 4, "bark"); });
    [[40, 200, 1.9, 190], [230, 190, 1.2, 200], [500, 190, 2, 190], [690, 170, 1.1, 200], [880, 180, 2.1, 190], [150, 70, -0.5, 200], [360, 90, -2.5, 180], [560, 70, -0.6, 190], [800, 70, -2.6, 190], [890, 60, -0.9, 160], [30, 60, -1.2, 150]].forEach((item, i) => spray(...item, ["leaf", "leafDark", "leafLight"][i % 3]));
    [[300, 250, 300, 52, 10], [590, 240, 330, 52, -8], [735, 250, 520, 58, 14], [160, 250, 560, 60, -12], [448, 230, 470, 58, 6], [878, 220, 360, 54, 6], [14, 230, 380, 54, 6]].forEach((item) => cluster(...item));
  } },
  { title: "수국과 나비", set: "sea", level: "hard", draw(page) {
    sheet(page, "foam");
    [[[300, 420], [-40, 160], 210, 0.14], [[420, 300], [330, -60], 190, -0.12], [[600, 300], [760, -60], 200, 0.12], [[720, 460], [960, 250], 190, -0.12], [[240, 640], [-50, 640], 200, -0.12], [[300, 900], [-20, 1130], 230, 0.12], [[440, 1000], [330, 1270], 210, 0.1], [[620, 1000], [600, 1270], 200, -0.1], [[740, 940], [930, 1230], 210, -0.12], [[780, 700], [970, 620], 170, 0.12]].forEach(([a, b, w, bend], i) => leaf(page, a, b, w, { bend, veins: 7, serrate: 0.07, line: 5, tint: pickFrom([["leaf", "leafDark"], ["leafDark", "teal"], ["leafLight", "leaf"]], i) }));
    const random = createRandom(55);
    const floret = (x, y, r, a, tint) => {
      page.tint(tint);
      range(4, (i) => {
        const m = facing(x, y, a + i * TAU / 4, r / 100);
        body(page, [...bezier(m(6, 0), m(20, -70), m(80, -74), m(98, -14), 9), ...bezier(m(98, -14), m(108, 10), m(80, 74), m(6, 0), 9).slice(1, -1)], { width: 4, weight: 2.4 });
        if (r > 44) stroke(page, [m(24, 0), m(50, -2), m(72, -4)], { from: 3, mid: 2.6, to: 0.6 });
      });
      page.tint("yellow");
      body(page, circle(x, y, r * 0.15, 14), { width: 3.6, weight: 0 });
    };
    const head = (x, y, r, size, tints) => {
      page.tint("navy");
      body(page, circle(x, y, r), { width: 4, weight: 0 });
      const count = Math.round((r / size) ** 2 * 1.95);
      range(count, (i) => { const k = Math.sqrt((count - i - 0.5) / count); const a = i * 2.39996; floret(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * 0.94, size * lerp(1.12, 0.92, k), a * 1.7 + random.between(-0.3, 0.3), tints[i * 7 % 5 % tints.length]); });
    };
    head(620, 820, 220, 56, ["lilac", "mauve", "blush"]);
    head(190, 810, 176, 52, ["pink", "blush", "lilac"]);
    head(450, 440, 256, 58, ["skyDeep", "blue", "sky"]);
    // 나비 한 마리
    const wing = (cx, cy, s, flip) => {
      const m = (u, v) => { const [c, q] = [Math.cos(-0.5), Math.sin(-0.5)]; const [a, b] = [u * flip, v]; return [cx + (a * c - b * q) * s, cy + (a * q + b * c) * s]; };
      const lower = [...bezier(m(4, 6), m(60, 0), m(128, 60), m(96, 110)), ...bezier(m(96, 110), m(70, 142), m(20, 90), m(4, 26)).slice(1)];
      const upper = [...bezier(m(4, 0), m(30, -90), m(130, -132), m(162, -96)), ...bezier(m(162, -96), m(176, -40), m(110, 20), m(4, 8)).slice(1)];
      page.tint(["yellow", "sun"]);
      within(page, lower, () => { [0.3, 0.62].forEach((k) => line(page, bezier(m(4, 14), m(40, 30 + k * 20), m(70, 60 + k * 30), m(130 - k * 90, 90 + k * 60)), 3.8)); body(page, circle(...m(78, 86), 13 * s), { width: 3.6, weight: 0 }); }, { width: 4.6, weight: 3 });
      page.tint(["orange", "sun"]);
      within(page, upper, () => { [0.2, 0.5, 0.8].forEach((k) => line(page, bezier(m(4, 2), m(50, -40 + k * 20), m(90, -70 + k * 50), m(180, -130 + k * 130)), 3.8)); line(page, bezier(m(110, -140), m(130, -90), m(130, -40), m(100, 30)), 3.8); }, { width: 4.6, weight: 3 });
    };
    const [bx, by] = [716, 226];
    wing(bx, by, 0.98, -1);
    wing(bx, by, 0.98, 1);
    page.tint("cocoa");
    body(page, range(28, (i) => { const a = i / 28 * TAU; const [u, v] = [Math.cos(a) * 11, Math.sin(a) * 52 + 14]; return [bx + u * 0.88 + v * 0.48, by - u * 0.48 + v * 0.88]; }), { width: 4.4, weight: 3 });
    [-1, 1].forEach((s) => stroke(page, bezier([bx - 18, by - 32], [bx - 34 + s * 4, by - 70], [bx - 34 + s * 22, by - 100], [bx - 24 + s * 38, by - 112]), { from: 3.4, mid: 3.4, to: 4 }));
  } }
];
