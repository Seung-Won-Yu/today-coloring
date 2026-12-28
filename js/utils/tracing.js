// 번호로 나뉜 면의 경계를 부드러운 곡선으로 잇는다. 모서리는 뾰족한 채로 두고 계단만 편다.
// 화면(DOM)을 모르는 순수 계산이다.
(function(root) {
  // 이보다 급히 꺾이면(도) 모서리로 보고 둥글리지 않는다.
  const CORNER = 62;
  const CORNER_REACH = 6;
  // 경계를 펴는 횟수. 클수록 큰 물결까지 펴진다.
  const ROUNDS = { firm: 14, loose: 90 };
  const TRIM_ROUNDS = 24;
  // 작은 고리가 이보다 더 줄어들지 않을 만큼만 편다.
  const MOST_SHRINK = 0.08;
  // 곡선에서 이보다 덜 벗어나는 점은 뺀다 (격자의 px).
  const TOLERANCE = 0.22;

  // 격자의 모서리에서 모서리로 이어지는 선을 갈림길마다 끊어 모은다.
  // 돌려주는 것: [{ points, isLoop, sides: [면, 면] }]
  function findChains(labels, w, h) {
    const row = w + 1;
    const near = new Map();
    const link = (a, b, one, other) => {
      if (!near.has(a)) near.set(a, []);
      if (!near.has(b)) near.set(b, []);
      const edge = { a, b, sides: one < other ? [one, other] : [other, one], isUsed: false };
      near.get(a).push(edge);
      near.get(b).push(edge);
    };
    for (let y = 0, pos = 0; y < h; y++) for (let x = 0; x < w; x++, pos++) {
      if (x < w - 1 && labels[pos] !== labels[pos + 1]) link(y * row + x + 1, (y + 1) * row + x + 1, labels[pos], labels[pos + 1]);
      if (y < h - 1 && labels[pos] !== labels[pos + w]) link((y + 1) * row + x, (y + 1) * row + x + 1, labels[pos], labels[pos + w]);
    }
    const toPoint = (at) => [at % row, Math.floor(at / row)];
    const chains = [];
    const walk = (start, first) => {
      const points = [start];
      let [at, edge] = [start, first];
      for (;;) {
        edge.isUsed = true;
        at = edge.a === at ? edge.b : edge.a;
        points.push(at);
        const next = near.get(at);
        if (at === start || next.length !== 2) break;
        edge = next[0] === edge ? next[1] : next[0];
      }
      chains.push({ points: points.map(toPoint), isLoop: at === start && near.get(start).length === 2, sides: first.sides });
    };
    near.forEach((edges, at) => { if (edges.length !== 2) edges.forEach((edge) => { if (!edge.isUsed) walk(at, edge); }); });
    near.forEach((edges, at) => edges.forEach((edge) => { if (!edge.isUsed) walk(at, edge); }));
    return chains;
  }

  const turnAt = (points, i, reach, isLoop) => {
    const n = points.length;
    const pick = (k) => isLoop ? points[(k % n + n) % n] : points[Math.max(0, Math.min(n - 1, k))];
    const [a, b, c] = [pick(i - reach), points[i], pick(i + reach)];
    const angle = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) * 180 / Math.PI;
  };

  // 꺾임이 가장 큰 자리 하나씩만 모서리로 남긴다.
  function findCorners(points, isLoop, reach, limit) {
    const turns = points.map((_, i) => !isLoop && (i < 3 || i > points.length - 4) ? 0 : turnAt(points, i, reach, isLoop));
    return turns.map((turn, i) => {
      if (turn < limit) return false;
      for (let k = -CORNER_REACH; k <= CORNER_REACH; k++) {
        const other = turns[isLoop ? (i + k + turns.length) % turns.length : i + k];
        if (other > turn || other === turn && k < 0) return false;
      }
      return true;
    });
  }

  // 점을 앞뒤 점의 가운데로 조금씩 당긴다. pulls 를 한 번씩 돌아가며 쓴다.
  function relax(points, isFixed, isLoop, rounds, pulls) {
    let list = points.map((point) => [...point]);
    const n = list.length;
    for (let round = 0; round < rounds; round++) for (const pull of pulls) {
      list = list.map((point, i) => {
        if (isFixed[i] || !isLoop && (i === 0 || i === n - 1)) return point;
        const [a, b] = [list[(i - 1 + n) % n], list[(i + 1) % n]];
        return [point[0] + pull * ((a[0] + b[0]) / 2 - point[0]), point[1] + pull * ((a[1] + b[1]) / 2 - point[1])];
      });
    }
    return list;
  }
  const PULL = [0.5];
  // 당겼다 놓으면 크기는 그대로고 잔물결만 사라진다 (Taubin 1995).
  const TRIM = [0.5, -0.508];

  // 곧은 데서는 점을 빼고 굽은 데만 남긴다 (Douglas-Peucker).
  function simplify(points, tolerance) {
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    while (stack.length > 0) {
      const [from, to] = stack.pop();
      const [a, b] = [points[from], points[to]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let [worst, at] = [tolerance, -1];
      for (let i = from + 1; i < to; i++) {
        const [x, y] = [points[i][0] - a[0], points[i][1] - a[1]];
        const away = length > 1e-6 ? Math.abs(x * (b[1] - a[1]) - y * (b[0] - a[0])) / length : Math.hypot(x, y);
        if (away > worst) [worst, at] = [away, i];
      }
      if (at < 0) continue;
      keep[at] = 1;
      stack.push([from, at], [at, to]);
    }
    return keep;
  }

  // 면의 경계마다 { points, isCorner, isLoop, sides }. isFirm(면, 면) 은 두 면 사이가 또렷한 윤곽인지
  function trace(labels, w, h, isFirm = () => true) {
    const chains = findChains(labels, w, h);
    // 계단의 반 칸 어긋남을 먼저 없앤다. 갈림길은 모인 선들의 가운데로 옮긴다.
    const ends = new Map();
    const keyOf = ([x, y]) => y * (w + 1) + x;
    chains.forEach(({ points, isLoop }) => {
      if (isLoop) return;
      [[points[0], points[Math.min(3, points.length - 1)]], [points[points.length - 1], points[Math.max(0, points.length - 4)]]].forEach(([end, next]) => {
        if (!ends.has(keyOf(end))) ends.set(keyOf(end), []);
        ends.get(keyOf(end)).push(next);
      });
    });
    const settle = (point) => {
      const list = ends.get(keyOf(point));
      if (point[0] === 0 || point[1] === 0 || point[0] === w || point[1] === h || list.length < 3) return point;
      return [0, 1].map((k) => point[k] * 0.4 + 0.6 * list.reduce((sum, item) => sum + item[k], 0) / list.length);
    };
    return chains.map(({ points: raw, isLoop, sides }) => {
      const open = isLoop ? raw.slice(0, -1) : raw;
      const first = open.map((point, i) => !isLoop && (i === 0 || i === open.length - 1) ? settle(point) : point);
      const none = new Uint8Array(first.length);
      const gentle = relax(first, none, isLoop, 3, TRIM);
      const isCorner = gentle.length < 14 ? none : findCorners(gentle, isLoop, Math.min(CORNER_REACH, gentle.length / 5 | 0 || 1), CORNER);
      const wanted = isFirm(...sides) ? ROUNDS.firm : ROUNDS.loose;
      const rounds = isLoop ? Math.min(wanted, Math.round(MOST_SHRINK * 2 / (1 - Math.cos(2 * Math.PI / gentle.length)))) : wanted;
      const points = relax(relax(gentle, isCorner, isLoop, rounds, PULL), isCorner, isLoop, TRIM_ROUNDS, TRIM);
      return { points, isCorner, isLoop, sides };
    });
  }

  // 한 줄을 부드러운 곡선(베지에)의 SVG 경로로 적는다.
  function toCurve({ points, isCorner, isLoop }, scale, tolerance = TOLERANCE) {
    let [list, corners] = [points, isCorner];
    if (isLoop) {
      const start = Math.max(0, corners.indexOf(true));
      list = [...points.slice(start), ...points.slice(0, start + 1)];
      corners = [...isCorner.slice(start), ...isCorner.slice(0, start + 1)];
    }
    const keep = simplify(list, tolerance);
    // 너무 성글면 곡선이 배를 내미므로 사이에도 점을 둔다.
    let last = 0;
    for (let i = 1; i < list.length; i++) { if (i - last >= 12) keep[i] = 1; if (keep[i] || corners[i]) { keep[i] = 1; last = i; } }
    const kept = list.map((point, i) => ({ point, isCorner: corners[i] })).filter((_, i) => keep[i]);
    const n = kept.length;
    const isClosedSmooth = isLoop && !kept[0].isCorner;
    const write = ([x, y]) => `${Math.round(x * scale * 10) / 10} ${Math.round(y * scale * 10) / 10}`;
    const slope = (i) => {
      if (kept[i].isCorner) return null;
      const before = i > 0 ? kept[i - 1] : isClosedSmooth ? kept[n - 2] : null;
      const after = i < n - 1 ? kept[i + 1] : isClosedSmooth ? kept[1] : null;
      if (!before || !after) return null;
      const [dx, dy] = [after.point[0] - before.point[0], after.point[1] - before.point[1]];
      const length = Math.hypot(dx, dy) || 1;
      return [dx / length, dy / length];
    };
    let path = "M" + write(kept[0].point);
    for (let i = 1; i < n; i++) {
      const [p, q] = [kept[i - 1].point, kept[i].point];
      const third = Math.hypot(q[0] - p[0], q[1] - p[1]) / 3;
      const [s, t] = [slope(i - 1), slope(i)];
      path += "C" + write(s ? [p[0] + s[0] * third, p[1] + s[1] * third] : [p[0] + (q[0] - p[0]) / 3, p[1] + (q[1] - p[1]) / 3]) + " " + write(t ? [q[0] - t[0] * third, q[1] - t[1] * third] : [q[0] - (q[0] - p[0]) / 3, q[1] - (q[1] - p[1]) / 3]) + " " + write(q);
    }
    return path;
  }

  // 점마다의 세기(field)에서 0인 자리를 이어 먹의 테두리를 만든다 (마칭 스퀘어).
  // 점과 점 사이를 비례로 나눠 지나므로 계단이 지지 않는다. 돌려주는 것은 SVG 경로
  function traceField(field, w, h, { least = 5 } = {}) {
    const read = (x, y) => x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1 ? -0.01 : field[y * w + x];
    // 변의 번호: 점에서 오른쪽으로 가는 변은 짝수, 아래로 가는 변은 홀수
    const next = new Int32Array(w * h * 2).fill(-1);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const [a, b, c, d] = [read(x, y), read(x + 1, y), read(x + 1, y + 1), read(x, y + 1)];
      const kind = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
      if (kind === 0 || kind === 15) continue;
      const i = (y * w + x) * 2;
      const [top, right, bottom, left] = [i, i + 3, i + w * 2, i + 1];
      const isJoined = a + b + c + d > 0;
      const links = {
        1: [left, top], 2: [top, right], 3: [left, right], 4: [right, bottom], 6: [top, bottom], 7: [left, bottom], 8: [bottom, left], 9: [bottom, top], 11: [bottom, right], 12: [right, left], 13: [right, top], 14: [top, left],
        5: isJoined ? [left, bottom, right, top] : [left, top, right, bottom], 10: isJoined ? [top, left, bottom, right] : [top, right, bottom, left]
      }[kind];
      for (let k = 0; k < links.length; k += 2) next[links[k]] = links[k + 1];
    }
    const toPoint = (edge) => {
      const at = edge >> 1;
      const [x, y] = [at % w, Math.floor(at / w)];
      const isDown = edge & 1;
      const [p, q] = [read(x, y), isDown ? read(x, y + 1) : read(x + 1, y)];
      const t = p / (p - q);
      return isDown ? [x + 0.5, y + t + 0.5] : [x + t + 0.5, y + 0.5];
    };
    let path = "";
    next.forEach((_, start) => {
      if (next[start] < 0) return;
      const points = [];
      for (let edge = start; next[edge] >= 0;) {
        points.push(toPoint(edge));
        const to = next[edge];
        next[edge] = -1;
        edge = to;
      }
      const area = points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0) / 2;
      if (Math.abs(area) < least || points.length < 6) return;
      const calm = relax(points, new Uint8Array(points.length), true, 1, TRIM);
      const isCorner = findCorners(calm, true, Math.min(5, calm.length / 5 | 0 || 1), 75);
      path += toCurve({ points: calm, isCorner, isLoop: true }, 1, 0.4) + "Z";
    });
    return path;
  }

  root.Tracing = { trace, traceField, toCurve };
})(typeof window === "undefined" ? self : window);
