// 입을 매끈한 곡선 틀로 그린다. 화소를 그대로 따라가면 이와 입술 사이의 그늘 때문에 톱니처럼 거칠어진다.
// 틀은 양 끝이 모이는 곡선 네 개다: 윗입술의 위와 아래, 아랫입술의 위와 아래. 살빛과 견주어 입술답고 입속다운 데에 가장 잘 맞는 틀을 고른다.
// 길이는 두 눈 사이의 거리를 1로 친다. 화면(DOM)을 모르는 순수 계산이다.
(function(root) {
  // 틀을 정하는 값: 가운데(x, y), 반 너비(wide), 기울기(tilt), 휜 정도(bend, 클수록 웃는 입), 벌어진 정도(gap), 입술 두께(upper, lower)
  const KEYS = ["x", "y", "wide", "tilt", "bend", "gap", "upper", "lower"];
  // 짚은 점에서 이만큼 벗어나는 것까지는 쉽게 봐주고, 넘지 않을 끝을 둔다.
  const EASE = { x: 0.1, y: 0.2, wide: 0.16, tilt: 0.12, bend: 0.14, gap: 0.2, upper: 0.05, lower: 0.06 };
  const BOUNDS = { x: [-1, 1], y: [0.6, 1.9], wide: [0.24, 0.78], tilt: [-0.3, 0.3], bend: [-0.16, 0.34], gap: [0, 0.6], upper: [0.04, 0.12], lower: [0.06, 0.17] };
  const HOLD = 0.012;
  const STEPS = [0.08, 0.04, 0.02, 0.01];
  // 살빛을 견줄 판. 틀이 움직일 수 있는 자리를 모두 덮는다.
  const PATCH = { columns: 81, rows: 81, u: 0.95, up: 0.55, down: 0.75 };
  // 이만큼 벌어져야 입속을 따로 칸으로 둔다.
  const OPEN = 0.06;

  const clamp = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
  const arch = (s, power, flat) => (1 - Math.abs(s) ** power) ** flat;
  // 윗입술 가운데는 살짝 들어간다.
  const topShape = (s) => arch(s, 2.2, 0.75) * (1 - 0.16 * Math.exp(-((s / 0.14) ** 2)));
  const lowShape = (s) => arch(s, 2.4, 0.8);
  // 왼쪽 끝(-1)에서 오른쪽 끝(1)까지의 s 에서 네 곡선의 높이
  const heights = (t, s) => {
    const base = t.y + t.tilt * s;
    const top = base + t.bend * (1 - s * s);
    const low = top + t.gap * arch(s, 2, 0.85);
    return [top - t.upper * topShape(s), top, low, low + t.lower * lowShape(s)];
  };

  function guess(points) {
    const [left, topLeft, top, topRight, right, lowRight, low, lowLeft, inTop, inLow] = points;
    const wide = (right[0] - left[0]) / 2;
    const [x, y] = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
    const start = { x, y, wide, tilt: (right[1] - left[1]) / 2, bend: inTop[1] - y, gap: Math.max(0, inLow[1] - inTop[1]), upper: inTop[1] - top[1], lower: low[1] - inLow[1] };
    return keepIn(start);
  }
  function keepIn(t) {
    return Object.fromEntries(KEYS.map((key) => [key, Math.min(BOUNDS[key][1], Math.max(BOUNDS[key][0], t[key]))]));
  }

  // 판의 점마다 입술다움과 입속다움을 살빛과 견주어 매기고, 위에서부터 더해 둔다. 두 높이 사이의 합을 바로 꺼내려는 것이다.
  function readPatch(readLab, skinAt, center) {
    const { columns, rows } = PATCH;
    const cells = [];
    for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
      const [u, v] = [center.x + PATCH.u * (i / (columns - 1) * 2 - 1), center.y - PATCH.up + (PATCH.up + PATCH.down) * j / (rows - 1)];
      const lab = readLab(u, v);
      if (!lab) { cells.push(null); continue; }
      const skin = skinAt(u, v);
      const tint = Math.hypot(skin[1], skin[2]);
      cells.push({ light: lab[0] - skin[0], red: lab[1] - skin[1] - 0.3 * (lab[2] - skin[2]), pale: tint > 0.02 ? clamp((1 - Math.hypot(lab[1], lab[2]) / tint) / 0.45) : clamp((lab[0] - skin[0]) / 0.06) });
    }
    const reds = cells.filter(Boolean).map(({ red }) => red).sort((p, q) => p - q);
    const reddest = Math.max(0.018, (reds[Math.floor(reds.length * 0.93)] || 0) * 0.75);
    const sums = [0, 1].map(() => new Float32Array(columns * (rows + 1)));
    cells.forEach((cell, index) => {
      const at = index + Math.floor(index / rows);
      const teeth = cell ? cell.pale * clamp((cell.light + 0.2) / 0.12) : 0;
      const dark = cell ? clamp((-cell.light - 0.14) / 0.14) : 0;
      const lip = cell ? Math.max(clamp(cell.red / reddest), 0.55 * clamp((-cell.light - 0.03) / 0.12)) * (1 - teeth) - 0.4 : 0;
      const inside = cell ? Math.max(teeth, dark) * 1.25 - 0.45 : 0;
      sums[0][at + 1] = sums[0][at] + lip;
      sums[1][at + 1] = sums[1][at] + inside;
    });
    return { center, sums, teethAt: (u, v) => { const cell = cells[Math.round(columnOf(center, u)) * rows + Math.round(rowOf(center, v))]; return cell ? cell.pale * clamp((cell.light + 0.2) / 0.12) : 0; } };
  }
  const columnOf = (center, u) => Math.min(PATCH.columns - 1, Math.max(0, ((u - center.x) / PATCH.u + 1) / 2 * (PATCH.columns - 1)));
  const rowOf = (center, v) => Math.min(PATCH.rows - 1, Math.max(0, (v - center.y + PATCH.up) / (PATCH.up + PATCH.down) * (PATCH.rows - 1)));

  function score(t, start, { center, sums }) {
    const count = 25;
    const cell = (PATCH.up + PATCH.down) / (PATCH.rows - 1) * 2 * t.wide / count;
    let total = 0;
    for (let k = 0; k < count; k++) {
      const s = ((k + 0.5) / count) * 2 - 1;
      const at = Math.round(columnOf(center, t.x + s * t.wide)) * (PATCH.rows + 1);
      const [a, b, c, d] = heights(t, s).map((v) => at + Math.round(rowOf(center, v)));
      total += sums[0][b] - sums[0][a] + sums[1][c] - sums[1][b] + sums[0][d] - sums[0][c];
    }
    return total * cell - HOLD * KEYS.reduce((sum, key) => sum + ((t[key] - start[key]) / EASE[key]) ** 2, 0);
  }

  // points  짚은 입의 점 10개 (u, v): 왼쪽 끝부터 시계 방향으로 바깥 8개, 안쪽 위와 아래
  // readLab(u, v)  그 자리의 색 [L, a, b], 그림 밖이면 null    skinAt(u, v)  그 자리의 살빛
  // 돌려주는 것: { lips 입술의 테두리, gape 입속의 테두리 또는 null, line 다문 입의 선 또는 null, isTeeth }
  function fit(points, readLab, skinAt) {
    const start = guess(points);
    const patch = readPatch(readLab, skinAt, start);
    let [best, most] = [start, -Infinity];
    for (const y of [-0.08, 0.04, 0.16, 0.28]) for (const gap of [0, 0.14, 0.3]) {
      let current = keepIn({ ...start, y: start.y + y, gap });
      let value = score(current, start, patch);
      for (const step of STEPS) for (let round = 0; round < 6; round++) {
        let isMoved = false;
        for (const key of KEYS) for (const sign of [-1, 1]) {
          const next = keepIn({ ...current, [key]: current[key] + sign * step * (key === "upper" || key === "lower" ? 0.5 : 1) });
          const gain = score(next, start, patch);
          if (gain > value + 1e-7) { current = next; value = gain; isMoved = true; }
        }
        if (!isMoved) break;
      }
      if (value > most) [best, most] = [current, value];
    }
    const at = (from, to, count = 28) => Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);
    const curve = (index, list) => list.map((s) => [best.x + s * best.wide, heights(best, s)[index]]);
    const isOpen = best.gap > OPEN;
    const gape = isOpen ? [...curve(1, at(-1, 1)), ...curve(2, at(1, -1)).slice(1, -1)] : null;
    let teeth = 0;
    if (isOpen) at(-0.7, 0.7, 14).forEach((s) => { const [, top, low] = heights(best, s); for (let k = 1; k < 5; k++) teeth += patch.teethAt(best.x + s * best.wide, top + (low - top) * k / 5) / 60; });
    return { lips: [...curve(0, at(-1, 1)), ...curve(3, at(1, -1)).slice(1, -1)], gape, line: curve(1, at(-1, 1)), isTeeth: teeth > 0.38, shape: best };
  }

  root.Mouth = { fit };
})(typeof window === "undefined" ? self : window);
