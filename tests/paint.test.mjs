import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts, plain } from './helpers.mjs';

const { PaintEngine } = loadScripts(['js/utils/paint.js']);
const RED = '#E0584F';
const BLUE = '#3E6FB0';

// 60x40 그림: 가운데 3px 세로선을 두고 왼쪽(1번)·오른쪽(2번) 두 칸, 오른쪽 위에 작은 점 칸(3번)
function createPage() {
  const width = 60;
  const height = 40;
  const base = new Uint8ClampedArray(width * height * 4).fill(255);
  const lineAlpha = new Uint8Array(width * height);
  const labels = new Uint16Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pos = y * width + x;
      const border = x < 2 || y < 2 || x > 57 || y > 37;
      const dot = x >= 50 && x <= 53 && y >= 5 && y <= 8;
      const dotRing = !dot && x >= 48 && x <= 55 && y >= 3 && y <= 10;
      if (border || dotRing || (x >= 28 && x <= 30)) {
        lineAlpha[pos] = 255;
        base.fill(0, pos * 4, pos * 4 + 3);
      } else {
        labels[pos] = dot ? 3 : x < 28 ? 1 : 2;
      }
    }
  }
  return PaintEngine.createPaintPage({ width, height, base, lineAlpha, labels });
}

const colorAt = (session, x, y) => [...session.pixels.slice((y * session.width + x) * 4, (y * session.width + x) * 4 + 3)];
const fill = (x, y, color) => ({ x, y, color, v: 2 });

test('누른 칸만 칠해지고 선은 검게 남는다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  session.applyFills([fill(10, 10, RED)]);
  assert.deepEqual(colorAt(session, 20, 30), [0xE0, 0x58, 0x4F]);
  assert.deepEqual(colorAt(session, 40, 30), [255, 255, 255]);
  assert.deepEqual(colorAt(session, 29, 20), [0, 0, 0]);
});

test('조금씩 칠한 결과와 한 번에 다시 그린 결과가 픽셀까지 같다', () => {
  const page = createPage();
  const steps = [fill(10, 10, RED), fill(40, 30, BLUE), fill(51, 6, RED), fill(10, 10, BLUE)];
  const live = PaintEngine.createPaintSession(page);
  for (let count = 1; count <= steps.length; count++) live.applyFills(steps.slice(0, count));
  for (const count of [3, 2]) live.applyFills(steps.slice(0, count));
  const fresh = PaintEngine.createPaintSession(page);
  fresh.applyFills(steps.slice(0, 2));
  assert.deepEqual([...live.pixels], [...fresh.pixels]);
});

test('모두 되돌리면 원본 그림으로 돌아온다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  session.applyFills([fill(10, 10, RED), fill(40, 30, BLUE)]);
  session.applyFills([]);
  assert.deepEqual([...session.pixels], [...page.base]);
});

test('달라진 것이 없으면 다시 그리지 않는다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  assert.ok(session.applyFills([fill(10, 10, RED)]));
  assert.equal(session.applyFills([fill(10, 10, RED), fill(12, 12, RED)]), null);
});

test('선을 눌러도 가까운 칸을 칠하고, 먼 바깥은 무시한다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  const target = session.findTarget(29, 20, RED);
  assert.equal(target.x === 27 || target.x === 31, true);
  assert.equal(session.findTarget(-20, -20, RED), null);
});

test('이미 같은 색인 칸을 누르면 옆의 빈칸을 찾고, 다른 색이면 그 칸을 다시 칠한다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  session.applyFills([fill(10, 10, RED)]);
  assert.deepEqual(plain(session.findTarget(20, 20, RED)), { x: 31, y: 20 });
  assert.deepEqual(plain(session.findTarget(20, 20, BLUE)), { x: 20, y: 20 });
});

test('아주 작은 점은 남은 칸으로 세지 않지만 직접 누르면 칠해진다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  assert.deepEqual(plain(session.getProgress()), { done: 0, total: 2, left: 2, percent: 0 });
  assert.deepEqual(plain(session.findTarget(51, 6, RED)), { x: 51, y: 6 });
  session.applyFills([fill(10, 10, RED)]);
  assert.deepEqual(plain(session.getRemainingCells().map((cell) => cell.label)), [2]);
  session.applyFills([fill(10, 10, RED), fill(40, 30, BLUE)]);
  assert.equal(session.getProgress().percent, 100);
});

test('남은 칸 표시는 빈칸에만 칠해진다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  session.applyFills([fill(10, 10, RED)]);
  const mask = new Uint8ClampedArray(session.pixels.length);
  session.paintRemainingMask(mask, RED);
  assert.equal(mask[(20 * 60 + 10) * 4 + 3], 0);
  assert.equal(mask[(20 * 60 + 40) * 4 + 3], 255);
});

test('칸이 없는 자리의 옛 기록이나 잘못된 색은 그냥 넘어간다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  assert.equal(session.applyFills([fill(0, 0, RED), fill(999, 999, RED), fill(10, 10, 'red')]), null);
});
