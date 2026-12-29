import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ENGINE, loadScripts, plain } from './helpers.mjs';

const { PaintEngine, PaintPage } = loadScripts(ENGINE);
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
  return PaintPage.createPaintPage({ width, height, base, lineAlpha, labels });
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

// ── 재료와 선 도안 ──

test('재료마다 결이 다르고, 모르는 재료는 고르게 칠한다', () => {
  const shades = (m) => {
    const session = PaintEngine.createPaintSession(createPage());
    session.applyFills([{ ...fill(10, 10, RED), m }]);
    assert.deepEqual(colorAt(session, 40, 30), [255, 255, 255]);
    return new Set(Array.from({ length: 400 }, (_, i) => colorAt(session, 5 + i % 20, 5 + Math.floor(i / 20)).join())).size;
  };
  assert.equal(shades(undefined), 1);
  assert.equal(shades('tempera'), 1);
  assert.ok(shades('oil') > 5);
  assert.ok(shades('pencil') > 5);
  assert.ok(shades('water') > 5);
  assert.ok(shades('glass') > 5);
});

test('재료를 섞어 조금씩 칠한 결과와 한 번에 다시 그린 결과가 같다', () => {
  const page = createPage();
  const steps = [{ ...fill(10, 10, RED), m: 'pencil' }, { ...fill(40, 30, BLUE), m: 'water' }, fill(10, 10, BLUE), { ...fill(10, 10, BLUE), m: 'water' }];
  const live = PaintEngine.createPaintSession(page);
  steps.forEach((_, index) => live.applyFills(steps.slice(0, index + 1)));
  const again = PaintEngine.createPaintSession(page);
  again.applyFills(steps);
  assert.deepEqual([...live.pixels], [...again.pixels]);
  live.applyFills([]);
  assert.deepEqual([...live.pixels], [...page.base]);
});

test('문지르며 계산해 둔 겹을 옮겨 써도 처음부터 다시 그린 것과 같다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const looks = [{ m: 'pencil', v: 3 }, { m: 'water', v: 3 }, { v: 2 }];
  const fills = [];
  for (const [index, look] of looks.entries()) {
    const [here, next] = [[10, 10], [40, 30]].map(([x, y]) => ({ x, y, color: index % 2 ? RED : BLUE, ...look }));
    const before = session.pixels.slice();
    session.previewFill(here);
    // 다음 칸을 먼저 계산해 두었어도, 앞 칸이 칠해진 뒤에는 그 겹을 쓰지 않는다.
    session.previewFill(next);
    assert.deepEqual(session.pixels, before, '미리 계산만 했을 때는 그림이 그대로다');
    for (const fill of [here, next]) {
      fills.push(fill);
      session.applyFills(fills);
      const fresh = PaintEngine.createPaintSession(page);
      fresh.applyFills(fills);
      assert.deepEqual(session.pixels, fresh.pixels);
    }
  }
  // 떨어진 칸을 한꺼번에 되돌려도 같다.
  session.applyFills(fills.slice(0, 1));
  const fresh = PaintEngine.createPaintSession(page);
  fresh.applyFills(fills.slice(0, 1));
  assert.deepEqual(session.pixels, fresh.pixels);
});

test('결과 명암은 한 번에 한 가지씩 준비하고, 끝나면 false 를 돌려준다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  let count = 0;
  while (session.warmUp()) assert.ok(++count < 20);
  assert.ok(count > 1);
  assert.equal(session.warmUp(), false);
});

test('같은 색이라도 재료가 다르면 그 칸을 다시 칠한다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  session.applyFills([{ ...fill(10, 10, RED), m: 'pencil' }]);
  assert.equal(session.labelAt(10, 10), 1);
  assert.equal(session.emptyCellAt(10, 10), 0);
  const target = session.findTarget(10, 10, RED, 1, 'water');
  assert.equal(session.labelAt(target.x, target.y), 1);
});

test('선 그림 한 장에서 칸을 읽고, 눈에 안 띄는 틈은 잉크로 메운다', () => {
  const width = 80;
  const height = 60;
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  const ink = (x, y) => rgba.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
  for (let y = 0; y < height; y++) for (let x = 38; x <= 41; x++) ink(x, y);
  // 오른쪽 칸 안에 3x3 틈을 품은 검은 덩어리
  for (let y = 20; y < 34; y++) for (let x = 56; x < 70; x++) if (x < 61 || x > 63 || y < 26 || y > 28) ink(x, y);
  const page = PaintPage.createPaintPage(PaintPage.readLineArt(rgba, width, height));
  assert.equal(page.cells.length, 2);
  assert.deepEqual([...page.base.slice((27 * width + 62) * 4, (27 * width + 62) * 4 + 3)], [0, 0, 0]);
  const session = PaintEngine.createPaintSession(page);
  session.applyFills([fill(10, 10, RED)]);
  assert.deepEqual(colorAt(session, 20, 40), [0xE0, 0x58, 0x4F]);
  assert.deepEqual(colorAt(session, 75, 40), [255, 255, 255]);
});

// 200x120 흰 종이에 shapes 가 참인 자리만 먹으로 그린 도안
function readDrawing(isInk) {
  const [width, height] = [200, 120];
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (isInk(x, y)) rgba.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
  return PaintPage.createPaintPage(PaintPage.readLineArt(rgba, width, height));
}

test('칸이 되기에 작은 틈은 까맣게 메우지 않고 더 넓게 닿은 칸을 따라 칠해진다', () => {
  // 왼쪽 칸(넓음)과 오른쪽 칸을 나누는 선이 갈라졌다 합쳐지며 가운데에 10x12 틈을 품는다.
  const inGap = (x, y) => x >= 125 && x < 135 && y >= 54 && y < 66;
  const page = readDrawing((x, y) => x >= 128 && x < 132 && !inGap(x, y) || x >= 122 && x < 138 && y >= 51 && y < 69 && !inGap(x, y));
  assert.equal(page.cells.length, 2);
  const session = PaintEngine.createPaintSession(page);
  assert.equal(session.labelAt(130, 60), session.labelAt(20, 60));
  session.applyFills([fill(20, 60, RED), fill(180, 60, BLUE)]);
  assert.deepEqual(colorAt(session, 130, 60), [0xE0, 0x58, 0x4F]);
  // 윤곽선을 지우면 틈 둘레에 선 토막이 남지 않는다.
  const bare = PaintPage.removeLines(page);
  assert.ok(bare.lineAlpha.every((alpha) => alpha === 0));
  assert.ok(page.labels.every((label, pos) => !label || bare.labels[pos] === label));
});

test('한 칸 안에 든 작은 무늬는 그 칸을 따르고, 윤곽선을 지워도 모양이 남는다', () => {
  const page = readDrawing((x, y) => x >= 90 && x < 112 && y >= 50 && y < 66 && !(x >= 94 && x < 108 && y >= 54 && y < 62));
  assert.equal(page.cells.length, 1);
  assert.equal(page.labels[58 * page.width + 100], page.cells[0].label);
  assert.equal(PaintPage.removeLines(page).lineAlpha[52 * page.width + 100], 255);
});

test('눈동자 속 반짝임은 흰 종이로 남는다', () => {
  const page = readDrawing((x, y) => Math.hypot(x - 100, y - 60) < 26 && Math.hypot(x - 108, y - 52) >= 5);
  const session = PaintEngine.createPaintSession(page);
  session.applyFills([fill(20, 60, RED)]);
  assert.deepEqual(colorAt(session, 108, 52), [255, 255, 255]);
  assert.deepEqual(colorAt(session, 92, 68), [0, 0, 0]);
  assert.equal(session.getProgress().left, 0);
  const bare = PaintEngine.createPaintSession(PaintPage.removeLines(page));
  bare.applyFills([fill(20, 60, RED)]);
  assert.deepEqual(colorAt(bare, 108, 52), [255, 255, 255]);
});

test('견본 칠하기는 빈칸을 남기지 않는다', () => {
  const page = createPage();
  for (const isRadial of [true, false]) {
    const session = PaintEngine.createPaintSession(page);
    session.applyFills(PaintEngine.suggestFills(page, [RED, BLUE], 'pencil', isRadial).flat());
    assert.equal(session.getProgress().left, 0);
  }
});

// 명암은 칸이 넓어야 들어간다. 200x160 한 칸짜리 종이
function createWidePage() {
  const [width, height] = [200, 160];
  const base = new Uint8ClampedArray(width * height * 4).fill(255);
  const labels = new Uint16Array(width * height);
  const lineAlpha = new Uint8Array(width * height);
  for (let pos = 0; pos < labels.length; pos++) {
    const [x, y] = [pos % width, pos / width | 0];
    if (x < 3 || y < 3 || x > width - 4 || y > height - 4) lineAlpha[pos] = 255;
    else labels[pos] = 1;
  }
  return PaintPage.createPaintPage({ width, height, base, lineAlpha, labels });
}

test('v 2 로 저장된 그림에는 명암이 들어가지 않고, v 3 부터 그늘 쪽이 더 진하다', () => {
  const page = createWidePage();
  const paint = (extra) => {
    const session = PaintEngine.createPaintSession(page);
    session.applyFills([{ x: 100, y: 80, color: RED, ...extra }]);
    return session;
  };
  const average = (session, cx, cy) => {
    let sum = 0;
    for (let y = cy - 8; y < cy + 8; y++) for (let x = cx - 8; x < cx + 8; x++) sum += session.pixels[(y * session.width + x) * 4 + 1];
    return sum / 256;
  };
  const flat = paint({ v: 2, m: 'pencil' });
  assert.deepEqual([...paint({ m: 'pencil' }).pixels], [...flat.pixels]);
  const shaded = paint({ v: 3, m: 'pencil' });
  // 빛은 왼쪽 위에서 온다. 숫자가 작을수록 진하다.
  const contrast = (session) => average(session, 80, 60) - average(session, 184, 146);
  assert.ok(contrast(shaded) > contrast(flat) + 40);
  assert.deepEqual([...paint({ v: 3 }).pixels], [...paint({ v: 2 }).pixels]);
});

test('채운 칸을 지우개로 조금 문질러도 칠한 칸으로 남고, 다시 열어도 같다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const fill = { x: 10, y: 10, color: '#E0584F', v: 3 };
  session.applyFills([fill]);
  const before = plain(session.getProgress());
  const stroke = session.openStroke({ x: 10, y: 10, color: '#FFFFFF', m: 'erase', v: 4, w: 4, o: 100 });
  stroke.add({ x: 10, y: 10, p: 0.5 });
  stroke.add({ x: 12, y: 10, p: 0.5 });
  const { fill: erased } = stroke.end('a0a0i0c0a0i0');
  assert.deepEqual(plain(session.getProgress()), before);
  const again = PaintEngine.createPaintSession(page);
  again.applyFills([fill, erased]);
  assert.deepEqual(plain(again.getProgress()), before);
});

test('지우거나 섞기만 한 기록은 칠한 것으로 세지 않는다', () => {
  assert.equal(PaintEngine.countPaint([{ x: 1, y: 1, m: 'erase' }, { x: 1, y: 1, m: 'blend' }]), 0);
  assert.equal(PaintEngine.countPaint([{ x: 1, y: 1, color: '#E0584F' }, { x: 1, y: 1, m: 'erase' }]), 1);
});

// ── 옛 기록과 화풍 ──

// 160x120 종이를 십자로 가른 네 칸
function createQuarters() {
  const [width, height] = [160, 120];
  const base = new Uint8ClampedArray(width * height * 4).fill(255);
  const lineAlpha = new Uint8Array(width * height);
  const labels = new Uint16Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const pos = y * width + x;
    if (x < 2 || y < 2 || x > 157 || y > 117 || (x >= 78 && x <= 81) || (y >= 58 && y <= 60)) {
      lineAlpha[pos] = 255;
      base.fill(0, pos * 4, pos * 4 + 3);
    } else labels[pos] = 1 + (x > 80) + 2 * (y > 59);
  }
  return PaintPage.createPaintPage({ width, height, base, lineAlpha, labels });
}
const QUARTERS = [[20, 20, RED], [120, 20, BLUE], [20, 90, '#F2C14E'], [120, 90, '#7A5AA6']];
const quarterFills = (extra) => QUARTERS.map(([x, y, color]) => ({ x, y, color, ...extra }));

test('예전에 칠한 그림은 처음 공개했을 때와 픽셀까지 같은 모습으로 열린다', () => {
  // 8d71478 의 엔진으로 그려 남긴 값. 달라지면 이미 저장된 그림의 모습이 바뀐다는 뜻이다.
  const known = [
    [{}, 'df267bbfdaee'], [{ v: 3 }, 'df267bbfdaee'],
    [{ m: 'pencil' }, '7b22f72393aa'], [{ m: 'pencil', v: 2 }, '7b22f72393aa'], [{ m: 'pencil', v: 3 }, '4f6392a2c6d8'],
    [{ m: 'water' }, 'dd46f4e8fff0'], [{ m: 'water', v: 2 }, 'dd46f4e8fff0'], [{ m: 'water', v: 3 }, '25b2fc7f4932']
  ];
  assert.deepEqual(known.map(([extra]) => {
    const session = PaintEngine.createPaintSession(createQuarters());
    session.applyFills(quarterFills(extra));
    return createHash('sha1').update(session.pixels).digest('hex').slice(0, 12);
  }), known.map(([, hash]) => hash));
});

// 네 칸을 가르는 세로선의 한가운데
const LINE_X = 79;
const brightest = (color) => Math.max(...color);

test('새로 칠하는 그림은 칠한 칸 옆의 선만 그 색으로 짙게 물든다', () => {
  for (const m of [undefined, 'pencil', 'crayon', 'water', 'oil', 'air', 'metal']) {
    const session = PaintEngine.createPaintSession(createQuarters());
    session.applyFills([{ x: 20, y: 20, color: RED, m, v: PaintEngine.LATEST }]);
    const [r, g, b] = colorAt(session, LINE_X, 30);
    assert.ok(r > 40 && r > g * 1.8 && r > b * 1.8, `${m}: ${[r, g, b]}`);
    assert.deepEqual(colorAt(session, LINE_X, 90), [0, 0, 0], '칠하지 않은 칸 사이의 선은 검다');
    session.applyFills([]);
    assert.deepEqual([...session.pixels], [...createQuarters().base], `${m}: 지우면 흰 종이`);
  }
});

test('유리의 선은 납선으로 남는다', () => {
  const session = PaintEngine.createPaintSession(createQuarters());
  session.applyFills(quarterFills({ m: 'glass', v: PaintEngine.LATEST }));
  const lead = PaintEngine.createPaintSession(createQuarters());
  lead.applyFills(quarterFills({ m: 'glass', v: PaintEngine.WASHED }));
  assert.deepEqual(session.pixels, lead.pixels);
});

test('예전에 칠하던 그림은 이어 칠해도 검은 선 그대로이고, 처음부터 다시 칠하면 물든다', () => {
  const session = PaintEngine.createPaintSession(createQuarters());
  const old = { x: 20, y: 20, color: RED, v: 2 };
  const fresh = { x: 120, y: 20, color: BLUE, v: PaintEngine.LATEST };
  session.applyFills([old, fresh]);
  assert.deepEqual(colorAt(session, LINE_X, 30), [0, 0, 0]);
  session.applyFills([]);
  session.applyFills([fresh]);
  assert.ok(brightest(colorAt(session, LINE_X, 30)) > 30);
  // '처음부터'를 되돌리면 예전 모습이 그대로 돌아온다.
  session.applyFills([old, fresh]);
  const again = PaintEngine.createPaintSession(createQuarters());
  again.applyFills([old, fresh]);
  assert.deepEqual(session.pixels, again.pixels);
});

test('문지르는 동안 보여 주는 겹에는 물든 선까지 들어 있고, 그림은 바뀌지 않는다', () => {
  const session = PaintEngine.createPaintSession(createQuarters());
  const before = [...session.pixels];
  const next = { x: 20, y: 20, color: RED, m: 'water', v: PaintEngine.LATEST };
  const { x, y, width, height, data } = session.previewFill(next);
  assert.deepEqual([...session.pixels], before);
  const shown = Uint8ClampedArray.from(before);
  for (let row = 0; row < height; row++) for (let at = 0; at < width; at++) {
    const from = (row * width + at) * 4;
    if (data[from + 3]) shown.set(data.subarray(from, from + 4), ((y + row) * 160 + x + at) * 4);
  }
  session.applyFills([next]);
  assert.deepEqual([...session.pixels], [...shown]);
});

test('다 칠한 옛 그림에 화풍을 입혀도 선은 물들지 않는다', () => {
  const { Finish } = loadScripts([...ENGINE, 'js/utils/finish.js']);
  const show = (finish, extra) => {
    const session = Finish.createSession(createQuarters(), finish);
    session.applyFills(quarterFills(extra));
    return session.pixels;
  };
  assert.deepEqual(show({ look: 'water' }, { v: 2 }), show(null, { m: 'water', v: PaintEngine.WASHED }));
  assert.deepEqual(show({ look: 'water' }, { v: PaintEngine.LATEST }), show(null, { m: 'water', v: PaintEngine.LATEST }));
  assert.notDeepEqual(show(null, { m: 'water', v: PaintEngine.WASHED }), show(null, { m: 'water', v: PaintEngine.LATEST }));
});

test('유화와 번지는 수채, 유리는 조금씩 칠해도 한 번에 칠한 것과 같고, 지우면 흰 종이로 돌아온다', () => {
  for (const m of ['oil', 'water', 'glass']) {
    const page = createQuarters();
    const steps = [...quarterFills({ m, v: PaintEngine.LATEST }), { x: 20, y: 20, color: BLUE, m, v: PaintEngine.LATEST }];
    const live = PaintEngine.createPaintSession(page);
    steps.forEach((_, index) => live.applyFills(steps.slice(0, index + 1)));
    const again = PaintEngine.createPaintSession(createQuarters());
    again.applyFills(steps);
    assert.deepEqual([...live.pixels], [...again.pixels], m);
    live.applyFills([]);
    assert.deepEqual([...live.pixels], [...page.base], m);
  }
});

test('유리와 고르게 칠하는 마카는 같은 색이어도 서로 다른 재료로 다룬다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  const glass = { ...fill(10, 10, RED), m: 'glass', v: PaintEngine.LATEST };
  session.applyFills([glass]);
  const lit = session.pixels.slice();
  const target = session.findTarget(10, 10, RED, 1, undefined);
  assert.equal(session.labelAt(target.x, target.y), 1, '유리 위에 같은 색 마카를 칠할 수 있다');
  session.applyFills([glass, fill(10, 10, RED)]);
  assert.notDeepEqual(session.pixels, lit);
  assert.deepEqual(colorAt(session, 10, 10), [0xE0, 0x58, 0x4F]);
  session.applyFills([glass]);
  assert.deepEqual(session.pixels, lit);
});

test('스테인드글라스 도안은 다른 재료로 칠한 칸이 생기기 전까지 유리로 연다', () => {
  const { Toolbox } = loadScripts(['js/state/toolbox.js'], { React: {} });
  const starts = (category, ...mediums) => Toolbox.startsWithGlass({ category }, mediums.map((m) => ({ m })));
  assert.equal(starts('스테인드글라스'), true);
  assert.equal(starts('스테인드글라스', 'glass', 'blend', 'erase'), true);
  assert.equal(starts('스테인드글라스', 'glass', 'pencil'), false);
  assert.equal(starts('스테인드글라스', undefined), false, '유리가 없던 때 마카로 칠하던 그림');
  assert.equal(starts('꽃과 식물'), false);
});

test('완성작의 화풍은 기록을 고치지 않고, 반짝이와 금속은 그대로 둔다', () => {
  const { Finish, PaintEngine: engine } = loadScripts([...ENGINE, 'js/utils/finish.js']);
  const fills = [fill(10, 10, RED), { ...fill(40, 30, BLUE), m: 'glitter' }, { ...fill(51, 6, RED), m: 'pencil' }];
  const before = plain(fills);
  const dressed = Finish.dress(fills, { look: 'oil' });
  assert.deepEqual(plain(dressed).map(({ m, v }) => [m, v]), [['oil', engine.WASHED], ['glitter', 2], ['oil', engine.WASHED]]);
  assert.equal(dressed[0], Finish.dress(fills, { look: 'oil' })[0]);
  assert.deepEqual(plain(fills), before);
  assert.equal(Finish.dress(fills, null), fills);
  assert.equal(Finish.dress(fills, { bare: true }), fills);
});

test('윤곽선을 지운 종이는 칸을 그대로 두고 선이 있던 자리까지 색이 이어진다', () => {
  const page = createQuarters();
  const bare = PaintPage.removeLines(page);
  assert.equal(bare.cells.length, page.cells.length);
  assert.ok(page.labels.every((label, pos) => !label || bare.labels[pos] === label));
  const session = PaintEngine.createPaintSession(bare);
  session.applyFills(quarterFills({ v: 2 }));
  const middle = Array.from({ length: 30 }, (_, i) => colorAt(session, 70 + i, 30).join());
  assert.deepEqual([...new Set(middle)].sort(), [[0xE0, 0x58, 0x4F], [0x3E, 0x6F, 0xB0]].map((color) => color.join()).sort());
  assert.equal(page.lineAlpha[30 * 160 + 79], 255);
});

test('윤곽선을 지워도 대칭으로 칠한 기록이 다른 칸을 칠하지 않는다', () => {
  const page = createQuarters();
  // 좌우로 뒤집은 자리가 선 위에 떨어지는 기록. 그림이 정확한 대칭이 아니면 생긴다.
  const width = page.width;
  const labels = Uint16Array.from(page.labels);
  const lineAlpha = Uint8Array.from(page.lineAlpha);
  const mirror = 20 * width + (width - 1 - 20);
  labels[mirror] = 0;
  lineAlpha[mirror] = 255;
  const lined = PaintPage.createPaintPage({ width, height: page.height, base: page.base, lineAlpha, labels });
  const bare = PaintEngine.createPaintSession(PaintPage.removeLines(lined));
  bare.applyFills([{ x: 20, y: 20, color: RED, v: 2, r: [1, 1] }]);
  assert.deepEqual(colorAt(bare, 40, 30), [0xE0, 0x58, 0x4F]);
  assert.deepEqual(colorAt(bare, 120, 30), [255, 255, 255]);
});

test('까맣게 메운 자리는 윤곽선을 지워도 통째로 남고, 다 그려진 그림의 선은 지우지 않는다', () => {
  const { Finish, PaintPage: pages } = loadScripts([...ENGINE, 'js/utils/finish.js']);
  const { width, height, base, lineAlpha, labels } = createQuarters();
  // 네 칸이 만나는 가운데를 지름 48 의 까만 원으로 메운다.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (Math.hypot(x - 79.5, y - 59) > 24) continue;
    const pos = y * width + x;
    lineAlpha[pos] = 255;
    labels[pos] = 0;
    base.fill(0, pos * 4, pos * 4 + 3);
  }
  const page = pages.createPaintPage({ width, height, base, lineAlpha, labels });
  const bare = pages.removeLines(page);
  for (let turn = 0; turn < 24; turn++) {
    const at = (far) => Math.round(59 + Math.sin(turn * Math.PI / 12) * far) * width + Math.round(79.5 + Math.cos(turn * Math.PI / 12) * far);
    assert.equal(bare.lineAlpha[at(20)], 255, `원 안 ${turn}`);
    assert.equal(bare.lineAlpha[at(30)], 0, `원 밖 ${turn}`);
  }
  page.isPicture = true;
  assert.equal(Finish.createSession(page, { look: 'oil', bare: true }).page, page);
});

test('예전 그림은 붓이나 지우개를 써도 채우는 방식이 바뀌지 않는다', () => {
  const { pickLook, LATEST, FLAT } = PaintEngine;
  const stroke = { x: 20, y: 20, color: RED, v: 4, w: 10, s: '00000' };
  const wipe = { x: 20, y: 20, color: '#FFFFFF', m: 'erase', v: 4 };
  assert.equal(pickLook([]), LATEST);
  assert.equal(pickLook([stroke]), LATEST);
  assert.equal(pickLook([{ x: 20, y: 20, color: RED }, stroke, wipe]), FLAT);
  assert.equal(pickLook([{ x: 20, y: 20, color: RED, m: 'water', v: 3 }, wipe, { ...stroke, s: undefined, to: BLUE, g: [0, 0, 1, 1] }]), 3);
  assert.equal(pickLook([{ x: 20, y: 20, color: RED, v: LATEST }]), LATEST);
});
