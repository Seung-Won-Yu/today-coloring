// 겹겹 풍경: 화면을 꽉 채운 결로 그린 풍경.
import { W, H, createRandom, facing, poly, polar, rect } from "./kit.mjs";
import { TAU, accent, bezier, body, circle, contours, createNoise, curve, lerp, line, mix, range, stroke, toPath, within } from "./ink.mjs";

const UP = -Math.PI / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };

// 왼쪽에서 오른쪽으로 이어진 능선 아래를 모두 채운 면
const ground = (ridge) => [...ridge, [W + 40, H + 40], [-40, H + 40]];
const ridgeOf = (points) => curve(points, false, 12);
const heightAt = (ridge, x) => {
  const i = Math.max(1, ridge.findIndex(([px]) => px >= x));
  const [a, b] = [ridge[i - 1], ridge[i]];
  return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0] || 1));
};

function moon(page, x, y, r, rings = 3, tints = ["cream", "yellow"]) {
  page.tint(tints[0]);
  range(rings, (i) => body(page, circle(x, y, r + (rings - i) * r * 0.32), { width: 4, weight: 0 }));
  page.tint(tints[1]);
  body(page, circle(x, y, r), { width: 5, weight: 4 });
}

// 끝이 말린 구름. 아래는 평평하고 위로 고리가 겹친다.
function scrollCloud(page, x, y, s, flip = 1) {
  const p = (u, v) => [x + u * s * flip, y + v * s];
  const outline = [
    ...bezier(p(-190, 40), p(-236, 40), p(-236, -14), p(-190, -14)), ...bezier(p(-190, -14), p(-190, -70), p(-104, -84), p(-84, -36)),
    ...bezier(p(-84, -36), p(-70, -118), p(56, -118), p(64, -36)), ...bezier(p(64, -36), p(92, -78), p(160, -60), p(156, -8)),
    ...bezier(p(156, -8), p(214, -10), p(216, 40), p(170, 40))
  ];
  page.tint(["paper", "mist"]);
  body(page, outline, { width: 5, weight: 4 });
  const spiral = (cx, cy, r, turns, start) => line(page, range(40, (_, t) => { const a = start + t * turns * TAU; const q = r * (1 - t * 0.86); return p(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }), 4);
  spiral(-10, -34, 50, 1.25, Math.PI * 0.9);
  spiral(-150, 0, 28, 1.1, Math.PI);
  spiral(118, -8, 30, 1.1, -0.2);
}

function pine(page, x, y, h, rows = 5, tints = ["pine", "leafDark"]) {
  page.tint("bark");
  body(page, [[x - h * 0.03, y], [x - h * 0.03, y - h * 0.2], [x + h * 0.03, y - h * 0.2], [x + h * 0.03, y]], { width: 3.6, weight: 0 });
  range(rows, (i) => {
    page.tint(tints[i % 2]);
    const t = i / rows;
    const w = h * lerp(0.3, 0.09, t);
    const base = y - h * (0.1 + t * 0.68);
    const top = base - h * 0.32;
    const left = bezier([x, top], [x - w * 0.24, lerp(top, base, 0.5)], [x - w * 0.6, lerp(top, base, 0.8)], [x - w, base], 7);
    const right = left.map(([px, py]) => [2 * x - px, py]).reverse();
    const hem = range(7, (_, k) => [lerp(x - w, x + w, k), base + Math.sin(k * Math.PI) * h * 0.03 + (Math.round(k * 6) % 2 ? -h * 0.026 : h * 0.012)]);
    body(page, [...left, ...hem.slice(1, -1), ...right], { width: 3.6, weight: 2.6 });
  });
}

function cypress(page, x, y, h, w) {
  const side = (s) => range(26, (_, t) => [x + s * w * Math.sin(Math.PI * Math.min(1, t ** 0.62)) * (1 + 0.16 * Math.sin(t * 19 + s)) * 0.5 + Math.sin(t * 5) * w * 0.08, y - h * t]);
  const [left, right] = [side(-1), side(1)];
  page.tint(["pine", "leafDark"]);
  within(page, [...left, ...right.reverse()], () => range(5, (k) => {
    const u = (k - 2) / 2.6;
    line(page, range(24, (_, t) => [x + u * w * 0.5 * Math.sin(Math.PI * Math.min(1, t ** 0.62)) + Math.sin(t * 13 + k) * w * 0.05 + Math.sin(t * 5) * w * 0.08, y - h * t * 0.97]), 3.6);
  }), { width: 5.4, weight: 4 });
}

function house(page, x, y, w, h, { roof = 0.62, windows = 2, tints = ["cream", "brick"] } = {}) {
  page.tint(tints[0]);
  body(page, [[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y]], { width: 4, weight: 2 });
  page.tint(tints[1]);
  body(page, [[x - w * 0.6, y - h], [x - w * 0.32, y - h - w * roof], [x + w * 0.32, y - h - w * roof], [x + w * 0.6, y - h]], { width: 4, weight: 2 });
  page.tint("sun");
  range(windows, (i) => {
    const cx = x + (windows === 1 ? 0 : lerp(-0.24, 0.24, i / (windows - 1))) * w;
    body(page, [[cx - w * 0.09, y - h * 0.3], [cx - w * 0.09, y - h * 0.68], [cx + w * 0.09, y - h * 0.68], [cx + w * 0.09, y - h * 0.3]], { width: 3.4, weight: 0 });
  });
}

export const vistas = [
  { title: "별이 소용돌이치는 밤", set: "night", level: "normal", draw(page) {
    // 하늘의 띠는 높이를 따라 짙었다 옅었다 한다.
    sheet(page, (x, y) => { const band = Math.floor((flow(x, y) + 5) / 0.41) % 8; return ["navy", "night", "blue", "dawn"][band < 4 ? band : 7 - band]; });
    // 소용돌이 몇 개가 만드는 흐름의 등고선. 하늘 전체가 이어진 띠로 채워진다.
    const eddies = [[300, 330, 150, 1], [600, 250, 104, -0.8], [820, 470, 90, 0.7], [90, 610, 100, -0.7]];
    const stars = [[122, 126, 46], [470, 92, 34], [798, 150, 62], [560, 480, 38], [330, 610, 30], [742, 640, 30]];
    const noise = createNoise(createRandom(5));
    const flow = (x, y) => {
      let value = y * 0.0105 + noise(x / 260, y / 200) * 0.55 + Math.sin(x / 210 + y / 420) * 0.5;
      eddies.forEach(([cx, cy, r, power]) => { value += power * 3.6 * Math.exp(-(((x - cx) / r) ** 2 + ((y - cy) / r) ** 2) / 1.7); });
      return value;
    };
    contours(flow, range(44, (i) => -5 + i * 0.41), { y1: 860, step: 8 }).flat().forEach(({ points, isClosed }) => {
      if (points.length < 9) return;
      page.line(toPath(points, isClosed), 4.2);
    });
    stars.forEach(([x, y, r]) => {
      [2.2, 1.7, 1.25].forEach((k, i) => { page.tint(["skyDeep", "sky", "yellow"][i]); body(page, circle(x, y, r * k), { width: 4, weight: 0 }); });
      page.tint(r > 60 ? "paper" : "sun");
      body(page, range(16, (i) => polar(x, y, r * (i % 2 ? 0.44 : 0.92), UP + i * TAU / 16)), { width: 4, weight: 2 });
    });
    const far = ridgeOf([[-60, 800], [120, 742], [300, 800], [470, 730], [660, 790], [800, 724], [960, 770]]);
    page.tint(["skyDeep", "dawn", "blue"]);
    within(page, ground(far), () => range(9, (i) => line(page, ridgeOf([[-60, 840 + i * 34], [160, 776 + i * 36], [340, 832 + i * 32], [520, 764 + i * 36], [700, 822 + i * 32], [960, 800 + i * 36]]), 3.8)), { width: 6, weight: 0 });
    const near = ridgeOf([[-60, 950], [160, 908], [400, 960], [650, 900], [960, 950]]);
    page.tint("leafDark");
    body(page, ground(near), { width: 6, weight: 0 });
    [[330, 996, 92, 66], [452, 972, 78, 74], [566, 1000, 96, 62], [690, 976, 82, 70], [806, 1004, 90, 66]].forEach(([x, y, w, h], i) => house(page, x, y, w, h, { windows: 1 + i % 2 + 1, tints: [i % 2 ? "cream" : "peach", ["orange", "brick", "plum"][i % 3]] }));
    // 뾰족한 첨탑
    page.tint("cream");
    body(page, [[606, 960], [606, 860], [650, 860], [650, 960]], { width: 4, weight: 2 });
    page.tint("plum");
    body(page, [[598, 860], [628, 730], [658, 860]], { width: 4, weight: 2 });
    page.tint("sun");
    body(page, circle(628, 896, 11), { width: 3.4, weight: 0 });
    const front = ridgeOf([[-60, 1030], [200, 1064], [460, 1016], [700, 1060], [960, 1010]]);
    page.tint(["leafLight", "yellow", "leaf"]);
    within(page, ground(front), () => range(12, (i) => line(page, ridgeOf([[lerp(-900, 1500, i / 11), 1260], [lerp(-300, 1100, i / 11), 1120], [lerp(120, 760, i / 11), 1000]]), 4)), { width: 6, weight: 0 });
    cypress(page, 150, 1240, 900, 190);
    cypress(page, 262, 1250, 470, 118);
  } },
  { title: "달과 큰 파도", set: "sea", level: "normal", draw(page) {
    sheet(page, "skyDeep");
    range(15, (i) => { page.tint(["skyDeep", "sky"][i % 2]); if (i > 7) page.tint(["peach", "cream"][i % 2]); page.shape(toPath(circle(600, 330, 1080 - i * 66)), 4.2); });
    moon(page, 600, 330, 118, 1, ["dusk", "red"]);
    scrollCloud(page, 236, 196, 0.98);
    scrollCloud(page, 760, 96, 0.7, -1);
    // 파도 한 자락: 등이 둥글게 솟아 앞으로 말리고, 안쪽은 물살이 결을 이룬다.
    const wave = (x, y, s, flip = 1) => {
      const p = (u, v) => [x + u * s * flip, y + v * s];
      const back = [...bezier(p(-560, 330), p(-330, 300), p(-250, -40), p(-20, -120)), ...bezier(p(-20, -120), p(110, -164), p(230, -110), p(246, -4)).slice(1)];
      const curl = [...bezier(p(246, -4), p(250, 40), p(206, 62), p(184, 34)), ...bezier(p(184, 34), p(196, -24), p(120, -60), p(62, -18)).slice(1), ...bezier(p(62, -18), p(-20, 50), p(40, 220), p(300, 330)).slice(1)];
      const shape = [...back, ...curl, p(460, 372), p(700, 380), p(700, 900), p(-560, 900)];
      page.tint(["waterDeep", "water", "blue", "navy"]);
      within(page, shape, () => {
        range(6, (i) => {
          const t = (i + 1) / 7;
          line(page, [...bezier(p(lerp(-560, 250, t), 420), p(lerp(-330, -10, t), 330), p(lerp(-250, 0, t), lerp(-40, 90, t)), p(lerp(-20, 66, t), lerp(-120, -20, t))), ...bezier(p(lerp(-20, 66, t), lerp(-120, -20, t)), p(lerp(110, 116, t), lerp(-164, -62, t)), p(lerp(230, 196, t), lerp(-110, -30, t)), p(lerp(246, 184, t), lerp(-4, 34, t))).slice(1)], 4);
        });
        range(3, (i) => line(page, bezier(p(-600, 470 + i * 70), p(-300, 400 + i * 70), p(0, 460 + i * 70), p(360, 400 + i * 70)), 4));
      }, { width: 6, weight: 5 });
      // 물마루에서 부서지는 거품. 크고 작은 둥근 거품이 말려 내려온다.
      const crest = [...back.slice(26), ...curl.slice(0, 9)];
      page.tint("foam");
      range(13, (i, t) => {
        const [cx, cy] = crest[Math.round(t * (crest.length - 1))];
        const r = s * (i % 2 ? 25 : 37) * lerp(0.7, 1.08, Math.sin(Math.PI * Math.min(1, t * 1.15) ** 1.2) ** 0.6);
        const outline = circle(cx, cy - r * 0.35, r, 30);
        body(page, outline, { width: 4.6, weight: 3 });
        if (i % 2 === 0) line(page, range(20, (_, k) => polar(cx, cy - r * 0.35, r * lerp(0.66, 0.16, k), (flip > 0 ? 2.6 : 0.5) + k * TAU * 0.95 * flip)), 3.8);
      });
      page.tint("paper");
      [[60, -222, 13], [132, -238, 19], [206, -212, 11], [268, -160, 15], [310, -92, 10]].forEach(([u, v, r]) => body(page, circle(...p(u, v), r * s), { width: 3.8, weight: 1.6 }));
    };
    wave(720, 640, 0.86, -1);
    wave(300, 760, 0.98);
    wave(790, 960, 0.92, -1);
    wave(330, 1100, 1.06);
  } },
  { title: "다랭이논", set: "autumn", level: "hard", draw(page) {
    sheet(page, ["peach", "cream"]);
    range(30, (i) => page.line(poly([polar(448, 236, 60, i * TAU / 30), polar(448, 236, 900, i * TAU / 30)], false), 4));
    moon(page, 448, 236, 92, 1, ["yellow", "sun"]);
    const far = ridgeOf([[-60, 330], [70, 250], [190, 322], [330, 208], [470, 330], [600, 240], [730, 316], [840, 222], [960, 300]]);
    page.tint("mauve");
    body(page, ground(far), { width: 5.4, weight: 0 });
    [[330, 208], [600, 240], [840, 222], [70, 250]].forEach(([x, y]) => [-1, 0, 1].forEach((k) => stroke(page, curve([[x + k * 10, y + 14], [x + k * 34, y + 60], [x + k * 40, y + 110]], false), { from: 4, mid: 4, to: 0.6 })));
    const middle = ridgeOf([[-60, 400], [130, 360], [300, 410], [520, 350], [720, 408], [960, 352]]);
    page.tint(["sage", "mint"]);
    within(page, ground(middle), () => range(4, (i) => line(page, ridgeOf([[-60, 440 + i * 40], [130, 396 + i * 42], [300, 448 + i * 38], [520, 392 + i * 42], [720, 446 + i * 38], [960, 392 + i * 42]]), 3.8)), { width: 5.4, weight: 0 });
    range(9, (i) => pine(page, 30 + i * 106 + (i % 2) * 18, 470 + (i % 3) * 12, 106 + (i % 3) * 22, 4));
    // 비탈을 깎아 만든 논두렁: 땅 높이의 등고선이 그대로 논이 된다.
    const top = ridgeOf([[-60, 500], [140, 470], [360, 520], [600, 470], [820, 512], [960, 480]]);
    const noise = createNoise(createRandom(23));
    const land = (x, y) => (y - 470) / 62 + noise(x / 330 + 3, y / 300) * 2.1 + Math.sin(x / 170 + y / 260) * 0.9 + (x / W - 0.5) * 1.4;
    page.tint(["leafLight", "yellow", "leaf", "sun"]);
    within(page, ground(top), () => {
      contours(land, range(26, (i) => -3 + i * 0.86), { y0: 440, step: 8 }).flat().forEach(({ points, isClosed }) => {
        if (points.length < 12) return;
        page.line(toPath(points, isClosed), 4.6);
        accent(page, points, 2.6, isClosed);
      });
    }, { width: 6, weight: 0 });
    // 논두렁마다 모를 낸 줄이 몇 포기씩
    range(46, (i) => {
      const [x, y] = [30 + (i * 137) % 840, 560 + (i * 211) % 610];
      const f = land(x, y) / 0.86;
      if (Math.abs(f - Math.floor(f) - 0.5) > 0.22) return;
      const s = lerp(0.7, 1.25, (y - 540) / 640);
      [-0.5, 0, 0.5].forEach((a) => stroke(page, bezier([x, y + 12 * s], [x + a * 6 * s, y], [x + a * 20 * s, y - 10 * s], [x + a * 40 * s, y - 16 * s + Math.abs(a) * 10 * s], 5), { from: 3, mid: 4.4, to: 0.6 }));
    });
    [[210, 720, 0.6], [716, 660, 0.52], [812, 1010, 0.82]].forEach(([x, y, s]) => {
      house(page, x, y, 150 * s, 74 * s, { roof: 0.4 });
      pine(page, x - 124 * s, y + 8, 210 * s, 5);
      pine(page, x + 130 * s, y + 4, 170 * s, 4);
    });
  } },
  { title: "사막의 별길", set: "sunset", level: "normal", draw(page) {
    sheet(page, ["navy", "night", "purple", "dawn"]);
    // 오래 열어 둔 사진기에 남은 별의 길
    const pole = [610, 300];
    const random = createRandom(41);
    range(17, (i) => {
      const r = 60 + i * 54;
      page.line(toPath(circle(...pole, r)), 4.2);
      const count = 5 + Math.floor(i * 1.1);
      const start = random() * TAU;
      range(count, (k) => { const a = start + k * TAU / count + random.between(-0.12, 0.12); page.line(poly([polar(...pole, r, a), polar(...pole, r + 54, a)], false), 4.2); });
    });
    page.tint("yellow");
    body(page, circle(...pole, 42), { width: 5, weight: 4 });
    const dune = (crest, foot, ripples, tints, width = 6) => {
      page.tint(tints);
      const ridge = ridgeOf(crest);
      within(page, ground(ridge), () => {
        // 칼날 같은 능선에서 그늘진 비탈이 갈라져 내려온다.
        const edge = curve(foot, false, 10);
        range(ripples, (i) => {
          const t = (i + 1) / ripples;
          line(page, edge.map(([x, y], k) => [x - t * 560 - Math.sin(k * 0.34 + i * 0.6) * 12, y + t * 130 + Math.sin(k * 0.24 + i) * 9]), 4);
        });
        line(page, edge, 6);
      }, { width, weight: 0 });
    };
    dune([[-60, 690], [160, 640], [330, 566], [520, 650], [740, 690], [960, 640]], [[330, 566], [360, 650], [300, 740], [350, 860], [280, 1000]], 5, ["mauve", "blush"]);
    dune([[-60, 800], [220, 770], [480, 720], [700, 612], [840, 690], [960, 720]], [[700, 612], [740, 700], [660, 800], [720, 920], [640, 1060]], 7, ["dusk", "peach", "coral"]);
    dune([[-60, 830], [130, 776], [330, 880], [600, 930], [960, 850]], [[130, 776], [190, 880], [110, 980], [180, 1100], [120, 1260]], 4, ["orange", "dusk"]);
    dune([[-60, 1090], [230, 1040], [520, 922], [760, 1010], [960, 1040]], [[520, 922], [580, 1010], [500, 1100], [560, 1180], [520, 1260]], 6, ["peach", "sand", "dusk"]);
    // 줄지어 가는 낙타 셋
    page.tint("bark");
    range(3, (i) => camel(page, 610 + i * 96, 1000 + i * 16, 0.62));
  } },
  { title: "기와지붕 마을", set: "dancheong", level: "hard", draw(page) {
    sheet(page, "skyDeep");
    range(9, (i) => { page.tint(["sky", "foam", "sky", "foam", "cream", "foam", "cream", "peach", "cream"][i]); page.shape(toPath(circle(220, 150, 640 - i * 66)), 4.2); });
    moon(page, 220, 150, 70, 1, ["yellow", "coral"]);
    const hill = ridgeOf([[-60, 330], [120, 250], [330, 300], [560, 170], [760, 260], [960, 190]]);
    page.tint(["sage", "leaf", "mint"]);
    within(page, ground(hill), () => range(5, (i) => line(page, ridgeOf([[-60, 372 + i * 40], [120, 292 + i * 40], [330, 342 + i * 40], [560, 214 + i * 42], [760, 302 + i * 40], [960, 232 + i * 42]]), 4)), { width: 6, weight: 0 });
    range(8, (i) => pine(page, 40 + i * 122, 390 - (i % 3) * 22, 150 + (i % 2) * 30, 4));
    const rows = [[470, 0.72, [120, 420, 730]], [620, 0.84, [-10, 300, 620, 930]], [790, 0.96, [150, 520, 880]], [980, 1.1, [-20, 380, 790]], [1200, 1.26, [170, 650]]];
    rows.forEach(([y, s, xs], row) => xs.forEach((x, i) => hanok(page, x, y, s, (row + i) % 3)));
  } },
  { title: "자작나무 숲", set: "autumn", level: "normal", draw(page) {
    sheet(page, "sky");
    range(12, (i) => { page.tint(i < 6 ? ["sky", "foam"][i % 2] : ["cream", "peach"][i % 2]); page.shape(toPath(circle(470, 360, 900 - i * 72)), 4.2); });
    moon(page, 470, 360, 84, 0, ["cream", "sun"]);
    [[560, 4.6], [700, 5], [860, 5.4]].forEach(([y, width], i) => {
      const ridge = ridgeOf([[-60, y + 40], [180, y - 30 + i * 20], [430, y + 50], [680, y - 20], [960, y + 40]]);
      page.tint([["mauve", "lilac"], ["orange", "dusk"], ["brick", "orange"]][i]);
      within(page, ground(ridge), () => range(3, (k) => line(page, ridge.map(([x, py]) => [x, py + 40 + k * 40 + Math.sin(x / 90 + k) * 8]), 3.8)), { width, weight: 0 });
    });
    const random = createRandom(77);
    // 뒤쪽 나무부터 앞쪽 나무까지
    [[250, 26, 800], [640, 28, 830], [520, 22, 780], [80, 48, 960], [380, 54, 1010], [770, 58, 1040], [600, 78, 1210], [190, 86, 1230], [880, 74, 1220]].forEach(([x, w, base]) => birch(page, x, w, base, random));
    // 흩날리는 잎
    range(26, (i) => {
      page.tint(["sun", "orange", "red"][i % 3]);
      const [x, y] = [random.between(20, W - 20), random.between(30, 1130)];
      leafShape(page, x, y, random() * TAU, random.between(30, 46));
    });
    const front = ridgeOf([[-60, 1130], [200, 1160], [460, 1120], [720, 1164], [960, 1128]]);
    page.tint("bark");
    body(page, ground(front), { width: 6, weight: 0 });
    range(24, (i) => { page.tint(["leaf", "sun", "leafDark"][i % 3]); const x = i * 40 - 10; const y = heightAt(front, x + 20); [-0.5, 0, 0.5].forEach((a) => blade(page, x, y + 26, UP + a, 78 + (i * 7 % 5) * 8)); });
  } }
];

function camel(page, x, y, s) {
  const p = (u, v) => [x + u * s, y + v * s];
  [[-34, 0], [-20, 6], [26, 0], [40, 6]].forEach(([u, v]) => body(page, [p(u, -40 + v), p(u + 2, 46 + v), p(u + 11, 46 + v), p(u + 12, -40 + v)], { width: 3.4, weight: 0 }));
  body(page, [...bezier(p(-52, -30), p(-60, -74), p(-22, -70), p(-10, -104), 6), ...bezier(p(-10, -104), p(6, -124), p(22, -104), p(30, -76), 6).slice(1), ...bezier(p(30, -76), p(60, -70), p(66, -108), p(72, -136), 6).slice(1), ...bezier(p(72, -136), p(84, -154), p(110, -146), p(116, -130), 6).slice(1), ...bezier(p(116, -130), p(104, -124), p(96, -124), p(92, -116), 6).slice(1), ...bezier(p(92, -116), p(90, -60), p(70, -30), p(46, -26), 6).slice(1)], { width: 4, weight: 2.4 });
}

// 기와집 한 채. 골골이 내려온 기와와 끝이 들린 처마.
function hanok(page, x, y, s, kind) {
  const p = (u, v) => [x + u * s, y + v * s];
  const wall = 74;
  page.tint("wood");
  body(page, [p(-150, 0), p(-150, -wall - 30), p(150, -wall - 30), p(150, 0)], { width: 4, weight: 0 });
  range(5, (i) => {
    const u = -150 + i * 60;
    if (kind === 1 && i === 2) { page.tint("wood"); body(page, [p(u + 6, 0), p(u + 6, -wall), p(u + 54, -wall), p(u + 54, 0)], { width: 4, weight: 0 }); line(page, [p(u + 30, 0), p(u + 30, -wall)], 3.6); return; }
    page.tint("cream");
    body(page, [p(u, 0), p(u, -wall), p(u + 60, -wall), p(u + 60, 0)], { width: 4, weight: 0 });
    page.tint((i + kind) % 2 ? "paper" : "tan");
    within(page, [p(u + 11, -14), p(u + 11, -wall + 12), p(u + 49, -wall + 12), p(u + 49, -14)], () => {
      if ((i + kind) % 2) { line(page, [p(u + 30, 0), p(u + 30, -wall)], 3.4); line(page, [p(u, -wall / 2), p(u + 60, -wall / 2)], 3.4); }
    }, { width: 3.4, weight: 0 });
  });
  const eave = (t) => p(lerp(-206, 206, t), -wall - 14 - Math.abs(t * 2 - 1) ** 2.6 * 34);
  const ridge = (t) => p(lerp(-128, 128, t), -wall - 128 - Math.abs(t * 2 - 1) ** 2.4 * 14);
  const n = 13;
  const roof = [...range(25, (_, t) => ridge(t)), ...bezier(ridge(1), p(142, -wall - 100), p(170, -wall - 66), eave(1)).slice(1), ...range(25, (_, t) => eave(1 - t)).slice(1), ...bezier(eave(0), p(-170, -wall - 66), p(-142, -wall - 100), ridge(0)).slice(1, -1)];
  page.tint([["slate", "stone"], ["waterDeep", "slate"], ["slate", "skyDeep"]][kind]);
  within(page, roof, () => range(n - 1, (i) => {
    const t = (i + 1) / n;
    const [a, b] = [ridge(t), eave(t)];
    const sag = p(lerp(-150, 150, t) + (t - 0.5) * 20, -wall - 70);
    line(page, bezier(a, mix(a, sag, 0.6), mix(sag, b, 0.4), b), 3.8);
  }), { width: 5, weight: 3.4 });
  // 처마 끝의 막새와 용마루
  page.tint("teal");
  range(n, (i) => body(page, circle(...eave((i + 0.5) / n), 11.5 * s, 14), { width: 3.4, weight: 0 }));
  page.tint("char");
  body(page, [...range(17, (_, t) => { const [u, v] = ridge(t); return [u, v - 16 * s]; }), ...range(17, (_, t) => { const [u, v] = ridge(1 - t); return [u, v + 5 * s]; })], { width: 4.4, weight: 2.6 });
}

function birch(page, x, w, base, random) {
  const lean = random.between(-24, 24);
  const at = (t) => [x + lean * Math.sin(t * 2.4) + Math.sin(t * 7 + x) * w * 0.1, lerp(base, -40, t)];
  const half = (t) => w / 2 * lerp(1.12, 0.62, t) * (1 + 0.24 * Math.max(0, 0.06 - t) / 0.06);
  const left = range(40, (_, t) => { const [cx, cy] = at(t); return [cx - half(t), cy]; });
  const right = range(40, (_, t) => { const [cx, cy] = at(t); return [cx + half(t), cy]; });
  page.tint("mist");
  if (w > 40) range(3, (i) => {
    const t = 0.42 + i * 0.17; const s = i % 2 ? 1 : -1; const [cx, cy] = at(t);
    const limb = curve([[cx, cy + 30], [cx + s * w * 1.1, cy - w * 0.9], [cx + s * w * 2.1, cy - w * 2.6]], false, 8);
    body(page, [...limb.map(([px, py], k) => [px - w * 0.12 * (1 - k / limb.length), py]), ...limb.map(([px, py], k) => [px + w * 0.12 * (1 - k / limb.length), py]).reverse()], { width: 3.8, weight: 2 });
  });
  page.tint(["paper", "mist"]);
  within(page, [...left, ...right.reverse()], () => {
    // 껍질에 가로로 난 눈금과 옹이
    const marks = Math.round(base / (w * 0.9 + 18));
    range(marks, (i) => {
      const t = (i + random.between(0.2, 0.8)) / marks; const [cx, cy] = at(t); const s = random() < 0.5 ? -1 : 1; const h = half(t);
      stroke(page, curve([[cx + s * h * 1.05, cy], [cx + s * h * 0.4, cy + 4], [cx - s * h * random.between(0, 0.5), cy - 2]], false, 5), { from: w * 0.13, mid: w * 0.12, to: 0.6, peak: 0.2 });
    });
    if (w > 40) range(3, (i) => { const [cx, cy] = at(0.16 + i * 0.27); line(page, [[cx - w, cy + 8], [cx - w * 0.2, cy + 16], [cx + w, cy + 4]], 3.8); });
    if (w > 50) range(2, (i) => { const [cx, cy] = at(0.3 + i * 0.3); page.tint("stone"); body(page, range(14, (k) => [cx + Math.cos(k / 14 * TAU) * w * 0.22, cy + Math.sin(k / 14 * TAU) * w * 0.13]), { width: 3.8, weight: 2 }); });
  }, { width: 5, weight: w * 0.07 });
}

function leafShape(page, x, y, angle, length) {
  const m = facing(x, y, angle, length / 40);
  const side = (s) => [...bezier(m(-18, 0), m(-8, s * 17), m(12, s * 15), m(24, 0), 5)];
  body(page, [...side(1), ...side(-1).reverse().slice(1, -1)], { width: 3.8, weight: 2 });
  stroke(page, [m(-30, 2), m(-18, 0), m(-4, -1), m(10, 0)], { from: 3, mid: 3.4, to: 0.6 });
}

function blade(page, x, y, angle, length) {
  const m = facing(x, y, angle, length / 100);
  const bend = Math.cos(angle) * 34;
  body(page, [...bezier(m(0, -9), m(40, -12), m(76, -6 + bend * 0.3), m(100, bend * 0.6), 7), ...bezier(m(100, bend * 0.6), m(70, 10 + bend * 0.2), m(40, 12), m(0, 9), 7).slice(1)], { width: 3.8, weight: 2 });
}
