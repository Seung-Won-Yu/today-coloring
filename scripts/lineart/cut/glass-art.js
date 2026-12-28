// 면으로 나뉜 그림을 스테인드글라스 도안으로 그린다. 윤곽은 곡선으로 두고, 그 안을 곧은 선으로 가른다.
// 화면(DOM)을 모르는 순수 계산이다. regions.js, tracing.js, glass-cuts.js 를 먼저 불러 두어야 한다.
(function(root) {
  // 색이 뚜렷이 뛰는 윤곽은 굵게, 조각을 가르는 선은 가늘게 긋는다 (도안의 px).
  const LINES = [{ from: 0.1, width: 6.6 }, { from: 0, width: 5 }];
  const CUT_WIDTH = 3;
  // 이보다 색이 다르면 또렷한 윤곽으로 보고 모양을 지킨다.
  const FIRM = 0.09;
  // 넓은 면일수록 조각도 크게 가른다.
  const WIDE = 26000;
  // 조각의 색에 원래 그림의 명암을 섞는 만큼
  const SHADE = 0.8;

  const toSvg = (width, height, lines) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path d="M0 0H${width}V${height}H0Z" fill="#fff"/><g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${lines.map((line) => `<path d="${line.path}" stroke-width="${line.width}"/>`).join("")}</g></svg>`;

  // 면(labels, w×h)과 그 색(colors)을 받는다. planes 는 조각마다 명암을 읽을 그림 (OKLab)
  //   piece, least  조각의 넓이와 가장 작은 조각,  limit  색의 수
  // 돌려주는 것
  //   svg     흰 바탕에 검은 선만 있는 도안 (width × height)
  //   plan    { width, height, rgba }  칸마다 정해 둔 색을 펴 놓은 작은 그림
  function draw({ labels, count, colors, planes, w, h }, { piece, least, limit, width, height }) {
    const { Regions, Tracing, GlassCuts } = root;
    const scale = width / w;
    const clearness = (one, other) => Regions.apart(colors[one], colors[other]);
    const groups = LINES.map(() => []);
    Tracing.trace(labels, w, h, (one, other) => clearness(one, other) > FIRM).forEach((chain) => groups[LINES.findIndex(({ from }) => clearness(...chain.sides) >= from)].push(Tracing.toCurve(chain, scale)));
    const area = new Int32Array(count);
    labels.forEach((label) => { area[label]++; });
    const made = GlassCuts.cut(labels, w, h, { most: (label) => piece * (1 + area[label] / WIDE), least });
    const write = (value) => Math.round(value * scale * 10) / 10;
    const lines = [
      ...LINES.map(({ width: thickness }, index) => ({ width: thickness, path: groups[index].join("") })),
      { width: CUT_WIDTH, path: made.cuts.map(([[x, y], [u, v]]) => `M${write(x)} ${write(y)}L${write(u)} ${write(v)}`).join("") }
    ];
    const palette = Regions.limitColors(Regions.averageColors(planes, made.labels, made.count).map(({ lab, size }, index) => ({ size, lab: lab.map((value, k) => value * SHADE + colors[made.owners[index]][k] * (1 - SHADE)) })), limit).map(Regions.toRgb);
    const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
    made.labels.forEach((label, pos) => rgba.set(palette[label], pos * 4));
    return { svg: toSvg(width, height, lines.filter(({ path }) => path)), plan: { width: w, height: h, rgba } };
  }

  root.GlassArt = { draw };
})(typeof window === "undefined" ? self : window);
