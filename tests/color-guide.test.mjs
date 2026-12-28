// 번호 따라 칠하기의 색을 칸에 잇는 계산
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts, plain } from './helpers.mjs';

const { ColorGuide, PaintEngine, PaintPage } = loadScripts(['js/data/palette.js', 'js/utils/texture.js', 'js/utils/paint-page.js', 'js/utils/paint.js', 'js/utils/color-guide.js']);
const WIDTH = 120;
const HEIGHT = 60;
const point = (x, y) => [x, y].map((value) => value.toString(36).padStart(2, '0')).join('');

// 세로선 둘로 나뉜 세 칸 (1·2·3번)
function createPage() {
  const labels = new Uint16Array(WIDTH * HEIGHT);
  const lineAlpha = new Uint8Array(WIDTH * HEIGHT);
  labels.forEach((_, pos) => {
    const x = pos % WIDTH;
    if (x % 40 < 3) lineAlpha[pos] = 255;
    else labels[pos] = (x / 40 | 0) + 1;
  });
  return PaintPage.createPaintPage({ width: WIDTH, height: HEIGHT, base: new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255), lineAlpha, labels });
}

test('적어 둔 점이 든 칸에 번호가 붙고, 점이 없는 칸은 가까운 점의 번호를 쓴다', () => {
  const guide = ColorGuide.readGuide(createPage(), [['#FF0000', '빨강', point(20, 30)], ['#0000FF', '파랑', point(60, 30)]]);
  assert.deepEqual([1, 2, 3].map((label) => guide.numberOf[label]), [1, 2, 2]);
  assert.equal(guide.numberOf[0], 0);
  assert.deepEqual(plain(guide.colors), [{ c: '#FF0000', name: '빨강' }, { c: '#0000FF', name: '파랑' }]);
});

test('사진의 색으로 번호를 만들 때 닮은 색은 하나가 되고, 모든 칸에 번호가 있다', () => {
  const photo = { width: 12, height: 6, data: new Uint8ClampedArray(12 * 6 * 4) };
  for (let i = 0; i < 72; i++) photo.data.set(i % 12 < 4 ? [200, 40, 40, 255] : i % 12 < 8 ? [204, 44, 40, 255] : [30, 60, 190, 255], i * 4);
  const guide = ColorGuide.guideFromPhoto(createPage(), photo);
  assert.equal(guide.colors.length, 2);
  assert.equal(guide.numberOf[1], guide.numberOf[2]);
  assert.notEqual(guide.numberOf[1], guide.numberOf[3]);
  assert.ok(guide.colors.every((item) => /^#[0-9A-F]{6}$/.test(item.c) && item.name));
});

test('정해 둔 색으로 모두 칠하면 빈칸이 없고, 칸마다 제 번호의 색이다', () => {
  const page = createPage();
  const guide = ColorGuide.readGuide(page, [['#FF0000', '빨강', point(20, 30) + point(100, 30)], ['#0000FF', '파랑', point(60, 30)]]);
  const fills = ColorGuide.paintAll(page, guide, 'pencil').flat();
  const session = PaintEngine.createPaintSession(page);
  session.applyFills(fills);
  assert.equal(session.getProgress().left, 0);
  fills.forEach((fill) => assert.equal(fill.color, guide.colors[guide.numberOf[session.labelAt(fill.x, fill.y)] - 1].c));
});

test('번호 색칠은 선 도안과 사진으로 만든 도안에서만 된다', () => {
  assert.deepEqual([{ isLineArt: true }, { isLineArt: true, isOwn: true, photoSrc: 'x' }, { isLineArt: true, isOwn: true, photoSrc: null }, {}].map(ColorGuide.canGuide), [true, true, false, false]);
});
