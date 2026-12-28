// "번호 따라 칠하기"의 색. 도안의 칸마다 어울리는 색 하나를 정한다. 화면을 모르는 순수 계산이다.
//   page   색칠 엔진이 읽은 도안 (js/utils/paint.js 의 createPaintPage)
//   tinted 같은 도안을 createPage({ isTinted: true }) 로 그린 그림의 RGBA. 칸마다 page.tint 가 무엇이었는지 적혀 있다.
import { TINT_FROM } from "./kit.mjs";
import { TONES } from "./tones.mjs";

const MOST_COLORS = 16;
// 선 하나를 사이에 두고 맞닿았다고 보는 가장 먼 거리
const LINE_GAP = 14;
const LINE_ALPHA = 1;
const PALE = 0.88;
// 색 정보가 없는 무늬에서, 이 비율이 넘게 같은 모양이면 한 색이 되지 않게 나눈다.
const SAME_SHAPE = 0.5;

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const lightness = (hex) => { const [r, g, b] = channels(hex); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const distance = (a, b) => { const [p, q] = [channels(a), channels(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 441; };

// 칸끼리 얼마나 길게 맞닿아 있는지
export function findNeighbors({ labels, width, height, cells }) {
  const order = new Map(cells.map((cell, index) => [cell.label, index]));
  const near = cells.map(() => new Map());
  const scan = (start, step, length) => {
    let last = -1;
    let gap = 0;
    for (let i = 0, pos = start; i < length; i++, pos += step) {
      const index = order.get(labels[pos]);
      if (index === undefined) { gap++; continue; }
      if (last >= 0 && last !== index && gap <= LINE_GAP) {
        near[last].set(index, (near[last].get(index) || 0) + 1);
        near[index].set(last, (near[index].get(last) || 0) + 1);
      }
      last = index;
      gap = 0;
    }
  };
  for (let y = 0; y < height; y += 2) scan(y * width, 1, width);
  for (let x = 0; x < width; x += 2) scan(x, width, height);
  return near;
}

// 칸마다 가장 넓게 깔린 값. read(pos, x, y) 가 undefined 를 주면 세지 않는다.
function countByCell({ labels, lineAlpha, width, height, cells }, read) {
  const order = new Map(cells.map((cell, index) => [cell.label, index]));
  const votes = cells.map(() => new Map());
  for (let y = 0, pos = 0; y < height; y++) for (let x = 0; x < width; x++, pos++) {
    const index = order.get(labels[pos]);
    if (index === undefined || lineAlpha[pos] > LINE_ALPHA) continue;
    const value = read(pos, x, y, index);
    if (value !== undefined) votes[index].set(value, (votes[index].get(value) || 0) + 1);
  }
  return votes.map((vote) => [...vote].sort((a, b) => b[1] - a[1])[0]?.[0]);
}

// 이웃과 겹치지 않는 색 가운데 지금까지 덜 쓴 색을 고른다. 두 색이면 번갈아, 세 색이면 돌아가며 칠해진다.
function alternate(members, choices, names, near, cells) {
  const used = new Map(choices.map((name) => [name, 0]));
  const left = new Set(members);
  const choose = (index) => {
    const cost = (name) => [...near[index]].reduce((sum, [other, length]) => sum + (names[other] === name ? length : 0), 0) * 1e6 + used.get(name);
    const best = choices.reduce((a, b) => cost(b) < cost(a) ? b : a);
    names[index] = best;
    used.set(best, used.get(best) + 1);
    left.delete(index);
  };
  while (left.size > 0) {
    const [start] = [...left].sort((a, b) => cells[a].minY - cells[b].minY || cells[a].minX - cells[b].minX);
    const queue = [start];
    const seen = new Set(queue);
    for (const index of queue) {
      choose(index);
      [...near[index].keys()].sort((a, b) => a - b).forEach((other) => { if (left.has(other) && !seen.has(other)) { seen.add(other); queue.push(other); } });
    }
  }
}

function colorByTints(page, tinted, tints, set) {
  const { cells } = page;
  const near = findNeighbors(page);
  const found = countByCell(page, (pos) => {
    const value = tinted[pos * 4] << 16 | tinted[pos * 4 + 1] << 8 | tinted[pos * 4 + 2];
    return value >= TINT_FROM && value < TINT_FROM + tints.length ? value - TINT_FROM : undefined;
  });
  const tintOf = found.map((index) => tints[index] ?? "paper");
  const isName = (tint) => typeof tint === "string" || typeof tint === "number";
  const placed = countByCell(page, (pos, x, y, index) => typeof tintOf[index] === "function" ? tintOf[index](x, y) : undefined);
  const names = tintOf.map((tint, index) => isName(tint) ? tint : typeof tint === "function" ? placed[index] : null);
  new Set(tintOf.filter(Array.isArray)).forEach((tint) => alternate(cells.flatMap((_, index) => tintOf[index] === tint ? [index] : []), tint, names, near, cells));
  return names.map((name) => {
    if (typeof name === "number") return { color: set[name].c, name: set[name].name, order: 100 + name };
    if (!TONES[name]) throw new Error("tones.mjs 에 없는 색: " + name);
    return { color: TONES[name][0], name: TONES[name][1], order: Object.keys(TONES).indexOf(name) };
  });
}

// 모양이 닮은 칸끼리 묶는다. 만다라는 가운데에서 떨어진 거리와 넓이로, 나머지 무늬는 가로·세로와 넓이로 견준다.
function groupAlike({ cells, width, height }, isRadial) {
  const measure = (cell) => isRadial
    ? [Math.hypot((cell.minX + cell.maxX - width) / 2, (cell.minY + cell.maxY - height) / 2) / 12, Math.log2(cell.size) / 0.34]
    : [(cell.maxX - cell.minX) / 10, (cell.maxY - cell.minY) / 10, Math.log2(cell.size) / 0.4];
  const groups = [];
  cells.forEach((cell, index) => {
    const sizes = measure(cell);
    const away = ({ first }) => Math.max(...first.map((value, i) => Math.abs(value - sizes[i])));
    const group = groups.filter((other) => away(other) < 1).sort((a, b) => away(a) - away(b))[0];
    if (group) group.members.push(index);
    else groups.push({ first: sizes, members: [index] });
  });
  return groups.map(({ members }) => members);
}

// 만다라와 무늬: 닮은 칸끼리 한 색. 넓은 묶음은 옅게, 맞닿은 묶음은 서로 다르게.
function colorByShape(page, set, isRadial) {
  const { cells } = page;
  const near = findNeighbors(page);
  const groups = groupAlike(page, isRadial);
  const list = groups.flatMap((members) => {
    if (members.length < cells.length * SAME_SHAPE) return [members];
    const names = cells.map(() => null);
    const parts = ["a", "b", "c", "d"];
    alternate(members, parts, names, near, cells);
    return parts.map((part) => members.filter((index) => names[index] === part)).filter((part) => part.length > 0);
  });
  const groupOf = [];
  list.forEach((members, group) => members.forEach((index) => { groupOf[index] = group; }));
  const area = list.map((members) => members.reduce((sum, index) => sum + cells[index].size, 0));
  const touch = list.map((members, group) => {
    const sum = new Map();
    members.forEach((index) => near[index].forEach((length, other) => { if (groupOf[other] !== group) sum.set(groupOf[other], (sum.get(groupOf[other]) || 0) + length); }));
    return sum;
  });
  const total = area.reduce((a, b) => a + b, 0);
  const used = set.map(() => 0);
  const chosen = [];
  area.map((_, group) => group).sort((a, b) => area[b] - area[a]).forEach((group, rank, all) => {
    const target = 0.9 - 0.5 * rank / all.length;
    const contact = [...touch[group].values()].reduce((a, b) => a + b, 0) || 1;
    const cost = (at) => {
      const clash = [...touch[group]].reduce((sum, [other, length]) => sum + (chosen[other] === undefined ? 0 : Math.max(0, 0.28 - distance(set[at].c, set[chosen[other]].c)) * length / contact), 0);
      return clash * 14 + Math.abs(lightness(set[at].c) - target) * 0.9 + used[at] / total * 5;
    };
    const best = set.reduce((a, _, b) => cost(b) < cost(a) ? b : a, 0);
    chosen[group] = best;
    used[best] += area[group];
  });
  return cells.map((_, index) => { const at = chosen[groupOf[index]]; return { color: set[at].c, name: set[at].name, order: at }; });
}

// 색이 너무 많으면 합쳐도 티가 덜 나는 것부터 닮은 색으로 합친다.
function limitColors(picks, cells) {
  const result = [...picks];
  for (;;) {
    const weight = new Map();
    result.forEach((pick, index) => weight.set(pick.color, (weight.get(pick.color) || 0) + Math.sqrt(cells[index].size)));
    if (weight.size <= MOST_COLORS) return result;
    let best = { cost: Infinity };
    weight.forEach((amount, from) => weight.forEach((_, to) => {
      const cost = amount * distance(from, to) ** 2;
      if (from !== to && cost < best.cost) best = { cost, from, to };
    }));
    const next = result.find((pick) => pick.color === best.to);
    result.forEach((pick, index) => { if (pick.color === best.from) result[index] = next; });
  }
}

// 칸 순서대로 색을 돌려준다: [{ color, name, order }]
export function chooseColors(page, { tinted, tints, set, isRadial }) {
  // 만다라는 꽃과 잎이 섞여 있어도 도안 하나의 색 조합으로 맞춘다.
  const isPlanned = !isRadial && tints.some((tint) => tint !== null);
  return limitColors(isPlanned ? colorByTints(page, tinted, tints, set) : colorByShape(page, set, isRadial), page.cells);
}

// 앱이 읽는 모양: [[색, 이름, "칸 안쪽 점들"], …]. 점 하나는 36진수로 x 두 자리, y 두 자리.
export function packGuide(picks, points) {
  const write = (value) => value.toString(36).padStart(2, "0");
  // 거의 흰 색은 칠해도 티가 덜 나므로 맨 뒤 번호로 보낸다. 첫 획에서 색이 차오르는 것이 보여야 한다.
  const isPale = ({ color }) => lightness(color) > PALE;
  const colors = [...new Map(picks.map((pick) => [pick.color, pick])).values()].sort((a, b) => isPale(a) - isPale(b) || a.order - b.order);
  return colors.map(({ color, name }) => [color, name, picks.map((pick, index) => pick.color === color && points[index] ? write(points[index].x) + write(points[index].y) : "").join("")]);
}
