import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorage, loadScripts, plain } from './helpers.mjs';

const PROGRESS = 'sori_progress_v1';
const GALLERY = 'sori_gallery_v1';
const SNAPSHOT = 'data:image/webp;base64,' + 'A'.repeat(4000);
const makeFills = (count, color = '#E0584F') => Array.from({ length: count }, (_, i) => ({ x: 100 + i, y: 200 + i, color, v: 2 }));
const open = (localStorage, files = ['js/data/lineart.js', 'js/data/artworks.js']) => loadScripts([...files, 'js/utils/storage.js'], { localStorage }).AppStorage;

// 고치기 전 버전이 실제로 저장하던 모양
const legacyEntry = (count) => {
  const fills = makeFills(count);
  return { fills, undoHistory: fills.map((_, i) => fills.slice(0, i)), artworkVersion: '1' };
};

test('옛 형식의 기록이 그림과 되돌리기 횟수를 그대로 유지한 채 열린다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'vertical-02': legacyEntry(120) }) });
  const before = storage.getItem(PROGRESS).length;
  const progress = open(storage).loadProgress();
  assert.deepEqual(plain(progress['vertical-02'].fills), makeFills(120));
  assert.equal(progress['vertical-02'].undoDepth, 120);
  assert.equal(storage.json(PROGRESS)['vertical-02'].undoHistory, undefined);
  assert.ok(storage.getItem(PROGRESS).length < before / 20);
});

test('더 오래된 배열 형식과 되돌리기 기록이 없는 형식도 열린다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'vertical-01': makeFills(3), 'vertical-03': { fills: makeFills(2) } }) });
  const progress = open(storage).loadProgress();
  assert.equal(progress['vertical-01'].fills.length, 3);
  assert.equal(progress['vertical-01'].undoDepth, 0);
  assert.equal(progress['vertical-03'].fills.length, 2);
});

test('한 번 더 열어도 결과가 같다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'vertical-02': legacyEntry(5) }) });
  const first = plain(open(storage).loadProgress());
  assert.deepEqual(plain(open(storage).loadProgress()), first);
});

test('도안 목록을 못 불러와도 저장된 기록을 지우지 않는다', () => {
  const saved = { [PROGRESS]: JSON.stringify({ 'vertical-02': legacyEntry(3) }), [GALLERY]: JSON.stringify([{ id: 'g1', artId: 'vertical-02', fills: makeFills(1), date: 1, artworkVersion: '1' }]) };
  const storage = createStorage(saved);
  const app = open(storage, []);
  app.loadProgress();
  app.loadGallery();
  assert.equal(storage.getItem(PROGRESS), saved[PROGRESS]);
  assert.equal(storage.getItem(GALLERY), saved[GALLERY]);
});

test('한 그림을 저장할 때 다른 탭에서 칠한 그림을 덮지 않는다', () => {
  const storage = createStorage();
  const tabA = open(storage);
  const tabB = open(storage);
  tabA.loadProgress();
  tabB.saveProgressEntry('vertical-02', { fills: makeFills(4), undoDepth: 4 });
  const result = tabA.saveProgressEntry('vertical-05', { fills: makeFills(1), undoDepth: 1, percent: 7 });
  assert.deepEqual(Object.keys(result.value).sort(), ['vertical-02', 'vertical-05']);
  assert.equal(result.value['vertical-05'].percent, 7);
});

test('모두 지운 그림은 기록에서 빠진다', () => {
  const app = open(createStorage());
  app.saveProgressEntry('vertical-02', { fills: makeFills(4), undoDepth: 4 });
  assert.deepEqual(plain(app.saveProgressEntry('vertical-02', { fills: [], undoDepth: 0 }).value), {});
});

test('600번 칠해도 저장되고 용량이 횟수에 비례한다', () => {
  const storage = createStorage({}, 5_000_000);
  assert.equal(open(storage).saveProgressEntry('vertical-01', { fills: makeFills(600), undoDepth: 600 }).saved, true);
  assert.ok(storage.getItem(PROGRESS).length < 40_000);
});

test('자리가 모자라면 미리보기를 비워서라도 칠한 기록을 남긴다', () => {
  const storage = createStorage({}, 14_000);
  const app = open(storage);
  app.addGalleryItem({ id: 'g1', artId: 'vertical-01', fills: makeFills(2), date: 1, snapshotDataUrl: SNAPSHOT });
  app.addGalleryItem({ id: 'g2', artId: 'vertical-02', fills: makeFills(2), date: 2, snapshotDataUrl: SNAPSHOT });
  app.saveThumb('vertical-03', makeFills(1), SNAPSHOT);
  assert.equal(app.saveProgressEntry('vertical-04', { fills: makeFills(200), undoDepth: 200 }).saved, true);
  assert.equal(app.loadProgress()['vertical-04'].fills.length, 200);
  assert.deepEqual(plain(app.loadGallery().map((item) => item.fills.length)), [2, 2]);
});

test('정말 자리가 없으면 실패를 알리고 앞서 저장한 기록은 그대로다', () => {
  const storage = createStorage({}, 1_000);
  const app = open(storage);
  app.saveProgressEntry('vertical-01', { fills: makeFills(3), undoDepth: 3 });
  assert.equal(app.saveProgressEntry('vertical-02', { fills: makeFills(200), undoDepth: 200 }).saved, false);
  assert.equal(app.loadProgress()['vertical-01'].fills.length, 3);
});

test('버전이 다른 도안의 기록은 쓰지 않는다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'vertical-02': { ...legacyEntry(2), artworkVersion: '9' } }) });
  assert.deepEqual(plain(open(storage).loadProgress()), {});
});

test('갤러리는 도안마다 최근 작품 하나를 최근 순으로 보관한다', () => {
  const app = open(createStorage());
  app.addGalleryItem({ id: 'g1', artId: 'vertical-01', fills: makeFills(1), date: 1 });
  app.addGalleryItem({ id: 'g2', artId: 'vertical-02', fills: makeFills(1), date: 2 });
  const { value } = app.addGalleryItem({ id: 'g3', artId: 'vertical-01', fills: makeFills(5), date: 3 });
  assert.deepEqual(plain(value.map((item) => item.id)), ['g3', 'g2']);
  assert.deepEqual(plain(app.removeGalleryItem('g3').value.map((item) => item.id)), ['g2']);
});

test('옛 갤러리 항목이 그대로 열린다', () => {
  const item = { id: 'g1750000000000', artId: 'vertical-07', fills: makeFills(9), date: 1750000000000, artworkVersion: '1', snapshotDataUrl: SNAPSHOT };
  assert.deepEqual(plain(open(createStorage({ [GALLERY]: JSON.stringify([item]) })).loadGallery()), [item]);
});

test('미리보기는 칠한 내용이 같을 때만 쓴다', () => {
  const app = open(createStorage());
  app.saveThumb('vertical-02', makeFills(3), SNAPSHOT);
  assert.equal(app.loadThumb('vertical-02', makeFills(3)), SNAPSHOT);
  assert.equal(app.loadThumb('vertical-02', makeFills(4)), null);
});

test('설정값은 허용된 값으로 맞춘다', () => {
  const app = open(createStorage({ sori_settings_v1: JSON.stringify({ fontScale: 1.24, theme: '없는 색', paintFeedback: false }) }));
  assert.deepEqual(plain(app.loadSettings()), { fontScale: 1.24, theme: '따뜻', paintFeedback: false, sound: true, medium: 'pencil', simple: false });
});

test('칠한 재료가 저장했다 열어도 남고, 재료가 없는 옛 기록에는 생기지 않는다', () => {
  const storage = createStorage();
  const fills = [...makeFills(2), { x: 5, y: 6, color: '#E0584F', v: 2, m: 'pencil' }, { x: 7, y: 8, color: '#E0584F', v: 2, m: 'water' }];
  open(storage).saveProgressEntry('vertical-02', { fills, undoDepth: 4 });
  assert.deepEqual(plain(open(storage).loadProgress()['vertical-02'].fills), fills);
});

test('새 설정은 저장한 값 그대로 열리고, 모르는 재료는 색연필로 맞춘다', () => {
  const load = (value) => plain(open(createStorage({ sori_settings_v1: JSON.stringify(value) })).loadSettings());
  assert.deepEqual(load({ sound: false, medium: 'water', simple: true }), { fontScale: 1, theme: '따뜻', paintFeedback: true, sound: false, medium: 'water', simple: true });
  assert.equal(load({ medium: 'oil' }).medium, 'pencil');
});
