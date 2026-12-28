// 이야기 속 장면
import { blossom, bookRow, candle, cells, cloud, createRandom, crystal, leaf, nightSky, path, pine, planks, plant, pot, scales, vine } from "./props.mjs";

const TAU = Math.PI * 2;
const GREENS = ["#3F7D54", "#5B9A62", "#2F6B52", "#7FB069"];
const BOOKS = ["#8E3B46", "#2F6F6B", "#C98B3C", "#4A4A8C", "#7C5BA6", "#A8563C", "#3E7E8F", "#D9B26A"];

// 병. kind 로 모양을 고르고, 물약은 level 까지 차 있다.
function potion(stage, kind, size, glass, liquid, level = 0.55) {
  const shapes = {
    round: [[0, 0], [0.32, 0.02], [0.46, 0.2], [0.48, 0.4], [0.4, 0.62], [0.2, 0.78], [0.13, 0.86], [0.13, 1.08], [0.19, 1.1], [0.19, 1.16], [0, 1.16]],
    cone: [[0, 0], [0.5, 0], [0.52, 0.06], [0.15, 0.82], [0.13, 1.1], [0.19, 1.13], [0.19, 1.19], [0, 1.19]],
    tall: [[0, 0], [0.24, 0], [0.26, 0.04], [0.26, 0.86], [0.12, 1.02], [0.11, 1.22], [0.17, 1.24], [0.17, 1.3], [0, 1.3]],
    jar: [[0, 0], [0.38, 0], [0.42, 0.06], [0.42, 0.72], [0.34, 0.82], [0.34, 0.88], [0, 0.88]],
    drop: [[0, 0], [0.18, 0], [0.12, 0.08], [0.36, 0.3], [0.42, 0.5], [0.3, 0.74], [0.11, 0.95], [0.1, 1.12], [0.16, 1.15], [0.16, 1.2], [0, 1.2]]
  };
  const profile = shapes[kind].map(([r, y]) => [r * size, y * size]);
  const high = profile[profile.length - 1][1];
  stage.group(() => {
    stage.lathe(profile, { color: glass, steps: [0.62, 1.2], paint: (u, v) => v < high * level ? v > high * level - size * 0.06 ? { id: "rim", color: "#FFF6DC" } : { id: "in", color: liquid } : undefined }, { sides: 32 });
    stage.at([0, high, 0], () => stage.lathe([[0, 0], [size * 0.115, 0], [size * 0.13, size * 0.15], [0, size * 0.15]], { color: "#B98556" }, { sides: 16 }));
    if (kind === "jar" || kind === "tall") stage.at([0, high * 0.26, 0], () => stage.lathe([[profile[2][0] * 1.012, 0], [profile[2][0] * 1.012, high * 0.3]], { color: "#F3E2BE", steps: [0.62] }, { sides: 16, from: -0.75, to: 0.75 }));
  });
}

export const TALES = [
  {
    title: "마법사의 선반",
    category: "환상 이야기",
    set: "night",
    view: {
      eye: [0.5, 1.42, 2.75], target: [0.02, 1.3, 0], fov: 36,
      ambient: ["#9A8CDA", 0.48],
      lamps: [{ at: [-0.36, 1.12, 0.3], color: "#FFB866", power: 0.95, reach: 0.45 }, { at: [0.42, 1.68, 0.3], color: "#FFC67A", power: 0.75, reach: 0.4 }, { at: [0.05, 0.66, 0.35], color: "#8FF0D0", power: 0.5, reach: 0.35 }],
      steps: [0.4, 0.62, 1.0]
    },
    draw(stage) {
      const random = createRandom(42);
      stage.at([0, 0, -0.2], () => stage.plate([[-2, 0], [2, 0], [2, 3], [-2, 3]], 0, { color: "#5A4E86", paint: cells(0.27, ["#5A4E86", "#665A96", "#4F4478", "#6E61A2"], 3, 0.03) }));
      const shelf = (y, w = 1.9) => stage.group(() => { stage.at([0, y - 0.05, 0], () => stage.box([w, 0.05, 0.36], { color: "#8F5B3C", paint: planks(["#8F5B3C", "#9C6746", "#824F33"], 0.12, 0.9) })); [-0.72, 0.72].forEach((x) => stage.at([x, y - 0.05, -0.17], () => stage.tube([[0, -0.2, 0.01], [0, -0.12, 0.1], [0, -0.01, 0.26]], 0.016, { color: "#3B3560" }, { sides: 8 }))); });
      [0.52, 1.0, 1.5, 1.98].forEach((y) => shelf(y));
      [-0.98, 0.98].forEach((x) => stage.at([x, 0, 0.0], () => stage.box([0.07, 2.4, 0.38], { color: "#7A4A30" })));
      const on = (y, x, z, draw, turn = 0) => stage.at([x, y, z], { turn }, draw);
      // 맨 위
      on(1.98, -0.82, 0, () => bookRow(stage, random, 0.36, 0.3, BOOKS));
      on(1.98, -0.28, 0.02, () => { potion(stage, "drop", 0.2, "#A9C6E8", "#E96BA0", 0.5); });
      on(1.98, 0.05, 0.03, () => { stage.box([0.2, 0.13, 0.15], { color: "#A8563C", sides: { 4: { color: "#B8674A" } } }); [-0.07, 0.07].forEach((x) => stage.at([x, 0, 0], () => stage.box([0.02, 0.134, 0.154], { color: "#E9C46A" }))); stage.at([0, 0.06, 0.077], () => stage.box([0.035, 0.045, 0.012], { color: "#E9C46A" })); });
      on(1.98, 0.4, 0, () => [0, 1, 2, 3].forEach((i) => stage.at([[-0.05, 0.05, 0, 0.09][i], 0, [0, 0.03, -0.05, -0.04][i]], { roll: [0.22, -0.28, 0.02, -0.55][i] }, () => crystal(stage, 0.04, [0.2, 0.17, 0.29, 0.14][i], ["#8FE3E0", "#5FC0CC", "#B8F2EA"]))));
      on(1.98, 0.74, 0, () => { potion(stage, "jar", 0.21, "#A9C6E8", "#7FD08A", 0.62); });
      // 둘째 칸
      on(1.5, -0.76, 0, () => { potion(stage, "cone", 0.24, "#A9C6E8", "#5FD0B0", 0.42); }); on(1.5, -0.5, 0.03, () => { potion(stage, "tall", 0.21, "#C9B3E8", "#F2A04B", 0.6); });
      on(1.5, -0.24, 0.0, () => stage.group(() => { // 모래시계
        [[0, 0.02], [0.27, 0.02]].forEach(([y, h]) => stage.at([0, y, 0], () => stage.cyl(0.085, h, { color: "#C98B3C" }))); [0.4, 2.5, 4.6].forEach((a) => stage.at([Math.sin(a) * 0.07, 0.02, Math.cos(a) * 0.07], () => stage.cyl(0.008, 0.25, { color: "#E9C46A" }, { sides: 6 })));
        stage.at([0, 0.02, 0], () => stage.lathe([[0.05, 0], [0.062, 0.03], [0.055, 0.075], [0.008, 0.122], [0.055, 0.17], [0.062, 0.215], [0.05, 0.25]], { color: "#BFD9EE", paint: (u, v) => v < 0.05 || v > 0.135 && v < 0.185 ? { id: v < 0.1 ? "a" : "b", color: "#F2B45E" } : undefined }, { sides: 24 }));
      }));
      on(1.5, 0.02, 0.02, () => bookRow(stage, random, 0.25, 0.27, BOOKS));
      on(1.5, 0.42, 0.05, () => candle(stage, 0.13)); on(1.5, 0.5, 0.0, () => candle(stage, 0.2));
      on(1.5, 0.74, 0.0, () => { potion(stage, "round", 0.25, "#A9C6E8", "#7C6BE0", 0.5); });
      // 셋째 칸
      on(1.0, -0.78, 0.0, () => stage.group(() => { // 유리 덮개 속 버섯
        stage.cyl(0.12, 0.03, { color: "#8F5B3C" }); stage.at([0, 0.03, 0], () => stage.lathe([[0.11, 0], [0.09, 0.02], [0, 0.035]], { color: "#5B9A62" }));
        [[-0.03, 0.11, 0.05], [0.045, 0.075, 0.036], [0.0, 0.05, 0.028]].forEach(([x, h, r], i) => stage.at([x, 0.05, i * 0.03], () => { stage.cyl(0.012, h, { color: "#F6E9D2" }, { sides: 10 }); stage.at([0, h, 0], () => stage.lathe([[r, -0.012], [r * 0.92, 0.02], [r * 0.5, 0.045], [0, 0.052]], { color: ["#E0584F", "#F2A04B", "#C95FA0"][i] }, { sides: 20 })); }));
        stage.wire([...Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [Math.cos(a) * 0.108, 0.18 + Math.sin(a) * 0.108, 0.02]; })], 2.4); [-0.108, 0.108].forEach((x) => stage.wire([[x, 0.03, 0.02], [x, 0.18, 0.02]], 2.4)); stage.at([0, 0.3, 0.02], () => stage.ball([0.015, 0.015, 0.015], { color: "#E9C46A" }));
      }));
      on(1.0, -0.52, 0.04, () => candle(stage, 0.1)); on(1.0, -0.44, 0.09, () => candle(stage, 0.06)); on(1.0, -0.43, -0.02, () => candle(stage, 0.16));
      on(1.0, -0.14, 0.0, () => stage.group(() => { // 해골
        stage.at([0, 0.135, 0], () => stage.ball([0.105, 0.105, 0.125], { color: "#F4EAD2" })); stage.at([0, 0.075, 0.06], () => stage.box([0.095, 0.07, 0.07], { color: "#F4EAD2" })); [-1, 1].forEach((s) => stage.at([s * 0.042, 0.125, 0.108], () => stage.ball([0.028, 0.03, 0.022], { color: "#3B3560", ink: true }))); stage.at([0, 0.09, 0.128], () => stage.plate([[-0.012, 0], [0.012, 0], [0, 0.028]], 0.002, { color: "#3B3560", ink: true })); stage.at([0, 0.025, 0.05], () => stage.box([0.085, 0.045, 0.075], { color: "#F4EAD2", paint: (u) => ({ id: 0, ink: Math.abs(u / 0.085 * 6 % 1 - 0.5) > 0.42 }) }));
      }), 0.3);
      on(1.0, 0.16, 0.03, () => { potion(stage, "round", 0.19, "#A9C6E8", "#F2C14B", 0.45); }); on(1.0, 0.42, 0.0, () => { potion(stage, "drop", 0.26, "#C9B3E8", "#54B8E0", 0.5); });
      on(1.0, 0.6, 0, () => bookRow(stage, random, 0.3, 0.32, BOOKS));
      // 맨 아래
      on(0.52, -0.83, 0, () => bookRow(stage, random, 0.42, 0.36, BOOKS));
      on(0.52, 0.02, 0.05, () => stage.group(() => { // 수정 구슬
        stage.lathe([[0, 0], [0.12, 0], [0.12, 0.03], [0.07, 0.06], [0.09, 0.085], [0, 0.085]], { color: "#C98B3C" }); stage.at([0, 0.2, 0], () => stage.ball([0.135, 0.135, 0.135], { color: "#7FE0D8", glow: 0.98, paint: (u, v) => { const swirl = Math.floor((v * 3.2 + Math.sin(u * TAU * 2 + v * 5) * 0.35) * 1.6); return { id: swirl, color: ["#7FE0D8", "#5FB8E0", "#A98BE8", "#E9A0D8", "#B8F2EA"][(swirl + 5) % 5] }; } }));
      }));
      on(0.52, 0.42, 0.02, () => { potion(stage, "jar", 0.27, "#A9C6E8", "#E0584F", 0.5); }); on(0.52, 0.76, 0.0, () => { pot(stage, 0.09, 0.14, "#5F8FB0"); stage.at([0, 0.12, 0], () => plant(stage, random, { count: 11, length: 0.26, wide: 0.075, colors: GREENS, rise: [0.4, 1.4], bend: 0.7 })); });
      // 매달린 것들
      [[-0.62, 0.34], [-0.18, 0.26], [0.3, 0.38]].forEach(([x, long], i) => stage.at([x, 2.46, 0.13], () => { stage.wire([[0, 0.2, 0], [0, -0.02, 0]], 2); for (let k = 0; k < 7; k++) stage.at([0, 0, 0], { turn: k * 0.9, tilt: 1.15 + (k % 3) * 0.14 }, () => leaf(stage, long * random.range(0.75, 1), 0.07, [["#7FB069", "#5B9A62"], ["#C98BB8", "#A86BA0"], ["#E0B35E", "#C98B3C"]][i][k % 2], { bend: 0.3 })); }));
    },
    engrave: { limit: 32, least: 170 }
  },
  {
    title: "버섯 마을의 밤",
    category: "환상 이야기",
    set: "night",
    view: {
      eye: [-0.6, 1.15, 6.2], target: [0.05, 1.75, 0], fov: 44,
      ambient: ["#7F8BDC", 0.52],
      lamps: [{ at: [-0.6, 0.9, 1.6], color: "#FFC47A", power: 1.1, reach: 1.0 }, { at: [1.7, 1.0, 1.2], color: "#FFB060", power: 0.7, reach: 0.8 }, { at: [0.1, 2.2, -0.6], color: "#8FE8D8", power: 0.4, reach: 1.5 }],
      steps: [0.36, 0.55, 0.85, 1.4],
      sky: nightSky(createRandom(8), { bands: [{ to: 0.12, color: "#2A2C66" }, { to: 0.25, color: "#353A80" }, { to: 0.4, color: "#3F5596" }, { to: 0.55, color: "#4A79A8" }, { to: 2, color: "#5FA3B0" }], stars: 18, below: 0.3, moon: { x: 0.73, y: 0.16, r: 0.1, color: "#FFF1C4", halo: ["#6E86C0", "#5268AC"], craters: [[-0.3, 0.1, 0.25], [0.3, -0.3, 0.18], [0.25, 0.4, 0.15]] } })
    },
    draw(stage) {
      const random = createRandom(15);
      stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 16, 4.4 - v * 14]; return [x, Math.sin(x * 0.8 + z * 0.3) * 0.13 + Math.max(0, -z) * 0.05, z]; }, 50, 40, { color: "#3F7A62", steps: [0.42, 0.7, 1.1], paint: (u, v) => { const [x, z] = [(u - 0.5) * 16, 4.4 - v * 14]; const way = Math.sin(z * 0.75 + 0.5) * 0.7 - 0.15; const half = 0.42 + Math.max(0, z) * 0.09; if (Math.abs(x - way) < half) return cells(0.3, ["#C9A67A", "#B8926A", "#D9BC90"], 4)(x, z); return undefined; } });
      const mushroom = (x, z, high, reach, cap, spots, house, lean = 0) => stage.at([x, Math.sin(x * 0.8 + z * 0.3) * 0.13 + Math.max(0, -z) * 0.05 - 0.05, z], { roll: lean }, () => stage.group(() => {
        const thick = reach * (house ? 0.46 : 0.2);
        stage.lathe([[0, 0], [thick * 1.25, 0], [thick * 1.08, high * 0.18], [thick * 0.86, high * 0.62], [thick * 0.8, high], [0, high]], { color: "#F4E6CC" });
        const at = (t) => { const a = t * Math.PI / 2; return [Math.cos(a) ** 0.72 * reach, Math.sin(a) * reach * 0.82]; };
        stage.at([0, high * 0.96, 0], () => {
          stage.lathe([[thick * 0.7, 0.03], [reach * 0.86, -0.07 * reach], [reach, 0]], { color: "#F1D9B8", steps: [0.5], paint: (u) => ({ id: Math.floor(u / TAU * 38), color: Math.floor(u / TAU * 38) % 2 ? "#F1D9B8" : "#DDBB98" }) }, { sides: 76 });
          stage.lathe(Array.from({ length: 16 }, (_, i) => at(i / 15)), { color: cap[0], paint: (u, v) => { const h = v / (reach * 0.82); for (let k = 0; k < spots; k++) { const [a, b, r] = [(k * 2.399) % TAU, 0.14 + (k * 0.618 % 1) * 0.7, 0.1 + (k * 0.37 % 1) * 0.07]; let gap = Math.abs(u - a); gap = Math.min(gap, TAU - gap); if (Math.hypot(gap * Math.sqrt(1 - Math.min(0.95, b) ** 2), (h - b) * 1.15) < r) return { id: k, color: "#FFF4DE" }; } return undefined; } }, { sides: 64 });
        });
        if (!house) return;
        const wall = (angle, y, draw) => stage.at([Math.sin(angle) * thick * (1.12 - y / high * 0.32), y, Math.cos(angle) * thick * (1.12 - y / high * 0.32)], { turn: angle, tilt: -0.06 }, draw);
        const arch = (w, h) => [[-w, 0], [w, 0], [w, h - w], ...Array.from({ length: 9 }, (_, i) => { const a = (i + 1) / 10 * Math.PI; return [Math.cos(a) * w, h - w + Math.sin(a) * w]; }), [-w, h - w]];
        wall(house.door, 0.02, () => { stage.plate(arch(thick * 0.36, high * 0.5), 0.07, { color: "#8A5638" }); stage.at([0, 0, 0.07], () => stage.plate(arch(thick * 0.28, high * 0.45), 0.02, { color: "#B8744A", paint: (u) => ({ id: Math.floor(u / (thick * 0.14)), color: Math.floor(u / (thick * 0.14)) % 2 ? "#B8744A" : "#C98658" }) })); stage.at([thick * 0.17, high * 0.2, 0.1], () => stage.ball([0.02, 0.02, 0.02], { color: "#F2C14B" })); });
        house.windows.forEach(([angle, y, r]) => wall(angle, high * y, () => { const round = (k) => Array.from({ length: 20 }, (_, i) => [Math.cos(i / 20 * TAU) * k, Math.sin(i / 20 * TAU) * k]); stage.plate(round(r * 1.3), 0.06, { color: "#8A5638" }); stage.at([0, 0, 0.062], () => stage.plate(round(r), 0.006, { color: "#FFD98A", glow: 1, paint: (u, v) => ({ id: `${u > 0},${v > 0}`, color: (u > 0) === (v > 0) ? "#FFD98A" : "#FFC861", ink: Math.min(Math.abs(u), Math.abs(v)) < 0.011 }) })); }));
        if (house.chimney) stage.at([reach * 0.42, high + reach * 0.5, -reach * 0.1], () => { stage.cyl(0.09, 0.5, { color: "#A8705C" }, { sides: 14 }); stage.at([0, 0.5, 0], () => stage.lathe([[0.12, 0], [0.12, 0.06], [0, 0.06]], { color: "#8A5638" })); [[0.03, 0.2, 0.11], [0.13, 0.42, 0.15], [0.05, 0.72, 0.19]].forEach(([a, y, r]) => stage.at([a, 0.5 + y, 0], () => stage.ball([r, r * 0.85, r * 0.6], { color: "#C9D3EE", steps: [] }))); });
      }));
      mushroom(-1.05, 0.5, 1.45, 1.15, ["#D9473F"], 15, { door: 0.32, windows: [[-0.62, 0.62, 0.13], [0.95, 0.7, 0.11]], chimney: true });
      mushroom(1.5, 0.1, 1.95, 0.98, ["#E08A3C"], 13, { door: -0.38, windows: [[0.35, 0.72, 0.12], [-0.7, 0.8, 0.1]] }, -0.05);
      mushroom(0.25, -2.4, 2.9, 1.35, ["#8C5FB8"], 15, { door: 0.05, windows: [[-0.35, 0.62, 0.15], [0.42, 0.78, 0.13]] });
      mushroom(-2.7, -1.6, 2.5, 1.0, ["#3E9AA0"], 12, { door: 0.5, windows: [[0.1, 0.72, 0.12]] }); mushroom(2.95, -1.8, 1.7, 0.85, ["#D9628F"], 11, null);
      [[-2.35, 1.6, 0.55, 0.36, "#E08A3C"], [-2.0, 2.0, 0.34, 0.24, "#D9473F"], [2.35, 1.7, 0.6, 0.4, "#D9473F"], [2.0, 2.15, 0.34, 0.25, "#8C5FB8"], [2.72, 2.2, 0.3, 0.2, "#E08A3C"], [0.95, 1.6, 0.26, 0.19, "#3E9AA0"]].forEach(([x, z, h, r, c]) => mushroom(x, z, h, r, [c], 7, null, (x > 0 ? -1 : 1) * 0.08));
      // 등롱
      [[-0.45, 1.75], [0.72, 0.9]].forEach(([x, z]) => stage.at([x, 0, z], () => stage.group(() => { stage.tube([[0, 0, 0], [0.02, 0.85, 0], [0.12, 1.02, 0.02], [0.24, 0.98, 0.02]], 0.022, { color: "#7A4A30" }, { sides: 8 }); stage.at([0.24, 0.72, 0.02], () => { stage.wire([[0, 0.26, 0], [0, 0.2, 0]], 2); stage.lathe([[0, 0], [0.05, 0], [0.085, 0.05], [0.085, 0.15], [0.05, 0.2], [0, 0.22]], { color: "#FFD98A", glow: 1, paint: (u) => ({ id: Math.floor(u / TAU * 6), color: Math.floor(u / TAU * 6) % 2 ? "#FFD98A" : "#FFC04F" }) }, { sides: 24 }); }); })));
      // 고사리와 풀
      for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1; stage.at([side * random.range(1.3, 3.2), 0, random.range(1.9, 3.1)], () => plant(stage, random, { count: 7, length: random.range(0.35, 0.62), wide: 0.1, colors: ["#3E9A78", "#58B088", "#2F7F70"], rise: [0.5, 1.4], bend: 0.9 })); }
      for (let i = 0; i < 7; i++) stage.at([-6 + i * 2 + random.range(-0.4, 0.4), 0.3, -6 - (i % 2)], () => pine(stage, random.range(4, 5.6), ["#2F5F7A", "#35698A"], { layers: 5, turn: i }));
      for (let i = 0; i < 9; i++) stage.at([random.range(-2.4, 2.4), random.range(1.6, 3.4), random.range(0.6, 2)], () => stage.ball([0.045, 0.045, 0.045], { color: "#FFF0A0", glow: 1 }, { sides: 12 }));
    },
    engrave: { limit: 30, least: 180 }
  },
  {
    title: "구름 위의 섬",
    category: "환상 이야기",
    set: "candy",
    view: {
      eye: [-3.5, 4.3, 11.2], target: [0.15, 1.15, 0], fov: 42,
      ambient: ["#B4BDF0", 0.55],
      sun: { from: [-0.7, 0.9, 0.55], color: "#FFE6B4", power: 0.72, reach: 9, center: [0, 1, 0] },
      steps: [0.62, 1.0],
      sky: (x, y) => { const far = Math.hypot(x - 0.76, (y - 0.2) * 1.34); if (far < 0.095) return { id: "sun", color: "#FFF6D0" }; const ring = Math.floor((far - 0.095) / 0.085); return { id: "r" + Math.min(8, ring), color: ["#FFE3A4", "#FFD0A0", "#FBBBA6", "#F0A9B4", "#D9A0C4", "#BC9AD0", "#A09AD8", "#8C9FDC", "#83ABE0"][Math.min(8, ring)] }; }
    },
    draw(stage) {
      const random = createRandom(27);
      const island = (r, deep, top) => {
        const rim = (a) => r * (1 + 0.09 * Math.sin(a * 3 + r) + 0.05 * Math.sin(a * 7));
        stage.group(() => {
          stage.sheet((u, v) => { const a = u * TAU; const k = rim(a) * (1 - v ** 1.5) * (1 + 0.13 * Math.sin(a * 5 + v * 9) * (v > 0.05 ? 1 : 0)); return [Math.sin(a) * k, -deep * v ** 0.86 - (v > 0.05 ? 0.13 * Math.abs(Math.sin(a * 6 + v * 4)) : 0), Math.cos(a) * k]; }, 72, 12, { color: "#A67C68", steps: [0.42, 0.68], paint: (u, v) => { const row = Math.floor(v * 5 + Math.sin(u * TAU * 4) * 0.25); return { id: row, color: ["#B98C70", "#A67C68", "#93697A", "#7F5F80", "#6E5784"][Math.max(0, Math.min(4, row))] }; } });
          stage.sheet((u, v) => { const a = u * TAU; const k = rim(a) * (1.03 - v); return [Math.sin(a) * k, 0.05 + (1 - (1 - v) ** 2) * top, Math.cos(a) * k]; }, 72, 10, { color: "#7DBE6E", steps: [0.62, 1.0] });
          for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; stage.at([Math.sin(a) * rim(a) * 1.01, 0.08, Math.cos(a) * rim(a) * 1.01], { turn: a }, () => stage.plate([[-r * 0.12, 0], [0, -r * random.range(0.1, 0.24)], [r * 0.12, 0]], 0.03, { color: i % 2 ? "#7DBE6E" : "#6BAA60" })); }
        });
      };
      island(2.5, 3.5, 0.32);
      // 집
      stage.at([-0.75, 0.3, 0.1], { turn: 0.35 }, () => stage.group(() => {
        stage.box([1.15, 0.85, 0.95], { color: "#FBEFD8" });
        [1, -1].forEach((s) => stage.at([0, 0.85, 0], () => stage.sheet((u, v) => [(u - 0.5) * 1.42, 0.66 * (1 - v) - 0.06 * v, s * v * 0.68], 1, 1, { color: "#D9614C", paint: (u, v) => { const row = Math.floor(v * 5); const at = Math.floor(u * 9 + (row % 2) * 0.5); return { id: `${at},${row}`, color: ["#D9614C", "#E4735A", "#C95344"][(at + row * 2) % 3] }; } })));
        [-1, 1].forEach((s) => stage.at([s * 0.575, 0.85, 0], { turn: s * Math.PI / 2 }, () => stage.plate([[-0.475, 0], [0.475, 0], [0, 0.63]], 0, { color: "#FBEFD8" })));
        stage.at([0.1, 0, 0.475], () => { stage.plate([[-0.15, 0], [0.15, 0], [0.15, 0.42], [0, 0.56], [-0.15, 0.42]], 0.03, { color: "#3E8E9A" }); }); stage.at([-0.34, 0.32, 0.475], () => { stage.box([0.27, 0.27, 0.02], { color: "#8A5638" }); stage.at([0, 0.03, 0.021], () => stage.plate([[-0.105, 0], [0.105, 0], [0.105, 0.21], [-0.105, 0.21]], 0, { color: "#FFE7A0", glow: 1, paint: (u, v) => ({ id: `${u > 0},${v > 0.1}`, ink: Math.min(Math.abs(u), Math.abs(v - 0.105)) < 0.012 }) })); });
        stage.at([0.33, 1.05, -0.2], () => { stage.box([0.2, 0.62, 0.2], { color: "#B98C70" }); [[0, 0.75, 0.1], [0.1, 0.98, 0.14], [0.24, 1.26, 0.18]].forEach(([x, y, r]) => stage.at([x, y, 0], () => stage.ball([r * 1.1, r, r * 0.7], { color: "#FFF6EA", steps: [0.8] }))); });
      }));
      // 큰 나무
      stage.at([1.05, 0.28, -0.35], () => stage.group(() => { stage.tube(path([[0, 0, 0], [0.05, 0.7, 0], [-0.08, 1.4, 0.05], [0.05, 2.0, 0]], 6), (t) => 0.2 * (1 - t * 0.5), { color: "#8F6248" }); stage.tube([[0, 1.2, 0], [0.5, 1.75, 0.15]], (t) => 0.09 * (1 - t * 0.4), { color: "#8F6248" }); [[0, 2.35, 0, 0.72], [-0.6, 2.05, 0.15, 0.5], [0.66, 2.05, 0.1, 0.55], [-0.28, 2.85, -0.05, 0.48], [0.42, 2.78, 0, 0.5], [0.12, 1.98, 0.42, 0.45]].forEach(([x, y, z, r], i) => stage.at([x, y, z], () => stage.ball([r, r * 0.86, r * 0.85], { color: ["#F29BB2", "#F7B3C2", "#E985A2"][i % 3], paint: (u, v) => { const k = cells(0.085, ["a", "b", "c", "d", "e"], i + 2)(u * 1.6, v * 0.8); return k.color === "a" ? { id: k.id, color: "#FFD9DE" } : k.color === "b" ? { id: k.id, color: "#D96C90" } : undefined; } }))); }));
      // 폭포
      stage.at([0.35, 0.33, 1.15], () => { stage.sheet((u, v) => { const t = v * 1.0; const over = Math.max(0, t - 0.32) / 0.68; return [(u - 0.5) * (0.5 + over * 0.2) + 0.1 * Math.sin(t * 3), 0.02 - over ** 1.4 * 4.6, t * 1.55 + (over > 0 ? over * 0.12 : 0)]; }, 14, 40, { color: "#7CC8E4", steps: [], paint: (u, v) => { const at = Math.floor(u * 6 + Math.sin(v * 9) * 0.35); return { id: at, color: ["#7CC8E4", "#A9E0EE", "#5FB4DC", "#D3F2F4"][(at + 8) % 4] }; } }); });
      stage.at([0.28, 0.36, 0.72], () => stage.lathe([[0.62, 0], [0, 0.02]], { color: "#8FD6EA", steps: [], paint: (u, v, p) => undefined }));
      // 작은 섬과 다리
      stage.at([4.0, 1.75, -1.7], () => { stage.at([0, 0, 0], { scale: 1 }, () => island(1.1, 1.7, 0.16)); stage.at([0.1, 0.16, 0], () => stage.group(() => { stage.lathe([[0, 0], [0.42, 0], [0.33, 1.3], [0, 1.3]], { color: "#FBEFD8" }); stage.at([0, 1.3, 0], () => stage.lathe([[0.42, 0], [0.36, 0.12], [0, 0.55]], { color: "#3E8E9A" })); stage.at([0, 1.05, 0.4], () => { for (let k = 0; k < 4; k++) stage.at([0, 0, 0], { roll: k * Math.PI / 2 + 0.4 }, () => { stage.at([0, 0.08, 0.02], () => stage.box([0.05, 0.95, 0.02], { color: "#8A5638" })); stage.at([0.1, 0.24, 0.02], () => stage.box([0.2, 0.76, 0.01], { color: "#FFF6EA" })); }); }); })); });
      const [from, to] = [[2.1, 0.45, -0.9], [3.05, 1.9, -1.55]];
      for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11; stage.at([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.22, from[2] + (to[2] - from[2]) * t], { turn: 0.6, roll: 0.75 }, () => stage.box([0.1, 0.03, 0.42], { color: "#B9824F" })); }
      // 열기구
      [[-2.9, 4.3, -3.5, 1.05, ["#F2704B", "#FFE3A4", "#3E8E9A"]], [2.3, 5.4, -6, 0.85, ["#8C6BC0", "#FFD0A0", "#F29BB2"]]].forEach(([x, y, z, r, skins]) => stage.at([x, y, z], () => stage.group(() => { stage.lathe([[0.12, -1.35], [0.4, -0.98], [0.82, -0.45], [1, 0.05], [0.93, 0.5], [0.66, 0.84], [0.3, 1.0], [0, 1.04]].map(([a, b]) => [a * r, b * r]), { color: skins[0], paint: (u) => { const at = Math.floor(u / TAU * 14); return { id: at, color: skins[at % 3] }; } }, { sides: 56 }); stage.at([0, -1.95 * r, 0], () => stage.box([0.3 * r, 0.24 * r, 0.3 * r], { color: "#B9824F" })); [-1, 1].forEach((s) => stage.wire([[s * 0.14 * r, -1.72 * r, 0.14 * r], [s * 0.13 * r, -1.33 * r, 0.05 * r]], 2)); })));
      // 구름
      [[-3.6, -1.6, 1.2, 2.6], [3.2, -2.2, 1.8, 3.0], [-1.2, -3.6, 2.2, 3.4], [-5.2, 1.6, -5, 3.2], [5.4, -0.2, -6, 4], [1.8, -4.1, 0, 4]].forEach(([x, y, z, w]) => stage.at([x, y, z], () => cloud(stage, random, w, "#FFF8F2")));
      for (let i = 0; i < 6; i++) { const [x, y] = [-0.4 + i * 0.36 + (i % 2) * 0.1, 4.7 + Math.sin(i * 1.7) * 0.32]; stage.wire([[x - 0.14, y + 0.08, 0], [x - 0.05, y + 0.1, 0], [x, y, 0], [x + 0.05, y + 0.1, 0], [x + 0.14, y + 0.08, 0]], 2.4); }
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "하늘을 나는 고래",
    category: "환상 이야기",
    set: "night",
    view: {
      eye: [-1.6, 1.1, 11.5], target: [0.1, 2.35, 0], fov: 43,
      ambient: ["#8A94E4", 0.55],
      sun: { from: [0.55, 0.9, 0.6], color: "#FFE2B8", power: 0.62, reach: 9, center: [0, 2.5, 0] },
      steps: [0.5, 0.78, 1.0],
      sky: nightSky(createRandom(12), { bands: [{ to: 0.1, color: "#262B68" }, { to: 0.21, color: "#31387E" }, { to: 0.33, color: "#434796" }, { to: 0.46, color: "#5F58AA" }, { to: 0.6, color: "#8A6CB8" }, { to: 0.72, color: "#BC82B4" }, { to: 2, color: "#EFA6A4" }], stars: 30, below: 0.5, moon: { x: 0.74, y: 0.17, r: 0.125, color: "#FFF3CF", halo: ["#6E70BE", "#535AA8"], craters: [[-0.35, -0.15, 0.22], [0.25, -0.35, 0.16], [0.3, 0.3, 0.26], [-0.2, 0.45, 0.14]] } })
    },
    draw(stage) {
      const random = createRandom(33);
      // 고래
      const spine = path([[-3.3, 2.5, 0.6], [-2.1, 2.75, 0.4], [-0.6, 2.95, 0.1], [0.9, 3.0, -0.2], [2.1, 3.25, -0.5], [2.9, 3.85, -0.8]], 9);
      const body = (t) => { const r = t < 0.36 ? 1.02 * Math.sin(Math.min(1, (t + 0.03) / 0.39) * Math.PI / 2) ** 0.62 : 1.02 * (1 - ((t - 0.36) / 0.64) ** 1.35) + 0.11; return [r * 0.92, r]; };
      stage.at([-0.1, -0.1, 0], { turn: 0.25 }, () => stage.group(() => {
        stage.tube(spine, body, { color: "#4F7FC0", paint: (u, v) => {
          const down = Math.sin(u * TAU);
          if (down < -0.26 - 0.2 * v && v < 0.66) { const a = Math.floor((Math.atan2(Math.cos(u * TAU), -down) + 1.6) / 0.21); return { id: "g" + a, color: a % 2 ? "#EAF0F8" : "#C9D8EE" }; }
          for (let k = 0; k < 17; k++) { const [a, b, r] = [0.06 + (k * 0.618 % 1) * 0.4, 0.2 + (k * 0.383 % 1) * 0.62, 0.016 + (k * 0.27 % 1) * 0.013]; if (Math.hypot((u - a) * 1.6, (v - b)) < r) return { id: "d" + k, color: "#A9CBEE" }; }
          return undefined;
        } }, { sides: 60 });
        // 입과 눈
        stage.wire(path([[-3.18, 2.32, 0.98], [-2.6, 2.32, 1.32], [-1.9, 2.42, 1.36], [-1.5, 2.62, 1.3]], 8), 4);
        stage.at([-1.72, 2.8, 1.29], { turn: 0.1 }, () => { stage.ball([0.075, 0.075, 0.03], { color: "#FFFFFF" }); stage.at([0.005, 0, 0.02], () => stage.ball([0.05, 0.055, 0.025], { color: "#1B1B2A", ink: true })); });
        // 지느러미
        const fin = (length, wide, sweep) => stage.sheet((u, v) => { const half = wide * Math.sin(Math.PI * (0.16 + v * 0.8)) ** 0.8 * (1 - v * 0.35); return [sweep * v * v * length + (u - 0.5) * half * 2, 0.12 * Math.sin(v * 3), v * length]; }, 10, 16, { color: "#3F6CAE", paint: (u) => u < 0.24 ? { id: 1, color: "#7FA6DA" } : undefined });
        stage.at([-0.9, 2.3, 0.85], { tilt: 0.75, turn: 0.25 }, () => fin(1.95, 0.42, 0.5));
        [1, -1].forEach((s) => stage.at([2.86, 3.8, -0.78], { turn: s > 0 ? 0.45 : Math.PI - 0.95, tilt: -0.28 }, () => fin(1.35, 0.42, s * 0.42)));
        stage.at([1.25, 3.68, -0.28], { roll: -0.25 }, () => stage.plate([[-0.28, 0], [0.42, 0], [0.5, 0.36], [0.2, 0.22]], 0.06, { color: "#3F6CAE" }));
      }));
      // 등 위의 숲과 집
      stage.at([-0.65, 3.83, 0.2], { turn: 0.25, roll: 0.05 }, () => stage.group(() => {
        stage.at([0.2, 0.02, 0], () => stage.ball([1.25, 0.2, 0.55], { color: "#6BAA6E" })); [[-0.7, 0.62], [-0.38, 0.85], [0.78, 0.95], [1.1, 0.62]].forEach(([x, h], i) => stage.at([x, 0.12, (i % 2) * 0.2], () => pine(stage, h, ["#3B8A6E", "#4A9C7A"], { layers: 4, teeth: 9, turn: i })));
        stage.at([0.2, 0.17, 0.12], { turn: -0.2 }, () => { stage.box([0.42, 0.3, 0.32], { color: "#FBEFD8" }); [1, -1].forEach((s) => stage.at([0, 0.3, 0], () => stage.sheet((u, v) => [(u - 0.5) * 0.54, 0.26 * (1 - v), s * v * 0.23], 1, 1, { color: "#E0705A" }))); stage.at([0, 0.08, 0.161], () => stage.plate([[-0.08, 0], [0.08, 0], [0.08, 0.15], [-0.08, 0.15]], 0, { color: "#FFE08A", glow: 1 })); });
      }));
      // 물줄기
      stage.at([-2.0, 3.72, 0.55], () => { [-1, 0, 1].forEach((s) => stage.tube(path([[0, 0, 0], [s * 0.1, 0.45, 0], [s * 0.36, 0.78, 0], [s * 0.62, 0.6 - Math.abs(s) * 0.05, 0]], 6), (t) => 0.075 * (1 - t * 0.45), { color: s ? "#A9E0F2" : "#D3F2F8", steps: [0.7] }, { sides: 10 })); });
      // 아래의 도시
      for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const [w, h] = [random.range(0.62, 1.05), random.range(1.2, 2.6) - row * -0.35]; stage.at([-6 + i * 0.98 + row * 0.4, -3.2, 2.4 - row * 1.4], () => stage.group(() => { const skin = ["#39407E", "#484D92", "#5A58A2"][row]; const seed = Math.floor(random() * 30); stage.box([w, h, 0.8], { color: skin, steps: [], paint: (u, v) => { const [cw, ch] = [w / 3, 0.3]; const [a, b] = [Math.floor(u / cw), Math.floor(v / ch)]; const [p, q] = [u / cw - a, v / ch - b]; return p > 0.2 && p < 0.8 && q > 0.25 && q < 0.8 && v < h - 0.15 && (a * 5 + b * 7 + seed) % 5 < 3 ? { id: `${a},${b}`, color: (a + b + seed) % 3 ? "#FFD98A" : "#FFB870" } : undefined; } }); if (i % 3 === 0) stage.at([0, h, 0], () => stage.lathe([[w * 0.42, 0], [0, w * 0.7]], { color: skin }, { sides: 4 })); })); }
      // 구름
      [[-3.7, 0.7, 1.4, 2.7], [3.0, 0.9, 1.0, 3.1], [-0.4, 0.15, 1.8, 2.6], [4.2, 2.6, -4, 2.6], [-4.8, 4.9, -5, 2.8]].forEach(([x, y, z, w]) => stage.at([x, y, z], () => cloud(stage, random, w, "#F6D3DC")));
    },
    engrave: { limit: 30, least: 190 }
  },
  {
    title: "꽃밭의 우주비행사",
    category: "환상 이야기",
    set: "night",
    view: {
      eye: [-0.55, 1.2, 5.2], target: [0.04, 1.18, 0], fov: 41,
      ambient: ["#A8A8EE", 0.58],
      sun: { from: [0.7, 0.75, 0.6], color: "#FFE9C8", power: 0.58, reach: 4.5, center: [0, 1, 0] },
      steps: [0.62, 0.95],
      sky: (() => { const base = nightSky(createRandom(71), { bands: [{ to: 0.14, color: "#262A66" }, { to: 0.28, color: "#30357A" }, { to: 0.44, color: "#43418E" }, { to: 0.6, color: "#6350A0" }, { to: 2, color: "#8C62AE" }], stars: 32, below: 0.62 }); return (x, y) => { const Y = (y - 0) * 1.34; const [dx, dy] = [x - 0.24, Y - 0.27]; const r = Math.hypot(dx, dy); const [p, q] = [dx * 0.94 + dy * 0.34, -dx * 0.34 + dy * 0.94]; const ring = Math.hypot(p, q * 3.4); if (ring > 0.2 && ring < 0.27 && !(r < 0.135 && q < 0)) return { id: ring > 0.235 ? "ringA" : "ringB", color: ring > 0.235 ? "#FFD98A" : "#F2A86B" }; if (r < 0.135) { const k = Math.floor((q + 0.135 + Math.sin(p * 22) * 0.006) / 0.045); return { id: "p" + k, color: ["#F2857A", "#F7A98A", "#E9668F", "#FFC9A0", "#D9558A", "#F2857A"][Math.max(0, Math.min(5, k))] }; } const far = Math.hypot(x - 0.83, Y - 0.17); if (far < 0.07) return { id: "blue" + Math.floor((Y + x * 0.5) / 0.035), color: Math.floor((Y + x * 0.5) / 0.035) % 2 ? "#6FD0D8" : "#4FA8C8" }; const small = Math.hypot(x - 0.62, Y - 0.1); if (small < 0.03) return { id: "tiny", color: "#FFE9A8" }; return base(x, y); }; })()
    },
    draw(stage) {
      const random = createRandom(19);
      stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 9, 3.4 - v * 7]; return [x, Math.sin(x * 1.1 + 0.6) * 0.12 + Math.cos(z * 1.3) * 0.08 - Math.max(0, -z - 0.4) ** 2 * 0.09, z]; }, 50, 40, { color: "#8F7FC4", steps: [0.6, 0.95], paint: (u, v) => { const [x, z] = [(u - 0.5) * 9, 3.4 - v * 7]; for (const [a, b, r] of [[-1.35, 0.6, 0.36], [1.5, -0.9, 0.44], [0.8, 1.7, 0.32], [-0.6, -1.6, 0.4], [-2.2, -1.2, 0.35]]) { const far = Math.hypot(x - a, z - b); if (far < r) return { id: `c${a}${far < r * 0.7}`, color: far < r * 0.7 ? "#6B5FA6" : "#A898D8" }; } return undefined; } });
      const suit = { color: "#F4F1FA" };
      const limb = (points, r, bands) => stage.tube(path(points, 8), (t) => r * (1 - t * 0.12) * (1 + 0.05 * Math.sin(t * 40)), { color: "#F4F1FA", paint: (u, v) => { const k = Math.floor(v * bands); return { id: k, color: k % 3 === 1 ? "#D5CFEA" : "#F4F1FA" }; } }, { sides: 24 });
      stage.at([0.05, 0.32, 0], { turn: -0.12 }, () => stage.group(() => {
        stage.at([0, 0.18, -0.36], () => { stage.box([0.86, 0.98, 0.34], { color: "#C9C2E2" }); stage.at([0, 0.98, 0], () => stage.box([0.7, 0.1, 0.26], { color: "#A9A0D0" })); [-0.3, 0.3].forEach((x) => stage.at([x, 1.0, 0], () => stage.cyl(0.06, 0.2, { color: "#E8785A" }))); });
        stage.at([0, 0.62, 0], () => stage.ball([0.47, 0.56, 0.36], suit)); stage.at([0, 0.24, 0.02], () => stage.ball([0.45, 0.3, 0.36], suit));
        stage.at([0, 0.3, 0], () => stage.lathe([[0.455, 0], [0.47, 0.04], [0.465, 0.09]], { color: "#E8785A" }));
        stage.at([0, 0.56, 0.33], { tilt: -0.08 }, () => { stage.box([0.44, 0.27, 0.1], { color: "#B9B0DC" }); [["#E8785A", -0.13, 0.17], ["#F2C36B", 0, 0.17], ["#5FC0A8", 0.13, 0.17]].forEach(([color, x, y]) => stage.at([x, y, 0.1], { tilt: Math.PI / 2 }, () => stage.cyl(0.042, 0.025, { color }, { sides: 18 }))); stage.at([0, 0.04, 0.101], () => stage.plate([[-0.16, 0], [0.16, 0], [0.16, 0.06], [-0.16, 0.06]], 0, { color: "#4A4A88" })); });
        // 다리: 앞으로 뻗고 앉았다.
        [-1, 1].forEach((s) => { limb([[s * 0.24, 0.14, 0.1], [s * 0.34, 0.34, 0.6], [s * 0.36, 0.12, 0.98], [s * 0.37, -0.1, 1.15]], 0.19, 9); stage.at([s * 0.38, -0.14, 1.26], { turn: s * 0.12 }, () => { stage.ball([0.18, 0.17, 0.27], { color: "#C9C2E2" }); stage.at([0, -0.14, 0.02], () => stage.box([0.34, 0.09, 0.52], { color: "#5A5296" })); }); });
        // 팔: 한 손으로 꽃을 든다.
        limb([[-0.4, 0.92, 0], [-0.62, 0.66, 0.16], [-0.5, 0.42, 0.44], [-0.36, 0.36, 0.56]], 0.145, 8); stage.at([-0.32, 0.36, 0.62], () => stage.ball([0.13, 0.12, 0.13], { color: "#E8785A" }));
        limb([[0.4, 0.92, 0], [0.7, 0.78, 0.14], [0.74, 1.02, 0.42], [0.66, 1.18, 0.54]], 0.145, 8); stage.at([0.64, 1.25, 0.58], () => { stage.ball([0.13, 0.13, 0.13], { color: "#E8785A" }); stage.tube(path([[0, -0.32, 0.1], [0.01, 0.1, 0.1], [0.04, 0.42, 0.06]], 6), 0.017, { color: "#5BA878" }, { sides: 8 }); [[-0.05, 1], [0.24, -1]].forEach(([y, s]) => stage.at([0.01, y, 0.1], { turn: s * 1.2, tilt: -0.5 }, () => leaf(stage, 0.24, 0.12, "#5BA878"))); stage.at([0.05, 0.46, 0.08], { tilt: 1.15 }, () => blossom(stage, random, [[8, 0.24, 0.16, 0.2], [6, 0.16, 0.12, 0.7]], ["#FF9CB0", "#FFC9D2"])); });
        // 헬멧
        stage.at([0, 1.42, 0.02], { tilt: 0.05 }, () => { stage.at([0, -0.42, 0], () => stage.lathe([[0.3, 0], [0.33, 0.03], [0.33, 0.09], [0.29, 0.13]], { color: "#E8785A" })); stage.ball([0.45, 0.45, 0.45], suit, { sides: 64 });
          stage.sheet((u, v) => { const a = u * TAU; const [x, y] = [Math.cos(a) * v * 0.37, Math.sin(a) * v * 0.3]; return [x, y + 0.015, Math.sqrt(Math.max(0, 0.475 ** 2 - x * x - y * y))]; }, 64, 16, { color: "#4A4FA8", steps: [], paint: (u, v) => { const a = u * TAU; const [x, y] = [Math.cos(a) * v, Math.sin(a) * v]; if (v > 0.9) return { id: "rim", color: "#F2C36B" }; if (Math.hypot(x + 0.36, y - 0.3) < 0.2) return { id: "sun", color: "#FFF0C0" }; if (Math.hypot(x - 0.42, y - 0.36) < 0.13) return { id: "pl", color: "#F2857A" }; const hill = -0.28 + 0.16 * Math.sin(x * 4 + 1); if (y < hill) return { id: "ground" + (y < hill - 0.26), color: y < hill - 0.26 ? "#E9668F" : "#F7A07A" }; const k = Math.floor((y + x * 0.35 + 1) * 3.2); return { id: "s" + k, color: ["#3A3E94", "#4A4FA8", "#5F62BE", "#7C78D0"][Math.abs(k) % 4] }; } });
          [-1, 1].forEach((s) => stage.at([s * 0.43, 0, 0], { roll: -s * Math.PI / 2 }, () => stage.lathe([[0, 0], [0.12, 0], [0.11, 0.07], [0, 0.08]], { color: "#C9C2E2" }))); stage.at([0.3, 0.33, 0.06], { roll: -0.4 }, () => { stage.cyl(0.014, 0.26, { color: "#8F85C0" }, { sides: 8 }); stage.at([0, 0.28, 0], () => stage.ball([0.035, 0.035, 0.035], { color: "#E8785A" }, { sides: 14 })); }); });
      }));
      // 꽃밭
      const tones = [["#FF9CB0", "#FFC9D2"], ["#FFD27A", "#FFE8B4"], ["#F2857A", "#FFB09A"], ["#9CB4FF", "#CBD8FF"], ["#D59CF0", "#EBCBFF"]];
      const flower = (x, z, h, r, tone, tilt = 0.85, turn = -0.1) => { stage.wire([[x, 0, z], [x + 0.03, h * 0.55, z + 0.02], [x, h, z]], 5); stage.at([x, h * 0.25, z], { turn: turn + 1, tilt: -0.75 }, () => leaf(stage, r * 1.6, r * 0.65, "#4FA27C", { bend: 0.6 })); stage.at([x, h * 0.4, z], { turn: turn - 1.2, tilt: -0.7 }, () => leaf(stage, r * 1.5, r * 0.6, "#6BBE8E", { bend: 0.6 })); stage.at([x, h, z], { turn, tilt }, () => blossom(stage, random, [[8, r, r * 0.66, 0.22], [6, r * 0.66, r * 0.5, 0.72]], tones[tone])); };
      [[-1.35, 1.25, 0.72, 0.27, 0], [-1.0, 1.75, 0.46, 0.25, 1], [-1.5, 0.35, 0.95, 0.24, 3], [1.15, 1.35, 0.62, 0.27, 2], [1.42, 0.7, 0.95, 0.26, 4], [0.86, 1.95, 0.36, 0.24, 0], [-0.62, 2.2, 0.26, 0.21, 4], [0.32, 2.35, 0.24, 0.2, 1], [1.62, -0.1, 1.15, 0.22, 1], [-1.1, -0.3, 1.0, 0.2, 2], [-0.12, 1.95, 0.22, 0.17, 3], [1.5, 1.75, 0.4, 0.22, 3], [-1.55, 1.95, 0.34, 0.22, 2]].forEach(([x, z, h, r, t], i) => flower(x, z, h, r, t, 0.75 + (i % 3) * 0.2, (i % 5 - 2) * 0.2));
      for (let i = 0; i < 22; i++) stage.at([random.range(-1.9, 1.9), 0, random.range(1.2, 2.6)], () => { for (let k = 0; k < 3; k++) stage.at([0, 0, 0], { turn: random() * 6, tilt: -random.range(0.7, 1.3) }, () => leaf(stage, random.range(0.24, 0.42), 0.09, random.pick(["#4FA27C", "#6BBE8E", "#3C8A72"]), { bend: 0.7 })); });
    },
    engrave: { limit: 32, least: 175 }
  },
  {
    title: "수정 동굴의 호수",
    category: "환상 이야기",
    set: "sea",
    view: {
      eye: [0.15, 1.35, 6.4], target: [-0.02, 1.75, -2], fov: 52,
      ambient: ["#A9A6F0", 0.58],
      lamps: [{ at: [0, 2.6, -4.6], color: "#C9F6FF", power: 1.0, reach: 2.8 }, { at: [0.15, 0.85, 1.35], color: "#FFC47A", power: 0.8, reach: 0.8 }],
      steps: [0.55, 0.8, 1.15],
      sky: () => ({ id: 0, color: "#D8FAFF" })
    },
    draw(stage) {
      const random = createRandom(47);
      const palettes = [["#B48CF0", "#D0B2FF", "#8F68D8", "#E6D4FF"], ["#6FC8F0", "#A9E4FF", "#4AA2D8", "#D0F4FF"], ["#F08CC0", "#FFB8DA", "#D8689E", "#FFD9EA"], ["#7FE0C8", "#B4F4E2", "#56BCA6", "#DAFFF2"]];
      // 물: 가운데로 빛길이 난다.
      stage.at([0, 0, -2], () => stage.box([12, 0.001, 18], { color: "#3F6FB8", steps: [], paint: (u, v) => { const [x, z] = [u - 6, v]; const row = Math.floor((z + Math.sin(x * 1.6) * 0.12) / 0.42); const half = 0.32 + 0.24 * Math.abs(Math.sin(row * 1.7)); if (Math.abs(x) < half) return { id: "w" + row, color: row % 2 ? "#BFF2FA" : "#8FDCEC" }; const far = Math.min(3, Math.floor(Math.abs(x) / 0.95)); return { id: `${row >> 1},${x > 0},${far}`, color: [["#4F9CD0", "#4488C4"], ["#4478BC", "#3D6CB0"], ["#3D5FA4", "#385698"], ["#35508E", "#314A84"]][far][(row >> 1) & 1] }; } }));
      // 동굴 벽: 가운데가 뚫린 고리들
      for (let k = 0; k < 6; k++) { const z = 3.6 - k * 1.9; const [rx, ry] = [2.75 - k * 0.22, 3.25 - k * 0.18]; const rim = Array.from({ length: 44 }, (_, i) => { const a = -0.25 + i / 43 * (Math.PI + 0.5); const jag = 1 + 0.09 * Math.sin(a * 7 + k * 2.2) + 0.06 * Math.sin(a * 17 + k); return [Math.cos(a) * rx * jag, Math.max(-0.4, Math.sin(a) * ry * jag + 0.3)]; }); stage.sheet((u, v) => { const at = u * 43; const i = Math.min(42, Math.floor(at)); const t = at - i; const [x, y] = [0, 1].map((n) => rim[i][n] + (rim[i + 1][n] - rim[i][n]) * t); const out = 1 + v * 1.1; return [x * out, (y - 0.3) * out + 0.3, z - v * 0.4 + 0.12 * Math.sin(u * 40 + v * 9) * v]; }, 86, 5, { color: "#5A4E9A", steps: [0.5, 0.75], paint: (u, v) => { const j = Math.floor(v * 3 + Math.sin(u * 30) * 0.3); const i = Math.floor(u * 11 + (j % 2) * 0.5); return { id: `${i},${j}`, color: [["#6A5CB0", "#5E52A2"], ["#5A6CB8", "#5060AA"], ["#6E80CC", "#6272BE"], ["#8296DA", "#7688CE"], ["#98B0E8", "#8CA2DE"], ["#B0CCF4", "#A4BEEC"]][k][(i + j + 9) % 2] }; } }); }
      const cluster = (x, y, z, size, tone, n, up = 1) => stage.at([x, y, z], { roll: up > 0 ? 0 : Math.PI }, () => stage.group(() => { for (let i = 0; i < n; i++) { const a = i * 2.399; const lean = i ? 0.24 + 0.2 * Math.sqrt(i / n) + random.range(0, 0.18) : 0; const long = size * (i ? random.range(0.45, 0.86) : 1.12); stage.at([Math.sin(a) * size * 0.16 * Math.sqrt(i), -0.05, Math.cos(a) * size * 0.13 * Math.sqrt(i)], { turn: a, tilt: lean }, () => crystal(stage, size * random.range(0.1, 0.15), long, palettes[tone], { tip: 0.24 })); } }));
      cluster(-1.75, -0.05, 2.35, 1.35, 0, 9); cluster(1.85, -0.05, 2.0, 1.55, 1, 9); cluster(-2.0, 0, 0.0, 1.7, 2, 9); cluster(2.0, 0, -0.9, 1.5, 0, 8); cluster(-1.65, 0, -2.6, 1.45, 1, 8); cluster(1.7, 0, -3.4, 1.4, 3, 8); cluster(1.1, -0.05, 3.2, 0.62, 3, 7); cluster(-1.05, -0.05, 3.35, 0.55, 1, 7);
      cluster(-1.35, 3.75, 1.4, 1.15, 1, 8, -1); cluster(1.25, 3.85, 1.2, 1.3, 2, 8, -1); cluster(0.1, 3.95, -0.8, 1.05, 0, 8, -1); cluster(-1.5, 3.55, -2.4, 1.1, 3, 7, -1); cluster(1.55, 3.45, -2.6, 1.0, 1, 7, -1);
      // 배와 등불
      stage.at([0.15, 0.03, 1.25], { turn: 0.55 }, () => stage.group(() => { stage.sheet((u, v) => { const t = u * 2 - 1; const half = 0.34 * (1 - Math.abs(t) ** 2.8); return [(v * 2 - 1) * half, 0.3 * Math.abs(v * 2 - 1) ** 1.7 + Math.abs(t) ** 3 * 0.18, t * 0.95]; }, 26, 14, { color: "#A8693F", paint: (u, v) => { const k = Math.floor(v * 8); return { id: k, color: k % 2 ? "#A8693F" : "#BC7D4C" }; } }); [-0.35, 0.3].forEach((z) => stage.at([0, 0.2, z], () => stage.box([0.58, 0.035, 0.15], { color: "#E0B07A" }))); stage.at([0, 0.2, -0.78], () => { stage.tube(path([[0, 0, 0], [0, 0.55, -0.03], [0, 0.74, 0.08], [0, 0.7, 0.2]], 6), 0.02, { color: "#6B4630" }, { sides: 8 }); stage.at([0, 0.42, 0.2], () => { stage.lathe([[0, 0], [0.07, 0], [0.09, 0.05], [0.09, 0.16], [0.05, 0.22], [0, 0.24]], { color: "#FFD98A", glow: 1, paint: (u, v) => v < 0.04 || v > 0.18 ? { id: "cap", color: "#6B4630" } : { id: Math.floor(u / TAU * 5), color: Math.floor(u / TAU * 5) % 2 ? "#FFD98A" : "#FFC46B" } }, { sides: 24 }); }); }); stage.tube([[-0.5, 0.42, 0.35], [0.62, 0.1, -0.1]], 0.02, { color: "#E0B07A" }, { sides: 8 }); }));
      for (let i = 0; i < 12; i++) stage.at([random.range(-1.3, 1.3), random.range(0.8, 3.0), random.range(-1, 2.4)], () => stage.ball([0.035, 0.035, 0.035], { color: "#F4FFE0", glow: 1 }, { sides: 12 }));
    },
    engrave: { limit: 32, least: 180 }
  }
];
