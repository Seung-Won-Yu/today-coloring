// 장면 도안의 다른 시간. 완성한 그림에 노을과 밤의 빛을 입힐 때 쓴다 (scripts/lights.py 가 빛 지도로 굽는다).
// 한 시간이 { view, probe }: view 는 무대의 빛만 바꾸고, probe 는 하늘·창·전등처럼 스스로 빛나거나 어두워지는 자리를 정한다.
// 낮(day)은 견주는 바탕이라 대개 적지 않는다.
// 물건의 자리와 모양은 바꾸지 않는다. 도안의 칸과 어긋난다.
const WARM = [2.4, 1.15, 0.32];
const LAMP = [2.6, 1.6, 0.7];
const MOON = [1.35, 1.5, 2.0];

// 물건마다 늘 같은 값이 나오는 0~1 의 수. 어느 창에 불이 켜졌는지 정한다.
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const hashText = (text) => hash([...String(text)].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7));
const mix = (a, b, t) => a.map((value, k) => value + (b[k] - value) * Math.max(0, Math.min(1, t)));

// 하늘: 위에서 지평선(low, 0~1)까지 색이 변한다. 해와 달은 색을 남긴다.
const DUSK = [[0.62, 0.38, 0.66], [1.75, 0.72, 0.34]];
const NIGHT = [[0.05, 0.08, 0.26], [0.14, 0.19, 0.46]];
const sky = ([high, low], { horizon = 0.4, orbs = ["sun", "halo", "moon"], isNight = high[0] < 0.3 } = {}) => ({ sky: id, y }) => {
  if (id === undefined) return null;
  if (id === orbs[0] || id === orbs[2]) return isNight ? { light: MOON, mono: 0.75, glow: [0.34, 0.4, 0.62] } : { light: [2.0, 1.05, 0.5], mono: 0.2, glow: [0.95, 0.4, 0.12] };
  if (id === orbs[1]) return isNight ? { light: mix(mix(high, low, y / horizon), [0.5, 0.6, 1.0], 0.35), mono: 0.85 } : { light: [1.9, 0.85, 0.36], mono: 0.5 };
  return { light: mix(high, low, y / horizon), mono: 0.85 };
};
// 창밖이 보이는 자리
const outside = (ids, light, mono = 0.7) => ({ id }) => ids.includes(id) ? { light, mono } : null;
const either = (...probes) => (hit) => { for (const probe of probes) { const made = probe(hit); if (made) return made; } return null; };
const isColor = (...colors) => ({ mat }) => Boolean(mat) && colors.includes(mat.color);

const evening = (from, { ambient = ["#8C7FC8", 0.42], power = 1.02, ...rest } = {}) => ({ ambient, sun: { from, color: "#FF8A40", power, reach: 12, center: [0, 1, 0], ...rest } });
const moonlit = (from, { ambient = ["#4256C4", 0.17], power = 0.12, lamps = [], ...rest } = {}) => ({ ambient, sun: from && { from, color: "#8FB0FF", power, reach: 12, center: [0, 1, 0], ...rest }, lamps });
const lamp = (at, power, reach, color = "#FFB763") => ({ at, color, power, reach });

// 바닷마을의 문등. 집들이 줄지어 선 높이마다 놓는다.
const doorLamps = Array.from({ length: 27 }, (_, i) => {
  const [row, k] = [Math.floor(i / 3), i % 3];
  return lamp([-4.6 + row * 0.42 + (k + hash(row * 9 + k)) * 11 / 3, 1.35 + row * 1.12, 1.5 - row * 1.35 + 1.15], 0.5, 0.62, "#FFB35C");
});
const villagePane = (chance) => (hit) => isColor("#3D5A80")(hit) && hash(hit.part) < chance ? { glow: WARM } : null;
const towerPane = (chance) => ({ mat, id, part }) => {
  if (!mat || !mat.paint || !/^(r|c|-?\d+,)/.test(String(id))) return null;
  const at = hashText(`${part}${id}`);
  return at < chance ? { glow: at < chance * 0.2 ? [0.9, 1.5, 1.9] : [2.1, 1.15, 0.42] } : null;
};

// 너무 가늘어 도안에 남지 않은 조각은 둘레와 같은 빛을 준다. 그러지 않으면 빈자리에 빛줄기만 뜬다. 낮에도 함께 맞춘다.
// 수영장: 왼쪽 야자의 오른쪽 잎 끝은 하늘에, 호수: 물결에 비친 빛은 물에 묻혔다.
const hiddenFrond = (hit, light, mono) => hit.part === 16 || hit.part === 15 && hit.point[0] > -1.85 ? { light, mono } : null;
const hiddenGlint = (light) => (hit) => isColor("#DCE6F2")(hit) ? { light } : null;

export const LIGHTS = {
  "city-02": {
    dusk: { view: evening([-1.0, 0.42, 0.35], { reach: 10, center: [0, 1, -1], ambient: ["#A08AC8", 0.46] }), probe: ({ mat }) => mat && mat.isClear ? { light: [1.5, 0.72, 0.42], mono: 0.55 } : mat && mat.glow ? { light: [1.7, 0.85, 0.45], mono: 0.4 } : null },
    night: { view: moonlit([-0.5, 1.3, 0.35], { center: [0, 1, -1], power: 0.16, lamps: [lamp([0.05, 1.5, 1.1], 1.35, 1.25), lamp([0, 2.7, -2.4], 0.8, 1.2), lamp([0, 2.6, -6], 0.7, 1.2)] }), probe: ({ mat }) => mat && (mat.isClear || mat.glow) ? { light: [0.09, 0.14, 0.38], mono: 0.75 } : null }
  },
  "city-03": {
    dusk: { view: { ambient: ["#8C74C0", 0.34], lamps: [lamp([0, 2.6, 2.6], 0.5, 1.7), lamp([0, 2.6, -0.6], 0.5, 1.7), lamp([0, 2.6, -6.4], 2.0, 3.0, "#FF8A40")] }, probe: ({ mat }) => mat && mat.color === "#FFE9A8" && mat.paint ? { light: [2.0, 0.95, 0.4] } : null },
    night: { view: { ambient: ["#4256C4", 0.13], lamps: [lamp([0, 2.6, 2.6], 1.0, 1.5), lamp([0, 2.6, -0.6], 1.0, 1.5), lamp([0, 2.6, -3.8], 0.9, 1.4)] }, probe: ({ mat }) => mat && mat.color === "#FFE9A8" ? mat.paint ? { light: [0.1, 0.15, 0.42], mono: 0.7 } : { glow: LAMP } : null }
  },
  "city-05": {
    dusk: { view: evening([-1.0, 0.26, 0.5], { reach: 15, center: [1, 5, -3] }), probe: either(sky(DUSK, { horizon: 0.36 }), villagePane(0.22)) },
    night: { view: moonlit([0.5, 0.95, 0.6], { reach: 15, center: [1, 5, -3], lamps: doorLamps }), probe: either(sky(NIGHT, { horizon: 0.36 }), villagePane(0.72)) }
  },
  "city-06": {
    dusk: { view: evening([-1.0, 0.34, 0.2], { reach: 28, center: [0, 4, -4], power: 1.15 }), probe: either(sky(DUSK), towerPane(0.16)) },
    night: { view: moonlit([-0.4, 1, 0.4], { reach: 28, center: [0, 4, -4], power: 0.14, ambient: ["#4256C4", 0.2], lamps: Array.from({ length: 24 }, (_, i) => lamp([(i % 6 - 3) * 4.6 + 2.3, 0.6, 2.3 - Math.floor(i / 6) * 4.6], 0.95, 1.6)) }), probe: either(sky(NIGHT), towerPane(0.55)) }
  },
  "rooms-03": {
    dusk: { view: evening([-0.9, 1.15, -0.55], { reach: 2.2, center: [0, 0, 0], ambient: ["#8670BE", 0.3], power: 1.1 }) },
    night: { view: { ambient: ["#4256C4", 0.13], sun: null, lamps: [lamp([-0.75, 0.62, -0.55], 2.0, 0.62)] } }
  },
  "rooms-04": {
    dusk: { view: evening([-0.7, 0.55, 0.9], { reach: 5, center: [0, 1.4, 0] }), probe: either(sky([[0.86, 0.45, 0.62], [1.3, 0.62, 0.5]]), ({ mat }) => mat && mat.color === "#8FD0E8" ? { light: [1.7, 0.8, 0.42], mono: 0.6 } : mat && ["#FFD66B", "#FF9A8B", "#8FE0D0"].includes(mat.color) ? { glow: [1.3, 0.78, 0.4] } : null) },
    night: { view: { ambient: ["#4256C4", 0.16], sun: null, lamps: [lamp([-1.25, 1.36, 1.36], 1.7, 0.85), lamp([-0.5, 1.12, -0.95], 0.55, 0.5, "#8FE3FF"), ...Array.from({ length: 7 }, (_, i) => lamp([-1.4 + i * 0.47, 3.12, -1.42], 0.32, 0.42))] }, probe: either(sky([[0.07, 0.09, 0.28], [0.07, 0.09, 0.28]]), ({ mat, id }) => !mat || !mat.glow ? null : mat.color === "#8FD0E8" ? { light: id === "bar" ? [0.4, 0.38, 0.42] : [0.08, 0.13, 0.36], mono: 0.7 } : mat.color === "#7FD0D8" ? { glow: [0.8, 1.1, 1.3] } : { glow: mat.color === "#FFE3A0" ? LAMP : [2.2, 1.4, 0.8] }) }
  },
  "rooms-05": {
    dusk: { view: evening([-1.0, 0.42, 0.55], { reach: 2.4, center: [0, 0.5, 0], ambient: ["#8670BE", 0.32], power: 1.1 }) },
    night: { view: { ambient: ["#4256C4", 0.15], sun: null, lamps: [lamp([-0.52, 0.52, 0.28], 1.6, 0.52)] }, probe: ({ mat }) => mat && mat.glow ? { glow: LAMP } : null }
  },
  "rooms-06": {
    dusk: { view: { ...evening([-0.9, 0.5, 0.9], { reach: 5, center: [0, 1.2, 0], ambient: ["#8C7FC8", 0.36], power: 0.95 }), lamps: [-0.75, 0.1, 0.95].map((x) => lamp([x, 1.95, 0.75], 0.35, 0.7)) }, probe: (hit) => isColor("#FFF1C4")(hit) ? { glow: [1.5, 0.9, 0.4] } : null },
    night: { view: { ambient: ["#4256C4", 0.15], lamps: [-0.75, 0.1, 0.95].map((x) => lamp([x, 1.9, 0.8], 1.25, 0.72)) }, probe: (hit) => isColor("#FFF1C4")(hit) ? { glow: LAMP } : null }
  },
  "tale-03": {
    dusk: { view: evening([-0.9, 0.34, 0.6], { reach: 10 }), probe: either(sky([[0.7, 0.42, 0.72], [1.35, 0.62, 0.42]], { horizon: 0.9 }), (hit) => isColor("#FFE7A0")(hit) ? { glow: WARM } : null) },
    night: { view: moonlit([0.7, 0.9, 0.5], { reach: 10, power: 0.2, ambient: ["#4256C4", 0.2], lamps: [lamp([-1.0, 0.95, 1.1], 1.3, 0.8), lamp([-2.9, 2.6, -3.0], 0.9, 0.9), lamp([2.3, 4.0, -5.4], 0.9, 0.8), lamp([4.1, 2.6, -0.9], 0.6, 0.6)] }), probe: either(sky([[0.06, 0.09, 0.29], [0.15, 0.19, 0.46]], { horizon: 0.9 }), (hit) => isColor("#FFE7A0")(hit) ? { glow: LAMP } : null) }
  },
  "quiet-03": {
    dusk: { view: evening([-0.9, 0.45, 0.7], { reach: 3.2, center: [0, 0.8, 0], power: 0.95 }), probe: ({ id }) => /^l\d/.test(id) ? { light: [2.0, 1.05, 0.56], mono: 0.45 } : null },
    night: { view: moonlit([-0.75, 0.62, 0.72], { reach: 3, center: [0, 0.8, 0], power: 0.3, ambient: ["#4256C4", 0.17] }), probe: ({ id }) => /^l\d/.test(id) ? { light: [0.5, 0.66, 1.15], mono: 0.4 } : null }
  },
  "quiet-04": {
    dusk: { view: evening([-1.0, 0.34, 0.55], { reach: 3.2, center: [0, 0.4, 0], power: 1.1 }) },
    night: { view: { ambient: ["#4256C4", 0.15], sun: null, lamps: [lamp([-1.0, 1.35, 0.75], 1.7, 0.8)] } }
  },
  "quiet-05": {
    day: { probe: (hit) => hiddenFrond(hit, [1, 1, 1], 0) },
    dusk: { view: evening([-0.8, 0.34, 0.7]), probe: either(sky(DUSK, { horizon: 0.42 }), (hit) => hiddenFrond(hit, mix(...DUSK, 0.41), 0.85), (hit) => isColor("#4F8FA8")(hit) || hit.id === "g" ? { glow: [1.3, 0.62, 0.24] } : null) },
    night: { view: moonlit([-0.4, 1, 0.5], { ambient: ["#4256C4", 0.18], power: 0.14, lamps: [lamp([0.7, 1.4, -1.6], 1.35, 1.5), lamp([-1.4, 1.0, 1.0], 0.5, 1.6, "#6FE6F0"), lamp([2.6, 0.8, 1.2], 0.5, 1.6, "#6FE6F0"), lamp([0.6, 0.6, 6.8], 0.4, 1.6, "#6FE6F0")] }), probe: either(sky(NIGHT, { horizon: 0.42 }), (hit) => hiddenFrond(hit, mix(...NIGHT, 0.41), 0.85), (hit) => isColor("#4F8FA8")(hit) || hit.id === "g" ? { glow: WARM } : isColor("#3FB4C4")(hit) ? { light: [0.42, 0.95, 1.1], glow: [0.12, 0.42, 0.5] } : null) }
  },
  "quiet-06": {
    dusk: { view: evening([-0.8, 0.4, 0.6], { reach: 10, center: [0, 2, 0] }), probe: either(sky(DUSK, { horizon: 0.24 }), (hit) => isColor("#2F8FB2")(hit) ? { light: [1.25, 0.62, 0.52], mono: 0.35 } : null) },
    night: { view: moonlit([-0.4, 1, 0.4], { reach: 10, center: [0, 2, 0], power: 0.16, lamps: [lamp([-0.75, 3.1, 2.5], 1.2, 0.95), lamp([0.7, 2.9, 1.3], 0.8, 0.8), lamp([-1.0, 2.2, -1.9], 0.8, 0.9)] }), probe: either(sky(NIGHT, { horizon: 0.24 }), (hit) => isColor("#2F6FB0", "#3F82C2")(hit) && hit.mat.steps ? { glow: WARM } : null) }
  },
  "quiet-07": {
    day: { probe: hiddenGlint([0.51, 0.45, 0.5]) },
    dusk: { view: evening([-0.95, 0.22, 0.35], { reach: 26, center: [0, 2, -6], power: 1.25, ambient: ["#7F78CC", 0.44] }), probe: either(({ sky: id, y }) => id === undefined ? null : { light: mix(DUSK[0], DUSK[1], 1 - Math.abs(y - 0.553) / 0.4), mono: 0.8 }, hiddenGlint([0.52, 0.2, 0.21])) },
    night: { view: moonlit([-0.6, 0.8, 0.42], { reach: 26, center: [0, 2, -6], power: 0.62, ambient: ["#4256C4", 0.17] }), probe: either(({ sky: id, y }) => id === undefined ? null : { light: mix(NIGHT[0], NIGHT[1], 1 - Math.abs(y - 0.553) / 0.45), mono: 0.85 }, hiddenGlint([0.08, 0.13, 0.3])) }
  },
  "quiet-08": {
    dusk: { view: evening([-0.95, 0.34, 0.75], { reach: 5, ambient: ["#8A6FB8", 0.42], power: 0.98 }), probe: outside(["sky", "low", "sun", "h1", "h2"], [1.35, 0.68, 0.42], 0.3) },
    night: { view: { ambient: ["#4C5CB8", 0.13], sun: null, lamps: [lamp([-0.67, 1.58, -0.2], 1.9, 1.0)] }, probe: either(outside(["sky", "low", "sun", "h1", "h2"], [0.08, 0.12, 0.34]), (hit) => isColor("#F2B65A")(hit) && hit.point[1] > 1.5 ? { glow: WARM } : null) }
  }
};
