// 방과 가게
import { blossom, bookRow, candle, createRandom, leaf, mug, panes, path, planks, plant, pot, sittingCat, tiles, vine } from "./props.mjs";

const TAU = Math.PI * 2;
const WOOD = ["#B07A4B", "#BF8A58", "#A66F42", "#C79667"];
const GREENS = ["#3F7D54", "#5B9A62", "#2F6B52", "#7FB069"];
const BOOKS = ["#D9594C", "#E8A13C", "#2F6F8F", "#3E8E7E", "#F0E3C4", "#7C5BA6", "#C9434F", "#24476B", "#E9C46A", "#8DB9A8"];

// 창밖의 밤 도시. 멀수록 옅은 건물들이 겹친다.
function skyline(random, { x0, x1, base, rows, moon }) {
  const layers = rows.map(({ top, color, lights, wide }) => {
    const blocks = [];
    for (let x = x0; x < x1;) { const w = random.range(...wide); blocks.push({ x, w, h: random.range(...top), on: Math.floor(random() * 97) }); x += w; }
    return { blocks, color, lights };
  });
  return (u, v) => {
    for (let k = layers.length - 1; k >= 0; k--) {
      const { blocks, color, lights } = layers[k];
      const at = blocks.findIndex(({ x, w }) => u >= x && u < x + w);
      if (at < 0) continue;
      const { x, w, h, on } = blocks[at];
      if (v > base + h) continue;
      if (lights) {
        const cols = Math.max(2, Math.round(w / 0.075));
        const [cw, ch] = [w / cols, 0.085];
        const [a, b] = [Math.floor((u - x) / cw), Math.floor((base + h - 0.05 - v) / ch)];
        const [fx, fy] = [(u - x) / cw - a, (base + h - 0.05 - v) / ch - b];
        if (b >= 0 && fx > 0.2 && fx < 0.8 && fy > 0.18 && fy < 0.78 && (a * 7 + b * 11 + on) % 5 < 2) return { id: `w${k},${at},${a},${b}`, color: (a + b + on) % 3 ? "#FFD98A" : "#FFB45E" };
      }
      return { id: `b${k},${at}`, color };
    }
    if (moon && Math.hypot(u - moon.x, v - moon.y) < moon.r) return { id: "moon", color: "#FFF3CF" };
    if (moon && Math.hypot(u - moon.x, v - moon.y) < moon.r * 1.9) return { id: "halo", color: "#8C84C8" };
    const band = Math.floor((v - base) / 0.42);
    return { id: "s" + band, color: ["#C77FA8", "#8E6BB5", "#5D57A3", "#3B4487", "#2C3572"][Math.max(0, Math.min(4, band))] };
  };
}

export const ROOMS = [
  {
    title: "밤을 새우는 책상",
    category: "방과 가게",
    set: "night",
    view: {
      eye: [1.15, 1.95, 3.1], target: [-0.02, 1.12, 0], fov: 41,
      ambient: ["#8F9BE0", 0.62],
      lamps: [{ at: [-0.52, 1.34, 0.28], color: "#FFC987", power: 1.25, reach: 0.85 }, { at: [0.42, 1.2, 0.2], color: "#8FE3FF", power: 0.35, reach: 0.5 }],
      steps: [0.42, 0.62, 0.95, 1.4]
    },
    draw(stage) {
      const random = createRandom(11);
      const wall = "#6E7FB8";
      // 벽과 창
      const [left, right, low, high] = [-0.85, 0.95, 1.18, 2.5];
      const outside = skyline(random, { x0: left - 0.1, x1: right + 0.1, base: 1.1, rows: [{ top: [0.5, 0.85], color: "#6F66AE", wide: [0.14, 0.26] }, { top: [0.28, 0.66], color: "#3A3F7E", lights: true, wide: [0.2, 0.34] }, { top: [0.08, 0.34], color: "#232A5C", lights: true, wide: [0.24, 0.4] }], moon: { x: 0.55, y: 2.18, r: 0.13 } });
      stage.at([0, 0, -0.5], () => stage.plate([[left, low], [right, low], [right, high], [left, high]], 0, { color: "#3B4487", glow: 0.95, paint: outside }));
      const slab = (x0, x1, y0, y1) => stage.at([(x0 + x1) / 2, y0, -0.44], () => stage.box([x1 - x0, y1 - y0, 0.12], { color: wall }));
      slab(-3, left, 0, 3.2); slab(right, 3, 0, 3.2); slab(left, right, 0, low); slab(left, right, high, 3.2);
      stage.group(() => {
        const frame = { color: "#E9DCC3" };
        [[left, 0.05], [right, 0.05], [(left + right) / 2, 0.035]].forEach(([x, w]) => stage.at([x, low, -0.36], () => stage.box([w, high - low, 0.07], frame)));
        [low, high - 0.02, 2.02].forEach((y, i) => stage.at([(left + right) / 2, y - 0.02, -0.36], () => stage.box([right - left, i === 2 ? 0.03 : 0.05, 0.07], frame)));
        stage.at([(left + right) / 2, low - 0.05, -0.27], () => stage.box([right - left + 0.2, 0.045, 0.26], frame));
      });
      // 커튼
      [[-1.02, 1], [1.12, -1]].forEach(([x, side]) => stage.sheet((u, v) => [x + (u - 0.5) * (0.3 + 0.12 * (1 - v)) + side * 0.02, 2.62 - v * 1.75, -0.27 + Math.sin(u * TAU * 3.5) * 0.045], 60, 6, { color: "#D77A8B" }));
      stage.at([0.05, 2.62, -0.26], { roll: Math.PI / 2 }, () => stage.at([0, -1.5, 0], () => stage.cyl(0.018, 3, { color: "#C79667" })));
      // 책상
      const top = 0.78;
      stage.group(() => {
        stage.at([0, top - 0.05, 0.12], () => stage.box([2.3, 0.05, 0.78], { color: "#B07A4B", paint: planks(WOOD, 0.13, 1.3) }));
        stage.at([-0.72, 0, 0.12], () => { stage.box([0.62, top - 0.05, 0.62], { color: "#9C6A40" }); [0.06, 0.29, 0.52].forEach((y) => stage.at([0, y, 0.315], () => { stage.box([0.54, 0.19, 0.02], { color: "#C08A56" }); stage.at([0, 0.09, 0.025], () => stage.ball([0.018, 0.018, 0.018], { color: "#F0D9A0" })); })); });
        stage.at([1.05, 0, 0.42], () => stage.box([0.06, top - 0.05, 0.06], { color: "#9C6A40" }));
      });
      // 모니터
      stage.at([0.36, top, -0.02], { turn: -0.16 }, () => stage.group(() => {
        stage.box([0.26, 0.015, 0.17], { color: "#E8E4DA" });
        stage.at([0, 0, -0.03], () => stage.box([0.05, 0.16, 0.03], { color: "#E8E4DA" }));
        stage.at([0, 0.12, 0], () => {
          stage.box([0.72, 0.44, 0.035], { color: "#ECE7DC" });
          stage.at([0, 0.03, 0.019], () => stage.plate([[-0.335, 0], [0.335, 0], [0.335, 0.38], [-0.335, 0.38]], 0, { color: "#2B3266", glow: 1, paint: (u, v) => {
            if (v > 0.345) return { id: "bar", color: "#F2A65A" };
            const hill = 0.1 + Math.sin(u * 9) * 0.035;
            const far = 0.17 + Math.sin(u * 6 + 2) * 0.05;
            if (v < hill) return { id: "near", color: "#2F7E8C" };
            if (v < far) return { id: "far", color: "#59B3B0" };
            if (Math.hypot(u - 0.14, v - 0.24) < 0.055) return { id: "sun", color: "#FFE08A" };
            return { id: v > 0.26 ? "sky" : "low", color: v > 0.26 ? "#F28FA0" : "#F9C28F" };
          } }));
        });
      }));
      stage.at([0.3, top, 0.3], { turn: -0.1 }, () => stage.group(() => {
        stage.box([0.5, 0.022, 0.16], { color: "#E8E4DA" });
        stage.at([0, 0.022, 0], () => { for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) stage.at([-0.213 + c * 0.0426, 0, -0.055 + r * 0.037], () => stage.box([0.034, 0.012, 0.028], { color: (r * 11 + c) % 9 === 0 ? "#F28FA0" : (r + c) % 7 === 0 ? "#8FD3C8" : "#FBF7EE" })); });
      }));
      stage.at([0.68, top, 0.33], { turn: 0.3 }, () => stage.ball([0.036, 0.022, 0.058], { color: "#FBF7EE" }));
      // 스탠드
      stage.at([-0.62, top, 0.02], () => stage.group(() => {
        stage.lathe([[0, 0], [0.1, 0], [0.1, 0.02], [0.02, 0.035], [0, 0.035]], { color: "#D9594C" });
        stage.tube([[0, 0.03, 0], [-0.05, 0.3, 0]], 0.012, { color: "#E9C46A" });
        stage.tube([[-0.05, 0.3, 0], [0.08, 0.56, 0.1]], 0.012, { color: "#E9C46A" });
        stage.at([0.1, 0.56, 0.16], { tilt: 0.5 }, () => { stage.lathe([[0.15, -0.09], [0.06, 0.05], [0.03, 0.09], [0, 0.09]], { color: "#D9594C" }); stage.at([0, -0.05, 0], () => stage.ball([0.05, 0.05, 0.05], { color: "#FFF0B8", glow: 1.1 })); });
      }));
      // 책과 노트, 컵
      stage.at([-0.98, top, 0.24], () => [["#2F6F8F", 0.05], ["#E8A13C", 0.035], ["#D9594C", 0.055], ["#F0E3C4", 0.03]].reduce((y, [color, h], i) => { stage.at([0, y, 0], { turn: [0.1, -0.12, 0.22, -0.05][i] }, () => stage.box([0.25, h, 0.19], { color, sides: { 0: { color: "#F6ECD6", paint: (u, v) => v < 0.007 || v > h - 0.007 ? { id: 1, color } : { id: 0, color: "#F6ECD6" } } } })); return y + h; }, 0));
      stage.at([-0.2, top, 0.34], { turn: 0.18 }, () => stage.group(() => { [-1, 1].forEach((side) => stage.at([side * 0.092, 0, 0], () => stage.sheet((u, v) => [(u - 0.5) * 0.184, 0.012 + Math.sin(u * Math.PI) * 0.016 * 1, (v - 0.5) * 0.25], 8, 3, { color: "#FBF5E6", paint: (u, v) => { const row = Math.floor(v * 9); return u > 0.14 && u < 0.84 && v * 9 - row > 0.42 && v * 9 - row < 0.56 && row > 0 && row < 8 ? { id: 0, ink: true } : { id: 0 }; } }))); }));
      stage.at([-0.02, top + 0.02, 0.38], { turn: 0.9 }, () => stage.at([0, 0.012, 0], { tilt: Math.PI / 2 }, () => stage.cyl(0.007, 0.16, { color: "#E8A13C" }, { sides: 6 })));
      stage.at([0.92, top, 0.2], { turn: -0.6 }, () => mug(stage, "#E9C46A", { radius: 0.055, height: 0.115 }));
      // 창턱의 화분과 고양이
      const sill = low - 0.005;
      stage.at([-0.62, sill, -0.24], () => { pot(stage, 0.085, 0.14, "#D98058"); stage.at([0, 0.13, 0], () => plant(stage, random, { count: 13, length: 0.3, wide: 0.1, colors: GREENS, rise: [0.35, 1.35], bend: 0.8 })); });
      stage.at([0.14, sill, -0.24], { turn: 0.35 }, () => sittingCat(stage, "#E79A4F", { belly: "#FBE7C6", look: 0.3 }));
      stage.at([0.76, sill, -0.24], () => { pot(stage, 0.06, 0.1, "#8DB9A8"); stage.at([0, 0.09, 0], () => { for (let i = 0; i < 9; i++) stage.at([0, 0, 0], { turn: i * 2.4, tilt: -0.9 - i * 0.06 }, () => leaf(stage, 0.19, 0.045, GREENS[i % 4], { bend: 0.5 })); }); });
      // 벽 선반
      stage.at([1.62, 1.72, -0.24], () => { stage.box([0.86, 0.035, 0.26], { color: "#C08A56" }); stage.at([-0.4, 0.035, 0], () => bookRow(stage, random, 0.5, 0.27, BOOKS)); stage.at([0.26, 0.035, 0], () => { pot(stage, 0.07, 0.11, "#E9DCC3"); stage.at([0, 0.1, 0.03], () => { for (let i = 0; i < 5; i++) stage.at([Math.sin(i * 1.3) * 0.06, 0, 0.04 + Math.cos(i * 1.3) * 0.03], () => vine(stage, random, random.range(0.3, 0.62), GREENS, 0.062)); }); }); });
      stage.at([0, 0, 1.2], () => stage.box([9, 0.001, 6], { color: "#8E6E78", paint: planks(["#8E6E78", "#7F6170", "#9C7B80"], 0.34, 1.7) }));
      // 의자
      stage.at([0.28, 0, 1.02], { turn: 0.42 }, () => stage.group(() => {
        stage.at([0, 0.44, 0], () => stage.lathe([[0, 0], [0.24, 0], [0.27, 0.03], [0.27, 0.07], [0.22, 0.1], [0, 0.1]], { color: "#8DB9A8" }));
        stage.at([0, 0.52, 0.2], { tilt: 0.12 }, () => stage.sheet((u, v) => [(u - 0.5) * 0.46 * (1 - 0.25 * (v * 2 - 1) ** 2), v * 0.42, -Math.sin(u * Math.PI) * -0.05], 16, 10, { color: "#5E9C8C" }));
      }));
    },
    engrave: { limit: 30 }
  },
  {
    title: "골목 라멘집",
    category: "방과 가게",
    set: "night",
    view: {
      eye: [-2.5, 1.75, 5.4], target: [0.12, 1.5, 0], fov: 39,
      ambient: ["#7F88D8", 0.5],
      lamps: [{ at: [0, 1.75, 0.1], color: "#FFC67A", power: 1.5, reach: 1.1 }, { at: [-1.05, 1.95, 1.0], color: "#FF9A62", power: 0.7, reach: 0.7 }, { at: [1.05, 1.95, 1.0], color: "#FF9A62", power: 0.7, reach: 0.7 }],
      steps: [0.36, 0.56, 0.9, 1.4]
    },
    draw(stage) {
      const random = createRandom(5);
      const wood = { color: "#A8683F" };
      // 바닥과 뒷골목
      stage.at([0, 0, 0], () => stage.box([16, 0.001, 14], { color: "#6E6A8C", paint: (u, v) => { const row = Math.floor(v / 0.42); const at = Math.floor(u / 0.62 + (row % 2) * 0.5); return { id: `${at},${row}`, color: ["#6E6A8C", "#7A7699", "#625E80"][Math.abs(at * 3 + row * 5) % 3] }; } }));
      const house = (x, w, h, z, color, lit) => stage.at([x, 0, z], () => stage.group(() => {
        stage.box([w, h, 1], { color, paint: (u, v) => v < 0.9 ? { id: "low", color: "#4B4672" } : undefined });
        for (let y = 1.3; y < h - 0.7; y += 1.05) for (let k = 0; k < Math.floor(w / 0.75); k++) stage.at([-w / 2 + 0.5 + k * 0.75, y, 0.5], () => { stage.box([0.46, 0.66, 0.03], { color: random() < lit ? "#FFD27A" : "#4D5AA0", glow: 0, paint: panes([random() < lit ? "#FFD27A" : "#59669F"], 0.23, 0.33, 0.012) }); stage.at([0, -0.06, 0.02], () => stage.box([0.54, 0.05, 0.1], { color: "#8A7FB4" })); });
      }));
      house(-3.1, 2.3, 5.2, -2.6, "#5B5590", 0.35); house(-0.7, 2.3, 6.4, -2.9, "#6B5E9C", 0.45); house(1.75, 2.4, 4.6, -2.5, "#524E88", 0.4); house(4.2, 2.4, 6, -2.7, "#6B5E9C", 0.4);
      // 간판
      [[-2.35, 2.9, "#E0584F"], [0.95, 3.35, "#2FA79B"], [2.75, 3.0, "#F2A93B"]].forEach(([x, y, color], i) => stage.at([x, y, -1.75], () => stage.group(() => { stage.box([0.42, 1.25, 0.12], { color, glow: 0.92 }); [0, 1, 2].forEach((k) => stage.at([0, 0.16 + k * 0.36, 0.061], () => { stage.wire([[-0.1, 0.24, 0], [0.1, 0.24, 0]], 5); stage.wire([[0, 0.28, 0], [0, 0.02, 0]], 5); stage.wire(i % 2 ? [[-0.12, 0.1, 0], [0.12, 0.1, 0]] : [[-0.12, 0.03, 0], [0, 0.16, 0], [0.12, 0.03, 0]], 5); })); })));
      // 포장마차
      stage.group(() => {
        [[-1.35, 0.72], [1.35, 0.72], [-1.35, -0.75], [1.35, -0.75]].forEach(([x, z]) => stage.at([x, 0, z], () => stage.box([0.09, 2.4, 0.09], wood)));
        stage.at([0, 0, 0.62], () => { stage.box([2.7, 0.92, 0.12], { color: "#8E5433", paint: planks(["#8E5433", "#9C6040", "#824B2C"], 0.18, 9, true) }); stage.at([0, 0.92, 0.1], () => stage.box([2.86, 0.06, 0.5], { color: "#C98B55" })); });
        stage.at([0, 0, -0.78], () => stage.box([2.7, 2.3, 0.06], { color: "#B97A4A", paint: planks(["#B97A4A", "#C68857", "#AC6E40"], 0.2, 9, true) }));
        [1.18, 1.56].forEach((y) => stage.at([0, y, -0.62], () => stage.box([2.5, 0.035, 0.26], { color: "#D59A62" })));
        for (let i = 0; i < 9; i++) stage.at([-1.1 + i * 0.27, 1.215, -0.6], () => stage.group(() => [0, 1, 2].forEach((k) => stage.at([0, k * 0.045, 0], () => stage.lathe([[0.045, 0], [0.1, 0.07], [0.092, 0.07], [0.04, 0.015]], { color: ["#F5EBD8", "#5C8FB8", "#E0584F"][i % 3] }, { sides: 24 })))));
        for (let i = 0; i < 12; i++) stage.at([-1.12 + i * 0.2, 1.595, -0.6], () => stage.lathe([[0, 0], [0.042, 0], [0.042, 0.16], [0.016, 0.22], [0.016, 0.29], [0, 0.29]], { color: ["#5E9C6B", "#C9793F", "#7FB6C9", "#D9594C"][(i * 3) % 4], paint: (u, v) => v > 0.05 && v < 0.13 ? { id: 1, color: "#F5EBD8" } : undefined }, { sides: 20 }));
        // 지붕
        [1, -1].forEach((side) => stage.at([0, 2.42, side * 0.02], () => stage.sheet((u, v) => [(u - 0.5) * 3.3, 0.5 - v * 0.55, side * v * 1.2], 2, 2, { color: "#B4443E", paint: (u, v) => { const row = Math.floor(v * 6); const at = Math.floor(u * 15 + (row % 2) * 0.5); return { id: `${at},${row}`, color: ["#B4443E", "#C24F46", "#A43B38"][Math.abs(at + row * 2) % 3] }; } })));
        stage.at([-1.68, 2.92, 0], { roll: -Math.PI / 2 }, () => stage.cyl(0.07, 3.36, { color: "#7E2F33" }));
      });
      // 포렴
      for (let i = 0; i < 5; i++) stage.sheet((u, v) => [-1.3 + i * 0.52 + u * 0.5, 2.36 - v * 0.52, 0.8 + Math.sin(u * 5 + i) * 0.03 * v + v * 0.04], 14, 4, { color: "#D9473F", paint: (u, v) => { const [x, y] = [u - 0.5, (v - 0.55) * 1.04]; const r = Math.hypot(x, y); return r < 0.3 ? { id: 1, color: "#FFF1D6", ink: i % 2 ? Math.abs(x) < 0.03 && Math.abs(y) < 0.2 || Math.abs(y) < 0.03 && Math.abs(x) < 0.18 : Math.abs(r - 0.16) < 0.026 } : v < 0.09 ? { id: 2, color: "#8E2B33" } : undefined; } });
      stage.at([-1.45, 2.38, 0.79], { roll: -Math.PI / 2 }, () => stage.cyl(0.022, 2.9, { color: "#5A3423" }));
      // 등불
      [[-1.62, 2.32], [1.62, 2.32]].forEach(([x, y]) => stage.at([x, y, 0.95], () => stage.group(() => {
        stage.wire([[0, 0, 0], [0, 0.35, -0.1]], 2);
        stage.lathe([[0, -0.72], [0.1, -0.72], [0.1, -0.67], [0.17, -0.62], [0.235, -0.5], [0.255, -0.36], [0.235, -0.22], [0.17, -0.1], [0.1, -0.05], [0.1, 0], [0, 0]], { color: "#FF7A4E", glow: 0.95, paint: (u, v) => v > -0.05 || v < -0.67 ? { id: "cap", color: "#3A2530" } : Math.abs(Math.abs(u > Math.PI ? u - TAU : u) - 0.0) < 0.42 && v < -0.2 && v > -0.52 ? { id: "sign", color: "#FFF1D6" } : { id: Math.floor((v + 0.67) / 0.089), color: Math.floor((v + 0.67) / 0.089) % 2 ? "#FF7A4E" : "#F2603F" } });
      })));
      // 상 위의 그릇
      [[-0.85, 0], [0.05, 1], [0.92, 2]].forEach(([x]) => stage.at([x, 0.98, 0.78], () => stage.group(() => {
        stage.lathe([[0, 0], [0.07, 0], [0.07, 0.02], [0.15, 0.1], [0.165, 0.125], [0.15, 0.125], [0.142, 0.105]], { color: "#F7EEDD", paint: (u, v) => v > 0.08 && v < 0.11 ? { id: 1, color: "#D9473F" } : undefined });
        stage.at([0, 0.105, 0], () => stage.lathe([[0.143, 0], [0, 0.001]], { color: "#E9A24C" }));
        stage.at([0.05, 0.105, 0.03], () => stage.ball([0.036, 0.016, 0.03], { color: "#FFF6E2" })); stage.at([-0.05, 0.1, 0.04], () => stage.ball([0.05, 0.02, 0.036], { color: "#C77A55" })); stage.at([-0.02, 0.1, -0.07], { tilt: -0.4 }, () => stage.box([0.1, 0.1, 0.006], { color: "#2F4A3E" }));
        stage.wire([[0.1, 0.15, 0.02], [0.32, 0.17, 0.1]], 3); stage.wire([[0.1, 0.15, 0.05], [0.32, 0.17, 0.13]], 3);
      })));
      stage.at([0.5, 0.98, 0.7], () => { stage.cyl(0.04, 0.12, { color: "#5C8FB8" }); for (let i = 0; i < 6; i++) stage.wire([[0, 0.1, 0], [Math.sin(i) * 0.05, 0.26, Math.cos(i) * 0.04]], 2.4); });
      stage.at([-0.4, 0.98, 0.72], () => stage.lathe([[0, 0], [0.035, 0], [0.035, 0.1], [0.012, 0.14], [0.012, 0.17], [0, 0.17]], { color: "#7A2F2A" }));
      // 의자
      [-0.95, 0, 0.95].forEach((x, i) => stage.at([x, 0, 1.55 + (i % 2) * 0.12], () => stage.group(() => { stage.at([0, 0.62, 0], () => stage.lathe([[0, 0], [0.19, 0], [0.2, 0.03], [0.2, 0.07], [0.17, 0.09], [0, 0.09]], { color: "#D9473F" })); [0.4, 1.97, 3.54, 5.1].forEach((a) => stage.tube([[Math.sin(a) * 0.13, 0.62, Math.cos(a) * 0.13], [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2]], 0.02, { color: "#6B3F2A" }, { sides: 8 })); stage.at([0, 0.24, 0], () => stage.lathe([[0.165, 0], [0.18, 0], [0.18, 0.025], [0.165, 0.025]], { color: "#6B3F2A" })); })));
      // 전봇대와 줄
      stage.at([-2.75, 0, -0.6], () => { stage.cyl(0.11, 7, { color: "#8A86A8" }, { top: 0.09 }); stage.at([0, 3.5, 0.1], () => stage.box([0.9, 0.07, 0.07], { color: "#6E6A8C" })); });
      [[-0.4, 3.57], [0.4, 3.57], [0, 3.9]].forEach(([x, y], i) => { stage.wire(Array.from({ length: 24 }, (_, k) => { const t = k / 23; return [-2.75 + x + t * 7, y + 0.5 * t - Math.sin(t * Math.PI) * 0.55, -0.5 - i * 0.12]; }), 2.4); stage.wire(Array.from({ length: 12 }, (_, k) => { const t = k / 11; return [-2.75 + x - t * 3, y + 0.8 * t - Math.sin(t * Math.PI) * 0.3, -0.5 + t]; }), 2.4); });
    },
    engrave: { limit: 30 }
  },
  {
    title: "오후의 레코드",
    category: "방과 가게",
    set: "autumn",
    view: {
      eye: [-0.62, 1.12, 1.12], target: [0.04, 0.02, 0.02], fov: 42,
      ambient: ["#B9A8D8", 0.46],
      sun: { from: [-0.9, 1.15, -0.55], color: "#FFE0AE", power: 0.95, reach: 2.2, center: [0, 0, 0] },
      steps: [0.6, 1.05]
    },
    draw(stage) {
      const random = createRandom(23);
      stage.box([5, 0.001, 5], { color: "#B9794C", paint: planks(["#B9794C", "#C68A5B", "#AC6D43", "#D09A6B"], 0.19, 1.5) });
      // 창살과 잎의 그림자를 드리운다 (화면 밖)
      stage.at([-1.6, 1.05, -1.0], { turn: 1.02 }, () => { for (let i = -3; i < 4; i++) stage.at([i * 0.36, 0, 0], () => stage.box([0.05, 1.9, 0.02], { color: "#FFFFFF" })); [0.2, 0.72, 1.24].forEach((y) => stage.at([0, y, 0], () => stage.box([2.6, 0.05, 0.02], { color: "#FFFFFF" }))); });
      // 턴테이블
      stage.at([-0.06, 0, 0.0], { turn: 0.2 }, () => {
        stage.group(() => {
          stage.box([0.62, 0.085, 0.47], { color: "#6F3E2C", sides: { 4: { color: "#8A5038" } } });
          stage.at([-0.075, 0.085, 0], () => stage.lathe([[0, 0], [0.205, 0], [0.205, 0.019], [0, 0.019]], { color: "#D8D2C6" }));
        });
      });
      const at = (() => { const turn = 0.2; const [x, z] = [-0.075, 0]; return [-0.06 + x * Math.cos(turn) + z * Math.sin(turn), 0.105, -x * Math.sin(turn) + z * Math.cos(turn)]; })();
      stage.at(at, () => {
        stage.lathe([[0.198, 0], [0, 0.0001]], { color: "#2B2A3A", steps: [0.8], paint: (u, v, [x, , z]) => {
          const [dx, dz] = [x - at[0], z - at[2]];
          const r = Math.hypot(dx, dz);
          if (r < 0.006) return { id: "pin", color: "#F5EBD8" };
          if (r < 0.034) return { id: "in", color: "#F2A93B" };
          if (r < 0.066) return { id: "label" + (dx > 0 ? 1 : 0), color: dx > 0 ? "#D9594C" : "#E87A5D" };
          const ring = Math.floor((r - 0.066) / 0.019);
          // 홈에 비친 빛이 두 갈래로 번쩍인다.
          const angle = Math.atan2(dz, dx);
          const shine = Math.abs(Math.sin(angle - 0.75)) < 0.2 + ring * 0.006;
          return { id: `${ring},${shine ? Math.sign(Math.cos(angle - 0.75)) : 0}`, color: shine ? ["#7D7BA8", "#8F8DBA"][ring % 2] : ["#2B2A3A", "#393850"][ring % 2] };
        } }, { sides: 72 });
        stage.at([0, 0.0005, 0], () => stage.lathe([[0.006, 0], [0.006, 0.014], [0, 0.016]], { color: "#F5EBD8" }));
      });
      stage.at([-0.06, 0.085, 0], { turn: 0.2 }, () => stage.group(() => {
        stage.at([0.215, 0, -0.14], () => { stage.lathe([[0, 0], [0.05, 0], [0.05, 0.02], [0.028, 0.03], [0.028, 0.055], [0, 0.055]], { color: "#C9C3B8" }); stage.tube([[0, 0.05, -0.07], [0, 0.052, 0], [0.0, 0.05, 0.12], [-0.03, 0.046, 0.21], [-0.085, 0.04, 0.265]], 0.007, { color: "#EFEAE0" }, { sides: 10 }); stage.at([0, 0.05, -0.07], { tilt: Math.PI / 2 }, () => stage.at([0, -0.02, 0], () => stage.cyl(0.022, 0.04, { color: "#8D8899" }))); stage.at([-0.095, 0.03, 0.275], { turn: 0.95 }, () => stage.box([0.026, 0.02, 0.055], { color: "#D9594C" })); });
        [[0.235, 0.12], [0.235, 0.175]].forEach(([x, z], i) => stage.at([x, 0, z], () => stage.cyl(0.02, 0.018, { color: i ? "#E9C46A" : "#C9C3B8" })));
        stage.at([-0.27, 0, 0.19], () => stage.cyl(0.02, 0.012, { color: "#D9594C" }));
      }));
      // 음반 표지. 위에서 본 그림이 저마다 다르다.
      const sleeve = (place, turn, back, art, lift = 0) => stage.at(place, { turn }, () => stage.at([0, lift, 0], () => stage.box([0.34, 0.008, 0.34], { color: back, sides: { 4: { paint: (u, v) => art(u / 0.34, v / 0.34) } } })));
      sleeve([-0.55, 0, 0.3], 0.5, "#F2A93B", (u, v) => { const r = Math.hypot(u - 0.5, v - 0.42); return r < 0.13 ? { id: 0, color: "#FFF0C9" } : r < 0.42 ? { id: 1 + Math.floor((r - 0.13) / 0.075), color: ["#F2704B", "#E0584F", "#B8434E", "#7C3560"][Math.floor((r - 0.13) / 0.075)] } : v < 0.42 ? { id: 9, color: "#F7C56B" } : { id: 8, color: "#2F6F8F" }; });
      sleeve([-0.62, 0.008, 0.02], -0.22, "#24476B", (u, v) => { const wave = Math.floor((v + Math.sin(u * 7) * 0.05) * 8); return { id: wave, color: ["#24476B", "#2F6F8F", "#4FA3A5", "#8FD0BE", "#F5EBD8", "#F2A93B", "#E0584F", "#B8434E", "#7C3560"][Math.max(0, Math.min(8, wave))] }; });
      sleeve([0.55, 0, -0.42], 0.35, "#D9594C", (u, v) => { const [a, b] = [Math.floor(u * 4), Math.floor(v * 4)]; const [x, y] = [u * 4 - a, v * 4 - b]; const inside = Math.hypot(x - ((a + b) % 2), y - (a % 2)) < 0.96; return { id: `${a},${b},${inside}`, color: inside ? ["#F5EBD8", "#F2A93B", "#D9594C"][(a + b * 2) % 3] : ["#24476B", "#4FA3A5"][(a + b) % 2] }; });
      sleeve([0.3, 0.008, -0.55], -0.3, "#F5EBD8", (u, v) => { const [x, y] = [u - 0.5, v - 0.5]; const petal = Math.hypot(x, y) < 0.18 + 0.16 * Math.abs(Math.cos(Math.atan2(y, x) * 4)); const r = Math.hypot(x, y); return r < 0.1 ? { id: 1, color: "#F2A93B" } : petal ? { id: 2, color: "#E98BA0" } : { id: 3, color: "#F5EBD8" }; });
      // 헤드폰
      stage.at([0.5, 0, 0.3], { turn: -0.5 }, () => stage.group(() => {
        stage.tube(Array.from({ length: 21 }, (_, i) => { const a = Math.PI * i / 20; return [Math.cos(a) * 0.115, 0.03 + Math.sin(a) * 0.012, -Math.sin(a) * 0.17]; }), (t) => [0.017, 0.012 + Math.sin(t * Math.PI) * 0.006], { color: "#E9DCC3" }, { sides: 12 });
        [-1, 1].forEach((side) => stage.at([side * 0.115, 0.0, 0.025], { turn: side * 0.25 }, () => { stage.lathe([[0, 0], [0.064, 0], [0.07, 0.014], [0.066, 0.034], [0.05, 0.04], [0, 0.04]], { color: "#2F6F8F" }); stage.at([0, 0.04, 0], () => stage.lathe([[0.036, 0], [0.03, 0.008], [0, 0.009]], { color: "#F2A93B" })); }));
        stage.wire(Array.from({ length: 40 }, (_, i) => { const t = i / 39; return [0.115 - t * 0.5 + Math.sin(t * 9) * 0.05, 0.006, 0.09 + t * 0.35 + Math.cos(t * 7) * 0.04]; }), 5);
      }));
      // 커피와 과자
      stage.at([0.45, 0, -0.08], { turn: 0.7 }, () => { stage.lathe([[0, 0], [0.05, 0], [0.095, 0.014], [0.09, 0.018], [0.045, 0.006], [0, 0.006]], { color: "#F5EBD8" }); stage.at([0, 0.006, 0], () => mug(stage, "#4FA3A5", { radius: 0.05, height: 0.075 })); });
      stage.at([-0.2, 0, 0.45], () => { stage.lathe([[0, 0], [0.06, 0], [0.1, 0.012], [0.095, 0.017], [0, 0.006]], { color: "#8FD0BE" }); [[0.02, 0.01, 0.4], [-0.035, 0.03, 1.4]].forEach(([x, z, a], i) => stage.at([x, 0.012 + i * 0.012, z], { turn: a }, () => stage.lathe([[0, 0], [0.04, 0], [0.043, 0.008], [0.036, 0.016], [0, 0.018]], { color: "#D79A5B" }))); });
      // 모서리로 들어온 잎
      stage.at([-0.78, 0.22, -0.52], () => plant(stage, random, { count: 9, length: 0.52, wide: 0.2, colors: GREENS, rise: [0.1, 0.8], bend: 0.7 }));
      stage.at([0.92, 0.16, 0.62], () => plant(stage, random, { count: 9, length: 0.46, wide: 0.16, colors: GREENS, rise: [0.1, 0.8], bend: 0.7 }));
    },
    engrave: { limit: 30 }
  },
  {
    title: "다락이 있는 방",
    category: "방과 가게",
    set: "candy",
    view: {
      eye: [9, 8.4, 9], target: [0, 1.5, 0], ortho: 6.2,
      ambient: ["#C9BEF0", 0.58],
      sun: { from: [0.25, 1, 0.62], color: "#FFEAC6", power: 0.5, reach: 5, center: [0, 1.4, 0] },
      steps: [0.68, 0.95],
      sky: (x, y) => { const far = Math.hypot(x - 0.5, (y - 0.5) * 1.34); const k = Math.floor((far - 0.3) / 0.13); return { id: Math.max(0, k), color: ["#F7D9B8", "#F5CBB4", "#EDB9B8", "#DCA8C0", "#C49AC8"][Math.max(0, Math.min(4, k))] }; }
    },
    draw(stage) {
      const random = createRandom(12);
      const [s, tall] = [1.55, 3.5];
      // 바닥과 두 벽
      stage.at([0, -0.14, 0], () => stage.box([s * 2 + 0.2, 0.139, s * 2 + 0.2], { color: "#8E6B8E" }));
      stage.box([s * 2, 0.001, s * 2], { color: "#D9A06E", paint: planks(["#D9A06E", "#E3B07F", "#CC9160"], 0.26, 1.3) });
      stage.at([-s - 0.05, 0, 0], () => stage.box([0.1, tall, s * 2 + 0.2], { color: "#7FA8A2", sides: { 2: { paint: (u, v) => v < 0.95 ? { id: "p" + Math.floor(u / 0.31), color: Math.floor(u / 0.31) % 2 ? "#F3E6CE" : "#E9D8BA" } : v < 1.02 ? { id: "rail", color: "#C98B5A" } : undefined } } }));
      stage.at([0, 0, -s - 0.05], () => stage.box([s * 2 + 0.2, tall, 0.1], { color: "#8FB8AE", sides: { 0: { paint: (u, v) => v < 0.95 ? { id: "p" + Math.floor(u / 0.31), color: Math.floor(u / 0.31) % 2 ? "#F3E6CE" : "#E9D8BA" } : v < 1.02 ? { id: "rail", color: "#C98B5A" } : undefined } } }));
      // 다락과 침대
      stage.group(() => {
        stage.at([0, 1.95, -0.98], () => stage.box([s * 2, 0.1, 1.14], { color: "#C98B5A" }));
        [-s + 0.08, s - 0.08].forEach((x) => stage.at([x, 0, -0.47], () => stage.box([0.1, 1.95, 0.1], { color: "#B5774A" })));
        stage.at([0, 2.36, -0.43], () => stage.box([s * 2, 0.05, 0.05], { color: "#B5774A" })); for (let i = 0; i < 13; i++) if (i < 9 || i > 10) stage.at([-s + 0.08 + i * 0.246, 2.05, -0.43], () => stage.box([0.035, 0.33, 0.035], { color: "#B5774A" }));
      });
      stage.at([-0.45, 2.05, -1.02], () => stage.group(() => { stage.box([1.95, 0.17, 0.88], { color: "#FBF1E0" }); stage.at([0.28, 0.17, 0], () => stage.sheet((u, v) => [(u - 0.5) * 1.42, 0.09 + 0.02 * Math.sin(u * 9 + v * 4) - (Math.abs(v - 0.5) > 0.44 ? 0.12 : 0), (v - 0.5) * 0.94], 30, 16, { color: "#E8785A", paint: (u, v) => { const [a, b] = [Math.floor(u * 6), Math.floor(v * 4)]; const inside = Math.abs(u * 6 % 1 - 0.5) + Math.abs(v * 4 % 1 - 0.5) < 0.36; return { id: `${a},${b},${inside}`, color: inside ? "#FFF0CC" : (a + b) % 2 ? "#E8785A" : "#F2A65A" }; } })); [-0.2, 0.2].forEach((z) => stage.at([-0.72, 0.24, z], () => stage.ball([0.17, 0.09, 0.2], { color: "#BFD9E8" }))); }));
      // 사다리
      stage.at([0.98, 0, -0.2], { tilt: -0.13 }, () => stage.group(() => { [-0.17, 0.17].forEach((x) => stage.at([x, 0, 0], () => stage.box([0.05, 2.5, 0.05], { color: "#E3B07F" }))); for (let i = 1; i < 9; i++) stage.at([0, i * 0.265, 0], () => stage.box([0.34, 0.04, 0.05], { color: "#E3B07F" })); }));
      // 다락 밑의 책상
      stage.at([-0.55, 0, -1.2], () => stage.group(() => {
        stage.at([0, 0.72, 0], () => stage.box([1.5, 0.05, 0.6], { color: "#F3E6CE" })); [[-0.7, -0.25], [0.7, -0.25], [-0.7, 0.25], [0.7, 0.25]].forEach(([x, z]) => stage.at([x, 0, z], () => stage.box([0.05, 0.72, 0.05], { color: "#B5774A" })));
        stage.at([0.05, 0.77, -0.1], () => { stage.box([0.26, 0.02, 0.16], { color: "#5A5A86" }); stage.at([0, 0.1, 0], () => stage.box([0.7, 0.42, 0.05], { color: "#3D3F6E", sides: { 0: { color: "#7FD0D8", glow: 0.95, paint: (u, v) => u < 0.03 || u > 0.67 || v < 0.03 || v > 0.39 ? { id: "b", color: "#3D3F6E" } : v < 0.13 + Math.sin(u * 14) * 0.03 ? { id: "h", color: "#F2A65A" } : Math.hypot(u - 0.5, v - 0.28) < 0.06 ? { id: "s", color: "#FFF0CC" } : { id: "k", color: "#7FD0D8" } } } })); });
        stage.at([0.02, 0.77, 0.17], () => stage.box([0.46, 0.02, 0.14], { color: "#FFF6E4", sides: { 4: { paint: tiles(["#FFF6E4", "#D9CFE8"], 0.0575) } } })); stage.at([-0.55, 0.77, 0.08], () => mug(stage, "#E8785A", { radius: 0.05, height: 0.1 })); stage.at([0.6, 0.77, -0.08], () => { pot(stage, 0.07, 0.11, "#F2C36B"); stage.at([0, 0.1, 0], () => plant(stage, random, { count: 9, length: 0.22, wide: 0.09, colors: GREENS })); });
      }));
      stage.at([-0.45, 0, -0.55], { turn: 0.4 }, () => stage.group(() => { stage.at([0, 0.44, 0], () => stage.lathe([[0, 0], [0.2, 0], [0.22, 0.04], [0.2, 0.09], [0, 0.1]], { color: "#8C6BC0" })); stage.cyl(0.03, 0.44, { color: "#5A5A86" }); for (let k = 0; k < 5; k++) stage.tube([[0, 0.07, 0], [Math.sin(k * 1.257) * 0.21, 0.03, Math.cos(k * 1.257) * 0.21]], 0.022, { color: "#5A5A86" }, { sides: 6 }); }));
      // 왼쪽 벽: 창과 선반
      stage.at([-s, 1.22, 0.42], { turn: Math.PI / 2 }, () => stage.group(() => { stage.box([1.16, 1.3, 0.07], { color: "#FFF6E4" }); stage.at([0, 0.07, 0.071], () => stage.plate([[-0.5, 0], [0.5, 0], [0.5, 1.16], [-0.5, 1.16]], 0, { color: "#8FD0E8", glow: 1, paint: (u, v) => { const bar = Math.abs(u) < 0.022 || Math.abs(v - 0.62) < 0.022; const cell = `${u > 0},${v > 0.62}`; if (bar) return { id: "bar", color: "#FFF6E4" }; if (Math.hypot(u - 0.25, v - 0.9) < 0.12) return { id: "sun", color: "#FFF0CC" }; if (v < 0.22 + 0.1 * Math.sin(u * 5 + 1)) return { id: "h1" + cell, color: "#6FAE7E" }; if (v < 0.42 + 0.12 * Math.sin(u * 4 - 1)) return { id: "h2" + cell, color: "#8CC49A" }; return { id: "sky" + cell, color: "#A5DCEC" }; } })); stage.at([0, -0.05, 0.06], () => stage.box([1.32, 0.06, 0.24], { color: "#FFF6E4" })); }));
      stage.at([-s + 0.17, 1.24, 0.1], () => { pot(stage, 0.07, 0.13, "#D98058"); stage.at([0, 0.11, 0], () => plant(stage, random, { count: 9, length: 0.24, wide: 0.1, colors: GREENS })); }); stage.at([-s + 0.17, 1.24, 0.78], { turn: 1.2 }, () => sittingCat(stage, "#F0A24E", { belly: "#FFF0D8" }));
      stage.at([-s + 0.12, 2.72, 0.42], () => { stage.box([0.24, 0.045, 1.3], { color: "#C98B5A" }); stage.at([0, 0.045, 0.6], { turn: Math.PI / 2 }, () => bookRow(stage, random, 0.72, 0.3, BOOKS, 0.2)); stage.at([0, 0.045, -0.36], () => { pot(stage, 0.09, 0.14, "#F3E6CE"); for (let i = 0; i < 3; i++) stage.at([0.06, 0.12, (i - 1) * 0.07], { turn: 1.2 + i * 0.15 }, () => vine(stage, random, random.range(0.35, 0.6), GREENS, 0.17)); }); });
      // 소파, 깔개, 탁자
      stage.at([0.15, 0.002, 0.62], () => stage.lathe([[0.92, 0], [0, 0.002]], { color: "#F2C36B", paint: (u, v, [x, , z]) => { const r = Math.hypot(x - 0.15, z - 0.62); const k = Math.floor(r / 0.155); const at = Math.floor(u / TAU * 16); return k % 2 ? { id: k, color: ["#E8785A", "#FFF0CC"][k >> 1 & 1] } : { id: `${k},${k > 1 ? at : 0}`, color: at % 2 && k > 1 ? "#F2C36B" : "#4FA3A5" }; } }, { sides: 60 }));
      stage.at([-1.1, 0, 0.62], { turn: Math.PI / 2 }, () => stage.group(() => { stage.at([0, 0.1, 0], () => stage.box([1.45, 0.26, 0.7], { color: "#4F7FB8" })); stage.at([0, 0.32, -0.3], () => stage.box([1.45, 0.46, 0.18], { color: "#5B8FC8" })); [-0.72, 0.72].forEach((x) => stage.at([x, 0.1, 0], () => stage.box([0.17, 0.46, 0.72], { color: "#5B8FC8" }))); [-0.32, 0.32].forEach((x) => stage.at([x, 0.36, 0.05], () => stage.box([0.62, 0.12, 0.56], { color: "#76A8D8" }))); stage.at([-0.42, 0.62, -0.1], { tilt: -0.3, roll: 0.15 }, () => stage.ball([0.2, 0.19, 0.08], { color: "#F2C36B", paint: (u, v) => ({ id: Math.floor(v * 5), color: Math.floor(v * 5) % 2 ? "#F2C36B" : "#FFF0CC" }) })); stage.at([0.4, 0.62, -0.08], { tilt: -0.3, roll: -0.2 }, () => stage.ball([0.19, 0.18, 0.08], { color: "#E8785A" })); }));
      stage.at([0.2, 0, 0.62], () => stage.group(() => { stage.at([0, 0.32, 0], () => stage.lathe([[0, 0], [0.34, 0], [0.34, 0.05], [0, 0.05]], { color: "#E3B07F" })); [0.5, 2.6, 4.7].forEach((a) => stage.tube([[Math.sin(a) * 0.2, 0.32, Math.cos(a) * 0.2], [Math.sin(a) * 0.29, 0, Math.cos(a) * 0.29]], 0.022, { color: "#B5774A" }, { sides: 6 })); stage.at([-0.1, 0.37, 0.06], () => mug(stage, "#FFF6E4", { radius: 0.05, height: 0.09 })); stage.at([0.13, 0.37, -0.04], { turn: 0.5 }, () => { stage.box([0.24, 0.035, 0.17], { color: "#8E3B46" }); stage.at([0, 0.035, 0], { turn: 0.3 }, () => stage.box([0.2, 0.03, 0.15], { color: "#2F6F6B" })); }); }));
      // 큰 화분과 스탠드
      stage.at([1.2, 0, 1.15], () => { pot(stage, 0.2, 0.32, "#F3E6CE"); stage.at([0, 0.28, 0], () => plant(stage, random, { count: 13, length: 0.62, wide: 0.27, colors: GREENS, rise: [0.4, 1.35], bend: 0.85, stem: 0.22 })); });
      stage.at([-1.25, 0, 1.36], () => stage.group(() => { stage.lathe([[0, 0], [0.13, 0], [0.13, 0.03], [0, 0.04]], { color: "#5A5A86" }); stage.cyl(0.018, 1.42, { color: "#5A5A86" }); stage.at([0, 1.32, 0], () => stage.lathe([[0.2, 0], [0.12, 0.26]], { color: "#FFE3A0", glow: 0.98, paint: (u) => ({ id: Math.floor(u / TAU * 12), color: Math.floor(u / TAU * 12) % 2 ? "#FFE3A0" : "#FFD27A" }) })); }));
      // 뒷벽의 그림과 줄전구
      [[0.98, 1.12, 0.42, 0.56, "#F2A65A"]].forEach(([x, y, w, h, color]) => stage.at([x, y, -s], () => { stage.box([w, h, 0.03], { color: "#FFF6E4" }); stage.at([0, 0.05, 0.031], () => stage.plate([[-w * 0.4, 0], [w * 0.4, 0], [w * 0.4, h - 0.1], [-w * 0.4, h - 0.1]], 0, { color, paint: (u, v) => { const k = Math.floor(Math.hypot(u, v - 0.18) / 0.075); return { id: k, color: ["#E8785A", "#F2A65A", "#FFD27A", "#4FA3A5"][Math.min(3, k)] }; } })); }));
      const lights = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [-s + 0.12 + t * (s * 2 - 0.2), 3.3 - Math.abs(Math.sin(t * Math.PI * 2)) * 0.22, -s + 0.05]; }); stage.wire(lights, 2.4); lights.forEach(([x, y, z], i) => stage.at([x, y - 0.06, z], () => stage.ball([0.045, 0.06, 0.045], { color: ["#FFD66B", "#FF9A8B", "#8FE0D0"][i % 3], glow: 1 }, { sides: 16 })));
    },
    engrave: { limit: 34, least: 175 }
  },
  {
    title: "작약이 있는 정물",
    category: "방과 가게",
    set: "blossom",
    view: {
      eye: [-0.1, 1.02, 2.55], target: [0.0, 0.62, 0], fov: 39,
      ambient: ["#B8B4EC", 0.55],
      sun: { from: [-0.85, 0.75, 0.55], color: "#FFE7BE", power: 0.6, reach: 2.2, center: [0, 0.5, 0] },
      steps: [0.64, 0.95]
    },
    draw(stage) {
      const random = createRandom(64);
      stage.at([0, -0.5, -0.85], () => stage.plate([[-2.2, 0], [2.2, 0], [2.2, 3], [-2.2, 3]], 0, { color: "#3E6F7E", paint: (u, v) => { const k = Math.floor((u + 2.2) / 0.2); const inside = Math.abs(((u + 2.2) / 0.2 % 1) - 0.5) + Math.abs((((v + k % 2 * 0.14) / 0.28) % 1) - 0.5) < 0.3; return { id: inside ? `${k},${Math.floor((v + k % 2 * 0.14) / 0.28)}` : `s${k}`, color: inside ? "#7FB0B2" : k % 2 ? "#3E6F7E" : "#47798A" }; } }));
      // 탁자와 천
      stage.at([0, -0.06, 0], () => stage.box([3.4, 0.06, 1.35], { color: "#8A5A42", paint: planks(["#8A5A42", "#98664C", "#7C4E3A"], 0.18, 1.4) }));
      stage.at([-0.12, 0.002, 0.16], { turn: 0.18 }, () => stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 1.25, (v - 0.5) * 1.0]; const over = Math.max(0, z - 0.36); return [x, over ? -over * 1.7 : 0.004 + 0.01 * Math.abs(Math.sin(x * 9 + z * 5)), over ? 0.36 + 0.03 * Math.sin(x * 16) : z]; }, 60, 50, { color: "#F7ECD6", paint: (u, v) => { const edge = Math.min(u, 1 - u, v, 1 - v); if (edge < 0.045) return { id: "e", color: "#C2505A" }; if (edge < 0.075) return { id: "f", color: "#F7ECD6" }; if (edge < 0.095) return { id: "g", color: "#C2505A" }; return undefined; } }));
      // 화병. 푸른 무늬를 두른다.
      const vase = [[0, 0], [0.13, 0], [0.14, 0.02], [0.22, 0.14], [0.25, 0.26], [0.22, 0.38], [0.13, 0.48], [0.115, 0.53], [0.15, 0.57], [0.135, 0.575]];
      stage.at([0.02, 0, -0.12], () => stage.lathe(vase, { color: "#F6F1E6", paint: (u, v) => { if (v < 0.045) return { id: "foot", color: "#3F62A8" }; if (v > 0.5) return v > 0.535 ? { id: "lip", color: "#3F62A8" } : undefined; const n = 9; const a = u / TAU * n; const k = Math.floor(a); const [p, q] = [a - k - 0.5, (v - 0.265) / 0.13]; if (v > 0.42 && v < 0.45) return { id: "ring", color: "#3F62A8" }; if (v > 0.075 && v < 0.105) return { id: "ring2", color: "#3F62A8" }; const petal = Math.hypot(p * 1.1, q) < 0.4 + 0.24 * Math.abs(Math.cos(Math.atan2(q, p * 1.4) * 2.5)); return Math.hypot(p * 1.1, q) < 0.2 ? { id: "c" + k, color: "#F2C36B" } : petal ? { id: "p" + k, color: "#5B80C8" } : undefined; } }, { sides: 72 }));
      const flowers = [[0.02, 0.98, 0.16, 0.27, 0.95, 0.0, 0], [-0.36, 0.86, 0.1, 0.24, 1.0, -0.65, 1], [0.38, 0.88, 0.08, 0.24, 1.0, 0.65, 2], [-0.2, 1.24, -0.05, 0.22, 0.6, -0.4, 2], [0.26, 1.26, -0.05, 0.22, 0.6, 0.45, 1], [-0.17, 0.68, 0.24, 0.18, 1.35, -0.3, 2], [0.22, 0.67, 0.24, 0.18, 1.35, 0.35, 0], [-0.55, 1.13, -0.12, 0.18, 0.7, -0.9, 0], [0.58, 1.14, -0.14, 0.17, 0.7, 0.9, 0]];
      const tones = [["#F27F98", "#F99FB2", "#FFC4CE"], ["#FFF1DE", "#FFDCD0", "#FBC3C0"], ["#D8506C", "#E8728A", "#F598A8"]];
      flowers.forEach(([x, y, z, r, tilt, turn, tone]) => { stage.wire([[0.02, 0.55, -0.12], [x * 0.5, 0.5 + (y - 0.5) * 0.55, z * 0.4 - 0.08], [x, y - 0.02, z]], 4); stage.at([x, y, z], { turn, tilt }, () => stage.group(() => blossom(stage, random, [[9, r, r * 0.76, 0.1], [8, r * 0.86, r * 0.66, 0.4], [7, r * 0.7, r * 0.55, 0.7], [5, r * 0.5, r * 0.44, 1.0]], tones[tone]))); });
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; const [x, y] = [Math.cos(a) * 0.34 + 0.02, 0.92 + Math.sin(a) * 0.34]; stage.at([x, y, -0.14 + (i % 3) * 0.04], { roll: a, turn: 0 }, () => stage.at([0, 0, 0], { turn: Math.PI / 2, roll: 0.3 * (i % 2 ? 1 : -1) }, () => leaf(stage, random.range(0.32, 0.5), 0.15, random.pick(["#4F8F62", "#3A7756", "#6BAA6E", "#2F6550"]), { bend: random.range(-0.3, 0.5), fold: 0.3 }))); }
      // 배와 자두, 촛대, 책
      const pear = (x, z, r, color, roll = 0) => stage.at([x, 0.006, z], { roll }, () => stage.group(() => { stage.lathe([[0, 0], [r * 0.6, 0.0], [r * 0.95, r * 0.4], [r, r * 0.8], [r * 0.82, r * 1.35], [r * 0.5, r * 1.85], [r * 0.36, r * 2.2], [r * 0.15, r * 2.35], [0, r * 2.36]], { color }); stage.tube([[0, r * 2.3, 0], [r * 0.12, r * 2.75, 0]], r * 0.07, { color: "#6B4630" }, { sides: 6 }); stage.at([r * 0.1, r * 2.6, 0], { turn: 1.2, tilt: -0.3 }, () => leaf(stage, r * 0.9, r * 0.45, "#5B9A62")); }));
      pear(0.52, 0.18, 0.085, "#E3B84E"); pear(0.68, 0.08, 0.08, "#C9B050"); stage.at([0.44, 0.0, 0.38], () => [[0, 0, 0.055], [0.12, 0.03, 0.05], [0.05, 0.12, 0.05]].forEach(([x, z, r]) => stage.at([x, r, z], () => stage.ball([r, r * 0.95, r], { color: "#7A4A92" }))));
      stage.at([-0.55, 0.006, 0.1], { turn: 0.25 }, () => stage.group(() => { stage.box([0.36, 0.055, 0.25], { color: "#2F6F6B", sides: { 0: { color: "#F6EBD0" } } }); stage.at([0, 0.055, 0], { turn: -0.2 }, () => stage.box([0.31, 0.045, 0.22], { color: "#C2505A", sides: { 0: { color: "#F6EBD0" } } })); stage.at([0, 0.1, 0], { turn: 0.1 }, () => { stage.lathe([[0, 0], [0.075, 0], [0.075, 0.012], [0.02, 0.03], [0.018, 0.1], [0.04, 0.12], [0.04, 0.135], [0, 0.135]], { color: "#E0B050" }); stage.at([0, 0.13, 0], () => candle(stage, 0.17, "#FFF3DC")); }); }));
      [[-0.32, 0.42, 0.5], [0.1, 0.47, 1.4], [-0.08, 0.33, 2.6], [0.3, 0.52, 0.2]].forEach(([x, z, turn]) => stage.at([x, 0.02, z], { turn }, () => stage.sheet((u, v) => [(u - 0.5) * 0.1 * Math.sin(Math.PI * (0.12 + v * 0.8)), 0.02 * Math.sin(v * 3) + (u - 0.5) ** 2 * 0.05, v * 0.11], 8, 8, { color: "#F99FB2" })));
    },
    engrave: { limit: 32, least: 175 }
  },
  {
    title: "모퉁이 카페",
    category: "방과 가게",
    set: "autumn",
    view: {
      eye: [-0.95, 1.78, 4.0], target: [-0.08, 1.45, 0], fov: 44,
      ambient: ["#B0A6E6", 0.52],
      lamps: [{ at: [-0.75, 1.95, 0.75], color: "#FFCB82", power: 0.7, reach: 0.8 }, { at: [0.1, 1.95, 0.75], color: "#FFCB82", power: 0.7, reach: 0.8 }, { at: [0.95, 1.95, 0.75], color: "#FFCB82", power: 0.7, reach: 0.8 }],
      steps: [0.46, 0.72, 1.12]
    },
    draw(stage) {
      const random = createRandom(29);
      stage.at([0, 0, 0.6], () => stage.box([8, 0.001, 6], { color: "#E3D2B6", paint: (u, v) => { const [a, b] = [Math.floor(u / 0.42), Math.floor(v / 0.42)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#4F6E78" : "#EFE2CA" }; } }));
      stage.at([0, 0, -1.05], () => stage.plate([[-3.4, 0], [3.4, 0], [3.4, 4.6], [-3.4, 4.6]], 0, { color: "#3E7E78", paint: (u, v) => v < 1.95 ? { id: `${Math.floor(v / 0.19)},${Math.floor(u / 0.38 + (Math.floor(v / 0.19) % 2) * 0.5)}`, color: ["#4F9A90", "#5BA89C", "#458C84"][Math.abs(Math.floor(v / 0.19) * 2 + Math.floor(u / 0.38 + (Math.floor(v / 0.19) % 2) * 0.5)) % 3] } : undefined }));
      // 칠판 차림표
      stage.at([-0.75, 2.06, -1.02], () => stage.group(() => { stage.box([1.35, 0.82, 0.05], { color: "#A8693F" }); stage.at([0, 0.06, 0.051], () => { stage.plate([[-0.61, 0], [0.61, 0], [0.61, 0.7], [-0.61, 0.7]], 0, { color: "#2F3B4E" }); stage.at([-0.36, 0.2, 0.002], () => { stage.plate([[-0.12, 0], [0.12, 0], [0.16, 0.2], [-0.16, 0.2]], 0, { color: "#F7ECD6" }); stage.wire([[0.15, 0.17, 0.01], [0.22, 0.13, 0.01], [0.13, 0.05, 0.01]], 4); [-0.06, 0.04].forEach((x) => stage.wire(Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 1.1) * 0.02, 0.24 + i * 0.022, 0.01]), 3)); }); [0.56, 0.42, 0.28, 0.14].forEach((y, i) => { stage.at([0.2 - (i % 2) * 0.03, y - 0.02, 0.002], () => stage.plate([[-0.22, 0], [0.3 - (i % 3) * 0.07, 0], [0.3 - (i % 3) * 0.07, 0.045], [-0.22, 0.045]], 0, { color: ["#F2C36B", "#F7ECD6", "#F2A08B", "#F7ECD6"][i] })); }); }); }));
      // 선반
      [1.42, 1.86].forEach((y, row) => { stage.at([0.85, y, -0.9], () => stage.box([1.9, 0.045, 0.28], { color: "#A8693F" })); for (let i = 0; i < 7; i++) stage.at([0.06 + i * 0.265, y + 0.045, -0.88], () => { if (row === 0) { if (i % 3 === 2) stage.lathe([[0, 0], [0.075, 0], [0.08, 0.02], [0.08, 0.2], [0.06, 0.24], [0, 0.24]], { color: "#CFE3E8", paint: (u, v) => v < 0.15 ? { id: 1, color: "#6B3F2A" } : v > 0.2 ? { id: 2, color: "#C98B55" } : undefined }, { sides: 28 }); else [0, 1].forEach((k) => stage.at([0, k * 0.085, 0], () => mug(stage, ["#F7ECD6", "#E8785A", "#F2C36B"][(i + k) % 3], { radius: 0.055, height: 0.08 }))); } else if (i % 3 === 1) { pot(stage, 0.07, 0.12, "#F7ECD6"); stage.at([0, 0.1, 0], () => plant(stage, random, { count: 9, length: 0.24, wide: 0.09, colors: GREENS })); } else stage.lathe([[0, 0], [0.05, 0], [0.05, 0.18], [0.02, 0.24], [0.02, 0.31], [0, 0.31]], { color: ["#8E3B46", "#C98B3C", "#2F6F6B", "#7C5BA6"][i % 4], paint: (u, v) => v > 0.05 && v < 0.13 ? { id: 1, color: "#F7ECD6" } : undefined }, { sides: 24 }); }); });
      // 계산대
      stage.at([0, 0, 0.55], () => stage.group(() => { stage.box([3.6, 0.98, 0.6], { color: "#8E5434", sides: { 0: { paint: (u, v) => { const k = Math.floor(u / 0.45); const [p, q] = [u / 0.45 - k, v]; return v < 0.1 ? { id: "kick", color: "#5F3830" } : p > 0.14 && p < 0.86 && q > 0.22 && q < 0.86 ? { id: "p" + k, color: "#A8693F" } : { id: "frame", color: "#8E5434" }; } } } }); stage.at([0, 0.98, 0.02], () => stage.box([3.75, 0.055, 0.7], { color: "#F3E3C6" })); }));
      const top = 1.035;
      // 에스프레소 기계
      stage.at([-0.05, top, 0.5], { turn: 0.0 }, () => stage.group(() => {
        [[-0.38, -0.15], [0.38, -0.15], [-0.38, 0.15], [0.38, 0.15]].forEach(([x, z]) => stage.at([x, 0, z], () => stage.cyl(0.03, 0.05, { color: "#4A4560" })));
        stage.at([0, 0.05, 0], () => stage.box([0.96, 0.07, 0.46], { color: "#D9D4DC" })); stage.at([0, 0.12, -0.12], () => stage.box([0.92, 0.2, 0.2], { color: "#B9B4C6" })); stage.at([0, 0.32, 0], () => stage.box([1.0, 0.24, 0.46], { color: "#E0584F", sides: { 0: { paint: (u, v) => v < 0.05 ? { id: "chrome", color: "#D9D4DC" } : undefined } } })); stage.at([0, 0.56, 0], () => stage.box([0.94, 0.03, 0.42], { color: "#D9D4DC" }));
        [-0.24, 0.24].forEach((x) => { stage.at([x, 0.23, 0.14], () => { stage.cyl(0.065, 0.1, { color: "#C9C4D2" }); stage.at([0, -0.02, 0], () => stage.cyl(0.075, 0.035, { color: "#8D8799" })); stage.tube([[0, 0, 0.06], [0.02, -0.01, 0.24]], 0.02, { color: "#3A2A30" }, { sides: 10 }); }); stage.at([x, 0.12, 0.13], () => mug(stage, "#FFF6E4", { radius: 0.045, height: 0.065 })); });
        [-0.4, 0, 0.4].forEach((x, i) => stage.at([x, 0.46, 0.231], { tilt: Math.PI / 2 }, () => stage.lathe([[0.045, 0], [0.04, 0.012], [0, 0.013]], { color: i === 1 ? "#FFF6E4" : "#F2C36B" }, { sides: 24 })));
        [-0.33, -0.11, 0.11, 0.33].forEach((x, i) => [0, 1].forEach((k) => stage.at([x, 0.59 + k * 0.07, 0.0], () => mug(stage, ["#FFF6E4", "#F2C36B"][(i + k) % 2], { radius: 0.055, height: 0.065 })))); stage.tube(path([[0.47, 0.4, 0.2], [0.56, 0.38, 0.26], [0.57, 0.16, 0.28]], 5), 0.012, { color: "#D9D4DC" }, { sides: 8 });
      }));
      // 원두 그라인더와 진열장
      stage.at([-0.82, top, 0.5], () => stage.group(() => { stage.box([0.2, 0.36, 0.24], { color: "#3E4C66" }); stage.at([0, 0.36, 0], () => stage.lathe([[0.06, 0], [0.12, 0.16], [0.12, 0.24], [0, 0.25]], { color: "#CFE3E8", paint: (u, v) => v < 0.16 ? { id: 1, color: "#7A4A30" } : undefined })); stage.at([0, 0.14, 0.15], () => stage.box([0.09, 0.05, 0.1], { color: "#D9D4DC" })); }));
      stage.at([1.05, top, 0.5], () => stage.group(() => { stage.box([0.92, 0.05, 0.46], { color: "#A8693F" }); [0.05, 0.29].forEach((y, row) => { stage.at([0, y, 0], () => stage.box([0.86, 0.015, 0.4], { color: "#F7ECD6" })); for (let i = 0; i < 4; i++) stage.at([-0.31 + i * 0.205, y + 0.015, 0.03], () => { if (row) { stage.lathe([[0, 0], [0.055, 0], [0.075, 0.06], [0, 0.06]], { color: "#D98058" }, { sides: 20 }); stage.at([0, 0.075, 0], () => stage.ball([0.075, 0.05, 0.075], { color: ["#F7B5C4", "#FFF0CC", "#8C5A40", "#F7B5C4"][i] })); stage.at([0, 0.13, 0], () => stage.ball([0.02, 0.02, 0.02], { color: "#D9473F" }, { sides: 10 })); } else if (i % 2) stage.at([0, 0.035, 0], () => stage.tube(path([[-0.075, 0, 0.03], [-0.03, 0.02, -0.01], [0.03, 0.02, -0.01], [0.075, 0, 0.03]], 5), (t) => 0.02 + 0.035 * Math.sin(Math.PI * t), { color: "#E0A050", paint: (u, v) => ({ id: Math.floor(v * 5), color: Math.floor(v * 5) % 2 ? "#E0A050" : "#CC8A3E" }) }, { sides: 14 })); else stage.plate([[-0.08, 0], [0.08, 0], [0.08, 0.1], [-0.08, 0.1]], 0.12, { color: "#F7ECD6", paint: (u, v) => ({ id: Math.floor(v / 0.034), color: ["#C98B5A", "#FFF6E4", "#E8785A"][Math.floor(v / 0.034) % 3] }) }); }); }); [[-0.44, 0.21], [0.44, 0.21], [-0.44, -0.21], [0.44, -0.21]].forEach(([x, z]) => stage.at([x, 0.05, z], () => stage.box([0.025, 0.5, 0.025], { color: "#A8693F" }))); stage.at([0, 0.55, 0], () => stage.box([0.94, 0.03, 0.48], { color: "#A8693F" })); }));
      stage.at([1.0, top + 0.58, 0.5], () => { pot(stage, 0.09, 0.14, "#E8785A"); stage.at([0, 0.12, 0], () => plant(stage, random, { count: 11, length: 0.3, wide: 0.12, colors: GREENS })); });
      // 등과 의자
      [-0.75, 0.1, 0.95].forEach((x, i) => stage.at([x, 2.1, 0.7], () => stage.group(() => { stage.wire([[0, 0.24, 0], [0, 1.4, 0]], 3); stage.lathe([[0.2, 0], [0.18, 0.05], [0.07, 0.17], [0.03, 0.24], [0, 0.24]], { color: ["#E8785A", "#F2C36B", "#4FA3A5"][i] }); stage.at([0, -0.01, 0], () => stage.ball([0.07, 0.07, 0.07], { color: "#FFF1C4", glow: 1 })); })));
      [-1.15, -0.4, 0.4, 1.2].forEach((x, i) => stage.at([x, 0, 1.28 + (i % 2) * 0.08], () => stage.group(() => { stage.at([0, 0.7, 0], () => stage.lathe([[0, 0], [0.17, 0], [0.18, 0.03], [0.18, 0.07], [0, 0.08]], { color: "#C98B55" })); [0.4, 1.97, 3.54, 5.1].forEach((a) => stage.tube([[Math.sin(a) * 0.11, 0.7, Math.cos(a) * 0.11], [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19]], 0.017, { color: "#3E4C66" }, { sides: 8 })); stage.at([0, 0.26, 0], () => stage.lathe([[0.155, 0], [0.17, 0], [0.17, 0.02], [0.155, 0.02]], { color: "#3E4C66" })); })));
    },
    engrave: { limit: 32, least: 175 }
  }
];
