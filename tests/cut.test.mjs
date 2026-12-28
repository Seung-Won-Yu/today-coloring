// 도안을 만들 때 쓰는 계산: 색 견주기(regions), 테두리(tracing), 유리 조각(glass-cuts), 전체(glass-art)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers.mjs';

const { GlassArt, Regions, Tracing } = loadScripts(['regions', 'tracing', 'glass-cuts', 'glass-art'].map((name) => `scripts/lineart/cut/${name}.js`));
const [W, H] = [224, 300];
const LABS = [[120, 176, 226], [214, 60, 48], [70, 130, 64]].map((color) => Regions.toLab(...color));

// 하늘, 공, 들판
const labels = Int32Array.from({ length: W * H }, (_, pos) => {
  const [x, y] = [pos % W, Math.floor(pos / W)];
  return Math.hypot(x - 112, y - 115) < 58 ? 1 : y < 195 ? 0 : 2;
});
const planes = [0, 1, 2].map((k) => Float32Array.from(labels, (label) => LABS[label][k]));
const draw = (piece) => GlassArt.draw({ labels, count: 3, colors: LABS, planes, w: W, h: H }, { piece, least: 60, limit: 12, width: 896, height: 1200 });
const colorAt = ({ plan }, x, y) => [...plan.rgba.slice((y * W + x) * 4, (y * W + x) * 4 + 3)];
const strokes = ({ svg }) => svg.split('M').length;

test('유리 조각은 물체의 윤곽과 색을 지키면서 면을 잘게 가른다', () => {
  const [small, large] = [draw(500), draw(2400)];
  assert.ok(strokes(small) > strokes(large) + 20, `${strokes(small)} ${strokes(large)}`);
  const [red, green, blue] = colorAt(small, 112, 115);
  assert.ok(red > green * 1.5 && red > blue * 1.5);
  assert.match(small.svg, /^<svg [^>]*viewBox="0 0 896 1200"/);
  assert.doesNotMatch(small.svg, /NaN|undefined|Infinity|null/);
  assert.equal(draw(500).svg, small.svg);
});

test('면의 테두리는 맞닿은 두 면이 하나를 함께 쓴다', () => {
  const halves = Int32Array.from({ length: 40 * 30 }, (_, i) => i % 40 < 20 ? 0 : 1);
  const chains = Tracing.trace(halves, 40, 30, () => true);
  assert.equal(chains.length, 1);
  assert.deepEqual([...chains[0].sides].sort(), [0, 1]);
});

test('색을 바꿨다가 되돌려도 그대로다', () => {
  ['#C9526B', '#3066BE', '#E8B23A', '#FFFFFF', '#1A1A1A'].forEach((hex) => {
    const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    assert.equal(Regions.toHex(Regions.toLab(...channels)).toUpperCase(), hex);
  });
});
