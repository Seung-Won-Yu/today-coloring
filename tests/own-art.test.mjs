import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorage, loadScripts, plain } from './helpers.mjs';

const { PaintEngine, Sketch } = loadScripts(['js/utils/texture.js', 'js/utils/paint.js', 'js/utils/sketch.js']);
const { ARTWORKS } = loadScripts(['js/data/lineart.js', 'js/data/artworks.js']);
const WIDTH = 300;
const HEIGHT = 400;

// (x, y) 의 색을 돌려주는 함수로 그림을 만든다. 사진처럼 조금씩 얼룩지게 한다.
function createPicture(colorAt, grain = 0) {
  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4).fill(255);
  let seed = 7;
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const noise = (seed / 2147483648 - 0.5) * grain;
    colorAt(x, y).forEach((value, k) => { rgba[(y * WIDTH + x) * 4 + k] = value + noise; });
  }
  return rgba;
}

const readCells = (rgba) => PaintEngine.createPaintPage(PaintEngine.readOwnArt(rgba, WIDTH, HEIGHT));
const cellAt = (page, x, y) => page.labels[y * WIDTH + x];
const inBall = (x, y, r = 80) => Math.hypot(x - 150, y - 170) < r;
const landscape = createPicture((x, y) => inBall(x, y) ? [214, 60, 48] : y < 260 ? [120, 176, 226] : [70, 130, 64], 14);

// 종이에 연필로 그린 원. 아래쪽 14px 이 끊겨 있고 종이에는 그늘이 졌다.
const drawing = createPicture((x, y) => {
  const paper = 236 - y * 0.09;
  const isGap = y > 170 && Math.abs(x - 150) < 7;
  const value = !isGap && Math.abs(Math.hypot(x - 150, y - 170) - 80) < 2.4 ? 70 : paper;
  return [value, value, value];
}, 6);

test('사진과 선 그림을 알아서 구분한다', () => {
  assert.equal(Sketch.looksLikeLines(landscape, WIDTH, HEIGHT), false);
  assert.equal(Sketch.looksLikeLines(drawing, WIDTH, HEIGHT), true);
});

test('사진의 물체마다 서로 다른 닫힌 칸이 된다', () => {
  const { rgba, colors } = Sketch.draw({ rgba: landscape, width: WIDTH, height: HEIGHT, kind: 'photo', detail: 'medium' });
  const page = readCells(rgba);
  const [sky, ball, field] = [cellAt(page, 30, 40), cellAt(page, 150, 170), cellAt(page, 150, 360)];
  assert.equal(new Set([sky, ball, field]).size, 3);
  assert.ok(sky && ball && field);
  assert.ok(page.cells.length >= 3 && page.cells.length < 12, `칸 ${page.cells.length}개`);
  assert.ok(colors.length >= 3 && colors.every((color) => /^#[0-9A-F]{6}$/i.test(color)));
});

test('손으로 그은 선이 끊겨 있어도 안과 밖이 따로 칠해진다', () => {
  const { rgba } = Sketch.draw({ rgba: drawing, width: WIDTH, height: HEIGHT, kind: 'lines', detail: 'normal' });
  const page = readCells(rgba);
  assert.ok(cellAt(page, 150, 170));
  assert.notEqual(cellAt(page, 150, 170), cellAt(page, 20, 20));
  // 그늘진 종이가 회색으로 남지 않는다.
  assert.equal(rgba[(380 * WIDTH + 20) * 4], 255);
});

test('종이를 찍은 사진 둘레에 흰 여백이 있어도 종이 가장자리가 까맣게 되지 않는다', () => {
  const rgba = createPicture((x, y) => y < 40 || y > 360 ? [255, 255, 255] : Math.abs(Math.hypot(x - 150, y - 200) - 80) < 2.4 ? [60, 60, 60] : [188, 186, 176]);
  const made = Sketch.draw({ rgba, width: WIDTH, height: HEIGHT, kind: 'lines', detail: 'faint' }).rgba;
  const darkRows = [38, 42, 46, 354, 358, 362].filter((y) => made[(y * WIDTH + 20) * 4] < 250);
  assert.deepEqual(darkRows, []);
});

test('내 도안의 아주 작은 칸은 까맣게 메우지 않고 가까운 칸과 함께 칠한다', () => {
  const rgba = createPicture((x, y) => {
    const d = Math.hypot(x - 150, y - 200);
    return Math.abs(d - 7) < 2 ? [0, 0, 0] : [255, 255, 255];
  });
  const page = readCells(rgba);
  assert.equal(page.cells.length, 1);
  assert.equal(cellAt(page, 150, 200), cellAt(page, 20, 20));
  assert.equal(page.base[(200 * WIDTH + 150) * 4], 255);
});

// ── 저장 ──

const OWN = { id: 'own-1', title: '내 도안 1', category: '내 도안', difficulty: 'easy', set: 'blossom', version: '1', isLineArt: true, isOwn: true };
const fill = { x: 10, y: 20, color: '#E0584F', v: 2 };
function openWith(storage, ownArts) {
  const app = loadScripts(['js/data/lineart.js', 'js/data/artworks.js', 'js/utils/storage.js'], { localStorage: storage });
  app.OWN_ARTWORKS = ownArts;
  return app.AppStorage;
}

test('내 도안에 칠한 기록과 작품이 저장되고 다시 열린다', () => {
  const storage = createStorage();
  const app = openWith(storage, [OWN]);
  app.saveProgressEntry(OWN.id, { fills: [fill], undoDepth: 1, percent: 40 });
  assert.deepEqual(plain(openWith(storage, [OWN]).loadProgress()[OWN.id].fills), [fill]);
});

test('내 도안을 읽지 못한 날에도 칠한 기록은 저장소에 남는다', () => {
  const storage = createStorage();
  openWith(storage, [OWN]).saveProgressEntry(OWN.id, { fills: [fill], undoDepth: 1 });
  const lost = openWith(storage, []);
  assert.equal(plain(lost.loadProgress())[OWN.id], undefined);
  lost.saveProgressEntry('vertical-05', { fills: [fill], undoDepth: 1 });
  assert.deepEqual(plain(openWith(storage, [OWN]).loadProgress()[OWN.id].fills), [fill]);
});

test('내 도안을 지우면 그 도안의 기록과 작품만 사라진다', () => {
  const keep = { id: 'g2', artId: 'vertical-02', fills: [fill], date: 2, artworkVersion: '1' };
  const storage = createStorage({ sori_gallery_v1: JSON.stringify([keep, { ...keep, id: 'g1', artId: OWN.id, date: 1 }]) });
  const app = openWith(storage, [OWN]);
  app.saveProgressEntry(OWN.id, { fills: [fill], undoDepth: 1 });
  app.saveProgressEntry('vertical-05', { fills: [fill], undoDepth: 1 });
  assert.deepEqual(plain(app.forgetArtwork(OWN.id)).map((item) => item.artId), ['vertical-02']);
  assert.deepEqual(Object.keys(storage.json('sori_progress_v1')), ['vertical-05']);
});

test('도안이 먼저 지워진 뒤에도 그 도안의 작품을 함께 비운다', () => {
  const item = { id: 'g1', artId: OWN.id, fills: [fill], date: 1, artworkVersion: '1' };
  const storage = createStorage({ sori_gallery_v1: JSON.stringify([item, { ...item, id: 'g2', artId: 'own-2' }]) });
  openWith(storage, []).forgetArtwork(OWN.id);
  assert.deepEqual(storage.json('sori_gallery_v1').map((kept) => kept.artId), ['own-2']);
});

test('내 도안의 이름은 앱에 든 도안의 이름을 가리지 않는다', () => {
  const app = loadScripts(['js/data/lineart.js', 'js/data/artworks.js']);
  app.OWN_ARTWORKS = [OWN];
  assert.equal(app.findArtwork(OWN.id), OWN);
  assert.equal(app.findArtwork('vertical-02').title, ARTWORKS.find((art) => art.id === 'vertical-02').title);
  assert.equal(app.findArtwork('없는 도안'), null);
});
