// 도안마다 정해 둔 색. 표지와 "예시", 저절로 칠해지는 견본이 이 색으로 칠해진다.
//   앱에 든 도안   미리 정해 둔 색 (assets/guides/도안.json, 만드는 곳은 scripts/guides.html)
//   내 도안       만들 때 칸마다 정해 둔 색 (끝없는 도안, 사진 도안)
//   예전 사진 도안   올린 사진에서 그 칸 자리의 색
// 돌려주는 것: { colors: [{ c, name }], numberOf } — numberOf[칸 번호] 는 1부터 세는 색 번호이고, 칠하지 않는 칸은 0이다.
(function() {
  // 색을 다시 정하면 올린다.
  const GUIDES_VERSION = "3";
  const POINT_LENGTH = 4;
  // 사진의 색: 이보다 닮은 색은 하나로 보고, 가짓수는 이만큼을 넘기지 않는다.
  const PHOTO_COLORS = 12;
  const PHOTO_GAP = 0.055;
  // 사진 색은 종이에 칠하면 어둡고 탁해 보여서 조금 밝고 맑게 한다.
  const PHOTO_LIFT = 26;
  const PHOTO_VIVID = 1.3;
  const PALE = 224;
  const WHITE = 0xFFFFFF;
  const PAINT_STEPS = 30;

  const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const toHex = (color) => "#" + color.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0")).join("").toUpperCase();
  const lightness = ([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114;
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 441;

  function canGuide(art) {
    return Boolean(art.isLineArt && !art.isRetired && (!art.isOwn || art.planSrc || art.photoSrc));
  }

  async function fetchColors(art) {
    const response = await fetch(`assets/guides/${art.id}.json?v=${GUIDES_VERSION}`);
    if (!response.ok) throw new Error("색 정보를 불러오지 못했습니다");
    return response.json();
  }

  // 적어 둔 점이 어느 칸에 들어 있는지 보고 번호를 잇는다. 브라우저마다 칸이 조금 다르게 나뉠 수 있어, 점이 없는 칸은 가장 가까운 점의 색을 쓴다.
  function readGuide(page, packed) {
    const { width, labels, regions, cells } = page;
    const numberOf = new Uint8Array(regions.length || 1);
    const points = packed.flatMap(([, , text], index) => Array.from({ length: text.length / POINT_LENGTH }, (_, at) => {
      const read = (from) => parseInt(text.slice(at * POINT_LENGTH + from, at * POINT_LENGTH + from + 2), 36);
      return { x: read(0), y: read(2), number: index + 1 };
    }));
    points.forEach(({ x, y, number }) => { numberOf[labels[y * width + x]] = number; });
    numberOf[0] = 0;
    cells.filter((cell) => !numberOf[cell.label]).forEach((cell) => {
      const x = (cell.minX + cell.maxX) / 2;
      const y = (cell.minY + cell.maxY) / 2;
      const far = (point) => (point.x - x) ** 2 + (point.y - y) ** 2;
      numberOf[cell.label] = points.reduce((best, point) => far(point) < far(best) ? point : best).number;
    });
    return { colors: packed.map(([c, name]) => ({ c, name })), numberOf };
  }

  // 칸마다 그 자리의 사진 색을 평균 낸다. photo 는 도안과 비율이 같은 작은 그림의 { data, width, height }
  function averageCells({ width, height, labels, cells }, photo) {
    const order = new Map(cells.map((cell, index) => [cell.label, index]));
    const sums = cells.map(() => [0, 0, 0, 0]);
    for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
      const sum = sums[order.get(labels[y * width + x])];
      if (!sum) continue;
      const at = ((y * photo.height / height | 0) * photo.width + (x * photo.width / width | 0)) * 4;
      sum[0] += photo.data[at];
      sum[1] += photo.data[at + 1];
      sum[2] += photo.data[at + 2];
      sum[3] += 1;
    }
    return sums.map(([r, g, b, count]) => [r, g, b].map((value) => value / Math.max(1, count)));
  }

  function brighten(color) {
    const light = lightness(color);
    const lifted = PHOTO_LIFT + light * (1 - PHOTO_LIFT / 255);
    return color.map((value) => Math.max(0, Math.min(255, lifted + (value - light) * PHOTO_VIVID)));
  }

  function findName(color) {
    const all = [...window.PALETTE, ...window.COLOR_SETS.flatMap((set) => set.colors)];
    return all.reduce((best, item) => {
      const gap = distance(color, channels(item.c));
      return gap < best.gap ? { gap, name: item.name } : best;
    }, { gap: Infinity, name: "" }).name;
  }

  // 닮은 색부터 하나로 합쳐 번호를 매긴다. 넓은 칸의 색일수록 크게 친다.
  function guideFromPhoto(page, photo) {
    const { cells } = page;
    let groups = averageCells(page, photo).map((color, index) => ({ color: brighten(color), weight: Math.sqrt(cells[index].size), members: [index] }));
    for (;;) {
      let best = null;
      groups.forEach((a, i) => groups.slice(i + 1).forEach((b) => {
        const gap = distance(a.color, b.color);
        const cost = gap * gap * Math.min(a.weight, b.weight);
        if ((groups.length > PHOTO_COLORS || gap < PHOTO_GAP) && (!best || cost < best.cost)) best = { a, b, cost };
      }));
      if (!best) break;
      const { a, b } = best;
      const weight = a.weight + b.weight;
      const joined = { color: a.color.map((value, i) => (value * a.weight + b.color[i] * b.weight) / weight), weight, members: [...a.members, ...b.members] };
      groups = [...groups.filter((group) => group !== a && group !== b), joined];
    }
    groups.sort((a, b) => lightness(b.color) - lightness(a.color));
    const numberOf = new Uint8Array(page.regions.length || 1);
    groups.forEach(({ members }, index) => members.forEach((at) => { numberOf[cells[at].label] = index + 1; }));
    return { colors: groups.map(({ color }) => ({ c: toHex(color), name: findName(color) })), numberOf };
  }

  // 칸마다 가장 많이 쓰인 색
  function commonColors({ width, height, labels, regions, cells }, plan) {
    const counts = regions.map((region) => region && new Map());
    for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) {
      const count = counts[labels[y * width + x]];
      if (!count) continue;
      const at = ((y * plan.height / height | 0) * plan.width + (x * plan.width / width | 0)) * 4;
      const color = plan.data[at] << 16 | plan.data[at + 1] << 8 | plan.data[at + 2];
      count.set(color, (count.get(color) || 0) + 1);
    }
    return cells.map(({ label }) => {
      const [[color]] = [...counts[label], [WHITE, 0]].sort((a, b) => b[1] - a[1]);
      return toHex([color >> 16, color >> 8 & 255, color & 255]);
    });
  }

  // 칸마다 한 가지 색으로 칠해 둔 그림이면 그 색을 그대로 쓴다. 거의 흰 색은 칠해도 티가 덜 나므로 맨 뒤 번호로 보낸다.
  function guideFromPlan(page, plan) {
    const found = commonColors(page, plan);
    const light = (color) => lightness(channels(color));
    const colors = [...new Set(found)].sort((a, b) => (light(a) > PALE) - (light(b) > PALE) || light(b) - light(a));
    const numberOf = new Uint8Array(page.regions.length || 1);
    page.cells.forEach(({ label }, index) => { numberOf[label] = colors.indexOf(found[index]) + 1; });
    return { colors: colors.map((c) => ({ c, name: findName(channels(c)) })), numberOf };
  }

  async function readPhoto(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  }

  // 같은 도안을 여러 곳에서 부르므로 읽은 것은 기억해 둔다. 실패하면 다음에 다시 읽는다.
  const sources = new Map();
  function readSource(art) {
    if (!sources.has(art.id)) {
      const source = art.isOwn ? readPhoto(art.planSrc || art.photoSrc) : fetchColors(art);
      sources.set(art.id, source);
      source.catch(() => sources.delete(art.id));
    }
    return sources.get(art.id);
  }

  // 정해 둔 색이 없는 도안이면 null
  async function load(art) {
    if (!canGuide(art)) return null;
    const [page, source] = await Promise.all([window.ArtworkAssets.loadPaintPage(art), readSource(art)]);
    if (!page.guide) page.guide = !art.isOwn ? readGuide(page, source) : art.planSrc ? guideFromPlan(page, source) : guideFromPhoto(page, source);
    return page.guide;
  }

  // 정해 둔 색으로 모두 칠한 기록. 번호 순서대로 조금씩 나눠 돌려주어, 차례로 칠해지는 모습을 보여 줄 수 있다.
  function paintAll(page, { colors, numberOf }, medium) {
    const far = (cell) => Math.hypot((cell.minX + cell.maxX) / 2 - page.width / 2, (cell.minY + cell.maxY) / 2 - page.height / 2);
    const cells = [...page.cells].sort((a, b) => numberOf[a.label] - numberOf[b.label] || far(a) - far(b));
    const size = Math.ceil(cells.length / PAINT_STEPS);
    const fills = cells.flatMap((cell) => {
      const point = window.PaintPage.findInside(page, cell);
      if (!point) return [];
      const fill = { ...point, color: colors[numberOf[cell.label] - 1].c, v: window.PaintEngine.LATEST };
      return [medium === "marker" ? fill : { ...fill, m: medium }];
    });
    return Array.from({ length: Math.ceil(fills.length / size) }, (_, index) => fills.slice(index * size, (index + 1) * size));
  }

  window.ColorGuide = { nameOf: (hex) => findName(channels(hex)), canGuide, load, readGuide, guideFromPhoto, guideFromPlan, paintAll };
})();
