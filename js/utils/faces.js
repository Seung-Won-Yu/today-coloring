// 사진 속 얼굴을 색칠하기 좋게 다듬는다. 주름과 그늘이 낱낱이 칸이 되면 얼굴이 험해 보이므로
//   피부는 통째로 한 칸으로 비우고, 입술과 이, 수염, 선글라스처럼 색이 다른 것만 제 칸을 주고,
//   눈썹, 눈, 콧방울, 입은 펜 선으로 그린다. 볼과 이마에는 선을 긋지 않는다.
// 얼굴과 눈코입의 자리는 face-finder.js 가 찾는다. 화면(DOM)을 모르는 순수 계산이다.
(function(root) {
  // face-finder.js 가 짚는 35점의 번호 (왼쪽은 그림의 왼쪽)
  const EYES = [{ out: 0, in: 1, top: 2, low: 3, brow: [8, 9, 10] }, { out: 5, in: 4, top: 6, low: 7, brow: [11, 12, 13] }];
  const PUPILS = [29, 30];
  const NOSE = { tip: 15, wings: [16, 17] };
  const LIPS = [18, 31, 20, 32, 19, 34, 23, 33];
  const MOUTH = [...LIPS, 21, 22];
  const FACE = { chin: 24, jaws: [25, 26], cheeks: [27, 28] };

  // 아래의 길이와 넓이는 두 눈 사이의 거리를 1로 친다. (u, v) 는 두 눈의 가운데가 원점이고 아래로 갈수록 v 가 크다.
  // 확실히 얼굴인 안쪽과 확실히 얼굴이 아닌 바깥 (윤곽을 줄이고 키운 비율), 머리카락이 가릴 수 있는 이마의 끝
  const RIM = { inner: 0.76, outer: 1.24, brow: 0.08, top: -1.8 };
  // 살빛에서 이만큼 벗어나면 살이 아니다. 밝기는 그늘 때문에 덜 따진다.
  const SKIN = { light: 0.62, chroma: 1.8, same: 0.055, other: 0.13, lens: 0.8 };
  // 경계를 다툴 때 색이 뛰는 자리(edge)와 맞지 않는 색(color)을 지나는 값
  const TOLL = { edge: 7, step: 0.09, color: 26 };
  // 제 칸을 줄 것들의 가장 작은 넓이
  const LEAST = { beard: 0.42, lens: 0.2, lips: 0.03, gape: 0.02 };
  // 이목구비를 그릴 때 얼굴 둘레로 더 오려 낼 폭과, 밝기를 읽기 전에 흐리는 정도
  const CROP = { away: 0.3, blur: 0.0135 };
  // 얼굴답지 않은 데마다 올리는 문턱. 얼굴 없는 사진 598장과 얼굴 287개를 견주어 정했다.
  //   hue 살빛의 색상각, dark 살빛의 밝기, gray 색이 없다고 볼 짙기, small 가장 큰 얼굴에 견준 크기
  //   eye 눈동자가 살보다 어두운 만큼, cheek 볼의 얼룩, plain 고른 살의 비율 ([의심하기 시작하는 값, 폭, 올릴 점수])
  const DOUBT = { base: 9, hue: [20, 74], dark: 0.4, gray: 0.012, small: 0.42, eye: [0.16, 0.1, 10], cheek: [0.07, 0.05, 3], plain: [0.55, 0.2, 4] };
  // 칸이 되지 못할 만큼 작은 입을 긋는 선의 굵기 (반 너비)
  const STROKE = { mouth: 0.022, lip: 0.012 };
  // 도안의 살빛은 조금 밝고 맑게 칠해야 곱다. 입술은 살빛을 섞어(lips) 립스틱처럼 뜨지 않게 한다.
  const TINT = { light: 0.03, chroma: 0.86, lips: 0.45 };
  // 얼굴 밖의 살(목, 팔, 손)에서 그늘을 줄이는 만큼과, 같은 살빛으로 볼 색의 차이
  const CALM = { pull: 0.62, same: 0.02, fade: 0.032, light: 0.36 };

  const clamp = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const middleOf = (points) => [0, 1].map((k) => points.reduce((sum, point) => sum + point[k], 0) / points.length);
  const scaleFrom = (points, center, size) => points.map((point) => mix(center, point, size));

  // 점들을 지나는 부드러운 고리
  function smoothLoop(points, steps = 8) {
    const n = points.length;
    return points.flatMap((p1, i) => {
      const [p0, p2, p3] = [points[(i + n - 1) % n], points[(i + 1) % n], points[(i + 2) % n]];
      return Array.from({ length: steps }, (_, k) => {
        const t = k / steps;
        return [0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t));
      });
    });
  }

  function fillPolygon(points, w, h) {
    const mask = new Uint8Array(w * h);
    const [top, bottom] = [Math.max(0, Math.floor(Math.min(...points.map((p) => p[1])))), Math.min(h - 1, Math.ceil(Math.max(...points.map((p) => p[1]))))];
    for (let y = top; y <= bottom; y++) {
      const cuts = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length];
        if (y1 <= y !== y2 <= y) cuts.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
      });
      cuts.sort((p, q) => p - q);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.max(0, Math.ceil(cuts[k])); x <= Math.min(w - 1, cuts[k + 1]); x++) mask[y * w + x] = 1;
    }
    return mask;
  }

  // 안쪽 씨(1)와 바깥 씨(2)가 이웃으로 번져 나가다 먼저 닿은 쪽이 그 점을 갖는다. 0은 다툴 자리, 나머지는 건드리지 않는다.
  // 색이 뛰는 자리에서 느려지므로 뚜렷한 윤곽이 있으면 거기서, 없으면 두 씨의 한가운데서 만난다.
  function compete(seeds, tollOf, w, h) {
    const owner = Uint8Array.from(seeds, (value) => value === 1 || value === 2 ? value : 0);
    const best = new Float64Array(seeds.length).fill(Infinity);
    const SLOT = 0.5;
    const slots = [];
    const push = (pos, side, cost) => {
      if (cost >= best[pos]) return;
      best[pos] = cost;
      const slot = Math.floor(cost / SLOT);
      (slots[slot] = slots[slot] || []).push(pos, side, cost);
    };
    const visit = (pos, side, cost) => {
      const x = pos % w;
      for (const to of [x > 0 ? pos - 1 : -1, x < w - 1 ? pos + 1 : -1, pos - w, pos + w < seeds.length ? pos + w : -1]) if (to >= 0 && seeds[to] === 0 && !owner[to]) push(to, side, cost + tollOf(to, side));
    };
    seeds.forEach((value, pos) => { if (value === 1 || value === 2) visit(pos, value, 0); });
    for (let slot = 0; slot < slots.length; slot++) for (let k = 0; slots[slot] && k < slots[slot].length; k += 3) {
      const [pos, side, cost] = slots[slot].slice(k, k + 3);
      if (owner[pos] || cost > best[pos]) continue;
      owner[pos] = side;
      visit(pos, side, cost);
    }
    return owner.map((value) => value === 1 ? 1 : 0);
  }

  // 둘레에서 많은 쪽을 따라 테두리를 둥글린다.
  function soften(mask, w, h, r, passes) {
    let current = mask;
    for (let pass = 0; pass < passes; pass++) {
      const sums = new Int32Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += current[y * w + x]; sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1] + row; }
      current = current.map((_, i) => {
        const [x, y] = [i % w, Math.floor(i / w)];
        const [l, t, right, bottom] = [Math.max(0, x - r), Math.max(0, y - r), Math.min(w, x + r + 1), Math.min(h, y + r + 1)];
        return (sums[bottom * (w + 1) + right] - sums[t * (w + 1) + right] - sums[bottom * (w + 1) + l] + sums[t * (w + 1) + l]) * 2 > (right - l) * (bottom - t) ? 1 : 0;
      });
    }
    return current;
  }

  // 이어진 덩이 가운데 least 보다 큰 것만 남긴다.
  function keepLarge(mask, w, h, least) {
    const seen = new Uint8Array(mask.length);
    const output = new Uint8Array(mask.length);
    mask.forEach((value, start) => {
      if (!value || seen[start]) return;
      const members = [start];
      seen[start] = 1;
      for (const pos of members) for (const to of [pos % w > 0 ? pos - 1 : -1, pos % w < w - 1 ? pos + 1 : -1, pos - w, pos + w]) if (to >= 0 && to < mask.length && mask[to] && !seen[to]) { seen[to] = 1; members.push(to); }
      if (members.length >= least) members.forEach((pos) => { output[pos] = 1; });
    });
    return output;
  }

  // ── 살빛 ──

  // 얼굴의 살빛은 자리에 따라 서서히 밝아지고 어두워진다. 값 = c0 + c1·u + c2·v 로 맞춘다.
  // 눈썹이나 콧수염처럼 벗어난 점은 빼 가며 되풀이한다.
  function fitSkin(planes, spots) {
    const median = (list) => Float32Array.from(list).sort()[list.length >> 1];
    const start = planes.map((plane) => median(spots.map(({ pos }) => plane[pos])));
    let model = start.map((value) => [value, 0, 0]);
    for (const reach of [0.16, 0.12, 0.09]) {
      const kept = spots.filter(({ pos, u, v }) => distance(planes, pos, model, u, v) < reach);
      if (kept.length < 40) break;
      model = planes.map((plane) => {
        const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
        kept.forEach(({ pos, u, v }) => [1, u, v].forEach((p, i, row) => { row.forEach((q, j) => { m[i][j] += p * q; }); m[i][3] += p * plane[pos]; }));
        // 기울기는 조금 눌러 얼굴 밖까지 크게 뻗지 않게 한다.
        m[1][1] += kept.length * 0.05;
        m[2][2] += kept.length * 0.05;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) { const k = m[j][i] / m[i][i]; for (let c = i; c < 4; c++) m[j][c] -= k * m[i][c]; }
        return m.map((row, i) => row[3] / row[i]);
      });
    }
    return model;
  }
  function distance(planes, pos, model, u, v) {
    const [L, A, B] = model.map(([c0, c1, c2], k) => planes[k][pos] - c0 - c1 * u - c2 * v);
    return Math.hypot(L * SKIN.light, A * SKIN.chroma, B * SKIN.chroma);
  }

  // ── 얼굴 하나 ──

  const inOval = (u, v, [cu, cv], ru, rv) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2;
  // 눈썹과 눈, 콧방울, 입의 자리에서 1이고 멀어지면 0이 된다. 살빛을 읽을 때 피할 자리다.
  function createZone(marks) {
    const ovals = [];
    EYES.forEach((eye) => {
      const [out, inner] = [marks[eye.out], marks[eye.in]];
      ovals.push([middleOf([out, inner, marks[eye.top], marks[eye.low]]), Math.max(0.24, Math.abs(out[0] - inner[0]) * 0.5) + 0.13, 0.21]);
      eye.brow.forEach((index) => ovals.push([marks[index], 0.17, 0.13]));
    });
    ovals.push([mix(marks[NOSE.tip], middleOf(NOSE.wings.map((index) => marks[index])), 0.9), Math.max(0.2, Math.abs(marks[NOSE.wings[1]][0] - marks[NOSE.wings[0]][0]) * 0.5) + 0.1, 0.15]);
    const lips = LIPS.map((index) => marks[index]);
    const [left, right, top, low] = [lips[0], lips[4], lips[2], lips[6]];
    ovals.push([middleOf(lips), (right[0] - left[0]) / 2 + 0.12, Math.max(0.12, (low[1] - top[1]) / 2 + 0.07)]);
    return (u, v) => {
      let best = 9;
      for (const [center, ru, rv] of ovals) best = Math.min(best, inOval(u, v, center, ru, rv));
      return clamp((1.35 - best) / 0.6);
    };
  }

  // 얼굴의 윤곽을 그리는 점들 (u, v)
  function listOutline(marks) {
    const [chin, jaws, cheeks] = [marks[FACE.chin], FACE.jaws.map((i) => marks[i]), FACE.cheeks.map((i) => marks[i])];
    const middle = (cheeks[0][0] + cheeks[1][0]) / 2;
    const side = (k) => {
      const at = (share, v) => [middle + (cheeks[k][0] - middle) * share, v];
      return [at(0.6, -1.22), at(0.88, -0.86), at(0.99, -0.4), cheeks[k], mix(cheeks[k], jaws[k], 0.55), jaws[k], [jaws[k][0] * 0.66 + chin[0] * 0.34, jaws[k][1] + (chin[1] - jaws[k][1]) * 0.7]];
    };
    return [[middle, -1.32], ...side(1), chin, ...side(0).reverse()];
  }

  // 얼굴 하나의 자리를 칸으로 나눈다. planes 는 경계가 또렷한 그림(OKLab, w×h), pose 와 points 는 격자의 자리
  // 돌려주는 것: { skin 피부 전체, parts [{ kind, mask }] 그 안에서 따로 칠할 것, model 살빛 }
  function shapeFace({ pose, points }, planes, edges, w, h, least) {
    const { place, unplace } = root.FaceFinder;
    const unit = Math.hypot(pose.a, pose.b);
    const marks = points.map((point) => unplace(pose, point));
    const toGrid = (list) => list.map((point) => place(pose, point));
    const outline = smoothLoop(listOutline(marks));
    const center = [marks[FACE.chin][0] * 0.4, 0.4];
    const brow = Math.min(...EYES.flatMap((eye) => eye.brow.map((index) => marks[index][1]))) - RIM.brow;
    const inner = fillPolygon(toGrid(scaleFrom(outline, center, RIM.inner).map(([u, v]) => [u, Math.max(brow, v)])), w, h);
    const outer = fillPolygon(toGrid(scaleFrom(outline, center, RIM.outer).map(([u, v]) => [u, v < -0.9 ? v + (RIM.top + 1.62) * clamp((-0.9 - v) / 0.5) : v])), w, h);
    const zone = createZone(marks);
    const spots = [];
    const seeds = inner.map((value, pos) => {
      if (value && pos % 2 === 0) { const [u, v] = unplace(pose, [pos % w, Math.floor(pos / w)]); if (zone(u, v) === 0) spots.push({ pos, u, v }); }
      return value ? 1 : outer[pos] ? 0 : 2;
    });
    if (spots.length < 60) return null;
    const model = fitSkin(planes, spots);
    const away = new Float32Array(w * h);
    outer.forEach((value, pos) => { if (value) away[pos] = distance(planes, pos, model, ...unplace(pose, [pos % w, Math.floor(pos / w)])); });
    // 목은 얼굴과 색이 같아 색으로는 가를 수 없다. 턱 아래에서는 바깥도 쉽게 지나가게 한다.
    const toll = (pos, side) => {
      const strange = side === 1 ? clamp((away[pos] - SKIN.same) / (SKIN.other - SKIN.same)) : clamp(1 - away[pos] / SKIN.same) * 0.5 * clamp((1.15 - unplace(pose, [pos % w, Math.floor(pos / w)])[1]) / 0.5);
      return 1 + TOLL.edge * clamp(edges[pos] / TOLL.step) + TOLL.color * strange;
    };
    const skin = soften(compete(seeds, toll, w, h), w, h, 2, 2);
    const parts = [];
    const area = (size) => size * unit * unit;
    const add = (kind, mask, size) => {
      const kept = keepLarge(mask, w, h, Math.max(least, area(size)));
      if (kept.some(Boolean)) parts.push({ kind, mask: kept });
    };
    const atFace = (pick) => soften(Uint8Array.from(skin, (value, pos) => value && pick(pos, ...unplace(pose, [pos % w, Math.floor(pos / w)])) ? 1 : 0), w, h, Math.max(1, Math.round(unit * 0.03)), 2);
    // 선글라스는 눈보다 훨씬 넓게 어둡거나 색이 다르다. 두 눈의 둘레가 거의 다 덮였을 때만 그렇게 본다. 아니면 그늘이다.
    const covered = EYES.map((eye) => {
      const [cu, cv] = mix(marks[eye.out], marks[eye.in], 0.5);
      const spots = Array.from({ length: 300 }, (_, i) => place(pose, [cu + Math.cos(i * 2.4) * Math.sqrt(i / 300) * 0.33, cv + 0.05 + Math.sin(i * 2.4) * Math.sqrt(i / 300) * 0.24]).map(Math.round)).filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h);
      return spots.filter(([x, y]) => away[y * w + x] > SKIN.other).length / Math.max(1, spots.length);
    });
    if (Math.min(...covered) > SKIN.lens) add("lens", atFace((pos, u, v) => v > -0.45 && v < 0.5 && Math.abs(u) < 1.1 && away[pos] > SKIN.other), LEAST.lens);
    const mouth = root.Mouth.fit(MOUTH.map((index) => marks[index]), (u, v) => {
      const [x, y] = place(pose, [u, v]).map(Math.round);
      return x >= 0 && y >= 0 && x < w && y < h ? planes.map((plane) => plane[y * w + x]) : null;
    }, (u, v) => model.map(([c0, c1, c2]) => c0 + c1 * u + c2 * v));
    const lips = LIPS.map((index) => marks[index]);
    const [mouthAt, mouthWide, mouthTall] = [middleOf(lips), (lips[4][0] - lips[0][0]) / 2 + 0.1, (lips[6][1] - lips[2][1]) / 2 + 0.06];
    add("beard", atFace((pos, u, v) => v > 0.55 && away[pos] > SKIN.other * 0.85 && planes[0][pos] < model[0][0] + model[0][1] * u + model[0][2] * v && inOval(u, v, mouthAt, mouthWide, mouthTall) > 1), LEAST.beard);
    const inFace = (outline) => fillPolygon(toGrid(outline), w, h).map((value, pos) => value && skin[pos]);
    add("lips", inFace(mouth.lips), LEAST.lips);
    if (mouth.gape) add(mouth.isTeeth ? "teeth" : "throat", inFace(mouth.gape), LEAST.gape);
    return { skin, parts, model, away, marks, mouth, unit };
  }

  // 얼굴이 차지한 자리를 도안 크기로 오려 낸다.
  function cropFace(light, width, height, { skin, unit }, w, h) {
    const scale = width / w;
    const size = unit * scale;
    let [left, right, top, bottom] = [w, 0, h, 0];
    skin.forEach((value, pos) => { if (value) { const [x, y] = [pos % w, Math.floor(pos / w)]; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); } });
    const pad = Math.ceil(size * CROP.away) + 4;
    const [x0, y0] = [Math.max(0, Math.floor(left * scale) - pad), Math.max(0, Math.floor(top * scale) - pad)];
    const [cw, ch] = [Math.min(width, Math.ceil((right + 1) * scale) + pad) - x0, Math.min(height, Math.ceil((bottom + 1) * scale) + pad) - y0];
    const crop = new Float32Array(cw * ch);
    for (let y = 0, i = 0; y < ch; y++) for (let x = 0; x < cw; x++, i++) crop[i] = light[(y + y0) * width + x + x0];
    return { x0, y0, cw, ch, crop, scale, size, cellOf: (i) => Math.min(h - 1, Math.floor((Math.floor(i / cw) + y0) / scale)) * w + Math.min(w - 1, Math.floor((i % cw + x0) / scale)) };
  }

  // 얼굴의 이목구비를 도안 크기 그대로 그려 field 의 얼굴 자리에 세기를 적는다. 0보다 크면 먹이다 (pen.js 와 같다).
  // 돌려주는 것: 먹으로 둘러싸인 작은 자리에 칠할 색 [{ mask (w×h), color }]
  function drawFeatures(field, light, color, width, height, face, w, h) {
    const { Pen, FaceFinder, Features } = root;
    const { skin, parts, pose, marks, mouth } = face;
    const { x0, y0, cw, ch, crop, scale, size, cellOf } = cropFace(light, width, height, face, w, h);
    const lines = new Float32Array(cw * ch).fill(-1);
    const pad = Features.createPad({
      field: lines, w: cw, h: ch, size,
      light: Pen.blur(crop, cw, ch, Math.max(0.75, size * CROP.blur)),
      toPage: (point) => { const [x, y] = FaceFinder.place(pose, point); return [x * scale - x0, y * scale - y0]; },
      toFace: ([x, y]) => FaceFinder.unplace(pose, [(x + x0) / scale, (y + y0) / scale])
    });
    const has = (kind) => parts.some((part) => part.kind === kind);
    if (!mouth.gape || !has("teeth") && !has("throat")) pad.stroke(mouth.line, (t) => STROKE.mouth * (0.45 + 0.55 * Math.sin(Math.PI * t)));
    if (!has("lips")) pad.stroke(mouth.lips.slice(36, 49), (t) => STROKE.lip * Math.sin(Math.PI * t));
    const point = (index) => marks[index];
    // 살빛의 밝기는 사진에서 바로 잰다. planes 의 밝기는 펴 놓은 것이라 다르다.
    const bare = [];
    crop.forEach((value, i) => { if (i % 7 === 0 && face.away[cellOf(i)] < SKIN.same && skin[cellOf(i)]) bare.push(value); });
    const plain = bare.sort((p, q) => p - q)[bare.length >> 1] || 0.7;
    const irisColor = (center, radius) => {
      const sum = [0, 0, 0, 0];
      for (let k = 0; k < 24; k++) {
        const [x, y] = FaceFinder.place(pose, [center[0] + Math.cos(k / 12 * Math.PI) * radius * 0.7, center[1] + Math.abs(Math.sin(k / 12 * Math.PI)) * radius * 0.6]).map(Math.round);
        if (x >= 0 && y >= 0 && x < w && y < h) { color.forEach((plane, i) => { sum[i] += plane[y * w + x]; }); sum[3]++; }
      }
      const [L, A, B] = sum.slice(0, 3).map((value) => value / Math.max(1, sum[3]));
      return [Math.min(0.62, Math.max(0.42, L)), A, B];
    };
    const touches = Features.draw(pad, {
      eyes: EYES.map((eye, k) => ({ out: point(eye.out), inner: point(eye.in), pupil: point(PUPILS[k]), brow: (k ? [...eye.brow].reverse() : eye.brow).map(point) })),
      nose: { tip: point(NOSE.tip), wings: NOSE.wings.map(point) },
      cheeks: FACE.cheeks.map(point),
      isSmiling: Boolean(mouth.gape) || mouth.shape.bend > 0.04,
      hasLens: has("lens")
    }, () => plain, irisColor);
    lines.forEach((value, i) => { if (skin[cellOf(i)]) field[(Math.floor(i / cw) + y0) * width + i % cw + x0] = value; });
    return touches.map(({ outline, color: tint }) => ({ mask: fillPolygon(outline.map((spot) => FaceFinder.place(pose, spot)), w, h).map((value, pos) => value && skin[pos]), color: tint }));
  }

  // 이웃 점과의 색 차이
  const readEdges = (planes, w, h) => Float32Array.from({ length: w * h }, (_, pos) => {
    const [x, y] = [pos % w, Math.floor(pos / w)];
    const [l, r, t, b] = [x > 0 ? pos - 1 : pos, x < w - 1 ? pos + 1 : pos, y > 0 ? pos - w : pos, y < h - 1 ? pos + w : pos];
    let sum = 0;
    planes.forEach((plane, k) => { const weight = k ? 1.6 : 1; sum += weight * weight * ((plane[r] - plane[l]) ** 2 + (plane[b] - plane[t]) ** 2); });
    return Math.sqrt(sum) / 2;
  });

  // 얼굴과 같은 살빛인 목, 팔, 손의 그늘을 옅게 한다. 칸으로 갈라지지 않게 하려는 것이라 면을 나눌 그림(planes)에만 쓴다.
  function calmSkin(planes, faces, w, h) {
    faces.forEach(({ model }) => {
      const [L, A, B] = model.map(([value]) => value);
      for (let pos = 0; pos < w * h; pos++) {
        const same = clamp(1 - (Math.hypot(planes[1][pos] - A, planes[2][pos] - B) - CALM.same) / CALM.fade) * clamp((CALM.light - Math.abs(planes[0][pos] - L)) / 0.1);
        if (same === 0) continue;
        [L, A, B].forEach((value, k) => { planes[k][pos] += (value - planes[k][pos]) * same * CALM.pull; });
      }
    });
  }

  // 얼굴 무늬가 우연히 나온 옷이나 나뭇잎, 벽을 거르는 문턱. 얼굴답지 않을수록 점수가 더 높아야 얼굴로 친다.
  function readDoubt({ model, unit, marks, pose, skin, away }, [light], w, h, largest, isGray) {
    const { place, unplace } = root.FaceFinder;
    const [L, A, B] = model.map(([value]) => value);
    const hue = Math.atan2(B, A) / Math.PI * 180;
    const readAround = ([u, v], stepU, stepV) => {
      const values = [];
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const [x, y] = place(pose, [u + i * stepU, v + j * stepV]).map(Math.round);
        if (x >= 0 && y >= 0 && x < w && y < h) values.push(light[y * w + x]);
      }
      return values;
    };
    const spreadOf = (values) => {
      const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
      return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length));
    };
    const [c0, c1, c2] = model[0];
    const eye = Math.min(...PUPILS.map((index) => c0 + c1 * marks[index][0] + c2 * marks[index][1] - Math.min(...readAround(marks[index], 0.05, 0.04))));
    const cheek = Math.max(...[-0.55, 0.55].map((u) => spreadOf(readAround([u, 0.55], 0.07, 0.06))));
    let [count, good] = [0, 0];
    skin.forEach((value, pos) => {
      if (!value) return;
      const [u, v] = unplace(pose, [pos % w, Math.floor(pos / w)]);
      if (v < 0.3 || Math.abs(u) > 0.75 || v > 1 && Math.abs(u) < 0.5) return;
      count++;
      if (away[pos] < SKIN.same) good++;
    });
    const raise = ([, width, most], lack) => most * clamp(lack / width);
    return DOUBT.base + (unit < largest * DOUBT.small ? 4 : 0) + (L < DOUBT.dark ? 9 : 0)
      + (!isGray && (Math.hypot(A, B) < DOUBT.gray || hue < DOUBT.hue[0] || hue > DOUBT.hue[1]) ? 13 : 0)
      + raise(DOUBT.eye, DOUBT.eye[0] - eye) + raise(DOUBT.cheek, cheek - DOUBT.cheek[0]) + raise(DOUBT.plain, DOUBT.plain[0] - good / Math.max(1, count));
  }
  const readChroma = ([, A, B]) => A.reduce((sum, value, i) => sum + Math.hypot(value, B[i]), 0) / A.length;

  // 사진에서 얼굴을 찾아 칸과 펜 선을 정한다.
  //   color   칠할 색을 읽을 그림 (OKLab, w×h)
  //   near    경계가 또렷한 그림, flat  면을 나눌 그림. 얼굴 자리를 고르게 고쳐 놓는다.
  //   least   가장 작은 칸 (격자의 px)
  //   wanted  사람이 짚은 얼굴의 자리 [{ x, y, size }] (0~1). 거기서 찾지 못한 것은 뺀다. 비우면 알아서 찾는다.
  // 돌려주는 것
  //   parts   점마다 몇 번째 칸인지 (0은 얼굴이 아님), colors  그 칸들의 색
  //   lines   이목구비의 세기 (사진 크기) 또는 null
  //   spots   얼굴의 자리 [{ x, y, size }]
  //   soft    입처럼 가는 선으로 두를 칸의 번호
  //   touches 눈동자처럼 먹으로 둘러싸인 작은 자리의 색 [{ mask, color }]
  function readFaces({ rgba, width, height }, { color, near, flat, tone }, w, h, { least, wanted }) {
    const { FaceFinder } = root;
    const light = Float32Array.from({ length: width * height }, (_, i) => Math.cbrt((rgba[i * 4] * 0.299 + rgba[i * 4 + 1] * 0.587 + rgba[i * 4 + 2] * 0.114) / 255));
    const scale = w / width;
    const toGrid = ({ pose, points, score }) => ({ score, pose: { a: pose.a * scale, b: pose.b * scale, x: pose.x * scale, y: pose.y * scale }, points: points.map(([x, y]) => [x * scale, y * scale]) });
    const spotOf = ({ pose }) => { const [x, y] = FaceFinder.place(pose, [0, FaceFinder.DROP]); return { x: x / width, y: y / height, size: Math.hypot(pose.a, pose.b) * FaceFinder.SIDE / width }; };
    const found = wanted ? wanted.map((spot) => FaceFinder.findAt(light, width, height, { x: spot.x * width, y: spot.y * height, size: spot.size && spot.size * width })).filter(Boolean) : FaceFinder.find(light, width, height);
    const edges = found.length > 0 ? readEdges(near, w, h) : null;
    const largest = Math.max(...found.map(({ pose }) => Math.hypot(pose.a, pose.b)));
    const isGray = readChroma(color) < DOUBT.gray;
    const faces = found.map((face) => ({ ...toGrid(face), spot: spotOf(face) })).flatMap((face) => {
      const made = shapeFace(face, near, edges, w, h, least);
      return made && (wanted || face.score > readDoubt({ ...face, ...made }, near, w, h, largest * scale, isGray)) ? [{ ...face, ...made }] : [];
    });
    const [parts, colors, touches, soft] = [new Int32Array(w * h), [], [], new Set()];
    const lines = faces.length > 0 ? new Float32Array(width * height).fill(-1) : null;
    calmSkin(flat, faces, w, h);
    faces.forEach((face) => {
      const { skin, away } = face;
      const paint = (mask, isUsed, adjust) => {
        const sum = [0, 0, 0, 0];
        mask.forEach((value, pos) => { if (value && isUsed(pos)) { color.forEach((plane, k) => { sum[k] += plane[pos]; }); sum[3]++; } });
        colors.push(adjust(sum.slice(0, 3).map((value) => value / Math.max(1, sum[3]))));
        mask.forEach((value, pos) => { if (value) parts[pos] = colors.length; });
      };
      // 살빛의 밝기는 펴 놓은 그림과 원래 사진의 가운데로 한다. 어두운 사진의 밝은 얼굴이 허옇게, 밝은 사진의 얼굴이 검게 뜨지 않는다.
      const bare = [...skin.keys()].filter((pos) => skin[pos] && away[pos] < SKIN.same);
      const plain = bare.reduce((sum, pos) => sum + tone[pos], 0) / Math.max(1, bare.length);
      paint(skin, (pos) => bare.length === 0 || away[pos] < SKIN.same, ([L, A, B]) => [Math.min(0.94, (L + (plain || L)) / 2 + TINT.light), A * TINT.chroma, B * TINT.chroma]);
      const [first, tint] = [colors.length, colors[colors.length - 1]];
      face.parts.forEach(({ kind, mask }) => paint(mask, (pos) => kind !== "lips" || !face.parts.some((other) => (other.kind === "teeth" || other.kind === "throat") && other.mask[pos]), kind === "teeth" ? () => [0.975, 0, 0.004] : kind === "lips" ? (lab) => lab.map((value, k) => value + (tint[k] - value) * TINT.lips) : (lab) => lab));
      face.parts.forEach(({ kind }, k) => { if (kind !== "lens" && kind !== "beard") soft.add(first + k + 1); });
      touches.push(...drawFeatures(lines, light, color, width, height, face, w, h));
    });
    parts.forEach((part, pos) => { if (part) [near, flat, color].forEach((planes) => planes.forEach((plane, k) => { plane[pos] = colors[part - 1][k]; })); });
    return { parts, colors, lines, spots: faces.map(({ spot }) => spot), touches, soft };
  }

  root.Faces = { readFaces, keepLarge };
})(typeof window === "undefined" ? self : window);
