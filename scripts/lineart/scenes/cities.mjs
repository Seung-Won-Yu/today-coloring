// 도시와 여행
import { cells, createRandom, leaf, mug, nightSky, panes, path, pine, planks, plant, pot } from "./props.mjs";

const TAU = Math.PI * 2;
const GREENS = ["#3F7D54", "#5B9A62", "#2F6B52", "#7FB069"];
const PINES = ["#2F6B5E", "#3B7D66", "#27594F"];

export const CITIES = [
  {
    title: "절벽 위의 바닷마을",
    category: "도시와 건축",
    set: "sea",
    view: {
      eye: [-7.5, 5.2, 19], target: [1.0, 5.2, 0], fov: 39,
      ambient: ["#A9B8E8", 0.5],
      sun: { from: [-0.75, 0.85, 0.62], color: "#FFE9BE", power: 0.78, reach: 13, center: [1, 5, -3] },
      steps: [0.62],
      sky: (x, y) => { const far = Math.hypot(x - 0.2, (y - 0.13) * 1.34); return far < 0.06 ? { id: "sun", color: "#FFF1BF" } : far < 0.11 ? { id: "halo", color: "#FFDFA0" } : { id: "b" + Math.floor((y + Math.sin(x * 7) * 0.012) * 9), color: ["#7FBFDD", "#8FCBE2", "#A5D7E6", "#BDE2E6", "#D3EBE3", "#E4F0DC"][Math.max(0, Math.min(5, Math.floor((y + Math.sin(x * 7) * 0.012) * 9)))] }; }
    },
    draw(stage) {
      const random = createRandom(77);
      const walls = ["#F6E3C5", "#F2B28C", "#E98F77", "#F7CF7E", "#FBF3E4", "#EFA9A0", "#F3C9A5", "#DDE7E0"];
      const roof = ["#D0694A", "#C25A42", "#DC7C58"];
      // 바다
      stage.at([0, 0, 6], () => stage.box([60, 0.001, 40], { color: "#3E9DB5", paint: (u, v) => { const row = Math.floor((v + Math.sin(u * 0.9 + v * 0.7) * 0.34) / 0.95); return { id: row, color: ["#2F8CA8", "#46A9BC", "#5FBFC6", "#3A9AB2"][Math.abs(row) % 4] }; } }));
      // 바위 절벽
      stage.at([2.5, 0, 0], () => stage.sheet((u, v) => { const x = (u - 0.5) * 20; return [x, v * 2.1 + Math.sin(x * 1.7) * 0.22 * v, 2.4 - v * 1.1 + Math.abs(Math.sin(x * 2.3 + v * 3)) * 0.8 * (1 - v * 0.4)]; }, 90, 5, { color: "#A98B76", steps: [0.45, 0.72] }));
      const house = (x, y, z, w, h, d) => stage.at([x, y, z], { turn: random.range(-0.1, 0.1) }, () => stage.group(() => {
        const color = random.pick(walls);
        stage.box([w, h, d], { color });
        const kind = random();
        if (kind < 0.55) { const over = 0.09; [1, -1].forEach((side) => stage.at([0, h, 0], () => stage.sheet((u, v) => [(u - 0.5) * (w + over * 2), w * 0.24 * (1 - v), side * v * (d / 2 + over)], 1, 1, { color: roof[0], paint: (u, v) => { const at = Math.floor(u * w / 0.26); return { id: at, color: roof[Math.abs(at) % 3] }; } }))); [-1, 1].forEach((side) => stage.at([side * w / 2, h, 0], { turn: side * Math.PI / 2 }, () => stage.plate([[-d / 2, 0], [d / 2, 0], [0, w * 0.24]], 0, { color }))); }
        else if (kind < 0.7) { stage.at([0, h, 0], () => stage.lathe([[0, 0], [w * 0.36, 0], [w * 0.36, 0.2], ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [Math.cos(a) * w * 0.36, 0.2 + Math.sin(a) * w * 0.36]; })], { color: "#4F9FB5" })); stage.at([0, h + 0.2 + w * 0.36, 0], () => stage.cyl(0.02, 0.32, { color: "#F7CF7E" })); }
        else { stage.at([0, h, d / 2 - 0.04], () => stage.box([w, 0.22, 0.08], { color })); stage.at([w * 0.2, h, 0], () => stage.box([w * 0.3, 0.5, d * 0.4], { color: random.pick(walls) })); if (random() < 0.7) stage.at([-w * 0.25, h, 0.1], () => { pot(stage, 0.12, 0.2, "#D98058"); stage.at([0, 0.18, 0], () => plant(stage, random, { count: 8, length: 0.4, wide: 0.16, colors: GREENS })); }); }
        const floors = Math.max(1, Math.round(h / 1.15));
        const across = Math.max(1, Math.round(w / 0.85));
        for (let f = 0; f < floors; f++) for (let k = 0; k < across; k++) {
          const isDoor = f === 0 && k === Math.floor(across / 2) && random() < 0.5;
          const isRound = random() < 0.4;
          const tall = isDoor ? 0.74 : 0.52;
          stage.at([(k + 0.5) / across * w - w / 2, f * h / floors + (isDoor ? 0 : 0.36), d / 2], () => {
            const shape = [[-0.15, 0], [0.15, 0], [0.15, tall - 0.12], ...(isRound || isDoor ? Array.from({ length: 7 }, (_, i) => { const a = (i + 1) / 8 * Math.PI; return [Math.cos(a) * 0.15, tall - 0.12 + Math.sin(a) * 0.15]; }) : [[0.15, tall], [-0.15, tall]]), [-0.15, tall - 0.12]];
            stage.plate(shape, 0.02, { color: isDoor ? random.pick(["#3E7E8F", "#8A4B38", "#4F7F5E"]) : "#3D5A80", steps: [] });
            if (!isDoor && !isRound) [-1, 1].forEach((side) => stage.at([side * 0.235, 0, 0.015], () => stage.box([0.14, tall, 0.03], { color: ["#4F9FB5", "#5E9C6B", "#E0795C"][f % 3], steps: [] })));
            if (f > 0 && random() < 0.34) stage.group(() => { stage.at([0, -0.09, 0.16], () => stage.box([0.62, 0.05, 0.32], { color: "#FBF3E4" })); for (let r = 0; r < 6; r++) stage.at([-0.28 + r * 0.112, -0.05, 0.3], () => stage.cyl(0.012, 0.26, { color: "#33415F", ink: true }, { sides: 5 })); stage.at([0, 0.21, 0.3], () => stage.box([0.62, 0.025, 0.025], { color: "#33415F", ink: true })); });
          });
        }
      }));
      for (let row = 0; row < 9; row++) {
        const [y, z] = [1.75 + row * 1.12, 1.5 - row * 1.35];
        for (let x = -5.4 + (row % 2) * 0.5 + row * 0.42 + random.range(0, 0.4); x < 9;) {
          const w = random.range(1.25, 2.3);
          if (random() < 0.13) { stage.at([x + 0.5, y, z + 0.4], () => { stage.ball([0.62, 0.55, 0.5], { color: random.pick(GREENS) }); stage.at([0.5, -0.1, 0.1], () => stage.ball([0.45, 0.42, 0.4], { color: random.pick(["#D96A9B", "#5B9A62"]) })); }); x += 1.15; continue; }
          house(x + w / 2, y - 0.9, z, w - 0.04, random.range(1.3, 2.5) + 0.7, 1.5);
          x += w + (random() < 0.2 ? 0.35 : 0.02);
        }
      }
      // 종탑
      stage.at([3.0, 9.0, -8.2], () => stage.group(() => { stage.box([1.1, 5.2, 1.1], { color: "#FBF3E4" }); stage.at([0, 3.9, 0.551], () => stage.plate([[-0.24, 0], [0.24, 0], [0.24, 0.7], [0, 0.98], [-0.24, 0.7]], 0.01, { color: "#3D5A80" })); stage.at([0, 5.2, 0], () => stage.lathe([[0.72, 0], [0.62, 0.35], [0.3, 0.95], [0, 1.25]], { color: "#D0694A" }, { sides: 24 })); }));
      // 배
      [[-4.6, 7.2, 0.5, "#E0584F"], [-1.2, 8.6, -0.7, "#2F8CA8"], [1.6, 6.0, 0.25, "#F2A93B"]].forEach(([x, z, turn, color]) => stage.at([x, 0.02, z], { turn, scale: 0.8 }, () => stage.group(() => {
        stage.sheet((u, v) => { const t = u * 2 - 1; const half = 0.42 * (1 - Math.abs(t) ** 2.6); return [t * 1.25, 0.42 * Math.abs(v * 2 - 1) ** 1.6 + Math.abs(t) ** 3 * 0.14, (v * 2 - 1) * half]; }, 26, 12, { color });
        stage.at([-0.1, 0.1, 0], () => { stage.cyl(0.025, 2.2, { color: "#7A5238" }); stage.at([0.04, 0.35, 0], () => stage.plate([[0, 0], [1.0, 0.05], [0, 1.75]], 0.01, { color: "#FFF8E8" })); stage.at([-0.04, 0.35, 0], () => stage.plate([[0, 0], [0, 1.5], [-0.72, 0.05]], 0.01, { color: "#F7CF7E" })); });
      })));
    },
    engrave: { limit: 30, least: 190 }
  },
  {
    title: "빌딩 숲 위에서",
    category: "도시와 건축",
    set: "night",
    view: {
      eye: [3.6, 25, 14.5], target: [-0.4, 4, -2.2], fov: 46,
      ambient: ["#9AA2E6", 0.6],
      sun: { from: [-0.95, 0.75, 0.25], color: "#FFDCAE", power: 1.0, reach: 26, center: [0, 4, -4] },
      steps: [0.45, 0.85],
      fog: { color: "#F3B6A6", from: 27, to: 66, most: 0.7 },
      sky: () => ({ id: 0, color: "#F6C6A8" })
    },
    draw(stage) {
      const random = createRandom(9);
      const skins = [["#4C5C99", "#F9CF86"], ["#C8736B", "#4E5A94"], ["#E7C6A0", "#5C74A8"], ["#5E8FA8", "#CFE9EA"], ["#8D6FA8", "#F7D08A"], ["#D99A6C", "#54487E"], ["#33406F", "#7FC4CF"]];
      stage.at([0, 0, -12], () => stage.box([90, 0.01, 90], { color: "#54507E", steps: [] }));
      const pitch = 4.6;
      for (let gx = -6; gx <= 6; gx++) for (let gz = -9; gz <= 2; gz++) {
        const [x, z] = [gx * pitch, gz * pitch];
        // 차도의 선과 차
        if (gx > -4 && gx < 4 && gz > -5) { stage.at([x + pitch / 2, 0.012, z], () => { for (let k = 0; k < 3; k++) stage.at([0, 0, -1.5 + k * 1.5], () => stage.box([0.1, 0.004, 0.75], { color: "#F3E3BE", steps: [] })); }); for (let k = 0; k < 2; k++) if (random() < 0.75) stage.at([x + pitch / 2 + (k ? 0.36 : -0.36), 0.02, z + random.range(-1.7, 1.7)], () => stage.group(() => { const color = random.pick(["#F2A93B", "#E0584F", "#FBF3E4", "#5FC0C4"]); stage.box([0.42, 0.24, 0.95], { color }); stage.at([0, 0.24, -0.04], () => stage.box([0.36, 0.17, 0.5], { color: "#3D4A7A", sides: { 4: { color } } })); })); }
        const [skin, light] = random.pick(skins);
        const [w, d] = [random.range(2.4, 3.3), random.range(2.4, 3.3)];
        const h = gx === 0 && gz > -1 ? random.range(2, 4) : random.range(4, 13.5) * (Math.abs(gx) < 2 && gz > -2 ? 0.72 : 1);
        const [cw, ch] = [w / Math.max(3, Math.round(w / 0.62)), 0.82];
        const style = Math.floor(random() * 3);
        const seed = Math.floor(random() * 50);
        const glass = (u, v) => {
          const [a, b] = [Math.floor(u / cw), Math.floor(v / ch)];
          const [p, q] = [u / cw - a, v / ch - b];
          if (v > h - 0.35) return undefined;
          if (style === 0) return q > 0.42 ? { id: `r${b}`, color: b % 3 === seed % 3 ? "#FFE3A6" : light } : undefined;
          if (style === 1) return p > 0.32 ? { id: `c${a}`, color: light } : undefined;
          return p > 0.22 && p < 0.78 && q > 0.22 && q < 0.8 ? { id: `${a},${b}`, color: (a * 5 + b * 3 + seed) % 4 === 0 ? "#FFE3A6" : light } : undefined;
        };
        stage.at([x, 0, z], () => stage.group(() => {
          const wall = { color: skin, paint: glass };
          stage.box([w, h, d], { color: skin, sides: { 0: wall, 1: wall, 2: wall, 3: wall } });
          stage.at([0, h, 0], () => {
            [[0, d / 2 - 0.06, w, 0.12], [0, -d / 2 + 0.06, w, 0.12]].forEach(([px, pz, pw, pd]) => stage.at([px, 0, pz], () => stage.box([pw, 0.2, pd], { color: skin })));
            [[w / 2 - 0.06, 0.12], [-w / 2 + 0.06, 0.12]].forEach(([px, pw]) => stage.at([px, 0, 0], () => stage.box([pw, 0.2, d], { color: skin })));
            const top = random();
            if (top < 0.26) stage.at([0.2, 0, -0.1], () => { [0.4, 1.97, 3.54, 5.1].forEach((a) => stage.at([Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], () => stage.cyl(0.04, 0.55, { color: "#4B4672" }, { sides: 6 }))); stage.at([0, 0.5, 0], () => stage.lathe([[0, 0], [0.56, 0], [0.56, 0.85], [0, 1.25]], { color: "#B9744E" }, { sides: 24 })); });
            else if (top < 0.5) { stage.at([-0.3, 0, 0.2], () => stage.box([w * 0.66, 0.14, d * 0.6], { color: "#6BAA6E" })); [[-0.7, 0.5], [0.1, 0.1], [-0.2, 0.8]].forEach(([a, b], i) => stage.at([a, 0.14, b - 0.3], () => { stage.cyl(0.05, 0.3, { color: "#7A5238" }, { sides: 6 }); stage.at([0, 0.55, 0], () => stage.ball([0.36, 0.38, 0.36], { color: GREENS[i] })); })); }
            else if (top < 0.62) { stage.lathe([[0, 0], [w * 0.4, 0], [w * 0.4, 0.12], [0, 0.12]], { color: "#54507E", sides: 30, paint: (u, v, [a, , b]) => { const r = Math.hypot(a - x, b - z); return r < w * 0.33 && r > w * 0.26 ? { id: 1, color: "#F2A93B" } : undefined; } }); stage.at([0, 0.13, 0], () => { [-0.24, 0.24].forEach((a) => stage.at([a, 0, 0], () => stage.box([0.12, 0.012, 0.85], { color: "#FFF8E8" }))); stage.box([0.42, 0.012, 0.12], { color: "#FFF8E8" }); }); }
            else if (top < 0.8) { stage.at([0.35, 0, 0.3], () => { stage.box([0.8, 0.45, 0.6], { color: "#C9C4DA" }); stage.at([0, 0.45, 0], () => stage.lathe([[0, 0], [0.2, 0], [0.2, 0.05], [0, 0.05]], { color: "#6E6A9C" })); }); stage.at([-0.6, 0, -0.4], () => stage.box([0.6, 0.7, 0.9], { color: "#E7C6A0" })); }
            else { stage.box([w * 0.62, 1.2, d * 0.62], { color: skin, sides: { 0: { paint: (u, v) => v > 0.3 && v < 0.85 ? { id: 1, color: light } : undefined }, 2: { paint: (u, v) => v > 0.3 && v < 0.85 ? { id: 1, color: light } : undefined } } }); stage.at([0, 1.2, 0], () => stage.cyl(0.07, 2.4, { color: "#E0584F" }, { top: 0.02, sides: 8 })); }
          });
        }));
      }
    },
    engrave: { limit: 30, least: 200 }
  },
  {
    title: "밤기차 창가",
    category: "도시와 건축",
    set: "night",
    view: {
      eye: [0.5, 1.5, 2.15], target: [-0.02, 1.02, -0.3], fov: 45,
      ambient: ["#8E96DE", 0.5],
      lamps: [{ at: [0.62, 1.12, -0.18], color: "#FFC480", power: 1.15, reach: 0.62 }],
      steps: [0.42, 0.7, 1.15]
    },
    draw(stage) {
      const random = createRandom(4);
      const [x0, x1, y0, y1] = [-1.05, 0.95, 0.92, 1.92];
      const hills = [[1.5, 0.2, 2.1, 0.5, "#6C78BE"], [1.34, 0.16, 3.3, 2.0, "#4C5DA6"], [1.2, 0.09, 5.2, 1.0, "#37478C"]];
      stage.at([0, 0, -0.62], () => stage.plate([[x0 - 0.3, 0.7], [x1 + 0.3, 0.7], [x1 + 0.3, 2.1], [x0 - 0.3, 2.1]], 0, { color: "#2C3572", glow: 0.98, paint: (u, v) => {
        const lake = 1.13;
        const moon = [-0.42, 1.68];
        const far = Math.hypot(u - moon[0], v - moon[1]);
        if (v < lake) { if (v < 1.0 + Math.sin(u * 14) * 0.012) return { id: "bank", color: "#1F2F63" }; const row = Math.floor((v - 1.0) / 0.022); const half = 0.05 + (lake - v) * 0.9; return Math.abs(u - moon[0]) < half * (row % 2 ? 1 : 0.62) ? { id: "glint" + row, color: "#FFE9A8" } : { id: "lake" + (row >> 1), color: row >> 1 & 1 ? "#4A67B0" : "#5679BE" }; }
        for (let k = hills.length - 1; k >= 0; k--) { const [base, tall, pace, shift, color] = hills[k]; const ridge = base + tall * (Math.abs(Math.sin(u * pace + shift)) - 0.5) + Math.sin(u * pace * 4.3) * tall * 0.12; if (v < ridge) return k === 0 && v > ridge - Math.min(0.075 + Math.sin(u * 30) * 0.022, (ridge - 1.5) * 0.9) && ridge > 1.5 ? { id: "snow", color: "#E9ECF8" } : { id: "hill" + k, color }; }
        if (far < 0.13) return Math.hypot(u - moon[0] + 0.04, v - moon[1] - 0.03) < 0.028 || Math.hypot(u - moon[0] - 0.045, v - moon[1] + 0.045) < 0.022 ? { id: "c" + (u > moon[0]), color: "#F3DCA0" } : { id: "moon", color: "#FFF6D6" };
        const ring = Math.floor((far - 0.13) / 0.17);
        for (let i = 0; i < 15; i++) { const [a, b] = [-1 + (i * 0.618 % 1) * 2, 1.62 + (i * 0.37 % 1) * 0.36]; if ((Math.abs(u - a) / 0.042) ** 0.72 + (Math.abs(v - b) / 0.042) ** 0.72 < 1) return { id: "s" + i, color: "#FFF1B8" }; }
        return { id: "sky" + Math.min(4, ring), color: ["#8E8BD0", "#6E70BE", "#5559A8", "#414691", "#30377A"][Math.min(4, ring)] };
      } }));
      // 창틀과 벽. 창의 모서리는 둥글다.
      const round = (a, b, c, d, r) => [[a + r, c], [b - r, c], [b, c + r], [b, d - r], [b - r, d], [a + r, d], [a, d - r], [a, c + r]].flatMap(([x, y], i, all) => { if (i % 2 === 0) return [[x, y]]; const corner = [[b, c], [b, d], [a, d], [a, c]][(i - 1) / 2]; const from = all[i - 1]; return Array.from({ length: 5 }, (_, k) => { const t = (k + 1) / 5; return [0, 1].map((n) => (1 - t) ** 2 * from[n] + 2 * t * (1 - t) * corner[n] + t * t * [x, y][n]); }); });
      const hole = round(x0, x1, y0, y1, 0.13);
      const wall = [[-2.4, 0], [2.4, 0], [2.4, 2.6], [-2.4, 2.6]];
      const panel = (points, color, paint) => stage.at([0, 0, -0.5], () => stage.plate(points, 0.03, { color, paint }));
      const wood = (u, v) => v > 0.86 ? undefined : { id: Math.floor(u / 0.2), color: ["#9C5F3F", "#A86C49"][Math.abs(Math.floor(u / 0.2)) % 2] };
      panel([[-2.4, 0], [2.4, 0], [2.4, y0], [-2.4, y0]], "#7F9C8E", wood); panel([[-2.4, y1], [2.4, y1], [2.4, 2.6], [-2.4, 2.6]], "#7F9C8E"); panel([[-2.4, y0], [x0, y0], [x0, y1], [-2.4, y1]], "#7F9C8E"); panel([[x1, y0], [2.4, y0], [2.4, y1], [x1, y1]], "#7F9C8E");
      stage.tube(hole.map(([x, y]) => [x, y, -0.46]), 0.045, { color: "#E9C98B" }, { sides: 10, isClosed: true });
      stage.at([0, 0, -0.5], () => { [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]].forEach(([x, y, a, b]) => stage.plate([[x, y], [x + a * 0.13, y], [x + a * 0.045, y + b * 0.045], [x, y + b * 0.13]], 0.02, { color: "#7F9C8E" })); });
      // 커튼
      [[-1.2, 1], [1.12, -1]].forEach(([x, side]) => stage.sheet((u, v) => { const pinch = 1 - 0.42 * Math.exp(-(((v - 0.62) / 0.2) ** 2)); return [x + side * 0.0 + (u - 0.5) * 0.36 * pinch - side * 0.06 * (1 - pinch) * 2, 2.12 - v * 1.32, -0.36 + Math.sin(u * TAU * 4) * 0.03]; }, 64, 24, { color: "#B8434E" }));
      [[-1.24, 1], [1.17, -1]].forEach(([x]) => stage.at([x, 1.3, -0.34], () => stage.lathe([[0.125, -0.025], [0.135, 0], [0.125, 0.025]], { color: "#E9C46A" })));
      stage.at([-1.6, 2.12, -0.36], { roll: -Math.PI / 2 }, () => stage.cyl(0.02, 3.2, { color: "#E9C98B" }));
      stage.box([6, 0.001, 6], { color: "#5A4A6E", paint: planks(["#5A4A6E", "#645379", "#514263"], 0.24, 1.6) });
      // 접이식 탁자
      stage.group(() => { stage.at([0.06, 0.74, -0.12], () => stage.box([1.34, 0.045, 0.62], { color: "#A86C49", paint: planks(["#A86C49", "#B77A55", "#9C5F3F"], 0.13, 0.9) })); stage.at([0.06, 0, -0.38], () => stage.box([0.07, 0.74, 0.07], { color: "#E9C98B" })); });
      const top = 0.785;
      stage.at([0.62, top, -0.2], () => stage.group(() => { stage.lathe([[0, 0], [0.065, 0], [0.065, 0.014], [0.014, 0.03], [0.014, 0.23], [0, 0.23]], { color: "#E9C98B" }); stage.at([0, 0.2, 0], () => stage.lathe([[0.115, 0], [0.06, 0.13]], { color: "#FFDE9A", glow: 1, paint: (u) => ({ id: Math.floor(u / TAU * 14), color: Math.floor(u / TAU * 14) % 2 ? "#FFDE9A" : "#FFC96B" }) })); }));
      stage.at([-0.36, top, 0.0], { turn: 0.22 }, () => stage.group(() => {
        stage.box([0.36, 0.05, 0.24], { color: "#8E2B33" });
        const lid = 0.05;
        [[-0.115, -0.055, 0.12, 0.11, "#FFF8E8"], [-0.115, 0.06, 0.12, 0.1, "#F6D488"], [0.055, -0.055, 0.2, 0.11, "#F3E2C4"], [0.055, 0.06, 0.2, 0.1, "#FFF8E8"]].forEach(([x, z, w, d, color]) => stage.at([x, lid, z], () => stage.box([w, 0.004, d], { color })));
        for (let i = 0; i < 3; i++) stage.at([-0.02 + i * 0.066, lid + 0.02, 0.06], () => { stage.lathe([[0, -0.018], [0.03, -0.018], [0.03, 0.014], [0, 0.014]], { color: "#2F4A3E" }); stage.at([0, 0.0145, 0], () => stage.lathe([[0.025, 0], [0, 0.0005]], { color: "#FFF8E8", paint: (u, v, p) => undefined })); stage.at([0, 0.016, 0], () => stage.lathe([[0.012, 0], [0, 0.0005]], { color: i % 2 ? "#F2A93B" : "#E0584F" })); });
        for (let i = 0; i < 3; i++) stage.at([0.0 + i * 0.055, lid, -0.055], { turn: 0.3 }, () => stage.ball([0.028, 0.024, 0.04], { color: ["#F07F5F", "#F2A93B", "#F07F5F"][i] }));
        stage.at([-0.115, lid + 0.012, 0.06], () => { for (let i = 0; i < 2; i++) stage.at([-0.028 + i * 0.054, 0, 0], () => stage.box([0.046, 0.02, 0.075], { color: "#F9C846" })); });
        stage.at([-0.115, lid, -0.055], () => { for (let i = 0; i < 5; i++) stage.at([Math.sin(i * 1.26) * 0.027, 0.012, Math.cos(i * 1.26) * 0.024], () => stage.ball([0.02, 0.02, 0.02], { color: i % 2 ? "#6BAA6E" : "#8CC26B" })); });
      }));
      stage.at([-0.1, top + 0.005, 0.16], { turn: 1.4, tilt: Math.PI / 2 }, () => stage.cyl(0.006, 0.26, { color: "#E9C98B" }, { sides: 6 }));
      stage.at([0.18, top, 0.02], { turn: 0.6 }, () => mug(stage, "#F5EBD8", { radius: 0.05, height: 0.095 }));
      stage.at([0.4, top, 0.06], { turn: -0.35 }, () => stage.group(() => { [-1, 1].forEach((side) => stage.sheet((u, v) => [side * u * 0.13, 0.018 + Math.sin(u * Math.PI * 0.9) * 0.016, (v - 0.5) * 0.19], 8, 2, { color: "#FFF8E8", paint: (u, v) => { const row = Math.floor(v * 8); return u > 0.16 && u < 0.86 && row > 0 && row < 7 && v * 8 - row > 0.4 && v * 8 - row < 0.56 ? { id: 0, ink: true } : { id: 0 }; } })); stage.at([0, 0, 0], () => stage.box([0.28, 0.012, 0.2], { color: "#2F6F8F" })); }));
      // 의자의 등받이
      [[-1.02, 1], [1.28, -1]].forEach(([x, side]) => stage.at([x, 0, 0.32], { turn: side * 0.05 }, () => stage.group(() => {
        const plaid = (u, v) => { const [a, b] = [Math.floor(u / 0.085), Math.floor(v / 0.085)]; const [p, q] = [a % 3 === 0, b % 3 === 0]; return { id: `${p ? "x" + a : ""}|${q ? "y" + b : ""}|${Math.floor(a / 3)},${Math.floor(b / 3)}`, color: p && q ? "#F2C36B" : p || q ? "#4E8F86" : "#2F6F6B" }; };
        stage.at([-side * 0.2, 0.44, 0], () => stage.box([0.2, 1.02, 0.95], { color: "#2F6F6B", paint: plaid }));
        stage.at([-side * 0.2, 1.46, 0], { tilt: Math.PI / 2 }, () => stage.at([0, -0.475, 0], () => stage.cyl(0.1, 0.95, { color: "#E9C98B" })));
        stage.at([side * 0.12, 0.3, 0], () => stage.box([0.62, 0.17, 0.95], { color: "#2F6F6B", paint: plaid }));
      })));
    },
    engrave: { limit: 30, least: 190 }
  },
  {
    title: "별밤의 캠핑카",
    category: "도시와 건축",
    set: "night",
    view: {
      eye: [-3.4, 1.35, 7.6], target: [0.35, 1.62, 0], fov: 40,
      ambient: ["#7D88D6", 0.5],
      lamps: [{ at: [-1.75, 0.55, 2.0], color: "#FFA45C", power: 1.5, reach: 1.15 }, { at: [0.5, 1.7, 1.2], color: "#FFD38A", power: 0.75, reach: 1.1 }],
      steps: [0.36, 0.56, 0.9, 1.5],
      sky: nightSky(createRandom(3), { bands: [{ to: 0.13, color: "#2A2F6E" }, { to: 0.24, color: "#363C82" }, { to: 0.34, color: "#4A4B9A" }, { to: 0.44, color: "#6A5CAE" }, { to: 0.54, color: "#9A71B8" }, { to: 2, color: "#D58FA8" }], stars: 34, below: 0.36, moon: { x: 0.24, y: 0.15, r: 0.075, halo: ["#5C5FAE", "#474C98"], craters: [[-0.3, -0.2, 0.24], [0.35, 0.25, 0.2], [-0.1, 0.45, 0.14]] } })
    },
    draw(stage) {
      const random = createRandom(6);
      stage.at([0, 0, -8], () => stage.box([60, 0.001, 40], { color: "#4E7A62", paint: (u, v) => { const row = Math.floor((v + Math.sin(u * 0.6) * 0.5) / 1.7); return { id: row, color: ["#4E7A62", "#58876B", "#466F5A"][Math.abs(row) % 3] }; } }));
      // 산
      [[-14, 5.4, "#4B4F94"], [-10, 3.7, "#3B4585"]].forEach(([z, tall, color], k) => stage.at([0, 0, z], () => { for (let i = -5; i < 6; i++) { const [x, w, h] = [i * 4.3 + k * 2, random.range(3.6, 5), tall * random.range(0.75, 1.15)]; stage.at([x, 0, random.range(-0.6, 0.6)], () => stage.group(() => { const jag = [0.62, 0.7, 0.58, 0.72, 0.6]; stage.plate([[-w, 0], [w, 0], [0, h]], 0, { color, steps: [] }); if (k === 0) stage.at([0, 0, 0.02], () => stage.plate([[-w * 0.38, h * jag[0]], [-w * 0.2, h * 0.68], [-w * 0.1, h * 0.58], [w * 0.05, h * 0.7], [w * 0.17, h * 0.57], [w * 0.36, h * 0.64], [0, h]], 0, { color: "#D9DBF2", steps: [] })); })); } }));
      for (let i = 0; i < 15; i++) stage.at([-8 + i * 1.25 + random.range(-0.3, 0.3), 0, -5.5 + random.range(-1.4, 1.2)], () => pine(stage, random.range(2.8, 5), PINES, { layers: 5, turn: i }));
      stage.at([3.1, 0, -1.8], () => pine(stage, 5.6, PINES, { layers: 6 })); stage.at([-3.6, 0, -2.4], () => pine(stage, 4.7, PINES, { layers: 6, turn: 1 }));
      // 캠핑카
      stage.at([0.55, 0, 0], { turn: -0.2 }, () => stage.group(() => {
        const body = [[-1.75, 0.42], [1.7, 0.42], [1.84, 0.62], [1.84, 1.06], [1.72, 1.24], [1.4, 1.95], [1.2, 2.12], [-1.5, 2.12], [-1.72, 1.98], [-1.84, 1.6], [-1.84, 0.62]];
        const two = (u, v) => v > 1.98 ? { id: "top", color: "#F7EEDD" } : v > 1.2 ? { id: "up", color: "#F7EEDD" } : v > 1.12 ? { id: "line", color: "#F2A93B" } : { id: "low", color: "#3FA7A0" };
        stage.at([0, 0, -0.75], () => stage.plate(body, 1.5, { color: "#F7EEDD", paint: two }));
        stage.at([0, 0, 0.751], () => {
          const glass = (points, color = "#FFDE95") => stage.plate(points, 0.012, { color, glow: 0.98 });
          glass([[-1.62, 1.34], [-0.98, 1.34], [-0.98, 1.86], [-1.5, 1.86], [-1.62, 1.74]]); glass([[-0.86, 1.34], [-0.12, 1.34], [-0.12, 1.86], [-0.86, 1.86]]); glass([[0.92, 1.34], [1.5, 1.34], [1.26, 1.86], [0.92, 1.86]], "#8FC9DD");
          stage.plate([[0.06, 0.46], [0.8, 0.46], [0.8, 1.94], [0.06, 1.94]], 0.03, { color: "#F7EEDD", paint: (u, v) => v < 1.12 ? { id: 1, color: "#37968F" } : undefined }); stage.at([0, 0, 0.031], () => glass([[0.16, 1.34], [0.7, 1.34], [0.7, 1.84], [0.16, 1.84]]));
          stage.at([0.68, 1.02, 0.04], () => stage.box([0.12, 0.035, 0.03], { color: "#D8D2C6" }));
          [-1.05, 1.12].forEach((x) => stage.at([x, 0.42, 0], { tilt: 0 }, () => stage.plate(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return [Math.cos(a) * 0.42, Math.sin(a) * 0.42]; }), 0.02, { color: "#2F3A66" })));
          for (let i = 0; i < 3; i++) stage.at([-1.42 + i * 0.52, 1.36, 0.013], () => stage.plate([[0, 0.5], [0.13, 0.5], [0.03, 0]], 0.006, { color: "#E0584F" }));
        });
        [-1.05, 1.12].forEach((x) => stage.at([x, 0.34, 0.62], { tilt: Math.PI / 2 }, () => { stage.cyl(0.34, 0.2, { color: "#3A3F5E" }); stage.at([0, 0.2, 0], () => { stage.lathe([[0, 0], [0.2, 0], [0.2, 0.015], [0.1, 0.03], [0, 0.035]], { color: "#F7EEDD" }); }); }));
        stage.at([1.845, 0.86, 0.45], { turn: Math.PI / 2 }, () => stage.at([0, 0, 0], { tilt: Math.PI / 2 }, () => stage.cyl(0.12, 0.05, { color: "#FFF1BF", glow: 1 })));
        stage.at([0, 0.36, 0], () => stage.box([3.78, 0.12, 1.56], { color: "#D8D2C6" }));
        stage.at([-0.4, 2.12, 0], () => { stage.box([1.5, 0.09, 0.9], { color: "#C98B55" }); stage.at([-0.3, 0.09, 0], { turn: 0.1 }, () => stage.box([0.62, 0.26, 0.5], { color: "#B8674A" })); stage.at([0.35, 0.21, 0], { tilt: Math.PI / 2 }, () => stage.at([0, -0.36, 0], () => stage.cyl(0.13, 0.72, { color: "#E9C46A" }))); });
        // 차양
        stage.at([-0.45, 2.05, 0.75], () => { stage.sheet((u, v) => [(u - 0.5) * 2.5, -v * 0.24, v * 1.55], 1, 1, { color: "#F7EEDD", paint: (u) => ({ id: Math.floor(u * 9), color: Math.floor(u * 9) % 2 ? "#F7EEDD" : "#E8785A" }) }); for (let i = 0; i < 9; i++) stage.at([-1.25 + (i + 0.5) * 2.5 / 9, -0.24, 1.55], () => stage.plate([[-0.139, 0], [-0.139, -0.1], [-0.07, -0.17], [0.07, -0.17], [0.139, -0.1], [0.139, 0]], 0, { color: i % 2 ? "#F7EEDD" : "#E8785A" })); [-1.2, 1.2].forEach((x) => stage.tube([[x, -0.24, 1.5], [x, -2.05, 1.62]], 0.018, { color: "#D8D2C6" }, { sides: 6 })); });
      }));
      // 줄전구
      const bulbs = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [-3.1 + t * 3.9, 2.55 - Math.sin(t * Math.PI) * 0.5 - t * 0.2, 1.6 + t * 0.9]; });
      stage.wire(bulbs, 2.6); bulbs.slice(1, -1).forEach(([x, y, z], i) => stage.at([x, y - 0.075, z], () => stage.ball([0.058, 0.075, 0.058], { color: ["#FFD66B", "#FF9A6B", "#8FE0D0"][i % 3], glow: 1 })));
      stage.at([-3.1, 0, 1.6], () => stage.cyl(0.035, 2.6, { color: "#7A5238" }, { sides: 8 }));
      // 모닥불
      stage.at([-1.75, 0, 2.0], () => { for (let i = 0; i < 9; i++) stage.at([Math.sin(i * TAU / 9) * 0.42, 0, Math.cos(i * TAU / 9) * 0.42], { turn: i }, () => stage.ball([0.13, 0.1, 0.11], { color: i % 2 ? "#8D8AA8" : "#A5A2BD" }, { from: -10 })); for (let i = 0; i < 4; i++) stage.at([0, 0.08, 0], { turn: i * 0.8, tilt: 1.25 }, () => stage.at([0, -0.32, 0], () => stage.cyl(0.05, 0.64, { color: "#8A5638" }, { sides: 10 }))); [[1, "#FF8A3D"], [0.72, "#FFB347"], [0.42, "#FFE38A"]].forEach(([k, color], i) => stage.at([0, 0.08, 0.1 + i * 0.04], { turn: -0.35 }, () => stage.plate([[-0.24, 0.06], [-0.13, 0], [0.13, 0], [0.24, 0.07], [0.22, 0.26], [0.13, 0.2], [0.09, 0.46], [0.0, 0.66], [-0.05, 0.42], [-0.14, 0.52], [-0.2, 0.28]].map(([x, y]) => [x * k, y * k]), 0, { color, glow: 1 }))); });
      // 의자와 상자
      [[-0.75, 2.05, -0.75, "#E8785A"], [-2.75, 1.55, 0.95, "#F2C36B"]].forEach(([x, z, turn, color]) => stage.at([x, 0, z], { turn }, () => stage.group(() => { stage.sheet((u, v) => [(u - 0.5) * 0.56, 0.86 - v * 0.52 + Math.sin(u * Math.PI) * -0.02, -0.26 + v * 0.14], 6, 4, { color }); stage.sheet((u, v) => [(u - 0.5) * 0.56, 0.36 - Math.sin(u * Math.PI) * 0.05, -0.12 + v * 0.46], 8, 3, { color }); [-0.28, 0.28].forEach((a) => { stage.tube([[a, 0.88, -0.28], [a, 0, 0.3]], 0.016, { color: "#D9B98A" }, { sides: 6 }); stage.tube([[a, 0, -0.24], [a, 0.56, 0.34]], 0.016, { color: "#D9B98A" }, { sides: 6 }); }); })));
      stage.at([-0.1, 0, 2.35], { turn: 0.3 }, () => stage.group(() => { stage.box([0.5, 0.3, 0.34], { color: "#C98B55", paint: planks(["#C98B55", "#B97A4A"], 0.1, 3) }); stage.at([-0.1, 0.3, 0], () => mug(stage, "#E0584F", { radius: 0.05, height: 0.09 })); stage.at([0.13, 0.3, 0], () => stage.group(() => { stage.lathe([[0, 0], [0.07, 0], [0.07, 0.03], [0.05, 0.05], [0.05, 0.16], [0.07, 0.18], [0.045, 0.22], [0, 0.22]], { color: "#FFDE95", glow: 0.98, paint: (u, v) => v < 0.05 || v > 0.16 ? { id: 1, color: "#3E6F7A" } : undefined }); })); }));
      // 앞쪽 풀
      for (let i = 0; i < 26; i++) stage.at([-3.4 + i * 0.27 + random.range(-0.1, 0.1), 0, 3.1 + random.range(-0.4, 0.8)], () => { for (let k = 0; k < 4; k++) stage.at([0, 0, 0], { turn: random() * 6, tilt: -1.25 }, () => leaf(stage, random.range(0.2, 0.42), 0.05, random.pick(["#3F7D54", "#5B9A62", "#2F6B52"]), { bend: 0.6 })); });
    },
    engrave: { limit: 30, least: 190 }
  },
  {
    title: "비 오는 골목",
    category: "도시와 건축",
    set: "night",
    view: {
      eye: [0.25, 1.55, 6.6], target: [-0.02, 2.1, -4], fov: 54,
      ambient: ["#8E92E2", 0.55],
      lamps: [{ at: [-1.5, 2.3, 2.6], color: "#FF7FA8", power: 0.8, reach: 1.3 }, { at: [1.5, 1.6, 1.4], color: "#6FE0E8", power: 0.8, reach: 1.3 }, { at: [-1.4, 1.4, -1.2], color: "#FFC46B", power: 0.9, reach: 1.4 }, { at: [1.4, 2.6, -3.2], color: "#FF8A6B", power: 0.8, reach: 1.6 }],
      steps: [0.42, 0.66, 1.05],
      fog: { color: "#8C7FD0", from: 8, to: 19, most: 0.5 },
      sky: (x, y) => { const k = Math.floor((y + Math.sin(x * 6) * 0.012) / 0.07); return { id: k, color: ["#2A2F6E", "#343A80", "#424792", "#5553A2", "#6C62B2", "#8472C0"][Math.min(5, Math.max(0, k))] }; }
    },
    draw(stage) {
      const random = createRandom(83);
      // 젖은 길: 불빛이 세로로 길게 비친다.
      stage.at([0, 0, -3], () => stage.box([7, 0.001, 22], { color: "#4A4E8E", steps: [], paint: (u, v) => { const [x, z] = [u - 3.5, v - 14]; const glow = [[-1.05, "#E97FB0", 1], [-0.45, "#F2B36B", 2], [0.42, "#6FCBE0", 3], [1.05, "#F28A7A", 4]]; for (const [at, color, id] of glow) { const wave = Math.sin(z * 5.5 + id * 2) * 0.07 + Math.sin(z * 2.3 + id) * 0.05; if (Math.abs(x - at - wave) < 0.1 + 0.05 * Math.sin(z * 3 + id)) { const k = Math.floor((z + id * 0.4) / 1.25); return (k + id) % 3 ? { id: `g${id},${k}`, color } : { id: `t${Math.floor(z / 0.9)}`, color: "#5B60A4" }; } } const k = Math.floor(z / 0.9); return { id: `t${k},${x > 0}`, color: (k + (x > 0)) % 2 ? "#4A4E8E" : "#545A9C" }; } }));
      const house = (side, z, w, h, color, floor) => stage.at([side * 1.75, 0, z], { turn: side * -Math.PI / 2 }, () => {
        stage.group(() => {
          stage.at([0, 0, -0.75], () => stage.box([w, h, 1.5], { color, paint: (u, v) => v < 0.35 ? { id: "low", color: "#3D3F78" } : undefined }));
          for (let y = 2.95; y < h - 0.8; y += 1.15) for (let k = 0; k < 2; k++) stage.at([(k - 0.5) * w * 0.46, y, 0], () => { const lit = random() < 0.55; stage.box([0.62, 0.72, 0.05], { color: "#2F3468" }); stage.at([0, 0.05, 0.051], () => stage.plate([[-0.26, 0], [0.26, 0], [0.26, 0.62], [-0.26, 0.62]], 0, { color: lit ? "#FFD98A" : "#5E74B8", glow: lit ? 1 : 0.5, paint: panes(lit ? ["#FFD98A", "#FFC46B"] : ["#5E74B8", "#6F86C8"], 0.26, 0.31, 0.012) })); if (k) stage.at([0.1, -0.5, 0.16], () => { stage.box([0.5, 0.34, 0.26], { color: "#C9C4E0" }); stage.at([-0.06, 0.17, 0.131], { tilt: Math.PI / 2 }, () => stage.lathe([[0.12, 0], [0.1, 0.01], [0, 0.01]], { color: "#8F8AB8" }, { sides: 20 })); }); });
          floor(w);
        });
      });
      const letters = (h, count) => { for (let k = 0; k < count; k++) stage.at([0, h * (0.1 + k * 0.8 / count), 0.062], () => { const s = Math.min(0.13, h * 0.3 / count); stage.wire([[-s, s * 1.7, 0], [s, s * 1.7, 0]], 5); stage.wire([[0, s * 2.1, 0], [0, 0.02, 0]], 5); stage.wire(k % 2 ? [[-s, s * 0.7, 0], [s, s * 0.7, 0]] : [[-s, 0.02, 0], [0, s * 0.9, 0], [s, 0.02, 0]], 5); }); };
      const hang = (side, x, y, z, w, h, color, n) => stage.at([x, y, z], () => stage.group(() => { stage.box([w, h, 0.12], { color, glow: 0.95 }); stage.at([0, 0.05, 0.061], () => stage.plate([[-w / 2 + 0.05, 0], [w / 2 - 0.05, 0], [w / 2 - 0.05, h - 0.1], [-w / 2 + 0.05, h - 0.1]], 0, { color, glow: 1 })); letters(h, n); [0.12, h - 0.12].forEach((t) => stage.at([side * (w / 2 + 0.12), t, 0], () => stage.box([0.24, 0.035, 0.035], { color: "#3D3F78" }))); }));
      const awning = (colors, w) => stage.at([0, 2.3, 0.02], () => { stage.sheet((u, v) => [(u - 0.5) * w * 0.9, -v * 0.3, v * 0.62], 1, 1, { color: colors[0], paint: (u) => ({ id: Math.floor(u * 8), color: colors[Math.floor(u * 8) % 2] }) }); for (let i = 0; i < 8; i++) stage.at([(i + 0.5 - 4) * w * 0.9 / 8, -0.3, 0.62], () => stage.plate([[-w * 0.056, 0], [-w * 0.056, -0.09], [0, -0.15], [w * 0.056, -0.09], [w * 0.056, 0]], 0, { color: colors[(i + 1) % 2 ? 0 : 1] })); });
      const shop = (awningColors, warm) => (w) => { stage.at([0, 0.5, 0.01], () => stage.plate([[-w * 0.4, 0], [w * 0.12, 0], [w * 0.12, 1.45], [-w * 0.4, 1.45]], 0.03, { color: warm, glow: 1, paint: panes([warm, "#FFE9B0"], w * 0.26, 0.725, 0.02) })); stage.at([w * 0.3, 0, 0.01], () => { stage.box([w * 0.26, 2.0, 0.05], { color: "#8A4B54" }); stage.at([0, 0.7, 0.051], () => stage.plate([[-w * 0.09, 0], [w * 0.09, 0], [w * 0.09, 1.1], [-w * 0.09, 1.1]], 0, { color: warm, glow: 1 })); }); awning(awningColors, w); };
      const machine = (w) => { stage.at([-w * 0.2, 0, 0.28], () => { stage.box([0.82, 1.75, 0.5], { color: "#4FB8D0" }); stage.at([0, 0.72, 0.251], () => stage.plate([[-0.35, 0], [0.35, 0], [0.35, 0.94], [-0.35, 0.94]], 0, { color: "#E8FBFF", glow: 1 })); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) stage.at([-0.25 + c * 0.167, 0.76 + r * 0.3, 0.28], () => stage.cyl(0.05, 0.19, { color: ["#F2607F", "#F2B33B", "#5BC08A", "#6F7FE0"][(r * 3 + c) % 4], glow: 0.9 }, { sides: 14 })); stage.at([0, 0.18, 0.251], () => stage.plate([[-0.3, 0], [0.3, 0], [0.3, 0.26], [-0.3, 0.26]], 0, { color: "#2F3468" })); }); stage.at([w * 0.24, 0, 0.2], () => { stage.box([0.6, 0.42, 0.4], { color: "#C98B5A", paint: planks(["#C98B5A", "#B5774A"], 0.14, 2) }); stage.at([0, 0.42, 0], () => { pot(stage, 0.12, 0.18, "#E8785A"); stage.at([0, 0.15, 0], () => plant(stage, random, { count: 9, length: 0.36, wide: 0.14, colors: GREENS })); }); }); };
      house(-1, 3.1, 2.7, 6.4, "#7A5C9C", shop(["#F2607F", "#FFF0DC"], "#FFC98A")); house(1, 3.3, 2.7, 5.6, "#4F6FA8", machine); house(-1, 0.3, 2.6, 5.2, "#5B6FB0", shop(["#F2A93B", "#FFF0DC"], "#FFD27A")); house(1, 0.5, 2.7, 7.0, "#8A5C8E", shop(["#4FB8B0", "#FFF0DC"], "#FFB87A")); house(-1, -2.5, 2.7, 7.4, "#6A5CA6", machine); house(1, -2.4, 2.8, 5.6, "#5470B0", shop(["#E8785A", "#FFF0DC"], "#FFD98A")); house(-1, -5.4, 2.8, 5.6, "#7A6CB6", shop(["#6FC7E0", "#FFF0DC"], "#FFC98A")); house(1, -5.4, 2.9, 7.0, "#6C78C0", shop(["#F2607F", "#FFF0DC"], "#FFD98A"));
      stage.at([0, 0, -9.5], () => stage.box([5, 6.5, 1], { color: "#6F6CBC", paint: (u, v) => { const [a, b] = [Math.floor(u / 0.5), Math.floor(v / 0.62)]; const [p, q] = [u / 0.5 % 1, v / 0.62 % 1]; return p > 0.24 && p < 0.76 && q > 0.25 && q < 0.75 ? { id: `${a},${b}`, color: (a * 3 + b * 5) % 4 ? "#FFD98A" : "#8F8CD0" } : undefined; } }));
      hang(-1, -1.28, 2.75, 3.0, 0.5, 1.75, "#F2607F", 4); hang(1, 1.28, 3.0, 1.9, 0.5, 1.6, "#4FC8D0", 4); hang(-1, -1.2, 2.9, -0.3, 0.6, 1.3, "#F2B33B", 3); hang(1, 1.2, 2.7, -1.6, 0.55, 1.7, "#8C6BE0", 4); hang(-1, -1.15, 3.3, -3.4, 0.6, 1.5, "#5BC08A", 3); hang(1, 1.1, 3.1, -4.6, 0.6, 1.3, "#F2857A", 3);
      // 전깃줄과 등
      [[4.4, 3.4, 4.0], [4.9, 1.0, 1.6], [4.3, -1.6, -1.0], [5.3, 2.4, -2.6]].forEach(([y, a, b], k) => stage.wire(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return [-1.75 + t * 3.5, y + (k % 2 ? 0.3 : -0.2) * t - Math.sin(t * Math.PI) * 0.42, a + (b - a) * t]; }), 2.6));
      [[4.1, 2.0], [4.5, -1.2]].forEach(([y, z]) => { const line = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [-1.6 + t * 3.2, y - Math.sin(t * Math.PI) * 0.5, z]; }); stage.wire(line, 2.4); line.slice(1, -1).forEach(([x, h, d], i) => stage.at([x, h - 0.16, d], () => stage.lathe([[0, 0], [0.06, 0], [0.12, 0.05], [0.12, 0.12], [0.06, 0.17], [0, 0.17]], { color: i % 2 ? "#FF8A6B" : "#FFD27A", glow: 1 }, { sides: 20 }))); });
      // 우산을 쓴 사람의 뒷모습
      stage.at([0.12, 0, 2.55], () => stage.group(() => {
        [-0.09, 0.1].forEach((x, i) => { stage.at([x, 0, i * 0.12], () => { stage.lathe([[0, 0], [0.075, 0], [0.08, 0.05], [0.065, 0.36], [0, 0.36]], { color: "#F2B33B" }, { sides: 18 }); stage.at([0, 0.3, 0], () => stage.cyl(0.05, 0.3, { color: "#3D3F78" }, { sides: 14 })); }); });
        stage.at([0, 0.52, 0.05], () => stage.lathe([[0, 0], [0.27, 0], [0.245, 0.14], [0.2, 0.42], [0.185, 0.6], [0.11, 0.74], [0, 0.76]], { color: "#F2607F", paint: (u, v) => v < 0.07 ? { id: "hem", color: "#D84A6C" } : undefined }));
        [-1, 1].forEach((s) => stage.tube(path([[s * 0.17, 1.17, 0.05], [s * 0.26, 0.98, 0.08], [s * (s > 0 ? 0.17 : 0.25), s > 0 ? 1.02 : 0.78, s > 0 ? -0.12 : 0.1]], 6), (t) => 0.062 - t * 0.014, { color: "#F2607F" }, { sides: 14 }));
        stage.at([0, 1.42, 0.04], () => { stage.ball([0.13, 0.15, 0.14], { color: "#3A2F55" }); stage.at([0, -0.1, 0.03], () => stage.ball([0.115, 0.13, 0.1], { color: "#3A2F55" })); }); stage.at([0, 1.22, 0.05], () => stage.lathe([[0.1, 0], [0.12, 0.04], [0.1, 0.09]], { color: "#FFF0DC" }));
        stage.at([0.12, 1.0, -0.06], { roll: 0.06, tilt: 0.04 }, () => { stage.cyl(0.013, 0.98, { color: "#FFF0DC" }, { sides: 8 }); stage.at([0, 0.72, 0], () => stage.sheet((u, v) => { const a = u * TAU; const dip = 1 - 0.07 * Math.abs(Math.sin(a * 4)); const lift = v * Math.PI / 2; return [Math.cos(lift) * Math.sin(a) * 0.68 * dip, Math.sin(lift) * 0.34, Math.cos(lift) * Math.cos(a) * 0.68 * dip]; }, 80, 12, { color: "#FFD257", steps: [0.6, 0.9], paint: (u, v) => { const k = Math.floor(u * 8); return { id: `${k},${v < 0.13}`, color: v < 0.13 ? "#F2857A" : k % 2 ? "#FFD257" : "#FFE48C" }; } })); });
        stage.at([-0.27, 0.62, 0.1], () => { stage.box([0.2, 0.2, 0.09], { color: "#8A5638" }); stage.wire([[-0.06, 0.2, 0], [-0.04, 0.3, 0], [0.04, 0.3, 0], [0.06, 0.2, 0]], 3); });
      }));
      // 빗줄기
      for (let i = 0; i < 46; i++) { const [x, y, z] = [random.range(-1.9, 1.9), random.range(0.5, 5.2), random.range(1.0, 4.6)]; stage.wire([[x, y, z], [x - 0.02, y - random.range(0.12, 0.26), z]], 2); }
    },
    engrave: { limit: 32, least: 185 }
  },
  {
    title: "한옥의 가을밤",
    category: "도시와 건축",
    set: "autumn",
    view: {
      eye: [-2.7, 2.6, 11.2], target: [0.2, 1.75, 0], fov: 38,
      ambient: ["#A3A0E4", 0.55],
      sun: { from: [0.55, 0.9, 0.7], color: "#DDE2FF", power: 0.36, reach: 8, center: [0, 1, 0] },
      lamps: [{ at: [0, 1.3, 1.7], color: "#FFC47A", power: 0.9, reach: 1.7 }, { at: [-1.5, 0.75, 3.3], color: "#FFBE6B", power: 0.8, reach: 0.9 }],
      steps: [0.6, 0.9, 1.3],
      sky: nightSky(createRandom(31), { bands: [{ to: 0.12, color: "#2C3274" }, { to: 0.24, color: "#383F88" }, { to: 0.36, color: "#4C4F9C" }, { to: 0.48, color: "#6C62AE" }, { to: 2, color: "#9C7CBC" }], stars: 20, below: 0.34, moon: { x: 0.27, y: 0.155, r: 0.092, color: "#FFF0C4", halo: ["#6266B4", "#50559F"], craters: [[-0.3, -0.2, 0.22], [0.3, 0.3, 0.24], [0.3, -0.35, 0.14]] } })
    },
    draw(stage) {
      const random = createRandom(26);
      stage.at([0, 0, -4], () => stage.box([40, 0.001, 30], { color: "#8C83B4", paint: (u, v) => { const [x, z] = [u - 20, 11 - v]; const way = -1.0 + (z - 2) * -0.42; if (z > 1.9 && Math.abs(x - way) < 0.62) return cells(0.52, ["#C9C0DC", "#B5ACD0", "#D9D0E6"], 3)(x, z); const k = Math.floor((z + Math.sin(x * 0.7) * 0.3) / 1.1); return { id: k, color: k % 2 ? "#8F7E9E" : "#9C8AA8" }; } }));
      [[-12, 4.6, "#4A4E98"], [-9, 3.0, "#3B4186"]].forEach(([z, h, color], k) => stage.at([0, 0, z], () => stage.plate([[-14, 0], [14, 0], ...Array.from({ length: 60 }, (_, i) => { const x = 14 - i * 28 / 59; return [x, h * (0.62 + 0.3 * Math.sin(x * 0.55 + k * 2) + 0.1 * Math.sin(x * 1.7 + k))]; })], 0, { color, steps: [] })));
      // 기와지붕: 처마가 양끝에서 들린다.
      const roof = (w, d, h, lift) => { const curve = (s) => lift * Math.abs(s) ** 3.2; [1, -1].forEach((side) => stage.sheet((u, v) => { const s = u * 2 - 1; const t = v; return [s * w / 2 * (1 - (1 - t) * 0.0), h * (1 - t) ** 1.25 + curve(s) * (0.45 + 0.55 * t), side * (t * d / 2 + curve(s) * 0.25 * t)]; }, 96, 14, { color: "#4C5288", steps: [0.55, 0.85], paint: (u, v) => { const n = Math.round(w / 0.23); const k = Math.floor(u * n); if (v > 0.93) return { id: "e" + k, color: k % 2 ? "#8088C4" : "#6A72B0" }; return { id: `${k},${Math.floor(v * 3)}`, color: k % 2 ? ["#4C5288", "#555C96"][Math.floor(v * 3) % 2] : ["#6269A6", "#6C73B0"][Math.floor(v * 3) % 2] }; } })); stage.tube(Array.from({ length: 33 }, (_, i) => { const s = i / 16 - 1; return [s * w / 2, h + 0.09 + curve(s) * 0.45, 0]; }), () => [0.1, 0.13], { color: "#3D4378" }, { sides: 10 }); [-1, 1].forEach((s) => { stage.at([s * w / 2, 0, 0], { turn: s * Math.PI / 2 }, () => stage.plate([[-d / 2, lift], [d / 2, lift], [0, h + lift * 0.45]].map(([x, y]) => [x * 0.94, y - 0.03]), 0.02, { color: "#E9D9C4"})); }); };
      stage.at([0.45, 0, -0.6], () => stage.group(() => {
        stage.box([5.4, 0.46, 2.9], { color: "#A9A2C6", paint: (u, v) => { const row = Math.floor(v / 0.23); const k = Math.floor(u / 0.62 + (row % 2) * 0.5); return { id: `${k},${row}`, color: ["#A9A2C6", "#B8B1D2", "#9A93BA"][Math.abs(k + row) % 3] }; } });
        stage.at([0, 0.46, 0], () => { stage.box([4.7, 0.13, 2.3], { color: "#A8693F" }); stage.at([0, 0.13, -0.2], () => stage.box([4.3, 1.5, 1.4], { color: "#F3E8D4" }));
          // 기둥
          for (let i = 0; i < 5; i++) stage.at([-2.2 + i * 1.1, 0.13, 0.96], () => { stage.at([0, -0.02, 0], () => stage.cyl(0.11, 0.08, { color: "#B8B1D2" })); stage.at([0, 0.06, 0], () => stage.cyl(0.085, 1.56, { color: "#9A5A3C" })); });
          stage.at([0, 1.72, 0.96], () => stage.box([4.8, 0.16, 0.14], { color: "#8A4E36" }));
          // 창호문. 안에서 불빛이 비친다.
          for (let i = 0; i < 4; i++) stage.at([-1.65 + i * 1.1, 0.14, 0.505], () => { stage.box([0.98, 1.42, 0.05], { color: "#8A4E36" }); [-0.235, 0.235].forEach((x, k) => stage.at([x, 0.08, 0.052], () => stage.plate([[-0.21, 0], [0.21, 0], [0.21, 1.27], [-0.21, 1.27]], 0, { color: "#FFE0A0", glow: 1, paint: (u, v) => { if (v < 0.3) return { id: "panel", color: "#A8693F" }; const [a, b] = [Math.floor((u + 0.21) / 0.21), Math.floor((v - 0.3) / 0.2425)]; return { id: `${a},${b}`, color: ["#FFE0A0", "#FFD182"][(a + b) % 2] }; } }))); });
          // 툇마루 난간
          stage.at([0, 0.1, 1.28], () => stage.box([4.7, 0.06, 0.6], { color: "#C98B5A", paint: planks(["#C98B5A", "#B97A4C"], 0.5, 9, true) }));
        });
        // 서까래와 지붕
        for (let i = 0; i < 25; i++) stage.at([-2.75 + i * 0.229, 2.34 + 0.4 * Math.abs(i / 12 - 1) ** 3.2, 0.9], { tilt: Math.PI / 2 + 0.24 }, () => stage.cyl(0.045, 0.95, { color: "#B5714A" }, { sides: 10 }));
        stage.at([0, 2.3, 0], () => roof(6.3, 3.9, 1.35, 0.42));
        stage.at([0.6, 0, 1.75], () => { stage.box([1.1, 0.24, 0.5], { color: "#B8B1D2" }); [-0.22, 0.02].forEach((x) => stage.at([x, 0.24, 0.04], () => stage.ball([0.055, 0.045, 0.13], { color: "#FFF6E4" }, { from: 0 }))); });
      }));
      // 담장
      [[-4.6, 3.4], [5.4, 3.0]].forEach(([x, w]) => stage.at([x, 0, -1.4], () => stage.group(() => { stage.box([w, 1.05, 0.3], { color: "#D9C4B4", paint: cells(0.3, ["#D9C4B4", "#C9B0A8", "#E6D4C2"], 5) }); stage.at([0, 1.05, 0], () => { [1, -1].forEach((s) => stage.sheet((u, v) => [(u - 0.5) * (w + 0.1), 0.2 * (1 - v), s * v * 0.34], 1, 1, { color: "#4C5288", paint: (u) => ({ id: Math.floor(u * w / 0.2), color: Math.floor(u * w / 0.2) % 2 ? "#4C5288" : "#6269A6" }) })); }); })));
      // 단풍나무
      const maple = (x, z, h, colors, n) => stage.at([x, 0, z], () => stage.group(() => { stage.tube(path([[0, 0, 0], [0.12, h * 0.3, 0], [-0.05, h * 0.55, 0.05], [0.1, h * 0.8, 0]], 7), (t) => 0.13 * (1 - t * 0.55), { color: "#6B4A52" }); [[-0.7, 0.72], [0.75, 0.75], [0.35, 0.95]].forEach(([a, b]) => stage.tube([[0, h * 0.5, 0.04], [a * h * 0.18, h * b * 0.85, 0.05]], (t) => 0.06 * (1 - t * 0.5), { color: "#6B4A52" }, { sides: 8 })); for (let i = 0; i < n; i++) { const a = i * 2.399; const r = Math.sqrt((i + 0.5) / n); const [px, py] = [Math.cos(a) * r * h * 0.36, h * 0.88 + Math.sin(a) * r * h * 0.27]; stage.at([px + 0.05, py, 0.3 * Math.sqrt(1 - r * r) + random.range(-0.05, 0.05)], { roll: random() * TAU }, () => { const s = h * random.range(0.085, 0.115); stage.plate(Array.from({ length: 14 }, (_, k) => { const t = k / 14 * TAU; const long = k % 2 ? 0.46 : [1, 0.92, 0.8, 0.6, 0.6, 0.8, 0.92][k / 2]; return [Math.sin(t) * s * long, Math.cos(t) * s * long]; }), 0.012, { color: random.pick(colors), steps: [0.62] }); }); } }));
      maple(-3.0, 0.7, 3.5, ["#E8573F", "#F2813F", "#D9443F", "#F7A84B"], 50); maple(4.1, -0.4, 4.2, ["#F2A53B", "#F7C04B", "#E8873F"], 46);
      // 장독대
      [[2.75, 2.4, 0.3], [3.25, 2.05, 0.36], [2.35, 1.95, 0.22], [2.95, 2.9, 0.2], [3.5, 2.75, 0.25]].forEach(([x, z, r]) => stage.at([x, 0, z], () => stage.group(() => { stage.lathe([[0, 0], [r * 0.62, 0], [r * 0.92, r * 0.55], [r, r * 1.05], [r * 0.86, r * 1.6], [r * 0.68, r * 1.8], [r * 0.74, r * 1.9], [0, r * 1.9]], { color: "#8A5148", paint: (u, v) => v > r * 1.1 && v < r * 1.22 ? { id: 1, color: "#A8695A" } : undefined }); stage.at([0, r * 1.9, 0], () => stage.lathe([[r * 0.8, 0], [r * 0.78, r * 0.1], [r * 0.25, r * 0.28], [r * 0.12, r * 0.42], [0, r * 0.44]], { color: "#A8695A" })); })));
      // 석등
      stage.at([-1.5, 0, 3.3], () => stage.group(() => { stage.lathe([[0, 0], [0.24, 0], [0.24, 0.1], [0.1, 0.16], [0.08, 0.5], [0.2, 0.58], [0.2, 0.64], [0, 0.64]], { color: "#B8B1D2" }, { sides: 24 }); stage.at([0, 0.64, 0], () => { stage.box([0.24, 0.26, 0.24], { color: "#FFE0A0", glow: 1 }); [[-0.12, 0.12], [0.12, 0.12], [-0.12, -0.12], [0.12, -0.12]].forEach(([a, b]) => stage.at([a, 0, b], () => stage.box([0.045, 0.27, 0.045], { color: "#A9A2C6" }))); }); stage.at([0, 0.91, 0], { turn: Math.PI / 4 }, () => stage.lathe([[0.32, 0.03], [0.3, 0.06], [0.1, 0.2], [0.05, 0.28], [0, 0.3]], { color: "#A9A2C6" }, { sides: 4 })); }));
      for (let i = 0; i < 16; i++) stage.at([random.range(-3.2, 3.2), 0.012, random.range(1.9, 4.6)], { turn: random() * 6, tilt: -Math.PI / 2 }, () => { const s = random.range(0.11, 0.15); stage.plate(Array.from({ length: 10 }, (_, k) => { const t = k / 10 * TAU; return [Math.sin(t) * s * (k % 2 ? 0.45 : 1), Math.cos(t) * s * (k % 2 ? 0.45 : 1)]; }), 0.004, { color: random.pick(["#E8573F", "#F2A53B", "#F7C04B"]), steps: [] }); });
    },
    engrave: { limit: 32, least: 175 }
  }
];
