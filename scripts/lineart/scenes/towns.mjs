// 밤의 도시와 물가의 마을, 손때 묻은 방. 길이의 단위는 미터쯤이다.
import { bookRow, cells, createRandom, leaf, mug, nightSky, path, planks, plant, pot, ring, stripes, tiles, vine } from "./props.mjs";

const TAU = Math.PI * 2;
const flatDown = { tilt: -Math.PI / 2 };
const lerp = (a, b, t) => a + (b - a) * t;
const circle = (radius, count = 40, squash = 1) => Array.from({ length: count }, (_, i) => [Math.cos(i / count * TAU) * radius, Math.sin(i / count * TAU) * radius * squash]);

// 벽에 붙는 아치 창. 앞(z)을 보고 선다.
function archWindow(stage, w, h, { glass = "#5F87B4", frame = "#FFF6EA", lit, shutter, box: planter } = {}) {
  const arch = (a, b) => [[-a, 0], [a, 0], [a, b - a], ...Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI) * a, b - a + Math.sin(i / 12 * Math.PI) * a]), [-a, b - a]];
  stage.group(() => {
    stage.plate(arch(w / 2 + 0.07, h + 0.09), 0.05, { color: frame, steps: [0.7] });
    stage.at([0, 0.05, 0.052], () => stage.plate(arch(w / 2, h - 0.03), 0, { color: lit || glass, steps: [], glow: lit ? 1 : 0, paint: (u, v) => ({ id: `${u > 0},${Math.min(2, Math.floor(v / (h * 0.36)))}`, color: lit || glass }) }));
    stage.at([0, -0.06, 0.04], () => stage.box([w + 0.3, 0.07, 0.16], { color: frame, steps: [] }));
    if (shutter) [-1, 1].forEach((s) => stage.at([s * (w / 2 + 0.07 + w * 0.26), 0, 0.02], () => stage.plate([[-w * 0.25, 0], [w * 0.25, 0], [w * 0.25, h * 0.84], [-w * 0.25, h * 0.84]], 0.04, { color: shutter, steps: [], paint: (u, v) => ({ id: Math.floor(v / (h * 0.21)), color: shutter }) })));
    if (planter) stage.at([0, -0.22, 0.14], () => { stage.box([w + 0.12, 0.17, 0.2], { color: "#A8693F", steps: [] }); for (let i = 0; i < 6; i++) stage.at([(i - 2.5) * w / 5.4, 0.2, 0.02], () => stage.ball([0.1, 0.09, 0.1], { color: planter[i % planter.length], steps: [] }, { sides: 12 })); });
  });
}

export const TOWNS = [
  {
    title: "운하의 곤돌라",
    category: "도시와 건축",
    set: "sunset",
    view: {
      eye: [0.5, 2.5, 9.4], target: [0.0, 2.5, -4], fov: 46,
      ambient: ["#C2B8F0", 0.6],
      sun: { from: [-0.7, 0.9, 0.55], color: "#FFE6B8", power: 0.6, reach: 11, center: [0, 2, -2] },
      steps: [0.62, 0.98],
      sky: (x, y) => { const k = Math.floor((y + Math.sin(x * 5 + 1) * 0.012) / 0.09); return { id: "b" + k, color: ["#7FA8DC", "#98B8E2", "#B7C8E4", "#D6D4E0", "#F2DCCC", "#FBE3B8", "#FFEBB8"][Math.max(0, Math.min(6, k))] }; }
    },
    draw(stage) {
      const random = createRandom(131);
      // 물. 노을과 집들의 색이 비친다.
      stage.at([0, 0, -9], () => stage.box([9, 0.001, 40], { color: "#4FA0AC", steps: [0.72], paint: (u, v) => { const [x, z] = [u - 4.5, 11 - v]; const row = Math.floor(Math.log(Math.max(0.6, 9.8 - z)) * 7 + Math.sin(x * 1.4) * 0.22); const glow = Math.abs(x - 0.3 - 0.25 * Math.sin(row * 1.7)) < 0.5 + 0.34 * Math.abs(Math.sin(row * 2.3)); return glow && z < 4.4 ? { id: "g" + row, color: row % 2 ? "#F9D9A4" : "#F3BFA4" } : { id: row, color: ["#4FA0AC", "#62B0B6", "#4592A4", "#76C0C0"][Math.abs(row) % 4] }; } }));
      // 양쪽의 집. side -1 왼쪽, 1 오른쪽
      const house = (side, z, long, tall, color, trim, k) => stage.at([side * 3.0, 0, z], { turn: -side * Math.PI / 2 }, () => stage.group(() => {
        stage.at([0, -0.2, -1.5], () => stage.box([long, tall + 0.2, 3], { color, steps: [0.62, 0.98], sides: { 0: { paint: (u, v) => v < 0.75 ? { id: `b${Math.floor(u / 0.5 + Math.floor(v / 0.25) * 0.5)},${Math.floor(v / 0.25)}`, color: ["#C9A890", "#B8967F", "#D9BCA2"][Math.abs(Math.floor(u / 0.5 + Math.floor(v / 0.25) * 0.5) + Math.floor(v / 0.25)) % 3] } : { id: "wall", color } } } }));
        stage.at([0, tall, 0.06], () => stage.box([long + 0.16, 0.16, 0.3], { color: trim }));
        [1].forEach(() => stage.at([0, tall + 0.1, -1.5], () => stage.sheet((u, v) => [(u - 0.5) * (long + 0.3), 0.85 * (1 - v), v * 1.95 - 0.0], Math.round(long * 3), 4, { color: "#D9705A", paint: (u, v) => { const [a, b] = [Math.floor(u * long * 2.4), Math.floor(v * 3)]; return { id: `${a},${b}`, color: ["#D9705A", "#C95F50", "#E5846A"][(a + b * 2) % 3] }; } })));
        const n = Math.max(2, Math.round(long / 1.35)); const floors = Math.floor((tall - 1.0) / 1.5);
        for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) stage.at([(i + 0.5 - n / 2) * long / n, 1.15 + f * 1.5, 0.01], () => archWindow(stage, 0.52, 0.98, { glass: ["#5F87B4", "#4C74A4", "#7099C0"][(i + f + k) % 3], lit: (i * 3 + f * 5 + k) % 7 === 0 ? "#FFE09A" : undefined, frame: trim, shutter: k % 2 ? ["#4F8F84", "#5F7FB0"][(k >> 1) % 2] : undefined, box: (i + f + k) % 3 === 0 ? ["#F2587A", "#F9C24C", "#FFF6EA"] : undefined }));
        stage.at([(k % 2 ? -0.32 : 0.3) * long, -0.1, 0.02], () => { stage.plate([[-0.36, 0], [0.36, 0], [0.36, 0.86], [0, 1.06], [-0.36, 0.86]], 0.05, { color: ["#8A4F4A", "#4F6F8C", "#5C7F5C"][k % 3], steps: [], paint: (u) => ({ id: u > 0, color: ["#8A4F4A", "#4F6F8C", "#5C7F5C"][k % 3] }) }); stage.at([0, -0.06, 0.3], () => stage.box([1.1, 0.16, 0.62], { color: "#C9BEC4" })); });
      }));
      house(-1, 4.1, 3.5, 5.0, "#F2A98C", "#FFF1DC", 0); house(-1, 0.5, 3.5, 6.4, "#F7D08C", "#FFF6EA", 1); house(-1, -3.2, 3.7, 5.3, "#E88F86", "#FFF1DC", 2); house(-1, -7.0, 3.7, 6.2, "#C9B0DC", "#FFF6EA", 3); house(-1, -11, 4.1, 5.0, "#F2C49C", "#FFF1DC", 4);
      house(1, 4.4, 3.3, 6.2, "#F4C98A", "#FFF6EA", 5); house(1, 0.9, 3.5, 5.0, "#D98FA0", "#FFF1DC", 2); house(1, -2.8, 3.7, 6.6, "#F7E0B4", "#FFF6EA", 1); house(1, -6.6, 3.7, 5.2, "#E89A78", "#FFF1DC", 0); house(1, -10.7, 4.1, 6.0, "#B4C2E0", "#FFF6EA", 3);
      // 아치 다리와 종탑
      stage.at([0, 0, -5.2], () => stage.group(() => { const top = (x) => 1.55 + 0.72 * Math.cos(x / 3 * Math.PI / 2); const hollow = (x) => Math.abs(x) < 2.2 ? 1.72 * Math.sqrt(1 - (x / 2.2) ** 2) : -0.2; const xs = Array.from({ length: 41 }, (_, i) => -3 + i * 0.15); stage.at([0, 0, 0.5], () => stage.plate([...xs.map((x) => [x, hollow(x)]), ...xs.slice().reverse().map((x) => [x, top(x)])], 0.12, { color: "#EFE0CC", steps: [0.7], paint: (u, v) => { const a = Math.atan2(v, u / 1.1); const far = Math.hypot(u / 2.2, v / 1.72); return far < 1.24 ? { id: "arch" + Math.floor(a * 4.4), color: Math.floor(a * 4.4) % 2 ? "#D9C2AC" : "#E6D3BC" } : { id: "w" + Math.floor((u + 3) / 1.0), color: "#EFE0CC" }; } })); stage.sheet((u, v) => { const x = -3 + u * 6; return [x, top(x), 0.6 - v * 1.3]; }, 40, 1, { color: "#D9C2AC" }); stage.tube(xs.map((x) => [x, top(x) + 0.5, 0.56]), 0.06, { color: "#FFF6EA", steps: [] }, { sides: 8 }); for (let i = 0; i < 21; i++) { const x = -2.9 + i * 0.29; stage.at([x, top(x), 0.56], () => stage.lathe([[0.05, 0], [0.085, 0.2], [0.05, 0.45]], { color: "#FFF6EA", steps: [] }, { sides: 10 })); } }));
      stage.at([0.75, 0, -21], () => stage.group(() => { stage.box([2.0, 8.6, 2.0], { color: "#D98A70", steps: [0.62], paint: stripes(["#D98A70", "#E39C80"], 0.5) }); stage.at([0, 8.6, 0], () => { stage.box([2.3, 0.24, 2.3], { color: "#FFF1DC" }); stage.at([0, 0.24, 0], () => { stage.box([1.8, 1.7, 1.8], { color: "#FFF1DC", sides: { 0: { paint: (u, v) => { const p = (u % 0.6) / 0.6; return v > 0.3 && v < 1.35 && p > 0.22 && p < 0.78 ? { id: "o" + Math.floor(u / 0.6), color: "#6C6CA8" } : undefined; } } } }); stage.at([0, 1.7, 0], () => stage.lathe([[1.4, 0], [0, 2.7]], { color: "#5F9C90" }, { sides: 4 })); }); }); }));
      // 곤돌라 두 척
      const gondola = (x, z, turn, scale, tone) => stage.at([x, 0.02, z], { turn, scale }, () => stage.group(() => { const hull = (grow, deep) => (u, v) => { const t = v * 2 - 1; const wide = (0.52 + grow) * (1 - Math.abs(t) ** 2.3) + 0.015; const a = (u - 0.5) * Math.PI; return [Math.sin(a) * wide, 0.4 - Math.cos(a) * deep + 0.9 * Math.abs(t) ** 4.2, t * 2.9]; }; stage.sheet(hull(0, 0.3), 16, 50, { color: "#A8493F", steps: [] }); stage.sheet(hull(0.06, 0.4), 16, 50, { color: "#3A3560", steps: [0.7], paint: (u) => u < 0.12 || u > 0.88 ? { id: "gold" + (u > 0.5), color: "#F2C25B" } : undefined }); [[-0.75, "#D9434F"], [0.55, "#D9434F"]].forEach(([z2, color]) => stage.at([0, 0.28, z2], () => { stage.box([0.78, 0.16, 0.5], { color: tone || color }); stage.at([0, 0.14, z2 < 0 ? -0.2 : 0.2], () => stage.box([0.72, 0.42, 0.12], { color: tone || color })); })); stage.at([0, 1.28, 2.9], { turn: Math.PI / 2 }, () => stage.plate([[-0.04, -0.2], [0.14, -0.16], [0.12, 0.1], [0.3, 0.12], [0.3, 0.2], [0.1, 0.22], [0.12, 0.36], [-0.06, 0.4]], 0.05, { color: "#C9CEE0", steps: [] })); stage.at([0, 1.2, -2.86], () => stage.ball([0.08, 0.12, 0.08], { color: "#F2C25B", steps: [] }, { sides: 12 })); stage.tube([[0.44, 0.62, -1.2], [1.25, 0.02, -0.1]], 0.035, { color: "#D99E68", steps: [] }, { sides: 8 }); }));
      gondola(-0.62, 3.1, 0.26, 0.95); gondola(1.35, -1.9, 3.3, 0.78, "#3E7EA8");
      // 줄무늬 말뚝
      [[-2.05, 4.3], [-2.2, 1.6], [2.15, 2.9], [2.0, 5.1]].forEach(([x, z], i) => stage.at([x, -0.1, z], { roll: (i % 2 ? 0.05 : -0.04) }, () => { stage.lathe([[0.1, 0], [0.1, 2.3], [0, 2.3]], { color: "#FFF6EA", steps: [], paint: (u, v) => { const k = Math.floor((v + u / TAU * 0.5) / 0.25); return { id: k, color: k % 2 ? "#FFF6EA" : i % 2 ? "#3E7EA8" : "#D9434F" }; } }, { sides: 20 }); stage.at([0, 2.3, 0], () => stage.ball([0.13, 0.13, 0.13], { color: "#F2C25B", steps: [] }, { sides: 14 })); }));
      stage.group(() => { [[-2.9, 5.0, 2.9, 5.3, 1.2]].forEach(([a, b, c, d, z]) => { stage.wire(Array.from({ length: 20 }, (_, i) => { const t = i / 19; return [lerp(a, c, t), lerp(b, d, t) - 0.45 * Math.sin(Math.PI * t), z]; }), 2); ["#FFF6EA", "#F2A98C", "#7CB8C8", "#F9D37C", "#FFF6EA", "#D98FA0", "#8FC0A0"].forEach((color, i) => { const t = 0.14 + i * 0.12; stage.at([lerp(a, c, t), lerp(b, d, t) - 0.45 * Math.sin(Math.PI * t), z], () => stage.plate(i % 2 ? [[-0.2, 0], [0.2, 0], [0.24, -0.62], [0.02, -0.62], [0, -0.2], [-0.02, -0.62], [-0.24, -0.62]] : [[-0.16, 0], [0.16, 0], [0.34, -0.14], [0.27, -0.26], [0.17, -0.2], [0.17, -0.62], [-0.17, -0.62], [-0.17, -0.2], [-0.27, -0.26], [-0.34, -0.14]], 0.02, { color, steps: [] })); }); }); });
    },
    engrave: { limit: 32, least: 320 }
  },
  {
    title: "밤의 놀이공원",
    category: "도시와 건축",
    set: "night",
    view: {
      eye: [-0.5, 1.9, 13.6], target: [0.0, 3.35, 0], fov: 42,
      ambient: ["#A2A0EA", 0.6],
      sun: { from: [-0.4, 0.8, 0.7], color: "#DCD8FF", power: 0.32, reach: 10, center: [0, 2.6, 0] },
      lamps: [{ at: [-2.2, 1.6, 3.0], color: "#FFC878", power: 0.7, reach: 1.9 }, { at: [2.7, 1.6, 2.6], color: "#FFC878", power: 0.6, reach: 1.9 }],
      steps: [0.6, 0.94],
      sky: nightSky(createRandom(25), { bands: [{ to: 0.14, color: "#28285E" }, { to: 0.28, color: "#37337A" }, { to: 0.42, color: "#514394" }, { to: 0.56, color: "#7A56A6" }, { to: 2, color: "#B474AE" }], stars: 20, below: 0.42 })
    },
    draw(stage) {
      const random = createRandom(141);
      stage.at([0, -0.01, -4], () => stage.box([50, 0.001, 32], { color: "#6A60A4", paint: (u, v) => { const [x, z] = [u - 25, 12 - v]; const [a, b] = [Math.floor((x + z) / 1.4), Math.floor((x - z) / 1.4)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#6A60A4" : "#7A70B4" }; } }));
      for (let i = 0; i < 12; i++) stage.at([-13 + i * 2.4, 0, -13], () => stage.ball([1.7, 1.3 + (i % 3) * 0.4, 0.8], { color: ["#3F3C84", "#4A468E", "#37357A"][i % 3], steps: [] }, { sides: 30, from: 0 }));
      // 대관람차
      const [hub, R, z0] = [4.75, 3.55, -2.2];
      stage.group(() => {
        [-0.42, 0.42].forEach((z) => { [R, R * 0.7].forEach((r, k) => stage.at([0.6, hub, z0 + z], () => stage.tube(circle(r, 90).map(([a, b]) => [a, b, 0]), k ? 0.05 : 0.09, { color: k ? "#F59BB5" : "#FFE3B4", steps: [], glow: 0.92 }, { sides: 8, isClosed: true }))); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.13; stage.tube([[0.6, hub, z0 + z], [0.6 + Math.cos(a) * R, hub + Math.sin(a) * R, z0 + z]], 0.04, { color: "#F6EFFA", steps: [], glow: 0.86 }, { sides: 6 }); } });
        stage.at([0.6, hub, z0 - 0.5], { tilt: Math.PI / 2 }, () => stage.cyl(0.42, 1.05, { color: "#F9C24C" }, { sides: 28 })); stage.at([0.6, hub, z0 + 0.56], () => stage.plate(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; const r = i % 2 ? 0.15 : 0.34; return [Math.sin(a) * r, Math.cos(a) * r]; }), 0.03, { color: "#F2604B", steps: [] }));
        [-0.75, 0.75].forEach((z) => [-1, 1].forEach((s) => stage.tube([[0.6, hub, z0 + z], [0.6 + s * 1.75, 0, z0 + z * 1.5]], 0.12, { color: "#8C84D0" }, { sides: 10 })));
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.13; const color = ["#F2604B", "#F9C24C", "#5FC0C8", "#F59BB5", "#8CCB7C", "#A98CE0"][k % 6]; stage.at([0.6 + Math.cos(a) * R, hub + Math.sin(a) * R, z0], () => { stage.at([0, -0.86, 0], () => { stage.lathe([[0.2, 0], [0.36, 0.1], [0.38, 0.3]], { color }, { sides: 28 }); stage.at([0, 0.3, 0], () => stage.cyl(0.32, 0.3, { color: "#FFE9A8", glow: 1, paint: (u) => ({ id: Math.floor(u / TAU * 8), color: Math.floor(u / TAU * 8) % 2 ? "#FFE9A8" : "#FFF6D4" }) }, { sides: 32 })); stage.at([0, 0.6, 0], () => stage.lathe([[0.42, 0], [0.24, 0.17], [0, 0.26]], { color }, { sides: 28 })); }); }); }
      });
      // 회전목마
      stage.at([-2.35, 0, 1.1], () => stage.group(() => {
        stage.lathe([[1.75, 0], [1.75, 0.26], [0, 0.26]], { color: "#E8586A", paint: (u) => ({ id: Math.floor(u / TAU * 24), color: Math.floor(u / TAU * 24) % 2 ? "#E8586A" : "#FFF1DC" }) }, { sides: 72 }); stage.at([0, 0.26, 0], () => stage.cyl(0.5, 1.75, { color: "#F9D9A0", paint: (u, v) => ({ id: `${Math.floor(u / TAU * 10)}`, color: Math.floor(u / TAU * 10) % 2 ? "#F9D9A0" : "#8FD0D4" }) }));
        for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.35; const lift = 0.2 * Math.sin(k * 2.2); stage.at([Math.sin(a) * 1.32, 0.26, Math.cos(a) * 1.32], () => { stage.cyl(0.03, 1.8, { color: "#F9C24C", steps: [] }, { sides: 8 }); stage.at([0, 0.62 + lift, 0], { turn: a, scale: 0.86 }, () => horse(stage, ["#FFF6EA", "#F7C6B0", "#C6B8F0"][k % 3], ["#E8586A", "#4FA6B0", "#F9C24C"][k % 3])); }); }
        stage.at([0, 2.02, 0], () => { stage.lathe([[1.86, 0], [1.86, 0.3], [1.7, 0.34]], { color: "#F9C24C", paint: (u) => ({ id: Math.floor(u / TAU * 18), color: Math.floor(u / TAU * 18) % 2 ? "#F9C24C" : "#E8586A" }) }, { sides: 72 }); stage.at([0, 0.3, 0], () => stage.lathe([[1.9, 0], [0.9, 0.62], [0.2, 1.2], [0, 1.25]], { color: "#FFF1DC", steps: [0.6, 0.94], paint: (u) => ({ id: Math.floor(u / TAU * 14), color: Math.floor(u / TAU * 14) % 2 ? "#FFF1DC" : "#E8586A" }) }, { sides: 84 })); stage.at([0, 1.5, 0], () => { stage.ball([0.13, 0.13, 0.13], { color: "#F9C24C", steps: [] }, { sides: 14 }); stage.cyl(0.025, 0.7, { color: "#F9C24C", steps: [] }, { sides: 6 }); stage.at([0.24, 0.52, 0], () => stage.plate([[-0.24, 0.15], [0.24, 0], [-0.24, -0.15]], 0.01, { color: "#5FC0C8", steps: [] })); }); for (let k = 0; k < 26; k++) { const a = k / 26 * TAU; stage.at([Math.sin(a) * 1.9, 0.15, Math.cos(a) * 1.9], () => stage.ball([0.055, 0.055, 0.055], { color: "#FFF6D4", glow: 1, steps: [] }, { sides: 10 })); } });
      }));
      // 솜사탕 수레
      stage.at([2.5, 0, 2.9], { turn: -0.24 }, () => stage.group(() => { stage.at([0, 0.45, 0], () => stage.box([1.5, 0.72, 0.8], { color: "#5FC0C8", sides: { 0: { paint: (u) => ({ id: Math.floor(u / 0.25), color: Math.floor(u / 0.25) % 2 ? "#5FC0C8" : "#FFF1DC" }) } } })); stage.at([0, 1.17, 0], () => stage.box([1.62, 0.07, 0.94], { color: "#F9C24C" })); [-0.5, 0.5].forEach((x) => stage.at([x, 0.36, 0.44], () => { stage.tube(circle(0.33, 30).map(([a, b]) => [a, b, 0]), 0.045, { color: "#E8586A", steps: [] }, { sides: 8, isClosed: true }); for (let k = 0; k < 4; k++) stage.tube([[Math.cos(k * 0.785) * 0.32, Math.sin(k * 0.785) * 0.32, 0], [-Math.cos(k * 0.785) * 0.32, -Math.sin(k * 0.785) * 0.32, 0]], 0.02, { color: "#E8586A", steps: [] }, { sides: 6 }); })); [[-0.7, 0.4], [0.7, 0.4], [-0.7, -0.4], [0.7, -0.4]].forEach(([x, z]) => stage.at([x, 1.24, z], () => stage.cyl(0.03, 1.1, { color: "#FFF1DC", steps: [] }, { sides: 8 }))); stage.at([0, 2.3, 0], () => stage.lathe([[1.12, 0], [0.5, 0.36], [0, 0.5]], { color: "#F59BB5", paint: (u) => ({ id: Math.floor(u / TAU * 12), color: Math.floor(u / TAU * 12) % 2 ? "#F59BB5" : "#FFF1DC" }) }, { sides: 60 })); [[-0.5, "#F9BBD0"], [-0.17, "#B9DCF0"], [0.17, "#F9BBD0"], [0.5, "#DCC8F6"]].forEach(([x, color]) => stage.at([x, 1.24, 0.2], () => { stage.cyl(0.02, 0.3, { color: "#FFF1DC", steps: [] }, { sides: 6 }); [[0, 0.46, 0.17], [-0.09, 0.36, 0.12], [0.09, 0.37, 0.12]].forEach(([a, b, r]) => stage.at([a, b, 0], () => stage.ball([r, r, r], { color, steps: [0.7] }, { sides: 20 }))); })); }));
      // 풍선과 전구 줄, 가로등
      [[1.35, 2.5, 3.4, "#F2604B"], [1.1, 2.95, 3.3, "#F9C24C"], [1.6, 3.05, 3.2, "#5FC0C8"], [1.34, 3.4, 3.3, "#F59BB5"]].forEach(([x, y, z, color]) => { stage.at([x, y, z], () => { stage.ball([0.22, 0.27, 0.22], { color, steps: [0.7] }, { sides: 28 }); stage.at([0, -0.32, 0], () => stage.lathe([[0.05, 0], [0, 0.06]], { color, steps: [] }, { sides: 8 })); }); stage.wire([[x, y - 0.3, z], [1.55, 1.3, 3.35]], 1.6); });
      stage.wire(Array.from({ length: 30 }, (_, i) => { const t = i / 29; return [lerp(-5.6, 5.6, t), 5.0 - 0.9 * Math.sin(Math.PI * ((t * 2) % 1)), 4.2]; }), 2); for (let i = 1; i < 16; i++) { const t = i / 16; stage.at([lerp(-5.6, 5.6, t), 4.88 - 0.9 * Math.sin(Math.PI * ((t * 2) % 1)), 4.2], () => stage.ball([0.09, 0.12, 0.09], { color: ["#FFE9A8", "#F9A9B8", "#A8E4E8"][i % 3], glow: 1, steps: [] }, { sides: 14 })); }
    },
    engrave: { limit: 32, least: 190 }
  },
  {
    title: "선인장 온실",
    category: "꽃과 식물",
    set: "candy",
    view: {
      eye: [0.2, 2.1, 6.2], target: [0, 1.66, 0], fov: 39,
      ambient: ["#C6C4F2", 0.62],
      sun: { from: [-0.65, 0.95, 0.65], color: "#FFEFC8", power: 0.58, reach: 4.4, center: [0, 1.2, 0] },
      steps: [0.62, 0.98]
    },
    draw(stage) {
      const random = createRandom(151);
      stage.at([0, 0, -1.1], () => stage.plate([[-4, -1], [4, -1], [4, 5], [-4, 5]], 0, { color: "#F6C9B0", steps: [0.72], paint: (u, v) => { const inside = Math.abs(u) < 1.55 && v < 3.3 - 0 && (v < 1.75 || Math.hypot(u, v - 1.75) < 1.55); if (!inside) return { id: "wall", color: "#F3B79C" }; const far = Math.hypot(u - 0.55, v - 2.15); const k = Math.floor(far / 0.36); return { id: "sun" + k, color: ["#FFF6D0", "#FFE9B0", "#FFDBA0", "#FACBA0", "#F3BBA6", "#E8ADAF"][Math.min(5, k)] }; } }));
      const shelf = (y, w = 3.3) => stage.at([0, y, -0.35], () => { stage.box([w, 0.09, 0.85], { color: "#C98A66", paint: planks(["#C98A66", "#D99C76"], 0.3, 1.6) }); [-1, 1].forEach((s) => stage.at([s * (w / 2 - 0.35), -0.3, 0], () => stage.plate([[-0.03, 0.3], [0.03, 0.3], [0.03, 0], [-0.03, 0]], 0.7, { color: "#8A5F52", steps: [] }))); });
      shelf(1.62, 3.2); stage.at([0, -0.92, 0.4], () => stage.box([5.4, 1.52, 1.7], { color: "#D9906A", paint: (u, v) => ({ id: Math.floor(v / 0.31), color: Math.floor(v / 0.31) % 2 ? "#D9906A" : "#C97F5A" }) }));
      const spines = (r, h, n, rows, y0 = 0) => { for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) { const a = (k + (j % 2) * 0.5) / n * TAU; if (Math.cos(a) < 0.05) continue; const y = y0 + h * (j + 0.6) / rows; const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]; [-0.5, 0, 0.5].forEach((s) => stage.wire([[x, y, z], [x * 1.2 + s * 0.05, y + 0.04 - Math.abs(s) * 0.05, z * 1.2]], 1.3)); } };
      const ribbed = (r, h, tones, ribs = 14) => stage.sheet((u, v) => { const a = u * TAU; const k = r * (1 + 0.07 * Math.cos(a * ribs)); const t = v < 0.72 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.28) ** 2)); return [Math.sin(a) * k * t * (0.9 + 0.1 * Math.min(1, v * 4)), h * (v < 0.72 ? v / 0.72 * 0.86 : 0.86 + 0.14 * Math.sin((v - 0.72) / 0.28 * Math.PI / 2)), Math.cos(a) * k * t]; }, ribs * 8, 26, { color: tones[0], steps: [0.62], paint: (u) => { const k = Math.floor(u * ribs + 0.5) % ribs; return { id: k, color: tones[k % 2] }; } });
      const round = (r, tones, ribs = 16) => stage.sheet((u, v) => { const [a, b] = [u * TAU, (v - 0.42) * Math.PI * 0.86]; const k = r * (1 + 0.05 * Math.cos(a * ribs)); return [k * Math.cos(b) * Math.sin(a), r * 0.62 + k * 0.92 * Math.sin(b), k * Math.cos(b) * Math.cos(a)]; }, ribs * 7, 24, { color: tones[0], steps: [0.62], paint: (u) => { const k = Math.floor(u * ribs + 0.5) % ribs; return { id: k, color: tones[k % 2] }; } });
      const flower = (color, size = 0.15) => { for (let k = 0; k < 9; k++) stage.at([0, 0, 0], { turn: k / 9 * TAU, tilt: -0.8 }, () => leaf(stage, size, size * 0.5, color, { bend: 0.5 })); stage.at([0, 0.02, 0], () => stage.ball([size * 0.26, size * 0.26, size * 0.26], { color: "#F9D37C", steps: [] }, { sides: 12 })); };
      const paddle = (w, h, color) => stage.plate(Array.from({ length: 32 }, (_, i) => { const a = i / 32 * TAU; return [Math.sin(a) * w * (1 + 0.16 * Math.cos(a)), h / 2 - Math.cos(a) * h / 2]; }), 0.1, { color, steps: [0.66] });
      const dots = (w, h) => { [[0, 0.24], [-0.45, 0.45], [0.45, 0.45], [0, 0.55], [-0.36, 0.76], [0.36, 0.76]].forEach(([x, y]) => { stage.wire([[x * w - 0.02, y * h, 0.105], [x * w + 0.02, y * h + 0.03, 0.13]], 1.6); stage.wire([[x * w + 0.02, y * h, 0.105], [x * w - 0.02, y * h + 0.03, 0.13]], 1.6); }); };
      const potted = (x, y, z, r, h, color, fn, band) => stage.at([x, y, z], () => stage.group(() => { pot(stage, r, h, color); if (band) stage.at([0, h * 0.3, 0], () => stage.lathe([[r * 0.86, 0], [r * 0.93, h * 0.28]], { color: band, steps: [], paint: (u) => ({ id: Math.floor(u / TAU * 14), color: Math.floor(u / TAU * 14) % 2 ? band : "#FFF1DC" }) }, { sides: 48 })); stage.at([0, h * 0.9, 0], fn); }));
      const T = 0.6;
      potted(-1.42, T, 0.1, 0.3, 0.42, "#E8785A", () => { ribbed(0.21, 1.0, ["#5FA87C", "#4F966E"]); [[-1, 0.42, 0.42], [1, 0.58, 0.34]].forEach(([s, y, h]) => { stage.tube(path([[s * 0.16, y, 0], [s * 0.38, y + 0.02, 0], [s * 0.42, y + 0.18, 0], [s * 0.42, y + h, 0]], 6), (t) => t > 0.97 ? 0.05 : 0.105, { color: "#5FA87C", steps: [0.62], paint: (u) => ({ id: Math.floor(u / TAU * 8), color: Math.floor(u / TAU * 8) % 2 ? "#5FA87C" : "#4F966E" }) }, { sides: 24 }); }); spines(0.22, 0.86, 7, 5); stage.at([0, 1.0, 0], () => flower("#F2587A", 0.17)); }, "#F9C24C");
      potted(-0.5, T, 0.62, 0.34, 0.34, "#F9C24C", () => { round(0.36, ["#7DBE6E", "#69AC5E"]); spines(0.36, 0.5, 9, 3, 0.02); stage.at([0, 0.55, 0], () => flower("#F9A93C", 0.17)); });
      potted(0.52, T, 0.24, 0.33, 0.44, "#5FA6B4", () => { paddle(0.21, 0.52, "#6BB08C"); dots(0.21, 0.52); stage.at([-0.12, 0.46, 0.0], { roll: 0.5 }, () => { paddle(0.17, 0.42, "#7CC09A"); dots(0.17, 0.42); stage.at([0, 0.42, 0.05], () => flower("#F59BB5", 0.13)); }); stage.at([0.14, 0.42, 0.02], { roll: -0.45 }, () => { paddle(0.18, 0.46, "#5CA27E"); dots(0.18, 0.46); stage.at([0.02, 0.45, 0], { roll: -0.2 }, () => { paddle(0.12, 0.28, "#7CC09A"); stage.at([0, 0.28, 0.05], () => flower("#F9C24C", 0.11)); }); }); }, "#F2704B");
      potted(1.42, T, 0.5, 0.36, 0.3, "#D98FA0", () => { for (let k = 0; k < 30; k++) { const r = Math.sqrt(k / 30); stage.at([0, 0.03, 0], { turn: k * 2.399, tilt: -1.3 * r - 0.08 }, () => leaf(stage, 0.2 + r * 0.24, 0.16, ["#9CD0C0", "#7FBCB0", "#B9E0D0"][k % 3], { bend: -0.6, fold: 0.3, tip: 0.9 })); } });
      potted(0.16, T, 1.0, 0.2, 0.22, "#FFF1DC", () => { [[0, 0, 0.13], [-0.13, 0.04, 0.09], [0.12, 0.05, 0.1]].forEach(([x, z, r]) => stage.at([x, 0, z], () => round(r, ["#A8D08C", "#94C07A"], 10))); });
      const U = 1.71;
      potted(-1.12, U, -0.3, 0.25, 0.3, "#8C84D0", () => { for (let k = 0; k < 13; k++) stage.at([0, 0, 0], { turn: k * 2.399, tilt: -0.16 - (k % 5) * 0.13 }, () => leaf(stage, 0.66 - (k % 5) * 0.06, 0.12, k % 2 ? "#5FA87C" : "#86C28C", { bend: 0.25, tip: 1.8 })); }, "#5FC0B4");
      potted(-0.38, U, -0.28, 0.2, 0.24, "#F2704B", () => { stage.cyl(0.07, 0.24, { color: "#69AC5E" }, { sides: 14 }); stage.at([0, 0.2, 0], () => round(0.18, ["#F2587A", "#D9446A"], 12)); });
      potted(0.36, U, -0.3, 0.24, 0.3, "#FFF1DC", () => { [[-0.08, 0.72], [0.1, 0.5]].forEach(([x, h]) => stage.at([x, 0, 0], () => { ribbed(0.09, h, ["#8CC4B0", "#76B09C"], 10); })); }, "#D98FA0");
      potted(1.12, U, -0.26, 0.22, 0.26, "#5FA6B4", () => { stage.ball([0.2, 0.1, 0.2], { color: "#7DBE8A" }, { sides: 24 }); for (let k = 0; k < 9; k++) { const a = -1.3 + k * 0.33; stage.at([Math.sin(a) * 0.2, 0.05, Math.cos(a) * 0.2], () => { const long = 0.5 + (k % 3) * 0.2; for (let j = 0; j < Math.round(long / 0.085); j++) stage.at([Math.sin(a) * 0.05, -j * 0.085, Math.cos(a) * 0.05 + 0.02], () => stage.ball([0.042, 0.042, 0.042], { color: (j + k) % 2 ? "#7DBE8A" : "#98D0A0", steps: [] }, { sides: 10 })); }); } });
      stage.at([-1.95, T, 0.85], { turn: 0.5 }, () => stage.group(() => { stage.lathe([[0, 0], [0.18, 0], [0.18, 0.36], [0.06, 0.42], [0, 0.42]], { color: "#8FD0D8" }, { sides: 32 }); stage.at([0, 0.42, 0], () => { stage.cyl(0.05, 0.1, { color: "#F2704B", steps: [] }, { sides: 14 }); stage.at([0.06, 0.1, 0], () => stage.box([0.3, 0.08, 0.1], { color: "#F2704B", steps: [] })); }); }));
      stage.at([0.92, T + 0.001, 1.08], { turn: 0.5 }, () => [["#5F87B4", 0.5, 0.36], ["#F7D9A8", 0.42, 0.3]].reduce((y, [color, w, d]) => { stage.at([0, y, 0], () => stage.box([w, 0.07, d], { color })); return y + 0.07; }, 0));
    },
    engrave: { limit: 32, least: 170 }
  },
  {
    title: "기타가 있는 작업실",
    category: "방과 가게",
    set: "sunset",
    view: {
      eye: [-1.0, 1.75, 5.0], target: [0.05, 1.12, 0], fov: 42,
      ambient: ["#B8B0EA", 0.6],
      sun: { from: [0.6, 0.9, 0.7], color: "#FFE6BE", power: 0.44, reach: 3.8, center: [0, 1, 0] },
      lamps: [{ at: [1.25, 1.95, 0.1], color: "#FFC46E", power: 0.6, reach: 1.5 }],
      steps: [0.6, 0.94]
    },
    draw(stage) {
      const random = createRandom(161);
      stage.at([0, -0.02, 0], () => stage.box([7, 0.02, 6], { color: "#A8654C", paint: planks(["#A8654C", "#B97459", "#985844"], 0.3, 1.5) }));
      stage.at([0, 0, -1.45], () => stage.plate([[-4, 0], [4, 0], [4, 4], [-4, 4]], 0, { color: "#4F6F94", steps: [0.72], paint: (u, v) => v < 0.18 ? { id: "base", color: "#FFF1DC" } : { id: "w" + Math.floor((u + 4) / 0.9), color: Math.floor((u + 4) / 0.9) % 2 ? "#4F6F94" : "#59799E" } }));
      stage.at([0.1, 0.004, 1.0], flatDown, () => stage.plate(circle(1.75, 70, 0.7), 0.02, { color: "#F2C88C", steps: [0.72], paint: (u, v) => { const far = Math.hypot(u, v / 0.7); const a = Math.floor(Math.atan2(v / 0.7, u) / TAU * 24); return far > 1.52 ? { id: "edge" + a, color: a % 2 ? "#D9604C" : "#FFF1DC" } : far > 1.05 ? { id: "band", color: "#D9604C" } : far > 0.6 ? { id: "mid" + a, color: a % 2 ? "#F2C88C" : "#E8A860" } : { id: "heart", color: "#4F9C94" }; } }));
      // 창밖의 노을
      stage.at([-0.95, 1.25, -1.44], () => stage.group(() => { stage.box([1.5, 1.5, 0.08], { color: "#FFF1DC" }); stage.at([0, 0.07, 0.082], () => stage.plate([[-0.68, 0], [0.68, 0], [0.68, 1.36], [-0.68, 1.36]], 0, { color: "#F7B08C", glow: 1, paint: (u, v) => { const bar = Math.abs(u) < 0.022 || Math.abs(v - 0.76) < 0.022; if (bar) return { id: "bar", color: "#FFF1DC" }; const city = 0.2 + 0.16 * (Math.floor((u + 1) * 7) % 3) + 0.05 * (Math.floor((u + 1) * 7) % 2); if (v < city) return { id: "c" + Math.floor((u + 1) * 7), color: ["#7C5C94", "#6A5088", "#8C68A0"][Math.floor((u + 1) * 7) % 3] }; const far = Math.hypot(u - 0.24, v - 0.6); const k = Math.floor(far / 0.2); return { id: "s" + k, color: ["#FFF3C4", "#FFDB9C", "#FBBE8C", "#F29C8C", "#D9849C", "#B878A8"][Math.min(5, k)] }; } })); stage.at([0, -0.06, 0.08], () => stage.box([1.66, 0.07, 0.24], { color: "#FFF1DC" })); }));
      // 앰프와 기타
      stage.at([1.35, 0, -0.75], { turn: -0.22 }, () => stage.group(() => { stage.box([1.15, 0.98, 0.52], { color: "#6A4A5C", sides: { 0: { paint: (u, v) => { if (v > 0.76 && v < 0.93 && u > 0.06 && u < 1.09) return { id: "panel", color: "#F2C25B" }; if (v > 0.08 && v < 0.7 && u > 0.08 && u < 1.07) { const [a, b] = [Math.floor((u + v) / 0.2), Math.floor((u - v + 4) / 0.2)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#D9A878" : "#C99260" }; } return { id: "case", color: "#6A4A5C" }; } } } }); for (let k = 0; k < 6; k++) stage.at([-0.42 + k * 0.16, 0.845, 0.26], () => stage.plate(circle(0.045, 16), 0.04, { color: k === 5 ? "#D9434F" : "#3A3048", steps: [] })); stage.at([0, 0.98, 0], () => stage.tube(path([[-0.2, 0, 0], [-0.14, 0.07, 0], [0.14, 0.07, 0], [0.2, 0, 0]], 4), 0.025, { color: "#3A3048", steps: [] }, { sides: 8 })); }));
      stage.at([1.0, 0.98, -0.8], () => stage.group(() => { pot(stage, 0.14, 0.2, "#4F9C94"); stage.at([0, 0.18, 0], () => plant(stage, random, { count: 11, length: 0.42, wide: 0.17, colors: ["#5FA653", "#7DBE6E", "#4A8F5C"], stem: 0.08 })); }));
      stage.at([1.72, 0.98, -0.82], () => { stage.cyl(0.11, 0.03, { color: "#F2C25B" }); stage.cyl(0.018, 0.5, { color: "#F2C25B", steps: [] }, { sides: 8 }); stage.at([0, 0.46, 0], () => stage.lathe([[0.24, 0], [0.13, 0.26], [0.1, 0.26]], { color: "#FFE3A0", glow: 0.96, paint: (u) => ({ id: Math.floor(u / TAU * 12), color: Math.floor(u / TAU * 12) % 2 ? "#FFE3A0" : "#FFF0C4" }) }, { sides: 40 })); });
      const guitar = (wood, edge) => stage.group(() => { const body = Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU; const y = -Math.cos(a); const w = y < 0 ? 0.36 : 0.27; const pinch = 1 - 0.27 * Math.exp(-(((y - 0.12) / 0.24) ** 2)); return [Math.sin(a) * w * pinch, 0.45 + y * 0.45]; }); stage.plate(body.map(([x, y]) => [x * 1.04, 0.45 + (y - 0.45) * 1.03]), 0.15, { color: edge, steps: [0.7] }); stage.at([0, 0, 0.152], () => stage.plate(body, 0.01, { color: wood, steps: [], paint: (u) => ({ id: u > 0, color: wood }) })); stage.at([0, 0.54, 0.166], () => { stage.plate(circle(0.115, 28), 0, { color: "#F2C25B", steps: [] }); stage.at([0, 0, 0.003], () => stage.plate(circle(0.09, 26), 0, { color: "#3A2A3C", steps: [] })); }); stage.at([0, 0.24, 0.165], () => stage.box([0.24, 0.045, 0.03], { color: "#6A4A5C", steps: [] })); stage.at([0, 0.62, 0.16], () => stage.box([0.075, 0.98, 0.035], { color: "#5C3F48", steps: [], paint: (u, v) => ({ id: Math.floor(v / 0.11), color: Math.floor(v / 0.11) % 2 ? "#5C3F48" : "#6E4C52" }) })); stage.at([0, 1.6, 0.15], () => { stage.plate([[-0.05, 0], [0.05, 0], [0.075, 0.24], [-0.075, 0.24]], 0.04, { color: wood, steps: [] }); [0.05, 0.12, 0.19].forEach((y) => [-1, 1].forEach((s) => stage.at([s * 0.1, y, 0.02], () => stage.ball([0.03, 0.02, 0.02], { color: "#F2C25B", steps: [] }, { sides: 8 })))); }); [-0.02, 0, 0.02].forEach((x) => stage.wire([[x, 0.26, 0.2], [x, 1.62, 0.2]], 1.2)); });
      stage.at([0.42, 0.06, -0.5], { turn: -0.14, tilt: -0.16, roll: -0.05 }, () => guitar("#F2A860", "#A8583C"));
      stage.at([0.42, 0, -0.42], () => { stage.tube([[-0.22, 0.02, 0.22], [-0.1, 0.24, 0], [0, 0.6, -0.2]], 0.022, { color: "#3A3048", steps: [] }, { sides: 8 }); stage.tube([[0.22, 0.02, 0.22], [0.1, 0.24, 0], [0, 0.6, -0.2]], 0.022, { color: "#3A3048", steps: [] }, { sides: 8 }); });
      // 책상 위의 건반
      stage.at([-1.15, 0, -0.55], { turn: 0.16 }, () => stage.group(() => { stage.at([0, 0.72, 0], () => stage.box([1.75, 0.07, 0.72], { color: "#D99E68", paint: planks(["#D99E68", "#C98B5A"], 0.24, 1.2) })); [[-0.78, 0.28], [0.78, 0.28], [-0.78, -0.28], [0.78, -0.28]].forEach(([x, z]) => stage.at([x, 0, z], () => stage.cyl(0.035, 0.72, { color: "#A8693F", steps: [] }, { sides: 10 }))); stage.at([0.05, 0.79, 0.06], () => { stage.box([1.34, 0.11, 0.4], { color: "#D9604C" }); stage.at([0, 0.112, 0.07], () => { for (let k = 0; k < 14; k++) stage.at([-0.585 + k * 0.09, 0, 0], () => stage.box([0.084, 0.02, 0.24], { color: "#FFF6EA", steps: [] })); [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].forEach((k) => stage.at([-0.54 + k * 0.09, 0.02, -0.045], () => stage.box([0.048, 0.022, 0.15], { color: "#3A3048", steps: [] }))); }); stage.at([0, 0.112, -0.135], () => { for (let k = 0; k < 7; k++) stage.at([-0.5 + k * 0.1, 0, 0], () => stage.cyl(0.026, 0.03, { color: k % 2 ? "#F2C25B" : "#FFF1DC", steps: [] }, { sides: 12 })); stage.at([0.42, 0, 0], () => stage.box([0.3, 0.012, 0.07], { color: "#8FD0D4", steps: [] })); }); }); stage.at([-0.76, 0.79, 0.2], () => mug(stage, "#4F9C94", { radius: 0.065, height: 0.13 })); }));
      // 의자와 헤드폰, 레코드 상자, 벽의 그림
      stage.at([-0.85, 0, 0.68], { turn: -0.3 }, () => stage.group(() => { stage.at([0, 0.5, 0], () => stage.lathe([[0, 0], [0.27, 0], [0.3, 0.05], [0.27, 0.11], [0, 0.12]], { color: "#F2C25B" })); [0.4, 1.97, 3.54, 5.1].forEach((a) => stage.tube([[Math.sin(a) * 0.17, 0.5, Math.cos(a) * 0.17], [Math.sin(a) * 0.27, 0, Math.cos(a) * 0.27]], 0.027, { color: "#A8693F", steps: [] }, { sides: 8 })); stage.at([0, 0.62, 0.02], { turn: 0.5 }, () => { stage.tube(Array.from({ length: 18 }, (_, i) => { const a = Math.PI * i / 17; return [Math.cos(a) * 0.15, 0.035, -Math.sin(a) * 0.17]; }), 0.024, { color: "#3A3048", steps: [] }, { sides: 8 }); [-1, 1].forEach((s) => stage.at([s * 0.15, 0.06, 0.03], () => stage.ball([0.045, 0.07, 0.075], { color: "#D9604C", steps: [] }, { sides: 18 }))); }); }));
      stage.at([1.42, 0, 0.72], { turn: -0.36 }, () => stage.group(() => { stage.box([0.86, 0.46, 0.56], { color: "#D99E68", sides: { 0: { paint: (u, v) => ({ id: Math.floor(v / 0.16), color: Math.floor(v / 0.16) % 2 ? "#D99E68" : "#C98B5A" }) } } }); ["#D9604C", "#F2C25B", "#4F9C94", "#F59BB5", "#8C84D0", "#FFF1DC", "#E8915A", "#5F87B4", "#D9604C"].forEach((color, k) => stage.at([0.01 * (k % 3), 0.1, -0.22 + k * 0.053], { tilt: -0.12 }, () => stage.box([0.72, 0.6 + 0.03 * (k % 2), 0.026], { color, steps: [], sides: { 0: { paint: (u, v) => Math.hypot(u - 0.36, v - 0.42) < 0.13 ? { id: "dot", color: "#FFF6EA" } : undefined } } }))); }));
      [[0.42, 2.2, 0.62, 0.8, 0], [1.3, 2.36, 0.72, 0.6, 1]].forEach(([x, y, w, h, k]) => stage.at([x, y, -1.44], () => { stage.box([w, h, 0.04], { color: "#F2C25B" }); stage.at([0, 0.05, 0.042], () => stage.plate([[-w / 2 + 0.05, 0], [w / 2 - 0.05, 0], [w / 2 - 0.05, h - 0.1], [-w / 2 + 0.05, h - 0.1]], 0, { color: "#FFF1DC", steps: [], paint: (u, v) => { if (k) { const wave = Math.floor((v + 0.05 * Math.sin(u * 14)) / 0.12); return { id: wave, color: ["#4F9C94", "#8FD0D4", "#FFF1DC", "#F2C25B", "#D9604C"][Math.max(0, wave) % 5] }; } const far = Math.hypot(u, v - 0.36); return far < 0.22 ? { id: "r" + Math.floor(far / 0.075), color: ["#D9604C", "#F2A860", "#F2C25B"][Math.floor(far / 0.075)] } : { id: "bg", color: "#FFF1DC" }; } })); }));
    },
    engrave: { limit: 32, least: 170 }
  }
];

// 회전목마의 말. 오른쪽(+x)을 보고 뛴다.
function horse(stage, coat, saddle) {
  stage.group(() => {
    stage.at([-0.02, 0, 0], () => stage.ball([0.36, 0.17, 0.14], { color: coat, steps: [0.66] }, { sides: 30 }));
    stage.tube(path([[0.24, 0.05, 0], [0.38, 0.22, 0], [0.42, 0.4, 0]], 5), (t) => 0.12 - t * 0.035, { color: coat, steps: [0.66] }, { sides: 16 });
    stage.at([0.5, 0.4, 0], { roll: -0.5 }, () => stage.ball([0.16, 0.08, 0.075], { color: coat, steps: [0.66] }, { sides: 20 }));
    [-0.04, 0.04].forEach((z) => stage.at([0.41, 0.46, z], () => stage.lathe([[0.03, 0], [0, 0.09]], { color: coat, steps: [] }, { sides: 8 })));
    stage.at([0, 0, 0.0], () => stage.plate([[0.36, 0.5], [0.3, 0.42], [0.2, 0.2], [0.12, 0.13], [0.24, 0.12], [0.33, 0.28], [0.42, 0.48]], 0.08, { color: saddle, steps: [] }));
    [[0.24, -0.1, 0.42, -0.24, 0.3, -0.38], [0.18, -0.1, 0.24, -0.28, 0.4, -0.36], [-0.26, -0.08, -0.4, -0.22, -0.32, -0.4], [-0.22, -0.08, -0.28, -0.28, -0.46, -0.36]].forEach(([a, b, c, d, e, f], k) => stage.tube(path([[a, b, k % 2 ? 0.07 : -0.07], [c, d, k % 2 ? 0.08 : -0.08], [e, f, k % 2 ? 0.08 : -0.08]], 4), (t) => 0.055 - t * 0.018, { color: coat, steps: [0.66] }, { sides: 10 }));
    stage.tube(path([[-0.34, 0.06, 0], [-0.5, 0.02, 0], [-0.52, -0.2, 0]], 5), (t) => 0.055 - t * 0.03, { color: saddle, steps: [] }, { sides: 10 });
    stage.at([-0.02, 0.1, 0], () => stage.ball([0.17, 0.085, 0.15], { color: saddle, steps: [] }, { sides: 20 }));
    stage.at([0.53, 0.43, 0.07], () => stage.ball([0.018, 0.018, 0.012], { color: "#1B1B1B", ink: true }, { sides: 8 }));
  });
}
