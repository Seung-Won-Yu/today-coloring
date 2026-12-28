// 살아 있는 것들
import { blossom, cells, cloud, createRandom, leaf, nightSky, path, plant, scales } from "./props.mjs";

const TAU = Math.PI * 2;

export const CREATURES = [
  {
    title: "연못의 잉어",
    category: "동물과 자연",
    set: "sea",
    view: {
      eye: [0.15, 5.4, 1.35], target: [0, 0, 0.02], fov: 40,
      ambient: ["#C4DDF2", 0.6],
      sun: { from: [-0.55, 1.2, -0.4], color: "#FFF0CC", power: 0.55, reach: 4, center: [0, 0, 0] },
      steps: [0.68, 0.98]
    },
    draw(stage) {
      const random = createRandom(51);
      const rings = [[-0.62, -0.95], [0.75, 0.9]];
      stage.at([0, -0.35, 0], () => stage.box([8, 0.001, 8], { color: "#2F8C9A", steps: [0.8], paint: (u, v) => {
        const [x, z] = [u - 4, 4 - v];
        for (let k = 0; k < rings.length; k++) { const far = Math.hypot(x - rings[k][0], z - rings[k][1]); if (far < 0.62) { const at = Math.floor(far / 0.104); return { id: `r${k},${at}`, color: at % 2 ? "#7CCFCB" : "#4FAEB6" }; } }
        return cells(0.42, ["#2F8C9A", "#389BA6", "#2A7D90", "#45A9AE"], 7, 0.05)(x, z);
      } }));
      const koi = (points, size, look) => {
        const line = path(points.map(([x, z]) => [x, 0, z]), 12);
        const body = (t) => { const r = size * (t < 0.3 ? Math.sin((t + 0.035) / 0.335 * Math.PI / 2) ** 0.6 : 1 - ((t - 0.3) / 0.7) ** 1.5 * 0.86); return [r, r * 0.78]; };
        const patch = (u, v) => { const n = Math.sin(v * 13 + look.seed) + Math.sin(u * 9 + v * 6 + look.seed * 2.1) * 0.9 + Math.sin(v * 23 + u * 4) * 0.35; return n > look.edge ? look.mark : n < look.dark ? look.ink : look.base; };
        stage.group(() => {
          stage.tube(line, body, { color: look.base, paint: (u, v) => v < 0.2 ? { id: "head", color: look.head } : scales(18, 19, (a, b) => patch(a, b))(u, v) }, { sides: 60 });
          const at = (t) => { const i = Math.min(line.length - 2, Math.floor(t * (line.length - 1))); const [a, b] = [line[i], line[i + 1]]; return { point: a, turn: Math.atan2(b[0] - a[0], b[2] - a[2]) }; };
          const place = (t, shift, draw, extra = {}) => { const { point, turn } = at(t); stage.at(point, { turn }, () => stage.at(shift, extra, draw)); };
          const fan = (length, wide, count, color) => stage.sheet((u, v) => { const a = (u - 0.5) * wide; const wave = 1 - 0.09 * Math.abs(Math.sin(u * Math.PI * count)); return [Math.sin(a) * v * length * wave, Math.sin(u * 9) * 0.012 * v, Math.cos(a) * v * length * wave]; }, 30, 8, { color, paint: (u) => ({ id: Math.floor(u * count), color: Math.floor(u * count) % 2 ? color : look.fin }) });
          [-1, 1].forEach((s) => { place(0.27, [s * size * 0.82, -0.02, 0], () => fan(size * 1.85, 1.15, 7, look.base), { turn: s * 0.95 }); place(0.6, [s * size * 0.5, -0.03, 0], () => fan(size * 1.0, 0.95, 5, look.base), { turn: s * 0.7 }); });
          place(0.965, [0, 0, 0], () => { [-1, 1].forEach((s) => stage.at([0, 0, 0], { turn: s * 0.36 }, () => fan(size * 2.3, 0.85, 7, look.base))); });
          stage.sheet((u, v) => { const t = 0.34 + u * 0.3; const { point, turn } = at(t); const lift = body(t)[1]; const k = v * size * 0.5 * Math.sin(u * Math.PI) ** 0.6; return [point[0] + Math.cos(turn) * k * 0.8, lift + k * 0.4, point[2] - Math.sin(turn) * k * 0.8]; }, 20, 4, { color: look.fin, paint: (u) => ({ id: Math.floor(u * 7), color: Math.floor(u * 7) % 2 ? look.fin : look.base }) });
          [-1, 1].forEach((s) => { place(0.085, [s * size * 0.66, size * 0.34, 0], () => { stage.ball([size * 0.13, size * 0.13, size * 0.13], { color: "#FFFFFF" }); stage.at([s * size * 0.03, size * 0.05, 0], () => stage.ball([size * 0.085, size * 0.1, size * 0.085], { color: "#1B1B1B", ink: true })); }); });
          const { point, turn } = at(0.01); stage.at(point, { turn }, () => [-1, 1].forEach((s) => stage.wire(path([[s * size * 0.3, 0.02, 0], [s * size * 0.66, 0.02, -size * 0.3], [s * size * 0.82, 0.02, -size * 0.12]], 5), 2.6)));
        });
      };
      koi([[-0.78, 0.98], [-0.86, 0.42], [-0.5, -0.05], [-0.02, -0.3], [0.32, -0.72], [0.3, -1.12]].reverse().map(([x, z]) => [x + 0.12, z - 0.05]), 0.25, { base: "#FFF6E8", mark: "#EE6A44", ink: "#FFF6E8", head: "#F3825C", fin: "#FFD9C4", seed: 1.2, edge: 0.25, dark: -9 });
      koi([[0.95, -0.75], [0.98, -0.2], [0.7, 0.32], [0.28, 0.66], [-0.02, 1.12], [0.06, 1.5]].map(([x, z]) => [x, z]), 0.21, { base: "#F9C253", mark: "#F2A036", ink: "#FFE8A8", head: "#FFD77A", fin: "#FFE3A0", seed: 3.1, edge: 0.6, dark: -0.9 });
      koi([[-1.0, -1.65], [-1.12, -1.15], [-0.98, -0.72], [-1.12, -0.25], [-1.32, 0.1]].reverse(), 0.17, { base: "#FFF6E8", mark: "#3B4470", ink: "#EE6A44", head: "#FFF6E8", fin: "#C9D3EE", seed: 5.3, edge: 0.55, dark: -1.0 });
      // 연잎과 연꽃
      const pad = (x, z, r, turn, colors) => stage.at([x, 0.16, z], { turn }, () => stage.lathe([[r, 0.0], [r * 0.96, 0.02], [0, 0.0]], { color: colors[0], paint: (u, v, [a, , b]) => { const k = Math.floor(u / TAU * 13); return Math.hypot(a, b) < 0 ? undefined : { id: k, color: colors[k % 2] }; } }, { sides: 52, from: 0.24, to: TAU - 0.24 }));
      pad(1.15, -1.45, 0.52, 2.6, ["#5FA868", "#74BA76"]); pad(0.62, -1.75, 0.34, 0.6, ["#4C9660", "#62AA6C"]); pad(-1.25, 1.2, 0.5, 0.4, ["#5FA868", "#74BA76"]); pad(-0.72, 1.66, 0.36, 2.2, ["#7FBF6E", "#94CE80"]); pad(1.3, 1.42, 0.4, 3.6, ["#4C9660", "#62AA6C"]); pad(1.42, 0.32, 0.26, 4.4, ["#7FBF6E", "#94CE80"]);
      stage.at([-1.02, 0.24, 1.42], () => blossom(stage, random, [[9, 0.36, 0.2, 0.3], [8, 0.3, 0.17, 0.62], [6, 0.23, 0.14, 0.95]], ["#F9A8BE", "#FFD3DC", "#F58CAB"]));
      stage.at([1.05, 0.24, -1.5], () => blossom(stage, random, [[8, 0.29, 0.17, 0.3], [7, 0.24, 0.15, 0.65], [5, 0.18, 0.12, 1.0]], ["#FFF3E4", "#FFDCE0", "#FAC5CF"]));
    },
    engrave: { limit: 28, least: 170 }
  },
  {
    title: "깊은 바다의 해파리",
    category: "동물과 자연",
    set: "night",
    view: {
      eye: [0.2, -0.35, 7.2], target: [0, -0.05, 0], fov: 44,
      ambient: ["#A7B4F6", 0.72],
      sun: { from: [-0.3, 1, 0.5], color: "#E8F4FF", power: 0.42, reach: 6, center: [0, 0, 0] },
      steps: [0.72, 0.98],
      sky: (x, y) => { const beam = Math.floor((x + (y - 0.5) * 0.34) * 9 + Math.sin(y * 3) * 0.2); const deep = Math.floor((y + Math.sin(x * 5) * 0.02) * 6); const inBeam = Math.abs(beam) % 3 === 1 && y < 0.62; return { id: `${deep},${inBeam ? beam : ""}`, color: inBeam ? ["#7FD3DE", "#5FBAD2", "#4A9EC4", "#3F84B4"][Math.max(0, Math.min(3, deep))] : ["#4FA6C8", "#3F8CB8", "#3672A8", "#325B98", "#2E4A88", "#2A3B76"][Math.max(0, Math.min(5, deep))] }; }
    },
    draw(stage) {
      const random = createRandom(61);
      const jelly = (x, y, z, size, tilt, skins, seed) => stage.at([x, y, z], { roll: tilt, scale: size }, () => stage.group(() => {
        const lobes = 12;
        const edge = (a) => 0.09 * Math.abs(Math.sin(a * lobes / 2));
        stage.sheet((u, v) => { const a = u * TAU; const lift = v * Math.PI / 2; const r = Math.cos(lift) ** 0.62 * (1 - 0.05 * Math.sin(v * 9)); return [Math.sin(a) * r, Math.sin(lift) * 0.92 - (1 - v) ** 6 * (0.16 - edge(a)), Math.cos(a) * r]; }, 96, 22, { color: skins[0], paint: (u, v) => { const k = Math.floor(u * lobes); const x0 = u * lobes - k; if (v < 0.13) return { id: "rim" + k, color: skins[3] }; if (v > 0.8) return { id: "top", color: skins[2] }; const drop = Math.hypot((x0 - 0.5) * 1.5, (v - 0.45) * 1.9) < 0.42; return drop ? { id: "d" + k, color: skins[1] } : { id: "b" + (k % lobes), color: k % 2 ? skins[0] : skins[4] }; } });
        // 안쪽의 주름진 팔
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + seed; const long = random.range(2.0, 2.9); stage.sheet((u, v) => { const wave = Math.sin(v * 9 + i * 2 + seed) * 0.16 * v; const half = (0.2 - 0.12 * v) * (1 + 0.35 * Math.sin(v * 26 + i)); return [Math.sin(a) * 0.3 * (1 - v * 0.3) + wave + (u - 0.5) * 2 * half, 0.1 - v * long, Math.cos(a) * 0.3 + Math.sin(v * 7 + i) * 0.12]; }, 6, 60, { color: skins[1 + i % 2], paint: (u, v) => ({ id: Math.floor(v * 9 + Math.sin(u * 5) * 0.3), color: Math.floor(v * 9 + Math.sin(u * 5) * 0.3) % 2 ? skins[1 + i % 2] : skins[3] }) }); }
        // 가는 촉수
        for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + 0.2; const long = random.range(2.4, 3.9); const sway = random.range(0.1, 0.26); stage.wire(Array.from({ length: 40 }, (_, k) => { const t = k / 39; return [Math.sin(a) * 0.93 * (1 - t * 0.35) + Math.sin(t * 7 + i) * sway * t, -0.1 - t * long, Math.cos(a) * 0.93 * (1 - t * 0.35)]; }), 2.4); }
      }));
      jelly(-0.42, 1.0, 0.3, 1.12, 0.16, ["#F28FB4", "#FFC4CF", "#FFE0D6", "#D9628F", "#F7A8BE"], 0.4);
      jelly(1.38, -0.15, -1.4, 0.72, -0.24, ["#9C8CF0", "#D3C4FF", "#EDE4FF", "#7264D0", "#B3A4F7"], 1.7);
      jelly(-1.75, -0.95, -1.8, 0.6, 0.3, ["#7FE0D0", "#D0FAEC", "#F0FFF6", "#45B8B0", "#A0EEDC"], 2.9);
      jelly(1.25, 2.35, -3.2, 0.5, -0.1, ["#FFC27A", "#FFE6B8", "#FFF6E0", "#EE9A50", "#FFD49A"], 0.9);
      // 물방울과 작은 물고기
      for (let i = 0; i < 16; i++) stage.at([random.range(-2.0, 2.0), random.range(-2.6, 2.7), random.range(-0.8, 1)], () => stage.ball([1, 1, 1].map((k) => k * [0.05, 0.075, 0.1][i % 3]), { color: "#CDF3FA", steps: [0.98] }, { sides: 18 }));
      const fish = (x, y, z, s, color, turn) => stage.at([x, y, z], { turn, scale: s }, () => stage.group(() => { stage.ball([0.22, 0.1, 0.05], { color, paint: (u, v) => undefined }); stage.at([-0.2, 0, 0], () => stage.plate([[0, 0], [-0.15, 0.1], [-0.11, 0], [-0.15, -0.1]], 0.01, { color })); stage.at([0.13, 0.02, 0.045], () => stage.ball([0.016, 0.016, 0.01], { color: "#111111", ink: true }, { sides: 10 })); }));
      [[-1.5, 1.95, -0.5], [-1.12, 2.2, -0.7], [-1.72, 2.35, -0.6], [0.95, -1.95, 0.2], [1.38, -1.7, 0], [1.42, -2.2, 0.1], [0.62, -2.35, 0.1]].forEach(([x, y, z], i) => fish(x, y, z, 1.05, ["#FFD66B", "#FFB36B", "#FFE9A0"][i % 3], i < 3 ? 0.2 : Math.PI + 0.2));
    },
    engrave: { limit: 30, least: 180 }
  },
  {
    title: "달밤의 부엉이",
    category: "동물과 자연",
    set: "night",
    view: {
      eye: [-0.5, 1.75, 5.4], target: [0, 1.42, 0], fov: 39,
      ambient: ["#A9B0EC", 0.62],
      sun: { from: [0.5, 0.9, 0.7], color: "#FFE9C4", power: 0.5, reach: 4, center: [0, 1.4, 0] },
      steps: [0.68, 0.95],
      sky: nightSky(createRandom(44), { bands: [{ to: 0.16, color: "#2B3070" }, { to: 0.32, color: "#363E86" }, { to: 0.5, color: "#4A4F9C" }, { to: 0.68, color: "#6A62B0" }, { to: 2, color: "#9378BC" }], stars: 24, below: 0.62, moon: { x: 0.5, y: 0.3, r: 0.32, color: "#FFF0C8", shade: "#F3DDA6", halo: ["#6B70BC", "#555BA8"], craters: [[-0.72, -0.2, 0.13], [0.74, -0.3, 0.16], [0.8, 0.2, 0.1], [-0.68, 0.32, 0.17], [-0.42, -0.74, 0.12], [0.45, -0.76, 0.1]] } })
    },
    draw(stage) {
      const random = createRandom(18);
      const browns = ["#A8693F", "#BC7D4C", "#8E5636", "#CB9360"];
      stage.at([0, 0.05, 0], () => stage.group(() => {
        stage.at([0, 1.0, 0], () => stage.ball([0.74, 0.98, 0.62], { color: "#F3DFBE", paint: scales(22, 13, (u, v, at, row) => { const front = Math.min(u, 1 - u); return front < 0.17 - Math.max(0, v - 0.6) * 0.2 ? (row % 2 ? "#F6E4C4" : "#E9C99B") : browns[Math.abs(at * 3 + row) % 4]; }) }, { sides: 88 }));
        // 날개
        [-1, 1].forEach((s) => stage.at([s * 0.64, 0.93, 0.05], { roll: s * 0.13, turn: s * 0.35 }, () => { stage.ball([0.22, 0.8, 0.45], { color: "#8E5636", paint: scales(14, 10, (u, v, at, row) => v < 0.32 ? ["#5C3A34", "#6E463A"][Math.abs(at) % 2] : v < 0.52 ? ["#8E5636", "#7B4A34"][Math.abs(at) % 2] : ["#C98B55", "#B9774A", "#DBA56E"][Math.abs(at + row) % 3]) }, { sides: 70 }); for (let i = 0; i < 4; i++) stage.at([s * -0.02, -0.5, -0.1 + i * 0.1], { tilt: 1.45 - i * 0.08, roll: s * 0.04 }, () => stage.at([0, 0, 0], { roll: s * 1.3 }, () => leaf(stage, 0.72 - i * 0.05, 0.2, i % 2 ? "#6E463A" : "#5C3A34", { bend: 0.1 }))); }));
        // 꽁지
        [-2, -1, 0, 1, 2].forEach((k) => stage.at([k * 0.12, 0.35, -0.2], { roll: k * 0.09 }, () => stage.at([0, 0, 0], () => stage.plate([[-0.08, 0], [-0.09, -0.75], [0, -0.86], [0.09, -0.75], [0.08, 0]], 0.03, { color: k % 2 ? "#8E5636" : "#6E463A", paint: (u, v) => v > -0.62 && v < -0.52 ? { id: 1, color: "#E9C99B" } : undefined }))));
        // 머리
        stage.at([0, 1.98, 0.02], () => {
          stage.ball([0.68, 0.52, 0.55], { color: "#A8693F", paint: scales(24, 9, (u, v, at, row) => browns[Math.abs(at * 5 + row * 3) % 4]) }, { sides: 72 });
          [-1, 1].forEach((s) => { stage.at([s * 0.4, 0.34, 0.12], { roll: s * -0.55 }, () => [0, 1, 2].forEach((k) => stage.at([s * (k - 1) * 0.07, 0, k * 0.02], { roll: s * (1 - k) * 0.22, tilt: -Math.PI / 2 }, () => leaf(stage, 0.46 - k * 0.08, 0.16, ["#5C3A34", "#8E5636", "#C98B55"][k], { bend: -0.15 }))));
            // 얼굴 원반과 눈
            stage.at([s * 0.27, 0.0, 0.5], { turn: s * 0.24, tilt: Math.PI / 2 }, () => {
              stage.lathe([[0.36, -0.07], [0.33, 0], [0.19, -0.02]], { color: "#F6E4C4", steps: [0.7], paint: (u, v) => { const k = Math.floor(u / TAU * 18); return { id: k, color: k % 2 ? "#F6E4C4" : "#E3B984" }; } }, { sides: 72 });
              stage.lathe([[0.2, -0.02], [0.19, 0.035], [0.15, 0.05]], { color: "#5C3A34" });
              stage.lathe([[0.15, 0.05], [0.12, 0.09], [0.085, 0.108]], { color: "#F5A93A", steps: [], paint: (u, v) => v > 0.092 ? { id: 1, color: "#FFD262" } : undefined }, { sides: 60 });
              stage.lathe([[0.085, 0.108], [0, 0.122]], { color: "#17172A", steps: [], paint: (u, v, [x, y]) => ({ id: 0, ink: true }) });
              stage.at([0.035, 0.115, -0.04], () => stage.ball([0.03, 0.016, 0.03], { color: "#FFFFFF", steps: [] }));
            });
          });
          stage.at([0, -0.06, 0.58], { tilt: 0.35 }, () => stage.lathe([[0, 0.12], [0.055, 0.06], [0.07, -0.02], [0.04, -0.14], [0, -0.21]].reverse(), { color: "#E9A440" }, { sides: 20 }));
        });
        [-1, 1].forEach((s) => stage.at([s * 0.26, 0.05, 0.42], () => [-1, 0, 1].forEach((k) => stage.tube(path([[k * 0.03, 0.12, -0.05], [k * 0.08, 0.1, 0.12], [k * 0.1, -0.06, 0.17]], 6), (t) => 0.045 * (1 - t * 0.5), { color: "#E9A440" }, { sides: 10 }))));
      }));
      // 가지와 잎, 꽃
      stage.tube(path([[-2.6, -0.32, 0.1], [-1.4, -0.12, 0.25], [-0.2, -0.05, 0.3], [1.0, -0.08, 0.2], [2.6, 0.18, 0]], 10), (t) => 0.15 - t * 0.04, { color: "#7A5648", paint: (u, v) => { const k = Math.floor((u * 5 + Math.sin(v * 16) * 0.4)); return { id: k, color: k % 2 ? "#7A5648" : "#8F6A56" }; } }, { sides: 24 });
      stage.tube(path([[0.95, -0.08, 0.2], [1.35, 0.4, 0.3], [1.5, 1.0, 0.25], [1.42, 1.5, 0.2]], 8), (t) => 0.075 * (1 - t * 0.6), { color: "#7A5648" });
      stage.tube(path([[-1.35, -0.12, 0.25], [-1.6, 0.35, 0.4], [-1.5, 0.95, 0.4]], 8), (t) => 0.07 * (1 - t * 0.6), { color: "#7A5648" });
      const spray = (x, y, z, n, size) => { for (let i = 0; i < n; i++) stage.at([x, y, z], { turn: random() * TAU, tilt: random.range(-1.3, 0.7) }, () => leaf(stage, size * random.range(0.8, 1.15), size * 0.5, random.pick(["#3F8A6A", "#58A578", "#2F6F62", "#7CBB7E"]), { bend: 0.5, tip: 1.2 })); };
      [[-1.2, -0.05, 0.5, 9, 0.5], [-1.32, 0.95, 0.42, 9, 0.44], [1.3, 1.45, 0.25, 10, 0.46], [1.32, 0.75, 0.3, 7, 0.4], [1.2, 0.02, 0.45, 8, 0.46], [-1.3, 2.75, 0.2, 10, 0.5], [1.25, 2.85, 0.2, 10, 0.5], [-0.95, 3.0, 0.3, 7, 0.4]].forEach((at) => spray(...at));
      [[-1.22, 0.9, 0.7, 0.24], [1.2, 1.35, 0.6, 0.24], [1.0, -0.05, 0.75, 0.27], [-1.0, -0.12, 0.8, 0.28], [-1.08, 2.62, 0.6, 0.24], [1.0, 2.72, 0.6, 0.24]].forEach(([x, y, z, r], i) => stage.at([x, y, z], { tilt: 1.1, turn: i * 0.3 }, () => blossom(stage, random, [[6, r, r * 0.7, 0.28], [5, r * 0.7, r * 0.5, 0.7]], [["#F59DB4", "#FFC9D3"], ["#FFE3C4", "#FFC98F"]][i % 2])));
    },
    engrave: { limit: 30, least: 175 }
  },
  {
    title: "산호초의 바다거북",
    category: "동물과 자연",
    set: "sea",
    view: {
      eye: [-0.9, 3.9, 3.9], target: [0.02, 0.0, 0.05], fov: 40,
      ambient: ["#B9D8F2", 0.62],
      sun: { from: [-0.35, 1.2, 0.2], color: "#FFF6D8", power: 0.5, reach: 4.5, center: [0, 0, 0] },
      steps: [0.72, 0.97]
    },
    draw(stage) {
      const random = createRandom(73);
      stage.at([0, -1.15, 0], () => stage.box([26, 0.001, 26], { color: "#3E9FC0", steps: [0.8], paint: (u, v) => { const [x, z] = [u - 13, 13 - v]; if (z > 1.2 + Math.sin(x * 1.3) * 0.3) { const k = Math.floor((z + Math.sin(x * 1.3) * 0.3) / 0.24); return { id: "s" + k, color: ["#F0D9A8", "#E3C48E", "#F7E6C0"][Math.abs(k) % 3] }; } return cells(0.72, ["#3E9FC0", "#4BAFCB", "#348DB4", "#5FC0D2"], 9, 0.06)(x, z); } }));
      stage.at([0.02, 0.1, -0.12], { turn: -0.62, tilt: 0.1, roll: 0.06 }, () => stage.group(() => {
        const zig = (t) => Math.abs((t % 1 + 1) % 1 * 2 - 1);
        const shell = (u, v) => {
          const lift = v * Math.PI / 2;
          const [x, z] = [Math.cos(lift) * Math.sin(u * TAU), Math.cos(lift) * Math.cos(u * TAU)];
          const r = Math.hypot(x, z);
          if (r > 0.86) { const k = Math.floor(u * 26); const p = u * 26 - k; return { id: `m${k}`, color: k % 2 ? "#C98F4C" : "#E0AE62" }; }
          const pitch = 0.37;
          const w = 0.2 + 0.11 * zig(z / pitch + 0.5);
          const side = Math.abs(x) < w ? 0 : Math.sign(x);
          const t = side ? z / pitch + 0.5 + (Math.abs(x) - 0.3) * Math.sign(z) * 0.35 : z / pitch;
          const at = Math.floor(t + 0.5);
          const [p, q] = [side ? (Math.abs(x) - 0.56) / 0.29 : x / w, (t - at) * 2];
          const ring = Math.max(Math.abs(p), Math.abs(q));
          const step = ring > 0.72 ? 0 : ring > 0.4 ? 1 : 2;
          return { id: `${side},${at},${step}`, color: [["#8A5A3C", "#7A4C36"][Math.abs(at) % 2], ["#B87B45", "#A86A3E"][Math.abs(at + side) % 2], "#E9B868"][step] };
        };
        stage.sheet((u, v) => { const [a, lift] = [u * TAU, v * Math.PI / 2]; return [Math.cos(lift) * Math.sin(a) * 1.0, Math.sin(lift) * 0.46, Math.cos(lift) * Math.cos(a) * (1.24 + 0.08 * Math.cos(a))]; }, 96, 26, { color: "#B87B45", paint: shell });
        stage.lathe([[0.4, -0.18], [0.95, -0.06], [1.03, 0.0], [1.0, 0.03]], { color: "#F0D9A8" }, { sides: 60 });
        const skin = (size, seed) => (u, v) => cells(size, ["#5B9C86", "#4B8A78", "#76B498", "#3E7768"], seed, 0.01)(u, v);
        stage.tube(path([[0, 0.02, 1.05], [0, 0.08, 1.4], [0, 0.1, 1.62]], 6), (t) => [0.23 - t * 0.02, 0.2], { color: "#5B9C86", paint: (u, v) => skin(0.14, 2)(u * 1.3, v * 0.7) }, { sides: 24 });
        stage.at([0, 0.12, 1.78], () => stage.ball([0.27, 0.23, 0.36], { color: "#5B9C86", paint: (u, v) => skin(0.13, 5)(u * 1.6, v * 0.9) }));
        [-1, 1].forEach((s) => stage.at([s * 0.2, 0.2, 1.93], () => { stage.ball([0.05, 0.06, 0.06], { color: "#FFFFFF" }); stage.at([s * 0.02, 0.008, 0.01], () => stage.ball([0.042, 0.05, 0.05], { color: "#14142A", ink: true })); }));
        const flipper = (long, wide, sweep, seed) => stage.sheet((u, v) => { const half = wide * Math.sin(Math.PI * (0.2 + v * 0.78)) ** 0.7; return [v * long, 0.1 * Math.sin(v * 3.1), (u - 0.5) * 2 * half * 0.5 - sweep * v * v * long]; }, 14, 24, { color: "#5B9C86", paint: (u, v) => u < 0.12 ? { id: "edge", color: "#8FC9A8" } : skin(0.15, seed)(u * 0.75, v * 1.5) });
        stage.at([0.72, -0.02, 0.78], { turn: -0.42, roll: 0.24 }, () => flipper(1.62, 0.52, 0.42, 3)); stage.at([-0.72, -0.02, 0.78], { turn: 0.42, roll: -0.2 }, () => stage.at([0, 0, 0], { scale: 1 }, () => stage.sheet((u, v) => { const [long, wide] = [1.62, 0.52]; const half = wide * Math.sin(Math.PI * (0.2 + v * 0.78)) ** 0.7; return [-v * long, 0.1 * Math.sin(v * 3.1), (u - 0.5) * half - 0.42 * v * v * long]; }, 14, 24, { color: "#5B9C86", paint: (u, v) => u < 0.12 ? { id: "edge", color: "#8FC9A8" } : skin(0.15, 8)(u * 0.75, v * 1.5) })));
        [-1, 1].forEach((s) => stage.at([s * 0.6, -0.04, -0.92], () => stage.sheet((u, v) => { const half = 0.3 * Math.sin(Math.PI * (0.2 + v * 0.75)) ** 0.7; return [s * (v * 0.5 + (u - 0.5) * half), 0, -v * 0.62 + (u - 0.5) * half]; }, 8, 12, { color: "#5B9C86", paint: (u, v) => skin(0.15, 6 + s)(u * 0.5, v * 0.7) })));
      }));
      // 산호
      const branch = (size, depth, thick, color) => { stage.tube([[0, 0, 0], [0, size * 0.5, 0.02], [0, size, 0]], (t) => thick * (1 - t * 0.3), { color }, { sides: 10 }); if (!depth) { stage.at([0, size, 0], () => stage.ball([thick, thick, thick], { color }, { sides: 12 })); return; } [-1, 1].forEach((s) => stage.at([0, size * 0.92, 0], { roll: s * random.range(0.3, 0.62), tilt: random.range(-0.35, 0.35) }, () => branch(size * random.range(0.7, 0.86), depth - 1, thick * 0.78, color))); };
      const fan = (r, color, count = 11) => stage.sheet((u, v) => { const a = (u - 0.5) * 2.5; const k = r * v * (1 - 0.1 * Math.abs(Math.sin(u * count * Math.PI))); return [Math.sin(a) * k, Math.cos(a) * k, Math.sin(u * 8) * 0.06 * v]; }, 44, 10, { color: color[0], paint: (u, v) => ({ id: `${Math.floor(u * count)},${Math.floor(v * 3 + 0.4)}`, color: color[(Math.floor(u * count) + Math.floor(v * 3 + 0.4)) % 2] }) });
      const floor = -1.15;
      stage.at([-1.75, floor, 1.55], () => stage.group(() => branch(0.52, 3, 0.1, "#F2795E"))); stage.at([1.72, floor, 1.2], () => stage.group(() => branch(0.5, 3, 0.1, "#F7B65A"))); stage.at([1.75, floor, -1.9], () => stage.group(() => branch(0.62, 3, 0.11, "#E9668F")));
      stage.at([-1.25, floor, 1.95], { tilt: -0.35 }, () => fan(0.72, ["#A77BD8", "#8C62C4"])); stage.at([1.15, floor, 1.75], { tilt: -0.4, turn: -0.3 }, () => fan(0.66, ["#F59DB4", "#E27A9A"])); stage.at([-2.1, floor, -1.2], { tilt: -0.3, turn: 0.3 }, () => fan(0.95, ["#F7C95C", "#EBAA3E"])); stage.at([-1.55, floor, -2.4], { tilt: -0.3 }, () => fan(0.8, ["#F2795E", "#DE5F4E"]));
      const brain = (x, z, r, colors) => stage.at([x, floor, z], () => stage.ball([r, r * 0.75, r], { color: colors[0], paint: (u, v) => { const k = Math.floor(v * 7 + Math.sin(u * TAU * 5) * 0.55); return { id: k, color: colors[(k + 8) % 2] }; } }, { from: 0, sides: 60 }));
      brain(0.25, 2.15, 0.42, ["#76C2A8", "#5AA890"]); brain(-0.55, 2.35, 0.28, ["#F59DB4", "#E88AA6"]); brain(2.05, 0.35, 0.4, ["#A9D26E", "#8FBE58"]); brain(-2.05, 0.55, 0.38, ["#F7B65A", "#EBA044"]); brain(0.9, -2.7, 0.5, ["#8C9BE8", "#7484D8"]);
      for (let i = 0; i < 5; i++) stage.at([[-0.1, 0.75, -0.95, 1.55, -1.6][i], floor, [2.05, 2.25, 1.62, 1.9, 2.3][i]], () => stage.tube(path([[0, 0, 0], [0.05, 0.25, 0], [-0.03, 0.5, 0.02], [0.06, 0.78, 0]].map(([x, y, z]) => [x + (i % 2) * 0.1, y, z]), 5), (t) => [0.075 * (1 - t * 0.75), 0.02], { color: "#4FAE7C" }, { sides: 8 }));
      const fish = (x, y, z, s, colors, turn) => stage.at([x, y, z], { turn, scale: s }, () => stage.group(() => { stage.ball([0.075, 0.14, 0.24], { color: colors[0], paint: (u, v) => undefined }); stage.at([0, 0, -0.02], () => stage.lathe([[0, 0], [0, 0.01]], { color: colors[1] })); stage.at([0, 0, -0.22], { turn: Math.PI / 2 }, () => stage.plate([[0, 0], [0.18, 0.14], [0.13, 0], [0.18, -0.14]], 0.015, { color: colors[1] })); stage.at([0, 0.1, 0.02], { turn: Math.PI / 2 }, () => stage.plate([[-0.12, 0], [0.12, 0], [0.16, 0.12]], 0.012, { color: colors[1] })); [-1, 1].forEach((k) => stage.at([k * 0.055, 0.03, 0.15], () => stage.ball([0.02, 0.026, 0.026], { color: "#14142A", ink: true }, { sides: 10 }))); }));
      [[1.5, 0.35, -0.75, 0.9], [1.82, 0.15, -0.3, 0.8], [1.15, 0.2, -1.55, 0.9], [-1.5, 0.3, 0.35, 0.85], [-1.72, 0.1, -0.15, 0.75], [-0.35, 0.35, 1.72, 0.9]].forEach(([x, y, z, s], i) => fish(x, y, z, s, [["#FFD257", "#F29B3A"], ["#FF9C72", "#FFF0D8"], ["#6FC7E8", "#FFE08A"]][i % 3], -1.3 + (i % 3) * 0.25));
    },
    engrave: { limit: 32, least: 175 }
  },
  {
    title: "모란과 뱀",
    category: "동물과 자연",
    set: "autumn",
    view: {
      eye: [0, 5.6, 1.1], target: [0, 0, 0], fov: 38,
      ambient: ["#C4B8E8", 0.58],
      sun: { from: [-0.6, 1.1, -0.3], color: "#FFEBC4", power: 0.56, reach: 4, center: [0, 0, 0] },
      steps: [0.66, 0.95]
    },
    draw(stage) {
      const random = createRandom(90);
      stage.at([0, -0.5, 0], () => stage.box([9, 0.001, 9], { color: "#2B3566", steps: [], paint: (u, v) => { const [x, z] = [u - 4.5, 4.5 - v]; const r = Math.hypot(x, z * 0.75); const k = Math.floor(r / 0.42); return { id: k, color: ["#3A4680", "#34407A", "#2D386E", "#273162"][Math.min(3, k >> 1)] }; } }));
      const line = path([[0.42, 0.62, -0.42], [0.1, 0.5, -0.98], [-0.62, 0.28, -1.15], [-1.08, 0.12, -0.6], [-0.72, 0.08, -0.02], [0.1, 0.06, 0.1], [0.92, 0.06, 0.22], [1.1, 0.06, 0.86], [0.5, 0.06, 1.24], [-0.35, 0.08, 1.02], [-0.98, 0.1, 1.22], [-1.0, 0.16, 1.72]], 14);
      const tones = ["#3F9A8C", "#58B3A0", "#2F7F78"];
      stage.group(() => {
        stage.tube(line, (t) => { const r = 0.2 * Math.min(1, 0.72 + t * 3) * (1 - Math.max(0, t - 0.55) / 0.45 * 0.86); return [r, r * 0.86]; }, { color: "#3F9A8C", paint: scales(11, 60, (u, v, at, row) => { const top = Math.abs((u - 0.25 + 1.5) % 1 - 0.5); const beat = Math.abs((v * 13) % 1 * 2 - 1); if (top > 0.27) return "#F6E3B4"; if (top * 4.6 + beat * 0.9 < 0.78) return "#E9663F"; if (top * 4.6 + beat * 0.9 < 1.12) return "#F9C95C"; return tones[Math.abs(at + row) % 3]; }) }, { sides: 55 });
        // 머리
        const [a, b] = [line[0], line[4]];
        const turn = Math.atan2(a[0] - b[0], a[2] - b[2]);
        stage.at(line[0], { turn }, () => {
          stage.sheet((u, v) => { const t = v; const half = 0.15 + 0.13 * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (t < 0.62 ? 1 : 0.4) - Math.max(0, t - 0.55) * 0.24; const angle = u * TAU; const k = t > 0.97 ? 0.35 : 1; return [Math.cos(angle) * half * k, Math.sin(angle) * 0.13 * (1 - t * 0.35) * k + 0.02, -0.1 + t * 0.68]; }, 40, 24, { color: "#3F9A8C", paint: (u, v) => { const top = Math.abs(u - 0.25); if (u > 0.5) return { id: "jaw", color: "#F6E3B4" }; if (top < 0.055 && v < 0.62) return { id: "mark", color: "#E9663F" }; if (top < 0.105 && v < 0.68) return { id: "gold" + (u < 0.25), color: "#F9C95C" }; return { id: `${u < 0.25},${Math.floor(v * 4.2)}`, color: tones[Math.floor(v * 4.2) % 3] }; } });
          [-1, 1].forEach((s) => stage.at([s * 0.14, 0.12, 0.27], () => { stage.ball([0.055, 0.05, 0.065], { color: "#FFD95C" }); stage.at([s * 0.014, 0.024, 0.0], () => stage.ball([0.018, 0.035, 0.05], { color: "#14142A", ink: true }, { sides: 12 })); }));
          stage.wire([[0, 0.0, 0.56], [0.01, 0.0, 0.8], [0.06, 0.02, 0.92]], 4); stage.wire([[0.01, 0.0, 0.8], [-0.05, 0.02, 0.92]], 4);
        });
      });
      const peony = (x, y, z, r, colors, tilt = 0) => stage.at([x, y, z], { tilt, turn: random() * 6 }, () => stage.group(() => blossom(stage, random, [[9, r, r * 0.72, 0.12], [8, r * 0.86, r * 0.64, 0.38], [7, r * 0.7, r * 0.54, 0.66], [6, r * 0.52, r * 0.42, 0.92], [4, r * 0.36, r * 0.32, 1.15]], colors)));
      const foliage = (x, z, n, size, y = -0.2) => { for (let i = 0; i < n; i++) stage.at([x, y, z], { turn: i / n * TAU + random.range(-0.2, 0.2), tilt: random.range(-0.3, 0.05) }, () => leaf(stage, size * random.range(0.85, 1.15), size * 0.42, random.pick(["#4F9A6B", "#3B8062", "#6FB57C", "#2F6B58"]), { bend: 0.35, fold: 0.35 })); };
      foliage(-0.35, -0.55, 9, 0.95); foliage(0.62, -0.95, 9, 1.0); foliage(-0.55, 0.52, 10, 0.95); foliage(0.35, 0.68, 9, 0.8); foliage(1.15, -0.25, 7, 0.75); foliage(-1.2, -1.45, 8, 0.8); foliage(1.0, 1.5, 9, 0.85); foliage(-1.3, 0.35, 6, 0.7);
      peony(-0.28, 0.02, -0.52, 0.5, ["#F2708F", "#F993A9", "#FFB9C6"]); peony(0.98, 0.0, -1.22, 0.56, ["#FFF0DC", "#FFD9D2", "#F9BFC4"]); peony(-0.62, 0.0, 0.5, 0.42, ["#FFF0DC", "#FFE1B8", "#FAC98F"]); peony(0.36, 0.0, 0.68, 0.4, ["#E9566F", "#F2788C", "#F9A0AE"]); peony(-1.32, 0.0, -1.62, 0.42, ["#E9566F", "#F2788C", "#F9A0AE"]); peony(1.12, 0.0, 1.62, 0.5, ["#F2708F", "#F993A9", "#FFB9C6"]);
      [[1.28, -0.12], [-1.28, 0.42], [0.12, 1.66]].forEach(([x, z], i) => stage.at([x, 0.05, z], { tilt: 0.5, turn: i * 2 }, () => { stage.ball([0.15, 0.17, 0.15], { color: "#F993A9" }); for (let k = 0; k < 5; k++) stage.at([0, -0.06, 0], { turn: k * TAU / 5, tilt: -1.15 }, () => leaf(stage, 0.24, 0.14, "#6FB57C", { bend: -0.5 })); }));
    },
    engrave: { limit: 30, least: 175 }
  },
  {
    title: "구름을 가르는 용",
    category: "동물과 자연",
    set: "sunset",
    view: {
      eye: [0.2, 0.3, 9.2], target: [0, 0.05, 0], fov: 41,
      ambient: ["#B9A9E4", 0.6],
      sun: { from: [-0.6, 0.9, 0.75], color: "#FFE3B4", power: 0.55, reach: 6, center: [0, 0, 0] },
      steps: [0.66, 0.95],
      sky: (x, y) => { const far = Math.hypot(x - 0.52, (y - 0.42) * 1.34); if (far < 0.3) return { id: "sun", color: "#FFD98A" }; const k = Math.floor((far - 0.3) / 0.1); return { id: "k" + k, color: ["#FFB87A", "#F99A74", "#EE7D78", "#D96684", "#B65690", "#8E4C92", "#6A4490"][Math.min(6, k)] }; }
    },
    draw(stage) {
      const random = createRandom(101);
      const flat = [[-2.5, -3.0, -0.6], [-1.2, -2.75, -0.2], [0.4, -2.45, 0.2], [1.55, -1.75, 0.3], [1.3, -0.75, 0.1], [0.1, -0.45, -0.3], [-1.2, -0.35, -0.5], [-1.75, 0.55, -0.4], [-1.15, 1.45, 0], [-0.2, 1.62, 0.4], [0.42, 1.25, 0.7]];
      const line = path(flat, 14);
      const thick = (t) => 0.13 + 0.25 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) - Math.max(0, t - 0.8) * 0.35;
      const near = (i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { point: line[i], up: [-(b[1] - a[1]) / long, (b[0] - a[0]) / long], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
      const greens = ["#2F9C8E", "#47B3A0", "#238078"];
      stage.group(() => {
        stage.tube(line, thick, { color: "#2F9C8E", paint: (u, v) => { if (u > 0.6 && u < 0.92) { const k = Math.floor(v * 58); return { id: "b" + k, color: k % 2 ? "#FFE2A8" : "#F9C978" }; } return scales(12, 58, (a, b, at, row) => greens[Math.abs(at + row * 2) % 3])(u, v); } }, { sides: 60 });
        // 등지느러미
        for (let i = 6; i < line.length - 8; i += 4) { const { point, up, angle } = near(i); const t = i / (line.length - 1); const r = thick(t); stage.at([point[0] + up[0] * r * 0.86, point[1] + up[1] * r * 0.86, point[2]], { roll: angle }, () => stage.plate([[-0.14, -0.04], [0.16, -0.04], [-0.1, 0.34], [-0.13, 0.16]], 0.04, { color: i % 8 < 4 ? "#F2704B" : "#F9A04B", steps: [] })); }
        // 꼬리 술
        for (let k = 0; k < 6; k++) stage.at(line[0], { roll: Math.PI + (k - 2.5) * 0.26, turn: 0 }, () => stage.at([0, 0, 0], { turn: Math.PI / 2, roll: Math.PI / 2 }, () => leaf(stage, 0.85 - Math.abs(k - 2.5) * 0.1, 0.24, k % 2 ? "#F2704B" : "#F9A04B", { bend: 0.4 })));
        // 다리
        const leg = (i, s, reach) => { const { point } = near(i); const [x, y, z] = point; const foot = [x + reach[0], y + reach[1], z + 0.42]; stage.tube(path([[x, y - 0.05, z + 0.22], [x + reach[0] * 0.35 - 0.14 * s, y + reach[1] * 0.6, z + 0.5], foot], 7), (t) => 0.17 * (1 - t * 0.45), { color: "#2F9C8E", paint: scales(9, 8, (a, b, at, row) => greens[Math.abs(at + row) % 3]) }, { sides: 24 }); stage.at(foot, () => [-1.0, -0.35, 0.3, 0.95].forEach((a) => stage.tube(path([[0, 0, 0], [Math.sin(a) * 0.2, -Math.cos(a) * 0.17, 0.1], [Math.sin(a) * 0.3, -Math.cos(a) * 0.34, 0.02]], 5), (t) => 0.06 * (1 - t * 0.8), { color: "#FFE2A8" }, { sides: 10 }))); };
        leg(26, 1, [-0.5, -0.62]); leg(48, -1, [0.62, -0.42]); leg(88, 1, [-0.72, -0.35]); leg(112, 1, [-0.1, -0.85]);
        // 머리
        const last = near(line.length - 1);
        stage.at(last.point, { roll: last.angle + 0.18, turn: 0.18 }, () => stage.at([0.12, 0.02, 0], { scale: 1.22 }, () => stage.group(() => {
          for (let k = 0; k < 15; k++) { const a = -1.9 + k / 14 * 3.4; stage.at([-0.1, 0.02, (k % 3 - 1) * 0.16], { roll: Math.PI + a * 0.8 }, () => stage.at([0, 0, 0], { turn: Math.PI / 2, roll: Math.PI / 2 }, () => leaf(stage, random.range(0.62, 0.92), 0.22, ["#F2704B", "#F9A04B", "#FFC96B"][k % 3], { bend: random.range(-0.5, 0.5) }))); }
          stage.ball([0.36, 0.28, 0.28], { color: "#2F9C8E" }); stage.at([0.16, -0.14, 0.17], () => stage.ball([0.2, 0.15, 0.12], { color: "#47B3A0" }));
          stage.tube(path([[0.12, 0.08, 0], [0.42, 0.06, 0], [0.7, 0.02, 0], [0.88, 0.02, 0]], 6), (t) => [0.23 - t * 0.06, 0.17 - t * 0.045], { color: "#47B3A0", paint: (u, v) => u > 0.55 && u < 0.95 ? { id: "lip", color: "#FFE2A8" } : { id: Math.floor(v * 4), color: Math.floor(v * 4) % 2 ? "#47B3A0" : "#2F9C8E" } }, { sides: 24 });
          [-1, 1].forEach((s) => stage.at([0.86, 0.1, s * 0.09], () => { stage.ball([0.1, 0.09, 0.085], { color: "#F9A04B" }); stage.at([0.06, 0.01, s * 0.045], () => stage.ball([0.028, 0.034, 0.03], { color: "#14142A", ink: true }, { sides: 10 })); }));
          stage.tube(path([[0.08, -0.17, 0], [0.38, -0.31, 0], [0.7, -0.33, 0]], 6), (t) => [0.17 - t * 0.05, 0.08 - t * 0.02], { color: "#FFE2A8" }, { sides: 16 }); stage.at([0.42, -0.2, 0], () => stage.ball([0.32, 0.055, 0.12], { color: "#E9566F" }));
          for (let k = 0; k < 5; k++) { stage.at([0.36 + k * 0.115, -0.05 - k * 0.006, 0.155 - k * 0.012], () => stage.lathe([[0, -0.11], [0.032, 0.01]], { color: "#FFFFFF" }, { sides: 10 })); if (k < 4) stage.at([0.36 + k * 0.1, -0.27, 0.13], () => stage.lathe([[0.03, 0], [0, 0.1]], { color: "#FFFFFF" }, { sides: 10 })); }
          stage.at([0.24, 0.16, 0.21], () => { stage.ball([0.085, 0.08, 0.055], { color: "#FFE36B" }); stage.at([0.014, 0.0, 0.034], () => stage.ball([0.03, 0.055, 0.03], { color: "#14142A", ink: true }, { sides: 12 })); }); stage.tube(path([[0.06, 0.24, 0.2], [0.24, 0.3, 0.24], [0.42, 0.21, 0.2]], 5), (t) => 0.05 * Math.sin(Math.PI * (0.15 + t * 0.75)), { color: "#F9A04B" }, { sides: 10 });
          [-1, 1].forEach((s) => { stage.tube(path([[0.0, 0.2, s * 0.12], [-0.22, 0.46, s * 0.2], [-0.55, 0.62, s * 0.24], [-0.92, 0.62, s * 0.22]], 6), (t) => 0.062 * (1 - t * 0.82), { color: "#FFE2A8" }, { sides: 12 }); stage.tube(path([[-0.38, 0.55, s * 0.22], [-0.52, 0.78, s * 0.25], [-0.76, 0.9, s * 0.25]], 5), (t) => 0.042 * (1 - t * 0.8), { color: "#FFE2A8" }, { sides: 10 }); });
          stage.tube(path([[0.82, 0.05, 0.15], [1.1, 0.22, 0.3], [1.32, 0.02, 0.35], [1.2, -0.38, 0.32], [1.38, -0.78, 0.3]], 8), (t) => 0.034 * (1 - t * 0.7), { color: "#FFC96B" }, { sides: 8 }); stage.tube(path([[0.8, 0.05, 0.16], [0.95, 0.42, 0.35], [0.7, 0.72, 0.4], [0.9, 1.05, 0.35]], 8), (t) => 0.034 * (1 - t * 0.7), { color: "#FFC96B" }, { sides: 8 });
        })));
      });
      // 여의주와 구름
      stage.at([1.55, 0.35, 0.7], () => stage.ball([0.25, 0.25, 0.25], { color: "#FFF2C0", glow: 1, paint: (u, v) => { const k = Math.floor(v * 4 + Math.sin(u * TAU) * 0.6); return { id: k, color: ["#FFF6D8", "#FFE08A", "#FFC96B", "#FFE9A8"][(k + 4) % 4] }; } }));
      const swirl = (x, y, z, s, flip = 1) => stage.at([x, y, z], { scale: s }, () => stage.group(() => { [[0, 0, 0.52], [0.62, -0.1, 0.42], [-0.58, -0.12, 0.38], [1.1, -0.24, 0.27], [-1.0, -0.24, 0.25]].forEach(([a, b, r], k) => stage.at([a * flip, b, -k * 0.05], { tilt: Math.PI / 2 }, () => stage.lathe([[r, 0], [r * 0.72, 0.05], [0, 0.05]], { color: "#FFF1E4", steps: [], paint: (u, v, p) => undefined }))); [[0, 0, 0.52], [0.62, -0.1, 0.42], [-0.58, -0.12, 0.38]].forEach(([a, b, r]) => stage.wire(Array.from({ length: 34 }, (_, i) => { const t = i / 33; const k = r * 0.78 * (1 - t * 0.82); const w = t * 9 + 1; return [a * flip + Math.cos(w) * k * flip, b + Math.sin(w) * k, 0.09]; }), 3)); stage.at([0.05, -0.5, -0.5], () => stage.box([2.3, 0.2, 0.1], { color: "#FFD9D2", steps: [] })); }));
      swirl(-1.55, -1.85, 0.8, 0.85); swirl(1.55, -2.75, 0.9, 1.0, -1); swirl(1.6, 2.35, -1.4, 0.9); swirl(-1.75, 2.75, -1.6, 0.75, -1); swirl(2.0, -0.05, -1.6, 0.8); swirl(-0.6, -3.25, 1.2, 0.95); swirl(-2.1, 0.0, -1.6, 0.7);
    },
    engrave: { limit: 30, least: 175 }
  }
];
