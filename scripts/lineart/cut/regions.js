// 면의 색을 견주고 줄이고, 색이 같은 이웃을 한 면으로 잇는다. 화면(DOM)을 모르는 순수 계산이다.
(function(root) {
  // 색감은 밝기보다 눈에 덜 띄므로 견줄 때 이만큼 키워 셈한다.
  const CHROMA_WEIGHT = 1.6;
  // 이보다 닮은 색은 하나로 본다 (OKLab 거리).
  const COLOR_GAP = 0.03;

  const toLinear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const toGamma = (value) => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  // OKLab. 사람 눈에 비슷한 색일수록 가깝다.
  function toLab(red, green, blue) {
    const [r, g, b] = [red, green, blue].map((value) => toLinear(value / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function toRgb([L, A, B]) {
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .map((value) => Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, value)))) * 255));
  }
  const toHex = (lab) => "#" + toRgb(lab).map((value) => value.toString(16).padStart(2, "0")).join("").toUpperCase();
  // Math.hypot 은 느려서 수백만 번 도는 셈에는 쓰지 않는다.
  const measure = (l, a, b) => Math.sqrt(l * l + (a * a + b * b) * CHROMA_WEIGHT * CHROMA_WEIGHT);
  const apart = (p, q) => measure(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

  function createGroups(count) {
    const parent = Int32Array.from({ length: count }, (_, i) => i);
    const find = (i) => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
    return { parent, find };
  }

  // 번호를 0부터 빈틈없이 다시 매긴다.
  function renumber(labels) {
    const names = new Map();
    const output = labels.map((label) => {
      if (!names.has(label)) names.set(label, names.size);
      return names.get(label);
    });
    return { labels: output, count: names.size };
  }

  // 떨어져 나간 조각에 새 번호를 주고, 너무 작은 조각은 가장 길게 맞닿은 이웃에 붙인다.
  function separate(labels, w, h, minSize) {
    const total = w * h;
    const near = (pos) => {
      const x = pos % w;
      return [x > 0 ? pos - 1 : -1, x < w - 1 ? pos + 1 : -1, pos - w, pos + w < total ? pos + w : -1].filter((at) => at >= 0);
    };
    const result = new Int32Array(total).fill(-1);
    const pieces = [];
    for (let start = 0; start < total; start++) {
      if (result[start] >= 0) continue;
      const members = [start];
      result[start] = pieces.length;
      for (const pos of members) for (const to of near(pos)) if (result[to] < 0 && labels[to] === labels[pos]) {
        result[to] = pieces.length;
        members.push(to);
      }
      pieces.push(members);
    }
    const { parent, find } = createGroups(pieces.length);
    const sizes = pieces.map((members) => members.length);
    pieces.map((_, id) => id).filter((id) => sizes[id] < minSize).sort((a, b) => sizes[a] - sizes[b]).forEach((id) => {
      if (find(id) !== id || sizes[id] >= minSize) return;
      const votes = new Map();
      for (const pos of pieces[id]) for (const to of near(pos)) {
        const other = find(result[to]);
        if (other !== id) votes.set(other, (votes.get(other) || 0) + 1);
      }
      const [best] = [...votes].sort((a, b) => b[1] - a[1])[0] || [];
      if (best === undefined) return;
      parent[id] = best;
      sizes[best] += sizes[id];
      if (sizes[best] < minSize) for (const pos of pieces[id]) pieces[best].push(pos);
    });
    return renumber(result.map((id) => find(id)));
  }

  // 면마다의 평균 색과 넓이
  function averageColors(planes, labels, count) {
    const sums = Array.from({ length: count }, () => [0, 0, 0, 0]);
    labels.forEach((label, pos) => {
      const sum = sums[label];
      for (let c = 0; c < 3; c++) sum[c] += planes[c][pos];
      sum[3]++;
    });
    return sums.map(([l, a, b, size]) => ({ lab: [l / size, a / size, b / size], size }));
  }

  // 닮은 색부터 합쳐 limit 가지로 줄인다. 면 순서대로 색(lab)을 돌려준다.
  function limitColors(colors, limit) {
    let mixed = colors.map(({ lab, size }, index) => ({ lab, weight: Math.sqrt(size), members: [index] }));
    for (;;) {
      let best = null;
      for (let i = 0; i < mixed.length; i++) for (let j = i + 1; j < mixed.length; j++) {
        const [p, q] = [mixed[i], mixed[j]];
        const gap = apart(p.lab, q.lab);
        const cost = gap * gap * p.weight * q.weight / (p.weight + q.weight);
        if ((mixed.length > limit || gap < COLOR_GAP) && (!best || cost < best.cost)) best = { p, q, cost };
      }
      if (!best) break;
      const { p, q } = best;
      const weight = p.weight + q.weight;
      const joined = { lab: p.lab.map((value, k) => (value * p.weight + q.lab[k] * q.weight) / weight), weight, members: [...p.members, ...q.members] };
      mixed = [...mixed.filter((item) => item !== p && item !== q), joined];
    }
    const result = [];
    mixed.forEach(({ lab, members }) => members.forEach((index) => { result[index] = lab; }));
    return result;
  }

  // 색을 정한 뒤 색이 같은 이웃은 한 면이 된다. 같은 번호 사이의 선은 칠할 때 군더더기일 뿐이다.
  function joinSameColors(labels, w, h, colors, minSize) {
    const names = new Map(colors.map((lab) => [lab, 0]));
    [...names.keys()].forEach((lab, index) => names.set(lab, index));
    const kinds = [...names.keys()];
    const { labels: joined, count } = separate(labels.map((label) => names.get(colors[label])), w, h, minSize);
    const lab = [];
    joined.forEach((label, pos) => { (lab[label] = lab[label] || new Map()).set(names.get(colors[labels[pos]]), (lab[label].get(names.get(colors[labels[pos]])) || 0) + 1); });
    return { labels: joined, count, colors: lab.map((votes) => kinds[[...votes].sort((a, b) => b[1] - a[1])[0][0]]) };
  }

  root.Regions = { joinSameColors, averageColors, limitColors, toLab, toRgb, toHex, apart };
})(typeof window === "undefined" ? self : window);
