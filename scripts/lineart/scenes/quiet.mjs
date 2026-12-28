// 빛과 그림자. 큰 면 몇 개로 된 장면이라 금방 칠하고, 물감이 번지는 모습이 크게 보인다.
import { createRandom, leaf, pot } from "./props.mjs";

const TAU = Math.PI * 2;
const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };

// 점들을 부드럽게 잇는다. 같은 점을 두 번 적은 자리는 꺾인다.
const smooth = (points, steps = 6) => points.flatMap((point, i) => {
  if (i === points.length - 1) return [point];
  const [a, b, c, d] = [points[Math.max(0, i - 1)], point, points[i + 1], points[Math.min(points.length - 1, i + 2)]];
  if (b.every((value, n) => value === c[n])) return [];
  return Array.from({ length: steps }, (_, k) => { const t = k / steps; return b.map((_v, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3)); });
});

// 모서리가 둥근 덩어리. 쿠션과 의자에 쓴다.
const cushion = (stage, [w, h, d], mat, power = 0.34) => {
  const round = (value) => Math.sign(value) * Math.abs(value) ** power;
  stage.sheet((u, v) => {
    const [angle, lift] = [u * TAU, (v - 0.5) * Math.PI];
    return [w / 2 * round(Math.cos(lift)) * round(Math.sin(angle)), h / 2 + h / 2 * round(Math.sin(lift)), d / 2 * round(Math.cos(lift)) * round(Math.cos(angle))];
  }, 64, 32, mat);
};
// 잎맥으로 나누지 않은 잎 한 장
const blade = (stage, length, wide, color, bend = 0.6) => stage.sheet((u, v) => {
  const half = wide / 2 * Math.sin(Math.PI * Math.min(1, v) ** 0.8) ** 0.85;
  const angle = bend * v;
  return [(u - 0.5) * 2 * half, -(1 - Math.cos(angle)) / bend * length - Math.abs(u - 0.5) * half * 0.5, Math.sin(angle) / bend * length];
}, 8, 16, { color, steps: [] });

// 언덕마다 꼭대기에서 능선이 S자로 흘러내려 볕 드는 쪽과 그늘을 가른다. 앞의 언덕부터 적는다.
const HILLS = [
  { peak: [0.7, 0.66], left: [-0.25, 0.93], right: [1.3, 0.8], flow: [-0.5, 0.075, 7.5], lit: ["#FFD9A0", "#FBC383", "#F4AE6C"], dim: ["#B5647C", "#93527C"] },
  { peak: [0.2, 0.51], left: [-0.4, 0.68], right: [0.86, 0.74], flow: [0.62, 0.06, 9], lit: ["#FBC58C", "#F2AC76"], dim: ["#A95E82", "#8A4F80"] },
  { peak: [0.84, 0.43], left: [0.25, 0.6], right: [1.35, 0.52], flow: [-0.35, 0.05, 12], lit: ["#F6B486"], dim: ["#9C5C8A"] },
  { peak: [0.44, 0.415], left: [0.0, 0.5], right: [0.9, 0.5], flow: [0.3, 0.03, 16], lit: ["#EBA08A"], dim: ["#8E5F98"] },
  { peak: [0.08, 0.4], left: [-0.5, 0.47], right: [0.5, 0.48], flow: [0.4, 0.02, 18], lit: ["#DE9292"], dim: ["#8566A2"] }
];
function dunes(x, y) {
  for (const [k, { peak, left, right, flow, lit, dim }] of HILLS.entries()) {
    const side = x < peak[0] ? left : right;
    const t = clamp((x - side[0]) / (peak[0] - side[0]));
    const top = side[1] + (peak[1] - side[1]) * (0.35 * t ** 2.4 + 0.65 * ease(t));
    if (y < top) continue;
    const down = y - peak[1];
    const crest = peak[0] + flow[0] * down + flow[1] * Math.sin(down * flow[2]) * (1 + down * 3);
    const isLit = x < crest;
    const colors = isLit ? lit : dim;
    // 큰 언덕은 능선을 따라 빛이 한 번 더 옅어진다.
    const band = Math.min(colors.length - 1, Math.floor(Math.abs(x - crest) / (0.2 + down * 0.5)));
    return { id: `d${k}${isLit}${band}`, color: colors[band] };
  }
  const far = Math.hypot(x - 0.34, (y - 0.2) * 1.34);
  if (far < 0.105) return { id: "sun", color: "#FFF4CC" };
  const at = Math.min(5, Math.floor((far - 0.105) / 0.115));
  return { id: "s" + at, color: ["#FFDFA6", "#FDC393", "#F49F93", "#DB86A2", "#B173AC", "#8468AE"][at] };
}

export const QUIET = [
  {
    title: "달 뜨는 바다",
    set: "night",
    view: {
      eye: [0, 2.6, 13], target: [0, 3.0, 0], fov: 40,
      ambient: ["#B9B7EC", 0.8],
      sun: { from: [0.5, 0.7, 0.25], color: "#FFE9C4", power: 0.45, reach: 12, center: [0, 1, 0] },
      steps: [0.86],
      sky: (x, y) => {
        const far = Math.hypot(x - 0.62, (y - 0.25) * 1.34);
        if (far < 0.135) return { id: "moon", color: "#FFF0C6" };
        const at = Math.floor((far - 0.135) / 0.115);
        return { id: "s" + Math.min(5, at), color: ["#F3B8B4", "#D79DC0", "#AE88C8", "#8577C4", "#6469B6", "#4C5AA2"][Math.min(5, at)] };
      }
    },
    draw(stage) {
      // 바다. 달빛이 물결을 따라 끊어진다.
      stage.at([0, 0, 0], () => stage.box([80, 0.001, 60], { color: "#4C5AA2", steps: [], paint: (u, v) => {
        const [x, z] = [u - 40, 30 - v];
        const row = Math.floor(Math.log(Math.max(0.2, 14.5 - z)) * 3.1 + Math.sin(x * 0.5 + z * 0.3) * 0.1);
        const way = 1.55 - (z - 2) * 0.06;
        const wide = 0.42 + Math.max(0, 3 - z) * 0.05 + (row % 2 ? 0.34 : 0);
        return Math.abs(x - way) < wide ? { id: "m" + row, color: row % 2 ? "#FFDDB4" : "#F6BDB2" } : { id: "w" + row, color: ["#5B6FB8", "#4A5CA6", "#6C82C4"][Math.abs(row) % 3] };
      } }));
      const ridge = (z, color, shape) => stage.at([0, 0, z], () => stage.plate([[-22, -0.2], [22, -0.2], ...Array.from({ length: 90 }, (_, i) => { const x = 22 - i * 44 / 89; return [x, Math.max(-0.1, shape(x))]; })], 0, { color, steps: [] }));
      ridge(-20, "#A78BC4", (x) => 2.4 + 1.5 * Math.sin(x * 0.42 + 1) + 0.6 * Math.sin(x * 1.1));
      ridge(-14, "#7F74B8", (x) => 1.5 + 1.8 * Math.sin(x * 0.36 + 3.9) + 0.35 * Math.sin(x * 1.3 + 1));
      ridge(-8, "#5A5C9E", (x) => (x < 0 ? 2.6 : 1.4) * ease((Math.abs(x + 0.8) - 2.2) / 5) + 0.18 * Math.sin(x * 2.1) - 0.1);
      // 돛단배
      stage.at([-0.95, 0.02, 2.2], { turn: 1.15, roll: -0.03 }, () => stage.group(() => {
        stage.sheet((u, v) => { const t = v * 2 - 1; const wide = 0.42 * (1 - Math.abs(t) ** 2.6); const a = (u - 0.5) * Math.PI; return [Math.sin(a) * wide, 0.36 - Math.cos(a) * 0.36 + t * t * 0.14, t * 1.25]; }, 20, 40, { color: "#8A4B52" });
        stage.at([0, 0.34, 0.05], () => stage.cyl(0.03, 3.1, { color: "#5B3440" }, { sides: 10 }));
        const sail = (points, color) => stage.at([0, 0.5, 0.05], { turn: -Math.PI / 2 }, () => stage.plate(points, 0, { color, steps: [] }));
        sail([[-0.08, 0], [-1.25, 0.05], [-0.9, 1.1], [-0.08, 2.75]], "#FFF3DC"); sail([[0.08, 0.05], [1.15, 0.02], [0.62, 1.2], [0.08, 2.5]], "#F1A09A");
      }));
      // 가까운 바위와 소나무
      [[-2.05, 6.6, 0.95, 0.95], [-1.15, 7.4, 0.55, 0.36], [1.9, 7.4, 0.8, 0.42]].forEach(([x, z, r, h], k) => stage.at([x, -0.1, z], { turn: k * 1.3 }, () => stage.lathe([[r, 0], [r * 0.92, h * 0.45], [r * 0.6, h * 0.85], [0, h]], { color: "#3F3F78" }, { sides: 7 })));
      stage.at([-2.1, 0.7, 6.6], () => stage.group(() => {
        const trunk = [[0, 0, 0], [0.32, 0.7, 0], [0.2, 1.4, 0], [0.55, 2.1, 0], [0.8, 2.75, 0]];
        stage.tube(smooth(trunk), (t) => 0.13 * (1 - t * 0.6), { color: "#4A2F48" });
        [[0.0, 1.62, 0.6], [0.95, 2.2, 0.62], [0.75, 2.85, 0.66], [0.15, 2.4, 0.44]].forEach(([x, y, r], k) => stage.at([x, y, 0.1 * (k % 2)], () => stage.plate(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU; const s = 1 + 0.1 * Math.sin(a * 7); return [Math.cos(a) * r * s, Math.sin(a) * r * (Math.sin(a) > 0 ? 0.46 : 0.16) * s]; }), 0.05, { color: k % 2 ? "#35577E" : "#2C4672", steps: [] })));
      }));
    }
  },
  {
    title: "모래 언덕의 저녁",
    set: "sunset",
    view: { eye: [0, 0, 10], target: [0, 0, 0], sky: dunes },
    draw() {}
  },
  {
    title: "달항아리와 목련",
    set: "blossom",
    view: {
      eye: [0.1, 1.3, 4.6], target: [0.1, 1.13, 0], fov: 41,
      ambient: ["#C9C4E2", 0.7],
      sun: { from: [-0.75, 0.62, 0.72], color: "#FFEBC8", power: 0.62, reach: 3, center: [0, 0.8, 0] },
      steps: [0.72, 1.02]
    },
    draw(stage) {
      const random = createRandom(9);
      // 벽에 든 창문의 빛
      stage.at([0, -1, -0.95], () => stage.plate([[-3, 0], [3, 0], [3, 4.5], [-3, 4.5]], 0, { color: "#8FA39C", steps: [], paint: (u, v) => {
        const [x, y] = [u + (v - 2) * 0.32, v];
        const [a, b] = [Math.floor((x + 0.42) / 0.62), Math.floor((y - 1.35) / 0.8)];
        const [p, q] = [(x + 0.42) - a * 0.62, y - 1.35 - b * 0.8];
        const isLit = a >= 0 && a < 2 && b >= 0 && b < 2 && p > 0.05 && q > 0.05;
        return isLit ? { id: `l${a},${b}`, color: "#E9E3C2" } : { id: "wall", color: "#8FA39C" };
      } }));
      stage.at([0, -0.08, 0.1], () => stage.box([5, 0.08, 1.9], { color: "#A9714E" })); stage.at([0, -1.2, 0.95], () => stage.box([5, 1.12, 0.05], { color: "#8A5A42" }));
      stage.at([0.02, 0, 0], () => stage.lathe([[0, 0], [0.25, 0], ...smooth([[0.26, 0.05], [0.42, 0.15], [0.55, 0.33], [0.59, 0.53], [0.555, 0.74], [0.44, 0.92], [0.3, 1.01]], 7), [0.285, 1.09], [0.265, 1.09], [0.27, 1.0]], { color: "#F4EFE4" }, { sides: 72 }));
      // 가지
      const limb = (points, thick) => stage.tube(smooth(points), (t) => thick * (1 - t * 0.55), { color: "#6B4A4C", steps: [] }, { sides: 10 });
      limb([[0, 0.75, 0], [0.06, 1.15, 0.03], [-0.12, 1.45, 0.05], [-0.38, 1.72, 0], [-0.62, 2.06, 0.02]], 0.034);
      limb([[0.05, 0.8, 0], [0.14, 1.2, 0], [0.42, 1.48, 0.02], [0.62, 1.86, 0.06], [0.98, 2.08, 0.05]], 0.032);
      limb([[-0.12, 1.45, 0.05], [0.04, 1.72, 0.1], [0.05, 2.06, 0.08]], 0.03);
      limb([[0.42, 1.48, 0.02], [0.72, 1.5, 0.12], [0.95, 1.42, 0.16]], 0.024);
      const petal = (r, wide, open, color) => stage.sheet((u, v) => { const half = wide * Math.sin(Math.PI * clamp(v * 0.94 + 0.04) ** 0.8) ** 0.72; const a = (u - 0.5) * 2; const lean = open * v; return [a * half, r * (Math.sin(Math.min(1.4, lean)) / Math.max(0.2, open) * 0 + v * Math.cos(lean)), r * v * Math.sin(lean) * 0.95 - (1 - a * a) * half * 0.5]; }, 10, 18, { color, steps: [0.78] });
      const bloom = (at, roll, tilt, size, open) => stage.at(at, { roll, tilt }, () => stage.group(() => {
        for (let i = 0; i < 6; i++) stage.at([0, 0, 0], { turn: i / 6 * TAU + 0.3 }, () => petal(size, size * 0.4, i % 2 ? open * 0.55 : open, i % 2 ? "#F9D9DC" : "#FFF3EC"));
        stage.at([0, -0.015, 0], () => stage.ball([size * 0.15, size * 0.13, size * 0.15], { color: "#8A5A5C", steps: [] }));
      }));
      bloom([-0.63, 2.05, 0.03], 0.3, 0.35, 0.36, 0.95); bloom([1.0, 2.08, 0.06], -0.5, 0.4, 0.34, 0.9); bloom([0.05, 2.08, 0.08], 0.05, 0.3, 0.33, 0.55); bloom([-0.36, 1.68, 0.05], 1.1, 0.5, 0.28, 0.8); bloom([0.97, 1.42, 0.17], -1.1, 0.6, 0.29, 0.85);
      [[0.62, 1.85, 0.06, 0.4], [-0.1, 1.46, 0.06, -0.5]].forEach(([x, y, z, roll]) => stage.at([x, y, z], { roll }, () => stage.lathe([[0, 0], [0.045, 0.05], [0.04, 0.12], [0, 0.2]], { color: "#C98A92", steps: [] }, { sides: 16 })));
      // 떨어진 꽃잎과 잔
      [[-0.86, 0.36, 0.5], [-0.62, 0.62, 2.2], [0.42, 0.68, 1.1]].forEach(([x, z, turn]) => stage.at([x, 0.012, z], { turn }, () => stage.sheet((u, v) => [(u - 0.5) * 0.2 * Math.sin(Math.PI * clamp(v * 0.94 + 0.04)), 0.03 * Math.sin(v * 3), v * 0.27], 10, 12, { color: "#FFE6E2", steps: [] })));
      stage.at([0.86, 0, 0.42], () => stage.lathe([[0, 0], [0.1, 0], [0.11, 0.03], [0.17, 0.1], [0.18, 0.2], [0.16, 0.2], [0.15, 0.12], [0, 0.1]], { color: "#7F9FB0" }));
      random();
    }
  },
  {
    title: "레몬과 유리병",
    set: "sea",
    view: {
      eye: [-0.1, 1.4, 4.2], target: [0.04, 0.7, 0], fov: 38,
      ambient: ["#A9B4E6", 0.62],
      sun: { from: [-0.85, 0.6, 0.5], color: "#FFE7B8", power: 0.68, reach: 3, center: [0, 0.4, 0] },
      steps: [0.72, 1.04]
    },
    draw(stage) {
      stage.at([0, -0.5, -1.0], () => stage.plate([[-3, 0], [3, 0], [3, 4], [-3, 4]], 0, { color: "#D98F6C", steps: [], paint: (u, v) => { const x = u - 0.15; const isArch = Math.abs(x) < 1.02 && v < 1.5 || Math.hypot(x, v - 1.5) < 1.02; const isRim = Math.abs(x) < 1.16 && v < 1.5 || Math.hypot(x, v - 1.5) < 1.16; return isArch ? { id: "in", color: "#F2C48A" } : isRim ? { id: "rim", color: "#F9E3BE" } : { id: "out", color: "#D98F6C" }; } }));
      stage.at([0, -0.1, 0], () => stage.box([4.6, 0.1, 1.9], { color: "#5C8F98" })); stage.at([0, -1.4, 0.86], () => stage.box([4.6, 1.3, 0.05], { color: "#3F6F7C", steps: [] }));
      stage.at([-0.25, 0.004, 0.34], { turn: -0.16 }, () => stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 1.9, (v - 0.5) * 0.95]; const over = Math.max(0, z - 0.42); return [x, over ? -over : 0.006, over ? 0.42 : z]; }, 30, 40, { color: "#F3EBDA", steps: [], paint: (u) => { const at = Math.floor(u * 7); return { id: at, color: at % 2 ? "#F3EBDA" : "#8FB8BE" }; } }));
      // 병과 주전자
      stage.at([-0.62, 0, -0.32], () => stage.lathe([[0, 0], [0.25, 0], [0.27, 0.04], ...smooth([[0.27, 0.74], [0.255, 0.85], [0.19, 0.95], [0.11, 1.03], [0.085, 1.14], [0.085, 1.46]]), [0.12, 1.47], [0.12, 1.54], [0.07, 1.54]], { color: "#3E7F8C" }));
      stage.at([-0.12, 0, -0.42], () => stage.lathe([[0, 0], [0.19, 0], ...smooth([[0.2, 0.03], [0.185, 0.36], [0.155, 0.58], [0.11, 0.75], [0.085, 0.88], [0.085, 1.12]]), [0.12, 1.14], [0.12, 1.19], [0.06, 1.19]], { color: "#E8D8B8" }));
      stage.at([0.62, 0, -0.25], () => stage.group(() => {
        stage.lathe([[0, 0], [0.24, 0], ...smooth([[0.26, 0.05], [0.36, 0.2], [0.375, 0.36], [0.32, 0.55], [0.225, 0.74], [0.2, 0.9], [0.27, 1.04]]), [0.25, 1.04], [0.18, 0.92]], { color: "#D5684F" });
        stage.tube(Array.from({ length: 16 }, (_, i) => { const a = -1.15 + i / 15 * 2.5; return [0.24 + Math.cos(a) * 0.29, 0.62 + Math.sin(a) * 0.3, 0]; }), 0.042, { color: "#D5684F" }, { sides: 12 });
      }));
      // 접시와 레몬
      const lemon = (x, y, z, turn, tilt = 0, color = "#F6C93F") => stage.at([x, y, z], { turn, tilt }, () => stage.lathe(smooth([[0, -0.245], [0.035, -0.225], [0.055, -0.185], [0.125, -0.125], [0.165, 0], [0.125, 0.12], [0.055, 0.175], [0.035, 0.215], [0, 0.228]], 4), { color }));
      stage.at([-0.05, 0, 0.32], () => stage.lathe([[0, 0], [0.24, 0], [0.26, 0.03], [0.52, 0.12], [0.54, 0.15], [0.5, 0.14], [0.26, 0.06], [0, 0.05]], { color: "#F7F0E0" }, { sides: 64 }));
      lemon(-0.2, 0.22, 0.3, 0.4, 1.4); lemon(0.14, 0.22, 0.36, 1.3, 1.5, "#F9D75E"); lemon(-0.02, 0.45, 0.3, 2.2, 1.35); lemon(0.74, 0.165, 0.4, 0.9, 1.57);
      stage.at([-0.78, 0.0, 0.46], { turn: 0.5 }, () => stage.group(() => { stage.at([0, 0.16, 0], { tilt: 0.25 }, () => { stage.lathe([[0, 0], [0.16, 0], [0.16, 0.012], [0, 0.012]], { color: "#F6C93F" }); }); }));
      [[0.02, 0.62, 0.32, 0.5, 0.5], [-0.05, 0.6, 0.28, 3.4, 0.4]].forEach(([x, y, z, turn, tilt]) => stage.at([x, y, z], { turn, tilt: -tilt }, () => leaf(stage, 0.36, 0.17, "#4F8F62", { bend: 0.7 })));
    }
  },
  {
    title: "수영장의 오후",
    set: "tropic",
    view: {
      eye: [-5.4, 4.6, 15.2], target: [0.3, 2.15, 0], fov: 41,
      ambient: ["#B8C2F0", 0.62],
      sun: { from: [-0.55, 0.85, 0.6], color: "#FFEFC8", power: 0.62, reach: 10, center: [0, 1, 0] },
      steps: [0.86],
      sky: (x, y) => { const at = Math.floor((y + Math.sin(x * 5) * 0.015) * 7); return { id: "b" + at, color: ["#5FB4D6", "#7CC4DC", "#9AD3E0", "#BDE2DE", "#DDEFD8", "#F3F1D2"][clamp(at / 5) * 5 | 0] }; }
    },
    draw(stage) {
      const random = createRandom(3);
      // 테라스와 물
      const floor = { color: "#F3C9A0", steps: [0.8], paint: (u, v) => ({ id: `${Math.floor(u / 2.6)},${Math.floor(v / 2.4)}`, color: (Math.floor(u / 2.6) + Math.floor(v / 2.4)) % 2 ? "#F3C9A0" : "#EDBB90" }) };
      stage.at([0, -0.3, -4.2], () => stage.box([26, 0.3, 8.4], floor)); stage.at([-8.2, -0.3, 4], () => stage.box([9, 0.3, 8], floor)); stage.at([0.6, -0.3, 7.6], () => stage.box([8.6, 0.3, 1.2], floor)); stage.at([9, -0.3, 4], () => stage.box([8, 0.3, 8], floor));
      stage.at([0.6, -0.14, 3.5], () => stage.box([8.8, 0.001, 7.2], { color: "#3FB4C4", steps: [], paint: (u, v) => { const row = Math.floor((v + Math.sin(u * 1.1 + v) * 0.32) / 1.15); return { id: "w" + row, color: ["#3FB4C4", "#5FC6CE", "#2F9FB6"][Math.abs(row) % 3] }; } }));
      // 집
      stage.at([1.6, 0, -4.3], () => stage.group(() => {
        stage.box([7.6, 2.5, 3], { color: "#FBF3E2" }); stage.at([0, 2.5, 0.5], () => stage.box([8.8, 0.26, 4.6], { color: "#E8745A" }));
        stage.at([-0.9, 0.05, 1.51], () => stage.box([4.4, 2.2, 0.03], { color: "#4F8FA8", steps: [], paint: (u) => ({ id: Math.floor(u / 1.1), color: ["#4F8FA8", "#6FB0C0"][Math.floor(u / 1.1) % 2] }) }));
        stage.at([2.75, 0, 1.51], () => stage.box([0.95, 2.05, 0.06], { color: "#F2B84B", steps: [] }));
        [-4.1, 4.1].forEach((x) => stage.at([x, 0, 2.55], () => stage.box([0.16, 2.5, 0.16], { color: "#FBF3E2", steps: [] })));
      }));
      stage.at([-1.2, 2.76, -4.8], () => stage.box([3.2, 1.7, 2], { color: "#FBF3E2", sides: { 0: { paint: (u, v) => u > 0.6 && u < 2.6 && v > 0.45 && v < 1.35 ? { id: "g", color: "#4F8FA8" } : { id: "w", color: "#FBF3E2" } } } }));
      // 야자나무
      const palm = (x, z, h, lean) => stage.at([x, 0, z], () => stage.group(() => {
        const top = [lean, h, 0];
        stage.tube(Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [lean * t * t, h * t, 0]; }), (t) => 0.17 - t * 0.06, { color: "#B5805A" });
        for (let i = 0; i < 8; i++) stage.at(top, { turn: i / 8 * TAU + 0.2, tilt: -random.range(0.3, 0.75) }, () => blade(stage, random.range(1.9, 2.3), 0.62, i % 2 ? "#2F8F6B" : "#57AE78", 1.7));
      }));
      palm(-2.9, -2.6, 6.3, 0.5); palm(4.9, -0.9, 4.9, -0.7);
      // 누울 의자와 파라솔
      stage.at([-4.3, 0, 4.4], { turn: 0.7 }, () => stage.group(() => { stage.at([0, 0.22, 0.5], () => stage.box([0.8, 0.12, 1.7], { color: "#F2B84B" })); stage.at([0, 0.3, -0.35], { tilt: -0.62 }, () => stage.box([0.8, 1.0, 0.12], { color: "#F2B84B" })); [-0.32, 0.32].forEach((x) => [-0.2, 1.2].forEach((z) => stage.at([x, 0, z], () => stage.box([0.07, 0.24, 0.07], { color: "#8A5A42", steps: [] })))); }));
      stage.at([-4.7, 0, 2.7], () => { stage.cyl(0.045, 2.5, { color: "#8A5A42", steps: [] }, { sides: 10 }); stage.at([0, 2.0, 0], () => stage.lathe([[1.5, 0], [0, 0.72]], { color: "#FBF3E2", steps: [], paint: (u) => ({ id: Math.floor(u / TAU * 8), color: Math.floor(u / TAU * 8) % 2 ? "#E8745A" : "#FBF3E2" }) }, { sides: 48 })); });
      stage.at([0.3, -0.06, 4.4], { tilt: 0.12 }, () => stage.tube(Array.from({ length: 40 }, (_, i) => [Math.sin(i / 40 * TAU) * 0.62, 0, Math.cos(i / 40 * TAU) * 0.62]), 0.2, { color: "#F58A9B", steps: [], paint: (u, v) => ({ id: Math.floor(v * 8), color: Math.floor(v * 8) % 2 ? "#F58A9B" : "#FFF3E2" }) }, { isClosed: true, sides: 20 }));
    }
  },
  {
    title: "바다로 내려가는 계단",
    set: "sea",
    view: {
      eye: [0.15, 5.0, 8.6], target: [0.1, 2.5, 0], fov: 44,
      ambient: ["#AEBBEE", 0.66],
      sun: { from: [-0.6, 0.8, 0.45], color: "#FFF0CC", power: 0.6, reach: 9, center: [0, 2, 0] },
      steps: [0.86],
      sky: (x, y) => y < 0.09 ? { id: "a", color: "#8CC9E2" } : y < 0.17 ? { id: "b", color: "#A9D8E6" } : { id: "c", color: "#CFE9E6" }
    },
    draw(stage) {
      const random = createRandom(21);
      stage.at([0, -4, -40], () => stage.box([160, 0.001, 70], { color: "#2F8FB2", steps: [], paint: (u, v) => { const row = Math.floor(Math.log(Math.max(1, v + 2)) * 2.4 + Math.sin(u * 0.2) * 0.08); return { id: row, color: ["#2F8FB2", "#4AA6C2", "#3A9ABA"][Math.abs(row) % 3] }; } }));
      stage.at([-9, -4, -34], () => stage.sheet((u, v) => [(u - 0.5) * 30, 5.4 * Math.sin(Math.PI * u) ** 0.8 * (1 - v) * (0.8 + 0.2 * Math.sin(u * 14)), v * 5], 60, 6, { color: "#8FA6C8", steps: [] }));
      // 계단
      for (let i = 0; i < 9; i++) stage.at([0, 2.1 - i * 0.42, 4.6 - i * 1.0], () => { stage.at([0, -3, 0], () => stage.box([2.7, 3, 1.0], { color: "#F3E4CB", sides: { 4: { color: i % 2 ? "#F6E8D0" : "#EBD6B8" } } })); });
      // 양쪽 집
      const wall = { color: "#FBF6EA", steps: [0.86] };
      stage.at([-3.1, -3, 1.6], () => stage.box([3.5, 9.2, 3.4], wall)); stage.at([-3.5, -3, -2.6], () => stage.box([4.0, 7.2, 4.6], wall));
      stage.at([3.2, -3, 0.9], () => stage.box([3.7, 7.6, 3.4], wall)); stage.at([3.7, -3, -3.6], () => stage.box([4.4, 5.6, 5], wall));
      stage.at([3.7, 2.6, -3.6], () => stage.lathe([[1.5, 0], ...Array.from({ length: 10 }, (_, i) => { const a = i / 9 * Math.PI / 2; return [Math.cos(a) * 1.5, 0.3 + Math.sin(a) * 1.35]; })], { color: "#3F7FC0" }));
      const arch = (w, h) => [[-w, 0], [w, 0], ...Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * w, h - w + Math.sin(a) * w]; })];
      stage.at([-1.345, 1.05, 1.5], { turn: Math.PI / 2 }, () => { stage.plate(arch(0.62, 2.35), 0.02, { color: "#F2C98C", steps: [] }); stage.plate(arch(0.48, 2.16), 0.04, { color: "#2F6FB0", steps: [], paint: (u) => ({ id: u > 0 ? 1 : 0, color: u > 0 ? "#2F6FB0" : "#3F82C2" }) }); });
      stage.at([1.345, 2.0, 1.2], { turn: -Math.PI / 2 }, () => { stage.plate([[-0.42, 0], [0.42, 0], [0.42, 1.15], [-0.42, 1.15]], 0.03, { color: "#2F6FB0", steps: [], paint: (u) => ({ id: Math.floor((u + 0.42) / 0.42), color: u > 0 ? "#2F6FB0" : "#4C90CC" }) }); });
      stage.at([-1.6, 1.4, -2.4], { turn: Math.PI / 2 }, () => stage.plate([[-0.4, 0], [0.4, 0], [0.4, 1.1], [-0.4, 1.1]], 0.12, { color: "#3F82C2", steps: [] }));
      // 부겐빌레아
      const cloud = (x, y, z, r, color) => stage.at([x, y, z], () => stage.sheet((u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; const s = r * (1 + 0.09 * Math.sin(a * 5 + x) * Math.cos(b) + 0.07 * Math.sin(b * 6 + y)); return [s * Math.cos(b) * Math.sin(a), s * Math.sin(b), s * Math.cos(b) * Math.cos(a)]; }, 40, 24, { color, steps: [0.8] }));
      [[1.5, 4.55, 2.2, 0.62, "#E0528C"], [1.15, 4.1, 2.5, 0.5, "#F07AA8"], [1.75, 4.2, 2.75, 0.55, "#C93F7C"], [1.2, 3.55, 2.35, 0.4, "#E0528C"], [1.45, 3.7, 2.75, 0.34, "#F59ABD"], [1.95, 4.85, 2.6, 0.55, "#F07AA8"], [1.28, 3.12, 2.45, 0.26, "#F07AA8"], [1.6, 4.95, 1.7, 0.45, "#5E9C6B"]].forEach((item) => cloud(...item));
      const pots = (x, y, z, r, color, green) => stage.at([x, y, z], () => { pot(stage, r, r * 1.5, color); for (let i = 0; i < 7; i++) stage.at([0, r * 1.35, 0], { turn: i * 0.9, tilt: -random.range(0.55, 1.25) }, () => blade(stage, r * 2.7, r * 0.95, i % 2 ? green : "#7FB87A", 0.8)); });
      pots(-0.98, 2.1, 4.2, 0.24, "#D9744F", "#4F8F62"); pots(0.98, 1.26, 2.3, 0.22, "#3F82C2", "#3A7756"); pots(-1.0, 0.0, -0.6, 0.22, "#D9744F", "#4F8F62");
    }
  },
  {
    title: "호수에 비친 설산",
    set: "rain",
    view: {
      eye: [0, 1.9, 15], target: [0, 2.5, 0], fov: 41,
      ambient: ["#A3ADE2", 0.62],
      sun: { from: [-0.8, 0.55, 0.42], color: "#FFE2C0", power: 0.72, reach: 24, center: [0, 2, -6] },
      steps: [0.7, 1.02],
      sky: (x, y) => { const isDeep = y > 0.553; const at = Math.max(0, Math.min(5, Math.floor(((isDeep ? 1.106 - y : y) + Math.sin(x * 4 + 1) * 0.02) * 8.5))); return { id: (isDeep ? "w" : "s") + at, color: (isDeep ? ["#4F70AE", "#6584BC", "#809DCA", "#A3B2D2", "#C6B6C8", "#D8BFB4"] : ["#5C7FBE", "#7596CC", "#93AFD8", "#B9C4DE", "#E3CBD2", "#F6D7C0"])[at] }; }
    },
    draw(stage) {
      // 봉우리. 능선마다 빛을 받는 쪽과 그늘이 갈린다.
      const peak = (x0, z0, r, h, seed, flip = 1) => stage.at([x0, 0, z0], () => stage.sheet((u, v) => {
        const a = u * TAU;
        const rib = Math.abs(((u * 6 + seed) % 1) - 0.5) * 2;
        const reach = r * (0.74 + 0.34 * rib + 0.12 * Math.sin(a * 3 + seed)) * v;
        const y = h * (1 - v) ** 1.18 * (1 + 0.14 * (rib - 0.5) * Math.sin(Math.PI * v));
        return [Math.sin(a) * reach, flip * (y - 0.02), Math.cos(a) * reach * 0.8];
      }, 120, 40, { color: "#8C8FB8", paint: (u, v) => { const line = 0.44 + 0.13 * Math.sin(u * TAU * 7 + seed) + 0.05 * Math.sin(u * TAU * 15); return v < line ? { id: "snow", color: flip > 0 ? "#FBF5F0" : "#D3DCEC" } : { id: "rock", color: flip > 0 ? "#7F83B0" : "#6F86B4" }; } }));
      [1, -1].forEach((flip) => { peak(0.6, -9, 7.2, 8.0, 0.3, flip); peak(-6.6, -11, 6, 5.8, 0.75, flip); peak(7.4, -12, 5.6, 5.2, 0.1, flip); });
      // 물가의 숲
      [1, -1].forEach((flip) => stage.at([0, 0, -2.2], () => stage.plate([[-16, 0], [16, 0], ...Array.from({ length: 129 }, (_, i) => { const x = 16 - i / 4; const edge = 0.55 + 0.4 * ease((Math.abs(x) - 1.2) / 5); return [x, flip * (i % 2 ? edge * (1.1 + 0.4 * Math.sin(i * 1.7)) : edge * 0.62)]; })].map(([x, y]) => [x, y]), 0, { color: flip > 0 ? "#3F6F74" : "#4F7F96", steps: [] })));
      // 물결에 끊긴 빛
      [[-1.1, 3.2, 1.5], [1.7, 1.2, 1.2], [0.2, 5.6, 1.1], [-1.9, 6.8, 0.8], [1.3, 6.4, 0.7]].forEach(([x, z, w]) => stage.at([x, 0.002, z], () => stage.sheet((u, v) => [(u - 0.5) * 2 * w, 0, (v - 0.5) * 0.3 * w * Math.max(0, 1 - Math.abs(u * 2 - 1) ** 2)], 40, 2, { color: "#DCE6F2", steps: [] })));
      // 나무배와 물가 바위
      stage.at([1.25, 0.05, 8.2], { turn: -0.95 }, () => stage.group(() => { stage.sheet((u, v) => { const t = v * 2 - 1; const wide = 0.5 * (1 - Math.abs(t) ** 2.4); const a = (u - 0.5) * Math.PI; return [Math.sin(a) * wide, 0.36 - Math.cos(a) * 0.36 + t * t * 0.17, t * 1.5]; }, 24, 40, { color: "#C2624A" }); [-0.5, 0.45].forEach((z) => stage.at([0, 0.26, z], () => stage.box([0.82, 0.05, 0.24], { color: "#F2C98C", steps: [] }))); }));
      [[-2.6, 9.4, 1.1, 0.55], [-3.6, 8.4, 0.9, 0.7], [-1.7, 9.9, 0.55, 0.28], [3.4, 9.8, 0.8, 0.4]].forEach(([x, z, r, h], k) => stage.at([x, -0.05, z], { turn: k }, () => stage.lathe([[r, 0], [r * 0.9, h * 0.5], [r * 0.5, h * 0.92], [0, h]], { color: "#6A6E96" }, { sides: 9 })));
    }
  },
  {
    title: "볕이 드는 의자",
    set: "autumn",
    view: {
      eye: [-2.6, 2.05, 6.3], target: [0.05, 1.22, 0], fov: 37,
      ambient: ["#C0B6E6", 0.62],
      sun: { from: [-0.5, 0.62, 0.8], color: "#FFE3B4", power: 0.62, reach: 5, center: [0, 1, 0] },
      steps: [0.74, 1.04]
    },
    draw(stage) {
      const random = createRandom(17);
      stage.at([0, 0, -1.3], () => stage.plate([[-6, 0], [6, 0], [6, 5], [-6, 5]], 0, { color: "#C9826A", steps: [0.8], paint: (u, v) => {
        const [x, top] = [u + 0.35, 1.95];
        const far = v < top ? Math.abs(x) : Math.hypot(x, v - top);
        if (v < 0.62 || far > 1.0) return { id: "wall", color: "#C9826A" };
        if (far > 0.86 || v < 0.76) return { id: "frame", color: "#F6E7CC" };
        if (Math.hypot(x - 0.26, v - 2.2) < 0.26) return { id: "sun", color: "#FFE9A8" };
        if (v < 1.15 + 0.22 * Math.sin(x * 2.4 + 0.6)) return { id: "h1", color: "#5E8F7C" };
        if (v < 1.5 + 0.2 * Math.sin(x * 2 + 3.2)) return { id: "h2", color: "#8FB59A" };
        return v < 2.05 ? { id: "low", color: "#F9D3A0" } : { id: "sky", color: "#F4B58E" };
      } }));
      stage.at([0, -0.02, 0.8], () => stage.box([12, 0.02, 4.4], { color: "#B9835C", steps: [0.8] }));
      stage.at([0.25, 0.004, 0.55], () => stage.lathe([[1.75, 0], [1.75, 0.012], [1.35, 0.014], [1.35, 0.015], [0, 0.016]], { color: "#EBD9B8", steps: [0.8], paint: (u, v) => v < 0.0135 ? { id: "r", color: "#4F7F7C" } : { id: "c", color: "#EBD9B8" } }, { sides: 80 }));
      // 안락의자
      stage.at([0.3, 0, 0.35], { turn: -0.35 }, () => stage.group(() => {
        const cloth = { color: "#2F7A78" };
        [[-0.5, 0.42], [0.5, 0.42], [-0.45, -0.45], [0.45, -0.45]].forEach(([x, z]) => stage.at([x, 0, z], { roll: x * 0.2 }, () => stage.cyl(0.03, 0.34, { color: "#8A5A3C", steps: [] }, { top: 0.045, sides: 12 })));
        stage.at([0, 0.32, 0], () => cushion(stage, [1.35, 0.26, 1.15], cloth)); stage.at([0, 0.52, 0.08], () => cushion(stage, [0.92, 0.24, 0.96], { color: "#3F928C" }));
        stage.at([0, 0.42, -0.46], { tilt: -0.2 }, () => cushion(stage, [1.3, 1.28, 0.32], cloth)); [-1, 1].forEach((side) => stage.at([side * 0.62, 0.4, 0.06], () => cushion(stage, [0.26, 0.56, 1.1], cloth)));
        stage.at([0.14, 0.76, -0.18], { tilt: -0.3, roll: 0.2 }, () => cushion(stage, [0.6, 0.5, 0.2], { color: "#F2B65A", steps: [0.8] }, 0.5));
      }));
      // 화초
      stage.at([1.75, 0, -0.35], () => { pot(stage, 0.27, 0.44, "#F3E6CE"); for (let i = 0; i < 11; i++) stage.at([0, 0.4, 0], { turn: i * 2.399, tilt: -random.range(0.72, 1.42) }, () => blade(stage, random.range(0.95, 1.4), 0.36, ["#3A7756", "#5B9A6A", "#2F6550"][i % 3], 0.9)); });
      // 전등
      stage.at([-1.35, 0, -0.35], () => { stage.lathe([[0, 0], [0.22, 0], [0.22, 0.03], [0, 0.05]], { color: "#4A3440", steps: [] }); stage.tube(Array.from({ length: 30 }, (_, i) => { const t = i / 29; const a = Math.PI * Math.max(0, (t - 0.45) / 0.55); return t < 0.45 ? [0, t / 0.45 * 1.95, 0] : [0.34 - Math.cos(a) * 0.34, 1.95 + Math.sin(a) * 0.36, 0]; }), 0.022, { color: "#4A3440", steps: [] }, { sides: 8 }); stage.at([0.68, 1.62, 0], () => stage.lathe([[0.3, 0], [0.27, 0.16], [0.16, 0.29], [0.03, 0.35]], { color: "#F2B65A", steps: [0.8] })); });
      // 책과 잔을 놓은 작은 탁자
      stage.at([-0.95, 0, 0.95], () => stage.group(() => { stage.cyl(0.05, 0.5, { color: "#8A5A3C", steps: [] }, { sides: 14 }); stage.cyl(0.2, 0.03, { color: "#8A5A3C", steps: [] }); stage.at([0, 0.5, 0], () => stage.cyl(0.38, 0.045, { color: "#C98B5A", steps: [0.8] })); stage.at([-0.08, 0.545, 0.02], { turn: 0.4 }, () => stage.box([0.34, 0.07, 0.25], { color: "#C2505A", steps: [0.8] })); stage.at([0.2, 0.545, 0.1], () => stage.lathe([[0, 0], [0.055, 0], [0.075, 0.12], [0.065, 0.12], [0.05, 0.03]], { color: "#F6EFE0", steps: [] })); }));
    }
  }
].map((scene) => ({ category: "빛과 그림자", engrave: { limit: 22, least: 420, thin: 9, weight: 1.12 }, ...scene }));
