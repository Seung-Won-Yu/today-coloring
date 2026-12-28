// 민화: 병풍과 청자에서 보던 옛 그림의 짜임을 빌려 새로 그린 도안.
import { W, H, createRandom, facing, poly, polar, rect, tinted } from "./kit.mjs";
import { TAU, bezier, body, circle, curve, lerp, line, mix, range, stroke, toPath, within } from "./ink.mjs";
import { leaf } from "./garden.mjs";

const UP = -Math.PI / 2;
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(0, 0, W, H), 1); };

// 영지 모양으로 말린 구름
function cloud(page, x, y, s, { flip = 1, tail = 1 } = {}) {
  const p = (u, v) => [x + u * s * flip, y + v * s];
  page.tint("cream");
  range(tail ? 3 : 0, (i) => body(page, [...bezier(p(30, 10 + i * 13), p(110, -6 + i * 18), p(170, 30 + i * 16), p(250 - i * 34, 6 + i * 22)), ...bezier(p(250 - i * 34, 6 + i * 22), p(180, 44 + i * 16), p(110, 18 + i * 18), p(30, 26 + i * 13)).slice(1, -1)], { width: 4, weight: 2 }));
  const lobe = (u, v, r, turn) => {
    page.tint(r === 40 ? "blush" : "paper");
    body(page, circle(...p(u, v), r * s, 30), { width: 4.6, weight: 3 });
    line(page, range(24, (_, t) => polar(...p(u, v), r * s * lerp(0.7, 0.14, t), (turn + t * TAU * 1.05) * flip + (flip < 0 ? Math.PI : 0))), 3.8);
  };
  lobe(-62, 22, 34, 2.6); lobe(62, 22, 34, 0.4); lobe(-34, -22, 38, 2.9); lobe(36, -22, 38, 0.2); lobe(0, 14, 40, 1.4);
}

// 겹겹의 비늘 물결
function waves(page, top, bottom, r) {
  for (let y = top, row = 0; y < bottom + r; y += r * 0.52, row++) {
    for (let x = -r + (row % 2) * r; x < W + r * 2; x += r * 2) [1, 0.72, 0.44].forEach((k, i) => { page.tint(["water", "foam", "waterDeep"][i]); body(page, circle(x, y + r, r * k, 40), { width: i ? 4 : 4.8, weight: i ? 0 : 2 }); });
  }
}

function pineTree(page, x, y, s, flip = 1) {
  const p = (u, v) => [x + u * s * flip, y + v * s];
  const trunk = (points, from, to) => {
    const path = curve(points.map(([u, v]) => p(u, v)), false, 12);
    const side = (k) => path.map((point, i) => { const a = path[Math.max(0, i - 1)]; const b = path[Math.min(path.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const w = lerp(from, to, i / path.length) * k * s; return [point[0] - (b[1] - a[1]) / l * w, point[1] + (b[0] - a[0]) / l * w]; });
    page.tint("red");
    within(page, [...side(0.5), ...side(-0.5).reverse()], () => path.forEach((point, i) => { if (i % 4 === 0) page.tint("coral"), body(page, circle(point[0] + (i % 8 ? 9 : -9) * s, point[1], 21 * s, 18), { width: 3.4, weight: 0 }); }), { width: 5, weight: 4 });
  };
  trunk([[0, -240], [70, -300], [130, -330]], 28, 14);
  trunk([[10, -330], [-60, -400], [-110, -420]], 26, 14);
  trunk([[0, 40], [30, -90], [-20, -210], [30, -330], [0, -470]], 58, 26);
  const needles = (u, v, r) => {
    const c = p(u, v);
    const n = 7;
    page.tint(["leafDark", "pine"]);
    const fan = range(33, (_, t) => polar(...c, r * s * (1 + 0.045 * Math.cos(t * n * TAU)), Math.PI + t * Math.PI));
    within(page, [...fan, ...bezier([c[0] + r * s, c[1]], [c[0] + r * s * 0.6, c[1] + r * s * 0.34], [c[0] - r * s * 0.6, c[1] + r * s * 0.34], [c[0] - r * s, c[1]]).slice(1, -1)], () => range(n - 1, (i) => line(page, [mix(c, polar(...c, r * s, Math.PI + (i + 1) / n * Math.PI), 0.3), polar(...c, r * s * 1.1, Math.PI + (i + 1) / n * Math.PI)], 3.6)), { width: 4.6, weight: 3 });
    page.tint("leaf");
    body(page, range(18, (_, t) => polar(c[0], c[1] + r * s * 0.02, r * s * 0.3, Math.PI + t * Math.PI)), { width: 3.8, weight: 0 });
  };
  [[-6, -520, 92], [-108, -452, 88], [96, -452, 88], [170, -318, 88], [-6, -404, 96]].forEach(([u, v, r]) => needles(u, v, r));
}

export const folk = [
  { title: "일월오봉도", set: "dancheong", level: "normal", draw(page) {
    sheet(page, (x, y) => ["waterDeep", "waterDeep", "skyDeep", "skyDeep", "sky", "sky", "foam", "cream", "cream"][Math.min(8, Math.floor((y + 10) / 66))]);
    range(9, (i) => line(page, curve([[-40, 40 + i * 62], [150, 14 + i * 62], [340, 54 + i * 62], [560, 20 + i * 62], [760, 52 + i * 62], [940, 26 + i * 62]], false, 14), 4));
    [[190, 190, 78], [706, 190, 78]].forEach(([x, y, r], i) => { page.tint("yellow"); body(page, circle(x, y, r * 1.22), { width: 4.2, weight: 0 }); page.tint(i ? "red" : "sand"); body(page, circle(x, y, r), { width: 5.4, weight: 4 }); if (i) return; page.tint("paper"); body(page, circle(x, y, r * 0.8), { width: 4, weight: 0 }); });
    cloud(page, 60, 380, 0.66); cloud(page, 836, 390, 0.66, { flip: -1 }); cloud(page, 448, 84, 0.72, { tail: 0 });
    // 봉우리 하나: 안쪽으로 층층이 주름이 진다.
    const peak = (x, y, w, h) => {
      const at = (k, t) => {
        const u = t * 2 - 1;
        const rise = Math.max(0, 1 - Math.abs(u) ** 1.55) ** 0.9;
        const bump = 0.045 * Math.sin(t * 17 + x) * (1 - Math.abs(u));
        return [x + u * w * k, y - h * k * (rise + bump)];
      };
      const outline = (k) => range(46, (_, t) => at(k, t));
      page.tint(["waterDeep", "teal", "leafDark", "leaf", "leafLight"]);
      within(page, [...outline(1), [x + w, H + 20], [x - w, H + 20]], () => {
        [0.84, 0.68, 0.52, 0.36, 0.2].forEach((k, i) => { line(page, outline(k).map(([px, py]) => [px, py + h * (1 - k) * 0.2]), i % 2 ? 3.8 : 4.6); });
        range(9, (i) => { const t = lerp(0.14, 0.86, i / 8); const [a, b] = [at(1, t), at(0.84, t)]; line(page, [a, [b[0], b[1] + h * 0.032]], 3.8); });
      }, { width: 6, weight: 5 });
    };
    peak(96, 870, 190, 400); peak(800, 870, 190, 400);
    peak(270, 885, 170, 520); peak(626, 885, 170, 520);
    peak(448, 900, 186, 640);
    // 골짜기에서 떨어지는 두 줄기 폭포
    [[352, 1], [544, -1]].forEach(([x]) => {
      const fall = [...bezier([x - 9, 640], [x - 30, 700], [x - 16, 800], [x - 44, 930]), ...bezier([x + 44, 930], [x + 34, 800], [x + 14, 700], [x + 9, 640])];
      page.tint(["paper", "sky"]);
      within(page, fall, () => range(3, (i) => line(page, bezier([x - 5 + i * 5, 640], [x - 20 + i * 12, 700], [x - 4 + i * 13, 800], [x - 22 + i * 22, 940]), 3.8)), { width: 5, weight: 3 });
    });
    waves(page, 880, H, 64);
    [[352, 934], [544, 934]].forEach(([x, y]) => [[-64, 8, 20], [-34, -6, 26], [0, -12, 30], [36, -6, 26], [64, 8, 20]].forEach(([u, v, r]) => tinted(page, "tan", () => body(page, circle(x + u, y + v, r), { width: 4.4, weight: 2.4 }))));
    // 양쪽 언덕의 소나무
    [[-10, 1], [W + 10, -1]].forEach(([x, s]) => tinted(page, ["leaf", "leafLight", "leafDark"], () => within(page, [[x, 960], ...bezier([x, 960], [x + 120 * s, 920], [x + 230 * s, 1000], [x + 250 * s, 1240]).slice(1), [x, 1240]], () => {
      [0.78, 0.56, 0.34].forEach((k) => line(page, bezier([x, 1230 - 270 * k], [x + 120 * s * k, 1230 - 310 * k], [x + 230 * s * k, 1230 - 230 * k], [x + 250 * s * k, 1240]), 4.2));
      range(6, (i) => line(page, bezier([x + (30 + i * 36) * s, 940 + i * i * 4], [x + (26 + i * 34) * s, 975 + i * 9], [x + (20 + i * 28) * s, 990 + i * 12], [x + (16 + i * 27) * s, 1012 + i * 13]), 3.8));
    }, { width: 5.6, weight: 0 })));
    pineTree(page, 84, 985, 0.74, 1);
    pineTree(page, W - 84, 985, 0.74, -1);
  } },
  { title: "연못과 잉어", set: "sea", level: "normal", draw(page) {
    sheet(page, ["water", "sky", "skyDeep"]);
    // 잔잔한 물결
    range(20, (i) => line(page, curve(range(9, (k) => [-60 + k * 128, 30 + i * 64 + (k % 2 ? 13 : -13) * (i % 2 ? 1 : -1)]), false, 16), 4));
    const pad = (x, y, r, a, squash = 0.7) => {
      const at = (q, t) => [x + Math.cos(t) * q, y + Math.sin(t) * q * squash];
      const n = 16; const notch = 0.2;
      const rim = range(97, (_, t) => { const q = lerp(a + notch, a + TAU - notch, t); return at(r * (1 + 0.026 * Math.sin(t * n * TAU * 0.5)), q); });
      const heart = at(r * 0.12, a + Math.PI);
      page.tint(["leaf", "leafDark"]);
      within(page, [...rim, heart], () => {
        range(n - 1, (i) => line(page, bezier(heart, at(r * 0.3, a + notch + (i + 1) / n * (TAU - notch * 2)), at(r * 0.7, a + notch + (i + 1.12) / n * (TAU - notch * 2)), at(r * 1.06, a + notch + (i + 1) / n * (TAU - notch * 2))), 4));
        page.tint("leafLight");
        body(page, circle(...heart, r * 0.11).map(([px, py]) => [px, heart[1] + (py - heart[1]) * squash]), { width: 4, weight: 0 });
      }, { width: 5.4, weight: 5 });
    };
    const lotus = (x, y, r, tints, open = 1) => {
      const petal = (angle, length, width, tint, curl = 0) => {
        page.tint(tint);
        const m = facing(x, y, angle, length / 100);
        const w = width / length * 100;
        const side = (s) => bezier(m(0, s * 6), m(28, s * w * 1.3 + curl), m(76, s * w * 0.9 + curl), m(100, curl), 9);
        within(page, [...side(1), ...side(-1).reverse().slice(1, -1)], () => [-0.4, 0, 0.4].forEach((u) => stroke(page, bezier(m(98, curl), m(80, u * w * 0.9 + curl), m(60, u * w * 1.1), m(44, u * w)), { from: 4, mid: 3, to: 0.6, peak: 0.2 })), { width: 5, weight: 4 });
      };
      [-1.32, 1.32, -1.02, 1.02, -0.7, 0.7, -0.36, 0.36, 0].forEach((a) => petal(UP + a * open, r * lerp(1, 0.94, Math.abs(a)), r * 0.24, tints[0]));
      page.tint("yellow");
      body(page, [...range(20, (_, t) => [x + lerp(-0.3, 0.3, t) * r, y - r * 0.3 - Math.sin(t * Math.PI) * r * 0.1]), [x + r * 0.14, y], [x - r * 0.14, y]], { width: 4.4, weight: 2 });
      page.tint("leaf");
      range(4, (i) => body(page, circle(x + (i - 1.5) * r * 0.13, y - r * 0.3, r * 0.036, 12), { width: 3.4, weight: 0 }));
      [-1.12, 1.12, -0.74, 0.74, -0.32, 0.32].forEach((a) => petal(UP + a * open * 1.16, r * 0.7, r * 0.22, tints[1]));
    };
    const carp = (x, y, s, angle, bend, tints) => {
      const spine = range(41, (_, t) => { const m = facing(x, y, angle, s); return m(lerp(150, -150, t), Math.sin(t * 3.2 + 0.4) * 34 * bend); });
      const normal = (i) => { const a = spine[Math.max(0, i - 1)]; const b = spine[Math.min(40, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const half = (t) => 50 * s * Math.sin(Math.PI * Math.min(1, (t * 0.93 + 0.006) ** 0.6)) ** 0.9 + 6 * s * Math.min(1, t * 16);
      const at = (t, k) => { const i = Math.max(0, Math.min(40, Math.round(t * 40))); const [nx, ny] = normal(i); return [spine[i][0] + nx * half(t) * k, spine[i][1] + ny * half(t) * k]; };
      const tail = (k) => { const m = facing(...at(1, 0), Math.atan2(spine[40][1] - spine[36][1], spine[40][0] - spine[36][0]), s); within(page, [...bezier(m(-14, 0), m(30, k * 20), m(70, k * 70), m(120, k * 74)), ...bezier(m(120, k * 74), m(96, k * 40), m(80, k * 16), m(66, 0)).slice(1)], () => [0.35, 0.7].forEach((q) => line(page, bezier(m(-10, 0), m(30, k * 26 * q), m(70, k * 60 * q), m(130, k * 84 * q)), 3.6)), { width: 4.6, weight: 3 }); };
      const fin = (t, k, size) => { const [px, py] = at(t, k * 0.8); const m = facing(px, py, Math.atan2(normal(Math.round(t * 40))[1] * k, normal(Math.round(t * 40))[0] * k), size * s); within(page, [...bezier(m(-6, -26), m(20, -40), m(60, -10), m(72, 26)), ...bezier(m(72, 26), m(40, 30), m(16, 30), m(-6, 22)).slice(1)], () => [0.3, 0.65].forEach((q) => line(page, [m(-6, lerp(-22, 20, q)), m(76, lerp(-10, 30, q))], 3.6)), { width: 4.4, weight: 2.4 }); };
      page.tint([tints[2], tints[1]]);
      tail(1); tail(-1); fin(0.3, 1, 1); fin(0.3, -1, 1); fin(0.66, 1, 0.7); fin(0.66, -1, 0.7);
      page.tint(tints[0]);
      within(page, [...range(41, (_, t) => at(t, 1)), ...range(41, (_, t) => at(1 - t, -1)).slice(0, -1)], () => {
        // 뒤에서 앞으로 겹치는 비늘
        page.tint([tints[0], tints[1]]);
        for (let row = 8; row >= 0; row--) { const t = 0.33 + row * 0.082; range(5, (i) => { const c = at(t, (i - 2 + (row % 2) * 0.5) * 31 * s / half(t)); body(page, circle(...c, 24 * s, 18), { width: 3.6, weight: 0 }); }); }
        page.tint(tints[2]);
        const face = [...range(14, (_, t) => at(t * 0.27, 1.3)), ...range(9, (_, t) => { const k = 1 - 2 * t; return at(0.27 + 0.05 * (1 - k * k), k * 1.3); }), ...range(14, (_, t) => at(0.27 * (1 - t), -1.3))];
        body(page, face, { width: 4.4, weight: 0 });
        page.tint("paper");
        [1, -1].forEach((k) => { body(page, circle(...at(0.12, k * 0.62), 8.5 * s, 14), { width: 3.6, weight: 0 }); page.ink(toPath(circle(...at(0.12, k * 0.62), 3.4 * s, 10))); });
      }, { width: 5, weight: 4 });
    };
    pad(110, 150, 200, 0.5); pad(790, 190, 220, 2.4); pad(130, 1080, 220, -0.7); pad(800, 1090, 210, 3.6); pad(90, 640, 150, 0.1);
    carp(650, 660, 1.1, -1.25, 1, ["coral", "red", "cream"]);
    carp(300, 850, 1.1, 1.95, 1, ["yellow", "sun", "cream"]);
    const stalk = (points) => stroke(page, curve(points, false, 14), { from: 12, mid: 12, to: 12 });
    stalk([[450, 330], [462, 440], [440, 540]]);
    lotus(448, 350, 230, ["pink", "blush"]);
    stalk([[676, 980], [690, 1080], [670, 1210]]);
    lotus(676, 1000, 190, ["rose", "pink"]);
    pad(400, 1170, 150, 1.4);
  } },
  { title: "구름과 학", set: "forest", level: "normal", draw(page) {
    sheet(page, "sage");
    // 고려청자의 무늬 짜임: 겹 동그라미 안의 학과 그 사이의 구름
    const crane = (x, y, s, flip, down) => {
      const p = (u, v) => [x + u * s * flip, y + v * s * (down ? -1 : 1)];
      // 다리
      page.tint("slate");
      [0, 9].forEach((d) => body(page, [p(-66, 22 + d), p(-170, 46 + d * 1.4), p(-170, 51 + d * 1.4), p(-64, 28 + d)], { width: 3.4, weight: 0 }));
      const wing = (root, tip, count, spread, tints) => {
        range(count, (i) => {
          const t = i / (count - 1);
          const base = mix(p(...root[0]), p(...root[1]), t);
          const end = [lerp(p(...tip)[0], base[0] - 60 * s * flip * t, t * spread), lerp(p(...tip)[1], base[1], t * spread * 0.62)];
          leaf(page, base, end, 40 * s, { bend: flip * (down ? 1 : -1) * 0.16, veins: 0, line: 3.8, tip: 0.5, tint: tints[i % 2] });
        });
      };
      wing([[30, -6], [-50, 4]], [70, -150], 5, 0.7, ["paper", "mist"]);
      wing([[34, 12], [-46, 20]], [-6, 150], 5, 0.7, ["paper", "mist"]);
      range(4, (i) => leaf(page, p(-50, 8 + i * 4), p(-116 + i * 6, -10 + i * 16), 22 * s, { bend: 0.05, veins: 0, line: 3.8, tip: 0.5, tint: "slate" }));
      page.tint("paper");
      const outline = [...bezier(p(-74, 14), p(-50, -26), p(16, -28), p(58, -10)), ...bezier(p(58, -10), p(92, 0), p(104, -34), p(136, -40)).slice(1), ...bezier(p(136, -40), p(150, -46), p(166, -38), p(168, -28)).slice(1), ...bezier(p(168, -28), p(150, -22), p(130, -26), p(118, -10)).slice(1), ...bezier(p(118, -10), p(100, 22), p(74, 18), p(48, 22)).slice(1), ...bezier(p(48, 22), p(10, 44), p(-50, 42), p(-74, 14)).slice(1, -1)];
      body(page, outline, { width: 4.6, weight: 3.4 });
      page.tint("sun");
      body(page, [...bezier(p(164, -38), p(184, -36), p(200, -30), p(216, -24), 8), ...bezier(p(216, -24), p(196, -26), p(180, -28), p(164, -28), 8).slice(1)], { width: 3.6, weight: 0 });
      line(page, bezier(p(140, -42), p(146, -34), p(146, -28), p(140, -24)), 3.6);
      page.ink(toPath(circle(...p(154, -36), 3 * s, 10)));
      line(page, bezier(p(60, -8), p(66, 0), p(64, 10), p(56, 18)), 3.6);
    };
    const spots = range(4, (j) => range(3, (i) => [i * 448 + (j % 2 ? 0 : 224), 12 + j * 392, i + j])).flat();
    // 동그라미 사이를 흐르는 구름
    spots.forEach(([x, y, k]) => { [-150, 150].forEach((v) => cloud(page, x + 224, y + v, 0.66, { flip: k % 2 ? 1 : -1, tail: 0 })); });
    spots.forEach(([x, y, k]) => {
      page.tint("cream");
      body(page, circle(x, y, 214), { width: 5.4, weight: 4 });
      page.tint(["teal", "mint", "leafDark"]);
      within(page, circle(x, y, 192), () => {
        range(4, (i) => line(page, curve([[x - 220, y - 116 + i * 78], [x - 80, y - 140 + i * 78], [x + 70, y - 96 + i * 78], [x + 220, y - 130 + i * 78]], false, 14), 4));
        crane(x - (k % 2 ? -16 : 16), y, 1, k % 2 ? -1 : 1, k % 3 === 1);
      }, { width: 4.6, weight: 0 });
    });
  } }
];
