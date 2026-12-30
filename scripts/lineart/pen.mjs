// 펜으로 그린 그림(png)을 앱의 선 도안으로 바꾼다. 먹선은 굵기 그대로 곡선으로 옮기고, 색이 새는 틈과 너무 작은 칸을 손본다.
// 쓰는 법: node scripts/lineart/pen.mjs <그림.png> <도안 번호> [저장할 폴더]
//   끊긴 선은 pens.mjs 의 mend 에 적으면 이어 그린다.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";
import { inflateSync } from "node:zlib";
import { PENS } from "./pens.mjs";
import { slimPath } from "./slim.mjs";

const HERE = fileURLToPath(new URL("./", import.meta.url));
const SIZE = { width: 896, height: 1200 };
// 도안의 두 배 크기에서 잰다.
const K = 2;
const [W, H] = [SIZE.width * K, SIZE.height * K];
// 이보다 어두우면 먹이다.
const INK = 140;
const BLUR = 1.1;
const SPECK = 60;
// 이보다 작은 칸은 이웃한 작은 칸과 묶는다. MOST 보다 큰 칸과는 묶지 않는다 (도안의 px 넓이).
//   앱은 200보다 작은 틈을 큰 이웃의 색으로 채우므로, 그대로 두면 새의 비늘이 하늘색이 된다 (js/utils/paint-page.js).
const LEAST = 235;
const MOST = 430;
// 다리를 놓을 수 있는 선의 굵기, 갈림길에서 떨어질 거리
const THICK = 5.5 * K;
const FORK = 2.6 * K;
// 다리는 앱이 칸으로 보는 가장 어두운 회색이라 눈에는 선이 이어져 보인다.
const BRIDGE = { color: "#777", width: 2.3, over: 1.2 };
const MEND_WIDTH = 2.6;

function readPng(file) {
  const bytes = readFileSync(file);
  const [width, height, depth, kind, , , woven] = [bytes.readUInt32BE(16), bytes.readUInt32BE(20), ...bytes.subarray(24, 29)];
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[kind];
  if (depth !== 8 || !channels || woven) throw new Error("8비트 회색이나 컬러 png 만 읽습니다");
  const parts = [];
  for (let at = 8; at < bytes.length;) {
    const size = bytes.readUInt32BE(at);
    if (bytes.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(bytes.subarray(at + 8, at + 8 + size));
    at += size + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * channels;
  const out = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const at = y * row + x;
      const [a, b, c] = [x >= channels ? out[at - channels] : 0, y ? out[at - row] : 0, x >= channels && y ? out[at - row - channels] : 0];
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      out[at] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
  }
  const gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = channels < 3 ? out[i * channels] : out[i * channels] * 0.299 + out[i * channels + 1] * 0.587 + out[i * channels + 2] * 0.114;
  return { gray, width, height };
}

// 가로로 늘리거나 흐린 뒤 눕힌다. 두 번 부르면 세로까지 끝난다.
function sweep(data, w, h, out, weigh) {
  const made = new Float32Array(out * h);
  for (let x = 0; x < out; x++) {
    const taps = weigh(x).map(([at, weight]) => [Math.max(0, Math.min(w - 1, at)), weight]);
    for (let y = 0; y < h; y++) made[x * h + y] = taps.reduce((sum, [at, weight]) => sum + data[y * w + at] * weight, 0);
  }
  return made;
}
const cubic = (t) => { const x = Math.abs(t); return x < 1 ? 1.25 * x ** 3 - 2.25 * x * x + 1 : x < 2 ? -0.75 * x ** 3 + 3.75 * x * x - 6 * x + 3 : 0; };

// 가운데를 도안의 비율로 잘라 두 배 크기로 늘리고, 계단이 지지 않게 살짝 흐린다.
function fitPaper({ gray, width, height }) {
  const cut = Math.min(width / SIZE.width, height / SIZE.height);
  const [left, top] = [(width - SIZE.width * cut) / 2, (height - SIZE.height * cut) / 2];
  const grow = (from) => (x) => { const at = from + (x + 0.5) * cut / K - 0.5; const base = Math.floor(at); return [-1, 0, 1, 2].map((k) => [base + k, cubic(at - base - k)]); };
  const reach = [-3, -2, -1, 0, 1, 2, 3];
  const weights = reach.map((k) => Math.exp(-k * k / (2 * BLUR * BLUR)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const soften = (x) => reach.map((k, i) => [x + k, weights[i] / total]);
  const wide = sweep(sweep(gray, width, height, W, grow(left)), height, W, H, grow(top));
  return { wide, soften: (data) => sweep(sweep(data, W, H, W, soften), H, W, H, soften) };
}

function drawLines(data, lines) {
  const half = MEND_WIDTH * K / 2;
  lines.forEach((line) => line.slice(1).forEach((end, i) => {
    const [a, b] = [line[i], end].map((point) => point.map((value) => value * K));
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    for (let y = Math.floor(Math.min(a[1], b[1]) - half - 1); y <= Math.max(a[1], b[1]) + half + 1; y++) for (let x = Math.floor(Math.min(a[0], b[0]) - half - 1); x <= Math.max(a[0], b[0]) + half + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const away = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
      data[y * W + x] = Math.min(data[y * W + x], 255 * Math.max(0, Math.min(1, away - half + 0.5)));
    }
  }));
}

// 이어진 자리끼리 1부터 번호를 준다. steps 는 이웃으로 치는 방향
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ROUND = [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]];
function label(isIn, steps) {
  const labels = new Int32Array(W * H);
  const sizes = [0];
  const stack = new Int32Array(W * H);
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] || !isIn(start)) continue;
    let size = 0;
    let count = 0;
    stack[size++] = start;
    labels[start] = sizes.length;
    while (size > 0) {
      const pos = stack[--size];
      count++;
      const [x, y] = [pos % W, pos / W | 0];
      for (const [dx, dy] of steps) {
        const to = pos + dy * W + dx;
        if (x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H || labels[to] || !isIn(to)) continue;
        labels[to] = sizes.length;
        stack[size++] = to;
      }
    }
    sizes.push(count);
  }
  return { labels, sizes };
}

// 자리마다 isSource 인 가장 가까운 자리와 그 거리
function findNearest(isSource) {
  const near = new Int32Array(W * H).fill(-1);
  const far = new Float32Array(W * H).fill(1e9);
  for (let pos = 0; pos < near.length; pos++) if (isSource(pos)) [near[pos], far[pos]] = [pos, 0];
  const pull = (pos, x, y, dx, dy) => {
    if (x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H) return;
    const from = near[pos + dy * W + dx];
    if (from < 0) return;
    const away = Math.hypot(x - from % W, y - (from / W | 0));
    if (away < far[pos]) [near[pos], far[pos]] = [from, away];
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) pull(y * W + x, x, y, dx, dy);
    for (let x = W - 1; x >= 0; x--) pull(y * W + x, x, y, 1, 0);
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) pull(y * W + x, x, y, dx, dy);
    for (let x = 0; x < W; x++) pull(y * W + x, x, y, -1, 0);
  }
  return { near, far };
}

// 너무 작은 칸을 이웃한 작은 칸과 묶는 다리. 두 칸이 맞닿은 선에서 갈림길과 가장 먼 자리에 놓는다.
function findBridges(field) {
  const { labels } = label((pos) => field[pos] <= 0, SIDES);
  const count = labels.reduce((most, value) => Math.max(most, value), 0) + 1;
  // 앱은 선의 흐린 테두리를 빼고 센다. 한 겹 깎은 넓이로 어림한다.
  const area = new Float64Array(count);
  labels.forEach((value, pos) => { if (value && ROUND.every(([dx, dy]) => { const to = pos + dy * W + dx; return to < 0 || to >= labels.length || labels[to]; })) area[value] += 1 / (K * K); });
  const { near, far } = findNearest((pos) => labels[pos] > 0);
  const owner = (pos) => labels[near[pos]];
  const forks = findNearest((pos) => pos % W < W - 1 && pos < W * (H - 1) && new Set([owner(pos), owner(pos + 1), owner(pos + W), owner(pos + W + 1)]).size > 2).far;
  const links = new Map();
  for (let pos = 0; pos < W * (H - 1); pos++) for (const step of pos % W < W - 1 ? [1, W] : [W]) {
    const [a, b] = [owner(pos), owner(pos + step)];
    const thick = far[pos] + far[pos + step];
    if (a === b || thick >= THICK || area[a] >= MOST || area[b] >= MOST || forks[pos] <= FORK) continue;
    const key = Math.min(a, b) * count + Math.max(a, b);
    const score = Math.min(forks[pos], 9 * K) - thick * 0.7;
    if (!links.has(key) || score > links.get(key).score) links.set(key, { score, thick, cells: [a, b], ends: [near[pos], near[pos + step]] });
  }
  const linksOf = new Map();
  links.forEach((link) => link.cells.forEach((cell) => linksOf.set(cell, [...linksOf.get(cell) || [], link])));
  const groups = new Map([...area.keys()].slice(1).map((cell) => [cell, { size: area[cell], cells: [cell] }]));
  const tiny = [...groups.keys()].filter((cell) => area[cell] > 14 && area[cell] < LEAST);
  const bridges = [];
  for (let isBusy = true; isBusy;) {
    isBusy = false;
    for (const group of [...new Set(tiny.map((cell) => groups.get(cell)))].sort((a, b) => a.size - b.size)) {
      if (group.size >= LEAST || groups.get(group.cells[0]) !== group) continue;
      const next = group.cells.flatMap((cell) => linksOf.get(cell) || []).map((link) => ({ link, other: groups.get(link.cells.find((cell) => groups.get(cell) !== group)) })).filter(({ other }) => other)
        .reduce((best, item) => { const cost = item.other.size + item.link.thick * 12; return !best || cost < best.cost ? { ...item, cost } : best; }, null);
      if (!next) continue;
      group.size += next.other.size;
      group.cells.push(...next.other.cells);
      next.other.cells.forEach((cell) => groups.set(cell, group));
      bridges.push(next.link.ends.map((pos) => [(pos % W + 0.5) / K, ((pos / W | 0) + 0.5) / K]));
      isBusy = true;
    }
  }
  return { bridges, count: new Set([...groups.values()].filter(({ size }) => size >= 200)).size };
}

const tenth = (value) => Math.round(value * 10) / 10;
export function drawPen(file, mend = []) {
  const { wide, soften } = fitPaper(readPng(file));
  drawLines(wide, mend);
  const field = soften(wide).map((value) => (INK - value) / 255);
  const specks = label((pos) => field[pos] > 0, ROUND);
  specks.labels.forEach((value, pos) => { if (value && specks.sizes[value] < SPECK * K * K) field[pos] = -0.3; });
  const { bridges, count } = findBridges(field);
  // 종이 끝에 닿는 선도 닫히도록 둘레에 한 칸을 두른다.
  const padded = new Float32Array((W + 2) * (H + 2)).fill(-0.3);
  for (let y = 0; y < H; y++) padded.set(field.subarray(y * W, (y + 1) * W), (y + 1) * (W + 2) + 1);
  const ink = slimPath(globalThis.Tracing.traceField(padded, W + 2, H + 2, { least: 20 }).replace(/(-?\d*\.?\d+)( ?)/g, (_, value, gap) => (Number(value) - 1) / K + gap));
  const paths = bridges.map(([a, b]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [dx, dy] = [0, 1].map((k) => (b[k] - a[k]) / long * BRIDGE.over);
    return `M${tenth(a[0] - dx)} ${tenth(a[1] - dy)}L${tenth(b[0] + dx)} ${tenth(b[1] + dy)}`;
  });
  return { count, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE.width}" height="${SIZE.height}" viewBox="0 0 ${SIZE.width} ${SIZE.height}"><path d="M0 0H${SIZE.width}V${SIZE.height}H0Z" fill="#fff"/><path fill-rule="evenodd" d="${ink}"/><path stroke="${BRIDGE.color}" stroke-width="${BRIDGE.width}" d="${paths.join("")}"/></svg>\n` };
}

globalThis.window ??= globalThis;
runInThisContext(readFileSync(path.join(HERE, "cut/tracing.js"), "utf8"));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, id, folder = path.join(HERE, "../../assets/images/lineart")] = process.argv.slice(2);
  const { count, svg } = drawPen(file, PENS.find((pen) => pen.id === id)?.mend);
  writeFileSync(path.join(folder, id + ".svg"), svg);
  console.log(`${id}: 약 ${count}칸, ${Math.round(svg.length / 1024)}KB`);
}
