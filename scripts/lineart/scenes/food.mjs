// 음식과 소품. 가까이서 내려다본 한 상. 길이의 단위는 접시 하나가 2쯤이다.
import { cells, createRandom, leaf, path, planks, ring, stripes, tiles } from "./props.mjs";

const TAU = Math.PI * 2;
const flatDown = { tilt: -Math.PI / 2 };
const circle = (radius, count = 40, squash = 1) => Array.from({ length: count }, (_, i) => [Math.cos(i / count * TAU) * radius, Math.sin(i / count * TAU) * radius * squash]);

// 가운데가 살짝 파인 접시. bands 는 [반지름까지의 비율, 색]
function dish(stage, radius, color, bands = [], height = 0.12) {
  stage.lathe([[0, 0], [radius * 0.6, 0], [radius * 0.97, height * 0.8], [radius, height], [radius * 0.93, height], [radius * 0.68, height * 0.42], [0, height * 0.38]], { color, steps: [0.7] }, { sides: 72 });
  bands.forEach(([from, to, tint]) => {
    const lift = (r) => height * (r < 0.68 ? 0.4 : 0.42 + (r - 0.68) / 0.25 * 0.58) + 0.006;
    stage.lathe([[radius * to, lift(to)], [radius * from, lift(from)]], { color: tint, steps: [] }, { sides: 72 });
  });
}

function strawberry(stage, size, { leaves = true, color = "#E2433F" } = {}) {
  stage.group(() => {
    stage.lathe([[0, 0], [0.2, 0.06], [0.42, 0.36], [0.5, 0.68], [0.42, 0.9], [0.2, 1], [0, 1.0]].map(([r, y]) => [r * size, y * size]), { color, steps: [0.75], paint: (u, v) => {
      const row = Math.floor(v / size * 5.5);
      const across = u / TAU * 9 + (row % 2) * 0.5;
      const [x, y] = [across - Math.floor(across) - 0.5, v / size * 5.5 - row - 0.5];
      return Math.hypot(x * 1.5, y) < 0.2 && row > 0 && row < 5 ? { id: 0, color, ink: true } : undefined;
    } }, { sides: 32 });
    if (leaves) stage.at([0, size * 0.98, 0], () => { for (let i = 0; i < 6; i++) stage.at([0, 0, 0], { turn: i * TAU / 6, tilt: -0.12 }, () => leaf(stage, size * 0.46, size * 0.24, i % 2 ? "#5FA653" : "#4A8F4A", { bend: 0.5 })); });
  });
}

const blueberry = (stage, size) => stage.group(() => {
  stage.ball([size, size * 0.9, size], { color: "#4B5BA6", steps: [0.8] }, { sides: 24 });
  stage.at([0, size * 0.84, 0], () => stage.lathe([[size * 0.42, 0], [size * 0.3, size * 0.12], [0, size * 0.06]], { color: "#2F3A78" }, { sides: 5 }));
});

// 손잡이가 달린 찻잔
function cup(stage, radius, height, color, drink, { band, turn = 0 } = {}) {
  stage.at([0, 0, 0], { turn }, () => stage.group(() => {
    stage.lathe([[0, 0], [radius * 0.5, 0], [radius * 0.56, height * 0.08], [radius * 0.88, height * 0.4], [radius, height], [radius * 0.93, height], [radius * 0.86, height * 0.8]], { color, steps: [0.8], paint: (u, v) => band && v > height * 0.55 && v < height * 0.75 ? { id: 1, color: band } : undefined }, { sides: 56 });
    stage.at([0, height * 0.8, 0], () => stage.lathe([[radius * 0.88, 0], [0, 0.001]], { color: drink, steps: [] }));
    stage.tube(path([[radius * 0.9, height * 0.82, 0], [radius * 1.35, height * 0.86, 0], [radius * 1.42, height * 0.5, 0], [radius * 0.82, height * 0.3, 0]], 6), radius * 0.075, { color }, { sides: 10 });
  }));
}

function fork(stage, length, color = "#C9CEDA") {
  stage.group(() => {
    stage.at([0, 0.02, 0], flatDown, () => {
      stage.plate([[-0.035, 0], [0.035, 0], [0.028, length * 0.62], [-0.028, length * 0.62]], 0.03, { color });
      stage.plate([[-0.03, length * 0.6], [0.03, length * 0.6], [0.12, length * 0.72], [0.12, length], [0.08, length], [0.07, length * 0.78], [0.025, length * 0.78], [0.02, length], [-0.02, length], [-0.025, length * 0.78], [-0.07, length * 0.78], [-0.08, length], [-0.12, length], [-0.12, length * 0.72]], 0.03, { color });
    });
  });
}
const spoon = (stage, length, color = "#C9CEDA") => stage.group(() => {
  stage.tube(path([[0, 0.03, 0], [0, 0.05, -length * 0.35], [0, 0.04, -length * 0.68]], 5), () => [0.045, 0.02], { color }, { sides: 8 });
  stage.at([0, 0.03, -length * 0.68 - 0.13], () => stage.lathe([[0.001, 0.0], [0.12, 0.03], [0.17, 0.08]], { color, steps: [0.9] }, { sides: 28 }));
});

// 짜 놓은 크림
const cream = (stage, size, color = "#FFF6EA") => stage.sheet((u, v) => {
  const a = u * TAU;
  const r = size * (1 - v) ** 0.8 * (1 + 0.16 * Math.cos(a * 7 + v * 5));
  return [Math.sin(a) * r, size * 1.25 * v ** 0.9, Math.cos(a) * r];
}, 84, 10, { color, steps: [0.72, 1.0] });

// 도넛. 위에 얹은 설탕옷은 가장자리가 흘러내린다.
function donut(stage, random, { dough = "#D99A55", glaze, spots = [], stripe, crumbs, count = 34, turn = 0 }) {
  const [big, small] = [0.52, 0.29];
  stage.at([0, small, 0], { turn }, () => stage.group(() => {
    const around = (a, b, r) => [Math.sin(a) * (big + Math.cos(b) * r), Math.sin(b) * r * 0.92, Math.cos(a) * (big + Math.cos(b) * r)];
    stage.sheet((u, v) => around(u * TAU, v * TAU, small), 64, 28, { color: dough, steps: [0.62] });
    const edge = (a) => 0.36 + 0.13 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 9);
    if (glaze) stage.sheet((u, v) => { const a = u * TAU; const low = edge(a); return around(a, low + (Math.PI - low * 0.6 - low) * v, small + 0.022); }, 96, 16, { color: glaze, steps: [0.72] });
    if (stripe) stage.tube(Array.from({ length: 150 }, (_, i) => { const t = i / 149; const a = t * TAU; return around(a, Math.PI / 2 + Math.sin(a * 11) * 0.72, small + 0.03); }), 0.022, { color: stripe, steps: [] }, { sides: 6 });
    for (let i = 0; i < (spots.length || crumbs ? count : 0); i++) {
      const [a, b] = [i * 2.399, Math.PI / 2 + random.range(-0.85, 0.85)];
      const [x, y, z] = around(a, b, small + 0.03);
      stage.at([x, y, z], { turn: random() * TAU }, () => crumbs ? stage.ball([0.045, 0.03, 0.04], { color: random.pick(crumbs), steps: [] }, { sides: 10 }) : stage.at([0, 0, 0], { roll: Math.PI / 2 }, () => stage.cyl(0.024, 0.11, { color: random.pick(spots), steps: [] }, { sides: 8 })));
    }
  }));
}

export const FOOD = [
  {
    title: "딸기 케이크 한 조각",
    category: "음식과 소품",
    set: "candy",
    view: {
      eye: [-1.5, 3.7, 6.6], target: [0.08, 0.86, -0.5], fov: 37,
      ambient: ["#C9C4F0", 0.62],
      sun: { from: [-0.75, 1, 0.55], color: "#FFF0D2", power: 0.62, reach: 6 },
      steps: [0.66, 1.0],
      sky: (x, y) => { const far = Math.hypot(x - 0.3, (y - 0.3) * 1.34); const at = Math.min(4, Math.floor(far / 0.17)); return { id: "s" + at, color: ["#FFF1CF", "#FFE3B8", "#FBD0B4", "#F4BDBB", "#E3AFC8"][at] }; }
    },
    draw(stage) {
      stage.at([0, -0.02, 0], () => stage.box([20, 0.001, 20], { color: "#F6C9CE", steps: [0.72], paint: stripes(["#F6C9CE", "#FBE3DE"], 0.72) }));
      dish(stage, 1.92, "#FFFDF6", [[0.8, 0.9, "#8CC7C4"]]);
      // 자른 면이 앞을 보는 조각. 층은 아래에서 위로 쌓는다.
      const [r, wide] = [2.0, 0.8];
      const slice = (grow = 0) => [[-grow, -grow * 0.4], [r + grow, -grow * 0.4], ...Array.from({ length: 13 }, (_, i) => { const a = wide * i / 12; return [Math.cos(a) * (r + grow), Math.sin(a) * (r + grow)]; })];
      stage.at([-1.02, 0.06, 0.62], { turn: 0.16 }, () => stage.group(() => {
        let y = 0;
        [[0.3, "#F5C978"], [0.2, "#FFF6EA"], [0.3, "#F5C978"], [0.2, "#FFF6EA"], [0.3, "#F5C978"], [0.17, "#FFF6EA"]].forEach(([tall, color], k) => {
          stage.at([0, y, 0], flatDown, () => stage.plate(slice(k % 2 ? 0.012 : 0), tall, { color, steps: [0.72] }));
          if (k === 1 || k === 3) for (let i = 0; i < 4; i++) stage.at([0.42 + i * 0.42 + (k === 3 ? 0.06 : 0), y + 0.1, 0.012], () => { stage.plate(circle(0.17, 24, 0.62), 0.03, { color: "#E2433F", steps: [] }); stage.at([0, 0, 0.032], () => stage.plate(circle(0.085, 18, 0.55), 0, { color: "#FFD7CC", steps: [] })); });
          y += tall;
        });
        // 뒤쪽 가장자리에 바른 크림
        stage.sheet((u, v) => { const a = wide * u; return [Math.cos(a) * (r + 0.09), y * v, -Math.sin(a) * (r + 0.09)]; }, 14, 1, { color: "#FFF6EA", steps: [0.72] });
        stage.sheet((u, v) => { const a = wide * u; const k = r - 0.02 + v * 0.11; return [Math.cos(a) * k, y + 0.005, -Math.sin(a) * k]; }, 14, 1, { color: "#FFF6EA", steps: [0.72] });
        [[1.62, 0.34], [1.5, 0.86], [1.12, 0.42], [0.72, 0.24]].forEach(([x, z], i) => stage.at([x, y, -z], () => { cream(stage, i === 3 ? 0.15 : 0.22); if (i < 3) stage.at([0, 0.16, 0], { tilt: 0.12, turn: i }, () => strawberry(stage, 0.44)); }));
      }));
      stage.at([1.25, 0.07, 0.82], { turn: 0.5, roll: Math.PI / 2 - 0.35 }, () => strawberry(stage, 0.46));
      stage.at([1.02, 0.08, 1.22], () => blueberry(stage, 0.13)); stage.at([1.42, 0.12, 0.42], () => blueberry(stage, 0.13));
      stage.at([-1.05, 0.05, 1.62], { turn: -1.95 }, () => fork(stage, 1.9));
      // 홍차
      stage.at([1.95, 0, -2.6], () => { dish(stage, 1.02, "#FFFDF6", [[0.82, 0.92, "#F08C86"]], 0.1); stage.at([0, 0.05, 0], () => cup(stage, 0.66, 0.68, "#FFFDF6", "#C9703E", { band: "#F08C86", turn: -0.5 })); });
      stage.at([-1.25, 0, -2.7], () => stage.group(() => { stage.lathe([[0, 0], [0.34, 0], [0.42, 0.3], [0.28, 0.78], [0.2, 0.95], [0.26, 1.06], [0.2, 1.06], [0.16, 0.96]], { color: "#8CC7C4", steps: [0.8] }); [[0, 1.9, 0, "#F08C86"], [-0.42, 1.62, 0.1, "#F7B7A6"], [0.4, 1.66, 0.05, "#FFE3A4"]].forEach(([x, y, z, color], i) => { stage.wire([[0, 1.0, 0], [x * 0.5, 1.3, z], [x, y - 0.1, z]], 3); stage.at([x, y, z], { tilt: 0.5 }, () => { for (let k = 0; k < 7; k++) stage.at([0, 0, 0], { turn: k * TAU / 7, tilt: -0.4 }, () => leaf(stage, 0.34, 0.24, color, { bend: -0.5, fold: 0.05 })); stage.at([0, 0.06, 0], () => stage.ball([0.1, 0.07, 0.1], { color: "#F2B04A" }, { sides: 16 })); }); }); [0.6, -0.9].forEach((t) => stage.at([0, 1.02, 0.1], { turn: t, tilt: -0.9 }, () => leaf(stage, 0.6, 0.22, "#6BAA60"))); }));
    },
    engrave: { limit: 34, least: 200 }
  },
  {
    title: "도넛 여섯 개",
    category: "음식과 소품",
    set: "candy",
    view: {
      eye: [0.5, 8.2, 3.5], target: [0.02, 0, 0.12], fov: 36,
      ambient: ["#C4C6F2", 0.6],
      sun: { from: [-0.8, 1, 0.3], color: "#FFF0D2", power: 0.6, reach: 7 },
      steps: [0.62, 1.0]
    },
    draw(stage) {
      const random = createRandom(6);
      stage.at([0, -0.02, 0], () => stage.box([20, 0.001, 20], { color: "#5FB3B3", steps: [0.72], paint: planks(["#6CBDB8", "#5FB3B3", "#7CC8C0"], 0.9, 6, true) }));
      stage.at([-0.12, 0, -0.1], { turn: 0.06 }, () => {
        const [w, d] = [3.5, 5.0];
        stage.group(() => { stage.box([w, 0.05, d], { color: "#FFF1DC", steps: [0.72] }); [[0, d / 2, w, 0.05], [0, -d / 2, w, 0.05], [w / 2, 0, 0.05, d], [-w / 2, 0, 0.05, d]].forEach(([x, z, a, b]) => stage.at([x, 0, z], () => stage.box([a + 0.05, 0.5, b + 0.05], { color: "#F08C86" }))); });
        const kinds = [
          { glaze: "#F59BB5", spots: ["#FFFFFF", "#FFE08A", "#7CC8E0", "#F2704B"] }, { glaze: "#7A4630", stripe: "#FFE9CC" },
          { glaze: "#FFF6EA", spots: ["#F2704B", "#7CB86A", "#8C7BD0", "#F7C04B"] }, { glaze: "#A9CB7C", crumbs: ["#FFF1C9", "#D99A55"], count: 26 },
          { glaze: "#8FC6EA", stripe: "#FFFFFF" }, { glaze: "#F7B24C", crumbs: ["#7A4630", "#B5713F"], count: 26 }
        ];
        kinds.forEach((kind, i) => stage.at([(i % 2 ? 1 : -1) * 0.84, 0.05, (Math.floor(i / 2) - 1) * 1.62], () => { stage.at([0, 0.01, 0], flatDown, () => stage.plate(Array.from({ length: 48 }, (_, k) => { const a = k / 48 * TAU; const r = 0.84 + (k % 2 ? 0.05 : -0.03); return [Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97]; }), 0.01, { color: "#FFFDF6", steps: [0.72] })); donut(stage, random, { ...kind, turn: i * 1.3 }); }));
      });
      // 커피와 냅킨
      stage.at([2.35, 0, 2.35], () => { dish(stage, 0.95, "#FFFDF6", [[0.82, 0.92, "#F7C04B"]], 0.1); stage.at([0, 0.05, 0], () => { cup(stage, 0.64, 0.62, "#FFFDF6", "#8A5236", { turn: 0.7 }); stage.at([0, 0.505, 0], flatDown, () => { stage.plate([[0, -0.3], [0.3, 0.05], [0.28, 0.24], [0.14, 0.3], [0, 0.18], [-0.14, 0.3], [-0.28, 0.24], [-0.3, 0.05]], 0.002, { color: "#FFE9CC", steps: [] }); }); }); });
      stage.at([-2.45, 0, -2.6], { turn: 0.4 }, () => { [["#FFE08A", 0.12], ["#F59BB5", -0.1]].forEach(([color, turn], k) => stage.at([0, k * 0.02, 0], { turn }, () => stage.box([1.5, 0.015, 1.5], { color, steps: [0.72], paint: k ? undefined : stripes(["#FFE08A", "#FFF1C9"], 0.25) }))); });
      [[-2.2, 2.4], [-2.5, 1.9], [2.2, -2.7], [2.5, -2.2], [2.05, -2.15]].forEach(([x, z], i) => stage.at([x, 0.12, z], () => i < 2 ? blueberry(stage, 0.16) : stage.ball([0.17, 0.12, 0.17], { color: ["#F2704B", "#F7C04B", "#8C7BD0"][i - 2] }, { sides: 24 })));
    },
    engrave: { limit: 32, least: 170 }
  },
  {
    title: "여름 빙수",
    category: "음식과 소품",
    set: "candy",
    view: {
      eye: [0.7, 4.0, 7.6], target: [0, 1.62, 0], fov: 37,
      ambient: ["#BFD2F6", 0.62],
      sun: { from: [-0.6, 1, 0.6], color: "#FFF3D6", power: 0.6, reach: 7 },
      steps: [0.7, 1.05]
    },
    draw(stage) {
      const random = createRandom(9);
      stage.at([0, -0.02, 2], () => stage.box([20, 0.001, 10], { color: "#F3D2A0", steps: [0.72], paint: planks(["#F3D2A0", "#EBC48C", "#F8DDB2"], 0.8, 5) }));
      // 뒤쪽의 발과 바다
      stage.at([0, 0, -3.2], () => stage.plate([[-8, 0], [8, 0], [8, 9], [-8, 9]], 0, { color: "#7CC8E4", steps: [], paint: (u, v) => { const wave = v + Math.sin(u * 2.4) * 0.09; if (wave < 0.9) return { id: "sand", color: "#FFE9C2" }; if (wave < 1.2) return { id: "foam", color: "#F4FBF6" }; if (wave < 1.9) return { id: "a", color: "#6CC5C8" }; if (wave < 2.75) return { id: "b", color: "#3FA6C4" }; const far = Math.hypot(u - 1.75, v - 3.75); return far < 0.55 ? { id: "sun", color: "#FFF1B8" } : { id: "s" + Math.min(4, Math.floor((far - 0.55) / 0.75)), color: ["#FFE0A0", "#FFD0AE", "#F7BDC2", "#CFC0E6", "#A9C6F0"][Math.min(4, Math.floor((far - 0.55) / 0.75))] }; } }));
      // 유리그릇
      stage.group(() => {
        stage.lathe([[0, 0], [0.78, 0], [0.8, 0.07], [0.24, 0.17], [0.2, 0.42], [0.55, 0.56], [1.35, 0.98], [1.62, 1.5], [1.7, 1.52], [1.66, 1.56], [1.5, 1.5]], { color: "#BFE6EC", steps: [0.8], paint: (u, v) => { const k = Math.floor(u / TAU * 18); return v > 0.56 && v < 1.42 ? { id: k, color: k % 2 ? "#BFE6EC" : "#93D2DE" } : undefined; } }, { sides: 72 });
        stage.at([0, 1.42, 0], () => stage.lathe([[1.56, 0], [1.42, 0.42], [1.05, 0.85], [0.55, 1.15], [0, 1.22]], { color: "#FFFFFF", steps: [0.62, 0.95], paint: (u, v) => { const lip = 0.55 + 0.26 * Math.sin(u * 5) + 0.1 * Math.sin(u * 11); return v > lip ? { id: "syrup", color: "#F08C86" } : undefined; } }, { sides: 96 }));
      });
      // 얹은 것들
      const on = (a, far, lift, turn, draw) => stage.at([Math.sin(a) * far, 1.42 + lift, Math.cos(a) * far], turn, draw);
      on(-0.1, 0.1, 1.36, {}, () => stage.group(() => { stage.ball([0.56, 0.5, 0.56], { color: "#FFE3A4", steps: [0.72, 1.05] }); stage.at([0, -0.34, 0], () => stage.lathe([[0.5, 0], [0.62, 0.05], [0.55, 0.15]], { color: "#FFE3A4" }, { sides: 40 })); }));
      on(0.6, 0.18, 1.8, { tilt: 0.1 }, () => { for (let i = 0; i < 3; i++) stage.at([0, 0, 0], { turn: i * 2.1 + 0.4, tilt: -0.5 }, () => leaf(stage, 0.42, 0.26, i % 2 ? "#5FA653" : "#7DBE6E")); });
      [-0.95, -0.35, 0.3, 0.95].forEach((a, i) => on(a, 0.98, 0.72, { turn: a, tilt: 0.75 }, () => i % 2 ? strawberry(stage, 0.52, { leaves: false }) : stage.at([0, 0.02, 0], { turn: 0.5 }, () => stage.box([0.42, 0.4, 0.42], { color: "#F7A93B" }))));
      [[-1.4, 0.92], [1.45, 0.92], [-0.62, 1.12], [0.66, 1.14], [0.02, 1.16]].forEach(([a, far], k) => { if (k < 2) for (let i = 0; i < 9; i++) on(a + random.range(-0.3, 0.3), far + random.range(-0.14, 0.12), 0.75 + random.range(-0.04, 0.16), {}, () => stage.ball([0.12, 0.09, 0.1], { color: i % 2 ? "#8A3B46" : "#A34B50", steps: [] }, { sides: 14 })); else on(a, far + 0.08, 0.44, { turn: a, tilt: 0.7 }, () => stage.box([0.3, 0.16, 0.28], { color: ["#A9CB7C", "#FFF6EA", "#F59BB5"][k - 2] })); });
      on(1.9, 0.5, 1.02, { roll: -0.42, turn: 0.3 }, () => stage.group(() => stage.box([0.44, 1.25, 0.1], { color: "#E0A050", sides: { 0: { paint: (u, v) => ({ id: `${Math.floor(u / 0.147)},${Math.floor(v / 0.156)}`, color: (Math.floor(u / 0.147) + Math.floor(v / 0.156)) % 2 ? "#E0A050" : "#F0BC70" }) } } })));
      stage.at([2.25, 0, 1.5], { turn: 0.55 }, () => spoon(stage, 2.4, "#E8B64C"));
      stage.at([-2.1, 0, 0.9], () => stage.group(() => { stage.lathe([[0, 0], [0.44, 0], [0.5, 0.75], [0.44, 0.75], [0.42, 0.6]], { color: "#FFFDF6", paint: (u, v) => v > 0.3 && v < 0.45 ? { id: 1, color: "#3FA6C4" } : undefined }); stage.at([0, 0.6, 0], () => stage.lathe([[0.42, 0], [0, 0.001]], { color: "#F08C86", steps: [] })); }));
    },
    engrave: { limit: 32, least: 170 }
  },
  {
    title: "초밥 한 판",
    category: "음식과 소품",
    set: "sea",
    view: {
      eye: [-1.0, 7.4, 5.3], target: [0.0, -0.1, 0.18], fov: 42,
      ambient: ["#BFC3EE", 0.6],
      sun: { from: [-0.7, 1, 0.35], color: "#FFEFD0", power: 0.6, reach: 7 },
      steps: [0.64, 1.0]
    },
    draw(stage) {
      const random = createRandom(4);
      stage.at([0, -0.32, 0], () => stage.box([22, 0.001, 22], { color: "#35507A", steps: [0.72], paint: (u, v) => { const [a, b] = [u / 1.5, v / 0.75]; for (const shift of [0, 1]) { const row = Math.floor(b) + shift; const at = Math.floor(a + (row % 2) * 0.5); const [x, y] = [a + (row % 2) * 0.5 - at - 0.5, (row - b) * 0.5]; const far = Math.hypot(x, y); if (far < 0.5 && y >= 0) { const k = Math.floor(far / 0.17); return { id: `${at},${row},${k}`, color: ["#5B7FB0", "#35507A", "#86A8D0"][k] }; } } return { id: "base", color: "#35507A" }; } }));
      // 나무 받침
      stage.at([0, 0, 0], { turn: 0.1 }, () => {
        stage.group(() => { stage.at([0, -0.08, 0], () => stage.box([4.3, 0.16, 5.6], { color: "#E3B174", steps: [0.72], sides: { 4: { paint: planks(["#E3B174", "#D9A464", "#EBBE86"], 0.72, 7) } } })); [-1.9, 1.9].forEach((z) => stage.at([0, -0.3, z], () => stage.box([4.0, 0.24, 0.3], { color: "#B97A4C" }))); });
        const rice = () => stage.sheet((u, v) => { const round = (value) => Math.sign(value) * Math.abs(value) ** 0.5; const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; return [0.36 * round(Math.cos(b)) * round(Math.sin(a)), 0.22 + 0.22 * round(Math.sin(b)), 0.72 * round(Math.cos(b)) * round(Math.cos(a))]; }, 40, 18, { color: "#FFFBF0", steps: [0.72], paint: undefined });
        const slab = (mat, long = 0.98, wide = 0.47, thick = 0.12) => stage.group(() => { const top = (u, v, lift) => { const [x, z] = [(u - 0.5) * 2, (v - 0.5) * 2]; return [x * wide, 0.43 + lift - x * x * 0.12 - z ** 4 * 0.2, z * long]; }; stage.sheet((u, v) => top(u, v, thick), 14, 24, mat); [0, 1].forEach((s) => stage.sheet((u, v) => { const p = top(s, u, 0); return [p[0], p[1] + thick * v, p[2]]; }, 24, 1, { ...mat, paint: undefined })); [0, 1].forEach((s) => stage.sheet((u, v) => { const p = top(u, s, 0); return [p[0], p[1] + thick * v, p[2]]; }, 14, 1, { ...mat, paint: undefined })); });
        const grain = (a, b, n) => (u, v) => { const k = Math.floor(v * n + Math.abs(u - 0.5) * 1.6); const t = v * n + Math.abs(u - 0.5) * 1.6 - k; return t < 0.26 ? { id: "l" + k, color: b } : { id: k, color: a }; };
        const nori = "#2F4A44";
        const nigiri = {
          salmon: () => { rice(); slab({ color: "#F58A55", steps: [0.72], paint: grain("#F58A55", "#FFD2B0", 5) }); },
          tuna: () => { rice(); slab({ color: "#D9434A", steps: [0.72], paint: grain("#D9434A", "#EE7A76", 3) }); },
          egg: () => { rice(); slab({ color: "#FFD25E", steps: [0.72] }, 0.86, 0.42, 0.26); stage.at([0, 0.02, 0], () => stage.sheet((u, v) => { const a = u * TAU; const k = (value) => Math.sign(value) * Math.abs(value) ** 0.42; return [0.46 * k(Math.sin(a)), 0.34 + 0.38 * k(Math.cos(a)), (v - 0.5) * 0.34]; }, 40, 1, { color: nori, steps: [] })); },
          shrimp: () => { rice(); slab({ color: "#FFE9DC", steps: [0.72], paint: (u, v) => { const k = Math.floor(v * 6 + Math.abs(u - 0.5) * 1.2); return { id: k, color: k % 2 ? "#F58F6C" : "#FFE9DC" }; } }, 0.86, 0.46, 0.13); [-1, 1].forEach((s) => stage.at([s * 0.05, 0.34, 0.84], { turn: s * 0.35 }, () => leaf(stage, 0.42, 0.26, "#E8573F", { bend: 0.3 }))); },
          roe: () => { stage.sheet((u, v) => { const a = u * TAU; const k = (value) => Math.sign(value) * Math.abs(value) ** 0.7; return [0.46 * k(Math.sin(a)), 0.62 * v, 0.72 * k(Math.cos(a))]; }, 48, 1, { color: nori, steps: [0.72] }); stage.at([0, 0.5, 0], flatDown, () => stage.plate(circle(0.44, 30, 1.5), 0.02, { color: "#F2704B", steps: [] })); for (let i = 0; i < 30; i++) { const [a, r] = [i * 2.399, Math.sqrt((i + 0.5) / 30)]; stage.at([Math.sin(a) * r * 0.34, 0.58 + (1 - r) * 0.1, Math.cos(a) * r * 0.58], () => stage.ball([0.105, 0.1, 0.105], { color: i % 3 ? "#F58A3C" : "#F7A95B", steps: [] }, { sides: 14 })); } }
        };
        [["salmon", -1.35, -1.85], ["tuna", -0.12, -1.85], ["egg", 1.18, -1.85], ["shrimp", -1.35, 0.1], ["roe", -0.12, 0.1], ["salmon", 1.18, 0.1]].forEach(([kind, x, z], i) => stage.at([x, 0.08, z], { turn: 0.3 }, () => stage.group(nigiri[kind])));
        // 김말이
        [["#F58A55", -1.45], ["#7DBE6E", -0.55], ["#D9434A", 0.35], ["#FFD25E", 1.2]].forEach(([core, x], i) => stage.at([x, 0.08, 2.0 + (i % 2) * 0.12], () => stage.group(() => { stage.cyl(0.42, 0.52, { color: nori, steps: [0.72] }); stage.at([0, 0.525, 0], () => { stage.lathe([[0.37, 0], [0, 0.001]], { color: "#FFFBF0", steps: [], paint: undefined }); stage.at([0, 0.004, 0], flatDown, () => { stage.plate(circle(0.17, 5), 0.01, { color: core, steps: [] }); [0.7, 2.8, 4.9].forEach((a, k) => stage.at([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.001], () => stage.plate(circle(0.07, 12), 0.006, { color: k ? "#F2A53B" : "#5FA653", steps: [] }))); }); }); })));
      });
      // 간장, 젓가락, 차
      stage.at([2.75, -0.3, 2.1], () => { dish(stage, 0.72, "#FFFDF6", [[0.84, 0.95, "#E8573F"]], 0.2); stage.at([0, 0.1, 0], () => stage.lathe([[0.5, 0], [0, 0.001]], { color: "#5B3440", steps: [] })); });
      stage.at([2.6, -0.3, -2.7], () => stage.group(() => { stage.lathe([[0, 0], [0.5, 0], [0.62, 0.2], [0.66, 1.05], [0.6, 1.05], [0.56, 0.85]], { color: "#8FB7A0", steps: [0.8], paint: (u, v) => v < 0.45 + 0.09 * Math.sin(u * 6) ? { id: 1, color: "#5F8F80" } : undefined }); stage.at([0, 0.85, 0], () => stage.lathe([[0.57, 0], [0, 0.001]], { color: "#A9CB7C", steps: [] })); }));
      stage.at([-2.75, -0.3, 0.2], { turn: 0.05 }, () => { stage.at([0, 0, 1.7], () => stage.box([0.62, 0.14, 0.24], { color: "#E8573F" })); [-0.13, 0.13].forEach((x, k) => stage.tube([[x, 0.2, 2.2], [x * 0.5, 0.16, -2.6]], (t) => 0.062 - t * 0.028, { color: "#8A2F3A", paint: (u, v) => v < 0.14 ? { id: 1, color: "#F2C25B" } : undefined }, { sides: 10 })); });
      stage.at([-1.6, -0.3, 3.3], () => { for (let i = 0; i < 7; i++) stage.at([random.range(-0.24, 0.24), 0.04 + i * 0.045, random.range(-0.16, 0.16)], { turn: i * 1.1, tilt: -0.1 }, () => leaf(stage, 0.44, 0.34, i % 2 ? "#F7B7B0" : "#FBD3C6", { bend: 1.1, fold: 0.05 })); });
    },
    engrave: { limit: 32, least: 170 }
  },
  {
    title: "레몬 소다",
    category: "음식과 소품",
    set: "tropic",
    view: {
      eye: [0.2, 2.6, 9.2], target: [0, 1.95, 0], fov: 35,
      ambient: ["#C6D6F8", 0.66],
      sun: { from: [-0.8, 0.9, 0.5], color: "#FFF3D6", power: 0.55, reach: 7 },
      steps: [0.72],
      sky: (x, y) => { const far = Math.hypot(x - 0.36, (y - 0.3) * 1.34); const at = Math.min(4, Math.floor(far / 0.19)); return { id: "s" + at, color: ["#FFE9A8", "#FFD79A", "#FBC0A0", "#F4AAA8", "#E09CB4"][at] }; }
    },
    draw(stage) {
      stage.at([0, -0.02, 0], () => stage.box([24, 0.001, 9], { color: "#3E9E9A", steps: [0.7] }));
      const slice = (radius, thick = 0.1) => { const parts = 8; stage.plate(circle(radius, 48), thick, { color: "#F9C93C", steps: [] }); stage.at([0, 0, thick + 0.002], () => { stage.plate(circle(radius * 0.88, 48), 0, { color: "#FFF6D2", steps: [] }); for (let k = 0; k < parts; k++) { const [a, b] = [(k + 0.12) * TAU / parts, (k + 0.88) * TAU / parts]; stage.at([Math.cos((a + b) / 2) * radius * 0.08, Math.sin((a + b) / 2) * radius * 0.08, 0.003], () => stage.plate([[0, 0], ...Array.from({ length: 7 }, (_, i) => { const t = a + (b - a) * i / 6; return [Math.cos(t) * radius * 0.72, Math.sin(t) * radius * 0.72]; })], 0, { color: k % 2 ? "#FFDD66" : "#FFE584", steps: [] })); } }); };
      // 잔. 유리 안의 것은 잔의 겉면에 그린다.
      stage.group(() => {
        stage.lathe([[0, 0], [0.82, 0], [0.88, 0.12], [1.06, 2.9], [1.12, 3.0], [1.04, 3.0], [0.98, 2.6]], { color: "#D7F0F2", steps: [0.86], paint: (u, v) => {
          const x = Math.sin(u) * (0.88 + v * 0.06);
          if (v < 0.13 || v > 2.72) return undefined;
          if (v > 2.55 + Math.sin(x * 4) * 0.03) return { id: "top", color: "#FFF6D2" };
          const cubes = [[-0.42, 2.12, 0.3, 0.3], [0.32, 1.95, 0.32, -0.25], [-0.12, 1.28, 0.31, 0.6], [0.45, 0.92, 0.27, 0.15], [-0.5, 0.55, 0.27, -0.3]];
          for (const [k, [cx, cy, half, spin]] of cubes.entries()) { const [dx, dy] = [x - cx, v - cy]; const [a, b] = [dx * Math.cos(spin) + dy * Math.sin(spin), dy * Math.cos(spin) - dx * Math.sin(spin)]; if (Math.max(Math.abs(a), Math.abs(b)) < half && Math.cos(u) > 0) return a + b > 0.1 ? { id: "i" + k, color: "#E9F8F6" } : { id: "j" + k, color: "#BFE6E4" }; }
          const level = Math.floor((v + Math.sin(x * 3.4) * 0.07) / 0.62);
          return { id: "w" + level, color: ["#F7B53C", "#F9C24C", "#FBD063", "#FCDD80", "#FDE79C"][Math.min(4, Math.max(0, level))] };
        } }, { sides: 72 });
      });
      stage.at([0.78, 2.86, 0.62], { turn: 0.24, roll: 0.3 }, () => slice(0.62));
      stage.tube([[0.1, 2.2, 0.0], [-0.62, 4.55, -0.35], [-1.15, 4.95, -0.35]], 0.1, { color: "#E8573F", steps: [], paint: (u, v) => { const k = Math.floor(v * 9 + u); return { id: k, color: k % 2 ? "#E8573F" : "#FFF6EA" }; } }, { sides: 18 });
      [[-0.32, 0.2, 0.9], [0.05, -0.1, 0.65], [-0.1, 0.55, 0.62]].forEach(([x, turn, long], i) => stage.at([x, 2.86, 0.3], { turn: turn - 0.4, tilt: -1.05 + i * 0.2 }, () => leaf(stage, long, 0.42, i % 2 ? "#5FA653" : "#7DBE6E", { bend: 0.8 })));
      stage.at([-1.55, 0.6, 1.25], { turn: 0.32 }, () => { stage.at([0, 0, -0.02], () => slice(0.6, 0.46)); });
      stage.at([1.62, 0.52, 0.85], { turn: -0.5, roll: 0.35 }, () => stage.group(() => { stage.ball([0.74, 0.54, 0.54], { color: "#F9C93C", steps: [0.78] }); stage.at([0.72, 0, 0], { roll: -Math.PI / 2 }, () => stage.lathe([[0.17, 0], [0.12, 0.12], [0, 0.17]], { color: "#F0B52C" }, { sides: 24 })); }));
    },
    engrave: { limit: 34, least: 2300 }
  },
  {
    title: "시장의 과일 가게",
    category: "음식과 소품",
    set: "tropic",
    view: {
      eye: [-0.9, 3.9, 6.7], target: [0.0, 1.5, 0], fov: 48,
      ambient: ["#BFC5F2", 0.58],
      sun: { from: [-0.6, 1, 0.8], color: "#FFEBC4", power: 0.62, reach: 7, center: [0, 1.4, 0] },
      steps: [0.62, 1.0]
    },
    draw(stage) {
      const random = createRandom(14);
      stage.at([0, 0, -2.2], () => stage.plate([[-7, -1], [7, -1], [7, 9], [-7, 9]], 0, { color: "#3E7E78", paint: planks(["#3E7E78", "#478A82", "#35706C"], 0.7, 9, true) }));
      stage.at([0, -0.6, 0], () => stage.box([16, 0.02, 9], { color: "#C9B6A8", paint: cells(0.7, ["#C9B6A8", "#B8A49C", "#D8C7B6"], 2) }));
      // 줄무늬 차양
      stage.group(() => { stage.sheet((u, v) => [(u - 0.5) * 5.9, 4.72 - v * 0.82, -1.9 + v * 2.3], 40, 1, { color: "#E8573F", steps: [], paint: (u) => ({ id: Math.floor(u * 12), color: Math.floor(u * 12) % 2 ? "#FFF6EA" : "#E8573F" }) }); for (let k = 0; k < 12; k++) stage.at([-2.95 + (k + 0.5) * 5.9 / 12, 3.9, 0.4], () => stage.plate([[-0.246, 0], ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI + Math.PI * i / 10; return [Math.cos(a) * 0.246, -0.16 + Math.sin(a) * 0.2]; }), [0.246, 0]], 0.02, { color: k % 2 ? "#FFF6EA" : "#E8573F", steps: [] })); });
      [-2.86, 2.86].forEach((x) => stage.at([x, -0.6, 0.36], () => stage.cyl(0.06, 4.6, { color: "#8A5638" }, { sides: 14 })));
      const apple = (r, color) => stage.group(() => { stage.lathe([[0, 0.12], [0.4, 0], [0.86, 0.36], [1, 0.95], [0.86, 1.5], [0.45, 1.74], [0.1, 1.6], [0, 1.52]].map(([a, b]) => [a * r, b * r]), { color, steps: [0.72] }, { sides: 26 }); stage.tube([[0, r * 1.5, 0], [r * 0.12, r * 2.05, 0]], r * 0.07, { color: "#6B4A38" }, { sides: 6 }); });
      const orb = (r, color) => stage.group(() => { stage.at([0, r, 0], () => stage.ball([r, r * 0.95, r], { color, steps: [0.72] }, { sides: 26 })); stage.at([0, r * 1.92, 0], () => stage.lathe([[r * 0.18, 0], [0, r * 0.09]], { color: "#5FA653", steps: [] }, { sides: 5 })); });
      const lemon = (r, color) => stage.at([0, r * 0.8, 0], { roll: Math.PI / 2, tilt: 0 }, () => stage.lathe([[0, -1.32], [0.18, -1.2], [0.6, -0.86], [0.85, -0.3], [0.85, 0.3], [0.6, 0.86], [0.18, 1.2], [0, 1.32]].map(([a, b]) => [a * r, b * r]), { color, steps: [0.72] }, { sides: 24 }));
      const grapes = (color) => stage.group(() => { for (let i = 0; i < 22; i++) { const row = Math.floor(i / 5); stage.at([((i % 5) - 2) * 0.13 * (1 - row * 0.1) + (row % 2) * 0.05, 0.12 + (i % 2) * 0.05, row * 0.14 - 0.2], () => stage.ball([0.1, 0.1, 0.1], { color: i % 3 ? color[0] : color[1], steps: [] }, { sides: 14 })); } stage.at([0, 0.2, -0.28], { turn: 2.6, tilt: -0.5 }, () => leaf(stage, 0.34, 0.32, "#5FA653")); });
      const pineapple = () => stage.group(() => { stage.lathe([[0, 0], [0.26, 0.02], [0.36, 0.3], [0.33, 0.66], [0.18, 0.86], [0, 0.88]], { color: "#F2A53B", steps: [0.72], paint: (u, v) => { const [a, b] = [Math.floor(u / TAU * 8 + v * 5.4), Math.floor(u / TAU * 8 - v * 5.4)]; return { id: `${a},${b}`, color: ["#F2A53B", "#E8913A", "#F7BC5A"][Math.abs(a + b * 2) % 3] }; } }, { sides: 40 }); stage.at([0, 0.84, 0], () => { for (let i = 0; i < 13; i++) stage.at([0, 0, 0], { turn: i * 2.399, tilt: -0.45 - i * 0.075 }, () => leaf(stage, 0.36 + (i % 3) * 0.06, 0.12, i % 2 ? "#4A8F4A" : "#6BAA60", { bend: 0.6 })); }); });
      const melon = () => stage.at([0, 0.46, 0], { roll: 0.2 }, () => stage.ball([0.5, 0.46, 0.46], { color: "#4A8F4A", steps: [0.72], paint: (u, v) => { const k = Math.floor(u * 14 + 0.18 * Math.sin(v * 24)); return { id: k, color: k % 2 ? "#3B7A48" : "#86BE62" }; } }));
      const wedge = () => stage.group(() => { stage.at([0, 0, -0.1], () => { stage.plate([[-0.5, 0.42], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI + Math.PI * i / 12; return [Math.cos(a) * 0.5, 0.42 + Math.sin(a) * 0.42]; })], 0.2, { color: "#4A8F4A" }); stage.at([0, 0, 0.201], () => stage.plate([[-0.45, 0.42], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI + Math.PI * i / 12; return [Math.cos(a) * 0.45, 0.42 + Math.sin(a) * 0.37]; })], 0, { color: "#F4FBE6", steps: [], paint: (u, v) => { const far = Math.hypot(u / 0.45, (v - 0.42) / 0.37); const seed = [[-0.22, 0.32], [0, 0.26], [0.22, 0.32], [-0.1, 0.17], [0.11, 0.17]].some(([a, b]) => Math.hypot((u - a) * 1.6, v - b) < 0.026); return seed ? { id: 1, color: "#E8483F", ink: true } : far < 0.86 ? { id: 1, color: "#E8483F" } : undefined; } })); }); });
      // 기울인 나무 상자들
      const crate = (x, y, z, w, fill) => stage.at([x, y, z], { tilt: 0.42 }, () => stage.group(() => { const d = 1.16; stage.box([w, 0.05, d], { color: "#C98B5A" }); [[0, d / 2, w, 0.05], [0, -d / 2, w, 0.05]].forEach(([a, b, p, q]) => [0.03, 0.2].forEach((h) => stage.at([a, h, b], () => stage.box([p, 0.14, q], { color: "#D99E68" })))); [-1, 1].forEach((side) => stage.at([side * w / 2, 0, 0], () => stage.box([0.06, 0.38, d], { color: "#B97A4C" }))); fill(w, d); }));
      const pile = (draw, r, up = 1) => (w, d) => { for (let k = 0; k <= up; k++) { const [cols, rows] = [Math.floor((w - 0.1) / (r * 2.02)) - k, Math.floor((d - 0.06) / (r * 2.02)) - k]; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) stage.at([(i - (cols - 1) / 2) * r * 2.02, 0.06 + k * r * 1.45, (j - (rows - 1) / 2) * r * 2.02], { turn: random() * 6 }, () => draw(i, j)); } };
      const rows = [[0.0, 1.62], [0.86, 0.52], [1.72, -0.58]];
      const [w3, gap] = [1.72, 1.82];
      crate(-gap, ...rows[0], w3, pile(() => orb(0.2, random.pick(["#F58A3C", "#F79A48"])), 0.2)); crate(0, ...rows[0], w3, pile(() => apple(0.2, random.pick(["#D9434A", "#E25A50"])), 0.2)); crate(gap, ...rows[0], w3, pile(() => lemon(0.2, random.pick(["#F9CE45", "#FBDA68"])), 0.21));
      crate(-gap, ...rows[1], w3, (w, d) => { [[-0.5, 0.25], [0.02, 0.22], [0.5, 0.28], [-0.26, -0.22], [0.28, -0.24]].forEach(([x, z], i) => stage.at([x, 0.08 + (i > 2 ? 0.08 : 0), z], { turn: random.range(-0.3, 0.3) }, () => grapes(i % 2 ? ["#A9CB7C", "#C3DC96"] : ["#7C5BA6", "#9A78C0"]))); });
      crate(0, ...rows[1], w3, pile(() => orb(0.2, random.pick(["#F7A6A0", "#F9BBA4"])), 0.2)); crate(gap, ...rows[1], w3, pile(() => apple(0.2, random.pick(["#A9CB5C", "#BFD977"])), 0.2));
      stage.at([-gap - 0.36, 1.86, -0.72], () => melon()); stage.at([-gap + 0.52, 1.84, -0.36], { turn: 0.2 }, () => wedge()); [-0.52, 0.08, 0.62].forEach((x, i) => stage.at([x, 1.86, -0.62 + (i % 2) * 0.2], () => pineapple())); crate(gap, ...rows[2], w3, pile(() => strawberry(stage, 0.36, { leaves: true }), 0.17, 0));
      stage.at([0, 1.7, -0.66], () => stage.box([5.6, 0.14, 1.0], { color: "#B97A4C" }));
      // 상자를 받치는 단
      [[0.5, -0.6, 1.0, 0.98], [0.2, 0.2, -0.4, 1.8]].forEach(([, , ,], k) => stage.at([0, -0.6, k ? -0.7 : 0.45], () => stage.box([5.5, k ? 2.1 : 1.2, 1.0], { color: "#A8693F", paint: planks(["#A8693F", "#B97A4C"], 0.3, 6) }))); stage.at([0, -0.6, 1.55], () => stage.box([5.5, 0.5, 0.9], { color: "#A8693F", paint: planks(["#A8693F", "#B97A4C"], 0.25, 6) }));
      [[-2.2, 3.35], [0, 3.35], [2.2, 3.35]].forEach(([x, y], i) => stage.at([x, y, 0.3], () => stage.group(() => { stage.wire([[0, 0.26, 0], [0, 0.6, 0]], 2.4); stage.lathe([[0.3, 0], [0.26, 0.06], [0.08, 0.2], [0.05, 0.28], [0, 0.28]], { color: ["#F2C25B", "#7CC8C0", "#F2C25B"][i] }, { sides: 36 }); stage.at([0, 0.0, 0], () => stage.ball([0.13, 0.13, 0.13], { color: "#FFF1B8", glow: 1 }, { sides: 20 })); })));
    },
    engrave: { limit: 32, least: 175 }
  },
  {
    title: "팬케이크 아침",
    category: "음식과 소품",
    set: "autumn",
    view: {
      eye: [-0.8, 3.7, 6.4], target: [0.02, 0.9, -0.1], fov: 38,
      ambient: ["#C4BFEC", 0.6],
      sun: { from: [0.7, 0.9, 0.35], color: "#FFE9BE", power: 0.64, reach: 7 },
      steps: [0.64, 1.0],
      sky: (x, y) => { const k = Math.floor(x * 7); return { id: "w" + k, color: k % 2 ? "#F7D9A8" : "#FBE6C0" }; }
    },
    draw(stage) {
      const random = createRandom(8);
      stage.at([0, -0.02, 0], () => stage.box([20, 0.001, 8.5], { color: "#5B86A8", steps: [0.72], paint: tiles(["#5B86A8", "#86AFC8", "#5B86A8", "#B9D3DE"], 0.92) }));
      dish(stage, 1.95, "#FFFDF6", [[0.82, 0.92, "#F2A53B"]], 0.16);
      // 겹쳐 쌓은 팬케이크
      stage.group(() => { for (let k = 0; k < 6; k++) stage.at([random.range(-0.06, 0.06), 0.08 + k * 0.25, random.range(-0.05, 0.05)], () => { const r = 1.24 - k * 0.015; stage.lathe([[0, 0], [r * 0.93, 0], [r, 0.07], [r, 0.18], [r * 0.93, 0.25], [r * 0.8, 0.255], [0, 0.255]], { color: "#F3C583", steps: [0.68], paint: (u, v) => v > 0.236 || v < 0.02 ? { id: 1, color: "#C97F3E" } : undefined }, { sides: 72 }); }); });
      const top = 1.6;
      // 흘러내리는 시럽
      stage.at([0, top - 0.02, 0], () => stage.group(() => { stage.sheet((u, v) => { const a = u * TAU; const run = 0.12 + 0.62 * Math.max(0, Math.sin(a * 3 + 0.8)) ** 2 + 0.34 * Math.max(0, Math.sin(a * 5 + 2)) ** 3; const over = Math.max(0, v - 0.5) * 2; const flat = Math.min(1, v * 2) * 1.2; return over ? [Math.sin(a) * (1.2 + 0.075 * Math.min(1, over * 6)), 0.035 - over * run, Math.cos(a) * (1.2 + 0.075 * Math.min(1, over * 6))] : [Math.sin(a) * flat, 0.035, Math.cos(a) * flat]; }, 160, 30, { color: "#A8521F", steps: [0.72] }); }));
      stage.at([-0.12, top + 0.03, 0.1], { turn: 0.5 }, () => stage.box([0.62, 0.24, 0.55], { color: "#FFE58A", steps: [0.72] }));
      stage.at([0.56, top + 0.02, 0.42], { tilt: 0.3, turn: 0.4 }, () => strawberry(stage, 0.52)); stage.at([0.62, top + 0.02, -0.3], { roll: 0.3 }, () => strawberry(stage, 0.5));
      [[-0.62, 0.5], [-0.4, 0.78], [0.12, 0.82], [-0.74, -0.1], [0.05, -0.55]].forEach(([x, z]) => stage.at([x, top + 0.13, z], () => blueberry(stage, 0.14)));
      [[-1.42, 0.75, 0.1], [-1.05, 1.18, 0.1], [1.2, 1.05, 0.12], [1.5, 0.5, 0.12]].forEach(([x, z], i) => stage.at([x, 0.18, z], () => i < 2 ? stage.group(() => { stage.cyl(0.26, 0.1, { color: "#FFF1C9", steps: [0.72] }, { sides: 32 }); stage.at([0, 0.102, 0], () => stage.lathe([[0.1, 0], [0, 0.001]], { color: "#F2D28A", steps: [] }, { sides: 14 })); }) : stage.at([0, 0.04, 0], () => blueberry(stage, 0.15))));
      // 커피, 시럽 단지, 우유
      stage.at([-1.95, 0, -1.9], () => { dish(stage, 0.98, "#FFFDF6", [[0.82, 0.92, "#5B86A8"]], 0.1); stage.at([0, 0.05, 0], () => cup(stage, 0.62, 0.68, "#FFFDF6", "#7A4630", { band: "#5B86A8", turn: 2.6 })); });
      stage.at([1.95, 0, -1.75], () => stage.group(() => { stage.lathe([[0, 0], [0.5, 0], [0.62, 0.35], [0.55, 0.85], [0.32, 1.12], [0.34, 1.35], [0.28, 1.35], [0.26, 1.2]], { color: "#E8A04C", steps: [0.8], paint: (u, v) => v > 0.82 ? { id: 1, color: "#CFE3E8" } : undefined }); stage.tube(path([[0.3, 1.2, 0], [0.85, 1.1, 0], [0.82, 0.55, 0], [0.55, 0.42, 0]], 6), 0.07, { color: "#CFE3E8" }, { sides: 12 }); }));
      stage.at([0.2, 0, -2.9], () => stage.group(() => { stage.lathe([[0, 0], [0.42, 0], [0.46, 0.06], [0.44, 1.2], [0.24, 1.62], [0.24, 1.95], [0.28, 2.0], [0.22, 2.0]], { color: "#FFFDF6", steps: [0.8], paint: (u, v) => v > 1.3 ? { id: 1, color: "#D7E9EC" } : undefined }); }));
      stage.at([-1.72, 0, 1.95], { turn: 0.12 }, () => { stage.box([0.95, 0.03, 2.2], { color: "#F2704B", steps: [0.72] }); stage.at([-0.14, 0.03, 0.9], () => fork(stage, 1.9)); stage.at([0.24, 0.04, 0.95], flatDown, () => stage.plate([[-0.04, 0], [0.04, 0], [0.05, 0.85], [0.11, 0.95], [0.1, 1.6], [0.0, 1.9], [-0.05, 0.9]], 0.03, { color: "#C9CEDA" })); });
      stage.at([1.62, 0.02, 2.1], () => { [0, 2.1, 4.2].forEach((turn, i) => stage.at([0, 0, 0], { turn, tilt: -0.3 }, () => leaf(stage, 0.6, 0.34, i % 2 ? "#5FA653" : "#7DBE6E", { bend: 0.7 }))); stage.at([0.1, 0.16, 0.08], () => blueberry(stage, 0.15)); stage.at([-0.22, 0.02, 0.3], { roll: 1.2 }, () => strawberry(stage, 0.42)); });
    },
    engrave: { limit: 34, least: 190 }
  },
  {
    title: "마카롱과 홍차",
    category: "음식과 소품",
    set: "candy",
    view: {
      eye: [-0.9, 3.4, 7.6], target: [0, 1.66, 0], fov: 39,
      ambient: ["#C9C4F0", 0.62],
      sun: { from: [-0.7, 1, 0.6], color: "#FFF0D2", power: 0.56, reach: 7, center: [0, 1.2, 0] },
      steps: [0.68, 1.02],
      sky: (x, y) => { const [cx, wide, top] = [0.52, 0.36, 0.1]; const arch = Math.hypot((x - cx) / wide, (y - top - 0.27) / 0.27); if (Math.abs(x - cx) < wide && (y > top + 0.27 || arch < 1)) { const bar = Math.min(Math.abs(x - cx), Math.abs(y - 0.37)) < 0.008; const far = Math.hypot(x - 0.66, (y - 0.24) * 1.34); const k = far < 0.09 ? 0 : 1 + Math.min(3, Math.floor((far - 0.09) / 0.13)); return bar ? { id: "bar", color: "#FFFDF6" } : { id: `g${k}${x > cx}${y > 0.37}`, color: ["#FFF6D0", "#FFE3B8", "#F9CDBE", "#E4BCD2", "#C3B8E2"][k] }; } if (Math.abs(x - cx) < wide + 0.04 && (y > top + 0.27 || Math.hypot((x - cx) / (wide + 0.04), (y - top - 0.27) / 0.3) < 1)) return { id: "frame", color: "#FFFDF6" }; const k = Math.floor(x * 9); return { id: "w" + k, color: k % 2 ? "#A9D0C4" : "#B9DBCE" }; }
    },
    draw(stage) {
      const random = createRandom(12);
      stage.at([0, -0.02, 0], () => stage.box([20, 0.001, 8], { color: "#FBE3DE", steps: [0.72], paint: stripes(["#FBE3DE", "#F6CFD0"], 0.9) }));
      const macaron = (r, color) => stage.group(() => { [0, 1].forEach((k) => stage.at([0, k ? r * 0.72 : r * 0.42, 0], () => stage.lathe(k ? [[r, 0], [r * 0.98, r * 0.14], [r * 0.75, r * 0.4], [0, r * 0.5]] : [[0, -r * 0.42], [r * 0.8, -r * 0.4], [r, -r * 0.1], [r, 0]], { color, steps: [0.72] }, { sides: 32 }))); stage.at([0, r * 0.4, 0], () => stage.cyl(r * 0.9, r * 0.34, { color: "#FFF6EA", steps: [] }, { sides: 32 })); });
      const cupcake = (color, cap) => stage.group(() => { stage.lathe([[0, 0], [0.22, 0], [0.31, 0.32], [0, 0.32]], { color, paint: (u) => ({ id: Math.floor(u / TAU * 16), color: Math.floor(u / TAU * 16) % 2 ? color : "#FFFDF6" }) }, { sides: 48 }); [[0.34, 0.3], [0.26, 0.46], [0.16, 0.6]].forEach(([r, y], k) => stage.at([0, y, 0], () => stage.lathe([[r * 0.85, 0], [r, 0.08], [r * 0.8, 0.18], [0, 0.2]], { color: cap, steps: [0.74] }, { sides: 36 }))); stage.at([0, 0.86, 0], () => stage.ball([0.1, 0.1, 0.1], { color: "#D9434A" }, { sides: 18 })); });
      const tones = ["#F59BB5", "#A9CB7C", "#F7C978", "#B69BD8", "#8FC6EA", "#F2A08B"];
      // 삼단 접시
      stage.at([-0.55, 0, -0.35], () => {
        stage.group(() => { [[0, 1.62], [1.45, 1.25], [2.72, 0.88]].forEach(([y, r]) => stage.at([0, y, 0], () => { dish(stage, r, "#FFFDF6", [[0.84, 0.94, "#F08C86"]], 0.12); })); stage.cyl(0.055, 3.55, { color: "#E8B64C" }, { sides: 16 }); stage.at([0, 3.55, 0], () => stage.tube(ring(0.2, 28).map(([x, , z]) => [x, z + 0.2, 0]), 0.04, { color: "#E8B64C" }, { sides: 8, isClosed: true })); });
        const lay = (y, r, n, draw, from = 0) => { for (let i = 0; i < n; i++) { const a = from + i * TAU / n; stage.at([Math.sin(a) * r, y + 0.06, Math.cos(a) * r], { turn: a }, () => draw(i)); } };
        lay(0, 1.1, 9, (i) => i % 3 === 2 ? cupcake("#F59BB5", "#FFF1DC") : macaron(0.31, tones[i % 6])); lay(1.45, 0.8, 7, (i) => i % 2 ? cupcake("#8FC6EA", "#F7C3CE") : macaron(0.29, tones[(i + 3) % 6]), 0.2); lay(2.72, 0.5, 6, (i) => i % 2 ? strawberry(stage, 0.36) : macaron(0.24, tones[(i + 1) % 6]), 0.3);
      });
      // 찻주전자와 찻잔
      stage.at([1.95, 0, -0.75], { turn: -0.35 }, () => stage.group(() => { const mat = { color: "#FFFDF6", steps: [0.76], paint: (u, v) => v > 0.55 && v < 0.72 ? { id: "band", color: "#7CC8C0" } : undefined }; stage.lathe([[0, 0], [0.42, 0], [0.44, 0.08], [0.78, 0.45], [0.8, 0.85], [0.5, 1.28], [0.36, 1.34]], mat); stage.at([0, 1.32, 0], () => stage.lathe([[0.38, 0], [0.32, 0.12], [0.08, 0.2], [0.12, 0.3], [0, 0.38]], { color: "#F08C86" })); stage.tube(path([[0.7, 0.45, 0], [1.05, 0.62, 0], [1.12, 1.0, 0], [1.32, 1.22, 0]], 6), (t) => 0.17 - t * 0.09, { color: "#FFFDF6" }); stage.tube(path([[-0.68, 0.98, 0], [-1.12, 1.08, 0], [-1.14, 0.5, 0], [-0.72, 0.38, 0]], 6), 0.07, { color: "#FFFDF6" }, { sides: 12 }); }));
      stage.at([1.52, 0, 1.55], () => { dish(stage, 0.95, "#FFFDF6", [[0.84, 0.94, "#7CC8C0"]], 0.1); stage.at([0, 0.05, 0], () => cup(stage, 0.6, 0.6, "#FFFDF6", "#C9703E", { band: "#7CC8C0", turn: 0.5 })); });
      stage.at([-1.75, 0, 1.9], () => { macaron(0.32, "#B69BD8"); stage.at([0.62, 0.02, 0.18], () => macaron(0.32, "#A9CB7C")); stage.at([0.3, 0.3, -0.42], { tilt: 0.0 }, () => 0); });
      for (let i = 0; i < 6; i++) stage.at([random.range(-0.4, 0.4) + 0.1, 0.02, 2.5 + random.range(-0.25, 0.25)], { turn: random() * 6, tilt: -0.06 }, () => leaf(stage, 0.24, 0.2, i % 2 ? "#F59BB5" : "#F7C3CE", { bend: 0.5, fold: 0.1 }));
    },
    engrave: { limit: 32, least: 170 }
  }
];
