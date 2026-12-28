// 사진 속 얼굴을 찾아 피부는 한 칸으로 비우고 이목구비는 펜 선으로 그린다.
// 화면(DOM)을 모르는 순수 계산이라 워커와 node 시험에서 그대로 돈다.
(function(root) {
  const within = ([from, to], value) => value >= from && value <= to;

  // 살빛의 빛깔(도)과 짙기. 밝은 피부부터 어두운 피부까지 빛깔은 비슷하고 밝기만 다르다.
  const SKIN = { hue: [28, 82], chroma: [0.025, 0.17], light: [0.34, 0.97] };
  // 얼굴로 볼 덩이의 크기(그림 넓이에 대한 비율)와 가로세로 비, 둘러싼 상자를 채운 만큼
  const FACE = { least: 0.012, most: 0.42, wide: [0.42, 1.4], full: 0.48, near: 0.17 };
  // 끊긴 자리를 메우는 폭
  const CLOSE = 13;
  // 눈이 있을 높이(얼굴 상자의 위에서부터)와, 그 자리의 먹이 왼쪽 오른쪽에 고르게 있다고 볼 비율
  const EYES = { from: 0.1, to: 0.55, balance: 0.35, least: 0.004, most: 0.2 };
  // 속이 꽉 찼는지 살펴볼 반지름과, 꽉 찼다고 볼 비율
  const CORE = 20;
  const CORE_FULL = 0.8;
  // 얼굴의 펜 선: 둘레보다 어두운 만큼을 부풀려(push) 살빛 밝기의 dark 배보다 어두워지면 먹으로 본다 (Winnemöller 2011).
  const PEN = { thin: 1.5, wide: 3.4, around: 16, push: 9, dark: 0.74, least: 34 };
  // 살빛은 조금 밝고 옅게 칠해야 곱다.
  const SKIN_TINT = { light: 0.03, chroma: 0.78 };

  // 가는 끈으로 이어진 옆 덩이를 떼어 낸다. 속이 꽉 찬 자리만 남겼다가 원래 테두리까지 되돌린다.
  function isolate(mask, w, h) {
    const row = w + 1;
    const sums = new Int32Array(row * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sums[(y + 1) * row + x + 1] = mask[y * w + x] + sums[y * row + x + 1] + sums[(y + 1) * row + x] - sums[y * row + x];
    const count = (x, y, r) => {
      const [l, t, right, bottom] = [Math.max(0, x - r), Math.max(0, y - r), Math.min(w, x + r + 1), Math.min(h, y + r + 1)];
      return (sums[bottom * row + right] - sums[t * row + right] - sums[bottom * row + l] + sums[t * row + l]) / ((right - l) * (bottom - t));
    };
    let core = Int32Array.from(mask, (value, i) => value && count(i % w, Math.floor(i / w), CORE) > CORE_FULL ? 1 : 0);
    for (let step = 0; step < CORE; step++) core = core.map((value, i) => value || mask[i] && (i % w > 0 && core[i - 1] || i % w < w - 1 && core[i + 1] || core[i - w] || core[i + w]) ? 1 : 0);
    return core;
  }

  // 주름과 그늘이 낱낱이 칸이 되면 얼굴이 험해 보인다. 얼굴로 보이는 살빛 덩이는 눈과 입까지 한 칸으로 비우고(calmFaces),
  // 이목구비는 가는 펜 선으로 그린다(drawFeatures). 돌려주는 것은 얼굴마다의 자리와 살빛
  function findFaces(planes, w, h) {
    const isSkin = Int32Array.from({ length: w * h }, (_, i) => {
      const [L, A, B] = planes.map((plane) => plane[i]);
      return within(SKIN.light, L) && within(SKIN.chroma, Math.hypot(A, B)) && within(SKIN.hue, Math.atan2(B, A) * 180 / Math.PI) ? 1 : 0;
    });
    const cores = isolate(isSkin, w, h);
    const { labels, count } = root.Regions.separate(cores, w, h, 40);
    const parts = Array.from({ length: count }, () => ({ size: 0, skin: 0, left: w, right: 0, top: h, bottom: 0, sum: [0, 0, 0] }));
    labels.forEach((label, i) => {
      const part = parts[label];
      const [x, y] = [i % w, Math.floor(i / w)];
      part.size++;
      part.skin += cores[i];
      [part.left, part.right, part.top, part.bottom] = [Math.min(part.left, x), Math.max(part.right, x), Math.min(part.top, y), Math.max(part.bottom, y)];
      for (let c = 0; c < 3; c++) part.sum[c] += planes[c][i];
    });
    parts.forEach((part) => {
      const [wide, tall] = [part.right - part.left + 1, part.bottom - part.top + 1];
      // 벽이나 마룻바닥은 그림 옆이나 위로 잘려 나가지만 얼굴은 대개 안에 담긴다.
      const isInside = part.left > 1 && part.right < w - 2 && part.top > 1;
      part.isFace = isInside && part.skin > part.size * 0.6 && part.size > w * h * FACE.least && part.size < w * h * FACE.most && within(FACE.wide, wide / tall) && part.size > wide * tall * FACE.full;
      const [L, A, B] = part.sum.map((value) => value / part.size);
      part.core = [L, A, B];
    });
    return parts.flatMap((part, label) => {
      if (!part.isFace) return [];
      const skin = fillHoles(isolate(Int32Array.from(labels, (own, i) => own === label && root.Regions.apart([planes[0][i], planes[1][i], planes[2][i]], part.core) < FACE.near ? 1 : 0), w, h), w, h);
      // 안경이나 눈썹에 끊겨 움푹 팬 자리까지 메워 눈이 얼굴 안에 들어오게 한다.
      const inside = fillHoles(root.Regions.grow(root.Regions.grow(skin, w, h, CLOSE, 1), w, h, CLOSE, 0), w, h);
      return [{ ...part, inside }];
    });
  }

  // 덩이에 완전히 둘러싸인 자리(눈과 입)까지 메운다.
  function fillHoles(mask, w, h) {
    const outside = new Uint8Array(w * h);
    const list = [];
    const visit = (i) => { if (!mask[i] && !outside[i]) { outside[i] = 1; list.push(i); } };
    for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (i % w > 0) visit(i - 1);
      if (i % w < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i + w < w * h) visit(i + w);
    }
    return outside.map((value) => 1 - value);
  }

  // 얼굴 자리를 그 자리의 평균 색 하나로 고르게 하고, 점마다 얼굴 안인지(1)를 돌려준다.
  function calmFaces(planes, w, h, list) {
    const faces = new Uint8Array(w * h);
    list.forEach(({ inside }) => {
      const mean = planes.map((plane) => {
        let [sum, size] = [0, 0];
        inside.forEach((value, i) => { if (value) { sum += plane[i]; size++; } });
        return sum / size;
      });
      inside.forEach((value, i) => {
        if (!value) return;
        faces[i] = 1;
        for (let c = 0; c < 3; c++) planes[c][i] = mean[c];
      });
    });
    return faces;
  }

  // 먹이 눈이 있을 자리에 양쪽으로 고르게 모여 있는지. 벽돌이나 나뭇결은 여기서 걸러진다.
  function hasEyes(features, width, height, { left, right, top, bottom }, w) {
    const scale = width / w;
    const [x0, x1, y0, y1] = [left, right, top + (bottom - top) * EYES.from, top + (bottom - top) * EYES.to].map((value) => Math.round(value * scale));
    const sides = [0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (features[y * width + x] > 0) sides[x < (x0 + x1) / 2 ? 0 : 1]++;
    const share = (sides[0] + sides[1]) / ((x1 - x0) * (y1 - y0));
    return within([EYES.least, EYES.most], share) && Math.min(...sides) / Math.max(...sides) > EYES.balance;
  }

  // 얼굴의 이목구비를 도안 크기 그대로 읽는다. faces 는 w×h 격자의 얼굴 자리.
  // 돌려주는 값은 점마다의 세기이고 0보다 크면 먹이다 (pen.js 와 같다).
  function drawFeatures({ rgba, width, height }, faces, w, h) {
    const { Pen } = root;
    const light = Float32Array.from({ length: width * height }, (_, i) => Math.cbrt((rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11) / 255));
    // 턱 밑이나 볼의 넓은 그늘까지 까맣게 칠하지 않게, 그 언저리의 밝기(around)에 맞춘다.
    const [thin, wide, around] = [PEN.thin, PEN.wide, PEN.around].map((sigma) => Pen.blur(light, width, height, sigma));
    const cells = root.Regions.mapCells(width, height, w, h);
    const isFace = (i) => faces[cells[i]];
    let [sum, size] = [0, 0];
    light.forEach((value, i) => { if (isFace(i)) { sum += value; size++; } });
    const skin = sum / size;
    const field = thin.map((value, i) => isFace(i) ? Math.min(skin, around[i]) * PEN.dark - value + PEN.push * (wide[i] - value) : -1);
    return Pen.keepLinked(field, width, height, { strong: 0.05, size: PEN.least });
  }

  // 사진에서 얼굴을 찾아 살빛을 고르게 하고 이목구비를 그린다.
  //   color   얼굴을 찾을 그림 (밝기를 고른 OKLab, w×h)
  //   planes  얼굴 자리를 고르게 할 다른 그림들
  //   wanted  true 면 눈을 못 찾아도 그리고, false 면 그리지 않고, 비우면 알아서 정한다.
  // 돌려주는 것: { faces 점마다 얼굴 안인지, features 이목구비의 세기 또는 null, isFound 얼굴 같은 것이 있는지 }
  function readFaces(photo, color, planes, w, h, wanted) {
    const found = findFaces(color, w, h);
    const none = { faces: new Uint8Array(w * h), features: null, isFound: found.length > 0 };
    if (wanted === false || found.length === 0) return none;
    const draft = drawFeatures(photo, calmFaces(color.map((plane) => plane.slice()), w, h, found), w, h);
    const sure = wanted ? found : found.filter((item) => hasEyes(draft, photo.width, photo.height, item, w));
    if (sure.length === 0) return none;
    const faces = calmFaces(color, w, h, sure);
    planes.forEach((list) => calmFaces(list, w, h, sure));
    faces.forEach((value, i) => { if (value) { color[0][i] = Math.min(0.96, color[0][i] + SKIN_TINT.light); color[1][i] *= SKIN_TINT.chroma; color[2][i] *= SKIN_TINT.chroma; } });
    return { faces, features: drawFeatures(photo, faces, w, h), isFound: true };
  }

  root.Faces = { readFaces };
})(typeof window === "undefined" ? self : window);
