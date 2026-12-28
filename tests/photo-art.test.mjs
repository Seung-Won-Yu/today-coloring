// 사진을 도안으로 바꾸는 계산: 펜 선(pen), 면 나누기(regions), 얼굴(face-finder·mouth·features·faces), 테두리(tracing), 유리 조각(glass-cuts), 전체(photo-art)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers.mjs';

const app = loadScripts(['data/face-model', ...['pen', 'face-finder', 'mouth', 'features', 'faces', 'regions', 'tracing', 'glass-cuts', 'photo-art'].map((name) => `utils/${name}`)].map((name) => `js/${name}.js`));
const { FaceFinder, Mouth, Pen, PhotoArt, Regions, Tracing } = app;
const [WIDTH, HEIGHT] = [896, 1200];

// (x, y) 의 색을 돌려주는 함수로 사진을 만든다. 실제 사진처럼 조금씩 얼룩지게 한다.
function createPhoto(colorAt, grain = 10) {
  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
  let seed = 7;
  for (let y = 0, at = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++, at += 4) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const noise = (seed / 2147483648 - 0.5) * grain;
    colorAt(x, y).forEach((value, k) => { rgba[at + k] = value + noise; });
  }
  return rgba;
}
const far = (x, y, cx, cy) => Math.hypot(x - cx, y - cy);
const isBall = (x, y) => far(x, y, 448, 460) < 230;
const landscape = createPhoto((x, y) => isBall(x, y) ? [214, 60, 48] : y < 780 ? [120, 176, 226] : [70, 130, 64]);
const draw = (rgba, options) => PhotoArt.draw({ rgba, width: WIDTH, height: HEIGHT, detail: 'medium', ...options });
const colorAt = ({ plan }, x, y) => {
  const at = (Math.floor(y * plan.height / HEIGHT) * plan.width + Math.floor(x * plan.width / WIDTH)) * 4;
  return [...plan.rgba.slice(at, at + 3)];
};
const outline = draw(landscape, { style: 'outline' });
const glass = draw(landscape, { style: 'glass' });

test('물체마다 제 색을 가진 한 칸이 된다', () => {
  const [sky, ball, field] = [colorAt(outline, 60, 80), colorAt(outline, 448, 460), colorAt(outline, 448, 1100)];
  assert.ok(sky[2] > sky[0] && ball[0] > ball[2] * 2 && field[1] > field[0], JSON.stringify([sky, ball, field]));
  // 같은 물체 안에서는 얼룩이 져 있어도 색이 갈리지 않는다.
  assert.deepEqual(colorAt(outline, 330, 460), ball);
  assert.deepEqual(colorAt(outline, 820, 600), sky);
  assert.ok(outline.colors.length >= 3 && outline.colors.length <= 6 && outline.colors.every((color) => /^#[0-9A-F]{6}$/i.test(color)), outline.colors.join());
});

test('유리 조각은 물체의 윤곽을 지키면서 면을 더 잘게 가른다', () => {
  const strokes = ({ lines }) => lines.reduce((sum, { path }) => sum + path.split('M').length - 1, 0);
  assert.ok(strokes(glass) > strokes(outline) + 40, `${strokes(outline)} ${strokes(glass)}`);
  const [red, green, blue] = colorAt(glass, 448, 460);
  assert.ok(red > green * 1.5 && red > blue * 1.5);
});

test('만든 선은 깨진 값 없이 도안 크기의 SVG 가 된다', () => {
  [outline, glass].forEach(({ svg }) => {
    assert.match(svg, /^<svg [^>]*viewBox="0 0 896 1200"/);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/);
  });
});

test('같은 사진이면 언제나 같은 도안이 나온다', () => {
  assert.equal(draw(landscape, { style: 'glass' }).svg, glass.svg);
});

test('칸 크기를 고르면 조각의 수가 달라진다', () => {
  const [large, small] = ['large', 'small'].map((detail) => draw(landscape, { style: 'glass', detail }).svg.length);
  assert.ok(large < glass.svg.length && glass.svg.length < small, `${large} ${glass.svg.length} ${small}`);
});

test('이미 외곽선이 있는 그림은 그 선을 그대로 쓰고, 선 안이 한 칸이 된다', () => {
  const cartoon = createPhoto((x, y) => {
    const d = far(x, y, 448, 600);
    if (Math.abs(d - 260) < 5 || Math.abs(far(x, y, 380, 560) - 40) < 4) return [16, 16, 16];
    return d < 260 ? [250, 206, 92] : [150, 206, 240];
  }, 2);
  assert.equal(Pen.draw({ rgba: cartoon, width: WIDTH, height: HEIGHT }).isDrawn, true);
  assert.equal(Pen.draw({ rgba: landscape, width: WIDTH, height: HEIGHT }).isDrawn, false);
  const made = draw(cartoon, { style: 'outline' });
  assert.equal(made.isDrawn, true);
  assert.deepEqual(colorAt(made, 448, 760), colorAt(made, 560, 600));
  assert.notDeepEqual(colorAt(made, 448, 760), colorAt(made, 60, 60));
});

test('색 없는 선 그림은 칠할 색을 지어내지 않는다', () => {
  const pen = createPhoto((x, y) => Math.abs(far(x, y, 448, 600) - 260) < 4 ? [30, 30, 30] : [248, 248, 248], 2);
  assert.equal(draw(pen, { style: 'outline' }).isPlain, true);
  assert.equal(outline.isPlain, false);
});

test('한 가지 색뿐인 사진에서도 멈추지 않는다', () => {
  ['outline', 'glass'].forEach((style) => assert.doesNotMatch(draw(createPhoto(() => [128, 128, 128], 0), { style }).svg, /NaN|undefined/));
});

test('면의 테두리는 맞닿은 두 면이 하나를 함께 쓴다', () => {
  const labels = Int32Array.from({ length: 40 * 30 }, (_, i) => i % 40 < 20 ? 0 : 1);
  const chains = Tracing.trace(labels, 40, 30, () => true);
  assert.equal(chains.length, 1);
  assert.deepEqual([...chains[0].sides].sort(), [0, 1]);
});

test('색을 바꿨다가 되돌려도 그대로다', () => {
  ['#C9526B', '#3066BE', '#E8B23A', '#FFFFFF', '#1A1A1A'].forEach((hex) => {
    const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    assert.equal(Regions.toHex(Regions.toLab(...channels)).toUpperCase(), hex);
  });
});

// ── 얼굴 ──

// 코드로 그린 얼굴. 알갱이(grain)를 넣지 않으면 앱이 사진이 아니라 만화로 본다. (cx, cy) 는 두 눈의 가운데, unit 은 두 눈 사이의 거리
function paintFace(cx, cy, unit, under) {
  const inOval = (u, v, x, y, rx, ry) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 < 1;
  return (x, y) => {
    const [u, v] = [(x - cx) / unit, (y - cy) / unit];
    const side = Math.abs(u);
    if (inOval(side, v, 0.5, 0, 0.09, 0.09)) return [40, 28, 24];
    if (inOval(side, v, 0.5, 0, 0.25, 0.105)) return [244, 240, 236];
    if (inOval(side, v, 0.5, -0.02, 0.29, 0.14)) return [120, 78, 62];
    if (inOval(side, v, 0.52, -0.35, 0.32, 0.055)) return [70, 46, 36];
    if (inOval(side, v, 0.14, 0.82, 0.06, 0.035)) return [130, 80, 66];
    if (inOval(u, v, 0, 1.22, 0.44, 0.03)) return [110, 40, 44];
    if (inOval(u, v, 0, 1.23, 0.45, 0.13)) return [196, 92, 92];
    if (inOval(u, v, 0, 0.45, 1.12, 1.52)) return [232 - side * 26, 184 - side * 26, 156 - side * 24];
    if (inOval(u, v, 0, 0.1, 1.34, 1.72)) return [62, 42, 34];
    return under(x, y);
  };
}
const wall = (x, y) => { const v = Math.sin(x / 41 + Math.sin(y / 60) * 2) * 22; return [150 + v + x * 0.04, 172 + v + y * 0.02, 186 + v]; };
const portrait = createPhoto(paintFace(448, 480, 180, wall), 6);
const drawn = draw(portrait, { style: 'outline' });

test('사진 속 얼굴을 찾아 피부를 한 칸으로 비운다', () => {
  assert.equal(drawn.faces.length, 1);
  const [{ x, y, size }] = drawn.faces;
  assert.ok(Math.abs(x - 0.5) < 0.04 && Math.abs(y - (480 + 180 * FaceFinder.DROP) / HEIGHT) < 0.04 && Math.abs(size - 180 * FaceFinder.SIDE / WIDTH) < 0.09, JSON.stringify(drawn.faces));
  // 이마와 두 볼, 턱의 색이 같다. 한쪽이 그늘져도 갈라지지 않는다.
  const skin = colorAt(drawn, 448, 370);
  [[330, 620], [566, 620], [448, 790]].forEach(([px, py]) => assert.deepEqual(colorAt(drawn, px, py), skin));
  assert.notDeepEqual(colorAt(drawn, 60, 60), skin);
});

test('얼굴이 없는 사진에서는 얼굴을 지어내지 않는다', () => {
  assert.equal(outline.faces.length, 0);
  // 얼룩덜룩한 살색 벽
  const blotches = createPhoto((x, y) => { const v = Math.sin(x / 23) * Math.sin(y / 31) * 40 + Math.sin((x + y) / 57) * 26; return [200 + v, 160 + v, 130 + v]; });
  assert.equal(draw(blotches, { style: 'outline' }).faces.length, 0);
});

test('짚은 자리의 얼굴만 다루고, 거기에 얼굴이 없으면 뺀다', () => {
  const pair = createPhoto(paintFace(250, 400, 90, paintFace(650, 700, 100, wall)), 22);
  assert.equal(draw(pair, { style: 'outline' }).faces.length, 2);
  const [only] = draw(pair, { style: 'outline', faces: [{ x: 250 / WIDTH, y: 440 / HEIGHT }] }).faces;
  assert.ok(Math.abs(only.x - 250 / WIDTH) < 0.05, JSON.stringify(only));
  assert.equal(draw(pair, { style: 'outline', faces: [] }).faces.length, 0);
  assert.equal(draw(landscape, { style: 'outline', faces: [{ x: 0.5, y: 0.1, size: 0.3 }] }).faces.length, 0);
});

test('입은 벌린 만큼 벌어지고, 다문 입에는 이가 없다', () => {
  const points = [[-0.45, 1.2], [0.45, 1.2], [0, 1.14], [0, 1.2], [0, 1.24], [0, 1.4], [-0.25, 1.15], [0.25, 1.15], [0.25, 1.36], [-0.25, 1.36]];
  const order = [0, 6, 2, 7, 1, 8, 5, 9, 3, 4].map((index) => points[index]);
  const skin = [0.82, 0.03, 0.045];
  const readMouth = (isOpen) => (u, v) => {
    const wide = Math.max(0, 1 - (u / 0.45) ** 2);
    if (isOpen && Math.abs(v - 1.27) < 0.09 * wide) return [0.96, 0, 0.01];
    if (Math.abs(v - 1.27) < (isOpen ? 0.17 : 0.09) * wide) return Math.abs(v - 1.27) < 0.012 && !isOpen ? [0.35, 0.05, 0.03] : [0.62, 0.11, 0.05];
    return skin;
  };
  const [open, shut] = [true, false].map((isOpen) => Mouth.fit(order, readMouth(isOpen), () => skin));
  assert.ok(open.isOpen && open.isTeeth, JSON.stringify(open.shape));
  assert.ok(!shut.isOpen && !shut.isTeeth, JSON.stringify(shut.shape));
});
