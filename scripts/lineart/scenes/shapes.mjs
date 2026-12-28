// 건축과 공간. 계단, 온실, 천장처럼 원근이 주인공인 장면
import { createRandom, leaf, panes, plant, pot, tiles, vine } from "./props.mjs";

const TAU = Math.PI * 2;
const GREENS = ["#3F7D54", "#5B9A62", "#2F6B52", "#7FB069", "#94C27A"];

export const SHAPES = [
  {
    title: "나선 계단",
    category: "도시와 건축",
    set: "autumn",
    view: {
      eye: [0.35, 11.2, 0.5], target: [-0.05, 0, -0.1], fov: 52, up: [0, 0, -1],
      ambient: ["#8E86C9", 0.42],
      sun: { from: [0.55, 1.5, 0.35], color: "#FFE3B0", power: 0.85, reach: 7, center: [0, 4, 0] },
      steps: [0.4, 0.8],
      fog: { color: "#2A2F5E", from: 5, to: 16, most: 0.55 }
    },
    draw(stage) {
      stage.lathe([[0, 0], [4, 0]].reverse(), { color: "#E9DCC3", paint: (u, v, [x, , z]) => { const r = Math.hypot(x, z); const a = (Math.atan2(z, x) + Math.PI) / TAU; if (r < 0.32) return { id: "c", color: "#D9594C" }; const ring = Math.floor((r - 0.32) / 0.36); const n = 12; const at = Math.floor(a * n + ring * 0.5) % n; return { id: `${ring},${at}`, color: (ring + at) % 2 ? "#24476B" : "#F0E3C8" }; } }, { sides: 60 });
      const steps = 82;
      const rise = 0.118;
      const spread = TAU / 23;
      const wide = (i) => i * spread;
      for (let i = 0; i < steps; i++) {
        const [a, b] = [wide(i), wide(i + 1) + 0.02];
        const [inner, outer, y] = [1.15, 2.7, i * rise];
        const arc = (r, from, to) => Array.from({ length: 5 }, (_, k) => { const t = from + (to - from) * k / 4; return [Math.sin(t) * r, Math.cos(t) * r]; });
        const shape = [...arc(outer, a, b), ...arc(inner, b, a)];
        stage.group(() => {
          stage.at([0, y + rise, 0], { tilt: -Math.PI / 2 }, () => stage.plate(shape.map(([x, z]) => [x, -z]), 0.03, { color: i % 2 ? "#D98452" : "#E3956A" }));
          stage.at([0, y + rise + 0.031, 0], { tilt: -Math.PI / 2 }, () => stage.plate([...arc(2.32, a + 0.012, b - 0.03), ...arc(1.55, b - 0.03, a + 0.012)].map(([x, z]) => [x, -z]), 0.012, { color: "#A8364A" }));
        });
        [1.2, 2.62].forEach((r) => { const t = (a + b) / 2; stage.tube([[Math.sin(t) * r, y + rise, Math.cos(t) * r], [Math.sin(t) * r, y + rise + 0.62, Math.cos(t) * r]], 0.014, { color: "#2B2F55", ink: true }, { sides: 5 }); });
      }
      const rail = (r, thick, color) => stage.tube(Array.from({ length: steps * 3 }, (_, k) => { const t = k / 3; return [Math.sin(t * spread) * r, t * rise + rise + 0.64, Math.cos(t * spread) * r]; }), thick, { color }, { sides: 10 });
      rail(1.2, 0.05, "#F2C36B"); rail(2.62, 0.05, "#F2C36B");
      // 벽
      stage.lathe([[2.95, 0], [2.95, 13]], { color: "#7FA6A8", paint: (u, v) => { const floor = Math.floor(v / 1.4); const at = Math.floor(u / TAU * 14); const [x, y] = [u / TAU * 14 - at, v / 1.4 - floor]; const isArch = Math.abs(x - 0.5) < 0.27 && y > 0.2 && y < 0.62 + Math.sqrt(Math.max(0, 0.0729 - (x - 0.5) ** 2)) * 0.9; return isArch ? { id: `w${floor},${at}`, color: (floor + at) % 3 ? "#F7D58E" : "#F2B36B" } : { id: `f${floor}`, color: floor % 2 ? "#7FA6A8" : "#8FB5B2" }; } }, { sides: 84 });
    },
    engrave: { limit: 28 }
  },
  {
    title: "유리 온실",
    category: "도시와 건축",
    set: "tropic",
    view: {
      eye: [0.35, 1.7, 6.2], target: [-0.02, 1.95, -3], fov: 58,
      ambient: ["#C9E3E8", 0.52],
      sun: { from: [-0.75, 1.3, 0.35], color: "#FFF0C4", power: 0.7, reach: 9, center: [0, 1, -1] },
      steps: [0.62, 0.95],
      fog: { color: "#DDF0EA", from: 6, to: 19, most: 0.6 }
    },
    draw(stage) {
      const random = createRandom(31);
      const [wide, spring, long] = [2.7, 2.5, 13];
      const arch = (t) => { const a = Math.PI * t; return [Math.cos(a) * wide, spring + Math.sin(a) * wide * 0.92]; };
      stage.at([0, 0, -1.2], () => stage.box([5.4, 0.001, 15], { color: "#CDB99A", paint: (u, v) => Math.abs(u - 2.7) < 0.92 ? tiles(["#E5D3B3", "#C98F6B"], 0.46)(u, v) : { id: u > 2.7 ? "r" : "l", color: "#6E5138" } }));
      // 유리와 쇠 뼈대
      const steps = 14;
      for (let z = 0; z < 9; z++) for (let k = 0; k < steps; k++) {
        const [a, b] = [arch(k / steps), arch((k + 1) / steps)];
        const [near, far] = [4.6 - z * 1.45, 4.6 - (z + 1) * 1.45];
        stage.sheet((u, v) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, near + (far - near) * v], 1, 1, { color: ["#BFE3EC", "#A9D6E6", "#D3EEF0", "#93C8DE"][(z * 3 + k * 5) % 4], glow: 0.92, isClear: true });
      }
      for (let z = 0; z < 10; z++) stage.tube([[wide, 0, 0], ...Array.from({ length: 29 }, (_, i) => [...arch(i / 28), 0]), [-wide, 0, 0]].map(([x, y]) => [x, y, 4.6 - z * 1.45]), 0.045, { color: "#2F5D55" }, { sides: 8 });
      for (let k = 0; k <= steps; k++) stage.tube([[...arch(k / steps), 4.6], [...arch(k / steps), -8.5]], k % 7 === 0 ? 0.045 : 0.022, { color: "#2F5D55", ...(k % 7 ? { ink: true } : {}) }, { sides: 6 });
      [-1, 1].forEach((side) => stage.at([side * wide, 0, -2], { turn: side * -Math.PI / 2 }, () => stage.plate([[-6.7, 0.7], [6.7, 0.7], [6.7, spring], [-6.7, spring]], 0, { color: "#BFE3EC", glow: 0.9, isClear: true, paint: panes(["#BFE3EC", "#A9D6E6", "#D3EEF0", "#93C8DE"], 0.725, 0.6, 0.016) })));
      [-1, 1].forEach((side) => stage.at([side * 2.66, 0, -2], () => stage.box([0.1, 0.7, 13.4], { color: "#E9DCC3" })));
      // 끝 벽의 문
      stage.at([0, 0, -8.5], () => { stage.plate([[-wide, 0], [wide, 0], ...Array.from({ length: 21 }, (_, i) => arch(i / 20))], 0, { color: "#D3EEF0", glow: 0.95, isClear: true, paint: panes(["#D3EEF0", "#BFE3EC", "#E8F6F1"], 0.68, 0.62, 0.02) }); stage.at([0, 0, 0.05], () => stage.group(() => { stage.box([1.5, 2.3, 0.06], { color: "#2F5D55" }); [-0.36, 0.36].forEach((x) => stage.at([x, 0.12, 0.031], () => stage.box([0.58, 2.05, 0.01], { color: "#F6F3DC", glow: 1, paint: panes(["#F6F3DC", "#E8F6E4"], 0.29, 0.51, 0.014) }))); })); });
      // 양쪽 화단. 큰 잎, 야자, 꽃을 번갈아 심는다.
      for (let i = 0; i < 9; i++) [-1, 1].forEach((side) => {
        const z = 3.5 - i * 1.25 + random.range(-0.2, 0.2);
        const kind = (i * 2 + (side > 0 ? 1 : 0)) % 4;
        stage.at([side * random.range(1.65, 2.05), 0, z], { turn: random() * 6 }, () => {
          if (kind === 0) { stage.tube([[0, 0, 0], [0.05, 0.9, 0.02], [0.02, 1.8, 0.05]], (t) => 0.09 * (1 - t * 0.35), { color: "#9A7450", paint: (u, v) => ({ id: Math.floor(v * 9), color: Math.floor(v * 9) % 2 ? "#9A7450" : "#B08A62" }) }); stage.at([0.02, 1.8, 0.05], () => plant(stage, random, { count: 13, length: 1.25, wide: 0.26, colors: GREENS, rise: [0.25, 1.2], bend: 1.35 })); }
          else if (kind === 1) { pot(stage, 0.27, 0.42, "#D98058"); stage.at([0, 0.38, 0], () => plant(stage, random, { count: 13, length: 0.72, wide: 0.36, colors: GREENS, rise: [0.4, 1.35], bend: 0.9, stem: 0.4 })); }
          else if (kind === 2) plant(stage, random, { count: 17, length: 1.15, wide: 0.15, colors: ["#4F9A6B", "#7FB069", "#3F7D54"], rise: [0.7, 1.45], bend: 0.6 });
          else { plant(stage, random, { count: 12, length: 0.6, wide: 0.24, colors: GREENS, rise: [0.2, 1.1], bend: 0.7 }); for (let k = 0; k < 5; k++) stage.at([Math.sin(k * 1.3) * 0.3, 0.75 + (k % 3) * 0.2, Math.cos(k * 1.3) * 0.25], { tilt: 0.7, turn: -k }, () => { for (let p = 0; p < 6; p++) stage.at([0, 0, 0], { roll: p * TAU / 6 }, () => stage.at([0, 0.02, 0], { tilt: -1.2 }, () => leaf(stage, 0.17, 0.12, ["#F07F8F", "#F9C25A", "#E85D75"][k % 3], { bend: 0.4 }))); stage.ball([0.035, 0.035, 0.035], { color: "#F9D77A" }); }); }
        });
      });
      // 매달린 바구니
      [[-0.95, 3.0, 2.3], [1.0, 3.25, 0.4]].forEach(([x, y, z]) => stage.at([x, y, z], () => { stage.wire([[0, 0.1, 0], [0, 2, 0]], 2); stage.ball([0.24, 0.2, 0.24], { color: "#A9744C" }, { from: -90, to: 0 }); for (let i = 0; i < 6; i++) stage.at([Math.sin(i) * 0.2, 0, Math.cos(i) * 0.2], { turn: i }, () => vine(stage, random, random.range(0.35, 0.8), GREENS, 0.24)); }));
      // 탁자와 의자
      stage.at([0.05, 0, 1.1], () => { stage.group(() => { stage.cyl(0.025, 0.72, { color: "#F5F1E6" }); stage.lathe([[0, 0], [0.24, 0], [0.24, 0.02], [0, 0.05]], { color: "#F5F1E6" }); stage.at([0, 0.72, 0], () => stage.lathe([[0, 0], [0.42, 0], [0.42, 0.03], [0, 0.03]], { color: "#F5F1E6" })); }); stage.at([-0.12, 0.75, 0.08], () => stage.group(() => { stage.lathe([[0, 0], [0.07, 0], [0.1, 0.05], [0.09, 0.13], [0.05, 0.16], [0, 0.165]], { color: "#7FA6C9" }); stage.tube([[0.08, 0.05, 0], [0.15, 0.09, 0], [0.17, 0.15, 0]], (t) => 0.018 * (1 - t * 0.4), { color: "#7FA6C9" }, { sides: 8 }); })); stage.at([0.18, 0.75, 0.12], () => stage.lathe([[0, 0], [0.03, 0], [0.05, 0.055], [0.043, 0.055], [0, 0.03]], { color: "#F07F8F" })); });
    },
    engrave: { limit: 28 }
  },
  {
    title: "오래된 도서관",
    category: "도시와 건축",
    set: "autumn",
    view: {
      eye: [0.3, 1.75, 6.4], target: [-0.02, 2.0, -4], fov: 60,
      ambient: ["#A79BDC", 0.5],
      lamps: [{ at: [0, 2.6, 2.6], color: "#FFC87A", power: 0.75, reach: 1.9 }, { at: [0, 2.6, -0.6], color: "#FFC87A", power: 0.7, reach: 1.9 }, { at: [0, 2.8, -6], color: "#FFE9B8", power: 1.1, reach: 2.8 }],
      steps: [0.42, 0.68, 1.1],
      fog: { color: "#F2C98A", from: 7, to: 17, most: 0.45 }
    },
    draw(stage) {
      const random = createRandom(58);
      const spines = ["#8E3B46", "#2F6F6B", "#C98B3C", "#4A4A8C", "#7C5BA6", "#A8563C", "#3E7E8F", "#D9B26A", "#5B7A45", "#E3C9A0"];
      stage.at([0, 0, -1.5], () => stage.box([7, 0.001, 17], { color: "#8A5A42", paint: (u, v) => { const [x, z] = [u - 3.5, v]; if (Math.abs(x) < 0.8) { const k = Math.abs(x) > 0.66 ? "edge" : Math.floor(z / 0.72); const inside = k !== "edge" && Math.abs(x) / 0.42 + Math.abs(z / 0.72 % 1 - 0.5) / 0.42 < 1; return { id: `r${k}${inside}`, color: k === "edge" ? "#F2C36B" : inside ? "#F2C36B" : k % 2 ? "#A8364A" : "#8E2B40" }; } return tiles(["#C99A6B", "#A87450"], 0.56)(x + 7, z); } }));
      // 양쪽 책장
      [-1, 1].forEach((side) => { for (let bay = 0; bay < 6; bay++) stage.at([side * 2.25, 0, 4.2 - bay * 2.05], { turn: side * -Math.PI / 2 }, () => {
        const [w, h] = [1.8, 3.9];
        [-w / 2 - 0.06, w / 2 + 0.06].forEach((x) => stage.at([x, 0, 0.05], () => { stage.box([0.16, h, 0.5], { color: "#7A4632" }); stage.at([0, 0, 0.25], () => stage.box([0.08, h, 0.05], { color: "#A8694A" })); }));
        stage.at([0, h, 0.05], () => { stage.box([w + 0.34, 0.16, 0.58], { color: "#A8694A" }); stage.at([0, 0.16, 0], () => stage.plate([[-0.62, 0], [0.62, 0], [0.4, 0.2], [0, 0.34], [-0.4, 0.2]], 0.12, { color: "#8F5640" })); });
        stage.at([0, 0, -0.2], () => stage.box([w, h, 0.03], { color: "#5A3440" })); stage.box([w, 0.24, 0.48], { color: "#8F5640" });
        for (let row = 0; row < 7; row++) stage.at([0, 0.24 + row * 0.52, 0], () => { stage.box([w, 0.045, 0.42], { color: "#A8694A" }); stage.at([-w / 2 + 0.03, 0.045, 0.04], () => { let x = 0; while (x < w - 0.12) { const wide = Math.min(w - 0.06 - x, random.range(0.075, 0.15)); const high = random.range(0.31, 0.45); const color = random.pick(spines); const band = random.pick(spines); if (random() < 0.07) { x += wide; continue; } stage.at([x + wide / 2, 0, 0], () => stage.box([wide - 0.006, high, 0.26], { color, steps: [0.42, 0.9], sides: { 0: bay < 2 ? { paint: (u, v) => v > high * 0.62 && v < high * 0.8 ? { id: 1, color: band } : undefined } : {} } })); x += wide; } }); });
      }); });
      // 천장의 둥근 갈비와 매단 등
      for (let k = 0; k < 7; k++) stage.tube(Array.from({ length: 25 }, (_, i) => { const a = Math.PI * i / 24; return [Math.cos(a) * 2.35, 4.15 + Math.sin(a) * 1.25, 5.2 - k * 2.05]; }), 0.1, { color: "#A8694A" }, { sides: 8 });
      stage.sheet((u, v) => { const a = Math.PI * u; return [Math.cos(a) * 2.42, 4.15 + Math.sin(a) * 1.32, 6 - v * 14]; }, 40, 7, { color: "#C9B8D8", steps: [0.5, 0.8], paint: (u, v) => { const [a, b] = [Math.floor(u * 9), Math.floor((v * 14 + 0.2) / 1.025)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#6E6BA8" : "#7F7CB8" }; } });
      [2.6, -0.6, -3.8].forEach((z) => stage.at([0, 2.75, z], () => stage.group(() => { stage.wire([[0, 0.5, 0], [0, 2.6, 0]], 2.4); stage.lathe([[0, 0.42], [0.07, 0.42], [0.09, 0.32], [0.36, 0.06], [0.38, 0]], { color: "#3E7E6B" }); stage.lathe([[0.36, 0.0], [0.2, -0.13], [0, -0.17]].reverse(), { color: "#FFE9A8", glow: 1 }); })));
      // 끝의 창
      stage.at([0, 0, -7.9], () => { stage.plate([[-2.5, 0], [2.5, 0], [2.5, 4.2], ...Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [Math.cos(a) * 2.45, 4.15 + Math.sin(a) * 1.3]; }), [-2.5, 4.2]], 0, { color: "#8F7BB0" }); stage.at([0, 0.9, 0.02], () => stage.plate([[-1.35, 0], [1.35, 0], [1.35, 2.1], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i + 1) / 14; return [Math.cos(a) * 1.35, 2.1 + Math.sin(a) * 1.35]; }), [-1.35, 2.1]], 0.04, { color: "#FFE9A8", glow: 1, paint: (u, v) => { const r = Math.hypot(u, v - 2.1); if (v > 2.1) { const k = Math.floor((Math.atan2(v - 2.1, u) / Math.PI) * 6); return r < 0.45 ? { id: "eye", color: "#FFB86B" } : { id: `f${k},${r > 0.95}`, color: ["#FFE08A", "#FFC46B", "#FFF1C4"][(k + (r > 0.95)) % 3] }; } return panes(["#FFF1C4", "#FFE08A", "#FFD27A"], 0.45, 0.525, 0.02)(u + 1.35, v); } })); });
      // 사다리와 책상
      stage.at([1.62, 0, 2.1], { roll: -0.13 }, () => stage.group(() => { [-0.24, 0.24].forEach((z) => stage.tube([[0, 0, z], [0, 3.1, z]], 0.03, { color: "#E0A868" }, { sides: 8 })); for (let i = 1; i < 10; i++) stage.at([0, i * 0.31, -0.24], { tilt: Math.PI / 2 }, () => stage.cyl(0.02, 0.48, { color: "#E0A868" }, { sides: 8 })); }));
      stage.at([-0.95, 0, 2.6], { turn: 0.12 }, () => stage.group(() => { let y = 0; for (let i = 0; i < 7; i++) { const [w, h, d] = [random.range(0.42, 0.56), random.range(0.07, 0.12), random.range(0.32, 0.4)]; stage.at([random.range(-0.03, 0.03), y, 0], { turn: random.range(-0.25, 0.25) }, () => stage.box([w, h, d], { color: spines[(i * 3) % 10], sides: { 2: { color: "#F6EBD0" }, 0: {} } })); y += h; } stage.at([0, y, 0], { turn: 0.3 }, () => { [-1, 1].forEach((s) => stage.sheet((u, v) => [s * u * 0.24, 0.02 + Math.sin(u * Math.PI * 0.9) * 0.035, (v - 0.5) * 0.32], 8, 1, { color: "#FFF6E0" })); }); }));
      stage.at([0.95, 0, 3.55], { turn: -0.3 }, () => stage.group(() => { let y = 0; for (let i = 0; i < 4; i++) { const h = random.range(0.07, 0.12); stage.at([0, y, 0], { turn: random.range(-0.3, 0.3) }, () => stage.box([0.46, h, 0.34], { color: spines[(i * 7 + 2) % 10], sides: { 2: { color: "#F6EBD0" } } })); y += h; } }));
    },
    engrave: { limit: 30, least: 185 }
  },
  {
    title: "장미창 아래",
    category: "도시와 건축",
    set: "night",
    view: {
      eye: [0.15, 1.5, 7.5], target: [0, 4.0, -4], fov: 66,
      ambient: ["#A8A4E4", 0.52],
      sun: { from: [-0.75, 0.9, 0.35], color: "#FFE6B4", power: 0.5, reach: 11, center: [0, 3, -1] },
      steps: [0.6, 0.9],
      fog: { color: "#C9B8F0", from: 9, to: 20, most: 0.35 }
    },
    draw(stage) {
      const hues = ["#E0584F", "#F2A93B", "#2F8C9A", "#5C6BC0", "#8C5FB8", "#4FA36B", "#F27F9A", "#4FB3D9"];
      const [half, spring, pitch, bays] = [2.6, 4.2, 2.7, 6];
      stage.at([0, 0, -2], () => stage.box([9, 0.001, 20], { color: "#8A84B8", paint: (u, v) => { const [x, z] = [u - 4.5, v]; if (Math.abs(x) < 0.62) { const k = Math.floor(z / 0.5); return { id: "c" + k, color: k % 2 ? "#A8364A" : "#C24A58" }; } const [a, b] = [Math.floor(x / 0.72), Math.floor(z / 0.72)]; return { id: `${a},${b}`, color: Math.abs(a + b) % 2 ? "#9A94C8" : "#6C66A2" }; } }));
      const front = 5.4;
      // 십자 궁륭: 두 방향의 뾰족 천장 가운데 높은 쪽
      const arch = (t) => { const k = Math.abs(t); return 2.55 * (Math.sqrt(Math.max(0, 1.6 ** 2 - (0.6 + k) ** 2)) / Math.sqrt(1.6 ** 2 - 0.36)); };
      for (let b = 0; b < bays; b++) {
        const z0 = front - b * pitch;
        [0, 1, 2, 3].forEach((quarter) => stage.sheet((u, v) => {
          // 네 갈래로 나눈 세모꼴 천장. v 는 벽에서 가운데로
          const s = (u - 0.5) * 2 * (1 - v);
          const [x, z] = quarter < 2 ? [(quarter ? 1 : -1) * (1 - v), s] : [s, (quarter === 2 ? 1 : -1) * (1 - v)];
          const y = quarter < 2 ? arch(z) : arch(x);
          return [x * half, spring + y, z0 - pitch / 2 - z * pitch / 2];
        }, 14, 14, { color: quarter < 2 ? "#5D66B4" : "#6F77C6", steps: [0.6], paint: (u, v) => { const k = Math.floor(v * 3.999); return { id: k, color: quarter < 2 ? ["#4C56A4", "#5D66B4"][k % 2] : ["#6F77C6", "#8088D2"][k % 2] }; } }));
        const rib = (from, to, thick) => stage.tube(Array.from({ length: 21 }, (_, i) => { const t = i / 20; const [x, z] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]; return [x * half, spring + (Math.abs(z) > 0.999 || Math.abs(x) <= Math.abs(z) ? arch(x) : arch(z)) - 0.02, z0 - pitch / 2 - z * pitch / 2]; }), thick, { color: "#F0D9A0" }, { sides: 8 });
        rib([-1, -1], [1, 1], 0.055); rib([-1, 1], [1, -1], 0.055); rib([-1, 1], [1, 1], 0.09);
        stage.at([0, spring + arch(0) - 0.05, z0 - pitch / 2], () => stage.ball([0.17, 0.1, 0.17], { color: "#F2A93B" }));
        // 기둥 묶음
        [-1, 1].forEach((side) => { stage.at([side * half, 0, z0], () => stage.group(() => { [[0, 0, 0.2], [-side * 0.2, 0.0, 0.1], [0, 0.2, 0.09], [0, -0.2, 0.09]].forEach(([x, z, r]) => stage.at([x, 0, z], () => { stage.cyl(r, spring, { color: "#C4BCE4" }, { sides: 20 }); })); stage.lathe([[0, 0], [0.42, 0], [0.42, 0.16], [0.34, 0.26], [0.3, 0.42], [0, 0.42]], { color: "#A8A0D0" }); stage.at([0, spring - 0.28, 0], () => stage.lathe([[0.24, 0], [0.3, 0.06], [0.28, 0.12], [0.42, 0.3], [0.42, 0.38], [0, 0.38]], { color: "#F0D9A0" })); }));
          // 옆 창
          stage.at([side * (half + 0.25), 0, z0 - pitch / 2], { turn: side * -Math.PI / 2 }, () => {
            const w = pitch / 2;
            stage.plate([[-w, 0], [w, 0], [w, 7], [-w, 7]], 0, { color: "#8E86C4" });
            [-1, 1].forEach((k) => stage.at([k * 0.44, 1.35, 0.05], () => { const lancet = [[-0.32, 0], [0.32, 0], [0.32, 2.7], ...Array.from({ length: 5 }, (_, i) => [0.32 * (1 - (i + 1) / 6), 2.7 + 0.62 * Math.sin((i + 1) / 6 * Math.PI / 2)]), [0, 3.34], ...Array.from({ length: 5 }, (_, i) => [-0.32 * (i + 1) / 6, 2.7 + 0.62 * Math.sin((5 - i) / 6 * Math.PI / 2)]), [-0.32, 2.7]]; stage.plate(lancet, 0.03, { color: "#4FB3D9", glow: 1, paint: (u, v) => { const row = Math.floor(v / 0.42); const inside = Math.abs(u) / 0.24 + Math.abs(v / 0.42 % 1 - 0.5) / 0.46 < 1; return { id: `${row},${inside ? "d" : u > 0}`, color: hues[(row * 3 + b + (inside ? 1 : 4) + (side > 0 ? 2 : 0)) % 8] }; } }); }));
          }); });
      }
      // 앞 벽의 장미창
      stage.at([0, 0, front - bays * pitch + 0.02], () => {
        stage.plate([[-3, 0], [3, 0], [3, 7.2], [-3, 7.2]], 0, { color: "#9A90CC" });
        stage.at([0, 4.45, 0.06], () => { stage.tube(Array.from({ length: 60 }, (_, i) => [Math.cos(i / 60 * TAU) * 1.72, Math.sin(i / 60 * TAU) * 1.72, 0.05]), 0.09, { color: "#F0D9A0" }, { sides: 8, isClosed: true });
          stage.plate(Array.from({ length: 60 }, (_, i) => [Math.cos(i / 60 * TAU) * 1.7, Math.sin(i / 60 * TAU) * 1.7]), 0, { color: "#4FB3D9", glow: 1, paint: (x, y) => { const r = Math.hypot(x, y) / 1.7; const a = (Math.atan2(y, x) / TAU + 1) % 1; if (r < 0.15) return { id: "c", color: "#FFE08A" }; if (r < 0.36) { const k = Math.floor(a * 8); return { id: "a" + k, color: hues[k % 2 ? 0 : 1] }; } const n = 16; const k = Math.floor(a * n); const p = a * n - k - 0.5; if (r < 0.74) return Math.hypot(p * 1.15, (r - 0.55) / 0.36) < 0.5 ? { id: "p" + k, color: hues[[3, 4, 7][k % 3]] } : { id: `q${Math.floor(a * n + 0.5) % n},${r > 0.55}`, color: r > 0.55 ? "#F2A93B" : "#2F8C9A" }; return Math.hypot(p, (r - 0.87) / 0.22) < 0.42 ? { id: "o" + k, color: hues[k % 2 ? 0 : 6] } : { id: `e${Math.floor(a * n + 0.5) % n},${r > 0.87}`, color: "#5C6BC0" }; } }); });
        stage.at([0, 0, 0.05], () => { const door = (w, h) => [[-w, 0], [w, 0], [w, h * 0.6], [w * 0.6, h * 0.88], [0, h], [-w * 0.6, h * 0.88], [-w, h * 0.6]]; stage.plate(door(1.05, 2.5), 0.03, { color: "#F0D9A0" }); stage.at([0, 0, 0.04], () => stage.plate(door(0.86, 2.24), 0.02, { color: "#7A4632", paint: (u, v) => ({ id: Math.floor(u / 0.29), color: Math.floor(u / 0.29) % 2 ? "#7A4632" : "#91563C" }) })); });
      });
      // 긴 의자
      for (let k = 0; k < 6; k++) [-1, 1].forEach((side) => stage.at([side * 1.52, 0, 4.0 - k * 1.25], () => stage.group(() => { stage.at([0, 0, -0.18], () => stage.box([1.5, 0.92, 0.07], { color: "#A8694A" })); stage.at([0, 0.42, 0.05], () => stage.box([1.5, 0.06, 0.42], { color: "#C48658" })); [-0.75, 0.75].forEach((x) => stage.at([x, 0, 0], () => stage.box([0.08, 1.02, 0.5], { color: "#8A5038" }))); })));
    },
    engrave: { limit: 32, least: 190 }
  }
];
