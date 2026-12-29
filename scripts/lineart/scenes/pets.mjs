// 곁에 있는 동물. 얼굴을 자세히 그리기보다 앉은 모습과 뒷모습, 놓인 자리로 보여 준다.
import { cells, cloud, createRandom, leaf, nightSky, path, planks, plant, pot, ring, scales, stripes } from "./props.mjs";

const TAU = Math.PI * 2;
const flatDown = { tilt: -Math.PI / 2 };
const fan = (x, y, cx, cy, first, step, colors) => { const far = Math.hypot(x - cx, (y - cy) * 1.34); const at = far < first ? 0 : 1 + Math.min(colors.length - 2, Math.floor((far - first) / step)); return { id: "f" + at, color: colors[at] }; };

// 몸을 말고 자는 고양이. 앞을 보고 눕는다.
function sleepingCat(stage, coat, band, belly) {
  const fur = { color: coat, steps: [0.66], paint: (u, v) => { const k = Math.sin(u * TAU * 5.5) * 0.5 + 0.5; return v > 0.56 && k > 0.62 && v < 0.93 ? { id: Math.floor(u * 11), color: band } : undefined; } };
  stage.group(() => {
    stage.at([0, 0.27, 0], () => stage.ball([0.72, 0.36, 0.5], fur, { sides: 64 }));
    stage.at([0.42, 0.2, 0.12], () => stage.ball([0.36, 0.26, 0.38], { color: coat, steps: [0.66] }));
    stage.tube(path([[0.72, 0.12, -0.1], [0.78, 0.1, 0.32], [0.38, 0.09, 0.58], [-0.12, 0.09, 0.6]], 8), (t) => t > 0.98 ? 0.004 : 0.1 - t * 0.035, { color: coat, steps: [0.66], paint: (u, v) => { const k = Math.floor(v * 9); return { id: k, color: v > 0.88 ? belly : k % 2 ? band : coat }; } }, { sides: 18 });
    stage.at([-0.44, 0.23, 0.36], { turn: -0.25, tilt: 0.3 }, () => {
      stage.ball([0.27, 0.215, 0.23], { color: coat, steps: [0.66] });
      [-1, 1].forEach((side) => stage.at([side * 0.155, 0.13, 0], { roll: -side * 0.36 }, () => { stage.plate([[-0.1, 0], [0.1, 0], [0.012, 0.2], [-0.012, 0.2]], 0.05, { color: coat }); stage.at([0, 0.015, 0.051], () => stage.plate([[-0.058, 0], [0.058, 0], [0, 0.135]], 0, { color: "#F4B5A8", steps: [] })); }));
      [-0.075, 0, 0.075].forEach((x) => stage.at([x, 0.12, 0.165], { tilt: -0.7 }, () => stage.plate([[-0.016, -0.05], [0.016, -0.05], [0.012, 0.06], [-0.012, 0.06]], 0.012, { color: band, steps: [] })));
      stage.at([0, -0.07, 0.185], () => stage.ball([0.105, 0.075, 0.07], { color: belly, steps: [] }));
      stage.at([0, -0.03, 0.252], () => stage.ball([0.024, 0.017, 0.014], { color: "#D9776B", steps: [] }, { sides: 12 }));
      [-1, 1].forEach((side) => { stage.wire(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8); return [side * 0.108 + Math.cos(a) * 0.052, 0.025 + Math.sin(a) * 0.026, 0.235 - Math.abs(Math.cos(a)) * 0.012]; }), 4); [0, 0.03].forEach((lift) => stage.wire([[side * 0.08, -0.07 + lift, 0.24], [side * 0.3, -0.09 + lift * 2.4, 0.16]], 1.6)); });
    });
    stage.at([-0.12, 0.07, 0.52], { turn: -0.9 }, () => stage.ball([0.1, 0.075, 0.2], { color: belly, steps: [0.66] }));
  });
}

// 등을 보이고 앉은 고양이. 꼬리를 뒤로 늘어뜨린다. tail 은 꼬리가 휘는 쪽(-1, 1)
function catFromBehind(stage, coat, band, { look = 0, tail = 1 } = {}) {
  const fur = { color: coat, steps: [0.64], paint: band ? (u, v) => { const k = Math.floor(v / 0.045); return Math.abs(((u + Math.PI) % TAU) - Math.PI) > 2.3 - 0.35 * Math.sin(v * 60) && k % 2 && v > 0.06 && v < 0.27 ? { id: k, color: band } : undefined; } : undefined };
  stage.group(() => {
    stage.lathe([[0, 0], [0.13, 0.004], [0.158, 0.05], [0.15, 0.12], [0.122, 0.2], [0.098, 0.26], [0.074, 0.31], [0, 0.34]], fur, { sides: 64 });
    [-1, 1].forEach((side) => stage.at([side * 0.105, 0.055, 0.02], () => stage.ball([0.066, 0.066, 0.09], { color: coat, steps: [0.64] })));
    stage.tube(path([[0, 0.05, 0.13], [tail * 0.05, 0.01, 0.2], [tail * 0.12, -0.1, 0.29], [tail * 0.05, -0.2, 0.4], [tail * 0.1, -0.27, 0.48]], 7), (t) => t > 0.97 ? 0.002 : 0.027 - t * 0.006, { color: coat, steps: [0.64], paint: (u, v) => band && Math.floor(v * 9) % 2 ? { id: Math.floor(v * 9), color: band } : undefined }, { sides: 14 });
    stage.at([0, 0.378, 0], { turn: look }, () => {
      stage.ball([0.096, 0.08, 0.083], { color: coat, steps: [0.64] });
      [-1, 1].forEach((side) => stage.at([side * 0.054, 0.045, 0], { roll: -side * 0.3 }, () => stage.plate([[-0.038, 0], [0.038, 0], [0.007, 0.085], [-0.007, 0.085]], 0.024, { color: coat })));
    });
  });
}

// 금붕어. 오른쪽을 보고 헤엄친다.
function goldfish(stage, size, tones) {
  stage.at([0, 0, 0], { scale: size }, () => stage.group(() => {
    const body = [[0.0, 1.0], [0.17, 0.93], [0.36, 0.68], [0.46, 0.3], [0.42, -0.1], [0.26, -0.55], [0.11, -0.82], [0.08, -0.92]];
    stage.at([0, 0, 0], { roll: -Math.PI / 2 }, () => stage.at([0, 0, 0], { scale: [1, 1, 0.72] }, () => stage.lathe([...body].reverse(), { color: tones[0], steps: [0.72], paint: (u, v) => v > 0.5 ? { id: "head", color: tones[1] } : scales(16, 9, (a, b, at, row) => tones[(at + row) % 2 ? 0 : 2])(u / TAU, (v + 0.92) / 1.42) }, { sides: 48 })));
    const fin = (points, color, z = 0) => stage.at([0, 0, z], () => stage.sheet((u, v) => { const [a, b] = points; const t = u * (a.length - 1); const [i, f] = [Math.min(a.length - 2, Math.floor(t)), t - Math.min(a.length - 2, Math.floor(t))]; const from = a[i].map((n, k) => n + (a[i + 1][k] - n) * f); const to = b[i].map((n, k) => n + (b[i + 1][k] - n) * f); return [from[0] + (to[0] - from[0]) * v, from[1] + (to[1] - from[1]) * v, Math.sin(v * 3 + u * 5) * 0.06]; }, 24, 8, { color, steps: [], paint: (u) => ({ id: Math.floor(u * 6), color: Math.floor(u * 6) % 2 ? color : tones[3] }) }));
    fin([[[-0.78, 0.08], [-0.84, 0], [-0.78, -0.08]], [[-1.52, 0.86], [-1.24, 0.12], [-1.78, 0.02]]], tones[0]); fin([[[-0.78, 0.04], [-0.84, -0.02], [-0.78, -0.1]], [[-1.78, 0.0], [-1.26, -0.2], [-1.46, -0.88]]], tones[0], 0.03);
    fin([[[-0.4, 0.33], [0.05, 0.42], [0.36, 0.4]], [[-0.62, 0.72], [-0.2, 0.86], [0.12, 0.74]]], tones[0]); fin([[[-0.42, -0.3], [-0.26, -0.36], [-0.1, -0.4]], [[-0.78, -0.62], [-0.6, -0.74], [-0.4, -0.7]]], tones[0]);
    stage.at([0.18, -0.12, 0.3], { roll: -0.5 }, () => stage.sheet((u, v) => [-(v * 0.44), (u - 0.5) * (0.1 + v * 0.3), 0.04 + v * 0.12], 8, 4, { color: tones[3], steps: [] }));
    stage.at([0.62, 0.1, 0.25], () => { stage.ball([0.1, 0.1, 0.05], { color: "#FFFDF6", steps: [] }); stage.at([0.01, 0, 0.035], () => stage.ball([0.055, 0.055, 0.03], { color: "#1B1B1B", ink: true })); });
  }));
}

export const PETS = [
  {
    title: "볕 드는 창가의 고양이",
    category: "동물과 자연",
    set: "autumn",
    view: {
      eye: [-0.55, 1.9, 5.3], target: [0, 1.08, 0], fov: 42,
      ambient: ["#C0BCEE", 0.62],
      sun: { from: [0.55, 0.85, 0.75], color: "#FFE7B8", power: 0.6, reach: 5, center: [0, 0.8, 0] },
      steps: [0.64, 1.0],
      sky: (x, y) => fan(x, y, 0.7, 0.2, 0.08, 0.11, ["#FFF6D0", "#FFE6A8", "#FFD79A", "#FBC79E", "#F4B7A8", "#E3AAB8"])
    },
    draw(stage) {
      const random = createRandom(5);
      // 창밖의 언덕과 집
      const hill = (z, color, shape) => stage.at([0, 0, z], () => stage.plate([[-7, -2], [7, -2], ...Array.from({ length: 50 }, (_, i) => { const x = 7 - i * 14 / 49; return [x, shape(x)]; })], 0, { color, steps: [] }));
      hill(-9, "#9BB7C4", (x) => 1.1 + 0.42 * Math.sin(x * 0.9 + 1)); hill(-7.5, "#8FBF8A", (x) => 0.62 + 0.3 * Math.sin(x * 0.8 + 3)); hill(-6, "#6BA56E", (x) => 0.2 + 0.26 * Math.sin(x * 0.9 + 5));
      stage.at([-0.9, 0.62, -7.2], { turn: 0.4 }, () => stage.group(() => { stage.box([0.8, 0.45, 0.5], { color: "#FFF1DC" }); [1, -1].forEach((s) => stage.at([0, 0.45, 0], () => stage.sheet((u, v) => [(u - 0.5) * 0.92, 0.34 * (1 - v), s * v * 0.32], 1, 1, { color: "#D9614C" }))); }));
      // 창틀
      stage.group(() => { const frame = { color: "#FFFDF6", steps: [0.72] }; [[-1.45, 0.14], [1.45, 0.14], [0, 0.08]].forEach(([x, w]) => stage.at([x, 0, -0.62], () => stage.box([w, 3.2, 0.14], frame))); [1.34, 2.62].forEach((y) => stage.at([0, y, -0.62], () => stage.box([2.9, 0.08, 0.14], frame))); });
      [-1, 1].forEach((s) => stage.sheet((u, v) => [s * (1.2 + u * 0.72), 2.9 - v * 2.9, -0.3 + Math.sin(u * TAU * 2.5) * 0.07], 50, 4, { color: s < 0 ? "#F2A08B" : "#F2A08B", steps: [0.72], paint: undefined }));
      stage.at([0, -0.14, 0.28], () => stage.box([6, 0.14, 1.9], { color: "#D99E68", steps: [0.7], sides: { 4: { paint: planks(["#D99E68", "#CC8F58", "#E3AF7C"], 0.32, 2.4) } } }));
      stage.at([0, -2.14, 1.1], () => stage.box([8, 2, 0.1], { color: "#8FB7A8", steps: [0.72], paint: stripes(["#8FB7A8", "#9FC5B4"], 0.42) }));
      // 방석과 고양이
      stage.at([-0.06, 0, 0.35], () => stage.group(() => { stage.sheet((u, v) => { const k = (value) => Math.sign(value) * Math.abs(value) ** 0.42; const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; return [1.12 * k(Math.cos(b)) * k(Math.sin(a)), 0.12 + 0.12 * k(Math.sin(b)), 0.66 * k(Math.cos(b)) * k(Math.cos(a))]; }, 64, 20, { color: "#5B86A8", steps: [0.72], paint: undefined }); for (let i = 0; i < 4; i++) stage.at([(i % 2 ? 1 : -1) * 1.0, 0.12, (i < 2 ? 1 : -1) * 0.56], () => stage.ball([0.075, 0.075, 0.075], { color: "#F2C25B" }, { sides: 16 })); }));
      stage.at([-0.02, 0.22, 0.33], { scale: 1.12 }, () => sleepingCat(stage, "#F2A95B", "#D9803F", "#FFF1DC"));
      // 화분
      stage.at([1.3, 0, -0.12], () => stage.group(() => { pot(stage, 0.24, 0.38, "#E8785A"); stage.at([0, 0.34, 0], () => plant(stage, random, { count: 11, length: 0.62, wide: 0.3, colors: ["#4A8F5C", "#6BAA60", "#3B7A50"], rise: [0.5, 1.35], bend: 0.9, stem: 0.18 })); }));
      stage.at([-1.36, 0, -0.16], () => stage.group(() => { pot(stage, 0.2, 0.3, "#FFFDF6"); stage.at([0, 0.28, 0], () => { for (let i = 0; i < 5; i++) stage.at([Math.sin(i * 1.3) * 0.08, 0, Math.cos(i * 1.3) * 0.08], { roll: (i - 2) * 0.1 }, () => stage.lathe([[0.05, 0], [0.075, 0.2], [0.06, 0.55 + (i % 3) * 0.16], [0, 0.68 + (i % 3) * 0.16]], { color: i % 2 ? "#6BAA60" : "#4A8F5C", steps: [0.72] }, { sides: 8 })); }); }));
      stage.at([1.28, 0, 0.78], { turn: -0.4 }, () => { [["#C9434F", 0.62, 0.1], ["#F0E3C4", 0.56, 0.08], ["#2F6F8F", 0.5, 0.09]].reduce((y, [color, w, h], i) => { stage.at([0, y, 0], { turn: i * 0.16 }, () => stage.box([w, h, w * 0.7], { color })); return y + h; }, 0); });
    },
    engrave: { limit: 34, least: 190 }
  },
  {
    title: "노을을 보는 강아지",
    category: "동물과 자연",
    set: "sunset",
    view: {
      eye: [0.35, 1.5, 6.0], target: [0, 1.28, 0], fov: 38,
      ambient: ["#C6B4EC", 0.68],
      sun: { from: [0.15, 0.55, -0.8], color: "#FFD9A0", power: 0.55, reach: 6, center: [0, 0.8, 0] },
      steps: [0.76],
      sky: (x, y) => fan(x, y, 0.5, 0.4, 0.13, 0.095, ["#FFF6CE", "#FFE09A", "#FFC588", "#FBA585", "#EE8A92", "#CF7DA6", "#A476B4", "#7E70B8"])
    },
    draw(stage) {
      stage.at([0, -0.5, -20], () => stage.box([60, 0.001, 44], { color: "#7E70B8", steps: [], paint: (u, v) => { const [x, z] = [u - 30, 2 - v]; const row = Math.floor(Math.log(Math.max(0.4, 6 - z)) * 3.4); const way = 0.62 + (row % 2 ? 0.5 : 0.1) + Math.max(0, -z) * 0.028; return Math.abs(x) < way ? { id: "m" + row, color: row % 2 ? "#FFD79A" : "#FBB48A" } : { id: "w" + row, color: ["#8C78BE", "#7468B0", "#A183C2"][Math.abs(row) % 3] }; } }));
      [[-9.5, 1.5, "#8468AE"], [8.5, 1.1, "#8468AE"]].forEach(([x, h, color]) => stage.at([x, -0.5, -20], () => stage.plate([[-7, 0], [7, 0], ...Array.from({ length: 24 }, (_, i) => { const a = Math.PI * i / 23; return [Math.cos(a) * 7, h * 2.2 * Math.sin(a) ** 0.8 * (1 + 0.16 * Math.sin(a * 9))]; })], 0, { color, steps: [] })));
      // 나무 다리
      stage.at([0, -0.14, 0.4], () => { stage.box([3.3, 0.14, 5.2], { color: "#A8697A", steps: [], sides: { 4: { paint: (u, v) => { const k = Math.floor(v / 0.43); return { id: k, color: ["#B97A80", "#A8697A", "#C78C88"][k % 3] }; } } } }); });
      [[-1.55, -1.9], [1.55, -1.9]].forEach(([x, z]) => stage.at([x, -0.9, z], () => stage.group(() => { stage.cyl(0.15, 1.9, { color: "#8A5570", steps: [] }, { sides: 20 }); stage.at([0, 1.55, 0], () => stage.lathe([[0.17, 0], [0.18, 0.1], [0.17, 0.2]], { color: "#F6D9A8", steps: [] }, { sides: 20 })); })));
      // 뒷모습의 시바
      stage.at([0, 0, 0.5], { scale: 1.45 }, () => stage.group(() => {
        const coat = { color: "#E59A54", steps: [0.76] };
        stage.lathe([[0, 0], [0.36, 0.01], [0.43, 0.14], [0.39, 0.38], [0.29, 0.62], [0.235, 0.8], [0.2, 0.92], [0, 0.98]], coat, { sides: 56 });
        [-1, 1].forEach((s) => { stage.at([s * 0.3, 0.14, 0.05], () => stage.ball([0.17, 0.17, 0.25], coat)); stage.at([s * 0.33, 0.045, 0.24], () => stage.ball([0.08, 0.05, 0.13], { color: "#FFF1DC", steps: [] })); });
        stage.at([0, 0.79, 0], () => stage.lathe([[0.232, 0], [0.25, 0.03], [0.236, 0.075]], { color: "#D9434A", steps: [] }, { sides: 48 }));
        stage.at([0, 1.07, -0.03], { turn: -0.22 }, () => { stage.ball([0.265, 0.235, 0.24], coat); [-1, 1].forEach((s) => { stage.at([s * 0.155, 0.155, 0], { roll: -s * 0.22 }, () => stage.plate([[-0.095, 0], [0.095, 0], [0.02, 0.2], [-0.02, 0.2]], 0.07, coat)); stage.at([s * 0.215, -0.06, -0.06], () => stage.ball([0.09, 0.12, 0.13], { color: "#FFF1DC", steps: [] })); }); });
        // 말린 꼬리
        stage.at([0.03, 0.36, 0.4], () => stage.tube(Array.from({ length: 26 }, (_, i) => { const t = i / 25; const a = -1.5 + t * 5.2; const r = 0.2 * (1 - t * 0.55); return [Math.cos(a) * r, Math.sin(a) * r + 0.06, 0.05 + t * 0.05]; }), (t) => 0.095 * (1 - t * 0.35), { color: "#E59A54", steps: [], paint: (u, v) => v > 0.62 ? { id: 1, color: "#FFF1DC" } : undefined }, { sides: 20 }));
      }));
      stage.at([-1.1, 0, 1.25], () => stage.group(() => stage.ball([0.17, 0.17, 0.17], { color: "#7CC8C0", steps: [], paint: (u, v) => Math.abs(v - 0.5 - 0.17 * Math.sin(u * TAU * 2)) < 0.05 ? { id: 1, color: "#FFFDF6" } : undefined })));
      [[-1.2, 3.35, 0.16], [-0.72, 3.62, 0.12], [1.25, 3.2, 0.14]].forEach(([x, y, w]) => stage.wire([[x - w, y + w * 0.5, 0], [x - w * 0.4, y + w * 0.62, 0], [x, y, 0], [x + w * 0.4, y + w * 0.62, 0], [x + w, y + w * 0.5, 0]], 3));
    },
    engrave: { limit: 34, least: 600 }
  },
  {
    title: "지붕 위의 고양이들",
    category: "동물과 자연",
    set: "night",
    view: {
      eye: [0.3, 2.5, 6.2], target: [0, 2.1, 0], fov: 38,
      ambient: ["#A9A8EA", 0.62],
      sun: { from: [0.3, 0.8, 0.5], color: "#E6E4FF", power: 0.42, reach: 6, center: [0, 1.4, 0] },
      steps: [0.62, 0.9],
      sky: nightSky(createRandom(8), { bands: [{ to: 0.16, color: "#2C3274" }, { to: 0.3, color: "#3B4290" }, { to: 0.44, color: "#5A55A4" }, { to: 0.56, color: "#8468B4" }, { to: 2, color: "#B884BC" }], stars: 18, below: 0.42, moon: { x: 0.5, y: 0.3, r: 0.2, color: "#FFF0C4", halo: ["#8A86CC", "#6A68B8"], craters: [[-0.35, -0.3, 0.2], [0.3, 0.1, 0.17], [-0.1, 0.45, 0.15], [0.45, -0.4, 0.1]] } })
    },
    draw(stage) {
      const random = createRandom(23);
      // 멀리 보이는 동네
      for (let k = 0; k < 2; k++) for (let x = -5; x < 5;) { const w = random.range(0.7, 1.2); const h = random.range(1.3, 2.1) - k * 0.35; const tone = k ? "#3B4186" : "#5A5AA2"; const [cx, z] = [x + w / 2, -6 + k * 1.6]; stage.at([cx, 0, z], () => stage.group(() => { stage.box([w, h, 0.6], { color: tone, steps: [], sides: { 0: { paint: (u, v) => { const [a, b] = [Math.floor(u / 0.26), Math.floor((h - v) / 0.34)]; const [p, q] = [u / 0.26 - a, (h - v) / 0.34 - b]; return p > 0.24 && p < 0.78 && q > 0.28 && q < 0.82 && (a * 5 + b * 3 + k) % 4 < 2 ? { id: `${a},${b}`, color: (a + b) % 2 ? "#FFD98A" : "#FFB86A" } : { id: "wall", color: tone }; } } } }); [1, -1].forEach((s) => stage.at([0, h, 0], () => stage.sheet((u, v) => [(u - 0.5) * w * 1.08, 0.36 * (1 - v), s * v * 0.36], 1, 1, { color: k ? "#8A4F78" : "#7C5C9C", steps: [] }))); })); x += w + 0.05; }
      // 앞의 기와지붕
      stage.sheet((u, v) => [(u - 0.5) * 7.4, 1.5 - v * 2.1, v * 2.7], 120, 20, { color: "#B5586A", steps: [0.66], paint: (u, v) => { const row = Math.floor(v * 7); const at = u * 19 + (row % 2) * 0.5; const k = Math.floor(at); const drop = 0.24 * Math.sqrt(Math.max(0, 1 - ((at - k) * 2 - 1) ** 2)); const real = v * 7 - row < drop && row > 0 ? row - 1 : row; const at2 = u * 19 + (real % 2) * 0.5; const k2 = Math.floor(at2); return { id: `${k2},${real}`, color: ["#C9606A", "#B5586A", "#D9746E", "#A34E68"][Math.abs(k2 * 3 + real * 5 + (k2 * real) % 3) % 4] }; } });
      stage.at([0, 1.5, 0], { roll: Math.PI / 2 }, () => stage.at([0, -3.7, 0], () => { for (let i = 0; i < 12; i++) stage.at([0, i * 0.62, 0], () => stage.lathe([[0.14, 0], [0.17, 0.04], [0.15, 0.6]], { color: i % 2 ? "#8A4468" : "#9C4E6C", steps: [0.66] }, { sides: 24 })); }));
      // 굴뚝
      stage.at([1.9, 1.1, -0.5], () => stage.group(() => { stage.box([0.62, 1.25, 0.5], { color: "#A8607A", paint: (u, v) => { const row = Math.floor(v / 0.155); const at = Math.floor(u / 0.3 + (row % 2) * 0.5); return { id: `${at},${row}`, color: ["#A8607A", "#B9708A", "#98546E"][(at + row * 2) % 3] }; } }); stage.at([0, 1.25, 0], () => stage.box([0.74, 0.1, 0.6], { color: "#7C5C9C" })); [-0.14, 0.14].forEach((x) => stage.at([x, 1.35, 0], () => stage.cyl(0.09, 0.26, { color: "#D9746E" }, { sides: 20 }))); }));
      // 달을 보는 세 마리
      [[-0.95, "#5A5480", null, -0.25, 2.3, -1], [0.0, "#F2A95B", "#D9803F", 0.12, 2.75, 1], [0.92, "#F1E8E0", null, 0.35, 2.15, 1]].forEach(([x, coat, band, look, size, tail]) => stage.at([x, 1.6, 0], { scale: size }, () => catFromBehind(stage, coat, band, { look, tail })));
    },
    engrave: { limit: 34, least: 185 }
  },
  {
    title: "어항 속 금붕어",
    category: "동물과 자연",
    set: "sea",
    view: {
      eye: [-0.4, 2.7, 7.6], target: [0.02, 1.5, 0], fov: 34,
      ambient: ["#C2D2F4", 0.66],
      sun: { from: [-0.6, 0.9, 0.7], color: "#FFF0CC", power: 0.5, reach: 6, center: [0, 1.2, 0] },
      steps: [0.72, 1.02],
      sky: (x, y) => { const k = Math.floor(x * 6 + 0.5); return { id: "w" + k, color: k % 2 ? "#F7CDB8" : "#FADCC8" }; }
    },
    draw(stage) {
      const random = createRandom(19);
      stage.at([0, -0.02, 0], () => stage.box([20, 0.001, 7], { color: "#B97A4C", steps: [0.72], paint: planks(["#B97A4C", "#C98B5A", "#A86C42"], 0.75, 5) }));
      // 물. 뒤쪽 벽에 물결의 띠가 비친다.
      const R = 1.72;
      const bowl = (v) => { const a = -1.12 + v * 2.05; return [Math.cos(a) * R, 1.62 + Math.sin(a) * R * 0.94]; };
      stage.group(() => {
        stage.sheet((u, v) => { const [r, y] = bowl(v * 0.86); const a = Math.PI / 2 + u * Math.PI; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, 48, 30, { color: "#8FD0E0", steps: [], glow: 1, paint: (u, v) => { const k = Math.floor((v + Math.sin(u * 14) * 0.02) * 5.2); return { id: k, color: ["#4FA9C4", "#66B9CE", "#7CC8D8", "#97D6E0", "#B5E3E8", "#CDEEF0"][Math.max(0, Math.min(5, k))] }; } });
        // 유리의 테두리
        const [rTop, yTop] = bowl(1.0); stage.at([0, yTop, 0], () => stage.tube(ring(rTop, 64), 0.075, { color: "#E3F4F4", steps: [] }, { sides: 12, isClosed: true }));
        stage.sheet((u, v) => { const [r, y] = bowl(0.86 + v * 0.14); const a = Math.PI / 2 + u * Math.PI; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, 48, 4, { color: "#E9F6F4", steps: [] });
        [[-1, 0], [1, 0]].forEach(([s]) => stage.tube(Array.from({ length: 30 }, (_, i) => { const [r, y] = bowl(i / 29); return [s * r, y, 0]; }), 0.035, { color: "#E3F4F4", steps: [] }, { sides: 8 }));
        stage.at([0, 0.02, 0], () => stage.lathe([[0, 0], [0.8, 0], [0.86, 0.06], [0.76, 0.1]], { color: "#CDEEF0", steps: [] }));
        const [rWater, yWater] = bowl(0.86); stage.at([0, yWater, 0], () => stage.tube(Array.from({ length: 40 }, (_, i) => { const a = Math.PI / 2 + Math.PI * i / 39; return [Math.sin(a) * rWater, 0, Math.cos(a) * rWater]; }), 0.025, { color: "#FFFFFF", steps: [] }, { sides: 6 }));
      });
      // 자갈과 물풀
      for (let i = 0; i < 46; i++) { const [a, r] = [i * 2.399, Math.sqrt((i + 0.5) / 46) * 0.98]; stage.at([Math.sin(a) * r, 0.16 + r * r * 0.12 + random.range(0, 0.05), Math.cos(a) * r * 0.7], () => stage.ball([random.range(0.11, 0.17), 0.1, 0.12], { color: random.pick(["#F2A08B", "#FFF1DC", "#8C9FDC", "#F7C978", "#B69BD8"]), steps: [] }, { sides: 14 })); }
      [[-1.0, -0.35, 1.75, 0], [-0.72, -0.5, 1.25, 1], [1.02, -0.4, 1.5, 1], [0.76, -0.55, 2.0, 0], [0.42, -0.6, 1.2, 1]].forEach(([x, z, h, k]) => stage.at([x, 0.2, z], () => stage.plate([...Array.from({ length: 22 }, (_, i) => [1, i / 21]), ...Array.from({ length: 22 }, (_, i) => [-1, 1 - i / 21])].map(([side, t]) => [Math.sin(t * 7 + x * 5) * 0.1 + side * 0.13 * Math.sin(Math.PI * (0.14 + t * 0.86)) ** 0.7, t * h]), 0.02, { color: k ? "#5FB87C" : "#3F9A78", steps: [] })));
      stage.at([0.12, 2.02, 0.35], { roll: 0.08, turn: 0.1 }, () => goldfish(stage, 0.66, ["#F2773C", "#F7974B", "#F9B25F", "#FFD9A0"]));
      stage.at([-0.2, 1.05, 0.62], { roll: -0.1, turn: Math.PI - 0.15 }, () => stage.at([0, 0, 0], { scale: [1, 1, -1] }, () => goldfish(stage, 0.52, ["#FFF1DC", "#F2704B", "#FFFDF6", "#F7C3B0"])));
      [[1.0, 2.35, 0.08], [1.12, 2.62, 0.06], [-0.92, 1.85, 0.07], [-1.02, 2.15, 0.05]].forEach(([x, y, r]) => stage.at([x, y, 0.5], () => stage.ball([r, r, r], { color: "#E9F8F6", steps: [] }, { sides: 18 })));
      // 곁에 둔 것
      stage.at([2.05, 0, 0.9], () => stage.group(() => { stage.cyl(0.36, 0.72, { color: "#5B86A8" }); stage.at([0, 0.18, 0], () => stage.lathe([[0.365, 0], [0.365, 0.36]], { color: "#FFF1DC", steps: [0.72] })); stage.at([0, 0.72, 0], () => stage.lathe([[0.39, 0], [0.39, 0.12], [0, 0.13]], { color: "#F2C25B" })); }));
      stage.at([-1.95, 0, 1.35], { turn: 0.45 }, () => { [["#C9434F", 1.1, 0.17], ["#F0E3C4", 1.0, 0.15]].reduce((y, [color, w, h], i) => { stage.at([0, y, 0], { turn: i * 0.2 }, () => stage.box([w, h, w * 0.72], { color })); return y + h; }, 0); });
      stage.at([-1.95, 0, -1.7], () => stage.group(() => { pot(stage, 0.42, 0.62, "#F2A08B"); stage.at([0, 0.56, 0], () => plant(stage, random, { count: 12, length: 0.95, wide: 0.42, colors: ["#4A8F5C", "#6BAA60", "#3B7A50"], rise: [0.4, 1.35], stem: 0.3 })); }));
    },
    engrave: { limit: 34, least: 185 }
  },
  {
    title: "홍학이 쉬는 물가",
    category: "동물과 자연",
    set: "candy",
    view: {
      eye: [0, 1.9, 7.6], target: [0.05, 1.32, 0], fov: 35,
      ambient: ["#CDBCF0", 0.68],
      sun: { from: [-0.6, 0.9, 0.6], color: "#FFE3BC", power: 0.5, reach: 6, center: [0, 1.2, 0] },
      steps: [0.72, 1.0],
      sky: (x, y) => fan(x, y, 0.34, 0.27, 0.1, 0.12, ["#FFF6D0", "#FFE3A4", "#FFCDA0", "#F9B4AC", "#E3A4C4", "#BC9AD0", "#978FCB"])
    },
    draw(stage) {
      const random = createRandom(15);
      stage.at([0, 0, -6], () => stage.box([50, 0.001, 24], { color: "#7CC0D0", steps: [], paint: (u, v) => { const [x, z] = [u - 25, 6 - v]; const row = Math.floor(Math.log(Math.max(0.5, 7.4 - z)) * 4.2 + Math.sin(x * 0.7) * 0.22); return { id: "w" + row, color: ["#8CCBD6", "#6FB6CC", "#A9DAE0", "#5FA6C4"][Math.abs(row) % 4] }; } }));
      const reeds = (z, color, seed, n) => { for (let i = 0; i < n; i++) stage.at([-5.6 + i * 11.2 / n + Math.sin(i * seed) * 0.2, 0, z], { roll: Math.sin(i * 3.1 + seed) * 0.16 }, () => stage.plate([[-0.14, 0], [0.14, 0], [0.02 + Math.sin(i) * 0.05, 1.5 + 0.8 * Math.abs(Math.sin(i * seed))]], 0.02, { color: color[i % color.length], steps: [] })); };
      reeds(-8, ["#8F86C4", "#9C90CC"], 1.7, 34); reeds(-5.5, ["#5F9E9C", "#74B0A6"], 2.3, 24);
      const bird = (x, z, size, tones, neck, isLeft, bent) => stage.at([x, 0, z], { scale: [isLeft ? -size : size, size, size] }, () => stage.group(() => {
        // 다리
        [[0.02, 0.05, false], [-0.1, -0.04, bent]].forEach(([lx, lz, up]) => up ? stage.tube(path([[lx, 1.02, lz], [lx - 0.02, 0.66, lz], [lx - 0.34, 0.74, lz + 0.03]], 5), 0.028, { color: tones[2], steps: [] }, { sides: 8 }) : stage.tube([[lx, 1.02, lz], [lx - 0.03, 0.5, lz], [lx + 0.02, 0.0, lz]], (t) => 0.027 + (Math.abs(t - 0.5) < 0.2 ? 0.014 : 0), { color: tones[2], steps: [] }, { sides: 8 }));
        // 몸과 날개깃
        stage.at([0, 1.22, 0], { roll: 0.2 }, () => { stage.ball([0.46, 0.27, 0.25], { color: tones[0] }); for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - (r > 2); k++) stage.at([0.18 - r * 0.17 - (k % 2) * 0.02, 0.14 - k * 0.085, 0.215 + r * 0.008 - Math.abs(k - 1.2) * 0.02], { roll: 0.12 - k * 0.09 }, () => stage.plate([[0.13, 0.05], [0.13, -0.05], [-0.06, -0.075], [-0.17, 0], [-0.06, 0.07]], 0.02, { color: tones[(r + k) % 2 ? 1 : 0], steps: [] })); [-0.05, 0.04].forEach((dy, i) => stage.at([-0.42, dy, 0], { roll: i ? 0.08 : -0.16 }, () => stage.plate([[0.12, 0.09], [0.12, -0.07], [-0.24, -0.05], [-0.3, 0.02]], 0.1, { color: tones[1], steps: [] }))); });
        stage.tube(path(neck, 8), (t) => 0.105 - 0.05 * Math.min(1, t * 1.6), { color: tones[0], steps: [0.72] }, { sides: 16 });
        const [hx, hy, hz] = neck[neck.length - 1]; const [px, py] = neck[neck.length - 2]; const down = Math.atan2(hy - py, hx - px) - 0.35;
        stage.at([hx, hy, hz], { roll: down }, () => { stage.ball([0.115, 0.08, 0.075], { color: tones[0], steps: [] }); stage.at([0.09, -0.005, 0], () => { stage.tube([[0, 0, 0], [0.12, -0.01, 0], [0.18, -0.07, 0]], (t) => 0.052 - t * 0.016, { color: "#FFF1DC", steps: [] }, { sides: 10 }); stage.tube([[0.17, -0.05, 0], [0.2, -0.1, 0], [0.19, -0.15, 0]], (t) => 0.04 - t * 0.028, { color: "#3A3048", ink: true }, { sides: 10 }); }); stage.at([0.03, 0.02, 0.066], () => stage.ball([0.015, 0.015, 0.01], { color: "#1B1B1B", ink: true }, { sides: 10 })); });
        // 물결 고리
        [0.3, 0.52].forEach((r) => stage.at([-0.02, 0.008, 0], () => stage.lathe([[r, 0], [r + 0.06, 0.001]], { color: "#E3F4F2", steps: [] }, { sides: 44 })));
      }));
      const pink = ["#F58FA8", "#FBB4C0", "#E2607F"];
      const coral = ["#F7A08E", "#FCC5B2", "#E2705F"];
      bird(-0.6, 0.6, 1.24, pink, [[0.34, 1.32, 0], [0.62, 1.42, 0], [0.62, 1.78, 0], [0.34, 1.98, 0], [0.36, 2.28, 0], [0.62, 2.34, 0]], false, true);
      bird(1.12, -0.9, 1.12, coral, [[0.34, 1.32, 0], [0.66, 1.34, 0], [0.7, 1.72, 0], [0.46, 1.96, 0], [0.52, 2.24, 0], [0.76, 2.24, 0]], true, false);
      bird(-1.9, -2.9, 1.0, ["#E3A4C4", "#EFC0D4", "#C4789F"], [[0.34, 1.32, 0], [0.62, 1.42, 0], [0.62, 1.78, 0], [0.38, 1.98, 0], [0.4, 2.24, 0], [0.62, 2.28, 0]], false, true);
      // 연잎과 앞쪽 풀
      [[-1.55, 1.9, 0.52], [1.32, 1.75, 0.62], [0.35, 2.7, 0.42], [-0.72, 2.9, 0.36]].forEach(([x, z, r], i) => { stage.at([x, 0.02, z], { turn: i * 1.7 }, () => stage.lathe([[r, 0.02], [r * 0.5, 0.0], [0, 0.0]], { color: "#7DBE8A", steps: [], paint: (u) => ({ id: Math.floor(u / 0.62), color: Math.floor(u / 0.62) % 2 ? "#7DBE8A" : "#94CC98" }) }, { sides: 44, from: 0.25, to: TAU })); if (i < 2) stage.at([x + 0.12, 0.05, z], () => { for (let k = 0; k < 14; k++) stage.at([0, 0, 0], { turn: k * 2.399, tilt: -0.35 - k * 0.075 }, () => leaf(stage, 0.3, 0.17, k % 2 ? "#F9C3D0" : "#FFE3E4", { bend: -0.3, fold: 0.15 })); }); });
      for (let i = 0; i < 9; i++) stage.at([random.pick([-1, 1]) * random.range(1.55, 2.1), 0, 2.7 + random.range(-0.3, 0.3)], { roll: random.range(-0.22, 0.22) }, () => stage.plate([[-0.08, -0.1], [0.08, -0.1], [random.range(-0.1, 0.1), random.range(0.8, 1.4)]], 0.02, { color: i % 2 ? "#4A8F7C" : "#5FA68C", steps: [] }));
    },
    engrave: { limit: 34, least: 190 }
  },
  {
    title: "오로라 아래 펭귄",
    category: "동물과 자연",
    set: "night",
    view: {
      eye: [0.2, 1.7, 7.4], target: [0, 1.75, 0], fov: 37,
      ambient: ["#AEB9F0", 0.66],
      sun: { from: [-0.5, 0.8, 0.7], color: "#E4FFF2", power: 0.46, reach: 6, center: [0, 0.8, 0] },
      steps: [0.7, 0.98],
      sky: (x, y) => { const glow = [[0.3, 0.11, "#7CE0B4", 9, 0.05], [0.42, 0.08, "#5FC7C4", 7, 0.045], [0.18, 0.07, "#B8F0B8", 8, 0.04]]; for (const [k, [at, wide, color, pace, sway]] of glow.entries()) { const mid = at + Math.sin(x * pace + k * 2) * sway - x * 0.1; if (Math.abs(y - mid) < wide / 2) { const n = Math.floor(x * 11 + Math.sin(y * 20 + k) * 0.35); return { id: `a${k},${n}`, color: n % 2 ? color : ["#9CEBC6", "#7FD6D0", "#D3F7C6"][k] }; } } for (const [i, [a, b]] of [[0.1, 0.06], [0.36, 0.05], [0.62, 0.3], [0.86, 0.36], [0.92, 0.13], [0.7, 0.045], [0.06, 0.42]].entries()) { const [dx, dy] = [Math.abs(x - a), Math.abs(y - b) * 1.34]; if ((dx / 0.03) ** 0.7 + (dy / 0.03) ** 0.7 < 1) return { id: "star" + i, color: "#FFF3C4" }; } const band = Math.floor((y + Math.sin(x * 5) * 0.012) / 0.13); return { id: "b" + band, color: ["#232A63", "#2C3576", "#38448A", "#4A5A9E", "#5F74B0"][Math.max(0, Math.min(4, band))] }; }
    },
    draw(stage) {
      const random = createRandom(33);
      stage.at([0, 0, -6], () => stage.box([50, 0.001, 24], { color: "#DCE8F8", steps: [0.72], paint: (u, v) => { const [x, z] = [u - 25, 6 - v]; const row = Math.floor(Math.log(Math.max(0.5, 7.2 - z)) * 3 + Math.sin(x * 0.8 + 1) * 0.3); return z < -4.5 ? { id: "sea" + row, color: row % 2 ? "#4F76B4" : "#6189C2" } : { id: "ice" + row, color: ["#E6F0FA", "#D2E1F4", "#F4F9FD"][Math.abs(row) % 3] }; } }));
      // 빙산
      [[-3.4, -9, 2.4, "#B9D3EE"], [3.2, -8, 1.9, "#A6C4E8"], [0.4, -13, 1.6, "#93B0DC"]].forEach(([x, z, h, color], k) => stage.at([x, 0, z], { turn: k + 0.4 }, () => stage.group(() => { stage.lathe([[h * 0.95, 0], [h * 0.72, h * 0.42], [h * 0.36, h * 0.78], [0, h]], { color, steps: [0.6, 0.86] }, { sides: 6 }); stage.at([h * 0.75, 0, 0.3], () => stage.lathe([[h * 0.5, 0], [h * 0.3, h * 0.32], [0, h * 0.52]], { color, steps: [0.6, 0.86] }, { sides: 5 })); })));
      const penguin = (x, z, size, { look = 0, scarf, isChick } = {}) => stage.at([x, 0, z], { scale: size, turn: look }, () => stage.group(() => {
        const back = isChick ? "#8D93B8" : "#34406E";
        [-1, 1].forEach((s) => stage.at([s * 0.15, 0.03, 0.16], { turn: s * 0.3 }, () => stage.ball([0.11, 0.045, 0.17], { color: "#F5A23C", steps: [] }, { sides: 20 })));
        stage.lathe([[0, 0.02], [0.3, 0.04], [0.4, 0.3], [0.38, 0.62], [0.29, 0.92], [0.27, 1.04], [0.28, 1.2], [0.22, 1.36], [0, 1.43]], { color: back, steps: [0.7], paint: (u, v) => { const a = Math.abs(((u + Math.PI) % TAU) - Math.PI); if (v < 0.96) return a < 1.0 + 0.16 * Math.sin(v * 3) ? { id: "belly", color: "#FFFDF6" } : undefined; const eye = Math.hypot((a - 0.42) * 0.3, v - 1.2); if (isChick) return a < 0.95 && Math.hypot((a - 0.42) * 0.3, v - 1.19) < 0.115 ? { id: "face", color: "#FFFDF6" } : undefined; return v < 1.13 && a > 0.62 && a < 1.45 && v > 1.0 ? { id: "cheek" + (u > Math.PI), color: "#F9C24C" } : undefined; } }, { sides: 72 });
        [-1, 1].forEach((s) => { stage.at([s * 0.37, 0.88, 0], { roll: s * 0.26 }, () => stage.plate([[-0.06, 0.02], [0.05, 0.03], [0.1, -0.16], [0.08, -0.42], [0, -0.62], [-0.08, -0.42], [-0.1, -0.16]], 0.05, { color: back, steps: [0.7] })); stage.at([Math.sin(s * 0.42) * 0.275, 1.2, Math.cos(0.42) * 0.275], () => stage.ball([0.03, 0.034, 0.02], { color: "#1B1B1B", ink: true }, { sides: 12 })); });
        stage.at([0, 1.15, 0.25], { tilt: Math.PI / 2 }, () => stage.lathe([[0.062, 0], [0.04, 0.09], [0, 0.17]], { color: "#F5A23C", steps: [] }, { sides: 14 }));
        if (scarf) { stage.at([0, 0.93, 0], () => stage.lathe([[0.3, 0], [0.345, 0.05], [0.3, 0.13]], { color: scarf[0], steps: [], paint: (u) => ({ id: Math.floor(u / TAU * 14), color: scarf[Math.floor(u / TAU * 14) % 2] }) }, { sides: 56 })); stage.at([0.14, 0.98, 0.29], { roll: 0.12, tilt: -0.1 }, () => stage.at([0, -0.42, 0], () => stage.box([0.13, 0.42, 0.04], { color: scarf[0], steps: [], paint: (u, v) => ({ id: Math.floor(v / 0.105), color: scarf[Math.floor(v / 0.105) % 2] }) }))); }
      }));
      penguin(-0.78, 0.1, 1.5, { look: 0.3, scarf: ["#E2536A", "#FFF1DC"] }); penguin(0.76, -0.1, 1.62, { look: -0.28 }); penguin(-0.02, 1.35, 0.82, { look: 0.06, isChick: true, scarf: ["#F9C24C", "#FFF1DC"] });
      [[-2.6, -2.6, 1.05, 0.7], [2.75, -3.0, 1.05, -0.6], [2.15, -4.0, 0.95, -0.2]].forEach(([x, z, size, look]) => penguin(x, z, size, { look }));
      // 얼음 조각과 물고기
      [[-1.9, 1.9, 0.3], [1.75, 1.6, 0.36], [2.0, 2.3, 0.2]].forEach(([r0, z, r], i) => stage.at([r0, 0, z], { turn: i * 1.1 }, () => stage.lathe([[r, 0], [r * 0.8, r * 0.7], [0, r]], { color: "#A9CBEE", steps: [0.72] }, { sides: 5 })));
      stage.at([-0.95, 0.06, 2.2], { turn: 0.35 }, () => stage.group(() => { stage.ball([0.34, 0.07, 0.14], { color: "#7FC0D8", steps: [], paint: (u, v) => u > 0.5 ? undefined : undefined }); stage.at([-0.32, 0, 0], flatDown, () => stage.plate([[0.04, 0], [-0.2, 0.14], [-0.13, 0], [-0.2, -0.14]], 0.04, { color: "#5FA6C8", steps: [] })); stage.at([0.2, 0.055, 0.04], () => stage.ball([0.024, 0.014, 0.024], { color: "#1B1B1B", ink: true }, { sides: 10 })); }));
      for (let i = 0; i < 12; i++) stage.at([random.range(-2.2, 2.2), random.range(1.0, 3.6), random.range(0.5, 1.6)], () => stage.ball([0.05, 0.05, 0.05], { color: "#FFFFFF", steps: [], glow: 1 }, { sides: 14 }));
    },
    engrave: { limit: 34, least: 190 }
  }
];
