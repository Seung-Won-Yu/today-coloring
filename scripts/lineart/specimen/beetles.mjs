// 딱정벌레
import { facing, polar, rect } from "../kit.mjs";
import { TAU, body, circle, curve, lerp, line, mix, range, stroke, toPath, within } from "../ink.mjs";
import { sheet, fill, solid, panel, pickFrom, outline, both, along, etch } from "./tools.mjs";

// 다리: 넓적다리는 칸이 되고, 종아리와 발목마디는 먹으로 긋는다.
function beetleLeg(page, points, w, { spines = 3, tint = "char" } = {}) {
  const [hip, knee, ankle, toe] = points;
  const angle = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
  const side = Math.sign((knee[0] - hip[0]) * (ankle[1] - hip[1]) - (knee[1] - hip[1]) * (ankle[0] - hip[0])) || 1;
  const claw = Math.atan2(toe[1] - ankle[1], toe[0] - ankle[0]);
  stroke(page, curve([ankle, mix(ankle, toe, 0.5), toe], false, 5), { from: w * 0.28, mid: w * 0.26, to: w * 0.2 });
  range(3, (i) => page.ink(toPath(circle(...mix(ankle, toe, 0.2 + i * 0.3), w * 0.19, 10))));
  [-0.6, 0.6].forEach((turn) => stroke(page, [toe, polar(...toe, w * 0.7, claw + turn)], { from: w * 0.22, mid: w * 0.2, to: 0.6 }));
  stroke(page, [knee, ankle], { from: w * 0.3, mid: w * 0.4, to: w * 0.52, peak: 0.6 });
  etch(page, range(spines, (i) => { const p = mix(knee, ankle, 0.45 + i * 0.5 / spines); return [p, polar(...p, w * 0.8, angle - side * 0.75)]; }), { from: w * 0.26, mid: w * 0.24, to: 0.6 });
  const m = facing(...hip, Math.atan2(knee[1] - hip[1], knee[0] - hip[0]));
  const l = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]);
  solid(page, tint, outline(m, [[0, -w * 0.4], [l * 0.45, -w * 0.62], [l + 2, -w * 0.34]], [[l + 2, -w * 0.34], [l + w * 0.34, 0], [l + 2, w * 0.34]], [[l + 2, w * 0.34], [l * 0.45, w * 0.62], [0, w * 0.4]]), { width: 3.8, weight: 2 });
}

// 등딱지 한 벌. 길이 100 을 기준으로 한 모양 값이 종마다 다르다.
//   wing: 어깨부터 꽁무니까지 반 너비 [v, u] · neck: 앞가슴 [v, u] · head: 머리 [v, u] (v 는 위가 음수)
function beetle(page, x, y, size, { wing, neck, head, legs, feel, horns, tints, mark, neckMark, w = 9 }) {
  const k = size / 100;
  const m = (u, v) => [x + u * k, y + v * k];
  const shell = (half) => outline(m, half.map(([v, u]) => [u, v]));
  const whole = (half) => [...shell(half), ...shell(half.map(([v, u]) => [v, -u]).reverse()).slice(1)];
  both(m, (p) => {
    legs.forEach((leg) => beetleLeg(page, leg.map(([u, v]) => p(u, v)), w * k, { tint: tints.leg }));
    feel?.(page, p, k);
  });
  horns?.(m, k);
  solid(page, tints.head, whole(head), { width: 4.2, weight: 2 });
  both(m, (p) => page.ink(toPath(circle(...p(head[1][1] * 0.92, head[1][0]), 3.4 * k, 14))));
  panel(page, tints.neck, whole(neck), () => neckMark?.(m, k), { width: 4.4, weight: 2.4 });
  // 두 딱지날개가 가운데 솔기에서 만난다.
  both(m, (p) => {
    const edge = outline(p, wing.map(([v, u]) => [u, v]));
    const seam = outline(p, [[0, wing[0][0]], [0, wing[wing.length - 1][0]]]);
    const net = (t, v) => { const q = along(edge)(v); return [lerp(x, q[0], t), q[1]]; };
    panel(page, tints.wing, [...edge, ...seam.reverse()], () => mark(net, p, k), { width: 4.6, weight: 2.6 });
  });
  solid(page, tints.scute || tints.head, outline(m, [[-7, wing[0][0] - 1], [7, wing[0][0] - 1], [0, wing[0][0] + 13], [-7, wing[0][0] - 1]]), { width: 4, weight: 1.6 });
}

const LEGS = (wide = 1, long = 1) => [
  [[12, -16], [40 * wide, -34], [52 * wide, -34 - 34 * long], [66 * wide, -46 - 44 * long]],
  [[20, 16], [58 * wide, 14], [76 * wide, 14 + 32 * long], [90 * wide, 20 + 50 * long]],
  [[18, 40], [54 * wide, 58], [68 * wide, 58 + 44 * long], [84 * wide, 62 + 68 * long]]
];
// 실 같은 더듬이. 마디마다 도톰하다.
const feeler = (points, beads = 0, thick = 3) => (page, p, k) => {
  const path = curve(points.map(([u, v]) => p(u, v)), false, 5);
  stroke(page, path, { from: thick * k, mid: thick * 0.72 * k, to: thick * 0.4 * k });
  range(beads, (i) => page.ink(toPath(circle(...along(path)((i + 1) / (beads + 0.4)), thick * 0.95 * k, 12))));
};
// 끝이 둥근 짧은 더듬이
const club = (from, to, knob) => (page, p, k) => { stroke(page, [p(...from), p(...to)], { from: 3 * k, mid: 3 * k, to: 3 * k }); page.ink(toPath(circle(...p(...knob), 5 * k))); };
const strip = (net, t0, t1, v0 = 0, v1 = 1) => [...range(40, (_, k) => net(t0, lerp(v0, v1, k))), ...range(40, (_, k) => net(t1, lerp(v1, v0, k)))];
const spot = (net, t, v, rx, ry = rx) => { const [a, b] = net(t, v); return circle(0, 0, 1, 26).map(([c, d]) => [a + c * rx, b + d * ry]); };

export function beetles(page) {
  const paint = (tint, points, width = 3.6) => { fill(page, tint, points, width); };
  const rows = (net, t, count, from = 0.12, to = 0.9) => range(count, (i, k) => net(t, lerp(from, to, k)));
  const pits = (points, r) => page.ink(points.map(([x, y]) => toPath(circle(x, y, r, 8))).join(""));
  // 황동 틀에 낸 타원 창. 네 귀에 부채꼴 장식이 있다.
  sheet(page, "tan");
  const cell = (x, y, w, h, field, disc) => {
    const [cx, cy] = [x + w / 2, y + h / 2];
    page.tint(field);
    page.shape(rect(x + 10, y + 10, w - 20, h - 20), 4.4);
    fill(page, disc, circle(0, 0, 100, 90).map(([a, b]) => [cx + a / 100 * (w / 2 - 24), cy + b / 100 * (h / 2 - 24)]), 4);
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
      const p = (q, turn) => [cx - sx * (w / 2 - 10 - q * Math.cos(turn)), cy - sy * (h / 2 - 10 - q * Math.sin(turn))];
      paint("sun", [p(0, 0), ...range(12, (_, t) => p(42, t * TAU / 4))]);
      etch(page, range(5, (i) => [p(9, (i + 0.5) * TAU / 20), p(30, (i + 0.5) * TAU / 20)]), { from: 1, mid: 3.4, to: 1, peak: 0.5 });
    });
  };
  [[0, 0, 270, 372], [0, 372, 270, 440], [0, 812, 270, 388], [270, 0, 356, 292], [270, 292, 356, 600], [270, 892, 356, 308], [626, 0, 270, 412], [626, 412, 270, 380], [626, 792, 270, 408]]
    .forEach((box, i) => cell(...box, ...([1, 3, 5, 7].includes(i) ? ["navy", "sand"] : ["teal", "cream"])));

  // 비단벌레
  beetle(page, 135, 166, 178, {
    wing: [[0, 24], [6, 31], [36, 33], [66, 26], [90, 11], [100, 0]], neck: [[-34, 0], [-34, 20], [-14, 28], [3, 27], [2, 0]], head: [[-50, 0], [-47, 14], [-32, 20], [-28, 0]],
    legs: LEGS(0.76, 0.6), tints: { leg: "pine", head: "teal", neck: "leaf", wing: "leaf" },
    feel: feeler([[8, -48], [26, -66], [44, -68]], 6),
    mark: (net) => {
      paint("coral", strip(net, 0.3, 0.7, 0, 0.97));
      paint("sun", strip(net, 0.42, 0.6, 0.04, 0.72));
      etch(page, range(34, (i, t) => [net(1, t), net(0.84 - (i % 2) * 0.05, t + 0.02)]));
    },
    neckMark: (m) => [1, -1].forEach((s) => paint("coral", outline(m, [[9 * s, -40], [13 * s, -20], [10 * s, 8]], [[10 * s, 8], [20 * s, 8], [23 * s, -20], [16 * s, -40]])))
  });
  // 무당벌레
  beetle(page, 448, 132, 146, {
    wing: [[0, 24], [8, 42], [36, 55], [66, 48], [88, 27], [100, 0]], neck: [[-26, 0], [-26, 18], [-14, 34], [2, 38], [6, 20], [2, 0]], head: [[-42, 0], [-38, 15], [-24, 20], [-20, 0]],
    legs: LEGS(1.24, 0.4), tints: { leg: "navy", head: "navy", neck: "navy", wing: "red" },
    feel: feeler([[8, -38], [22, -52], [38, -54]], 4),
    mark: (net, p, k) => {
      paint("navy", circle(...p(0, 14), 13 * k));
      [[0.58, 0.26, 11], [0.3, 0.52, 10], [0.68, 0.7, 10]].forEach(([t, v, r]) => paint("navy", circle(...net(t, v), r * k)));
      etch(page, range(40, (i, t) => [net(1, t), net(0.88 - (i % 2) * 0.05, t + 0.015)]));
    },
    neckMark: (m, k) => [1, -1].forEach((s) => paint("cream", circle(...m(25 * s, -8), 11 * k)))
  });
  // 길앞잡이
  beetle(page, 761, 196, 172, {
    wing: [[0, 20], [5, 29], [40, 33], [72, 31], [92, 17], [100, 0]], neck: [[-28, 0], [-28, 15], [-20, 20], [-6, 18], [3, 15], [2, 0]], head: [[-56, 0], [-55, 12], [-44, 29], [-34, 24], [-24, 13], [-22, 0]],
    legs: LEGS(0.77, 0.92), tints: { leg: "purple", head: "teal", neck: "coral", wing: "blue" },
    feel: feeler([[10, -54], [34, -76], [58, -72], [70, -54]], 8, 3),
    horns: (m, k) => [1, -1].forEach((s) => { solid(page, "cream", outline(m, [[14 * s, -50], [20 * s, -66], [2 * s, -80]], [[2 * s, -80], [8 * s, -66], [4 * s, -50]]), { width: 3.8, weight: 2 }); }),
    mark: (net, p, k) => {
      const wavy = (v0, v1, tint) => paint(tint, [...range(20, (_, t) => net(t, v0 + 0.03 * Math.sin(t * 7))), ...range(20, (_, t) => net(1 - t, v1 + 0.03 * Math.sin((1 - t) * 7 + 1)))]);
      wavy(-0.04, 0.1, "coral"); wavy(0.34, 0.5, "coral"); wavy(0.38, 0.45, "sun"); wavy(0.77, 1.02, "coral");
      [[0.6, 0.23, 6.4], [0.5, 0.635, 7.4]].forEach(([t, v, r]) => paint("cream", circle(...net(t, v), r * k)));
      etch(page, range(34, (i, t) => [net(1, t), net(0.86 - (i % 2) * 0.05, t + 0.015)]));
    },
    neckMark: (m) => line(page, outline(m, [[-26, -13], [0, -9], [26, -13]]), 3.4)
  });
  // 루리하늘소
  beetle(page, 135, 556, 186, {
    wing: [[0, 23], [5, 29], [40, 28], [80, 25], [95, 14], [100, 0]], neck: [[-30, 0], [-29, 14], [-19, 21], [-13, 28], [-7, 21], [2, 18], [2, 0]], head: [[-52, 0], [-50, 11], [-38, 16], [-26, 13], [-24, 0]],
    legs: LEGS(0.74, 0.6), tints: { leg: "skyDeep", head: "skyDeep", neck: "skyDeep", wing: "skyDeep" },
    feel: feeler([[9, -48], [32, -84], [53, -82], [62, -44], [61, 12]], 8, 3.6),
    mark: (net, p, k) => {
      [[0.56, 0.17, 12, 14], [0.5, 0.46, 15, 11], [0.52, 0.75, 11, 12]].forEach(([t, v, a, b]) => { paint("cream", spot(net, t, v, a + 9.5, b + 9.5)); paint("navy", spot(net, t, v, a, b)); });
      etch(page, range(60, (i, t) => [net(0.03, t), net(0.16 + (i % 2) * 0.05, t + 0.01)]), { from: 2, mid: 1.8 });
    },
    neckMark: (m, k) => paint("navy", circle(...m(0, -15), 8 * k))
  });
  // 넓적사슴벌레
  beetle(page, 448, 656, 212, {
    wing: [[0, 28], [7, 37], [40, 37], [72, 29], [92, 14], [100, 0]], neck: [[-34, 0], [-35, 28], [-28, 37], [-8, 36], [2, 28], [2, 0]], head: [[-64, 0], [-66, 18], [-62, 33], [-48, 38], [-36, 30], [-30, 0]],
    legs: LEGS(0.84, 0.72), tints: { leg: "cocoa", head: "brick", neck: "brick", wing: "brick", scute: "sun" }, w: 10,
    feel: (_, p, k) => { feeler([[33, -58], [47, -62], [57, -76]])(page, p, k); range(3, (i) => page.ink(toPath(circle(...p(57 + i * 2.4, -78 - i * 5), 3.2 * k, 12)))); },
    horns: (m, k) => [1, -1].forEach((s) => {
      page.tint(["orange", "brick"]);
      const jaw = [...outline(m, [[29 * s, -58], [42 * s, -84], [45 * s, -112], [32 * s, -140], [9 * s, -158]], [[9 * s, -158], [22 * s, -140], [27 * s, -124]], [[27 * s, -124], [16 * s, -121], [27 * s, -112]], [[27 * s, -112], [27 * s, -100], [24 * s, -92]], [[24 * s, -92], [7 * s, -87], [20 * s, -78]], [[20 * s, -78], [12 * s, -62]])];
      within(page, jaw, () => {
        line(page, outline(m, [[20 * s, -56], [33 * s, -84], [36 * s, -112], [26 * s, -138], [6 * s, -160]]), 3.6);
        const rim = along(outline(m, [[29 * s, -58], [42 * s, -84], [45 * s, -112], [32 * s, -140], [9 * s, -158]]));
        etch(page, range(26, (i, t) => { const [a, b] = rim(t); return [[a, b], [a - s * 5 * k, b + 1.6 * k]]; }));
      }, { width: 5, weight: 3.6 });
    }),
    mark: (net, p, k) => {
      paint("orange", strip(net, 0.24, 0.88, 0.02, 0.93));
      paint("sun", strip(net, 0.42, 0.7, 0.06, 0.87));
      pits(rows(net, 0.56, 13, 0.12, 0.8), 1.7 * k);
      etch(page, range(56, (i, t) => [net(1, t), net(0.89 - (i % 2) * 0.03, t + 0.012)]));
      etch(page, range(56, (i, t) => [net(0.02, t), net(0.13 + (i % 2) * 0.04, t + 0.012)]));
    },
    neckMark: (m, k) => {
      paint("orange", outline(m, [[-26, -28], [0, -31], [26, -28], [27, -8], [0, -3], [-27, -8], [-26, -28]]));
      line(page, outline(m, [[0, -31], [0, -3]]), 3.4);
      etch(page, range(26, (i, t) => { const u = lerp(-25, 25, t); return [m(u, -6 + 0.004 * -(u * u) + 2), m(u * 0.98, -13 - (i % 2) * 2)]; }));
    }
  });
  // 홍단딱정벌레
  beetle(page, 761, 594, 164, {
    wing: [[0, 14], [12, 29], [44, 38], [74, 32], [92, 15], [100, 0]], neck: [[-36, 0], [-37, 15], [-25, 25], [-10, 21], [3, 16], [2, 0]], head: [[-66, 0], [-64, 9], [-52, 14], [-38, 12], [-32, 0]],
    legs: LEGS(0.82, 0.86), tints: { leg: "purple", head: "purple", neck: "purple", wing: "purple" },
    feel: feeler([[9, -58], [30, -82], [56, -84], [74, -70]], 9, 3.4),
    horns: (m) => [1, -1].forEach((s) => { solid(page, "sun", outline(m, [[9 * s, -60], [14 * s, -76], [1 * s, -84]], [[1 * s, -84], [2 * s, -62]]), { width: 3.8, weight: 2 }); }),
    mark: (net, p, k) => {
      [[0.24, 0.48], [0.72, 1.02]].forEach(([a, b], i) => paint(pickFrom(["sun", "coral"], i), strip(net, a, b, 0.02, 0.95)));
      [0.12, 0.6].forEach((t) => pits(rows(net, t, 15, 0.1, 0.86), 1.5 * k));
    },
    neckMark: (m) => { line(page, outline(m, [[0, -40], [0, 5]]), 3.4); etch(page, range(20, (i, t) => { const s = i % 2 ? 1 : -1; const v = lerp(-34, 0, t); return [m(26 * s, v), m(13 * s, v + 2)]; })); }
  });
  // 꽃무지
  beetle(page, 135, 998, 158, {
    wing: [[0, 29], [4, 38], [22, 42], [60, 40], [86, 28], [100, 0]], neck: [[-36, 0], [-35, 15], [-18, 29], [2, 37], [6, 14], [2, 0]], head: [[-56, 0], [-56, 12], [-42, 17], [-32, 0]],
    legs: LEGS(0.86, 0.56), tints: { leg: "pine", head: "pine", neck: "leaf", wing: "pine", scute: "sun" },
    feel: club([12, -46], [28, -58], [31, -61]),
    mark: (net, p, k) => {
      paint("leaf", strip(net, 0.16, 0.58, 0.02, 0.94));
      [[0.84, 0.26], [0.82, 0.5], [0.72, 0.74]].forEach(([t, v]) => paint("cream", spot(net, t, v, 14, 11)));
      [[0.37, 0.3], [0.38, 0.53]].forEach(([t, v]) => paint("sun", spot(net, t, v, 11, 10)));
      etch(page, range(40, (i, t) => [net(0.02, t), net(0.09 + (i % 2) * 0.03, t + 0.01)]));
    },
    neckMark: (m, k) => { paint("pine", outline(m, [[-9, -40], [-12, -18], [-15, 8]], [[-15, 8], [15, 8]], [[15, 8], [12, -18], [9, -40]])); [1, -1].forEach((s) => paint("cream", circle(...m(22 * s, -12), 6.4 * k))); }
  });
  // 골리앗꽃무지
  beetle(page, 448, 1030, 146, {
    wing: [[0, 30], [4, 39], [24, 42], [60, 39], [86, 27], [100, 0]], neck: [[-44, 0], [-43, 17], [-26, 33], [-6, 38], [5, 22], [2, 0]], head: [[-64, 0], [-64, 12], [-52, 16], [-40, 0]],
    legs: LEGS(1.24, 0.5), tints: { leg: "cocoa", head: "cream", neck: "cream", wing: "cocoa", scute: "cream" }, w: 10,
    feel: club([14, -54], [32, -64], [35, -66]),
    mark: (net, p, k) => {
      paint("cream", outline(p, [[-2, -4], [44, -4]], [[44, -4], [44, 30], [34, 16], [20, 26], [12, 48], [0, 60]]));
      paint("orange", outline(p, [[48, 34], [30, 40], [22, 62], [30, 84], [44, 92]]));
      etch(page, range(40, (i, t) => [net(1, t), net(0.87 - (i % 2) * 0.05, t + 0.015)]));
      etch(page, range(26, (i, t) => [net(0.02, 0.6 + t * 0.4), net(0.14, 0.61 + t * 0.4)]));
    },
    neckMark: (m) => [-24, 0, 24].forEach((u) => paint("cocoa", outline(m, [[u * 0.4 - 3, -48], [u - 6, -20], [u * 0.9 - 4, 8]], [[u * 0.9 + 4, 8], [u + 6, -20], [u * 0.4 + 3, -48]])))
  });
  // 장수풍뎅이
  beetle(page, 761, 1024, 142, {
    wing: [[0, 32], [6, 43], [40, 46], [74, 38], [92, 20], [100, 0]], neck: [[-42, 0], [-41, 22], [-28, 38], [-8, 43], [4, 34], [2, 0]], head: [[-60, 0], [-60, 14], [-46, 20], [-36, 0]],
    legs: LEGS(0.93, 0.68), tints: { leg: "cocoa", head: "cocoa", neck: "orange", wing: "orange", scute: "sun" }, w: 11,
    mark: (net) => {
      [[0.22, 0.46], [0.7, 1.02]].forEach(([a, b]) => paint("brick", strip(net, a, b, 0.02, 0.97)));
      etch(page, range(44, (i, t) => [net(1, t), net(0.88 - (i % 2) * 0.04, t + 0.015)]));
    },
    neckMark: (m) => etch(page, range(34, (i, t) => { const u = lerp(-40, 40, t); return [m(u, 2 - 0.006 * u * u), m(u * 0.94, -10 - 0.006 * u * u - (i % 2) * 4)]; }))
  });
  page.tint("brick");
  const horn = (u, v) => [761 + u * 1.42, 1024 + v * 1.42];
  body(page, outline(horn, [[-9, -52], [-6, -80], [-6, -104]], [[-6, -104], [-16, -116], [-30, -119]], [[-30, -119], [-34, -132], [-24, -131]], [[-24, -131], [-10, -128], [0, -118], [10, -128], [24, -131]], [[24, -131], [34, -132], [30, -119]], [[30, -119], [16, -116], [6, -104]], [[6, -104], [6, -80], [9, -52]], [[9, -52], [0, -47], [-9, -52]]), { width: 4.6, weight: 3.2 });
  solid(page, "cocoa", outline(horn, [[-7, -20], [-4, -42], [-11, -54]], [[-11, -54], [0, -50], [11, -54]], [[11, -54], [4, -42], [7, -20]], [[7, -20], [0, -14], [-7, -20]]), { width: 4.2, weight: 2.6 });
}
