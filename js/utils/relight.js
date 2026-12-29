// 완성한 그림에 노을과 밤의 빛을 입힌다. 입체로 놓고 그린 장면 도안에만 있다 (artworks.js 의 hasLights).
// 칠하는 동안 색 밑에 까는 밑그림 명암도 여기서 다룬다 (hasShade). 그림자가 진 회색 그림 한 장(assets/shades, scripts/shades.py)을 칠한 색에 곱한다.
// 빛 지도(assets/lights)는 scripts/lights.py 가 굽는다. 칸과 부호화를 바꾸면 둘을 함께 고친다.
// 지도 한 장(448×2100)은 위에서부터: 칠한 색에 곱할 빛 / 스스로 내는 빛 / 색을 빼는 정도 / 번지는 빛(224×300, 왼쪽)
(function() {
  const VERSION = "1";
  const LIGHTS = ["dusk", "night"];
  const PANELS = { ratio: [0, 0, 448, 600], glow: [0, 600, 448, 600], mono: [0, 1200, 448, 600], bloom: [0, 1800, 224, 300] };
  // 한 번에 계산하는 줄 수. 그림 전체를 펼치면 휴대폰의 메모리를 많이 쓴다.
  const STRIP = 200;
  const [MOST, CURVE] = [2.6, 2.2];
  // 선형 빛 0~4 를 화면 색으로 바꾸는 표의 촘촘함
  const [TONE_STEPS, TONE_LIMIT] = [1024, 4];

  const toLinear = Float32Array.from({ length: 256 }, (_, value) => { const v = value / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const toLight = Float32Array.from({ length: 256 }, (_, value) => (value / 255) ** CURVE * MOST);
  // 밝은 빛이 겹친 자리는 끝을 눕혀 하얗게 타지 않게 한다.
  const toScreen = Uint8Array.from({ length: TONE_STEPS * TONE_LIMIT + 1 }, (_, step) => {
    const value = step / TONE_STEPS;
    const soft = value < 0.75 ? value : 0.75 + 0.25 * (1 - Math.exp(-(value - 0.75) / 0.25));
    return Math.round(255 * (soft <= 0.0031308 ? soft * 12.92 : 1.055 * soft ** (1 / 2.4) - 0.055));
  });
  const show = (value) => toScreen[Math.min(toScreen.length - 1, value * TONE_STEPS | 0)];

  const canLight = (art) => Boolean(art && art.hasLights);
  // 이 도안에 입힐 빛. 고르지 않았거나 이 도안에 없으면 null
  const lightOf = (art, finish) => canLight(art) && finish && LIGHTS.includes(finish.light) ? finish.light : null;

  const canShade = (art) => Boolean(art && art.hasShade);
  // 밑그림 명암을 깐 그림인지. 노을과 밤의 빛에는 그 시간의 그림자가 이미 들어 있어 겹치지 않는다.
  const isShaded = (art, finish) => canShade(art) && Boolean(finish && finish.shade) && !lightOf(art, finish);
  const shadeSrcOf = (art) => `assets/shades/${art.id}.webp?v=${VERSION}`;

  const sheets = new Map();
  const srcOf = (art, light) => `assets/lights/${art.id}-${light}.webp?v=${VERSION}`;
  const load = (art, light) => loadSheet(srcOf(art, light));
  const loadShade = (art) => loadSheet(shadeSrcOf(art));
  function loadSheet(src) {
    if (!sheets.has(src)) {
      const loading = new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => { sheets.get(src).image = image; resolve(image); };
        image.onerror = () => { sheets.delete(src); reject(new Error("빛 지도를 불러오지 못했습니다")); };
        image.src = src;
      });
      sheets.set(src, { loading, image: null });
    }
    return sheets.get(src).loading;
  }
  // 이미 받아 둔 지도. 없으면 null
  const peek = (art, light) => { const known = sheets.get(srcOf(art, light)); return known ? known.image : null; };

  // 칠한 그림의 화소에 빛을 입힌 새 화소를 돌려준다. panels 는 (이름, 시작 줄, 줄 수) => 그림 크기로 늘린 지도의 화소(RGBA)
  function castStrip(pixels, out, width, from, rows, read) {
    const [ratio, glow, mono, bloom] = ["ratio", "glow", "mono", "bloom"].map((name) => read(name, from, rows));
    for (let i = 0, at = from * width * 4; i < rows * width * 4; i += 4, at += 4) {
      const [r, g, b] = [toLinear[pixels[at]], toLinear[pixels[at + 1]], toLinear[pixels[at + 2]]];
      const gray = r * 0.3 + g * 0.55 + b * 0.15;
      const fade = mono[i] / 255;
      // 검은 선은 빛나지 않는다.
      const ink = Math.min(1, Math.max(r, g, b) * 6);
      const [gr, gg, gb] = [toLight[glow[i]], toLight[glow[i + 1]], toLight[glow[i + 2]]];
      const shine = Math.max(0, Math.min(1, Math.max(gr, gg, gb) * 4 - 0.05));
      const mix = (paint, light, own, spread) => ((paint + (gray - paint) * fade) * light) * (1 - shine) + shine * ink * own * (0.32 + 0.5 * paint) + spread * ink * (0.12 + 0.5 * paint);
      out[at] = show(mix(r, toLight[ratio[i]], gr, toLight[bloom[i]]));
      out[at + 1] = show(mix(g, toLight[ratio[i + 1]], gg, toLight[bloom[i + 1]]));
      out[at + 2] = show(mix(b, toLight[ratio[i + 2]], gb, toLight[bloom[i + 2]]));
      out[at + 3] = 255;
    }
  }

  function cast(sheet, pixels, width, height) {
    const out = new Uint8ClampedArray(pixels.length);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = STRIP;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingEnabled = true;
    const read = (name, from, rows) => {
      context.drawImage(sheet, ...PANELS[name], 0, -from, width, height);
      return context.getImageData(0, 0, width, rows).data;
    };
    for (let from = 0; from < height; from += STRIP) castStrip(pixels, out, width, from, Math.min(STRIP, height - from), read);
    return out;
  }

  // 그려 둔 그림 위에 밑그림 명암을 곱한다.
  function shadeOver(context, sheet, width, height) {
    context.save();
    context.globalCompositeOperation = "multiply";
    context.imageSmoothingQuality = "high";
    context.drawImage(sheet, 0, 0, width, height);
    context.restore();
  }

  window.Relight = { LIGHTS, canLight, lightOf, load, peek, cast, castStrip, canShade, isShaded, shadeSrcOf, loadShade, shadeOver };
})();
