// 가 보지 못한 곳. 바닷속, 우주, 이야기 속의 집. 길이의 단위는 장면마다 다르다.
import { cells, cloud, createRandom, crystal, leaf, nightSky, path, planks, plant, pot, ring, scales, stripes, vine } from "./props.mjs";

const TAU = Math.PI * 2;
const flatDown = { tilt: -Math.PI / 2 };
const lerp = (a, b, t) => a + (b - a) * t;
const circle = (radius, count = 40, squash = 1) => Array.from({ length: count }, (_, i) => [Math.cos(i / count * TAU) * radius, Math.sin(i / count * TAU) * radius * squash]);

// 물속의 빛. 위에서 비스듬히 내려오는 빛줄기로 나뉜다.
const deepWater = (colors, rays = 6, sourceX = 0.68) => (x, y) => {
  const [dx, dy] = [x - sourceX, (y + 0.28) * 1.34];
  const spoke = Math.floor((Math.atan2(dx, dy) + 0.05 * Math.sin(y * 7)) * rays);
  const deep = Math.max(0, Math.min(colors.length - 1, Math.floor(Math.hypot(dx, dy) / 1.75 * colors.length)));
  return { id: `${spoke},${deep}`, color: colors[Math.max(0, Math.min(colors.length - 1, deep + (spoke % 2 ? 0 : 1)))] };
};

// 열대어. 오른쪽을 본다. bands 는 [몸길이의 자리(0 꼬리 ~ 1 입), 색]
function reefFish(stage, size, { color, bands = [], fin, tall = 0.62, tail = fin }) {
  stage.at([0, 0, 0], { scale: size }, () => stage.group(() => {
    const bodyY = (t) => tall * Math.sin(Math.PI * (0.1 + 0.86 * t)) ** 0.85;
    const outline = [...Array.from({ length: 24 }, (_, i) => [-0.75 + 1.6 * i / 23, bodyY(i / 23)]), ...Array.from({ length: 24 }, (_, i) => [0.85 - 1.6 * i / 23, -bodyY(1 - i / 23)])];
    stage.at([0, 0, -0.03], () => { stage.plate([[-0.45, tall * 0.55], [0.35, tall * 0.92], [0.0, tall * 1.42], [-0.62, tall * 1.28], [-0.72, tall * 0.7]], 0.02, { color: fin, steps: [] }); stage.plate([[-0.45, -tall * 0.55], [0.15, -tall * 0.92], [-0.2, -tall * 1.32], [-0.66, -tall * 1.1]], 0.02, { color: fin, steps: [] }); stage.plate([[-0.68, 0.13], [-1.2, 0.46], [-1.08, 0], [-1.2, -0.46], [-0.68, -0.13]], 0.02, { color: tail, steps: [] }); });
    stage.plate(outline, 0.08, { color, steps: [], paint: (u) => { const t = (u + 0.75) / 1.6; const at = bands.findIndex(([from, to]) => t >= from && t < to); return at < 0 ? { id: "b" + bands.filter(([from]) => t >= from).length, color } : { id: "s" + at, color: bands[at][2] }; } });
    stage.at([0.05, -0.06, 0.09], () => stage.plate([[0.08, 0.05], [0.04, -0.09], [-0.12, -0.2], [-0.24, -0.21], [-0.2, -0.08], [-0.08, 0.05]], 0.01, { color: fin, steps: [] }));
    stage.at([0.56, 0.12, 0.085], () => { stage.plate(circle(0.105, 20), 0.01, { color: "#FFFDF6", steps: [] }); stage.at([0.01, 0, 0.011], () => stage.plate(circle(0.058, 16), 0.01, { color: "#1B1B1B", ink: true })); });
    stage.wire([[0.85, -0.03, 0.09], [0.72, -0.07, 0.09]], 2.4);
  }));
}

export const BEYOND = [
  {
    title: "산호 정원의 물고기",
    category: "동물과 자연",
    set: "sea",
    view: {
      eye: [0, 2.6, 9.0], target: [0, 2.35, 0], fov: 40,
      ambient: ["#A9D2F0", 0.68],
      sun: { from: [0.4, 1, 0.5], color: "#FFF6D8", power: 0.5, reach: 8, center: [0, 1, 0] },
      steps: [0.66, 0.98],
      sky: deepWater(["#D8F6EE", "#A6E6E6", "#74CFDC", "#4CB2D0", "#3492C0", "#2A74AC", "#275C98"])
    },
    draw(stage) {
      const random = createRandom(7);
      stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 18, -6 + v * 12]; return [x, 0.12 * Math.sin(x * 0.9 + z) + 0.1 * Math.sin(z * 1.4) - Math.max(0, z - 3) * 0.05, z]; }, 60, 30, { color: "#F3DFB8", steps: [0.7], paint: (u, v) => { const k = Math.floor((v * 12 + Math.sin(u * 16) * 0.3) / 1.0); return { id: k, color: k % 2 ? "#F3DFB8" : "#E8CFA2" }; } });
      // 가지 산호
      const branch = (x, z, h, color, seed) => { const r2 = createRandom(seed); stage.at([x, 0, z], () => stage.group(() => { const grow = (from, angle, long, thick, depth) => { const to = [from[0] + Math.sin(angle) * long, from[1] + Math.cos(angle) * long, from[2] + r2.range(-0.1, 0.1)]; stage.tube([from, [lerp(from[0], to[0], 0.5) + 0.04 * Math.sin(seed + depth), lerp(from[1], to[1], 0.5), lerp(from[2], to[2], 0.5)], to], (t) => thick * (1 - t * 0.25), { color, steps: [0.7] }, { sides: 12 }); stage.at(to, () => stage.ball([thick * 0.8, thick * 0.8, thick * 0.8], { color, steps: [0.7] }, { sides: 14 })); if (depth > 0) [-1, 1].forEach((s) => grow(to, angle + s * r2.range(0.3, 0.55), long * r2.range(0.66, 0.82), thick * 0.76, depth - 1)); }; [-0.5, 0.05, 0.55].forEach((a) => grow([a * 0.3, 0, 0], a, h * 0.36, h * 0.075, 2)); })); };
      // 부채 산호
      const seaFan = (x, z, h, tones, turn) => stage.at([x, 0, z], { turn }, () => stage.group(() => { stage.cyl(h * 0.05, h * 0.24, { color: tones[0] }, { sides: 12 }); stage.at([0, h * 0.18, 0], () => stage.plate(Array.from({ length: 60 }, (_, i) => { const a = -0.16 + (Math.PI + 0.32) * i / 59; const r = h * (0.56 + 0.05 * Math.sin(a * 9)); return [Math.cos(a) * r, Math.sin(a) * r * 1.35 + h * 0.06]; }), 0.05, { color: tones[1], steps: [], paint: (u, v) => { const a = Math.atan2(u, v + 0.02); const far = Math.hypot(u, v / 1.3) / h; const k = Math.floor((a + 0.07 * Math.sin(far * 16)) * 5 + 40); return { id: `${k},${far > 0.3}`, color: (k + (far > 0.3 ? 1 : 0)) % 2 ? tones[1] : tones[2] }; } })); }));
      const brain = (x, z, r, tones, seed) => stage.at([x, 0, z], () => stage.ball([r, r * 0.86, r], { color: tones[0], steps: [0.7], paint: (u, v) => { const k = Math.floor(v * 13 + 0.9 * Math.sin(u * TAU * 5 + seed) + 0.5 * Math.sin(u * TAU * 9 + v * 6)); return { id: k, color: k % 2 ? tones[0] : tones[1] }; } }, { sides: 60, from: -8 }));
      const tubes = (x, z, tones, n) => stage.at([x, 0, z], () => stage.group(() => { for (let i = 0; i < n; i++) { const a = i * 2.399; const r = 0.2 * Math.sqrt(i); const h = 1.0 + 0.7 * Math.abs(Math.sin(i * 1.7)); stage.at([Math.sin(a) * r, 0, Math.cos(a) * r], { roll: -Math.sin(a) * 0.14, tilt: Math.cos(a) * 0.12 }, () => stage.lathe([[0.1, 0], [0.13, h * 0.6], [0.18, h], [0.13, h], [0.1, h - 0.12], [0, h - 0.14]], { color: tones[i % 2], steps: [0.7] }, { sides: 24 })); } }));
      const anemone = (x, z, tones) => stage.at([x, 0, z], () => stage.group(() => { stage.lathe([[0.3, 0], [0.36, 0.24], [0, 0.3]], { color: tones[0] }, { sides: 28 }); for (let i = 0; i < 17; i++) { const a = i * 2.399; const r = 0.27 * Math.sqrt(i / 16); const lean = 0.7 * r / 0.27; stage.tube(path([[Math.sin(a) * r, 0.22, Math.cos(a) * r], [Math.sin(a) * (r + 0.12 * lean), 0.5, Math.cos(a) * (r + 0.12 * lean)], [Math.sin(a) * (r + 0.3 * lean) + 0.06, 0.74 - lean * 0.08, Math.cos(a) * (r + 0.3 * lean)]], 5), (t) => 0.052 + 0.022 * t, { color: tones[1 + i % 2], steps: [] }, { sides: 10 }); stage.at([Math.sin(a) * (r + 0.3 * lean) + 0.06, 0.74 - lean * 0.08, Math.cos(a) * (r + 0.3 * lean)], () => stage.ball([0.075, 0.075, 0.075], { color: tones[1 + i % 2], steps: [] }, { sides: 12 })); } }));
      seaFan(-2.35, -1.4, 3.0, ["#8C5BB0", "#B486CC", "#9C6CBE"], 0.25); seaFan(2.6, -2.0, 2.7, ["#D9585F", "#F2888A", "#E56E74"], -0.3); branch(1.65, -0.3, 2.5, "#F58A5C", 3); branch(-0.75, -2.0, 2.3, "#F7B24C", 11); branch(-2.7, 0.9, 1.6, "#F27C97", 6);
      tubes(0.35, -1.6, ["#5FB8A4", "#7CCBB4"], 8); tubes(-1.55, 0.1, ["#F7C04B", "#F9D37C"], 6); brain(2.55, 0.9, 0.85, ["#A9CB6C", "#86B55C"], 1); brain(0.15, 0.5, 0.62, ["#F2A0B0", "#E58599"], 4); brain(-3.4, 2.2, 0.7, ["#7FB6D8", "#6699C6"], 2); anemone(-0.95, 2.0, ["#C96A9C", "#F59BC0", "#F9B9D2"]); anemone(1.75, 2.35, ["#4F9C8C", "#8FD8BC", "#74C8AA"]);
      for (let i = 0; i < 9; i++) { const x = random.range(-3, 3); stage.at([x, 0.03, random.range(2.7, 4.2)], { turn: i }, () => i % 3 ? stage.ball([random.range(0.12, 0.2), 0.09, 0.13], { color: ["#D9C4CC", "#B8AFC8", "#F7F0E3"][i % 3], steps: [] }, { sides: 16 }) : stage.at([0, 0.02, 0], flatDown, () => stage.plate(Array.from({ length: 30 }, (_, k) => { const a = k / 30 * TAU; const r = 0.14 + 0.16 * (0.5 + 0.5 * Math.cos(a * 5)) ** 1.6; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.06, { color: i % 2 ? "#F2704B" : "#F7A84B", steps: [] }))); }
      // 물고기들
      const clown = { color: "#F2773C", fin: "#F5924E", tall: 0.44, bands: [[0.1, 0.2, "#FFFDF6"], [0.4, 0.54, "#FFFDF6"], [0.74, 0.84, "#FFFDF6"]] };
      const tang = { color: "#3E6CC0", fin: "#2F4E9C", tail: "#F9D13C", tall: 0.5, bands: [[0.0, 0.12, "#F9D13C"], [0.3, 0.62, "#2C3F80"]] };
      const butterfly = { color: "#F9D13C", fin: "#FBE07C", tall: 0.72, bands: [[0.2, 0.3, "#FFFDF6"], [0.42, 0.52, "#FFFDF6"], [0.8, 0.9, "#3A3560"]] };
      const angel = { color: "#FBE7C4", fin: "#8C7BD0", tall: 0.8, bands: [[0.18, 0.32, "#8C7BD0"], [0.5, 0.64, "#8C7BD0"], [0.8, 0.88, "#8C7BD0"]] };
      [[-0.35, 1.72, 1.8, 0.42, clown, 0.1, 1], [-1.35, 1.35, 2.5, 0.34, clown, -0.12, -1], [0.9, 3.5, 0.6, 0.62, tang, 0.14, -1], [1.95, 4.15, -0.2, 0.46, tang, 0.1, -1], [-1.3, 3.75, 0.8, 0.62, butterfly, -0.08, 1], [-2.15, 4.75, 0, 0.44, butterfly, 0.05, 1], [1.75, 2.35, 1.6, 0.5, angel, -0.06, -1], [0.2, 4.85, -0.6, 0.5, angel, 0.04, 1]].forEach(([x, y, z, size, kind, roll, way]) => stage.at([x, y, z], { roll, turn: way * 0.12, scale: [way, 1, 1] }, () => reefFish(stage, size, kind)));
      [[-0.2, 2.6, 0.09], [-0.05, 2.95, 0.07], [-0.18, 3.25, 0.1], [2.35, 3.1, 0.09], [2.5, 3.45, 0.07], [-2.4, 2.9, 0.08]].forEach(([x, y, r]) => stage.at([x, y, 1.4], () => stage.ball([r, r, r], { color: "#E6F9F6", steps: [] }, { sides: 18 })));
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "가라앉은 범선",
    category: "환상 이야기",
    set: "sea",
    view: {
      eye: [-4.6, 3.9, 11.6], target: [0.3, 2.65, 0], fov: 42,
      ambient: ["#9CC4EC", 0.62],
      sun: { from: [0.35, 1, 0.45], color: "#FFF4D0", power: 0.52, reach: 11, center: [0, 2, 0] },
      steps: [0.58, 0.9],
      sky: deepWater(["#CFF3EA", "#9CE0E0", "#68C6D6", "#44A6CA", "#3186B8", "#2A6AA4", "#285490", "#29447C"], 6, 0.74)
    },
    draw(stage) {
      const random = createRandom(17);
      stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 34, -14 + v * 24]; return [x, 0.24 * Math.sin(x * 0.5 + z * 0.6) + 0.16 * Math.sin(z * 1.1) - 0.1, z]; }, 70, 50, { color: "#DCD0B4", steps: [0.66], paint: (u, v) => { const k = Math.floor((v * 24 + Math.sin(u * 20) * 0.5) / 1.5); return { id: k, color: k % 2 ? "#DCD0B4" : "#CBBE9E" }; } });
      // 배. 뱃머리가 왼쪽 앞을 보고 옆으로 기울었다.
      stage.at([0.6, 0.25, -0.6], { turn: 0.32, roll: 0.0, tilt: 0.2 }, () => stage.group(() => {
        const long = 4.5;
        const half = (t) => 1.55 * (1 - Math.max(0, (Math.abs(t) - 0.25) / 0.75) ** 2.4 * (t < 0 ? 1 : 0.42));
        const rim = (t) => 2.0 + 0.95 * t * t + (t > 0.45 ? 0.42 : 0);
        const hole = (t, w) => Math.hypot((t + 0.12) / 0.17, (w - 0.52) / 0.24) < 1 + 0.16 * Math.sin(Math.atan2(w - 0.52, t + 0.12) * 5);
        [1, -1].forEach((s) => stage.sheet((u, v) => { const t = u * 2 - 1; const a = v * Math.PI / 2; return [t * long + (t < 0 ? -(v ** 1.6) * 0.75 : v * 0.22), rim(t) * (1 - Math.cos(a) * 1.0) ** 0.9, s * half(t) * Math.sin(a) ** 0.62]; }, 60, 26, { color: "#8A5A48", steps: [0.6], paint: (u, v) => { const t = u * 2 - 1; if (s > 0 && hole(t, v)) return { id: "hole", color: "#33285A" }; const row = Math.floor(v * 9); if (row === 8) return { id: "rail" + Math.floor(u * 8), color: "#D99E58" }; if (row === 7 && s > 0) { const p = u * 10 - Math.floor(u * 10); if (p > 0.32 && p < 0.7) return { id: "port" + Math.floor(u * 10), color: "#3B2F66" }; } const at = Math.floor(u * 7 + (row * 0.37 % 1)); return { id: `${at},${row}`, color: ["#8A5A48", "#9C6A52", "#7A4C46", "#A87A5C"][Math.abs(at * 3 + row * 5) % 4] }; } }));
        // 갑판
        stage.at([0, 1.78, 0], () => stage.sheet((u, v) => { const t = u * 2 - 1; return [t * long * 0.97, 0.75 * t * t, (v - 0.5) * 2 * half(t) * 0.96]; }, 40, 8, { color: "#B98A60", paint: (u, v) => { const row = Math.floor(v * 8); const at = Math.floor(u * 6 + row * 0.41 % 1); return { id: `${at},${row}`, color: ["#B98A60", "#C99C70", "#A87A54"][Math.abs(at + row * 2) % 3] }; } }));
        // 고물의 선실
        stage.at([3.35, 2.2, 0], { roll: 0.14 }, () => { stage.box([1.85, 1.35, 2.35], { color: "#A06A4C", sides: { 0: { paint: (u, v) => { const k = Math.floor(u / 0.62); const p = u / 0.62 - k; return v > 0.4 && v < 1.02 && p > 0.2 && p < 0.8 ? { id: `w${k},${p > 0.5}`, color: "#6FC4C8" } : { id: "r" + Math.floor(v / 0.34), color: Math.floor(v / 0.34) % 2 ? "#A06A4C" : "#B07A58" }; } } } }); stage.at([0, 1.35, 0], () => stage.box([2.05, 0.12, 2.55], { color: "#D99E58" })); for (let i = 0; i < 6; i++) stage.at([-0.9 + i * 0.36, 1.47, 1.2], () => stage.box([0.07, 0.4, 0.07], { color: "#D99E58", steps: [] })); stage.at([0, 1.87, 1.2], () => stage.box([2.0, 0.08, 0.1], { color: "#D99E58", steps: [] })); });
        // 돛대와 찢어진 돛
        const mast = (x, h, sails) => stage.at([x, 1.7, 0], { roll: 0.05 }, () => { stage.cyl(0.14, h, { color: "#7A4C46" }, { top: 0.08, sides: 14 }); sails.forEach(([y, w, drop], k) => { stage.at([0, y, 0.12], { roll: Math.PI / 2, }, () => stage.at([0, -w / 2, 0], () => stage.cyl(0.06, w, { color: "#8A5A48", steps: [] }, { sides: 10 }))); stage.at([0, y, 0.16], () => stage.sheet((u, v) => { const x2 = (u - 0.5) * w * 0.94; const torn = 1 - 0.26 * Math.abs(Math.sin(u * 9 + k * 2)) - 0.1 * Math.abs(Math.sin(u * 23)); return [x2, -v * drop * torn, 0.36 * Math.sin(v * Math.PI * 0.8) * Math.sin(Math.PI * (0.1 + u * 0.8))]; }, 48, 10, { color: "#EADFC8", steps: [0.66], paint: (u, v) => { const hole2 = Math.hypot((u - 0.66) * 1.4, v - 0.42) < 0.1; return hole2 ? { id: "tear", color: "#4C7FA8" } : { id: Math.floor(u * 5), color: Math.floor(u * 5) % 2 ? "#EADFC8" : "#D8CDBE" }; } })); }); });
        mast(-1.75, 4.2, [[3.7, 2.1, 1.1], [2.35, 2.8, 1.35]]); mast(1.15, 5.1, [[4.55, 2.1, 1.1], [3.2, 3.0, 1.5]]);
        stage.tube([[-4.6, 2.75, 0], [-6.2, 3.7, 0]], 0.1, { color: "#7A4C46" }, { sides: 12 });
        [[-1.75, 5.7, -6.0, 3.6], [1.15, 6.6, -1.75, 5.6], [1.15, 6.4, 3.6, 3.7]].forEach(([a, b, c, d]) => stage.wire([[a, b, 0], [(a + c) / 2, (b + d) / 2 - 0.3, 0], [c, d, 0]], 2.4));
      }));
      // 물풀과 산호, 보물 상자
      const weed = (x, z, h, color, k) => stage.at([x, -0.1, z], { turn: 0.2 * k }, () => stage.plate([...Array.from({ length: 22 }, (_, i) => [1, i / 21]), ...Array.from({ length: 22 }, (_, i) => [-1, 1 - i / 21])].map(([side, t]) => [Math.sin(t * 6 + k) * 0.2 * t + side * 0.17 * Math.sin(Math.PI * (0.12 + t * 0.88)) ** 0.7, t * h]), 0.03, { color, steps: [] }));
      [[-5.3, 2.0, 3.6], [-4.85, 2.5, 2.7], [-5.8, 2.6, 2.9], [-1.0, 4.4, 1.7], [-0.6, 4.7, 1.2], [4.0, 3.2, 3.0], [4.45, 3.5, 2.2], [3.6, 3.6, 2.0], [-6.4, 0.4, 4.4]].forEach(([x, z, h], k) => weed(x, z, h, ["#4FA878", "#6BC08C", "#3E9470"][k % 3], k));
      stage.at([1.1, 0.0, 4.2], { turn: -0.5, tilt: 0.05 }, () => stage.group(() => { stage.box([1.3, 0.62, 0.85], { color: "#9C5F40", sides: { 0: { paint: (u, v) => Math.abs(u - 0.65) < 0.11 && v > 0.32 ? { id: "lock", color: "#F2C25B" } : u < 0.14 || u > 1.16 || v < 0.1 ? { id: "band", color: "#D99E40" } : { id: "wood" + Math.floor(v / 0.27), color: "#9C5F40" } } } }); for (let i = 0; i < 26; i++) { const a = i * 2.399; const r = Math.sqrt(i / 26); stage.at([Math.sin(a) * r * 0.52, 0.62 + (1 - r) * 0.2, Math.cos(a) * r * 0.32], { tilt: random.range(-0.4, 0.4), roll: random.range(-0.4, 0.4) }, () => i % 7 === 3 ? stage.ball([0.1, 0.1, 0.1], { color: ["#F2587A", "#5FC8D8", "#8FD87C"][i % 3], steps: [] }, { sides: 8 }) : stage.cyl(0.13, 0.04, { color: i % 2 ? "#F9CE45" : "#F2B52C", steps: [] }, { sides: 20 })); } stage.at([0, 0.62, -0.42], { tilt: -0.95 }, () => { stage.sheet((u, v) => { const a = Math.PI * u; return [(v - 0.5) * 1.3, Math.sin(a) * 0.3, 0.42 + Math.cos(a) * -0.42]; }, 16, 1, { color: "#8A4F38", paint: (u, v) => v < 0.12 || v > 0.88 ? { id: "band" + (v > 0.5), color: "#D99E40" } : undefined }); }); }));
      [[-2.4, 4.6, "#F27C97"], [2.7, 4.7, "#F7A84B"], [-3.4, 3.2, "#B486CC"]].forEach(([x, z, color], k) => stage.at([x, -0.05, z], () => stage.group(() => { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; const h = 1.0 - Math.abs(i - 3) * 0.12; stage.tube(path([[0, 0, 0], [Math.sin(a) * h * 0.6, h * 0.5, 0.05 * (i % 2)], [Math.sin(a) * h + 0.08 * Math.sin(i * 2), h, 0]], 5), (t) => 0.095 - t * 0.025, { color, steps: [0.7] }, { sides: 12 }); stage.at([Math.sin(a) * h + 0.08 * Math.sin(i * 2), h, 0], () => stage.ball([0.085, 0.085, 0.085], { color, steps: [0.7] }, { sides: 12 })); } })));
      const school = (cx, cy, cz, n, size, tones, way) => { for (let i = 0; i < n; i++) { const a = i * 2.399; const r = Math.sqrt(i / n); stage.at([cx + Math.sin(a) * r * 1.7, cy + Math.cos(a) * r * 0.75, cz], { scale: [way, 1, 1], turn: way * 0.36, roll: 0.08 * Math.sin(i) }, () => reefFish(stage, size, { color: tones[i % 2], fin: tones[2], tall: 0.36, bands: [[0.3, 0.42, tones[2]]] })); } };
      school(-3.1, 6.3, 1.2, 7, 0.3, ["#F9C24C", "#F7A84B", "#FFE9A8"], 1); school(4.3, 2.4, 3.6, 5, 0.25, ["#F27C97", "#F59BB5", "#FFE3E4"], -1);
      [[-1.9, 2.3, 0.12], [-1.75, 2.8, 0.09], [-1.95, 3.2, 0.13], [-1.7, 3.8, 0.1]].forEach(([x, y, r]) => stage.at([x, y, 3.4], () => stage.ball([r, r, r], { color: "#DDF6F2", steps: [] }, { sides: 18 })));
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "우주선의 창가",
    category: "환상 이야기",
    set: "night",
    view: {
      eye: [0, 1.95, 5.4], target: [0, 1.62, 0], fov: 46,
      ambient: ["#AEB2F0", 0.6],
      sun: { from: [0.1, 0.8, -0.6], color: "#CFE6FF", power: 0.3, reach: 6, center: [0, 1.2, 0] },
      lamps: [{ at: [0, 3.1, 1.6], color: "#FFE3B8", power: 0.55, reach: 2.4 }],
      steps: [0.58, 0.9]
    },
    draw(stage) {
      const random = createRandom(27);
      const stars = Array.from({ length: 40 }, () => [random.range(-3.2, 3.2), random.range(0, 5), random.range(0.035, 0.055), random() < 0.4]);
      // 창밖: 지구와 달, 은하
      stage.at([0, 0, -1.2], () => stage.plate([[-3.6, 0.2], [3.6, 0.2], [3.6, 5], [-3.6, 5]], 0, { color: "#1F2558", glow: 1, paint: (u, v) => {
        const [ex, ey, er] = [-0.35, 0.55, 1.62]; const far = Math.hypot(u - ex, v - ey);
        if (far < er) { const [a, b] = [(u - ex) / er, (v - ey) / er]; const landAt = Math.sin(a * 5.2 + 1.2) + Math.sin(b * 6.1 + a * 3.1) + 0.6 * Math.sin(a * 9.0 - b * 7.3); if (Math.sin(b * 11 + a * 2.2 + 0.9 * Math.sin(a * 5)) > 0.8 && Math.sin(a * 4 + b * 5) > -0.3) return { id: "c" + Math.floor(b * 3), color: "#F4F9FF" }; return landAt > 0.75 ? { id: "land", color: landAt > 1.55 ? "#A9CB6C" : "#6BB27A" } : { id: "sea" + Math.floor((far / er) * 2.4), color: ["#3F9AD0", "#3583C2", "#2C6CAE"][Math.min(2, Math.floor((far / er) * 2.4))] }; }
        const halo = Math.floor((far - er) / 0.14); if (halo < 2) return { id: "h" + halo, color: ["#8FD0F0", "#4C7CC0"][halo] };
        if (Math.hypot(u - 1.45, v - 3.35) < 0.36) { const pit = [[1.35, 3.45, 0.09], [1.58, 3.28, 0.07], [1.42, 3.2, 0.05]].findIndex(([x, y, r]) => Math.hypot(u - x, v - y) < r); return pit >= 0 ? { id: "pit" + pit, color: "#D8CDBE" } : { id: "moon", color: "#F6EFDC" }; }
        for (const [i, [x, y, r, sharp]] of stars.entries()) { const [dx, dy] = [Math.abs(u - x), Math.abs(v - y)]; if (sharp ? (dx / (r * 2)) ** 0.7 + (dy / (r * 2)) ** 0.7 < 1 : Math.hypot(dx, dy) < r) return { id: "st" + i, color: "#FFF3C4" }; }
        const band = Math.floor((v + u * 0.55 + Math.sin(u * 2.2) * 0.2) / 0.62); return { id: "n" + band, color: ["#1F2558", "#2A2F6C", "#3A3580", "#54408F", "#3A3580", "#2A2F6C"][((band % 6) + 6) % 6] };
      } }));
      // 여섯모 창틀
      const hex = (r) => Array.from({ length: 6 }, (_, k) => [Math.sin(k / 6 * TAU) * r, Math.cos(k / 6 * TAU) * r]);
      const wall = { color: "#C9CDE6", steps: [0.58, 0.9] };
      const [cy, R] = [2.35, 1.72];
      const corners = hex(R);
      corners.forEach(([x, y], k) => { const [x2, y2] = corners[(k + 1) % 6]; const out = 2.6; stage.at([0, cy, -0.5], () => stage.plate([[x, y], [x2, y2], [x2 * out, y2 * out], [x * out, y * out]], 0.06, { ...wall, color: k % 2 ? "#C9CDE6" : "#B8BDDC" })); stage.tube([[x, cy + y, -0.36], [x2, cy + y2, -0.36]], 0.13, { color: "#8088BC", steps: [0.6] }, { sides: 12 }); stage.at([x, cy + y, -0.3], () => stage.ball([0.17, 0.17, 0.12], { color: "#F2C25B", steps: [] }, { sides: 18 })); stage.tube([[x * 1.06, cy + y * 1.06, -0.4], [x * 2.4, cy + y * 2.4, -0.3]], 0.05, { color: "#8088BC", steps: [] }, { sides: 8 }); });
      for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * TAU; stage.at([Math.sin(a) * 2.06, cy + Math.cos(a) * 2.06, -0.42], { roll: -a }, () => { stage.box([0.7, 0.2, 0.05], { color: "#DDE0F2", steps: [] }); [-0.2, 0, 0.2].forEach((x, i) => stage.at([x, 0.1, 0.05], () => stage.plate(circle(0.055, 16), 0.02, { color: ["#F2704B", "#F9C93C", "#5FC8B4"][(i + k) % 3], steps: [] }))); }); }
      // 조종석
      stage.at([0, 0, 0.55], () => stage.group(() => {
        stage.at([0, 0, 0], () => stage.box([4.6, 0.55, 0.9], { color: "#6A70AC", steps: [0.6] }));
        stage.at([0, 0.55, 0.05], { tilt: 0.42 }, () => { stage.box([4.5, 0.08, 0.95], { color: "#8088BC" }); stage.at([0, 0.085, 0], () => { [[-1.45, 0.95], [0, 1.3], [1.45, 0.95]].forEach(([x, w], k) => stage.at([x, 0, -0.06], flatDown, () => { stage.plate([[-w / 2, -0.24], [w / 2, -0.24], [w / 2, 0.26], [-w / 2, 0.26]], 0.03, { color: "#2A3F6C", steps: [] }); stage.at([0, 0, 0.032], () => { if (k === 1) { [0.2, 0.13, 0.06].forEach((r, i) => stage.at([0, 0, i * 0.003], () => stage.plate(circle(r, 32), 0, { color: ["#3E7EA8", "#5FC8D8", "#D8F6EE"][i], steps: [] }))); [-0.42, 0.42].forEach((x2) => [-0.12, 0, 0.12].forEach((y2, i) => stage.at([x2, y2, 0], () => stage.plate([[-0.14, -0.03], [0.14 - i * 0.05, -0.03], [0.14 - i * 0.05, 0.03], [-0.14, 0.03]], 0, { color: ["#F9C93C", "#5FC8B4", "#F2704B"][i], steps: [] })))); } else for (let i = 0; i < 5; i++) stage.at([-0.34 + i * 0.17, -0.18, 0], () => stage.plate([[-0.05, 0], [0.05, 0], [0.05, 0.12 + 0.24 * Math.abs(Math.sin(i * 1.9 + k))], [-0.05, 0.12 + 0.24 * Math.abs(Math.sin(i * 1.9 + k))]], 0, { color: i % 2 ? "#5FC8B4" : "#F9C93C", steps: [] })); }); })); for (let i = 0; i < 9; i++) stage.at([-0.96 + i * 0.24, 0.02, 0.36], () => stage.cyl(0.062, 0.05, { color: ["#F2704B", "#F9C93C", "#5FC8B4", "#F59BB5"][i % 4], steps: [] }, { sides: 18 })); }); });
      }));
      // 의자 둘과 그 사이에서 떠다니는 것들
      [-1.12, 1.12].forEach((x) => stage.at([x, 0, 2.1], { turn: Math.PI + (x > 0 ? -0.2 : 0.2) }, () => stage.group(() => { const k = (value, p) => Math.sign(value) * Math.abs(value) ** p; const pad = (w, h, d, color) => stage.sheet((u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; return [w / 2 * k(Math.cos(b), 0.36) * k(Math.sin(a), 0.36), h / 2 + h / 2 * k(Math.sin(b), 0.36), d / 2 * k(Math.cos(b), 0.36) * k(Math.cos(a), 0.36)]; }, 40, 20, { color, steps: [0.6, 0.92] }); stage.at([0, 0.45, 0], () => pad(1.0, 0.26, 0.9, "#E8785A")); stage.at([0, 0.55, -0.42], { tilt: -0.12 }, () => { pad(1.0, 1.35, 0.24, "#E8785A"); stage.at([0, 1.32, 0], () => pad(0.62, 0.36, 0.2, "#F7C978")); }); [-0.56, 0.56].forEach((a) => stage.at([a, 0.72, 0], () => pad(0.17, 0.14, 0.75, "#8088BC"))); stage.cyl(0.13, 0.5, { color: "#8088BC" }); })));
      stage.at([0.05, 1.42, 1.9], { roll: 0.35, tilt: 0.3 }, () => stage.group(() => { stage.cyl(0.11, 0.24, { color: "#FFFDF6" }, { sides: 24 }); stage.tube(path([[0.1, 0.2, 0], [0.2, 0.18, 0], [0.2, 0.07, 0], [0.1, 0.05, 0]], 4), 0.02, { color: "#FFFDF6", steps: [] }, { sides: 8 }); stage.at([0, 0.241, 0], () => stage.lathe([[0.09, 0], [0, 0.001]], { color: "#8A5236", steps: [] })); }));
      [[0.24, 1.86, 0.07], [0.14, 2.04, 0.05], [0.3, 2.12, 0.04]].forEach(([x, y, r]) => stage.at([x, y, 1.9], () => stage.ball([r, r, r], { color: "#8A5236", steps: [] }, { sides: 14 })));
      stage.at([-0.42, 1.2, 2.2], { roll: -0.5, turn: 0.4 }, () => { stage.box([0.34, 0.44, 0.06], { color: "#5FC8B4", steps: [] }); stage.at([0, 0.1, 0.062], () => stage.plate([[-0.1, 0], [0.1, 0], [0.1, 0.24], [-0.1, 0.24]], 0, { color: "#FFF1DC", steps: [] })); });
      [[-2.15, 0.0], [2.15, 0.0]].forEach(([x]) => stage.at([x, 0.6, 1.0], () => stage.group(() => { pot(stage, 0.2, 0.3, "#F7C978"); stage.at([0, 0.27, 0], () => plant(stage, random, { count: 10, length: 0.5, wide: 0.22, colors: ["#5FA653", "#7DBE6E", "#4A8F5C"], stem: 0.1 })); })));
      stage.at([0, -0.02, 2], () => stage.box([9, 0.02, 7], { color: "#7078B4", paint: (u, v) => { const [a, b] = [Math.floor(u / 0.75), Math.floor(v / 0.75)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#7078B4" : "#8088C4" }; } }));
    },
    engrave: { limit: 32, least: 420 }
  },
  {
    title: "로켓이 떠나는 별",
    category: "환상 이야기",
    set: "candy",
    view: {
      eye: [-0.6, 2.4, 11.4], target: [0.1, 2.75, 0], fov: 40,
      ambient: ["#B6B0F0", 0.64],
      sun: { from: [-0.7, 0.8, 0.6], color: "#FFE3BC", power: 0.52, reach: 9, center: [0, 1.6, 0] },
      steps: [0.62, 0.96],
      sky: (() => { const random = createRandom(37); const stars = Array.from({ length: 24 }, () => [random(), random() * 0.6, random.range(0.009, 0.013), random() < 0.45]); return (x, y) => { const [px, py] = [0.2, 0.17]; const [dx, dy] = [x - px, (y - py) * 1.34]; const [a, b] = [dx * Math.cos(0.35) + dy * Math.sin(0.35), dy * Math.cos(0.35) - dx * Math.sin(0.35)]; const ring2 = Math.hypot(a / 0.21, b / 0.048); const inRing = ring2 < 1 && ring2 > 0.68; if (Math.hypot(dx, dy) < 0.115 && !(inRing && b > 0)) { const k = Math.floor((b + 0.115) / 0.046); return { id: "p" + k, color: ["#F7B68C", "#F2A08B", "#FBCDA4", "#E58A86", "#F7B68C"][k] }; } if (inRing) return { id: "ring" + (ring2 > 0.84), color: ring2 > 0.84 ? "#FFE9B4" : "#D9A6D0" }; if (Math.hypot(x - 0.86, (y - 0.1) * 1.34) < 0.045) return { id: "small", color: "#8FD8D0" }; for (const [i, [sx, sy, r, sharp]] of stars.entries()) { const [u, v] = [Math.abs(x - sx), Math.abs(y - sy) * 1.34]; if (sharp ? (u / (r * 2.2)) ** 0.7 + (v / (r * 2.2)) ** 0.7 < 1 : Math.hypot(u, v) < r) return { id: "s" + i, color: "#FFF3C4" }; } const k = Math.floor((y + 0.03 * Math.sin(x * 5 + 1) + 0.012 * Math.sin(x * 13)) / 0.115); return { id: "b" + k, color: ["#2F2A6C", "#3E347E", "#574294", "#7854A6", "#A06CB4", "#CC8CB8"][Math.max(0, Math.min(5, k))] }; }; })()
    },
    draw(stage) {
      const random = createRandom(47);
      const rise = (x, z) => 0.3 * Math.sin(x * 0.7 + 1) * Math.cos(z * 0.5) + 0.12 * Math.sin(z * 1.1 + x) - 0.0035 * x * x;
      stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 30, -12 + v * 20]; return [x, rise(x, z), z]; }, 70, 50, { color: "#E8A0B4", steps: [0.66], paint: (u, v) => { const [x, z] = [(u - 0.5) * 30, -12 + v * 20]; const pits = [[-2.6, 2.6, 0.95], [2.9, 3.6, 0.8], [3.7, -1.6, 1.2], [-4.3, -1.8, 1.1], [0.9, 5.2, 0.55]]; for (const [i, [a, b, r]] of pits.entries()) { const far = Math.hypot(x - a, z - b); if (far < r) return { id: "pit" + i, color: "#C9789C" }; if (far < r * 1.24) return { id: "rim" + i, color: "#F9C3C4" }; } const k = Math.floor((z + Math.sin(x * 0.6) * 0.6) / 1.7); return { id: k, color: ["#E8A0B4", "#DC90AA", "#F0B2BE"][Math.abs(k) % 3] }; } });
      [[-5.4, -9, 3.4, 4.2, "#B06CA4"], [5.6, -10, 3.8, 5.0, "#9C60A2"], [2.2, -11.5, 3.0, 3.2, "#C27CAC"]].forEach(([x, z, r, h, color], k) => stage.at([x, -0.6, z], { turn: k }, () => stage.lathe([[r, 0], [r * 0.62, h * 0.5], [r * 0.26, h * 0.86], [0, h]], { color, steps: [0.6, 0.86] }, { sides: 7 })));
      // 로켓
      stage.at([0.25, 2.0, -0.5], { roll: -0.1 }, () => stage.group(() => {
        stage.lathe([[0.62, 0], [0.86, 0.5], [0.95, 1.2], [0.86, 2.05], [0.58, 2.85], [0.22, 3.4], [0, 3.62]], { color: "#FFFDF6", steps: [0.62, 0.96], paint: (u, v) => v > 2.72 ? { id: "nose", color: "#F2604B" } : v < 0.42 ? { id: "tail", color: "#F2604B" } : v > 0.56 && v < 0.74 ? { id: "belt", color: "#5FB8D0" } : undefined }, { sides: 60 });
        stage.at([0, -0.24, 0], () => stage.lathe([[0.52, 0], [0.4, 0.26]], { color: "#7C80B4" }, { sides: 40 }));
        [0.55, 2.65, 4.74].forEach((a) => stage.at([0, 0, 0], { turn: a - Math.PI / 2 }, () => stage.at([0.72, 0, -0.06], () => stage.plate([[0.0, 0.95], [0.02, 0.15], [0.42, -0.62], [0.82, -0.72], [0.74, 0.1], [0.42, 0.72]], 0.12, { color: "#F2604B" }))));
        [[2.0, 0.27], [1.25, 0.2]].forEach(([y, r]) => stage.at([0, y, y > 1.5 ? 0.86 : 0.94], { tilt: y > 1.5 ? -0.16 : 0 }, () => { stage.at([0, 0, -0.04], () => stage.tube(circle(r, 36).map(([a, b]) => [a, b, 0.03]), 0.06, { color: "#F9C24C", steps: [] }, { sides: 10, isClosed: true })); stage.plate(circle(r, 32), 0.02, { color: "#8FD8E8", steps: [], paint: (u, v) => ({ id: u + v > 0.06, color: u + v > 0.06 ? "#C4EEF2" : "#6FC0DC" }) }); }));
      }));
      // 불꽃과 연기
      stage.at([0.42, 1.8, -0.5], () => { [[0.5, 1.75, "#F2704B", -0.05], [0.34, 1.3, "#F9A93C", 0.12], [0.18, 0.86, "#FFF0A8", 0.26]].forEach(([r, h, color, z]) => stage.at([0, 0, z], () => stage.plate([[-r * 0.8, 0], [-r, -h * 0.3], [-r * 0.55, -h * 0.55], [-r * 0.5, -h * 0.82], [0, -h], [r * 0.45, -h * 0.76], [r * 0.62, -h * 0.5], [r, -h * 0.3], [r * 0.8, 0]], 0.02, { color, glow: 1 }))); });
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; const k = i % 3; const r = 0.62 + k * 0.62; const s = 0.6 - k * 0.09 + random.range(-0.08, 0.1); stage.at([0.45 + Math.sin(a) * r * 1.55, 0.12 + s * 0.45, -0.4 + Math.cos(a) * r * 0.9], () => stage.ball([s, s * 0.84, s * 0.8], { color: ["#FFF1E6", "#FBDCD8", "#F3C8D2"][k], steps: [0.7] }, { sides: 34 })); }
      // 안테나 달린 집과 수정, 탐사차
      stage.at([-3.0, rise(-3, -2.2), -2.4], () => stage.group(() => { stage.lathe([[1.15, 0], [1.15, 0.26], [1.06, 0.3]], { color: "#7C80B4" }); stage.at([0, 0.28, 0], () => stage.ball([1.05, 1.02, 1.05], { color: "#8FD8E8", steps: [0.62], paint: (u, v) => { const [a, b] = [Math.floor(u * 10), Math.floor(v * 7)]; return { id: `${a},${b}`, color: (a + b) % 2 ? "#8FD8E8" : "#B4E8EE" }; } }, { sides: 50, from: 0 })); stage.at([0, 0, 1.05], () => { stage.box([0.62, 0.82, 0.4], { color: "#F9C24C" }); stage.at([0, 0.06, 0.2], () => stage.plate([[-0.2, 0], [0.2, 0], [0.2, 0.62], [-0.2, 0.62]], 0.01, { color: "#5C5CA0", steps: [] })); }); stage.at([0, 1.28, 0], () => { stage.cyl(0.035, 0.7, { color: "#7C80B4", steps: [] }, { sides: 8 }); stage.at([0, 0.72, 0], () => stage.ball([0.1, 0.1, 0.1], { color: "#F2604B", steps: [] }, { sides: 14 })); }); }));
      [[2.7, 0.6, 0.9], [-1.55, 3.4, 0.62], [3.6, 2.2, 0.72]].forEach(([x, z, h], k) => stage.at([x, rise(x, z) - 0.06, z], () => { [[0, 0, 1, 0], [0.3, 0.12, 0.66, -0.36], [-0.28, 0.1, 0.72, 0.32]].forEach(([a, b, s, roll]) => stage.at([a * h, 0, b * h], { roll, turn: k }, () => crystal(stage, 0.21 * h * (0.7 + s * 0.3), 1.5 * h * s, [["#8FD8D0", "#6FC0C8", "#B4ECE0"], ["#C6A0E8", "#A67CD4", "#DCC2F4"], ["#F9D37C", "#F2B95C", "#FBE4A8"]][k], { tip: 0.32 }))); }));
      stage.at([1.85, rise(1.85, 4.1) + 0.02, 4.1], { turn: -0.55, scale: 0.9 }, () => stage.group(() => { [-0.52, 0, 0.52].forEach((x) => [-0.36, 0.36].forEach((z) => stage.at([x, 0.2, z], { tilt: Math.PI / 2 }, () => stage.at([0, -0.08, 0], () => { stage.cyl(0.2, 0.16, { color: "#5C5CA0" }, { sides: 24 }); stage.at([0, 0.161, 0], () => stage.lathe([[0.1, 0], [0, 0.001]], { color: "#F9C24C", steps: [] }, { sides: 18 })); })))); stage.at([0, 0.32, 0], () => stage.box([1.35, 0.24, 0.6], { color: "#FFFDF6" })); stage.at([-0.36, 0.56, 0], () => { stage.cyl(0.035, 0.5, { color: "#7C80B4", steps: [] }, { sides: 8 }); stage.at([0, 0.5, 0], () => { stage.box([0.36, 0.2, 0.22], { color: "#F2604B" }); [-0.08, 0.08].forEach((x) => stage.at([x, 0.1, 0.112], () => stage.plate(circle(0.055, 16), 0.01, { color: "#8FD8E8", steps: [] }))); }); }); stage.at([0.3, 0.57, 0], { tilt: 0.3 }, () => stage.box([0.62, 0.03, 0.7], { color: "#4C7CC0", steps: [], paint: (u, v) => ({ id: `${Math.floor(u / 0.31)},${Math.floor(v / 0.35)}`, color: "#4C7CC0" }) })); }));
    },
    engrave: { limit: 32, least: 185 }
  },
  {
    title: "나무 위의 집",
    category: "환상 이야기",
    set: "autumn",
    view: {
      eye: [-3.2, 3.0, 10.6], target: [0.1, 3.0, 0], fov: 42,
      ambient: ["#BDBCEE", 0.6],
      sun: { from: [-0.6, 0.85, 0.65], color: "#FFE9BC", power: 0.6, reach: 9, center: [0, 2.6, 0] },
      lamps: [{ at: [0.4, 3.9, 1.5], color: "#FFCE7E", power: 0.45, reach: 1.6 }],
      steps: [0.6, 0.94],
      sky: (x, y) => { const far = Math.hypot(x - 0.76, (y - 0.24) * 1.34); const k = far < 0.1 ? 0 : 1 + Math.min(5, Math.floor((far - 0.1) / 0.13)); return { id: "f" + k, color: ["#FFFBE0", "#FFEFC0", "#FFDDAE", "#F9C6AC", "#E2B0BE", "#BFA6CE", "#A09CCE"][k] }; }
    },
    draw(stage) {
      const random = createRandom(57);
      const hill = (z, color, f) => stage.at([0, 0, z], () => stage.plate([[-24, -3], [24, -3], ...Array.from({ length: 60 }, (_, i) => { const x = 24 - i * 48 / 59; return [x, f(x)]; })], 0, { color, steps: [] }));
      hill(-22, "#9C94C6", (x) => 3.0 + 1.3 * Math.sin(x * 0.3 + 1)); hill(-17, "#8AA0A8", (x) => 1.7 + 0.8 * Math.sin(x * 0.4 + 3)); hill(-12, "#7FAE88", (x) => 0.7 + 0.4 * Math.sin(x * 0.6));
      stage.sheet((u, v) => { const [x, z] = [(u - 0.5) * 26, -11 + v * 20]; return [x, 0.25 * Math.sin(x * 0.5) * Math.cos(z * 0.4) - 0.1, z]; }, 50, 40, { color: "#9CC47A", steps: [0.64], paint: (u, v) => { const k = Math.floor((v * 20 + Math.sin(u * 14) * 0.7) / 1.6); return { id: k, color: k % 2 ? "#9CC47A" : "#8AB66C" }; } });
      const bark = { color: "#8A5F52", steps: [0.6], paint: (u, v) => { const k = Math.floor(u / TAU * 9 + Math.sin(v * 5) * 0.3); return { id: k, color: ["#8A5F52", "#7A5450", "#9C6E5A"][Math.abs(k) % 3] }; } };
      // 줄기와 굵은 가지, 뿌리
      stage.lathe([[1.25, -0.1], [0.86, 0.45], [0.68, 1.3], [0.66, 2.6], [0.72, 3.4], [0.5, 4.6], [0.34, 6.2], [0, 6.4]], bark, { sides: 44 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; stage.tube(path([[Math.sin(a) * 0.6, 0.55, Math.cos(a) * 0.6], [Math.sin(a) * 1.15, 0.16, Math.cos(a) * 1.15], [Math.sin(a) * 1.9, -0.06, Math.cos(a) * 1.9]], 5), (t) => 0.26 * (1.1 - t * 0.8), { color: i % 2 ? "#7A5450" : "#8A5F52", steps: [0.6] }, { sides: 14 }); }
      [[[0, 2.0, 0], [-1.3, 2.7, 0.3], [-2.4, 3.9, 0.2]], [[0, 4.2, 0], [1.4, 5.2, -0.2], [2.4, 6.0, -0.4]], [[0, 4.6, 0], [-1.2, 5.6, -0.2], [-1.9, 6.4, -0.2]]].forEach((line) => stage.tube(path(line, 7), (t) => 0.27 * (1.2 - t * 0.75), { color: "#8A5F52", steps: [0.6] }, { sides: 16 }));
      // 마루와 난간
      const deck = 2.55;
      stage.at([0.25, deck, 0.35], () => stage.group(() => { stage.at([0, 0, 0], flatDown, () => stage.plate(circle(2.15, 48), 0.16, { color: "#C98B5A", steps: [0.64], paint: (u) => { const k = Math.floor(u / 0.36); return { id: k, color: ["#C98B5A", "#D99E68", "#B97A4C"][Math.abs(k) % 3] }; } })); for (let i = 0; i < 15; i++) { const a = -0.35 + i / 18 * TAU; if (i === 3 || i === 4) continue; stage.at([Math.sin(a) * 2.02, 0.16, Math.cos(a) * 2.02], () => stage.box([0.09, 0.66, 0.09], { color: "#A8693F", steps: [] })); } stage.tube(Array.from({ length: 34 }, (_, i) => { const a = 1.62 + i / 33 * 4.0; return [Math.sin(a) * 2.02, 0.84, Math.cos(a) * 2.02]; }), 0.06, { color: "#A8693F", steps: [] }, { sides: 8 }); }));
      [[-0.9, 1.3], [1.4, 1.3]].forEach(([x, z]) => stage.tube([[x * 0.4, 1.35, z * 0.4], [x * 1.25, deck, z]], 0.09, { color: "#A8693F" }, { sides: 10 }));
      // 집
      stage.at([0.5, deck + 0.16, 0.05], { turn: -0.12 }, () => stage.group(() => {
        const [w, h, d] = [2.3, 1.65, 1.9];
        stage.box([w, h, d], { color: "#F2D29C", paint: (u, v) => { const k = Math.floor(v / 0.275); return { id: k, color: k % 2 ? "#F2D29C" : "#EBC488" }; } });
        [-1, 1].forEach((s) => stage.at([0, h, s * d / 2], { turn: s < 0 ? Math.PI : 0 }, () => stage.plate([[-w / 2, 0], [w / 2, 0], [0, 1.25]], 0.02, { color: "#EBC488", paint: (u, v) => { const k = Math.floor(v / 0.275); return { id: k, color: k % 2 ? "#F2D29C" : "#EBC488" }; } })));
        [1, -1].forEach((s) => stage.sheet((u, v) => [s * v * (w / 2 + 0.42), h + 1.42 - v * 1.72 + 0.05 * Math.sin(u * 9), (u - 0.5) * (d + 0.75)], 10, 8, { color: "#5E8C94", steps: [0.62], paint: (u, v) => { const row = Math.floor(v * 5); const k = Math.floor(u * 7 + (row % 2) * 0.5); return { id: `${k},${row}`, color: ["#5E8C94", "#6F9DA2", "#507C88"][(k + row * 2) % 3] }; } }));
        stage.at([-0.5, 0, d / 2 + 0.01], () => { stage.plate([[-0.34, 0], [0.34, 0], [0.34, 0.95], [0.2, 1.2], [0, 1.28], [-0.2, 1.2], [-0.34, 0.95]], 0.06, { color: "#C9524A" }); stage.at([0.2, 0.6, 0.07], () => stage.ball([0.045, 0.045, 0.045], { color: "#F2C25B", steps: [] }, { sides: 10 })); });
        stage.at([0.56, 0.55, d / 2 + 0.01], () => { stage.box([0.78, 0.72, 0.05], { color: "#A8693F" }); stage.at([0, 0.07, 0.052], () => stage.plate([[-0.31, 0], [0.31, 0], [0.31, 0.58], [-0.31, 0.58]], 0, { color: "#FFE09A", glow: 1, paint: (u, v) => ({ id: `${u > 0},${v > 0.29}`, color: (u > 0) === (v > 0.29) ? "#FFE09A" : "#FFF0C0" }) })); stage.at([0, -0.18, 0.1], () => stage.box([0.8, 0.16, 0.2], { color: "#A8693F" })); for (let i = 0; i < 6; i++) stage.at([-0.3 + i * 0.12, 0.04, 0.12], () => stage.ball([0.085, 0.085, 0.085], { color: ["#F2704B", "#F9C24C", "#F59BB5"][i % 3], steps: [] }, { sides: 12 })); });
        stage.at([0, h + 0.5, d / 2 + 0.02], () => stage.plate(circle(0.24, 30), 0.03, { color: "#FFE09A", glow: 1, paint: (u, v) => ({ id: `${u > 0},${v > 0}`, color: (u > 0) === (v > 0) ? "#FFE09A" : "#FFF0C0" }) }));
        stage.at([-w / 2 + 0.05, 1.22, d / 2 + 0.24], () => { stage.wire([[0, 0.3, -0.2], [0, 0.3, 0.05], [0, 0.18, 0.05]], 2); stage.at([0, -0.06, 0.05], () => stage.lathe([[0.07, 0], [0.11, 0.04], [0.11, 0.2], [0.05, 0.26], [0, 0.27]], { color: "#FFE09A", glow: 1 }, { sides: 14 })); });
      }));
      // 사다리와 그네, 전구 줄
      stage.group(() => { [-0.22, 0.22].forEach((x) => stage.tube([[-0.72 + x, 0, 3.35], [-0.35 + x, deck + 0.25, 2.3]], 0.05, { color: "#A8693F", steps: [] }, { sides: 8 })); for (let i = 1; i < 9; i++) { const t = i / 9; stage.at([lerp(-0.72, -0.35, t), t * (deck + 0.25), lerp(3.35, 2.3, t)], () => stage.box([0.46, 0.06, 0.09], { color: "#D99E68", steps: [] })); } });
      stage.group(() => { [-0.26, 0.26].forEach((x) => stage.wire([[-2.35 + x, 3.7, 0.3], [-2.35 + x, 1.0, 0.7]], 2.6)); stage.at([-2.35, 0.95, 0.7], () => stage.box([0.72, 0.07, 0.3], { color: "#E8785A", steps: [] })); });
      // 잎 무더기
      const tones = ["#E8913A", "#F2B04C", "#D9663F", "#F7C96A", "#C9823C"];
      [[-2.5, 4.6, 0.2, 1.05], [-1.7, 6.2, -0.3, 1.25], [-0.2, 7.0, -0.4, 1.3], [1.5, 6.7, -0.4, 1.25], [2.7, 5.9, -0.3, 1.1], [-3.0, 5.7, -0.5, 0.85], [0.5, 6.1, -1.3, 1.25], [3.2, 4.9, -0.9, 0.8]].forEach(([x, y, z, r], i) => stage.at([x, y, z], { turn: i }, () => stage.sheet((u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; const k = r * (1 + 0.06 * Math.sin(a * 7 + b * 5 + i)); return [k * Math.cos(b) * Math.sin(a), k * 0.84 * Math.sin(b), k * Math.cos(b) * Math.cos(a)]; }, 50, 24, { color: tones[i % 5], steps: [0.62, 0.95], paint: (u, v) => { const c = cells(0.13, ["a", "b", "c", "d", "e"], i + 2)(u * 1.8 * Math.sin(Math.PI * (0.12 + v * 0.76)), v * 0.9); return c.color === "a" || c.color === "b" ? { id: c.id, color: tones[(i + (c.color === "a" ? 1 : 2)) % 5] } : undefined; } })));
      for (let i = 0; i < 13; i++) stage.at([random.range(-3.4, 3), 0.05, random.range(2.4, 5.4)], { turn: i * 1.3, tilt: -0.1 }, () => leaf(stage, 0.36, 0.2, tones[i % 5], { bend: 0.2 }));
      [[-1.9, 3.3], [2.0, 3.0], [2.5, 2.4]].forEach(([x, z], k) => stage.at([x, 0, z], () => stage.group(() => { stage.lathe([[0.1, 0], [0.08, 0.26]], { color: "#FFF1DC" }, { sides: 18 }); stage.at([0, 0.24, 0], () => stage.lathe([[0.27, 0], [0.24, 0.12], [0.1, 0.22], [0, 0.24]], { color: "#D9524A", steps: [0.7], paint: (u, v) => Math.hypot(((u * 5 / TAU + v * 3) % 1) - 0.5, (v - 0.1) * 6) < 0.32 ? { id: Math.floor(u * 5 / TAU + v * 3), color: "#FFF6EA" } : undefined }, { sides: 36 })); })));
    },
    engrave: { limit: 32, least: 180 }
  },
  {
    title: "유리병 속의 정원",
    category: "꽃과 식물",
    set: "forest",
    view: {
      eye: [0.3, 1.9, 6.2], target: [0, 1.22, 0], fov: 37,
      ambient: ["#C4C6F2", 0.64],
      sun: { from: [-0.6, 0.95, 0.6], color: "#FFF1D2", power: 0.56, reach: 4, center: [0, 1, 0] },
      steps: [0.64, 1.0]
    },
    draw(stage) {
      const random = createRandom(67);
      stage.at([0, 0, -1.7], () => stage.plate([[-5, -1], [5, -1], [5, 5], [-5, 5]], 0, { color: "#F2D9CC", steps: [], paint: (u, v) => { const far = Math.hypot(u - 0.1, (v - 1.75) * 1.0); const k = Math.floor(far / 0.62); return { id: k, color: ["#FBEBD8", "#F9DFCB", "#F3CFC0", "#EBBEB8", "#DFAFB4", "#D0A2B2"][Math.min(5, k)] }; } }));
      stage.at([0, -0.12, 0.9], () => stage.box([9, 0.12, 5.2], { color: "#B9785A", paint: planks(["#B9785A", "#C98A66", "#A86A50"], 0.5, 2.4) }));
      // 병 뒤쪽 유리, 안의 흙과 풀, 그리고 앞쪽 유리의 테두리
      const jar = [[0, 0.02], [0.98, 0.02], [1.14, 0.12], [1.18, 0.4], [1.16, 1.45], [1.0, 1.86], [0.68, 2.08], [0.62, 2.2]];
      const wallAt = (v) => { const at = v * (jar.length - 1); const k = Math.min(jar.length - 2, Math.floor(at)); return [lerp(jar[k][0], jar[k + 1][0], at - k), lerp(jar[k][1], jar[k + 1][1], at - k)]; };
      stage.sheet((u, v) => { const a = Math.PI * (0.5 + u); const [r, y] = wallAt(v); return [Math.sin(a) * r, y, Math.cos(a) * r]; }, 60, 28, { color: "#D8EEF0", steps: [], glow: 1, paint: (u, v) => { const [, y] = wallAt(v); const k = Math.floor((y + 0.1 * Math.sin(u * 7)) / 0.62); return { id: k, color: k % 2 ? "#D8EEF0" : "#C6E4EA" }; } });
      stage.lathe([[0, 0.05], [1.1, 0.06], [1.12, 0.22], [0, 0.22]], { color: "#C9BEB4", steps: [0.7], paint: cells(0.15, ["#C9BEB4", "#B4A8A8", "#DDD3C6", "#A89CA4"], 3) });
      stage.lathe([[1.12, 0.22], [1.14, 0.42], [0, 0.44]], { color: "#7A5448", steps: [0.7] }); stage.lathe([[1.14, 0.42], [1.13, 0.5], [0.8, 0.62], [0.3, 0.7], [0, 0.7]], { color: "#8FBE6A", steps: [0.7], paint: cells(0.24, ["#8FBE6A", "#7DAE5C", "#A3CC7C"], 8) });
      const top = (x, z) => 0.7 - 0.2 * Math.hypot(x, z) ** 2;
      const grow = (x, z, fn) => stage.at([x, top(x, z) - 0.03, z], fn);
      // 고사리, 다육, 버섯, 작은 집
      grow(-0.42, -0.15, () => { for (let i = 0; i < 9; i++) { const a = i * 2.399; stage.at([0, 0, 0], { turn: a, tilt: -0.55 - (i % 3) * 0.28 }, () => { const long = 0.86 + (i % 3) * 0.16; stage.tube(path([[0, 0, 0], [0, long * 0.5, 0.06], [0, long, 0.26]], 5), 0.014, { color: "#3E8A5C", steps: [] }, { sides: 6 }); for (let k = 1; k < 9; k++) { const t = k / 9; const w = 0.25 * Math.sin(Math.PI * (0.2 + t * 0.74)); [-1, 1].forEach((s) => stage.at([0, long * t, 0.26 * t * t], { roll: -s * 1.05 }, () => stage.plate([[-0.035, 0], [0.035, 0], [0.028, w * 0.7], [0, w], [-0.028, w * 0.7]], 0.004, { color: k % 2 ? "#5FAE72" : "#4C9C66", steps: [] }))); } }); } });
      grow(0.44, 0.42, () => { for (let k = 0; k < 24; k++) { const r = Math.sqrt(k / 24); stage.at([0, 0.03, 0], { turn: k * 2.399, tilt: -1.32 * r - 0.1 }, () => leaf(stage, 0.17 + r * 0.17, 0.12, ["#9CD0B4", "#7FBFA4", "#B9DEC4"][k % 3], { bend: -0.6, fold: 0.3, tip: 1.0 })); } });
      grow(-0.05, 0.72, () => { for (let k = 0; k < 14; k++) { const r = Math.sqrt(k / 14); stage.at([0, 0.02, 0], { turn: k * 2.399, tilt: -1.3 * r - 0.1 }, () => leaf(stage, 0.11 + r * 0.1, 0.09, ["#E8A0B4", "#D98AA4", "#F3BCC6"][k % 3], { bend: -0.6, fold: 0.3 })); } });
      [[-0.6, 0.52, 1.0], [-0.38, 0.66, 0.72], [0.82, 0.1, 0.85]].forEach(([x, z, s]) => grow(x, z, () => stage.group(() => { stage.lathe([[0.05 * s, 0], [0.038 * s, 0.24 * s]], { color: "#FFF1DC" }, { sides: 16 }); stage.at([0, 0.21 * s, 0], () => stage.lathe([[0.17 * s, 0], [0.15 * s, 0.08 * s], [0.07 * s, 0.15 * s], [0, 0.17 * s]], { color: "#E2536A", steps: [], paint: (u, v) => { const k = u / TAU * 7 + Math.floor(v / (0.07 * s)) * 0.5; return Math.hypot((k % 1) - 0.5, ((v / (0.07 * s)) % 1) - 0.5) < 0.27 ? { id: Math.floor(k) + "," + Math.floor(v / (0.07 * s)), color: "#FFF6EA" } : undefined; } }, { sides: 40 })); })));
      grow(0.34, -0.22, () => stage.at([0, 0.02, 0], { turn: -0.4 }, () => stage.group(() => { stage.box([0.46, 0.4, 0.4], { color: "#FFF1DC" }); stage.at([0, 0.4, 0.2], () => stage.plate([[-0.23, 0], [0.23, 0], [0, 0.27]], 0.01, { color: "#FFF1DC" })); [1, -1].forEach((s) => stage.sheet((u, v) => [s * v * 0.33, 0.7 - v * 0.38, (u - 0.5) * 0.54], 1, 4, { color: "#E8785A", paint: (u, v) => ({ id: `${Math.floor(u * 3)},${Math.floor(v * 3)}`, color: (Math.floor(u * 3) + Math.floor(v * 3)) % 2 ? "#E8785A" : "#D9654C" }) })); stage.at([-0.07, 0, 0.205], () => stage.plate([[-0.07, 0], [0.07, 0], [0.07, 0.24], [-0.07, 0.24]], 0.01, { color: "#4F8FA8", steps: [] })); stage.at([0.12, 0.13, 0.205], () => stage.plate([[-0.055, 0], [0.055, 0], [0.055, 0.12], [-0.055, 0.12]], 0.01, { color: "#F9D37C", steps: [] })); })));
      grow(0.08, -0.6, () => { stage.tube(path([[0, 0, 0], [0.05, 0.4, 0], [-0.02, 0.85, 0.05]], 6), (t) => 0.05 * (1.2 - t * 0.6), { color: "#8A5F52", steps: [] }, { sides: 10 }); [[0, 0.98, 0.06, 0.27], [0.24, 0.8, 0.05, 0.19], [-0.24, 0.84, 0, 0.18]].forEach(([x, y, z, r], k) => stage.at([x, y, z], () => stage.ball([r, r * 0.84, r], { color: ["#6FB38C", "#86C49A", "#5CA27C"][k], steps: [0.7] }, { sides: 30 }))); });
      [[0.62, 0.72], [0.74, 0.6], [-0.86, 0.12]].forEach(([x, z], k) => grow(x, z, () => stage.ball([0.1, 0.07, 0.085], { color: ["#C9BEB4", "#A89CA4", "#DDD3C6"][k], steps: [] }, { sides: 16 })));
      // 유리의 앞면: 바탕은 비우고 빛 자국만
      const shine = (a0, a1, y0, y1) => stage.sheet((u, v) => { const a = lerp(a0, a1, u); const y = lerp(y0, y1, v); const r = y < 1.45 ? 1.19 : 1.19 - (y - 1.45) * 0.42; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, 6, 14, { color: "#F6FCFC", glow: 1 });
      shine(-0.98, -0.88, 0.72, 1.62); shine(-0.82, -0.78, 0.95, 1.5);
      [[1.18, 0.42], [0.64, 2.2]].forEach(([r, y]) => stage.at([0, y, 0], () => stage.tube(ring(r, 70), y > 2 ? 0.055 : 0.012, { color: y > 2 ? "#B4D6E0" : "#A9CED9", steps: [] }, { sides: 10, isClosed: true })));
      [-1, 1].forEach((s) => stage.tube(jar.slice(1).map(([r, y]) => [s * r, y, 0]), 0.026, { color: "#A9CED9", steps: [] }, { sides: 8 }));
      stage.at([0, 2.2, 0], () => stage.lathe([[0.5, 0], [0.6, 0.1], [0.62, 0.36], [0.55, 0.4], [0, 0.4]], { color: "#D9A878", paint: cells(0.13, ["#D9A878", "#C99768", "#E6BA8C"], 5) }));
      // 끈과 이름표, 곁의 물건
      stage.at([0, 2.12, 0], () => stage.tube(ring(0.68, 60), 0.035, { color: "#E8785A", steps: [] }, { sides: 8, isClosed: true }));
      stage.at([0.36, 1.96, 0.62], { roll: 0.18 }, () => { stage.wire([[0, 0.12, 0], [0, 0, 0.02]], 2); stage.plate([[-0.14, 0], [0.14, 0], [0.14, -0.34], [-0.14, -0.34]], 0.015, { color: "#FFF6EA", steps: [] }); stage.at([0, -0.2, 0.017], () => stage.plate(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; const r = 0.05 + 0.035 * Math.cos(a * 5); return [Math.cos(a) * r, Math.sin(a) * r]; }), 0, { color: "#E8785A", steps: [] })); });
      stage.at([-1.55, 0, 0.75], { turn: 0.5 }, () => stage.group(() => { stage.lathe([[0, 0], [0.26, 0], [0.3, 0.26], [0.2, 0.42], [0.1, 0.46], [0.1, 0.56], [0, 0.56]], { color: "#F9C24C" }); stage.tube(path([[0.26, 0.2, 0], [0.46, 0.34, 0], [0.62, 0.58, 0]], 5), (t) => 0.05 - t * 0.018, { color: "#F9C24C", steps: [] }, { sides: 10 }); stage.tube(path([[-0.24, 0.12, 0], [-0.46, 0.24, 0], [-0.36, 0.46, 0], [-0.12, 0.44, 0]], 5), 0.03, { color: "#E8A93C", steps: [] }, { sides: 8 }); }));
      stage.at([1.6, 0, 0.55], () => { pot(stage, 0.3, 0.4, "#E8785A"); stage.at([0, 0.36, 0], () => stage.group(() => { stage.ball([0.27, 0.3, 0.27], { color: "#6BAE7A", paint: (u) => ({ id: Math.floor(u * 16), color: Math.floor(u * 16) % 2 ? "#6BAE7A" : "#5A9C6C" }) }, { sides: 48 }); stage.at([0.02, 0.3, 0], () => { for (let k = 0; k < 7; k++) stage.at([0, 0, 0], { turn: k / 7 * TAU, tilt: -0.9 }, () => leaf(stage, 0.15, 0.08, "#F59BB5", { bend: 0.4 })); stage.ball([0.04, 0.04, 0.04], { color: "#F9D37C", steps: [] }, { sides: 10 }); }); })); });
      stage.at([0.95, 0.02, 1.25], { turn: 1.15, tilt: Math.PI / 2 }, () => stage.group(() => { stage.cyl(0.035, 0.42, { color: "#C98B5A", steps: [] }, { sides: 12 }); stage.at([0, 0.42, 0], () => stage.plate([[-0.05, 0], [0.05, 0], [0.085, 0.12], [0.07, 0.3], [0, 0.4], [-0.07, 0.3], [-0.085, 0.12]], 0.02, { color: "#B4BBD0", steps: [] })); }));
    },
    engrave: { limit: 32, least: 170 }
  }
];
