// 계절과 고장의 풍경. 우리 곁의 풍경과 멀리 떠나고 싶은 곳을 함께 둔다. 길이의 단위는 미터쯤이다.
import { cells, cloud, createRandom, leaf, mug, nightSky, path, pine, planks, plant, pot, ring, stripes, tiles } from "./props.mjs";

const TAU = Math.PI * 2;
const flatDown = { tilt: -Math.PI / 2 };
const fan = (x, y, cx, cy, first, step, colors) => { const far = Math.hypot(x - cx, (y - cy) * 1.34); const at = far < first ? 0 : 1 + Math.min(colors.length - 2, Math.floor((far - first) / step)); return { id: "f" + at, color: colors[at] }; };
const lerp = (a, b, t) => a + (b - a) * t;

// 옆으로 길게 누운 산줄기나 언덕
const ridge = (stage, z, wide, color, shape, extra = {}) => stage.at([0, 0, z], () => stage.plate([[-wide, -4], [wide, -4], ...Array.from({ length: 80 }, (_, i) => { const x = wide - i * wide * 2 / 79; return [x, shape(x)]; })], 0, { color, steps: [], ...extra }));

// 땅. height(x, z) 로 높낮이를 준다.
const land = (stage, [x0, x1], [z0, z1], height, mat, grid = [70, 70]) => stage.sheet((u, v) => { const [x, z] = [lerp(x0, x1, u), lerp(z0, z1, v)]; return [x, height(x, z), z]; }, ...grid, { ...mat, paint: mat.paint && ((u, v) => mat.paint(lerp(x0, x1, u), lerp(z0, z1, v))) });

// 기와지붕. 처마 끝이 들린다.
function tiledRoof(stage, w, d, h, lift, tones = ["#4C5288", "#6269A6", "#555C96", "#6C73B0"], edge = ["#8088C4", "#6A72B0"]) {
  const curve = (s) => lift * Math.abs(s) ** 3.2;
  [1, -1].forEach((side) => stage.sheet((u, v) => { const s = u * 2 - 1; return [s * w / 2, h * (1 - v) ** 1.25 + curve(s) * (0.45 + 0.55 * v), side * (v * d / 2 + curve(s) * 0.25 * v)]; }, 96, 14, { color: tones[0], steps: [0.6], paint: (u, v) => { const k = Math.floor(u * Math.round(w / 0.26)); if (v > 0.92) return { id: "e" + k, color: edge[Math.abs(k) % 2] }; const row = Math.floor(v * 3); return { id: `${k},${row}`, color: k % 2 ? tones[row % 2 * 2] : tones[1 + row % 2 * 2] }; } }));
  stage.tube(Array.from({ length: 33 }, (_, i) => { const s = i / 16 - 1; return [s * w / 2, h + 0.08 + curve(s) * 0.45, 0]; }), () => [0.1, 0.13], { color: tones[0] }, { sides: 10 });
  [-1, 1].forEach((side) => stage.at([side * w * 0.47, 0, 0], { turn: side * Math.PI / 2 }, () => stage.plate([[-d * 0.36, 0.1 + lift * 0.4], [d * 0.36, 0.1 + lift * 0.4], [0, h * 0.95]], 0.02, { color: "#E8A06A", steps: [] })));
}

// 꽃이 뭉게뭉게 핀 나무. puffs 는 [x, y, z, 반지름]
function bloomTree(stage, random, height, puffs, tones, { bark = "#7A5560", grain = 0.12 } = {}) {
  stage.group(() => {
    stage.tube(path([[0, 0, 0], [0.06 * height, 0.28 * height, 0], [-0.04 * height, 0.52 * height, 0.02], [0.02 * height, 0.75 * height, 0]], 7), (t) => 0.052 * height * (1.2 - t * 0.8), { color: bark, steps: [0.66] }, { sides: 14 });
    puffs.forEach(([x, y, z, r], i) => {
      if (i % 2 === 0) stage.tube(path([[0, 0.4 * height, 0], [x * 0.45, 0.5 * height + (y - 0.5 * height) * 0.4, z * 0.4], [x * 0.85, y - r * 0.3, z * 0.8]], 5), (t) => 0.025 * height * (1.1 - t * 0.6), { color: bark, steps: [0.66] }, { sides: 8 });
      stage.at([x, y, z], { turn: i * 1.1 }, () => stage.sheet((u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; const k = r * (1 + 0.07 * Math.sin(a * 6 + b * 4 + i)); return [k * Math.cos(b) * Math.sin(a), k * 0.82 * Math.sin(b), k * Math.cos(b) * Math.cos(a)]; }, 48, 22, { color: tones[i % tones.length], steps: [0.62, 0.95], paint: (u, v) => { const k = cells(grain, ["a", "b", "c", "d", "e", "f"], i + 3)(u * 1.7 * Math.sin(Math.PI * (0.12 + v * 0.76)), v * 0.85); return k.color === "a" || k.color === "b" ? { id: k.id, color: tones[(i + (k.color === "a" ? 1 : 2)) % tones.length] } : undefined; } }));
    });
  });
}

export const LANDS = [
  {
    title: "벚꽃 핀 돌담길",
    category: "풍경 여행",
    set: "blossom",
    view: {
      eye: [0.5, 1.75, 7.6], target: [0.15, 1.85, 0], fov: 46,
      ambient: ["#C9C2F0", 0.62],
      sun: { from: [-0.6, 1, 0.5], color: "#FFF0D2", power: 0.58, reach: 9, center: [0, 1, 0] },
      steps: [0.64, 1.0],
      sky: (x, y) => fan(x, y, 0.56, 0.36, 0.09, 0.13, ["#FFF9E0", "#E3F0F0", "#CBE4F0", "#B3D6EE", "#9CC5E8", "#8AB4E0"])
    },
    draw(stage) {
      const random = createRandom(41);
      // 길. 돌담을 따라 멀어진다.
      stage.at([0, 0, -6], () => stage.box([40, 0.001, 32], { color: "#D9CBD8", steps: [0.68], paint: (u, v) => { const [x, z] = [u - 20, 10 - v]; if (x < -1.9) return { id: "g" + Math.floor(z / 1.7), color: Math.floor(z / 1.7) % 2 ? "#A9CB8C" : "#97BE80" }; const stone = cells(0.95, ["#E3D7DE", "#D4C6D4", "#EFE4E6", "#C9BACC"], 6)(x, z * 0.8); return stone; } }));
      // 돌담과 기와
      const wall = (x, z0, z1, h) => { const long = z0 - z1; stage.at([x, 0, (z0 + z1) / 2], { turn: -Math.PI / 2 }, () => stage.group(() => {
        stage.box([long, h, 0.4], { color: "#C9B4AE", steps: [0.68], sides: { 0: { paint: (u, v) => { if (v > h - 0.16) return { id: "top", color: "#EFE4DC" }; const row = Math.floor(v / 0.34); const at = Math.floor(u / 0.62 + (row % 2) * 0.5 + 0.13 * Math.sin(row * 5)); return { id: `${at},${row}`, color: ["#D9C4B8", "#C4AEAC", "#E6D4C6", "#B8A2A6"][Math.abs(at * 3 + row * 5 + at * row) % 4] }; } } } });
        [1, -1].forEach((s) => stage.at([0, h, 0], () => stage.sheet((u, v) => [(u - 0.5) * long, 0.36 * (1 - v) ** 1.1 + 0.02, s * v * 0.52], Math.round(long * 4), 5, { color: "#5C6296", steps: [0.64], paint: (u, v) => { const k = Math.floor(u * long / 0.27); return v > 0.84 ? { id: "e" + k, color: k % 2 ? "#9AA0D0" : "#7C83BC" } : { id: k, color: k % 2 ? "#5C6296" : "#7178AE" }; } })));
        stage.at([0, h + 0.36, 0], { roll: Math.PI / 2 }, () => stage.at([0, -long / 2, 0], () => stage.cyl(0.085, long, { color: "#4C5288" }, { sides: 12 })));
      })); };
      wall(2.35, 7.5, -16, 1.95);
      // 담 너머의 전각
      stage.at([4.3, 0, -7.5], { turn: -0.24 }, () => stage.group(() => { stage.box([5.0, 3.0, 2.4], { color: "#E8785A" }); for (let i = 0; i < 6; i++) stage.at([-2.3 + i * 0.92, 0, 1.24], () => stage.cyl(0.13, 3.0, { color: "#C9524A" }, { sides: 16 })); stage.at([0, 2.8, 1.26], () => stage.box([5.2, 0.3, 0.14], { color: "#4FA08C", steps: [], paint: (u) => ({ id: Math.floor(u / 0.4), color: ["#4FA08C", "#7CC8B0", "#F2C25B"][Math.floor(u / 0.4) % 3] }) })); stage.at([0, 3.05, 0], () => tiledRoof(stage, 7.0, 4.4, 1.5, 0.5)); }));
      ridge(stage, -30, 30, "#A9B8DC", (x) => 3.4 + 1.6 * Math.sin(x * 0.2 + 1) + 0.6 * Math.sin(x * 0.6)); ridge(stage, -22, 26, "#8FB59C", (x) => 1.6 + 0.8 * Math.sin(x * 0.3 + 4));
      const pink = ["#F9C3D0", "#F5A9BF", "#FBD9DF"];
      const crown = (h) => [[0, h * 0.98, 0, h * 0.24], [-h * 0.27, h * 0.85, 0.1, h * 0.2], [h * 0.27, h * 0.86, 0.05, h * 0.2], [-h * 0.14, h * 1.12, -0.1, h * 0.17], [h * 0.16, h * 1.13, 0, h * 0.18], [-h * 0.42, h * 0.72, 0.1, h * 0.14], [h * 0.44, h * 0.74, 0.1, h * 0.15], [0.04 * h, h * 0.8, h * 0.17, h * 0.17]];
      [[-3.1, 1.3, 4.2], [-2.95, -3.6, 4.3], [-3.0, -9, 4.4], [-3.4, -15, 4.6]].forEach(([x, z, h], i) => stage.at([x, 0, z], { turn: i * 0.5 }, () => bloomTree(stage, random, h, crown(h), pink, { grain: 0.15 })));
      stage.at([3.3, 0, -1.6], { turn: 2 }, () => bloomTree(stage, random, 4.5, crown(4.5), pink, { grain: 0.15 }));
      // 담장에 기댄 자전거
      stage.at([0.95, 0, 1.9], { turn: 0.62, roll: 0 }, () => stage.group(() => {
        [[-0.55, 0], [0.55, 0]].forEach(([x]) => stage.at([x, 0.36, 0], () => { stage.at([0, 0, 0], () => stage.tube(ring(0.34, 40).map(([a, , b]) => [a, b, 0]), 0.034, { color: "#5B4A62", steps: [] }, { sides: 8, isClosed: true })); for (let k = 0; k < 5; k++) { const a = k * Math.PI / 5; stage.wire([[Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0], [-Math.cos(a) * 0.31, -Math.sin(a) * 0.31, 0]], 1.4); } }));
        const bar = (a, b, color = "#3E9E9A", r = 0.03) => stage.tube([a, b], r, { color, steps: [] }, { sides: 8 });
        bar([-0.55, 0.36, 0], [-0.12, 0.38, 0]); bar([-0.12, 0.38, 0], [-0.26, 0.9, 0]); bar([-0.55, 0.36, 0], [-0.24, 0.8, 0]); bar([-0.24, 0.78, 0], [0.38, 0.86, 0]); bar([-0.12, 0.38, 0], [0.38, 0.8, 0]); bar([0.55, 0.36, 0], [0.36, 1.05, 0]); stage.tube(path([[0.36, 1.05, 0], [0.4, 1.09, 0.2], [0.24, 1.08, 0.28]], 4), 0.024, { color: "#5B4A62", steps: [] }, { sides: 8 }); stage.at([-0.28, 0.92, 0], () => stage.ball([0.15, 0.05, 0.08], { color: "#A8693F", steps: [] })); stage.at([0.6, 0.76, 0], () => { stage.box([0.3, 0.24, 0.3], { color: "#D99E68", steps: [], paint: tiles(["#D99E68", "#C98B5A"], 0.075) }); for (let i = 0; i < 6; i++) stage.at([Math.sin(i) * 0.09, 0.28, Math.cos(i * 2) * 0.09], () => stage.ball([0.085, 0.075, 0.085], { color: ["#F5A9BF", "#FFE08A", "#FFFDF6"][i % 3], steps: [] }, { sides: 14 })); });
      }));
      for (let i = 0; i < 44; i++) { const [x, z] = [random.range(-1.8, 1.9), random.range(-5, 5.4)]; stage.at([x, 0.012, z], { turn: random() * TAU, tilt: -Math.PI / 2 }, () => stage.plate(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * TAU; return [Math.cos(a) * 0.075, Math.sin(a) * 0.052 - (k === 3 ? 0.03 : 0)]; }), 0.002, { color: i % 2 ? "#F9C3D0" : "#F5A9BF", steps: [] })); }
      for (let i = 0; i < 16; i++) stage.at([random.range(-1.9, 1.8), random.range(0.8, 3.6), random.range(1.5, 4.4)], { turn: random() * 6, tilt: random() * 3 }, () => stage.plate([[0, -0.055], [0.045, 0], [0.02, 0.05], [0, 0.035], [-0.02, 0.05], [-0.045, 0]], 0.002, { color: "#FBD0DA", steps: [], glow: 0.95 }));
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "연못 위의 정자",
    category: "풍경 여행",
    set: "forest",
    view: {
      eye: [-3.4, 3.1, 11.5], target: [0.25, 1.75, 0], fov: 38,
      ambient: ["#BFCBF2", 0.62],
      sun: { from: [-0.5, 1, 0.75], color: "#FFF0CC", power: 0.58, reach: 9, center: [0, 1, 0] },
      steps: [0.64, 1.0],
      sky: (x, y) => { const k = Math.floor((y + Math.sin(x * 5 + 1) * 0.014) / 0.085); return { id: "b" + k, color: ["#7FB2DC", "#94C2E2", "#ABD2E6", "#C5E0E4", "#DEEBDC", "#F3EFD2"][Math.max(0, Math.min(5, k))] }; }
    },
    draw(stage) {
      const random = createRandom(52);
      stage.at([0, -0.02, 0], () => stage.box([60, 0.001, 40], { color: "#5FA6B4", steps: [], paint: (u, v) => { const [x, z] = [u - 30, 20 - v]; const row = Math.floor(Math.log(Math.max(0.6, 11.4 - z)) * 5 + Math.sin(x * 0.6 + z * 0.2) * 0.25); return { id: row, color: ["#6BB0BA", "#589CAE", "#7FC0C4", "#4F90A8"][Math.abs(row) % 4] }; } }));
      ridge(stage, -24, 30, "#8FA9CC", (x) => 5.0 + 2.2 * Math.sin(x * 0.22 + 2.2) + 0.7 * Math.sin(x * 0.7)); ridge(stage, -18, 26, "#7FA8A0", (x) => 3.0 + 1.3 * Math.sin(x * 0.3 + 4.6) + 0.4 * Math.sin(x)); ridge(stage, -12, 20, "#5F9478", (x) => 0.9 + 0.5 * Math.sin(x * 0.5 + 1));
      for (let i = 0; i < 9; i++) { const x = -8 + i * 2 + random.range(-0.4, 0.4); stage.at([x, 0.5, -11.4], () => stage.group(() => { [[0, 1.0, 0.75], [-0.5, 0.6, 0.6], [0.5, 0.65, 0.62]].forEach(([a, b, r], k) => stage.at([a, b, 0], () => stage.ball([r, r * 0.85, r * 0.6], { color: ["#6FAE7A", "#86BE82", "#5C9E70"][(i + k) % 3], steps: [0.66] }, { sides: 30 }))); })); }
      // 정자: 육각 지붕과 기둥
      stage.at([0.55, 0, 0], { turn: 0.2 }, () => stage.group(() => {
        const n = 6;
        const corner = (r, k) => [Math.sin(k / n * TAU) * r, Math.cos(k / n * TAU) * r];
        stage.lathe([[0, -0.3], [2.15, -0.3], [2.15, 0.28], [0, 0.28]], { color: "#C4B8C4", steps: [0.64], paint: (u, v) => { const row = Math.floor((v + 0.3) / 0.29); const k = Math.floor(u / TAU * 18 + (row % 2) * 0.5); return { id: `${k},${row}`, color: ["#C4B8C4", "#D3C9CF", "#B4A8BA"][Math.abs(k + row) % 3] }; } }, { sides: 6 });
        for (let k = 0; k < n; k++) { const [x, z] = corner(1.62, k); stage.at([x, 0.28, z], () => { stage.cyl(0.16, 0.2, { color: "#D3C9CF" }, { sides: 16 }); stage.at([0, 0.2, 0], () => stage.cyl(0.115, 2.0, { color: "#C9524A" }, { sides: 18 })); }); }
        stage.at([0, 0.62, 0], () => stage.lathe([[0, 0], [1.72, 0], [1.72, 0.1], [0, 0.1]], { color: "#D99E68" }, { sides: 6 }));
        for (let k = 0; k < n; k++) { const [a, b] = [corner(1.62, k), corner(1.62, k + 1)]; const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; stage.at([mx, 0.72, mz], { turn: (k + 0.5) / n * TAU }, () => { stage.at([0, 0.36, 0], () => stage.box([1.5, 0.07, 0.08], { color: "#4FA08C" })); for (let i = 0; i < 6; i++) stage.at([-0.62 + i * 0.25, 0, 0], () => stage.box([0.05, 0.37, 0.05], { color: "#4FA08C", steps: [] })); stage.at([0, 1.55, 0], () => stage.box([1.62, 0.24, 0.12], { color: "#4FA08C", steps: [], paint: (u) => ({ id: Math.floor(u / 0.27), color: ["#4FA08C", "#F2C25B", "#7CC8B0", "#E8785A"][Math.abs(Math.floor(u / 0.27)) % 4] }) })); }); }
        // 지붕: 모서리마다 마루가 서고 처마가 들린다.
        stage.at([0, 2.42, 0], () => { const lift = (t) => 0.42 * Math.abs(t) ** 2.6; for (let k = 0; k < n; k++) stage.at([0, 0, 0], { turn: (k + 0.5) / n * TAU }, () => stage.sheet((u, v) => { const s = u * 2 - 1; const r = 2.75 * v; const half = r * Math.tan(Math.PI / n); return [s * half, 1.75 * (1 - v) ** 1.35 + lift(s) * v ** 2, r * Math.cos(0) * (1 + 0.05 * s * s * v)]; }, 26, 14, { color: "#4C5288", steps: [0.62], paint: (u, v) => { const x = (u - 0.5) * v * 3.2; const at = Math.floor(x / 0.24 + 0.5); return v > 0.92 ? { id: "e" + at, color: at % 2 ? "#8E95CC" : "#747CBA" } : { id: at, color: at % 2 ? "#5C6296" : "#4C5288" }; } })); for (let k = 0; k < n; k++) { const a = k / n * TAU; stage.tube(Array.from({ length: 14 }, (_, i) => { const v = i / 13; const r = 2.75 * v / Math.cos(Math.PI / n) * (1 + 0.05 * v); return [Math.sin(a) * r, 1.75 * (1 - v) ** 1.35 + lift(1) * v ** 2 + 0.07, Math.cos(a) * r]; }), () => [0.08, 0.1], { color: "#3F4579", steps: [0.62] }, { sides: 10 }); } stage.at([0, 1.72, 0], () => stage.lathe([[0.2, 0], [0.24, 0.1], [0.1, 0.2], [0.2, 0.36], [0.12, 0.54], [0, 0.66]], { color: "#8E95CC" }, { sides: 24 })); });
      }));
      // 다리
      for (let i = 0; i < 14; i++) { const t = i / 13; const [x, z] = [lerp(-1.4, -6.2, t), lerp(1.0, 3.3, t)]; const y = 0.22 + 0.62 * Math.sin(Math.PI * t); stage.at([x, y, z], { turn: 0.45, roll: Math.cos(Math.PI * t) * -0.36 }, () => stage.box([0.4, 0.07, 1.0], { color: i % 2 ? "#D99E68" : "#C98B5A", steps: [] })); if (i % 2 === 0) [-0.46, 0.46].forEach((s) => stage.at([x + s * 0.43, y, z + s * 0.9], () => stage.box([0.07, 0.52, 0.07], { color: "#C9524A", steps: [] }))); }
      [-0.46, 0.46].forEach((s) => stage.tube(Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [lerp(-1.4, -6.2, t) + s * 0.43, 0.74 + 0.62 * Math.sin(Math.PI * t), lerp(1.0, 3.3, t) + s * 0.9]; }), 0.045, { color: "#C9524A", steps: [] }, { sides: 8 }));
      // 연잎과 연꽃
      for (let i = 0; i < 26; i++) { const a = i * 2.399; const r = 2.9 + Math.sqrt(i / 26) * 4.2; const [x, z] = [0.4 + Math.sin(a) * r * 0.86, 2.6 + Math.cos(a) * r * 0.62]; if (z < 2.0 && Math.abs(x - 0.5) < 2.8 || z > 7.6 || (x < -1 && Math.abs(z - (1.0 - (x + 1.4) * 0.48)) < 1.0)) continue; const size = random.range(0.38, 0.62); const up = i % 3 === 0 ? random.range(0.25, 0.5) : 0.015; if (up > 0.1) stage.tube([[x, 0, z], [x, up, z]], 0.03, { color: "#4A8F6C", steps: [] }, { sides: 8 }); stage.at([x, up, z], { turn: a }, () => stage.lathe([[size, 0.07], [size * 0.55, 0.01], [0, 0.0]], { color: "#7DBE8A", steps: [], paint: (u) => ({ id: Math.floor(u / TAU * 9), color: Math.floor(u / TAU * 9) % 2 ? "#7DBE8A" : "#93CC96" }) }, { sides: 40 })); }
      [[2.6, 0.62, 3.9], [-1.15, 0.5, 4.8], [1.2, 0.42, 5.9], [3.4, 0.4, 5.3], [-0.2, 0.36, 3.3]].forEach(([x, y, z], i) => { stage.tube([[x, 0, z], [x, y, z]], 0.03, { color: "#4A8F6C", steps: [] }, { sides: 8 }); stage.at([x, y, z], () => { for (let k = 0; k < 13; k++) stage.at([0, 0, 0], { turn: k * 2.399, tilt: -0.5 - k * 0.075 }, () => leaf(stage, 0.42, 0.22, ["#F9C3D0", "#F5A9BF", "#FFE3E4"][(k + i) % 3], { bend: -0.35, fold: 0.2 })); }); });
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "차밭의 아침",
    category: "풍경 여행",
    set: "forest",
    view: {
      eye: [0.6, 4.6, 12.4], target: [0.1, 1.55, -4], fov: 40,
      ambient: ["#C2CDF0", 0.62],
      sun: { from: [0.75, 0.62, -0.1], color: "#FFEBB8", power: 0.68, reach: 16, center: [0, 1, 0] },
      steps: [0.62, 0.96],
      sky: (x, y) => fan(x, y, 0.72, 0.17, 0.075, 0.105, ["#FFFBE0", "#FFF0BC", "#FFE0A8", "#FBCDA8", "#EDB9B4", "#D3AFC8", "#B3A8D4"])
    },
    draw(stage) {
      const random = createRandom(61);
      ridge(stage, -38, 34, "#B5AAD2", (x) => 6.6 + 2.0 * Math.sin(x * 0.17 + 2) + 0.8 * Math.sin(x * 0.5)); ridge(stage, -32, 30, "#97A8C4", (x) => 4.6 + 1.4 * Math.sin(x * 0.24 + 5) + 0.4 * Math.sin(x * 0.8));
      const rise = (x, z) => 0.95 + 1.35 * Math.sin(x * 0.3 + 0.7) * Math.cos(z * 0.2) - z * 0.115 + 0.5 * Math.sin(z * 0.32 + x * 0.12);
      land(stage, [-19, 19], [-26, 10], rise, { color: "#C9A678", steps: [0.6] }, [60, 60]);
      // 고랑을 따라 둥글게 다듬은 차나무 줄
      for (let i = 0; i < 27; i++) { const z0 = 8.6 - i * 1.22; const line = Array.from({ length: 74 }, (_, k) => { const x = -17 + k * 34 / 73; const z = z0 + 1.5 * Math.sin(x * 0.27 + 0.4) + 0.4 * Math.sin(x * 0.63 + i * 0.12); return [x, rise(x, z) + 0.08, z]; }); stage.tube(line, () => [0.44, 0.44], { color: "#5FA653", steps: [0.58, 0.92], paint: (u, v) => { const k = Math.floor(v * 23 + (i % 3) * 0.33); return { id: k, color: ["#6FB35A", "#5FA653", "#83C068"][Math.abs(k + i) % 3] }; } }, { sides: 14 }); }
      const pineAt = (x, z, h) => stage.at([x, rise(x, z), z], () => pine(stage, h, ["#3E7E68", "#4F9074", "#2F6E60"], { layers: 5, teeth: 11, turn: x }));
      [[-6.2, -8, 4.6], [-7.6, -10, 5.4], [-5.0, -11, 4.2], [8.4, -13, 4.6], [9.8, -11, 5.2]].forEach(([x, z, h]) => pineAt(x, z, h));
      // 작은 집과 길
      stage.at([4.3, rise(4.3, -10), -10], { turn: -0.35 }, () => stage.group(() => { stage.at([0, 0, 0], () => stage.box([2.5, 1.6, 1.8], { color: "#FFF1DC" })); [1, -1].forEach((s) => stage.at([0, 1.5, 0], () => stage.sheet((u, v) => [(u - 0.5) * 3.2, 1.15 * (1 - v), s * v * 1.4], 1, 1, { color: "#D9705A", paint: (u, v) => { const [a, b] = [Math.floor(u * 9), Math.floor(v * 3)]; return { id: `${a},${b}`, color: ["#D9705A", "#C95F50", "#E5846A"][(a + b * 2) % 3] }; } }))); [-1, 1].forEach((s) => stage.at([s * 1.25, 1.5, 0], { turn: s * Math.PI / 2 }, () => stage.plate([[-0.9, 0.05], [0.9, 0.05], [0, 0.98]], 0.01, { color: "#FFF1DC" }))); stage.at([-0.55, 0, 0.9], () => stage.box([0.55, 1.1, 0.05], { color: "#8A5638" })); stage.at([0.5, 0.55, 0.9], () => stage.box([0.62, 0.55, 0.05], { color: "#7CC0D0", paint: (u, v) => ({ id: `${u > 0.31},${v > 0.27}`, color: "#7CC0D0" }) })); }));
      // 바구니를 멘 사람의 뒷모습 대신 바구니만 놓는다.
      stage.at([-0.75, rise(-0.75, 5.6) + 0.5, 5.6], () => stage.group(() => { stage.lathe([[0, 0], [0.42, 0], [0.56, 0.5], [0.5, 0.5]], { color: "#D99E68", paint: (u, v) => { const [a, b] = [Math.floor(u / TAU * 16), Math.floor(v / 0.17)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#D99E68" : "#C08650" }; } }, { sides: 48 }); for (let i = 0; i < 16; i++) stage.at([Math.sin(i * 2.4) * 0.3, 0.48, Math.cos(i * 2.4) * 0.3], { turn: i * 1.7, tilt: -0.7 }, () => leaf(stage, 0.38, 0.17, i % 2 ? "#8CCB6C" : "#A9DB84", { bend: 0.8 })); }));
      [[-3.4, 6.4], [-2.4, 6.9], [2.6, 7.1]].forEach(([x, y], i) => stage.wire([[x - 0.35, y + 0.2, -12], [x - 0.12, y + 0.24, -12], [x, y, -12], [x + 0.12, y + 0.24, -12], [x + 0.35, y + 0.2, -12]], 2.6));
    },
    engrave: { limit: 32, least: 190 }
  },
  {
    title: "유채꽃과 바다",
    category: "풍경 여행",
    set: "sea",
    view: {
      eye: [-0.3, 2.7, 9.4], target: [0.2, 1.75, 0], fov: 42,
      ambient: ["#C4CCF4", 0.62],
      sun: { from: [-0.7, 0.9, 0.5], color: "#FFF1CC", power: 0.6, reach: 11, center: [0, 0.8, 0] },
      steps: [0.64, 1.0],
      sky: (x, y) => { const k = Math.floor((y + Math.sin(x * 4 + 2) * 0.012) / 0.09); return { id: "b" + k, color: ["#6FA8DC", "#86B8E2", "#9FC9E8", "#BADAEC", "#D6E8EA", "#F0F0E0"][Math.max(0, Math.min(5, k))] }; }
    },
    draw(stage) {
      const random = createRandom(72);
      // 멀리 누운 큰 산과 바다
      ridge(stage, -46, 60, "#A3AED8", (x) => 0.4 + 9.2 * Math.exp(-(((x + 5) / 15) ** 2)) - 0.9 * Math.exp(-(((x + 5) / 2.2) ** 2)) + 0.25 * Math.sin(x)); ridge(stage, -40, 60, "#8FB0C8", (x) => 0.3 + 3.2 * Math.exp(-(((x + 14) / 9) ** 2)) + 2.2 * Math.exp(-(((x - 12) / 7) ** 2)));
      stage.at([0, -0.4, -26], () => stage.box([120, 0.001, 46], { color: "#4F9FC4", steps: [], paint: (u, v) => { const [x, z] = [u - 60, -3 - v]; const row = Math.floor(Math.log(-z) * 3.6 + Math.sin(x * 0.35) * 0.16); return { id: row, color: ["#4F9FC4", "#64B0CE", "#7CC3D4", "#4390BA"][Math.abs(row) % 4] }; } }));
      const rise = (x, z) => 0.16 * Math.sin(x * 0.5 + 1) + 0.1 * Math.sin(z * 0.7) + (z < -1 ? (z + 1) * 0.1 : 0);
      land(stage, [-12, 12], [-4.6, 9], rise, { color: "#8CBF6A", steps: [0.64], paint: (x, z) => { const way = 0.55 * Math.sin(z * 0.45 + 0.5) + 0.3; if (Math.abs(x - way) < 0.52 + z * 0.02) return { id: "way" + Math.floor(z / 1.3), color: Math.floor(z / 1.3) % 2 ? "#E8D3B0" : "#DDC49C" }; return { id: "g" + Math.floor((z + x * 0.1) / 0.9), color: Math.floor((z + x * 0.1) / 0.9) % 2 ? "#8CBF6A" : "#7DB260" }; } });
      // 유채꽃 무더기
      for (let i = 0; i < 330; i++) { const z = 7.4 - 11.4 * Math.sqrt(random()); const x = random.range(-6.6, 6.6); const way = 0.55 * Math.sin(z * 0.45 + 0.5) + 0.3; if (Math.abs(x - way) < 0.86 || Math.abs(z + 1.9) < 0.5) continue; stage.at([x, rise(x, z), z], () => stage.group(() => { const h = random.range(0.42, 0.72); stage.tube([[0, 0, 0], [0.02, h, 0]], 0.025, { color: "#5FA653", steps: [] }, { sides: 6 }); for (let k = 0; k < 4; k++) stage.at([Math.sin(k * 2.1) * 0.13, h + (k % 2) * 0.1, Math.cos(k * 2.1) * 0.13], () => stage.ball([0.125, 0.105, 0.125], { color: ["#F9D13C", "#FBDD62", "#F5C22E"][(i + k) % 3], steps: [] }, { sides: 12 })); })); }
      // 검은 돌담
      [[-9, 9]].forEach(([a, b]) => { for (let x = a; x < b;) { const w = random.range(0.42, 0.7); const way = 0.55 * Math.sin(-1.9 * 0.45 + 0.5) + 0.3; if (Math.abs(x + w / 2 - way) > 0.95) [0, 0.36, 0.66].forEach((y, row) => stage.at([x + w / 2 + row * 0.13, rise(x, -1.9) + y, -1.9 + random.range(-0.06, 0.06)], { turn: random() * 6 }, () => stage.lathe([[0, 0], [w * 0.5, 0.05], [w * 0.52, 0.2], [w * 0.34, 0.36], [0, 0.38]], { color: ["#6B6A86", "#7C7A96", "#5C5B78"][Math.floor(random() * 3)], steps: [0.66] }, { sides: 7 }))); x += w * 0.92; } });
      // 등대
      stage.at([3.4, -0.4, -8.5], () => stage.group(() => { stage.lathe([[1.7, 0], [1.3, 0.55], [0.9, 0.8], [0, 0.85]], { color: "#7C7A96" }, { sides: 9 }); stage.at([0, 0.8, 0], () => { stage.lathe([[0.62, 0], [0.42, 3.2], [0, 3.2]], { color: "#FFFDF6", paint: (u, v) => { const k = Math.floor(v / 0.64); return { id: k, color: k % 2 ? "#E8573F" : "#FFFDF6" }; } }); stage.at([0, 3.2, 0], () => { stage.cyl(0.58, 0.14, { color: "#5C5B78" }); stage.at([0, 0.14, 0], () => stage.cyl(0.32, 0.6, { color: "#FFE9A0", glow: 0.95, paint: (u) => ({ id: Math.floor(u / TAU * 8), color: Math.floor(u / TAU * 8) % 2 ? "#FFE9A0" : "#FFF6D0" }) })); stage.at([0, 0.74, 0], () => stage.lathe([[0.44, 0], [0.3, 0.24], [0.06, 0.42], [0, 0.6]], { color: "#E8573F" })); }); }); }));
      // 바람개비 발전기 둘
      [[-3.6, -13, 7.4, 0.5], [-0.4, -19, 7.6, 1.4]].forEach(([x, z, h, spin]) => stage.at([x, -0.4, z], () => stage.group(() => { stage.lathe([[0.2, 0], [0.1, h], [0, h]], { color: "#FFFDF6" }, { sides: 16 }); stage.at([0, h, 0.2], { roll: spin }, () => { for (let k = 0; k < 3; k++) stage.at([0, 0, 0], { roll: k * TAU / 3 }, () => stage.plate([[-0.08, 0], [0.1, 0.12], [0.2, 0.7], [0.03, 2.7], [-0.05, 2.7]], 0.05, { color: "#FFFDF6", steps: [] })); stage.ball([0.17, 0.17, 0.17], { color: "#E3E8F0" }, { sides: 16 }); }); })));
      [[-2.4, 5.6, -20, 5], [3.4, 6.6, -22, 6], [7.5, 4.6, -24, 5]].forEach(([x, y, z, w]) => stage.at([x, y, z], () => cloud(stage, random, w, "#FFFFFF")));
    },
    engrave: { limit: 32, least: 175 }
  },
  {
    title: "눈 오는 밤 포장마차",
    category: "풍경 여행",
    set: "night",
    view: {
      eye: [-2.2, 2.15, 8.6], target: [0.2, 1.5, 0], fov: 41,
      ambient: ["#9DA6E8", 0.56],
      sun: { from: [-0.4, 0.9, 0.6], color: "#D6DEFF", power: 0.3, reach: 8, center: [0, 1, 0] },
      lamps: [{ at: [0, 1.9, 0.3], color: "#FFC46E", power: 1.15, reach: 1.9 }, { at: [3.4, 2.7, -1.0], color: "#FFD58F", power: 0.6, reach: 1.4 }],
      steps: [0.55, 0.85, 1.25],
      sky: (x, y) => { const k = Math.floor((y + Math.sin(x * 4) * 0.012) / 0.12); return { id: "b" + k, color: ["#252B66", "#2E3678", "#3D448C", "#53549E", "#7068AE"][Math.max(0, Math.min(4, k))] }; }
    },
    draw(stage) {
      const random = createRandom(81);
      stage.at([0, -0.01, 0], () => stage.box([40, 0.001, 24], { color: "#C9D4F2", paint: (u, v) => { const [x, z] = [u - 20, 12 - v]; const k = Math.floor((z + Math.sin(x * 0.8) * 0.35) / 1.2); return { id: k, color: ["#C9D4F2", "#B9C6EC", "#DAE3F8"][Math.abs(k) % 3] }; } }));
      // 뒤편의 건물들
      [[-4.6, 5.4, 2.6, "#4A4F96"], [-1.6, 6.6, 2.8, "#585BA4"], [1.5, 5.0, 2.9, "#454A90"], [4.6, 7.0, 2.8, "#5E60A8"], [7.6, 5.2, 2.8, "#4A4F96"]].forEach(([x, h, w, color], i) => stage.at([x, 0, -5 - (i % 2)], () => stage.group(() => { stage.box([w, h, 1.5], { color, steps: [], sides: { 0: { paint: (u, v) => { const [cw, ch] = [0.62, 0.86]; const [a, b] = [Math.floor(u / cw), Math.floor((h - 0.3 - v) / ch)]; const [p, q] = [u / cw - a, (h - 0.3 - v) / ch - b]; if (b >= 0 && p > 0.2 && p < 0.82 && q > 0.18 && q < 0.78) { const on = (a * 5 + b * 7 + i * 3) % 5; return { id: `${a},${b}`, color: on < 2 ? "#FFD98A" : on === 2 ? "#F7A95B" : "#343A7C" }; } return { id: "wall", color }; } } } }); stage.at([0, h, 0], () => stage.box([w + 0.12, 0.16, 1.62], { color: "#E9EFFC" })); })));
      // 주황 천막. 앞은 걷어 올렸다.
      const [w, d] = [3.5, 2.2];
      stage.at([0.1, 0, 0], () => {
        stage.group(() => {
          [[-w / 2, d / 2], [w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2]].forEach(([x, z]) => stage.at([x, 0, z], () => stage.cyl(0.05, 2.35, { color: "#8C93C4" }, { sides: 12 })));
          [1, -1].forEach((s) => stage.sheet((u, v) => [(u - 0.5) * (w + 0.36), 3.1 - 0.78 * v ** 0.85 - 0.05 * Math.sin(u * Math.PI) * v, s * v * (d / 2 + 0.2)], 28, 8, { color: "#F2793C", steps: [0.6, 1.0], paint: (u) => ({ id: Math.floor(u * 8), color: Math.floor(u * 8) % 2 ? "#F2793C" : "#F7934F" }) }));
          // 지붕 위에 쌓인 눈
          stage.sheet((u, v) => [(u - 0.5) * (w + 0.3), 3.16 - 0.36 * v ** 1.2 + 0.06 * Math.sin(u * 9), v * (d / 4 + 0.12 * Math.sin(u * 13) + 0.12)], 44, 6, { color: "#F4F7FF", steps: [0.6] });
          [-1, 1].forEach((s) => stage.at([s * w / 2, 0, 0], { turn: s * Math.PI / 2 }, () => stage.plate([[-d / 2, 0.05], [d / 2, 0.05], [d / 2, 2.32], [0, 3.05], [-d / 2, 2.32]], 0.02, { color: "#F2793C", steps: [0.6, 1.0], paint: (u, v) => v > 1.05 && v < 1.95 && Math.abs(u) < 0.82 ? { id: "w" + Math.floor((u + 0.82) / 0.547), color: "#FFE3A8" } : undefined })));
          stage.at([0, 0, -d / 2], () => stage.plate([[-w / 2, 0], [w / 2, 0], [w / 2, 2.35], [-w / 2, 2.35]], 0.02, { color: "#F9A85E", steps: [0.8, 1.2], paint: stripes(["#F9A85E", "#F79A4C"], 0.5) }));
          for (let k = 0; k < 8; k++) { const cw = (w + 0.36) / 8; stage.at([-(w + 0.36) / 2 + (k + 0.5) * cw, 2.33, d / 2 + 0.2], () => stage.plate([[-cw / 2, 0], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + Math.PI * i / 8; return [Math.cos(a) * cw / 2, -0.12 + Math.sin(a) * 0.17]; }), [cw / 2, 0]], 0.02, { color: k % 2 ? "#F2793C" : "#FFF1DC", steps: [] })); }
        });
        // 조리대와 음식
        stage.at([0, 0, 0.72], () => stage.group(() => { stage.box([3.1, 0.92, 0.66], { color: "#5B86A8", sides: { 0: { paint: (u, v) => v > 0.14 && v < 0.78 ? { id: "p" + Math.floor(u / 0.62), color: Math.floor(u / 0.62) % 2 ? "#FFF1DC" : "#E2536A" } : undefined } } }); stage.at([0, 0.92, 0.02], () => stage.box([3.25, 0.07, 0.82], { color: "#D9DEEE" })); }));
        stage.at([-0.95, 0.99, 0.66], () => stage.group(() => { stage.box([1.0, 0.16, 0.6], { color: "#B4BBD6" }); stage.at([0, 0.165, 0], () => stage.box([0.9, 0.005, 0.5], { color: "#E8913A", steps: [] })); for (let i = 0; i < 7; i++) stage.at([-0.36 + i * 0.12, 0.2, (i % 2 ? 0.1 : -0.1)], { roll: 0.12 * (i % 3 - 1) }, () => { stage.cyl(0.014, 0.62, { color: "#D99E68", steps: [] }, { sides: 8 }); [0.12, 0.25, 0.38].forEach((y, k) => stage.at([0, y, 0], () => stage.ball([0.075, 0.062, 0.06], { color: k % 2 ? "#F4D9A0" : "#EBC07C", steps: [] }, { sides: 14 }))); }); }));
        stage.at([0.32, 0.99, 0.66], () => stage.group(() => { stage.cyl(0.36, 0.24, { color: "#8C93C4" }); stage.at([0, 0.24, 0], () => stage.lathe([[0.32, 0], [0, 0.002]], { color: "#D9434A", steps: [] })); for (let i = 0; i < 12; i++) stage.at([Math.sin(i * 2.4) * 0.2 * Math.sqrt(i / 6), 0.27, Math.cos(i * 2.4) * 0.2 * Math.sqrt(i / 6)], { turn: i, roll: Math.PI / 2 }, () => stage.at([0, -0.09, 0], () => stage.cyl(0.042, 0.18, { color: "#FFF1DC", steps: [] }, { sides: 10 }))); }));
        stage.at([1.12, 0.99, 0.66], () => { [0, 1, 2].forEach((k) => stage.at([0.02 * k, k * 0.075, 0], () => stage.lathe([[0, 0], [0.12, 0], [0.2, 0.07], [0, 0.07]], { color: k % 2 ? "#7CC8C0" : "#FFF1DC" }, { sides: 28 }))); stage.at([0.36, 0, 0.12], () => stage.lathe([[0, 0], [0.075, 0], [0.08, 0.3], [0.035, 0.4], [0.035, 0.5], [0, 0.5]], { color: "#5FA68C", paint: (u, v) => v > 0.08 && v < 0.24 ? { id: 1, color: "#FFF1DC" } : undefined }, { sides: 20 })); });
        [-0.95, 0.05, 1.05].forEach((x, i) => stage.at([x, 2.0, 0.75], () => stage.group(() => { stage.wire([[0, 0.1, 0], [0, 0.8, 0]], 2); stage.ball([0.13, 0.15, 0.13], { color: "#FFF1B8", glow: 1 }, { sides: 22 }); stage.at([0, 0.13, 0], () => stage.cyl(0.05, 0.07, { color: "#5C5B78" }, { sides: 12 })); })));
        // 의자
        [-1.05, -0.2, 0.65, 1.4].forEach((x, i) => stage.at([x, 0, 1.72 + (i % 2) * 0.16], () => stage.group(() => { stage.at([0, 0.42, 0], () => stage.lathe([[0, 0], [0.21, 0], [0.23, 0.05], [0.19, 0.1], [0, 0.1]], { color: i % 2 ? "#E2536A" : "#3E7EA8" }, { sides: 32 })); [0.6, 2.7, 4.8].forEach((a) => stage.tube([[Math.sin(a) * 0.13, 0.44, Math.cos(a) * 0.13], [Math.sin(a) * 0.21, 0, Math.cos(a) * 0.21]], 0.022, { color: "#5C5B78", steps: [] }, { sides: 8 })); })));
      });
      // 가로등과 나무
      stage.at([3.3, 0, -0.9], () => stage.group(() => { stage.cyl(0.07, 3.3, { color: "#3A3F7E" }, { sides: 14 }); stage.at([0, 3.3, 0], () => { stage.lathe([[0.1, 0], [0.24, 0.34], [0, 0.34]], { color: "#FFE9A0", glow: 1 }, { sides: 6 }); stage.at([0, 0.34, 0], () => stage.lathe([[0.3, 0], [0.08, 0.2], [0, 0.26]], { color: "#F4F7FF" }, { sides: 6 })); }); }));
      stage.at([-3.2, 0, -1.4], () => pine(stage, 3.7, ["#3F6E88", "#4C8098", "#35607C"], { layers: 5, snow: "#F4F7FF" })); stage.at([4.4, 0, 1.1], () => pine(stage, 2.6, ["#3F6E88", "#4C8098", "#35607C"], { layers: 4, snow: "#F4F7FF" }));
      stage.at([-1.95, 0, 2.6], () => stage.group(() => { [[0, 0.3, 0.36], [0, 0.82, 0.25]].forEach(([x, y, r]) => stage.at([x, y, 0], () => stage.ball([r, r * 0.94, r], { color: "#F4F7FF" }))); stage.at([0, 0.62, 0], () => stage.lathe([[0.2, 0], [0.24, 0.04], [0.2, 0.09]], { color: "#E2536A", steps: [] })); [-0.075, 0.075].forEach((x) => stage.at([x, 0.88, 0.235], () => stage.ball([0.025, 0.028, 0.015], { color: "#1B1B1B", ink: true }, { sides: 10 }))); stage.at([0, 0.82, 0.24], { tilt: Math.PI / 2 }, () => stage.lathe([[0.04, 0], [0, 0.2]], { color: "#F2793C", steps: [] }, { sides: 10 })); stage.at([0, 1.02, 0], () => stage.lathe([[0.22, 0], [0.22, 0.03], [0.13, 0.04], [0.12, 0.2], [0, 0.21]], { color: "#3E7EA8" }, { sides: 28 })); }));
      for (let i = 0; i < 30; i++) stage.at([random.range(-3, 3.6), random.range(0.6, 4.6), random.range(1.6, 4.4)], () => stage.ball([0.05, 0.05, 0.05], { color: "#FFFFFF", glow: 1, steps: [] }, { sides: 14 }));
    },
    engrave: { limit: 32, least: 175 }
  },
  {
    title: "단풍 호수의 오두막",
    category: "풍경 여행",
    set: "autumn",
    view: {
      eye: [-1.6, 2.6, 13.2], target: [0.1, 2.0, 0], fov: 38,
      ambient: ["#BDB4EA", 0.6],
      sun: { from: [-0.6, 0.75, 0.6], color: "#FFE2AE", power: 0.62, reach: 10, center: [0, 1.5, 0] },
      steps: [0.62, 0.98],
      sky: (x, y) => fan(x, y, 0.3, 0.2, 0.08, 0.12, ["#FFF6D0", "#FFE9B4", "#FCD3A4", "#F3BCA8", "#D9ABC0", "#B3A2CE"])
    },
    draw(stage) {
      const random = createRandom(92);
      ridge(stage, -30, 30, "#A596CC", (x) => 5.4 + 2.3 * Math.sin(x * 0.2 + 0.6) + 0.8 * Math.sin(x * 0.55 + 1)); ridge(stage, -24, 26, "#B9879E", (x) => 3.4 + 1.2 * Math.sin(x * 0.3 + 3) + 0.4 * Math.sin(x * 0.9)); ridge(stage, -18, 22, "#C9785A", (x) => 1.9 + 0.7 * Math.sin(x * 0.4 + 5));
      const tone = ["#E8573F", "#F2813F", "#F7A84B", "#D9443F", "#F7C04B", "#C95A3C"];
      const crownAt = (x, y, z, h, i) => stage.at([x, y, z], () => stage.group(() => { stage.cyl(h * 0.035, h * 0.5, { color: "#7A5560" }, { sides: 10 }); [[0, 0.72, 0, 0.3], [-0.19, 0.55, 0.05, 0.22], [0.2, 0.56, 0.04, 0.23], [0.02, 0.5, 0.12, 0.2]].forEach(([a, b, c, r], k) => stage.at([a * h, b * h, c * h], () => stage.ball([r * h, r * h * 0.92, r * h * 0.8], { color: tone[(i + k) % 6], steps: [0.64], paint: (u, v) => { const c = cells(0.17, ["a", "b", "c", "d"], i + k)(u * 1.8 * Math.sin(Math.PI * (0.12 + v * 0.76)), v); return c.color === "a" ? { id: c.id, color: tone[(i + k + 1) % 6] } : undefined; } }, { sides: 36 }))); }));
      // 물가의 땅
      const shore = [[-14, -9], [-14, -2.2], [-7, -1.7], [-3.5, -0.9], [-0.5, -0.3], [2.5, 0.35], [5, 0.0], [9, -0.8], [14, -1.4], [14, -9]];
      stage.at([0, -0.35, 0], flatDown, () => stage.plate(shore.map(([x, z]) => [x, -z]), 0.6, { color: "#C9A05C", steps: [0.62], paint: (u, v) => ({ id: Math.floor((v + Math.sin(u) * 0.2) / 1.2), color: Math.floor((v + Math.sin(u) * 0.2) / 1.2) % 2 ? "#C9A05C" : "#D9B26C" }) }));
      stage.at([0, 0, -8], () => stage.box([60, 0.001, 44], { color: "#6F8FC0", steps: [0.72], paint: (u, v) => { const [x, z] = [u - 30, 14 - v]; const row = Math.floor(Math.log(Math.max(0.6, 13.4 - z)) * 6 + Math.sin(x * 0.7) * 0.22); return { id: row, color: z > 4 ? ["#7E98C8", "#6A88BC", "#8FA6D0"][Math.abs(row) % 3] : ["#7E98C8", "#6A88BC", "#E0A07C", "#8FA6D0", "#5F7CB4", "#D98C70"][Math.abs(row) % 6] }; } }));
      for (let i = 0; i < 15; i++) { const x = -9.4 + i * 1.34; if (Math.abs(x - 1.2) < 1.9) continue; crownAt(x + random.range(-0.3, 0.3), 0.2, -5.4 + random.range(-1.2, 0.8), random.range(3.0, 4.3), i); } [[-3.4, -2.0, 4.6], [-5.6, -2.8, 4.9], [5.0, -1.7, 4.8], [7.0, -2.4, 4.4]].forEach(([x, z, h], i) => crownAt(x, 0.2, z, h, i * 2 + 1)); [[-1.7, -4.2, 5.4], [3.5, -4.6, 5.8]].forEach(([x, z, h]) => stage.at([x, 0.2, z], () => pine(stage, h, ["#4F7E78", "#5F9288", "#3F6A6C"], { layers: 6 })));
      // 통나무 오두막
      stage.at([1.1, 0.25, -1.9], { turn: -0.3 }, () => stage.group(() => {
        const [w, h, d] = [3.0, 1.7, 2.3];
        for (let k = 0; k < 7; k++) { [-1, 1].forEach((s) => { stage.at([-w / 2 - 0.16, 0.12 + k * 0.243, s * d / 2], { roll: -Math.PI / 2 }, () => stage.cyl(0.13, w + 0.32, { color: k % 2 ? "#B5714A" : "#A8653F" }, { sides: 14 })); stage.at([s * w / 2, 0.0 + k * 0.243 + 0.12, -d / 2 - 0.16], { tilt: Math.PI / 2 }, () => stage.cyl(0.13, d + 0.32, { color: k % 2 ? "#A8653F" : "#B5714A" }, { sides: 14 })); }); }
        stage.box([w - 0.05, h, d - 0.05], { color: "#8A5638" });
        [-1, 1].forEach((s) => stage.at([s * w / 2, h - 0.02, 0], { turn: s * Math.PI / 2 }, () => stage.plate([[-d / 2, 0], [d / 2, 0], [0, 1.18]], 0.04, { color: "#B5714A", paint: stripes(["#B5714A", "#A8653F"], 0.24, false) })));
        [1, -1].forEach((s) => stage.at([0, h, 0], () => stage.sheet((u, v) => [(u - 0.5) * (w + 0.8), 1.3 * (1 - v) - 0.08 * v, s * v * (d / 2 + 0.42)], 1, 1, { color: "#5E6E98", paint: (u, v) => { const row = Math.floor(v * 5); const at = Math.floor(u * 11 + (row % 2) * 0.5); return { id: `${at},${row}`, color: ["#5E6E98", "#6E7FA8", "#52628C"][(at + row * 2) % 3] }; } })));
        stage.at([-0.62, 0, d / 2 + 0.12], () => { stage.box([0.66, 1.28, 0.06], { color: "#4FA08C" }); stage.at([0.2, 0.62, 0.07], () => stage.ball([0.04, 0.04, 0.04], { color: "#F2C25B", steps: [] }, { sides: 10 })); });
        stage.at([0.62, 0.6, d / 2 + 0.12], () => { stage.box([0.92, 0.74, 0.05], { color: "#FFF1DC" }); stage.at([0, 0.07, 0.052], () => stage.plate([[-0.38, 0], [0.38, 0], [0.38, 0.6], [-0.38, 0.6]], 0, { color: "#FFD98A", glow: 1, paint: (u, v) => ({ id: `${u > 0},${v > 0.3}`, color: (u > 0) === (v > 0.3) ? "#FFD98A" : "#FFE6AC" }) })); });
        stage.at([0.95, h + 0.55, -0.35], () => { stage.box([0.46, 1.35, 0.46], { color: "#B8A4B0", paint: cells(0.2, ["#B8A4B0", "#A892A4", "#C9B8C0"], 3) }); [[0, 1.75, 0.2], [0.2, 2.15, 0.28], [0.5, 2.68, 0.36]].forEach(([x, y, r]) => stage.at([x, y, 0], () => stage.ball([r * 1.1, r, r * 0.8], { color: "#F6EEF4", steps: [0.8] }, { sides: 30 }))); });
      }));
      // 잔교와 배
      stage.at([-0.55, 0.1, 1.2], () => stage.group(() => { for (let i = 0; i < 11; i++) stage.at([0, 0.12, -0.9 + i * 0.36], () => stage.box([1.05, 0.07, 0.32], { color: i % 2 ? "#C98B5A" : "#B97A4C", steps: [] })); [[-0.5, 0.3], [0.5, 0.3], [-0.5, 2.5], [0.5, 2.5]].forEach(([x, z]) => stage.at([x, -0.5, z], () => stage.cyl(0.09, 1.05, { color: "#8A5638" }, { sides: 14 }))); }));
      stage.at([1.55, 0.05, 3.1], { turn: 1.0 }, () => stage.group(() => { const shell = (grow) => (u, v) => { const t = v * 2 - 1; const wide = (0.46 + grow) * (1 - Math.abs(t) ** 2.6); const a = (u - 0.5) * Math.PI; return [Math.sin(a) * wide, 0.34 - Math.cos(a) * (0.34 + grow) + t * t * 0.17, t * (1.3 + grow)]; }; stage.sheet(shell(0), 20, 40, { color: "#E8A06A", steps: [] }); stage.sheet(shell(0.05), 20, 40, { color: "#D9524A", steps: [0.7] }); [-0.5, 0.35].forEach((z) => stage.at([0, 0.24, z], () => stage.box([0.8, 0.05, 0.22], { color: "#B97A4C" }))); stage.tube([[-0.7, 0.5, 0.5], [0.75, 0.42, -0.5]], 0.03, { color: "#F6E3C4", steps: [] }, { sides: 8 }); }));
      for (let i = 0; i < 20; i++) stage.at([random.range(-4.4, 3.6), 0.015, random.range(2.6, 8.4)], { turn: random() * 6, tilt: -Math.PI / 2 }, () => { const s = random.range(0.12, 0.17); stage.plate(Array.from({ length: 10 }, (_, k) => { const t = k / 10 * TAU; return [Math.sin(t) * s * (k % 2 ? 0.45 : 1), Math.cos(t) * s * (k % 2 ? 0.45 : 1)]; }), 0.004, { color: random.pick(tone), steps: [] }); });
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "눈 덮인 산장",
    category: "풍경 여행",
    set: "night",
    view: {
      eye: [2.4, 2.9, 11.6], target: [0.0, 2.1, 0], fov: 40,
      ambient: ["#A7B4F0", 0.6],
      sun: { from: [0.5, 0.8, 0.6], color: "#E6ECFF", power: 0.4, reach: 9, center: [0, 1.4, 0] },
      lamps: [{ at: [-0.3, 1.3, 2.4], color: "#FFC67A", power: 0.75, reach: 1.6 }],
      steps: [0.62, 0.92],
      sky: nightSky(createRandom(5), { bands: [{ to: 0.12, color: "#28306E" }, { to: 0.24, color: "#333D86" }, { to: 0.36, color: "#46509C" }, { to: 0.48, color: "#6A68B2" }, { to: 2, color: "#9A84C4" }], stars: 24, below: 0.36, moon: { x: 0.24, y: 0.13, r: 0.07, color: "#FFF0C4", halo: ["#5A62AE", "#4A5298"], craters: [[-0.3, -0.2, 0.22], [0.3, 0.3, 0.24]] } })
    },
    draw(stage) {
      const random = createRandom(103);
      const peak = (x, z, r, h, seed) => stage.at([x, -1, z], { turn: seed }, () => stage.sheet((u, v) => { const a = u * TAU; const k = r * (1 - v) * (1 + 0.16 * Math.sin(a * 5 + seed) + 0.08 * Math.sin(a * 11)); return [Math.sin(a) * k, h * v ** 1.12, Math.cos(a) * k]; }, 44, 12, { color: "#6C78B8", steps: [0.6, 0.86], paint: (u, v) => v > 0.46 + 0.13 * Math.sin(u * TAU * 6 + seed) ? { id: "snow", color: "#EEF3FE" } : undefined }));
      peak(-7, -17, 7.5, 9.4, 1.2); peak(2.4, -20, 9, 11.4, 2.6); peak(10, -16, 7, 8.6, 4.0);
      const rise = (x, z) => 0.32 * Math.sin(x * 0.4 + 1) + 0.2 * Math.sin(z * 0.6 + x * 0.3) - 0.2;
      land(stage, [-16, 16], [-12, 10], rise, { color: "#E3EAFB", steps: [0.72], paint: (x, z) => { const way = 0.5 + 0.55 * Math.sin(z * 0.6) + (z - 2) * 0.12; if (z > 2 && Math.abs(x - way) < 0.5) return { id: "way" + Math.floor(z / 0.8), color: Math.floor(z / 0.8) % 2 ? "#B4C2EC" : "#C3CFF2" }; const k = Math.floor((z + Math.sin(x * 0.5) * 0.6) / 1.9); return { id: k, color: ["#E3EAFB", "#D3DDF6", "#F1F5FE"][Math.abs(k) % 3] }; } });
      // 나무집
      stage.at([-0.35, 0, -0.4], { turn: 0.24 }, () => stage.group(() => {
        const [w, h, d] = [3.6, 1.5, 2.8];
        stage.box([w, 0.5, d], { color: "#8C93C4", paint: cells(0.36, ["#8C93C4", "#7C83B8", "#A0A6D2"], 4) });
        stage.at([0, 0.5, 0], () => stage.box([w - 0.1, h, d - 0.1], { color: "#A8653F", paint: stripes(["#A8653F", "#B5714A"], 0.25, false) }));
        [-1, 1].forEach((s) => stage.at([0, 0.5 + h, s * (d / 2 - 0.05)], { turn: s < 0 ? Math.PI : 0 }, () => stage.plate([[-w / 2, 0], [w / 2, 0], [0, 1.75]], 0.02, { color: "#B5714A", paint: stripes(["#B5714A", "#C07E54"], 0.25) })));
        // 가파른 지붕과 두껍게 쌓인 눈
        [1, -1].forEach((s) => { stage.sheet((u, v) => [s * (v * (w / 2 + 0.55)), 0.5 + h + 1.95 - v * 2.42, (u - 0.5) * (d + 0.9)], 1, 1, { color: "#7A4A3A" }); stage.sheet((u, v) => { const [a, b] = [u * TAU, v]; const puff = 0.2 * Math.sin(Math.PI * Math.min(1, b * 1.02)) + 0.1; return [s * (b * (w / 2 + 0.6)) + s * 0.1 * Math.max(0, Math.sin(a)), 0.5 + h + 2.0 - b * 2.42 + (Math.sin(a) > 0 ? puff : 0.0) + 0.03 * Math.sin(b * 11), Math.cos(a) * (d / 2 + 0.5)]; }, 28, 22, { color: "#F4F7FF", steps: [0.66, 0.92] }); });
        // 문과 창, 난간
        const glow = (x, y, w2, h2, c = 2) => stage.at([x, y, d / 2 - 0.04], () => { stage.box([w2 + 0.16, h2 + 0.16, 0.05], { color: "#E9DCC3", steps: [] }); stage.at([0, 0.08, 0.052], () => stage.plate([[-w2 / 2, 0], [w2 / 2, 0], [w2 / 2, h2], [-w2 / 2, h2]], 0, { color: "#FFD98A", glow: 1, paint: (u, v) => { const [a, b] = [Math.floor((u + w2 / 2) / (w2 / c)), Math.floor(v / (h2 / 2))]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#FFD98A" : "#FFE6AC" }; } })); });
        glow(-1.0, 0.95, 0.72, 0.72); glow(1.0, 0.95, 0.72, 0.72); glow(0, 2.42, 0.6, 0.6);
        stage.at([0, 0.5, d / 2 - 0.04], () => { stage.box([0.76, 1.32, 0.06], { color: "#C9434F" }); stage.at([0, 0.78, 0.09], () => { stage.tube(ring(0.19, 30).map(([x, , z]) => [x, z, 0]), 0.06, { color: "#4A8F5C", steps: [] }, { sides: 10, isClosed: true }); stage.at([0, -0.2, 0.05], () => stage.plate([[0, 0], [-0.12, 0.07], [-0.12, -0.08], [0, 0], [0.12, 0.07], [0.12, -0.08]], 0.02, { color: "#F2C25B", steps: [] })); }); });
        stage.at([0, 0.02, d / 2 + 0.3], () => { stage.box([1.3, 0.34, 0.5], { color: "#B97A4C" }); stage.at([0, 0, 0.45], () => stage.box([1.3, 0.17, 0.4], { color: "#C98B5A" })); });
        for (let i = 0; i < 13; i++) { const t = i / 12; const x = (t - 0.5) * (w + 0.6); const y = 0.5 + h + 1.82 - Math.abs(t - 0.5) * 2 * 2.3; stage.at([x, y - 0.09, d / 2 + 0.44], () => stage.ball([0.07, 0.09, 0.07], { color: ["#F2C25B", "#E8573F", "#7CC8C0"][i % 3], glow: 0.95, steps: [] }, { sides: 14 })); }
        stage.at([-0.95, 0.5 + h + 0.55, -0.4], () => { stage.box([0.5, 1.5, 0.5], { color: "#8C93C4", paint: cells(0.22, ["#8C93C4", "#7C83B8", "#A0A6D2"], 9) }); stage.at([0, 1.5, 0], () => stage.box([0.6, 0.14, 0.6], { color: "#F4F7FF" })); [[0, 1.9, 0.18], [-0.16, 2.24, 0.25], [-0.42, 2.72, 0.33]].forEach(([x, y, r]) => stage.at([x, y, 0], () => stage.ball([r * 1.1, r, r * 0.8], { color: "#C3CBEE", steps: [0.8] }, { sides: 30 }))); });
      }));
      const trees = ["#3F7A84", "#4C8C94", "#356C78"];
      [[-4.0, -1.6, 5.2], [-5.4, 0.6, 4.4], [-3.5, 1.6, 2.4], [3.3, -2.2, 5.6], [4.6, 0.0, 4.6], [2.9, 1.6, 2.2], [-2.6, -4.4, 5.6], [5.8, -4, 5.6]].forEach(([x, z, h], i) => stage.at([x, rise(x, z) - 0.05, z], () => pine(stage, h, trees, { layers: h > 4 ? 6 : 4, turn: i, snow: "#F4F7FF" })));
      // 썰매와 장작
      stage.at([-2.0, rise(-2, 3.4), 3.4], { turn: 0.5 }, () => stage.group(() => { [-0.26, 0.26].forEach((x) => stage.tube(path([[x, 0.02, 0.8], [x, 0.02, -0.6], [x, 0.16, -0.9], [x, 0.36, -0.84]], 5), 0.03, { color: "#C9434F", steps: [] }, { sides: 8 })); for (let i = 0; i < 4; i++) stage.at([-0.24 + i * 0.16, 0.2, -0.05], () => stage.box([0.14, 0.04, 1.4], { color: i % 2 ? "#D99E68" : "#C98B5A", steps: [] })); [[-0.1, 0.24, 0.24, "#7CC8C0"], [0.12, 0.24, -0.22, "#F2C25B"]].forEach(([x, y, z, color]) => stage.at([x, y, z], () => { stage.box([0.32, 0.28, 0.32], { color }); stage.at([0, 0.002, 0], () => stage.box([0.07, 0.285, 0.33], { color: "#E8573F", steps: [] })); })); }));
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) stage.at([1.75 + i * 0.25 + r * 0.125, rise(2, 2.4) + 0.14 + r * 0.21, 2.2], { tilt: Math.PI / 2 }, () => stage.at([0, 0, 0], () => { stage.cyl(0.12, 0.7, { color: "#8A5638" }, { sides: 18 }); stage.at([0, 0.701, 0], () => stage.lathe([[0.1, 0], [0, 0.001]], { color: "#E8B98A", steps: [] }, { sides: 18 })); }));
      for (let i = 0; i < 26; i++) stage.at([random.range(-3.4, 4), random.range(0.8, 6), random.range(2.6, 6.4)], () => stage.ball([0.055, 0.055, 0.055], { color: "#FFFFFF", glow: 1, steps: [] }, { sides: 14 }));
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "파라솔이 있는 해변",
    category: "빛과 그림자",
    set: "candy",
    view: {
      eye: [0, 15, 0.01], target: [0, 0, 0], up: [0, 0, -1], fov: 38,
      ambient: ["#C4CCF6", 0.62],
      sun: { from: [-0.62, 1, -0.4], color: "#FFF0CC", power: 0.6, reach: 9 },
      steps: [0.7]
    },
    draw(stage) {
      const random = createRandom(113);
      const edge = (x, k) => -1.35 - k * 0.62 + 0.32 * Math.sin(x * 0.9 + k * 0.9) + 0.16 * Math.sin(x * 1.9 + k) + x * 0.16;
      stage.at([0, -0.02, 0], () => stage.box([16, 0.001, 18], { color: "#F6DDB0", steps: [0.7], paint: (u, v) => { const [x, z] = [u - 8, 9 - v]; const tones = ["#FBF3E0", "#8FD8D8", "#5FC0CC", "#3FA6C4", "#2F8CB4"]; let k = -1; while (k < 4 && z < edge(x, k + 1)) k++; if (k >= 0) return { id: "sea" + k, color: tones[k] }; return z < edge(x, 0) + 0.55 ? { id: "wet", color: "#E3C294" } : { id: "sand", color: "#F6DDB0" }; } }));
      const parasol = (x, z, r, tones, turn) => stage.at([x, 1.5, z], { turn, tilt: 0.08 }, () => stage.group(() => { const n = 8; for (let k = 0; k < n; k++) stage.sheet((u, v) => { const a = (k + u) / n * TAU; const scallop = 1 - 0.035 * (1 - Math.abs(u * 2 - 1)) * v; return [Math.sin(a) * r * v * scallop, 0.5 * (1 - v * v), Math.cos(a) * r * v * scallop]; }, 8, 6, { color: tones[k % tones.length], steps: [0.84] }); stage.at([0, 0.5, 0], () => stage.ball([0.1, 0.08, 0.1], { color: "#FFFDF6", steps: [] }, { sides: 16 })); }));
      parasol(-1.75, 1.15, 1.42, ["#F2704B", "#FFF6EA"], 0.2); parasol(1.85, 2.55, 1.5, ["#3E9E9A", "#FFE08A"], 0.5); parasol(2.75, -0.35, 1.05, ["#F59BB5", "#FFF6EA"], 0.1);
      const towel = (x, z, turn, tones, w = 0.92, long = 1.95) => stage.at([x, 0.01, z], { turn }, () => { stage.box([w, 0.03, long], { color: tones[0], steps: [0.7], paint: (u, v) => ({ id: Math.floor(v / 0.39), color: tones[Math.floor(v / 0.39) % 2] }) }); stage.at([0, 0.03, -long / 2 + 0.26], () => stage.box([w * 0.72, 0.13, 0.3], { color: "#FFFDF6", steps: [0.7] })); });
      towel(-2.25, 3.35, 0.16, ["#5FC0CC", "#FFF6EA"]); towel(-0.95, 3.25, -0.06, ["#F7C04B", "#FFF6EA"]); towel(0.42, 1.55, 0.3, ["#F59BB5", "#FFE3E4"]); towel(2.9, 4.35, -0.35, ["#8C7BD0", "#E3DCF6"]);
      // 튜브, 공, 샌들, 가방
      stage.at([-0.35, 0.16, -2.75], () => stage.tube(ring(0.58, 48), 0.24, { color: "#F2704B", steps: [0.7], paint: (u, v) => ({ id: Math.floor(v * 8), color: Math.floor(v * 8) % 2 ? "#F2704B" : "#FFF6EA" }) }, { sides: 18, isClosed: true }));
      stage.at([0.75, 0.32, 0.05], { roll: 0.6, tilt: 0.3 }, () => stage.ball([0.36, 0.36, 0.36], { color: "#FFFDF6", steps: [0.74], paint: (u, v) => v > 0.9 ? { id: "cap", color: "#FFFDF6" } : { id: Math.floor(u * 6), color: ["#F2704B", "#FFFDF6", "#3FA6C4", "#FFFDF6", "#F7C04B", "#FFFDF6"][Math.floor(u * 6) % 6] } }));
      [[-0.32, 4.72, 0.2], [-0.04, 4.78, 0.06]].forEach(([x, z, turn]) => stage.at([x, 0.02, z], { turn }, () => { stage.at([0, 0, 0], flatDown, () => stage.plate(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return [Math.cos(a) * 0.115 * (1 + 0.14 * Math.sin(a)), Math.sin(a) * 0.27]; }), 0.04, { color: "#3E9E9A", steps: [] })); stage.tube([[-0.09, 0.05, 0.02], [0, 0.09, -0.13], [0.09, 0.05, 0.02]], 0.022, { color: "#FFF6EA", steps: [] }, { sides: 8 }); }));
      stage.at([1.75, 0, 4.9], { turn: 0.4 }, () => stage.group(() => { stage.at([0, 0, 0], () => stage.lathe([[0, 0], [0.42, 0], [0.5, 0.4], [0.44, 0.4], [0.4, 0.2], [0, 0.2]], { color: "#E8B98A", steps: [0.7], paint: (u) => ({ id: Math.floor(u / TAU * 16), color: Math.floor(u / TAU * 16) % 2 ? "#E8B98A" : "#D9A06C" }) }, { sides: 48 })); [["#F7C04B", -0.12, 0.05], ["#5FC0CC", 0.14, -0.08], ["#F59BB5", 0.05, 0.18]].forEach(([color, x, z]) => stage.at([x, 0.3, z], () => stage.ball([0.17, 0.12, 0.15], { color, steps: [] }, { sides: 18 }))); }));
      stage.at([-3.2, 0, 4.85], () => stage.group(() => { stage.lathe([[0, 0], [0.7, 0], [0.72, 0.04], [0.34, 0.08], [0.32, 0.3], [0, 0.34]], { color: "#F6E3B4", steps: [0.7], paint: (u, v) => v > 0.09 && v < 0.17 ? { id: "band", color: "#E8573F" } : { id: v > 0.17 ? "top" : "rim" + Math.floor(u / TAU * 12), color: v > 0.17 || Math.floor(u / TAU * 12) % 2 ? "#F6E3B4" : "#EBCF94" } }, { sides: 60 }); }));
      // 불가사리와 조개
      [[3.5, 1.35, "#F2A08B"], [-3.5, 0.55, "#F7C04B"], [0.9, 5.5, "#F2704B"]].forEach(([x, z, color], i) => stage.at([x, 0.0, z], { turn: i * 1.1, tilt: -Math.PI / 2 }, () => stage.plate(Array.from({ length: 30 }, (_, k) => { const a = k / 30 * TAU; const r = 0.15 + 0.15 * (0.5 + 0.5 * Math.cos(a * 5)) ** 1.6; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.05, { color, steps: [] })));
      // 바다의 서프보드
      stage.at([1.6, 0.06, -3.5], { turn: 0.85 }, () => stage.at([0, 0, 0], flatDown, () => stage.plate(Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU; return [Math.cos(a) * 0.4 * (1 - 0.1 * Math.sin(a)), Math.sin(a) * 1.4]; }), 0.08, { color: "#FFE08A", steps: [0.7], paint: (u, v) => Math.abs(u) < 0.06 ? { id: "line", color: "#F2704B" } : Math.abs(v - 0.55) < 0.13 ? { id: "band", color: "#3E9E9A" } : { id: u > 0 ? "r" : "l", color: "#FFE08A" } })));
    },
    engrave: { limit: 36, least: 240 }
  },
  {
    title: "튤립 밭과 풍차",
    category: "풍경 여행",
    set: "tropic",
    view: {
      eye: [0.4, 2.35, 9.6], target: [0.1, 2.15, 0], fov: 42,
      ambient: ["#C4CAF4", 0.62],
      sun: { from: [-0.65, 0.9, 0.6], color: "#FFF1CC", power: 0.6, reach: 11, center: [0, 1.4, 0] },
      steps: [0.64, 1.0],
      sky: (x, y) => fan(x, y, 0.24, 0.42, 0.1, 0.13, ["#FFF9E0", "#FFEFC8", "#F6E0D4", "#D9DCEE", "#BAD2EE", "#9CC3EA", "#82B2E4"])
    },
    draw(stage) {
      const random = createRandom(124);
      const tones = [["#E8483F", "#F2685A"], ["#F9C93C", "#FBDB6C"], ["#F59BB5", "#F9BBCB"], ["#8C5BB0", "#A67CC4"], ["#F58A3C", "#F9A964"]];
      stage.at([0, -0.01, -8], () => stage.box([80, 0.001, 40], { color: "#8CBF6A", steps: [0.66], paint: (u, v) => { const [x, z] = [u - 40, 12 - v]; if (z < -13) return { id: "far" + Math.floor((x + z * 0.4) / 3.2), color: ["#8CBF6A", "#A9CB7C", "#F7C978", "#E8A0A8"][Math.abs(Math.floor((x + z * 0.4) / 3.2)) % 4] }; return { id: "g", color: "#8CBF6A" }; } }));
      ridge(stage, -30, 40, "#7FAE8C", (x) => 0.7 + 0.35 * Math.sin(x * 0.4) + 0.2 * Math.sin(x * 1.1));
      // 줄지어 핀 튤립. 줄은 한 점으로 모인다.
      for (let i = -7; i <= 7; i++) { const tone = tones[(i + 10) % 5]; const x = i * 0.95 + 0.2; stage.at([x, 0, -2], () => stage.box([0.62, 0.06, 20], { color: "#5FA653", steps: [0.66] })); for (let k = 0; k < 22; k++) { const z = 7.0 - k * 0.52 * (1 + k * 0.03); if (z < -8) continue; [-0.16, 0.16].forEach((s, n) => { const h = random.range(0.46, 0.62); stage.at([x + s + random.range(-0.05, 0.05), 0, z + n * 0.2], () => stage.group(() => { stage.tube([[0, 0, 0], [0, h, 0]], 0.022, { color: "#4A8F4A", steps: [] }, { sides: 6 }); if (z > 1) [0.4, 3.4].forEach((turn) => stage.at([0, 0.04, 0], { turn: turn + k, tilt: -1.15 }, () => leaf(stage, 0.4, 0.13, "#6BAE5C", { bend: 0.6 }))); stage.at([0, h, 0], { turn: k }, () => stage.sheet((u, v) => { const a = u * TAU; const r = 0.15 * Math.sin(Math.PI * (0.1 + 0.62 * v)) ** 0.7; const tip = v > 0.99 ? 0.055 * Math.abs(Math.cos(a * 1.5)) : 0; return [Math.sin(a) * r, 0.25 * v + tip, Math.cos(a) * r]; }, 36, 8, { color: tone[0], steps: [], paint: (u) => ({ id: Math.floor(u * 3), color: tone[Math.floor(u * 3) % 2] }) })); })); }); } }
      // 풍차
      const mill = (x, z, size, roofTone, spin) => stage.at([x, 0, z], { scale: size, turn: -x * 0.05 }, () => stage.group(() => {
        stage.lathe([[1.5, 0], [1.45, 0.9], [0, 0.9]], { color: "#C97F5A", paint: (u, v) => { const row = Math.floor(v / 0.22); const k = Math.floor(u / TAU * 26 + (row % 2) * 0.5); return { id: `${k},${row}`, color: ["#C97F5A", "#D9906A", "#B97050"][(k + row * 2) % 3] }; } }, { sides: 8 });
        stage.at([0, 0.9, 0], () => { stage.lathe([[1.75, 0], [1.75, 0.12], [0, 0.12]], { color: "#FFFDF6" }, { sides: 8 }); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; stage.at([Math.sin(a) * 1.66, 0.12, Math.cos(a) * 1.66], () => stage.box([0.06, 0.42, 0.06], { color: "#FFFDF6", steps: [] })); } stage.at([0, 0.52, 0], () => stage.lathe([[1.62, 0], [1.72, 0], [1.72, 0.07], [1.62, 0.07]], { color: "#FFFDF6", steps: [] }, { sides: 32 })); });
        stage.at([0, 1.0, 0], () => stage.lathe([[1.25, 0], [0.82, 2.7], [0, 2.7]], { color: roofTone[1], paint: (u, v) => ({ id: `${Math.floor(u / TAU * 8)},${Math.floor(v / 0.45)}`, color: Math.floor(v / 0.45) % 2 ? roofTone[1] : roofTone[2] }) }, { sides: 8 }));
        stage.at([0, 3.7, 0], () => { stage.lathe([[0.98, 0], [0.96, 0.18], [0.7, 0.78], [0.28, 1.12], [0, 1.18]], { color: roofTone[0] }, { sides: 32 }); });
        stage.at([0, 1.02, 1.2], () => { stage.plate([[-0.26, 0], [0.26, 0], [0.26, 0.85], [0, 1.05], [-0.26, 0.85]], 0.08, { color: roofTone[0] }); }); stage.at([0, 2.6, 0.92], () => { stage.box([0.42, 0.46, 0.06], { color: "#FFFDF6" }); stage.at([0, 0.06, 0.062], () => stage.plate([[-0.15, 0], [0.15, 0], [0.15, 0.34], [-0.15, 0.34]], 0, { color: "#7CC0D0", steps: [], paint: (u, v) => ({ id: `${u > 0},${v > 0.17}`, color: "#7CC0D0" }) })); });
        stage.at([0, 4.05, 1.25], { roll: spin }, () => { stage.at([0, 0, -0.5], { tilt: Math.PI / 2 }, () => stage.cyl(0.1, 0.6, { color: "#8A5638" }, { sides: 14 })); for (let k = 0; k < 4; k++) stage.at([0, 0, 0], { roll: k * Math.PI / 2 }, () => { stage.at([0, 0, 0], () => stage.box([0.1, 2.85, 0.08], { color: "#8A5638", steps: [] })); stage.at([0.3, 0.62, 0.01], () => stage.plate([[-0.25, 0], [0.3, 0], [0.3, 2.2], [-0.25, 2.2]], 0.03, { color: "#FFFDF6", steps: [], paint: (u, v) => ({ id: `${u > 0.03},${Math.floor(v / 0.44)}`, color: (Math.floor(v / 0.44) + (u > 0.03 ? 1 : 0)) % 2 ? "#FFFDF6" : "#F6E3C4" }) })); }); stage.ball([0.17, 0.17, 0.12], { color: "#F2C25B" }, { sides: 18 }); });
      }));
      mill(1.75, -5.4, 1.06, ["#4F7FB0", "#FFF1DC", "#F6DFC0"], 0.42); mill(-4.6, -11.5, 0.82, ["#C95344", "#E9DCEB", "#D6C6DC"], 0.1);
      for (let i = 0; i < 7; i++) stage.at([-9 + i * 1.5 + random.range(-0.3, 0.3) + (i > 3 ? 6 : 0), 0, -12.5], () => { stage.cyl(0.1, 1.3, { color: "#7A6058" }, { sides: 8 }); stage.at([0, 1.7, 0], () => stage.ball([0.62, 0.95, 0.5], { color: i % 2 ? "#6BAA60" : "#5A9A62", steps: [0.66] }, { sides: 26 })); });
      [[-3.0, 6.9, -20, 5.4], [5.4, 7.6, -22, 6]].forEach(([x, y, z, w]) => stage.at([x, y, z], () => cloud(stage, random, w, "#FFFFFF")));
    },
    engrave: { limit: 32, least: 460 }
  },
  {
    title: "호숫가의 텐트",
    category: "빛과 그림자",
    set: "night",
    view: {
      eye: [0.3, 1.9, 9.0], target: [0, 1.95, 0], fov: 38,
      ambient: ["#A9A8EC", 0.64],
      sun: { from: [0.4, 0.8, 0.5], color: "#E4E6FF", power: 0.36, reach: 8, center: [0, 1, 0] },
      lamps: [{ at: [0.5, 0.6, 1.6], color: "#FFB45E", power: 0.7, reach: 1.7 }],
      steps: [0.74],
      sky: nightSky(createRandom(15), { bands: [{ to: 0.15, color: "#2C3274" }, { to: 0.29, color: "#434A98" }, { to: 0.42, color: "#6C62AE" }, { to: 0.52, color: "#A277B8" }, { to: 2, color: "#E0929C" }], stars: 15, below: 0.36, moon: { x: 0.7, y: 0.17, r: 0.1, color: "#FFF0C4", halo: ["#6A68B4", "#555AA4"] } })
    },
    draw(stage) {
      const peak = (x, z, wide, h, color, snow) => stage.at([x, 0, z], () => { stage.plate([[-wide, 0], [wide, 0], [wide * 0.55, h * 0.42], [wide * 0.24, h * 0.72], [0, h], [-wide * 0.3, h * 0.66], [-wide * 0.62, h * 0.36]], 0, { color, steps: [] }); stage.at([0, 0, 0.02], () => stage.plate([[0, h], [wide * 0.24, h * 0.72], [wide * 0.12, h * 0.64], [wide * 0.04, h * 0.74], [-wide * 0.08, h * 0.6], [-wide * 0.18, h * 0.72], [-wide * 0.3, h * 0.66]].reverse(), 0, { color: snow, steps: [] })); });
      peak(-5.2, -22, 9, 7.4, "#6C62AE", "#E3DCF6"); peak(5.6, -20, 8, 6.2, "#7C6CB8", "#EFE6FA"); peak(0.6, -17, 6.4, 4.6, "#5A57A2", "#D3CCF0");
      stage.at([0, 0, -8.2], () => stage.box([60, 0.001, 19], { color: "#5A62AE", steps: [], paint: (u, v) => { const [x, z] = [u - 30, 1.3 - v]; const row = Math.floor(Math.log(Math.max(0.6, 8.8 - z)) * 4.6 + Math.sin(x * 0.4) * 0.1); return Math.abs(x - 3.4) < 0.9 + (row % 2) * 0.5 ? { id: "m" + row, color: row % 2 ? "#FFE3A8" : "#F6BDB2" } : { id: row, color: ["#5A62AE", "#6E72BC", "#4A5298"][Math.abs(row) % 3] }; } }));
      stage.at([0, -0.3, 0], flatDown, () => stage.plate([[-14, -8], [14, -8], [14, 1.0], [6, 0.6], [2, 1.15], [-2.5, 0.7], [-7, 1.3], [-14, 0.8]], 0.36, { color: "#4F7E88", steps: [0.74] }));
      // 텐트. 안에 불이 켜져 있다.
      stage.at([-0.75, 0.06, 0.4], { turn: 0.32 }, () => stage.group(() => { const [w, h, d] = [1.5, 1.95, 1.35]; [-1, 1].forEach((s) => stage.sheet((u, v) => [s * v * w, h * (1 - v), (u - 0.5) * 2 * d], 1, 1, { color: s > 0 ? "#F2A04C" : "#E8783F", steps: [] })); stage.at([0, 0, d - 0.02], () => { stage.plate([[-w, 0], [-0.52, 0], [0, h]], 0, { color: "#F7B95E", steps: [] }); stage.plate([[0.52, 0], [w, 0], [0, h]], 0, { color: "#F7B95E", steps: [] }); }); stage.at([0, 0, d - 0.5], () => stage.plate([[-0.95, 0], [0.95, 0], [0, h - 0.1]], 0, { color: "#FFE9A0", glow: 1 })); stage.at([-0.52, 0, d + 0.01], () => stage.plate([[0, 0], [-0.42, 0.08], [-0.16, 0.86], [0.52, h]], 0, { color: "#FFD384", steps: [] }));  }));
      // 모닥불
      stage.at([1.5, 0.06, 1.75], () => stage.group(() => { for (let k = 0; k < 8; k++) stage.at([Math.sin(k / 8 * TAU) * 0.42, 0, Math.cos(k / 8 * TAU) * 0.42], { turn: k }, () => stage.lathe([[0, 0], [0.15, 0.02], [0.13, 0.15], [0, 0.18]], { color: k % 2 ? "#8C86C0" : "#7A74B0", steps: [] }, { sides: 7 })); [0.5, 2.3].forEach((turn) => stage.at([0, 0.1, 0], { turn, roll: Math.PI / 2 - 0.1 }, () => stage.at([0, -0.4, 0], () => stage.cyl(0.075, 0.8, { color: "#7A4A4A", steps: [] }, { sides: 12 })))); [[0.27, 0.78, "#F2704B", 0], [0.18, 0.55, "#F9A93C", 0.05], [0.1, 0.32, "#FFF0A8", 0.09]].forEach(([r, h, color, z]) => stage.at([0, 0.14, z], () => stage.plate(Array.from({ length: 28 }, (_, i) => { const t = i / 27; const side = t < 0.5 ? 1 : -1; const v = t < 0.5 ? t * 2 : 2 - t * 2; return [side * r * Math.sin(Math.PI * Math.min(1, 0.22 + v * 0.78)) ** 0.8 + 0.09 * Math.sin(v * 5) * v, h * v]; }), 0, { color, glow: 1 }))); }));
      [[-3.6, -0.4, 4.4], [-4.6, 0.6, 3.6], [3.6, -0.2, 4.9], [4.7, 0.9, 3.9]].forEach(([x, z, h], i) => stage.at([x, 0, z], () => stage.plate([...Array.from({ length: 6 }, (_, k) => [[h * 0.24 * (1 - k / 6.4), h * (0.1 + k * 0.15)], [h * 0.24 * (1 - k / 6.4) * 0.5, h * (0.1 + (k + 1) * 0.15) - 0.02]]).flat(), [0, h * 1.06], ...Array.from({ length: 6 }, (_, j) => { const k = 5 - j; return [[-h * 0.24 * (1 - k / 6.4) * 0.5, h * (0.1 + (k + 1) * 0.15) - 0.02], [-h * 0.24 * (1 - k / 6.4), h * (0.1 + k * 0.15)]]; }).flat(), [-h * 0.03, h * 0.1], [-h * 0.03, 0], [h * 0.03, 0], [h * 0.03, h * 0.1]], 0.04, { color: i % 2 ? "#35577E" : "#2C4672", steps: [] })));
      stage.at([-2.35, 0.06, 2.55], { turn: 0.5 }, () => mug(stage, "#E8573F", { radius: 0.17, height: 0.34 })); stage.at([0.15, 0.06, 3.3], { roll: Math.PI / 2, turn: 0.12 }, () => stage.at([0, -0.6, 0], () => { stage.cyl(0.21, 1.35, { color: "#A8697A", steps: [0.74] }, { sides: 28 }); stage.at([0, 1.352, 0], () => stage.lathe([[0.17, 0], [0, 0.001]], { color: "#F6C9A0", steps: [] })); }));
    },
    engrave: { limit: 36, least: 1000 }
  }
];
