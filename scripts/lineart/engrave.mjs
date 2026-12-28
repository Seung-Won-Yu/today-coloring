// 무대에서 찍은 장면(stage.mjs)을 색칠 도안으로 새긴다. 면의 경계는 펜 선으로, 면마다의 빛은 번호 색으로 바꾼다.
// 화면(DOM)을 모르는 순수 계산이다. js/utils 의 regions.js 와 tracing.js 를 먼저 불러 두어야 한다.
import { slimPath } from "./slim.mjs";

const SCALE = 2;
// 선의 굵기 (도안의 px). 물건의 바깥 윤곽이 가장 굵고, 빛의 경계가 가장 가늘다.
const WIDTHS = { edge: 4.4, join: 3.1, crease: 2.7, pattern: 2.2, band: 1.9 };
const KINDS = Object.keys(WIDTHS);
const MOST_ROUNDS = 40;

function findPieces(keys, inked, w, h) {
  const labels = new Int32Array(w * h).fill(-1);
  const stack = new Int32Array(w * h);
  let count = 0;
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] >= 0 || inked[start]) continue;
    const key = keys[start];
    let top = 0;
    stack[top++] = start;
    labels[start] = count;
    const look = (pos) => { if (labels[pos] < 0 && !inked[pos] && keys[pos] === key) { labels[pos] = count; stack[top++] = pos; } };
    while (top > 0) {
      const pos = stack[--top];
      const x = pos % w;
      if (x > 0) look(pos - 1);
      if (x < w - 1) look(pos + 1);
      if (pos >= w) look(pos - w);
      if (pos < labels.length - w) look(pos + w);
    }
    count++;
  }
  return { labels, count };
}

// 먹으로 칠한 자리를 가까운 칸의 번호로 메운다. 먹 밑으로도 칸이 이어져야 경계가 어긋나지 않는다.
function fillInk(labels, w) {
  let edge = [];
  labels.forEach((label, pos) => { if (label >= 0) edge.push(pos); });
  edge = edge.filter((pos) => [1, -1, w, -w].some((step) => labels[pos + step] === -1));
  while (edge.length > 0) {
    const next = [];
    edge.forEach((pos) => [1, -1, w, -w].forEach((step) => {
      const to = pos + step;
      if (to < 0 || to >= labels.length || labels[to] >= 0 || Math.abs(to % w - pos % w) > 1) return;
      labels[to] = labels[pos];
      next.push(to);
    }));
    edge = next;
  }
}

// 한 물건 안에서 빛과 무늬의 경계가 톱니처럼 들쭉날쭉하면 둥글게 다듬는다.
const SMOOTH_REACH = 5;
function smoothInside(labels, w, h, partOf) {
  const R = SMOOTH_REACH;
  const next = labels.slice();
  const votes = new Map();
  for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
    const pos = y * w + x;
    const own = labels[pos];
    const corners = [pos - R * w - R, pos - R * w + R, pos + R * w - R, pos + R * w + R, pos - R, pos + R, pos - R * w, pos + R * w];
    if (corners.every((at) => labels[at] === own)) continue;
    const part = partOf(pos);
    if (corners.some((at) => partOf(at) !== part)) continue;
    votes.clear();
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R) {
      const label = labels[pos + dy * w + dx];
      votes.set(label, (votes.get(label) || 0) + 1);
    }
    let best = own;
    votes.forEach((count, label) => { if (count > (votes.get(best) || 0)) best = label; });
    next[pos] = best;
  }
  labels.set(next);
}

// 선의 굵기를 빼고 나면 너무 좁아 까맣게 막히는 구석을 옆 칸에 붙인다. 칸의 좁은 목으로 이어진 구석도 따로 떨어진 것으로 본다.
function absorbNooks(labels, w, h, colors, { reach, least }) {
  const far = new Uint8Array(w * h).fill(255);
  const depthOf = (pos, other) => { if (far[other] + 1 < far[pos]) far[pos] = far[other] + 1; };
  for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
    if (x > 0 && labels[pos - 1] !== labels[pos] || x < w - 1 && labels[pos + 1] !== labels[pos] || y > 0 && labels[pos - w] !== labels[pos] || y < h - 1 && labels[pos + w] !== labels[pos]) far[pos] = 0;
    else { if (x > 0) depthOf(pos, pos - 1); if (y > 0) depthOf(pos, pos - w); }
  }
  for (let y = h - 1, pos = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, pos--) { if (x < w - 1) depthOf(pos, pos + 1); if (y < h - 1) depthOf(pos, pos + w); }
  // 구석마다 번호를 매긴다. 칸의 속(core)에서 시작해 같은 칸의 가장자리까지 넓힌다.
  const nook = new Int32Array(w * h).fill(-1);
  const sizes = [];
  const owners = [];
  const stack = [];
  const near = (pos, visit) => { const x = pos % w; if (x > 0) visit(pos - 1); if (x < w - 1) visit(pos + 1); if (pos >= w) visit(pos - w); if (pos < nook.length - w) visit(pos + w); };
  for (let start = 0; start < nook.length; start++) {
    if (nook[start] >= 0 || far[start] < reach) continue;
    const id = sizes.length;
    let size = 0;
    stack.push(start);
    nook[start] = id;
    while (stack.length > 0) {
      const pos = stack.pop();
      size++;
      near(pos, (to) => { if (nook[to] < 0 && far[to] >= reach && labels[to] === labels[start]) { nook[to] = id; stack.push(to); } });
    }
    sizes.push(size);
    owners.push(labels[start]);
  }
  let edge = [];
  nook.forEach((id, pos) => { if (id >= 0) edge.push(pos); });
  while (edge.length > 0) {
    const next = [];
    edge.forEach((pos) => near(pos, (to) => { if (nook[to] < 0 && labels[to] === labels[pos]) { nook[to] = nook[pos]; next.push(to); } }));
    edge = next;
  }
  const isPoor = sizes.map((size) => size < least);
  const touching = new Map();
  for (let pos = 0; pos < nook.length; pos++) if (nook[pos] >= 0 && isPoor[nook[pos]]) near(pos, (to) => {
    if (labels[to] === labels[pos] || nook[to] >= 0 && isPoor[nook[to]]) return;
    if (!touching.has(nook[pos])) touching.set(nook[pos], new Map());
    const list = touching.get(nook[pos]);
    list.set(labels[to], (list.get(labels[to]) || 0) + 1);
  });
  const goes = new Map();
  touching.forEach((list, id) => {
    let [best, most] = [-1, 0];
    list.forEach((length, label) => {
      const score = length / (0.08 + globalThis.Regions.apart(colors[label], colors[owners[id]]));
      if (score > most) [best, most] = [label, score];
    });
    goes.set(id, best);
  });
  let count = 0;
  for (let pos = 0; pos < nook.length; pos++) if (goes.has(nook[pos])) { labels[pos] = goes.get(nook[pos]); count++; }
  return count > 0;
}

// 맞닿은 칸끼리 { 길이, 종류마다의 길이, 깊이 }
function findBorders(labels, w, h, read) {
  const borders = new Map();
  const visit = (a, b) => {
    const [p, q] = [labels[a], labels[b]];
    if (p === q) return;
    const key = p < q ? p * 1048576 + q : q * 1048576 + p;
    let border = borders.get(key);
    if (!border) borders.set(key, border = { a: Math.min(p, q), b: Math.max(p, q), length: 0, votes: [0, 0, 0, 0, 0], near: 0 });
    const { kind, near } = read(a, b);
    border.length++;
    border.votes[kind]++;
    border.near += near;
  };
  for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
    if (x < w - 1) visit(pos, pos + 1);
    if (y < h - 1) visit(pos, pos + w);
  }
  return borders;
}

// options
//   limit  색의 수     least  가장 작은 칸(도안의 px 넓이)     thin  이보다 가는 칸은 옆 칸에 붙인다(도안의 px)
//   weight 선 전체의 굵기에 곱하는 값     lift  가장 어두운 색의 밝기     vivid  색의 맑기
export function engrave(shot, { limit = 26, least = 210, thin = 7, weight = 1, lift = 0.17, vivid = 1.16 } = {}) {
  const { Regions, Tracing } = globalThis;
  const { width: w, height: h, keys, picture, inked, depth, partOf, groupOf, facetOf } = shot;
  const { labels, count } = findPieces(keys, inked, w, h);
  fillInk(labels, w);

  const read = (a, b) => {
    const near = Math.min(depth[a], depth[b]);
    const jump = near === Infinity ? 0 : (Math.max(depth[a], depth[b]) - near) / near;
    let kind;
    if (partOf(a) !== partOf(b)) kind = groupOf(a) !== groupOf(b) || jump > 0.12 ? 0 : 1;
    else if (jump > 0.05) kind = 1;
    else if (facetOf(a) !== facetOf(b)) kind = 2;
    else kind = Math.floor(keys[a] / 16) !== Math.floor(keys[b] / 16) || keys[a] < 0 ? 3 : 4;
    return { kind, near: near === Infinity ? 1e3 : near };
  };

  const size = new Float64Array(count);
  const color = Array.from({ length: count }, () => [0, 0, 0]);
  const rim = new Float64Array(count);
  labels.forEach((label, pos) => {
    size[label]++;
    if (!inked[pos]) for (let k = 0; k < 3; k++) color[label][k] += picture[pos * 3 + k];
  });
  const solid = new Float64Array(count);
  labels.forEach((label, pos) => { if (!inked[pos]) solid[label]++; });
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const toLab = (sum, n) => Regions.toLab(...sum.map((value) => encode(value / Math.max(1, n))));
  // 색칠 도안의 색은 그림자도 색이 보여야 한다. 어두운 쪽을 들어 올리고 조금 더 맑게 한다.
  const grade = ([light, a, b]) => [lift + (1 - lift) * light ** 0.86, a * vivid, b * vivid];

  // 이웃 관계는 한 번만 재고, 합칠 때마다 이어 붙인다.
  const near = Array.from({ length: count }, () => new Map());
  findBorders(labels, w, h, read).forEach((border) => {
    near[border.a].set(border.b, border);
    near[border.b].set(border.a, border);
    rim[border.a] += border.length;
    rim[border.b] += border.length;
  });
  const join = (from, to) => {
    parent[from] = to;
    size[to] += size[from];
    solid[to] += solid[from];
    for (let k = 0; k < 3; k++) color[to][k] += color[from][k];
    near[from].forEach((border, other) => {
      near[other].delete(from);
      if (other === to) { rim[to] -= border.length * 2; rim[to] += 0; return; }
      const known = near[to].get(other);
      if (known) {
        known.length += border.length;
        known.near += border.near;
        border.votes.forEach((vote, k) => { known.votes[k] += vote; });
      } else {
        near[to].set(other, border);
        near[other].set(to, border);
      }
    });
    rim[to] += rim[from];
    near[from].clear();
  };
  // 빛의 경계로만 생긴 칸은 더 커야 남긴다. 잔 그림자는 칠할 때 군더더기다.
  const isShade = (i) => { let [weak, all] = [0, 0]; near[i].forEach((border) => { weak += border.votes[4]; all += border.length; }); return weak > all * 0.45; };
  const isPoor = (i) => size[i] < least * SCALE * SCALE || size[i] < least * SCALE * SCALE * 3.4 && isShade(i) || 2 * size[i] / Math.max(1, rim[i] + 1) < thin * SCALE;
  for (let round = 0; round < MOST_ROUNDS; round++) {
    const poor = [...parent.keys()].filter((i) => parent[i] === i && near[i].size > 0 && isPoor(i)).sort((a, b) => size[a] - size[b]);
    if (poor.length === 0) break;
    poor.forEach((i) => {
      if (parent[i] !== i || near[i].size === 0 || !isPoor(i)) return;
      const own = toLab(color[i], solid[i]);
      let [best, most] = [-1, -Infinity];
      near[i].forEach((border, other) => {
        const weak = border.votes[4] * 4 + border.votes[3] * 2.4 + border.votes[2] * 1.5 + border.votes[1] * 0.9 + border.votes[0] * 0.5;
        const gap = Regions.apart(own, toLab(color[other], solid[other]));
        const score = weak / border.length * (0.25 + border.length / Math.max(1, rim[i])) / (0.05 + gap);
        if (score > most) [best, most] = [other, score];
      });
      join(i, best);
    });
  }

  // 남은 칸에 색을 정하고, 빛의 경계만 두고 같은 색이 된 이웃은 하나로 합친다.
  const kept = [...parent.keys()].filter((i) => parent[i] === i);
  const labs = Regions.limitColors(kept.map((i) => ({ lab: grade(toLab(color[i], solid[i])), size: size[i] })), limit);
  const colorOf = new Map(kept.map((i, index) => [i, labs[index]]));
  kept.forEach((i) => {
    if (parent[i] !== i) return;
    for (let again = true; again;) {
      again = false;
      for (const [other, border] of near[i]) {
        if (colorOf.get(other) !== colorOf.get(i) || border.votes[4] < border.length * 0.6) continue;
        join(other, i);
        again = true;
        break;
      }
    }
  });

  const order = new Map();
  const colors = [];
  const last = Int32Array.from(labels, (label) => {
    const at = root(label);
    if (!order.has(at)) { order.set(at, colors.length); colors.push(colorOf.get(at)); }
    return order.get(at);
  });
  smoothInside(last, w, h, partOf);
  for (let round = 0; round < 4; round++) if (!absorbNooks(last, w, h, colors, { reach: Math.round(1.9 * weight * SCALE), least: 230 * SCALE * SCALE })) break;
  const middle = [...depth].filter((_, i) => i % 997 === 0).filter(Number.isFinite).sort((a, b) => a - b);
  const focus = middle[Math.floor(middle.length * 0.4)] || 1;
  const widthOf = new Map();
  order.forEach((_, at) => near[at].forEach((border, other) => {
    // 가장 굵은 쪽이 넷에 하나만 넘어도 그 종류로 본다.
    let kind = 0;
    for (let sum = 0; kind < 4; kind++) { sum += border.votes[kind]; if (sum > border.length * 0.4) break; }
    const far = border.near / border.length;
    const reach = far > 500 ? 0.85 : Math.max(0.72, Math.min(1.2, (focus / far) ** 0.4));
    widthOf.set([order.get(at), order.get(other)].sort((a, b) => a - b).join(), Math.max(1.8, WIDTHS[KINDS[kind]] * reach * weight));
  }));
  const groups = new Map();
  Tracing.trace(last, w, h).forEach((chain) => {
    const wide = Math.round((widthOf.get([...chain.sides].sort((a, b) => a - b).join()) || 2.4) * 2.5) / 2.5;
    if (!groups.has(wide)) groups.set(wide, []);
    groups.get(wide).push(Tracing.toCurve(chain, 1 / SCALE, 0.5));
  });
  const [W, H] = [w / SCALE, h / SCALE];
  const field = new Float32Array(W * H);
  let hasInk = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inked[y * w + x]) { field[(y >> 1) * W + (x >> 1)] += 0.25; hasInk = true; }
  const ink = hasInk ? Tracing.traceField(blur(field, W, H).map((value) => value - 0.42), W, H, { least: 3 }) : "";
  const lines = [...groups].sort((a, b) => b[0] - a[0]).map(([width, paths]) => `<path d="${slimPath(paths.join(""))}" stroke-width="${width}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="M0 0H${W}V${H}H0Z" fill="#fff"/><g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${lines}</g>${ink && `<path d="${slimPath(ink)}" fill-rule="evenodd"/>`}</svg>`;
  const plan = { width: W, height: H, rgba: new Uint8ClampedArray(W * H * 4).fill(255) };
  const known = colors.map(Regions.toRgb);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) plan.rgba.set(known[last[y * 2 * w + x * 2]], (y * W + x) * 4);
  return { svg, plan, count: new Set(last).size };
}

const encode = (value) => {
  const soft = value < 0.7 ? value : 0.7 + 0.3 * (1 - Math.exp(-(value - 0.7) / 0.3));
  const clean = Math.max(0, Math.min(1, soft));
  return 255 * (clean <= 0.0031308 ? clean * 12.92 : 1.055 * clean ** (1 / 2.4) - 0.055);
};

function blur(field, w, h) {
  const next = new Float32Array(field.length);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const pos = y * w + x;
    next[pos] = field[pos] * 0.6 + (field[pos - 1] + field[pos + 1] + field[pos - w] + field[pos + w]) * 0.1;
  }
  return next;
}
