// 사진을 도안으로 바꾸는 계산: 펜 선(pen), 면 나누기(regions), 얼굴(faces), 테두리(tracing), 유리 조각(glass-cuts), 전체(photo-art)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers.mjs';

const app = loadScripts(['pen', 'faces', 'regions', 'tracing', 'glass-cuts', 'photo-art'].map((name) => `js/utils/${name}.js`));
const { Pen, PhotoArt, Regions, Tracing } = app;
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
