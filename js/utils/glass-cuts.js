// 면 안을 유리 조각으로 가른다. 윤곽은 건드리지 않고, 유리공예처럼 움푹한 데서 맞은편으로 곧게 자른다.
// 화면(DOM)을 모르는 순수 계산이다.
(function(root) {
  const REACH = 7;
  // 자를 자리로 견줄 테두리의 점
  const SPOT_GAP = 9;
  const MOST_SPOTS = 64;
  // 견줄 만한 자리를 이만큼 찾거나, 이만큼 살펴보면 그만둔다.
  const MOST_FOUND = 9;
  const MOST_TRIES = 70;
  const SHORTEST = 9;
  // 다른 선과 나란히 바짝 붙은 자리는 자르지 않는다. 실처럼 가는 조각은 칠할 수 없다.
  const CLEARANCE = 22;
  const THINNEST = 11;
  // 조각의 폭은 자른 길이의 이만큼은 되어야 한다.
  const STOUT = 0.36;
  // 자를 데가 마땅치 않은데 그대로 두기에는 너무 넓으면(배) 기준을 반으로 낮춘다.
  const TOO_WIDE = 2;
  const CUT = -1;

  // 테두리의 점마다 안쪽이 얼마나 넓게 열려 있는지(open)와 안쪽을 보는 방향(to)
  function readRim(labels, w, h, label, members) {
    const rim = [];
    for (const pos of members) {
      const [x, y] = [pos % w, Math.floor(pos / w)];
      const isSame = (px, py) => px >= 0 && py >= 0 && px < w && py < h && labels[py * w + px] === label;
      if (isSame(x - 1, y) && isSame(x + 1, y) && isSame(x, y - 1) && isSame(x, y + 1)) continue;
      let [count, all, sx, sy] = [0, 0, 0, 0];
      for (let dy = -REACH; dy <= REACH; dy += 2) for (let dx = -REACH; dx <= REACH; dx += 2) {
        if (dx * dx + dy * dy > REACH * REACH) continue;
        all++;
        if (!isSame(x + dx, y + dy)) continue;
        count++;
        sx += dx;
        sy += dy;
      }
      const length = Math.hypot(sx, sy) || 1;
      rim.push({ x, y, open: count / all, to: [sx / length, sy / length] });
    }
    // 움푹한 데(안쪽이 넓게 열린 점)부터 띄엄띄엄 고른다.
    const spots = [];
    for (const spot of rim.sort((a, b) => b.open - a.open)) {
      if (spots.length >= MOST_SPOTS) break;
      if (spots.every((other) => Math.hypot(other.x - spot.x, other.y - spot.y) >= SPOT_GAP)) spots.push(spot);
    }
    return spots;
  }

  // 두 점 사이를 네 방향으로만 이어진 점들로 잇는다. 그래야 양쪽이 새지 않고 갈라진다.
  function drawCut(w, a, b) {
    const list = [];
    let [x, y] = [a.x, a.y];
    const [dx, dy] = [Math.abs(b.x - x), Math.abs(b.y - y)];
    const [sx, sy] = [Math.sign(b.x - x), Math.sign(b.y - y)];
    let error = dx - dy;
    list.push(y * w + x);
    while (x !== b.x || y !== b.y) {
      if (error > 0 || dy === 0 || y === b.y) { x += sx; error -= dy * 2; } else { y += sy; error += dx * 2; }
      list.push(y * w + x);
    }
    return list;
  }

  // 이어진 덩이끼리 나눈다. seen 은 부를 때마다 다른 표시(stamp)를 남겨 다시 쓴다.
  function findParts(labels, w, h, label, members, seen, stamp) {
    const parts = [];
    for (const start of members) {
      if (labels[start] !== label || seen[start] === stamp) continue;
      const part = [start];
      seen[start] = stamp;
      for (let i = 0; i < part.length; i++) {
        const pos = part[i];
        const x = pos % w;
        const visit = (to) => {
          if (labels[to] !== label || seen[to] === stamp) return;
          seen[to] = stamp;
          part.push(to);
        };
        if (x > 0) visit(pos - 1);
        if (x < w - 1) visit(pos + 1);
        if (pos >= w) visit(pos - w);
        if (pos + w < labels.length) visit(pos + w);
      }
      parts.push(part);
    }
    return parts;
  }

  function findBest(labels, w, h, label, members, least, flood, ease = 1) {
    const spots = readRim(labels, w, h, label, members);
    const wide = Math.sqrt(members.length);
    const isInside = (a, b, from, to, shift) => {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const length = Math.hypot(dx, dy);
      for (let d = from; d <= length - to; d += 1.5) {
        const x = Math.round(a.x + dx * d / length - dy / length * shift);
        const y = Math.round(a.y + dy * d / length + dx / length * shift);
        if (x < 0 || y < 0 || x >= w || y >= h || labels[y * w + x] !== label) return false;
      }
      return true;
    };
    const tries = [];
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => {
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < SHORTEST) return;
      const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
      // 테두리와 비스듬히 만날수록 뾰족하고 칠하기 어려운 조각이 생긴다.
      const [one, two] = [a.to[0] * dx + a.to[1] * dy, -b.to[0] * dx - b.to[1] * dy];
      if (Math.min(one, two) < 0.4) return;
      const hollow = Math.max(0, a.open - 0.5) + Math.max(0, b.open - 0.5);
      tries.push({ a, b, score: (length / wide + 0.25) * (1.9 - one * two) / (0.35 + hollow * 2.4) });
    }));
    let best = null;
    let [count, found] = [0, 0];
    for (const { a, b, score } of tries.sort((p, q) => p.score - q.score)) {
      if (count >= MOST_TRIES || found >= MOST_FOUND) break;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const [aside, skip] = [Math.min(CLEARANCE, length * 0.25) * ease, Math.max(6, length * 0.22)];
      if (!isInside(a, b, 0, 0, 0) || !isInside(a, b, skip, skip, aside) || !isInside(a, b, skip, skip, -aside)) continue;
      const cut = drawCut(w, a, b);
      if (cut.some((pos) => labels[pos] !== label)) continue;
      count++;
      cut.forEach((pos) => { labels[pos] = CUT; });
      const parts = flood(label, members).filter((part) => part.length > 4);
      cut.forEach((pos) => { labels[pos] = label; });
      const smallest = Math.min(...parts.map((part) => part.length));
      const share = parts.length > 1 ? smallest / members.length : 0.32;
      if (parts.length > 1 && (smallest < least || smallest / length < Math.max(THINNEST, length * STOUT) * ease)) continue;
      found++;
      const value = score * (1 + (0.5 - share) * 2.2);
      if (!best || value < best.value) best = { value, a, b, cut, parts };
    }
    return best;
  }

  // labels  면 번호가 적힌 w×h 격자
  // most    이보다 넓은 면을 가른다. 면 번호를 받아 넓이를 돌려주는 함수
  // least   이보다 작은 조각은 만들지 않는다.
  // 돌려주는 것: { labels, count, owners, cuts: [[[x, y], [x, y]], …] }. owners 는 조각마다 어느 면에서 나왔는지
  function cut(source, w, h, { most, least }) {
    const labels = Int32Array.from(source);
    const cuts = [];
    const owners = [];
    const groups = [];
    labels.forEach((label, pos) => { (groups[label] = groups[label] || []).push(pos); });
    const seen = new Int32Array(labels.length);
    let stamp = 0;
    const flood = (label, members) => findParts(labels, w, h, label, members, seen, ++stamp);
    const waiting = groups.map((members, label) => ({ label, members }));
    groups.forEach((_, label) => { owners[label] = label; });
    while (waiting.length > 0) {
      const { label, members } = waiting.pop();
      if (members.length <= most(owners[label])) continue;
      const best = findBest(labels, w, h, label, members, least, flood) || members.length > most(owners[label]) * TOO_WIDE && findBest(labels, w, h, label, members, least, flood, 0.5);
      if (!best) continue;
      best.cut.forEach((pos) => { labels[pos] = CUT; });
      cuts.push([[best.a.x + 0.5, best.a.y + 0.5], [best.b.x + 0.5, best.b.y + 0.5]]);
      best.parts.forEach((part, index) => {
        let name = label;
        if (index > 0) {
          name = owners.length;
          owners.push(owners[label]);
          part.forEach((pos) => { labels[pos] = name; });
        }
        waiting.push({ label: name, members: part });
      });
    }
    // 자른 자리의 점은 옆 조각에 돌려준다.
    let left = [...labels.keys()].filter((pos) => labels[pos] === CUT);
    while (left.length > 0) {
      const next = [];
      left.forEach((pos) => {
        const x = pos % w;
        const to = [x > 0 ? pos - 1 : -1, x < w - 1 ? pos + 1 : -1, pos - w, pos + w].find((at) => at >= 0 && at < labels.length && labels[at] !== CUT && owners[labels[at]] === source[pos]);
        if (to === undefined) next.push(pos);
        else labels[pos] = labels[to];
      });
      if (next.length === left.length) { next.forEach((pos) => { labels[pos] = source[pos]; }); break; }
      left = next;
    }
    return { labels, count: owners.length, owners, cuts };
  }

  root.GlassCuts = { cut };
})(typeof window === "undefined" ? self : window);
