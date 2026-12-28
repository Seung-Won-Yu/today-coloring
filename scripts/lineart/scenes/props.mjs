// 장면에 놓는 물건들. 모두 바닥 가운데가 원점이고, 길이의 단위는 미터다.
const TAU = Math.PI * 2;

export function createRandom(seed) {
  let state = seed;
  const next = () => {
    state = state + 0x6D2B79F5 | 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  next.range = (from, to) => from + (to - from) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

// ── 무늬. 면 위의 자리(u, v)를 보고 칸의 번호와 색을 정한다 ──

// 나무 널. 이음매가 어긋나게 깔린다.
export const planks = (colors, wide = 0.14, long = 1.1, isTall = false) => (u, v) => {
  const [a, b] = isTall ? [u, v] : [v, u];
  const row = Math.floor(a / wide);
  const cut = Math.floor(b / long + (row * 0.37 % 1 + 1) % 1);
  const at = Math.abs(row * 7 + cut * 13);
  return { id: `${row},${cut}`, color: colors[at % colors.length] };
};
export const tiles = (colors, size) => (u, v) => {
  const [a, b] = [Math.floor(u / size), Math.floor(v / size)];
  return { id: `${a},${b}`, color: colors[Math.abs(a + b) % colors.length] };
};
export const bricks = (colors, wide = 0.24, tall = 0.09) => (u, v) => {
  const row = Math.floor(v / tall);
  const at = Math.floor(u / wide + (row % 2 ? 0.5 : 0));
  return { id: `${at},${row}`, color: colors[Math.abs(at * 5 + row * 3 + (at * row) % 4) % colors.length] };
};
export const stripes = (colors, size, isTall = true) => (u, v) => {
  const at = Math.floor((isTall ? u : v) / size);
  return { id: at, color: colors[Math.abs(at) % colors.length] };
};
// 격자 창살. 살은 먹으로 칠한다.
export const panes = (colors, wide, tall, bar = 0.02) => (u, v) => {
  const [a, b] = [Math.floor(u / wide), Math.floor(v / tall)];
  const [x, y] = [u - a * wide, v - b * tall];
  return { id: `${a},${b}`, color: colors[Math.abs(a * 3 + b * 5) % colors.length], ink: Math.min(x, wide - x) < bar || Math.min(y, tall - y) < bar };
};

// ── 물건 ──

// 책을 한 줄로 꽂는다. length 만큼 채운다.
export function bookRow(stage, random, length, tall, colors, depth = 0.18) {
  let x = 0;
  while (x < length - 0.02) {
    const wide = Math.min(length - x, random.range(0.026, 0.06));
    const high = tall * random.range(0.68, 0.97);
    const color = random.pick(colors);
    const leans = random() < 0.09 && x + 0.1 < length;
    const band = random() < 0.4 ? random.pick(colors) : null;
    stage.group(() => stage.at([x + wide / 2, 0, 0], { roll: leans ? -0.14 : 0 }, () => {
      stage.box([wide, high, depth * random.range(0.8, 1)], { color, sides: { 0: band ? { paint: (u, v) => v > high * 0.62 && v < high * 0.78 ? { id: 1, color: band } : { id: 0, color } } : {}, 4: { color: "#F3E9D2" } } });
    }));
    x += wide + (leans ? 0.05 : 0);
  }
}

export function pot(stage, radius, height, color, rim = true) {
  stage.lathe([[0, 0], [radius * 0.72, 0], [radius * 0.94, height * 0.8], ...(rim ? [[radius * 1.06, height * 0.8], [radius * 1.08, height], [radius * 0.92, height]] : [[radius, height], [radius * 0.9, height]]), [radius * 0.86, height * 0.9], [0, height * 0.9]], { color, sides: 36 });
}

// 잎 한 장. 뿌리에서 length 만큼 뻗고 bend 만큼 휜다. 가운데 잎맥에서 접힌다.
export function leaf(stage, length, wide, color, { bend = 0.5, fold = 0.25, tip = 1.4, under } = {}) {
  [-1, 1].forEach((side) => stage.sheet((u, v) => {
    const half = wide / 2 * Math.sin(Math.PI * Math.min(1, v) ** (1 / tip)) ** 0.85;
    const angle = bend * v;
    const along = bend ? [Math.sin(angle) / bend * length, (1 - Math.cos(angle)) / bend * length] : [v * length, 0];
    return [side * u * half, -along[1] + u * half * fold, along[0]];
  }, 5, 14, { color: side < 0 && under ? under : color }));
}

// 넓은 잎을 사방으로 뻗은 화초
export function plant(stage, random, { count = 12, length = 0.5, wide = 0.16, colors, rise = [0.3, 1.2], bend = 0.9, stem = 0 }) {
  for (let i = 0; i < count; i++) {
    const turn = i * 2.399 + random.range(-0.2, 0.2);
    const lift = rise[0] + (rise[1] - rise[0]) * (i / count) ** 0.8;
    const size = random.range(0.8, 1.1);
    stage.group(() => stage.at([0, 0, 0], { turn, tilt: -lift }, () => {
      const long = stem * size;
      if (stem) stage.wire([[0, 0, 0], [0, 0, long]], 3);
      stage.at([0, 0, long], () => leaf(stage, length * size, wide * size, random.pick(colors), { bend }));
    }));
  }
}

// 덩굴. 매단 자리에서 아래로 늘어진다.
export function vine(stage, random, length, colors, size = 0.07) {
  const [swayX, swayZ] = [random.range(-0.12, 0.12), random.range(0, 0.1)];
  const at = (t) => [Math.sin(t * 5 + swayX * 40) * 0.03 + swayX * t, -length * t, swayZ * t];
  stage.wire(Array.from({ length: 14 }, (_, i) => at(i / 13)), 2);
  const count = Math.round(length / size * 1.5);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.6) / count;
    stage.at(at(t), { turn: i % 2 ? 1.1 : -1.1, tilt: 0.7 }, () => leaf(stage, size * random.range(0.9, 1.3), size * 0.8, random.pick(colors), { bend: 0.5, tip: 1.1 }));
  }
}

export function mug(stage, color, { radius = 0.045, height = 0.1, drink = "#6B3F2A" } = {}) {
  stage.group(() => {
    stage.lathe([[0, 0], [radius * 0.86, 0], [radius, height * 0.15], [radius, height], [radius * 0.88, height], [radius * 0.88, height * 0.86]], { color });
    stage.at([0, height * 0.86, 0], () => stage.lathe([[radius * 0.88, 0], [0, 0.0001]], { color: drink }));
    stage.tube(Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 8; return [radius + Math.cos(a) * height * 0.32, height * 0.5 + Math.sin(a) * height * 0.32, 0]; }), height * 0.075, { color }, { sides: 10 });
  });
}

export function candle(stage, height, color = "#F4E8CF") {
  stage.cyl(0.03, height, { color });
  stage.at([0, height + 0.004, 0], () => stage.lathe([[0, 0], [0.011, 0.014], [0.008, 0.034], [0, 0.06]], { color: "#FFC24A", glow: 1 }));
}

// 둥근 물건에 감는 띠처럼, 원을 따라 도는 점들
export const ring = (radius, count = 40, y = 0) => Array.from({ length: count }, (_, i) => [Math.sin(i / count * TAU) * radius, y, Math.cos(i / count * TAU) * radius]);

// 고양이. 앞을 보고 앉아 꼬리를 감고 있다. 키는 약 0.42
export function sittingCat(stage, coat, { belly, ears = "#F0B7A6", look = 0, isBack = false } = {}) {
  const mat = { color: coat };
  stage.group(() => {
    stage.lathe([[0, 0], [0.12, 0.005], [0.145, 0.05], [0.135, 0.12], [0.1, 0.2], [0.075, 0.27], [0.05, 0.31], [0, 0.33]], mat);
    if (belly && !isBack) stage.at([0, 0.16, 0.055], { tilt: -0.24 }, () => stage.ball([0.055, 0.1, 0.055], { color: belly }));
    stage.tube(Array.from({ length: 22 }, (_, i) => { const t = i / 21; const a = 2.6 - t * 3.6; return [Math.sin(a) * (0.15 + t * 0.03), 0.03 + Math.sin(t * Math.PI) * 0.012, Math.cos(a) * (0.15 + t * 0.03)]; }), (t) => 0.026 * (1 - t * 0.35), mat, { sides: 12 });
    if (!isBack) [-1, 1].forEach((side) => stage.at([side * 0.042, 0, 0.1], () => stage.lathe([[0, 0], [0.032, 0], [0.036, 0.02], [0.024, 0.06], [0.022, 0.17], [0, 0.19]], mat)));
    stage.at([0, 0.365, 0.02], { turn: look }, () => {
      stage.ball([0.088, 0.074, 0.078], mat);
      [-1, 1].forEach((side) => stage.at([side * 0.05, 0.045, 0], { roll: -side * 0.32, tilt: isBack ? 0 : 0.1 }, () => {
        stage.plate([[-0.036, 0], [0.036, 0], [0.006, 0.078], [-0.006, 0.078]], 0.02, mat);
        if (!isBack) stage.at([0, 0.006, 0.0201], () => stage.plate([[-0.021, 0], [0.021, 0], [0, 0.052]], 0.002, { color: ears }));
      }));
      if (isBack) return;
      [-1, 1].forEach((side) => stage.at([side * 0.034, 0.012, 0.066], () => stage.ball([0.015, 0.017, 0.012], { color: "#1B1B1B", ink: true })));
      stage.at([0, -0.022, 0.066], () => stage.ball([0.034, 0.024, 0.022], { color: belly || coat }));
      stage.at([0, -0.008, 0.088], () => stage.ball([0.008, 0.006, 0.005], { color: "#333333", ink: true }));
      [-1, 1].forEach((side) => [-0.1, 0.12].forEach((lift) => stage.wire([[side * 0.03, -0.022, 0.082], [side * 0.12, -0.022 + lift * 0.14, 0.07]], 1.2)));
    });
  });
}

// 전나무. 층마다 톱니진 치마를 두른 모양
export function pine(stage, height, colors, { layers = 5, teeth = 13, turn = 0, snow } = {}) {
  stage.group(() => {
    stage.cyl(height * 0.03, height * 0.2, { color: "#7A5238" }, { sides: 10 });
    for (let k = 0; k < layers; k++) {
      const [low, high] = [0.14 + k * 0.8 / layers, 0.14 + (k + 1.75) * 0.8 / layers];
      const reach = height * 0.25 * (1 - k / (layers + 0.6));
      stage.sheet((u, v) => {
        const a = u * TAU + turn + k * 0.7;
        const jag = 1 - 0.17 * Math.abs((u * teeth % 1) * 2 - 1);
        const r = reach * (1 - v) * (v < 0.01 ? jag : 1);
        return [Math.sin(a) * r, height * (low + (Math.min(1, high) - low) * v) - (v < 0.01 ? 0.03 * height * (1 - jag) * 4 : 0), Math.cos(a) * r];
      }, teeth * 4, 6, { color: colors[k % colors.length], ...(snow ? { paint: (u, v) => v > 0.36 + 0.13 * Math.sin(u * TAU * 5 + k) ? { id: 1, color: snow } : undefined } : {}) });
    }
  });
}

// 뭉게구름. 앞을 보고 놓인 공 여러 개
export function cloud(stage, random, wide, color) {
  stage.group(() => { for (let i = 0; i < 6; i++) { const t = i / 5 - 0.5; const r = wide * (0.2 - 0.17 * Math.abs(t)) * random.range(0.85, 1.15); stage.at([t * wide, r * 0.5, random.range(-0.05, 0.05) * wide], () => stage.ball([r * 1.15, r, r * 0.6], { color, steps: [0.75] })); } });
}

// 밤하늘. 띠로 나뉜 하늘에 별과 달을 둔다. 자리는 화면의 0~1 이다.
export function nightSky(random, { bands, stars = 26, moon, below = 1, tint = "#FFF3C4", ratio = 1200 / 896 }) {
  const dots = Array.from({ length: stars }, () => ({ x: random(), y: random() * below, r: random.range(0.0105, 0.0145), kind: random() < 0.45 }));
  return (x, y) => {
    if (moon) {
      const far = Math.hypot(x - moon.x, (y - moon.y) * ratio);
      if (far < moon.r) {
        const hit = (moon.craters || []).findIndex(([a, b, r]) => Math.hypot(x - moon.x - a * moon.r, (y - moon.y) * ratio - b * moon.r) < r * moon.r);
        return hit >= 0 ? { id: "crater" + hit, color: moon.shade || "#F1DDA4" } : { id: "moon", color: moon.color || "#FFF3CF" };
      }
      const halo = Math.floor((far - moon.r) / (moon.r * 0.42));
      if (moon.halo && halo < moon.halo.length) return { id: "halo" + halo, color: moon.halo[halo] };
    }
    for (let i = 0; i < dots.length; i++) {
      const { x: a, y: b, r, kind } = dots[i];
      const [dx, dy] = [Math.abs(x - a), Math.abs(y - b) * ratio];
      if (dx > r * 2.4 || dy > r * 2.4) continue;
      if (kind ? (dx / (r * 2.4)) ** 0.72 + (dy / (r * 2.4)) ** 0.72 < 1 : Math.hypot(dx, dy) < r) return { id: "star" + i, color: tint };
    }
    const at = bands.findIndex(({ to, wave = 0.012, pace = 9 }) => y < to + Math.sin(x * pace + to * 20) * wave);
    const band = at < 0 ? bands.length - 1 : at;
    return { id: "band" + band, color: bands[band].color };
  };
}

// ── 살아 있는 것의 결 ──

// 겹겹이 포갠 비늘. across 는 한 바퀴의 수, down 은 길이 방향의 줄 수
export const scales = (across, down, colorOf) => (u, v) => {
  const read = (row) => { const shift = row % 2 ? 0.5 : 0; const at = Math.floor(u * across + shift); return { at, x: u * across + shift - at }; };
  let row = Math.floor(v * down);
  const { x } = read(row - 1);
  if (v * down - row < 0.62 * Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2))) row -= 1;
  const { at } = read(row);
  const found = colorOf((at + 0.5 - (row % 2 ? 0.5 : 0)) / across, (row + 0.6) / down, at, row);
  return found && (typeof found === "string" ? { id: `${at % across},${row}`, color: found } : found);
};

// 흩어진 점에 가장 가까운 자리끼리 묶는다. 물결, 자갈, 갈라진 돌에 쓴다.
export function cells(size, colors, seed = 1, warp = 0) {
  const jitter = (a, b, k) => { const t = Math.sin(a * 127.1 + b * 311.7 + k * 74.7 + seed * 19.3) * 43758.5453; return t - Math.floor(t); };
  return (u, v) => {
    const [x, y] = [(u + Math.sin(v * 3.1 / size * 0.4 + seed) * warp) / size, (v + Math.sin(u * 2.7 / size * 0.4 + seed * 2) * warp) / size];
    const [cx, cy] = [Math.floor(x), Math.floor(y)];
    let best = [Infinity, 0, 0];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const [a, b] = [cx + i, cy + j];
      const far = Math.hypot(a + 0.12 + jitter(a, b, 1) * 0.76 - x, b + 0.12 + jitter(a, b, 2) * 0.76 - y);
      if (far < best[0]) best = [far, a, b];
    }
    return { id: `${best[1]},${best[2]}`, color: colors[Math.floor(jitter(best[1], best[2], 3) * colors.length)] };
  };
}

// 꽃잎 한 장. 뿌리가 원점이고 앞(z)으로 뻗으며 끝이 말려 올라간다.
export function petal(stage, length, wide, mat, { cup = 0.5, curl = 0.3, notch = 0.05, waist = 0.55 } = {}) {
  stage.sheet((u, v) => {
    const side = u * 2 - 1;
    const half = wide / 2 * Math.sin(Math.PI * (0.1 + 0.9 * v) ** waist * 0.985) ** 0.62;
    const reach = v * (1 - notch * (1 - Math.abs(side)) * v * 1.4 - 0.12 * side * side * v);
    const angle = cup * v + curl * v * v;
    return [side * half, length * reach * Math.sin(angle) * 0.9 + side * side * half * 0.35, length * reach * Math.cos(angle * 0.8)];
  }, 12, 12, mat);
}

// 겹꽃. rings 는 바깥에서 안쪽으로 [장수, 길이, 폭, 젖힌 각]
export function blossom(stage, random, rings, colors, heart = "#F7C95C") {
  rings.forEach(([count, length, wide, lift], k) => { for (let i = 0; i < count; i++) stage.at([0, k * length * 0.03, 0], { turn: (i + (k % 2) * 0.5) * TAU / count + random.range(-0.06, 0.06), tilt: -lift + random.range(-0.05, 0.05) }, () => petal(stage, length * random.range(0.94, 1.06), wide, { color: colors[(k + (i % 2)) % colors.length] }, { cup: 0.35 + k * 0.22, curl: 0.35 })); });
  const [, length] = rings[rings.length - 1];
  if (heart) stage.at([0, length * 0.16, 0], () => { for (let i = 0; i < 9; i++) stage.at([Math.sin(i * 2.4) * length * 0.13 * Math.sqrt(i / 3), length * 0.1, Math.cos(i * 2.4) * length * 0.13 * Math.sqrt(i / 3)], () => stage.ball([length * 0.085, length * 0.11, length * 0.085], { color: heart }, { sides: 12 })); });
}

// 여섯모 기둥 끝이 뾰족한 수정
export function crystal(stage, radius, height, colors, { sides = 6, tip = 0.3 } = {}) {
  stage.group(() => {
    const at = (r, y, k) => [Math.sin(k / sides * TAU) * r, y, Math.cos(k / sides * TAU) * r];
    for (let k = 0; k < sides; k++) {
      const mat = { color: colors[k % colors.length] };
      const [a, b] = [at(radius * 0.82, 0, k), at(radius * 0.82, 0, k + 1)];
      const [c, d] = [at(radius, height * (1 - tip), k + 1), at(radius, height * (1 - tip), k)];
      stage.sheet((u, v) => [0, 1, 2].map((n) => (a[n] + (b[n] - a[n]) * u) * (1 - v) + (d[n] + (c[n] - d[n]) * u) * v), 1, 1, mat);
      stage.sheet((u, v) => [0, 1, 2].map((n) => (d[n] + (c[n] - d[n]) * u) * (1 - v) + [radius * 0.12, height, 0][n] * v), 1, 1, { color: colors[(k + 1) % colors.length] });
    }
  });
}

// 자리를 부드럽게 잇는 길 (Catmull-Rom)
export function path(points, steps = 10) {
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  const made = [];
  for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < steps; k++) {
    const t = k / steps;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    made.push([0, 1, 2].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)));
  }
  return [...made, points[points.length - 1]];
}
