import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createStorage, loadScripts, plain } from './helpers.mjs';

const { PaintPage, Sketch } = loadScripts(['js/utils/texture.js', 'js/utils/paint-page.js', 'js/utils/sketch.js']);
const { ARTWORKS } = loadScripts(['js/data/lineart.js', 'js/data/artworks.js']);
const WIDTH = 300;
const HEIGHT = 400;

// 사진을 도안으로 바꾸는 시험은 photo-art.test.mjs 에 있다.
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

const readCells = (rgba) => PaintPage.createPaintPage(PaintPage.readOwnArt(rgba, WIDTH, HEIGHT));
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

test('손으로 그은 선이 끊겨 있어도 안과 밖이 따로 칠해진다', () => {
  const { rgba } = Sketch.convert({ rgba: drawing, width: WIDTH, height: HEIGHT, kind: 'lines', detail: 'normal' });
  const page = readCells(rgba);
  assert.ok(cellAt(page, 150, 170));
  assert.notEqual(cellAt(page, 150, 170), cellAt(page, 20, 20));
  // 그늘진 종이가 회색으로 남지 않는다.
  assert.equal(rgba[(380 * WIDTH + 20) * 4], 255);
});

test('종이를 찍은 사진 둘레에 흰 여백이 있어도 종이 가장자리가 까맣게 되지 않는다', () => {
  const rgba = createPicture((x, y) => y < 40 || y > 360 ? [255, 255, 255] : Math.abs(Math.hypot(x - 150, y - 200) - 80) < 2.4 ? [60, 60, 60] : [188, 186, 176]);
  const made = Sketch.convert({ rgba, width: WIDTH, height: HEIGHT, kind: 'lines', detail: 'faint' }).rgba;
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

// ── 저장해 둔 도안 ──

// 시험에 필요한 만큼만 흉내 낸 IndexedDB
function createDatabase(records) {
  const later = (request, result) => { setTimeout(() => { request.result = result; request.onsuccess?.(); }); return request; };
  const store = {
    getAll: () => ({ result: [...records] }),
    put: (record) => { records.push(record); return { result: record.id }; }
  };
  const database = {
    transaction() {
      const transaction = { objectStore: () => store };
      setTimeout(() => transaction.oncomplete());
      return transaction;
    }
  };
  return { open: () => later({}, database) };
}
const openOwnArt = (records) => loadScripts(['js/utils/own-art.js'], { indexedDB: createDatabase(records), setTimeout, AppStorage: { keepSafe() {} }, Blob, URL });

test('예전에 사진으로 만든 도안이 그대로 열린다', async () => {
  const bytes = new Uint8Array([1, 2, 3]).buffer;
  const colors = ['#112233', '#445566', '#778899', '#AABBCC', '#DDEEFF'];
  const app = openOwnArt([
    { id: 'own-1', title: '우리 집', createdAt: 1, line: bytes, photo: bytes, colors, difficulty: 'hard' },
    { id: 'own-2', title: '손그림', createdAt: 2, line: bytes, photo: null, colors: null, difficulty: 'easy' }
  ]);
  const [drawing, photo] = await app.OwnArt.load();
  assert.deepEqual([photo.title, photo.difficulty, photo.set, photo.isVector, photo.isEndless, photo.planSrc], ['우리 집', 'hard', 'own', false, false, null]);
  assert.match(photo.photoSrc, /^blob:/);
  assert.deepEqual(plain(photo.ownSet.colors.map(({ c }) => c)), colors);
  assert.deepEqual([drawing.title, drawing.set, drawing.photoSrc, drawing.isVector], ['손그림', 'blossom', null, false]);
});

test('끝없는 도안은 정해 둔 색 조합과 함께 저장되고 다시 열린다', async () => {
  const records = [];
  const app = openOwnArt(records);
  app.OWN_ARTWORKS = [];
  await app.OwnArt.add({ title: '만다라', line: new ArrayBuffer(4), photo: new ArrayBuffer(4), colors: null, difficulty: 'normal', set: 'ocean', isVector: true });
  const [art] = await openOwnArt(records).OwnArt.load();
  assert.deepEqual([art.title, art.set, art.isVector, art.isEndless, art.photoSrc, art.ownSet], ['만다라', 'ocean', true, true, null, null]);
  assert.match(art.planSrc, /^blob:/);
});

test('사진 도안은 원본 사진과 칠할 색을 따로 저장하고 다시 연다', async () => {
  const records = [];
  const app = openOwnArt(records);
  app.OWN_ARTWORKS = [];
  const bytes = () => new ArrayBuffer(4);
  await app.OwnArt.add({ title: '바닷가', line: bytes(), photo: bytes(), plan: bytes(), colors: ['#112233', '#445566', '#778899', '#AABBCC', '#DDEEFF'], difficulty: 'normal', isVector: true });
  const [art] = await openOwnArt(records).OwnArt.load();
  assert.deepEqual([art.title, art.set, art.isVector, art.isEndless], ['바닷가', 'own', true, false]);
  assert.match(art.planSrc, /^blob:/);
  assert.match(art.photoSrc, /^blob:/);
  assert.notEqual(art.planSrc, art.photoSrc);
});

test('다른 기기에서 만든 도안을 더하고, 이미 있는 도안과 말이 안 되는 도안은 건너뛴다', async () => {
  const from = openOwnArt([
    { id: 'own-1', title: '우리 집', createdAt: 1, line: new ArrayBuffer(4), photo: null, colors: null, difficulty: 'hard' },
    { id: 'own-3', title: '바다', createdAt: 3, line: new ArrayBuffer(6), photo: new ArrayBuffer(2), colors: null, difficulty: 'easy', set: 'ocean', isVector: true }
  ]);
  const records = [{ id: 'own-1', title: '이름을 바꾼 집', createdAt: 1, line: new ArrayBuffer(4), photo: null, colors: null, difficulty: 'hard' }];
  const app = openOwnArt(records);
  await app.OwnArt.load();
  // 앱은 vm 안의 ArrayBuffer 만 자기 것으로 안다.
  const carried = (await from.OwnArt.exportAll()).map((record) => ({ ...record, line: vm.runInContext(`new ArrayBuffer(${record.line.byteLength})`, app) }));
  const broken = [{ id: '../x', line: carried[0].line }, { id: 'own-9', title: '선이 없다', line: 'abc' }];
  assert.deepEqual(plain(await app.OwnArt.importAll([...carried, ...broken])), { added: 1, saved: true });
  assert.deepEqual(records.map(({ id, title }) => [id, title]), [['own-1', '이름을 바꾼 집'], ['own-3', '바다']]);
  assert.deepEqual(plain(app.OWN_ARTWORKS.map(({ title, isEndless, difficulty }) => [title, isEndless, difficulty])), [['바다', true, 'easy'], ['이름을 바꾼 집', false, 'hard']]);
});
