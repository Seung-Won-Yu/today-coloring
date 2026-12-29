// 붓질, 그라데이션, 대칭
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ENGINE, loadScripts, plain } from './helpers.mjs';

const { PaintEngine, PaintPage, Stroke, Symmetry, Materials, Rub } = loadScripts(ENGINE);
const RED = '#E0584F';
const BLUE = '#3E6FB0';

// 가운데 십자 선으로 나뉜 네 칸
function createPage(width = 160, height = 160) {
  const base = new Uint8ClampedArray(width * height * 4).fill(255);
  const lineAlpha = new Uint8Array(width * height);
  const labels = new Uint16Array(width * height);
  const isLine = (at, length) => at < 2 || at >= length - 2 || Math.abs(at + 0.5 - length / 2) <= 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const pos = y * width + x;
    if (isLine(x, width) || isLine(y, height)) {
      lineAlpha[pos] = 255;
      base.fill(0, pos * 4, pos * 4 + 3);
    } else labels[pos] = 1 + (x > width / 2 ? 1 : 0) + (y > height / 2 ? 2 : 0);
  }
  return PaintPage.createPaintPage({ width, height, base, lineAlpha, labels });
}

// 손으로 긋듯 점을 하나씩 넣는다.
function draw(session, look, points) {
  const [first] = points;
  const stroke = session.openStroke({ x: Math.floor(first[0]), y: Math.floor(first[1]), color: RED, v: 4, w: 24, ...look });
  const recorder = Stroke.createRecorder(3, stroke.add);
  points.forEach(([x, y, p = 0.6]) => {
    recorder.add(x, y, p);
    stroke.flush();
  });
  return stroke.end(recorder.end()).fill;
}
const zigzag = (x, y, size = 40) => Array.from({ length: 12 }, (_, index) => [x + (index % 2 ? size : 0), y + index * 4, 0.3 + index * 0.05]);
const again = (page, fills) => {
  const session = PaintEngine.createPaintSession(page);
  session.applyFills(plain(fills));
  return session;
};
const colorAt = (session, x, y) => [...session.pixels.slice((y * session.width + x) * 4, (y * session.width + x) * 4 + 3)];
const TOOLS = Object.keys(Materials.CODES);

test('적은 점을 다시 읽으면 같은 자리와 힘이 나온다', () => {
  const seen = [];
  const recorder = Stroke.createRecorder(2, (point) => seen.push(point));
  [[3.4, 7.1, 0], [40, 90, 1], [41, 90, 0.5], [895.9, 1199.2, 0.25]].forEach((point) => recorder.add(...point));
  const text = recorder.end();
  assert.ok(Stroke.isStroke(text));
  assert.deepEqual(plain(Stroke.readPoints(text)), plain(seen));
  assert.deepEqual([seen.at(-1).x, seen.at(-1).y], [896, 1199]);
  ['', 'abc', 'abcde!gh', 12, null].forEach((bad) => assert.equal(Stroke.isStroke(bad), false));
});

test('도구마다 손으로 그은 그림과 기록에서 다시 그린 그림이 픽셀까지 같다', () => {
  const page = createPage();
  [4, PaintEngine.LATEST].forEach((v) => TOOLS.forEach((name) => {
    const m = name === 'marker' ? undefined : name;
    const live = PaintEngine.createPaintSession(page);
    const fills = [{ x: 20, y: 20, color: BLUE, v: 3, m: 'pencil' }];
    live.applyFills(fills);
    fills.push(draw(live, { m, v }, zigzag(20, 12)), draw(live, { m, v, color: '#F6C84C', o: 60 }, zigzag(30, 20)));
    assert.equal(live.applyFills(fills), null, '이미 그린 붓질은 다시 그리지 않는다');
    assert.deepEqual(live.pixels, again(page, fills).pixels, `${name} v${v}`);
  }));
});

test('쌓이는 방식이 생기기 전에 적은 붓질은 그때 모습 그대로 열린다', () => {
  const page = createPage();
  const print = (v) => {
    const hash = createHash('sha256');
    TOOLS.forEach((name) => {
      const session = PaintEngine.createPaintSession(page);
      const m = name === 'marker' ? undefined : name;
      session.applyFills([{ x: 120, y: 20, color: BLUE, v, m: 'oil' }]);
      draw(session, { m, v }, zigzag(20, 12));
      draw(session, { m, v, color: BLUE, w: 34, o: 70, f: 1 }, zigzag(50, 60, 60));
      hash.update(session.pixels);
    });
    return hash.digest('hex').slice(0, 16);
  };
  // 2026-12-29 에 공개한 판이 그린 그림의 지문. 바꾸지 않는다.
  assert.deepEqual([4, 5].map(print), ['96e095e2acdd8e4a', '53a0908f2bda4be6']);
});

test('v 6 으로 적은 붓질은 다른 재료 위에 겹친 것까지 그때 모습 그대로 열린다', () => {
  const page = createPage();
  const hash = createHash('sha256');
  TOOLS.filter(Rub.canRub).forEach((m) => ['oil', 'pencil'].forEach((under) => {
    const session = PaintEngine.createPaintSession(page);
    draw(session, { m: under, v: 6, color: RED }, zigzag(14, 14, 50));
    draw(session, { m, v: 6, color: BLUE, w: 20, o: 80 }, zigzag(20, 20, 40));
    hash.update(session.pixels);
  }));
  // 2026-12-29 11시에 공개한 판(025ab01)이 그린 그림의 지문. 바꾸지 않는다.
  assert.equal(hash.digest('hex').slice(0, 16), '51c01d2e4f982e34');
});

test('문질러 쌓이는 재료는 지나갈 때마다 달라지고, 손을 뗐다 다시 문질러도 이어서 쌓인다', () => {
  const page = createPage();
  // 손에서 오는 점처럼 촘촘하게 오간다.
  const back = (times) => Array.from({ length: times * 8 + 1 }, (_, index) => [14 + 52 * (1 - Math.abs(index / 8 % 2 - 1)), 40]);
  // 한가운데의 짙기와, 엔진이 잰 쌓인 정도(소리와 진동이 따라가는 값)
  const rub = (session, look, times) => {
    let fullness = 0;
    const { openStroke } = session;
    draw({ ...session, openStroke: (fill) => {
      const stroke = openStroke(fill);
      return { ...stroke, end: (text) => { const done = stroke.end(text); fullness = stroke.fullness(); return done; } };
    } }, look, back(times));
    let sum = 0;
    for (let y = 36; y < 44; y++) for (let x = 30; x < 50; x++) sum += 765 - colorAt(session, x, y).reduce((all, value) => all + value);
    return { dark: sum / 160, fullness, pixels: session.pixels };
  };
  const names = TOOLS.filter(Rub.canRub);
  assert.deepEqual(TOOLS.filter((name) => !Rub.canRub(name)), ['erase', 'blend']);
  // 유화는 짙어지는 대신 두꺼워지고, 금속과 반짝이는 문지를수록 빛난다.
  const isBright = (m) => ['oil', 'metal', 'glitter'].includes(m);
  names.forEach((m) => {
    const look = { m, v: PaintEngine.LATEST, color: BLUE };
    const [once, thrice, many] = [1, 3, 9].map((times) => rub(PaintEngine.createPaintSession(page), look, times));
    assert.ok(thrice.fullness > once.fullness * 1.1 && many.fullness > thrice.fullness, `${m}: ${once.fullness} ${thrice.fullness} ${many.fullness}`);
    assert.notDeepEqual(thrice.pixels, many.pixels, m);
    if (!isBright(m)) assert.ok(thrice.dark > once.dark * 1.1 && many.dark > thrice.dark, `${m}: ${once.dark} ${thrice.dark} ${many.dark}`);
    const session = PaintEngine.createPaintSession(page);
    const steps = [0, 1, 2].map(() => rub(session, look, 1));
    const grown = isBright(m) ? 'fullness' : 'dark';
    assert.ok(steps[1][grown] > steps[0][grown] && steps[2][grown] > steps[1][grown], `${m}: ${steps.map((step) => step[grown])}`);
    assert.equal(PaintEngine.pickStrokeLook(m), PaintEngine.LATEST);
  });
  // 쌓이지 않는 도구는 앞 번호로 적는다. 나중에 방식이 바뀌어도 그 붓질은 그대로 열린다.
  ['erase', 'blend'].forEach((name) => assert.equal(PaintEngine.pickStrokeLook(name), 5));
});

test('쌓은 붓질을 되돌리고 지워도 두께가 남지 않는다', () => {
  const page = createPage();
  TOOLS.filter(Rub.canRub).forEach((m) => {
    const look = { m, v: PaintEngine.LATEST, color: BLUE };
    const light = [[14, 40], [66, 40]];
    const fresh = PaintEngine.createPaintSession(page);
    const only = draw(fresh, look, light);
    const session = PaintEngine.createPaintSession(page);
    const heavy = draw(session, look, zigzag(14, 14, 50));
    session.applyFills([heavy]);
    session.applyFills([]);
    session.applyFills([only]);
    assert.deepEqual(session.pixels, fresh.pixels, m);
    const wiped = [heavy, { x: 40, y: 40, color: '#FFFFFF', m: 'erase', v: 6 }, only];
    session.applyFills(wiped);
    assert.deepEqual(session.pixels, fresh.pixels, `${m} 지운 뒤`);
  });
});

test('붓질은 시작한 칸을 벗어나지 않고, 선을 넘기로 하면 옆 칸에도 칠해진다', () => {
  const page = createPage();
  const cross = [[40, 40], [120, 40]];
  const inside = PaintEngine.createPaintSession(page);
  draw(inside, { m: 'marker' }, cross);
  assert.notDeepEqual(colorAt(inside, 60, 40), [255, 255, 255]);
  assert.deepEqual(colorAt(inside, 110, 40), [255, 255, 255]);
  assert.deepEqual(colorAt(inside, 80, 40), [0, 0, 0]);
  const free = PaintEngine.createPaintSession(page);
  const fill = draw(free, { m: 'marker', f: 1 }, cross);
  assert.notDeepEqual(colorAt(free, 110, 40), [255, 255, 255]);
  assert.deepEqual(colorAt(free, 80, 40), [0, 0, 0]);
  assert.deepEqual(free.pixels, again(page, [fill]).pixels);
});

test('되돌리면 긋기 전으로, 다시 넣으면 그은 뒤로 돌아온다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const fills = [{ x: 20, y: 20, color: BLUE, v: 3, m: 'water' }];
  session.applyFills(fills);
  const steps = [session.pixels.slice()];
  ['pencil', 'blend', 'erase', 'metal', 'air'].forEach((m) => {
    fills.push(draw(session, { m }, zigzag(20, 12)));
    steps.push(session.pixels.slice());
  });
  for (let count = fills.length - 1; count > 0; count--) {
    session.applyFills(fills.slice(0, count));
    assert.deepEqual(session.pixels, steps[count - 1], `${count}번째까지`);
  }
  session.applyFills(fills.slice(0, 3));
  assert.deepEqual(session.pixels, steps[2]);
  session.applyFills([]);
  assert.deepEqual([...session.pixels], [...page.base]);
});

test('칸을 새로 채우면 그 칸의 붓질이 덮이고, 옆 칸의 붓질은 그대로다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const fills = [draw(session, { m: 'crayon' }, zigzag(20, 12)), draw(session, { m: 'crayon' }, zigzag(100, 12))];
  const beside = colorAt(session, 110, 30);
  fills.push({ x: 20, y: 20, color: BLUE, v: 2 });
  session.applyFills(fills);
  assert.deepEqual(colorAt(session, 30, 30), [0x3E, 0x6F, 0xB0]);
  assert.deepEqual(colorAt(session, 110, 30), beside);
  assert.deepEqual(session.pixels, again(page, fills).pixels);
});

test('붓으로 절반 넘게 채운 칸만 칠한 칸으로 세고, 지우면 다시 빈칸이 된다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  draw(session, { m: 'marker', w: 10 }, [[10, 10], [60, 10]]);
  assert.equal(session.getProgress().done, 0);
  const rows = Array.from({ length: 8 }, (_, row) => [[4, 8 + row * 9], [74, 8 + row * 9]]).flat();
  draw(session, { m: 'marker', w: 20 }, rows);
  assert.equal(session.getProgress().done, 1);
  draw(session, { m: 'erase', w: 30 }, rows);
  assert.equal(session.getProgress().done, 0);
  assert.deepEqual(colorAt(session, 40, 40), [255, 255, 255]);
});

test('지우개로 칸을 톡 누르면 그 칸이 비고, 되돌리면 돌아온다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const fills = [{ x: 20, y: 20, color: BLUE, v: 3 }, { x: 120, y: 20, color: RED, v: 3 }, { x: 20, y: 20, color: '#FFFFFF', m: 'erase', v: 4 }];
  session.applyFills(fills);
  assert.equal(session.getProgress().done, 1);
  assert.deepEqual(colorAt(session, 30, 30), [255, 255, 255]);
  session.applyFills(fills.slice(0, 2));
  assert.equal(session.getProgress().done, 2);
  assert.deepEqual(colorAt(session, 30, 30), [0x3E, 0x6F, 0xB0]);
});

test('그라데이션은 두 색을 잇고, 칸 밖으로 나가지 않는다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const fill = { x: 40, y: 40, color: RED, to: BLUE, g: [6, 40, 74, 40], v: 4 };
  session.tryFill({ ...fill, g: [40, 6, 40, 74] });
  session.tryFill(null);
  assert.deepEqual([...session.pixels], [...page.base]);
  session.applyFills([fill]);
  const [left, , right] = [[4, 40], [40, 40], [75, 40]].map(([x, y]) => colorAt(session, x, y));
  assert.ok(Math.abs(left[0] - 0xE0) < 6 && Math.abs(right[2] - 0xB0) < 6, `${left} ${right}`);
  assert.deepEqual(colorAt(session, 110, 40), [255, 255, 255]);
  assert.equal(session.getProgress().done, 1);
  assert.deepEqual(session.pixels, again(page, [fill]).pixels);
});

test('대칭인 그림을 알아보고, 한 번에 짝이 되는 칸까지 칠하고 되돌린다', () => {
  const page = createPage();
  assert.deepEqual(plain(Symmetry.findSymmetry(page)), [4, 1]);
  const session = PaintEngine.createPaintSession(page);
  const r = [4, 0];
  const fills = [{ x: 20, y: 20, color: BLUE, v: 3, r }];
  assert.equal(session.imagesOf(fills[0]).length, 4);
  session.applyFills(fills);
  assert.equal(session.getProgress().left, 0);
  const before = session.pixels.slice();
  fills.push(draw(session, { m: 'marker', r, w: 12 }, [[30, 20], [50, 20]]));
  // 네 귀퉁이에 같은 붓질이 돌아가며 생긴다.
  [[40, 20], [139, 40], [119, 139], [20, 119]].forEach(([x, y]) => assert.notDeepEqual(colorAt(session, x, y), [0x3E, 0x6F, 0xB0], `${x},${y}`));
  assert.deepEqual(session.pixels, again(page, fills).pixels);
  session.applyFills(fills.slice(0, 1));
  assert.deepEqual(session.pixels, before);
});

test('자리의 색을 집는다', () => {
  const session = PaintEngine.createPaintSession(createPage());
  assert.equal(session.colorNear(20, 20), null);
  session.applyFills([{ x: 20, y: 20, color: BLUE, m: 'pencil', v: 3 }]);
  assert.equal(session.colorNear(30, 30), BLUE);
  draw(session, { m: 'marker', w: 30 }, [[20, 20], [60, 60]]);
  assert.match(session.colorNear(40, 40), /^#[0-9A-F]{6}$/);
  assert.notEqual(session.colorNear(40, 40), BLUE);
});

test('붓질한 칸을 톡 지워도 그 뒤에 칠한 옆 칸은 그대로다', () => {
  const page = createPage();
  const session = PaintEngine.createPaintSession(page);
  const fills = [draw(session, { m: 'pencil', w: 40 }, [[60, 30], [74, 50]])];
  fills.push({ x: 120, y: 40, color: BLUE, v: 2 });
  session.applyFills(fills);
  fills.push({ x: 60, y: 30, color: '#FFFFFF', m: 'erase', v: 4 });
  session.applyFills(fills);
  assert.deepEqual(colorAt(session, 84, 40), [0x3E, 0x6F, 0xB0]);
  assert.deepEqual(session.pixels, again(page, fills).pixels);
});

// 이름, v, 붓, 채우는 재료, 몇 번 섞는지
const MIXED = [
  ['검은 선', 4, ['pencil', 'water', 'oil', 'erase', 'blend', 'blend'], ['pencil', 'oil'], 160],
  ['물드는 선', PaintEngine.LATEST, ['pencil', 'water', 'oil', 'erase', 'blend', 'blend'], ['pencil', 'oil'], 160],
  ['유리와 섞어서', PaintEngine.LATEST, ['glass', 'crayon', 'erase', 'glass'], ['glass', 'water'], 160],
  ['나머지 재료', PaintEngine.LATEST, ['crayon', 'marker', 'air', 'metal', 'glitter', 'glass', 'oil'], ['metal', 'marker'], 90]
];
for (const [name, v, tips, fillings, steps] of MIXED) test(`긋고 채우고 지우고 되돌리기를 아무렇게나 섞어도 다시 연 그림과 같다 (${name})`, () => {
  const page = createPage();
  let seed = 20261228;
  const random = (size) => (seed = seed * 48271 % 2147483647) % size;
  const pick = (list) => list[random(list.length)];
  const spot = () => [4 + random(152), 4 + random(152), 0.2 + random(80) / 100];
  const session = PaintEngine.createPaintSession(page);
  let fills = [];
  for (let step = 0; step < steps; step++) {
    const inside = { x: 10 + random(2) * 80 + random(60), y: 10 + random(2) * 80 + random(60) };
    const kind = random(10);
    if (kind < 5) {
      const points = [[inside.x, inside.y, 0.5], ...Array.from({ length: 1 + random(4) }, spot)];
      fills = [...fills, draw(session, { v, m: pick(tips), w: 8 + random(40), color: pick([RED, BLUE]), ...(random(2) ? { f: 1 } : {}) }, points)];
    } else if (kind < 7) fills = [...fills, { ...inside, color: pick([RED, BLUE, '#F6C84C']), m: pick(fillings), v }];
    else if (kind < 8) fills = [...fills, { ...inside, color: '#FFFFFF', m: 'erase', v }];
    else fills = fills.slice(0, Math.max(0, fills.length - 1 - random(2)));
    session.applyFills(fills);
    assert.deepEqual(session.pixels, again(page, fills).pixels, `${step}번째`);
  }
});

test('첫 붓질을 미리 연습해도 그림에 흔적이 남지 않고, 긋는 중에는 끼어들지 않는다', () => {
  const page = createPage();
  const warm = (session, m) => { let count = 0; while (session.warmUp(m)) assert.ok(++count < 30); };
  TOOLS.filter(Rub.canRub).forEach((m) => {
    const look = { m, v: PaintEngine.LATEST, color: BLUE };
    const plain = PaintEngine.createPaintSession(page);
    const first = draw(plain, look, zigzag(14, 14, 50));
    plain.applyFills([first]);
    const session = PaintEngine.createPaintSession(page);
    session.applyFills([first]);
    warm(session, m);
    assert.deepEqual(session.pixels, plain.pixels, m);
    const next = { ...look, color: '#F2C14E' };
    draw(plain, next, zigzag(20, 20, 40));
    // 긋는 도중에 준비가 돌아도 결과가 같아야 한다.
    const busy = PaintEngine.createPaintSession(page);
    busy.applyFills([first]);
    const { openStroke } = busy;
    draw({ ...busy, openStroke: (fill) => { const stroke = openStroke(fill); return { ...stroke, add: (point) => { stroke.add(point); busy.warmUp(m); } }; } }, next, zigzag(20, 20, 40));
    assert.deepEqual(busy.pixels, plain.pixels, `${m} 긋는 중`);
  });
});

test('톡 찍기만 해도 점이 남고, 다른 재료의 두께를 제가 문지른 것으로 세지 않는다', () => {
  const page = createPage();
  const settled = (session, fill, points) => {
    let fullness = 0;
    draw({ ...session, openStroke: (each) => {
      const stroke = session.openStroke(each);
      return { ...stroke, end: (text) => { const done = stroke.end(text); fullness = stroke.fullness(); return done; } };
    } }, fill, points);
    return fullness;
  };
  TOOLS.filter(Rub.canRub).forEach((m) => {
    const look = { m, v: PaintEngine.LATEST, color: BLUE };
    const tapped = PaintEngine.createPaintSession(page);
    draw(tapped, look, [[40, 40]]);
    let dark = 0;
    for (let y = 36; y < 45; y++) for (let x = 36; x < 45; x++) dark += 765 - colorAt(tapped, x, y).reduce((all, value) => all + value);
    assert.ok(dark / 81 > 40, `${m} 점: ${dark / 81}`);
  });
  ['pencil', 'crayon', 'marker', 'air', 'metal', 'glitter', 'glass'].forEach((m) => {
    const look = { m, v: PaintEngine.LATEST, color: BLUE };
    const line = [[20, 40], [60, 40]];
    const bare = settled(PaintEngine.createPaintSession(page), look, line);
    const over = PaintEngine.createPaintSession(page);
    draw(over, { ...look, m: 'oil', color: RED }, zigzag(16, 16, 48));
    assert.ok(Math.abs(settled(over, look, line) - bare) < 0.02, `${m} 유화 위: ${bare}`);
  });
});
