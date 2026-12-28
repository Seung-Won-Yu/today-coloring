import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts, plain } from './helpers.mjs';

const { Viewport } = loadScripts(['js/utils/viewport.js']);
const box = { left: 10, top: 20, width: 300, height: 400 };
const area = { left: 0, top: 0, width: 320, height: 440 };
const under = (view, point) => [(point.x - box.left - view.x) / view.scale, (point.y - box.top - view.y) / view.scale].map((value) => Math.round(value * 100) / 100);

test('여러 번 나눠 확대해도 손가락 아래의 그림이 밀리지 않는다', () => {
  const finger = { x: 200, y: 260 };
  let view = Viewport.HOME;
  const before = under(view, finger);
  for (const scale of [1.3, 1.8, 2.6, 4]) view = Viewport.zoomAround(view, box, finger, finger, scale);
  assert.deepEqual(under(view, finger), before);
});

test('두 손가락을 벌리면서 옮기면 그림도 손가락을 따라온다', () => {
  const from = { x: 160, y: 200 };
  const to = { x: 190, y: 240 };
  const view = Viewport.zoomAround(Viewport.HOME, box, from, to, 2);
  assert.deepEqual(under(view, to), under(Viewport.HOME, from));
});

test('배율은 1~5배, 1배로 돌아오면 제자리', () => {
  assert.equal(Viewport.zoomAround(Viewport.HOME, box, area, area, 99).scale, 5);
  assert.deepEqual(plain(Viewport.clampView({ scale: 0.4, x: 50, y: 50 }, box, area)), { scale: 1, x: 0, y: 0 });
});

test('그림이 화면 밖으로 빠져나가지 않는다', () => {
  const view = Viewport.clampView({ scale: 3, x: 9999, y: -9999 }, box, area);
  assert.equal(box.left + view.x, area.left);
  assert.equal(box.top + view.y + box.height * 3, area.top + area.height);
});

test('찾은 칸을 화면 가운데로 가져온다', () => {
  const view = Viewport.centerOn({ x: 0.5, y: 0.5 }, box, area, 3);
  assert.equal(box.left + view.x + 150 * 3, 160);
  assert.equal(box.top + view.y + 200 * 3, 220);
});

test('자리가 남는 넓은 화면에서도 가리킨 곳을 중심으로 확대한다', () => {
  const wide = { left: -300, top: 0, width: 920, height: 440 };
  const mouse = { x: 40, y: 220 };
  const zoom = (view, scale) => Viewport.clampView(Viewport.zoomAround(view, box, mouse, mouse, scale), box, wide);
  assert.deepEqual(under(zoom(Viewport.HOME, 1.5), mouse), under(Viewport.HOME, mouse));
  // 줄이면 가운데로 돌아오고, 그림이 화면 밖으로 나가지 않는다.
  const small = Viewport.clampView({ scale: 1.02, x: 200, y: 0 }, box, wide);
  assert.ok(Math.abs(small.x) < 7);
  const pushed = Viewport.clampView({ scale: 2, x: 9999, y: 0 }, box, wide);
  assert.ok(box.left + pushed.x + box.width * 2 <= wide.left + wide.width);
});
