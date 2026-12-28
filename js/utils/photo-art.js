// 사진과 색 있는 그림을 색칠 도안으로 바꾼다. 화면(DOM)을 모르는 순수 계산이라 워커와 node 시험에서 그대로 돈다.
//   outline  색이 다른 면의 경계를 따라 곡선으로 윤곽을 긋는다.
//   glass    같은 윤곽 안을 곧은 선으로 갈라 스테인드글라스처럼 만든다.
(function(root) {
  // 계산은 이 격자에서 하고 선은 곡선으로 키운다.
  const GRID = { w: 448, h: 600 };
  // 칸 크기마다: 남길 면의 수(count), 가장 작은 면(minSize)과 조각의 넓이(piece, 격자의 px 수), 색의 수(limit),
  // 칸으로 남길 경계의 또렷함(clear)
  const STEPS = {
    outline: {
      large: { count: 150, minSize: 170, limit: 12, clear: 0.115 },
      medium: { count: 340, minSize: 80, limit: 18, clear: 0.074 },
      small: { count: 700, minSize: 48, limit: 24, clear: 0.058 }
    },
    glass: {
      large: { count: 150, minSize: 170, limit: 12, clear: 0.115, piece: 3200 },
      medium: { count: 300, minSize: 84, limit: 16, clear: 0.08, piece: 1700 },
      small: { count: 560, minSize: 50, limit: 20, clear: 0.075, piece: 950 }
    }
  };
  // 색이 뚜렷이 뛰는 윤곽은 굵게, 둥근 물건의 명암을 나누는 선은 가늘게 긋는다 (도안의 px).
  const LINES = { outline: [{ from: 0.2, width: 5.4 }, { from: 0.1, width: 3.8 }, { from: 0, width: 2.4 }], glass: [{ from: 0.1, width: 6.6 }, { from: 0, width: 5 }] };
  const CUT_WIDTH = 3;
  // 이보다 색이 다르면 또렷한 윤곽으로 보고 모양을 지킨다.
  const FIRM = 0.09;
  // 넓은 면일수록 조각도 크게 가른다.
  const WIDE = 26000;
  // 조각의 색에 원래 그림의 명암을 섞는 만큼
  const SHADE = 0.8;

  const toSvg = (width, height, lines, ink) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path d="M0 0H${width}V${height}H0Z" fill="#fff"/><g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${lines.map((line) => `<path d="${line.path}" stroke-width="${line.width}"/>`).join("")}</g>${ink && `<path d="${ink}" fill-rule="evenodd"/>`}</svg>`;

  // 면(labels)과 그 색을 받아 도안으로 그린다.
  //   clearness(면, 면)  맞닿은 데서 색이 뛰는 정도. 비워 두면 두 면의 색 차이로 본다.
  //   planes    조각마다 명암을 읽을 원래 그림 (OKLab). glass 에서만 쓴다.
  //   whole     조각으로 가르지 않을 면의 번호
  //   ink       펜 선의 세기 (width×height, 0보다 크면 먹)
  //   touches   펜 선으로 둘러싸인 작은 자리의 색 [{ mask, color }]
  // 돌려주는 것
  //   svg     흰 바탕에 검은 선만 있는 도안 (width × height)
  //   lines   [{ path, width }]  svg 에 그은 선
  //   ink     펜으로 칠한 자리의 테두리
  //   plan    { width, height, rgba }  칸마다 정해 둔 색을 펴 놓은 작은 그림
  //   colors  쓰인 색, 밝은 것부터
  function drawRegions({ labels, count, colors, planes, clearness = (one, other) => root.Regions.apart(colors[one], colors[other]), whole, ink, touches = [], w, h }, { style, piece, least = 260, limit, width, height }) {
    const { Regions, Tracing, GlassCuts } = root;
    const scale = width / w;
    const steps = LINES[style];
    const groups = steps.map(() => []);
    Tracing.trace(labels, w, h, (one, other) => clearness(one, other) > FIRM).forEach((chain) => groups[steps.findIndex(({ from }) => clearness(...chain.sides) >= from)].push(Tracing.toCurve(chain, scale)));
    const lines = steps.map((step, index) => ({ width: step.width, path: groups[index].join("") }));
    let [painted, palette] = [labels, colors];
    if (style === "glass") {
      const area = new Int32Array(count);
      labels.forEach((label) => { area[label]++; });
      const made = GlassCuts.cut(labels, w, h, { most: (label) => whole && whole.has(label) ? Infinity : piece * (1 + area[label] / WIDE), least });
      const write = (value) => Math.round(value * scale * 10) / 10;
      lines.push({ width: CUT_WIDTH, path: made.cuts.map(([[x, y], [u, v]]) => `M${write(x)} ${write(y)}L${write(u)} ${write(v)}`).join("") });
      painted = made.labels;
      palette = Regions.limitColors(Regions.averageColors(planes, made.labels, made.count).map(({ lab, size }, index) => ({ size, lab: lab.map((value, k) => value * SHADE + colors[made.owners[index]][k] * (1 - SHADE)) })), limit);
    }
    const shown = lines.filter(({ path }) => path);
    const inkPath = ink ? Tracing.traceField(ink, width, height) : "";
    const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
    const known = palette.map(Regions.toRgb);
    painted.forEach((label, pos) => rgba.set(known[label], pos * 4));
    touches.forEach(({ mask, color }) => { const dot = Regions.toRgb(color); mask.forEach((value, pos) => { if (value) rgba.set(dot, pos * 4); }); });
    return {
      svg: toSvg(width, height, shown, inkPath),
      lines: shown,
      ink: inkPath,
      plan: { width: w, height: h, rgba },
      colors: [...new Set([...new Set([...palette, ...touches.map(({ color }) => color)])].sort((p, q) => q[0] - p[0]).map(Regions.toHex))]
    };
  }

  // faces 는 얼굴로 볼 자리. 비워 두면 알아서 찾는다 (regions.js 의 fromPhoto).
  function draw({ rgba, width, height, style, detail, faces }) {
    const step = STEPS[style][detail];
    const regions = root.Regions.fromPhoto({ rgba, width, height, ...GRID, ...step, faces });
    return { faces: regions.faces, isDrawn: regions.isDrawn, isPlain: regions.isPlain, ...drawRegions({ ...GRID, ...regions }, { ...step, style, width, height }) };
  }

  root.PhotoArt = { draw, drawRegions };
})(typeof window === "undefined" ? self : window);
