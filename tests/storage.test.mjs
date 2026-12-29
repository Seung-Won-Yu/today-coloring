import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorage, loadScripts, plain } from './helpers.mjs';

const PROGRESS = 'sori_progress_v1';
const GALLERY = 'sori_gallery_v1';
const SNAPSHOT = 'data:image/webp;base64,' + 'A'.repeat(4000);
const makeFills = (count, color = '#E0584F') => Array.from({ length: count }, (_, i) => ({ x: 100 + i, y: 200 + i, color, v: 2 }));
const open = (localStorage, files = ['js/data/lineart.js', 'js/data/artworks.js']) => loadScripts([...files, 'js/utils/stroke.js', 'js/utils/symmetry.js', 'js/utils/storage.js'], { localStorage }).AppStorage;

// 고치기 전 버전이 실제로 저장하던 모양
const legacyEntry = (count) => {
  const fills = makeFills(count);
  return { fills, undoHistory: fills.map((_, i) => fills.slice(0, i)), artworkVersion: '1' };
};

test('옛 형식의 기록이 그림과 되돌리기 횟수를 그대로 유지한 채 열린다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'city-02': legacyEntry(120) }) });
  const before = storage.getItem(PROGRESS).length;
  const progress = open(storage).loadProgress();
  assert.deepEqual(plain(progress['city-02'].fills), makeFills(120));
  assert.equal(progress['city-02'].undoDepth, 120);
  assert.equal(storage.json(PROGRESS)['city-02'].undoHistory, undefined);
  assert.ok(storage.getItem(PROGRESS).length < before / 20);
});

test('예전 버전이 남긴 쓰지 않는 항목만 지우고 칠한 기록과 설정은 그대로 둔다', () => {
  const kept = { [PROGRESS]: JSON.stringify({ 'city-02': legacyEntry(5) }), [GALLERY]: '[]', sori_settings_v1: '{}', 'sori_thumb_v1_city-01': 'a|b', other_app: '1' };
  const storage = createStorage({ ...kept, sori_app_ver: 'v9.1', sori_artwork_refresh_v19_14_60: '1', sori_single_recent_v1: '[]' });
  open(storage).clearLeftovers();
  const left = Array.from({ length: storage.length }, (_, index) => storage.key(index));
  assert.deepEqual(left.sort(), Object.keys(kept).sort());
  assert.equal(storage.getItem(PROGRESS), kept[PROGRESS]);
});

test('더 오래된 배열 형식과 되돌리기 기록이 없는 형식도 열린다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'city-01': makeFills(3), 'city-03': { fills: makeFills(2) } }) });
  const progress = open(storage).loadProgress();
  assert.equal(progress['city-01'].fills.length, 3);
  assert.equal(progress['city-01'].undoDepth, 0);
  assert.equal(progress['city-03'].fills.length, 2);
});

test('한 번 더 열어도 결과가 같다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'city-02': legacyEntry(5) }) });
  const first = plain(open(storage).loadProgress());
  assert.deepEqual(plain(open(storage).loadProgress()), first);
});

test('도안 목록을 못 불러와도 저장된 기록을 지우지 않는다', () => {
  const saved = { [PROGRESS]: JSON.stringify({ 'city-02': legacyEntry(3) }), [GALLERY]: JSON.stringify([{ id: 'g1', artId: 'city-02', fills: makeFills(1), date: 1, artworkVersion: '1' }]) };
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
  tabB.saveProgressEntry('city-02', { fills: makeFills(4), undoDepth: 4 });
  const result = tabA.saveProgressEntry('city-05', { fills: makeFills(1), undoDepth: 1, percent: 7 });
  assert.deepEqual(Object.keys(result.value).sort(), ['city-02', 'city-05']);
  assert.equal(result.value['city-05'].percent, 7);
});

test('다시 그린 도안의 옛 기록은 옛 그림으로 그대로 열린다', () => {
  const storage = createStorage({
    [PROGRESS]: JSON.stringify({ 'animal-04': { fills: makeFills(3), undoDepth: 1, artworkVersion: '1' } }),
    [GALLERY]: JSON.stringify([{ id: 'g1', artId: 'plant-12', fills: makeFills(2), date: 1, artworkVersion: '1' }])
  });
  const app = open(storage);
  assert.deepEqual(plain(app.loadProgress()['animal-04'].fills), makeFills(3));
  assert.equal(app.loadGallery().length, 1);
  const { RETIRED_ARTWORKS, ARTWORKS, findArtwork } = loadScripts(['js/data/lineart.js', 'js/data/artworks.js']);
  assert.ok(RETIRED_ARTWORKS.length > 0 && RETIRED_ARTWORKS.every((old) => !ARTWORKS.some((art) => art.id === old.id)));
  assert.ok(findArtwork('animal-04').src.includes('/old/') && findArtwork('animal-04b').src !== findArtwork('animal-04').src);
});

test('모두 지운 그림은 기록에서 빠진다', () => {
  const app = open(createStorage());
  app.saveProgressEntry('city-02', { fills: makeFills(4), undoDepth: 4 });
  assert.deepEqual(plain(app.saveProgressEntry('city-02', { fills: [], undoDepth: 0 }).value), {});
});

test('600번 칠해도 저장되고 용량이 횟수에 비례한다', () => {
  const storage = createStorage({}, 5_000_000);
  assert.equal(open(storage).saveProgressEntry('city-01', { fills: makeFills(600), undoDepth: 600 }).saved, true);
  assert.ok(storage.getItem(PROGRESS).length < 40_000);
});

test('자리가 모자라면 미리보기를 비워서라도 칠한 기록을 남긴다', () => {
  const storage = createStorage({}, 14_000);
  const app = open(storage);
  app.addGalleryItem({ id: 'g1', artId: 'city-01', fills: makeFills(2), date: 1, snapshotDataUrl: SNAPSHOT });
  app.addGalleryItem({ id: 'g2', artId: 'city-02', fills: makeFills(2), date: 2, snapshotDataUrl: SNAPSHOT });
  app.saveThumb('city-03', makeFills(1), SNAPSHOT);
  assert.equal(app.saveProgressEntry('city-04', { fills: makeFills(200), undoDepth: 200 }).saved, true);
  assert.equal(app.loadProgress()['city-04'].fills.length, 200);
  assert.deepEqual(plain(app.loadGallery().map((item) => item.fills.length)), [2, 2]);
});

test('정말 자리가 없으면 실패를 알리고 앞서 저장한 기록은 그대로다', () => {
  const storage = createStorage({}, 1_000);
  const app = open(storage);
  app.saveProgressEntry('city-01', { fills: makeFills(3), undoDepth: 3 });
  assert.equal(app.saveProgressEntry('city-02', { fills: makeFills(200), undoDepth: 200 }).saved, false);
  assert.equal(app.loadProgress()['city-01'].fills.length, 3);
});

test('버전이 다른 도안의 기록은 쓰지 않는다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'city-02': { ...legacyEntry(2), artworkVersion: '9' } }) });
  assert.deepEqual(plain(open(storage).loadProgress()), {});
});

test('갤러리는 같은 도안을 다시 칠한 작품도 모두 최근 순으로 보관한다', () => {
  const app = open(createStorage());
  app.addGalleryItem({ id: 'g1', artId: 'city-01', fills: makeFills(1), date: 1 });
  app.addGalleryItem({ id: 'g2', artId: 'city-02', fills: makeFills(1), date: 2 });
  const { value } = app.addGalleryItem({ id: 'g3', artId: 'city-01', fills: makeFills(5), date: 3 });
  assert.deepEqual(plain(value.map((item) => item.id)), ['g3', 'g2', 'g1']);
  assert.deepEqual(plain(app.removeGalleryItem('g3').value.map((item) => item.id)), ['g2', 'g1']);
});

test('이어 칠한 작품은 예전 모습을 대신하고, 다른 작품은 건드리지 않는다', () => {
  const app = open(createStorage());
  app.addGalleryItem({ id: 'g1', artId: 'city-01', fills: makeFills(1), date: 1 });
  app.addGalleryItem({ id: 'g2', artId: 'city-01', fills: makeFills(2, '#3E6FB0'), date: 2 });
  assert.deepEqual(plain(app.addGalleryItem({ id: 'g3', artId: 'city-01', fills: makeFills(4), date: 3 }, 'g1').value.map((item) => item.id)), ['g3', 'g2']);
});

test('갤러리는 40점을 넘겨도 오래된 작품을 지우지 않는다', () => {
  const app = open(createStorage());
  for (let i = 1; i <= 60; i++) app.addGalleryItem({ id: 'g' + i, artId: 'city-0' + (i % 9 + 1), fills: makeFills(i), date: i });
  const gallery = app.loadGallery();
  assert.equal(gallery.length, 60);
  assert.equal(gallery[59].id, 'g1');
});

test('자리가 모자라면 오래된 작품의 미리보기부터 줄이고 작품은 모두 남긴다', () => {
  const app = open(createStorage({}, 30_000));
  let result;
  for (let i = 1; i <= 12; i++) result = app.addGalleryItem({ id: 'g' + i, artId: 'city-01', fills: makeFills(3), date: i, snapshotDataUrl: SNAPSHOT });
  assert.equal(result.saved, true);
  const gallery = plain(app.loadGallery());
  assert.equal(gallery.length, 12);
  const kept = gallery.map((item) => Boolean(item.snapshotDataUrl));
  assert.ok(kept[0] && !kept[11]);
  assert.deepEqual(kept, [...kept].sort((a, b) => b - a));
});

test('지금 열 수 없는 작품은 보이지 않아도 저장소에 남는다', () => {
  const hidden = [{ id: 'g1', artId: 'gone-01', fills: makeFills(1), date: 1 }, { id: 'g2', artId: 'city-02', fills: makeFills(1), date: 2, artworkVersion: '9' }];
  const storage = createStorage({ [GALLERY]: JSON.stringify(hidden) });
  assert.deepEqual(plain(open(storage).addGalleryItem({ id: 'g3', artId: 'city-01', fills: makeFills(1), date: 3 }).value.map((item) => item.id)), ['g3']);
  assert.deepEqual(storage.json(GALLERY).map((item) => item.id).sort(), ['g1', 'g2', 'g3']);
});

test('옛 갤러리 항목이 그대로 열린다', () => {
  const item = { id: 'g1750000000000', artId: 'city-07', fills: makeFills(9), date: 1750000000000, artworkVersion: '1', snapshotDataUrl: SNAPSHOT };
  assert.deepEqual(plain(open(createStorage({ [GALLERY]: JSON.stringify([item]) })).loadGallery()), [item]);
});

test('미리보기는 칠한 내용이 같을 때만 쓴다', () => {
  const app = open(createStorage());
  app.saveThumb('city-02', makeFills(3), SNAPSHOT);
  assert.equal(app.loadThumb('city-02', makeFills(3)), SNAPSHOT);
  assert.equal(app.loadThumb('city-02', makeFills(4)), null);
});

test('밑그림 명암은 그림마다 남고, 명암이 없던 때의 기록과 작은 그림은 깔지 않은 채 그대로 열린다', () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ 'city-02': legacyEntry(3), 'city-03': { fills: makeFills(2), undoDepth: 2, artworkVersion: '1', shade: 'yes' } }), 'sori_thumb_v1_city-02': '' });
  const app = open(storage);
  const shades = () => { const progress = open(storage).loadProgress(); return ['city-02', 'city-03'].map((id) => progress[id].shade); };
  assert.deepEqual(shades(), [undefined, undefined]);
  app.saveThumb('city-02', makeFills(3), SNAPSHOT);
  assert.equal(app.loadThumb('city-02', makeFills(3), true), null);
  app.saveProgressEntry('city-02', { fills: makeFills(3), undoDepth: 3, shade: true });
  assert.deepEqual(shades(), [true, undefined]);
  app.saveThumb('city-02', makeFills(3), SNAPSHOT, true);
  assert.deepEqual([app.loadThumb('city-02', makeFills(3), true), app.loadThumb('city-02', makeFills(3))], [SNAPSHOT, null]);
  app.saveProgressEntry('city-02', { fills: makeFills(3), undoDepth: 3, shade: false });
  assert.deepEqual(shades(), [undefined, undefined]);
  assert.deepEqual([open(createStorage()).loadSettings().shade, open(createStorage({ sori_settings_v1: '{"shade":true}' })).loadSettings().shade], [false, true]);
});

test('예전 버전이 저장한 설정도 오류 없이 열리고, 없어진 값은 버린다', () => {
  const app = open(createStorage({ sori_settings_v1: JSON.stringify({ fontScale: 1.24, theme: '고대비', simple: true, paintFeedback: false, medium: 'water', guided: true }) }));
  const settings = plain(app.loadSettings());
  assert.deepEqual(['fontScale', 'theme', 'simple', 'guided'].filter((key) => key in settings), []);
  assert.deepEqual([settings.paintFeedback, settings.sound, settings.medium, settings.tool], [false, true, 'water', 'fill']);
  ['[]', '3', 'null', '깨진 글'].forEach((text) => assert.equal(open(createStorage({ sori_settings_v1: text })).loadSettings().medium, 'pencil'));
});

test('칠한 재료가 저장했다 열어도 남고, 재료가 없는 옛 기록에는 생기지 않는다', () => {
  const storage = createStorage();
  const fills = [...makeFills(2), { x: 5, y: 6, color: '#E0584F', v: 2, m: 'pencil' }, { x: 7, y: 8, color: '#E0584F', v: 2, m: 'water' }, { x: 9, y: 8, color: '#E0584F', v: 4, m: 'glass' }];
  open(storage).saveProgressEntry('city-02', { fills, undoDepth: 5 });
  assert.deepEqual(plain(open(storage).loadProgress()['city-02'].fills), fills);
});

test('도구와 색은 고른 대로 다시 열리고, 말이 안 되는 값은 처음 값으로 맞춘다', () => {
  const load = (value) => plain(open(createStorage({ sori_settings_v1: JSON.stringify(value) })).loadSettings());
  const chosen = { tool: 'brush', medium: 'metal', opacity: 40, second: '#112233', recent: ['#AABBCC'], symmetric: true, free: true, round: true };
  const saved = load({ ...chosen, sizes: { metal: 7, pencil: 9000 } });
  Object.keys(chosen).forEach((key) => assert.deepEqual(saved[key], chosen[key], key));
  assert.deepEqual([saved.sizes.metal, saved.sizes.pencil], [7, 22]);
  assert.equal(load({ medium: 'glass' }).medium, 'glass');
  assert.equal(load({ sizes: { pencil: 9 } }).sizes.glass, 28, '유리가 없던 때의 설정에는 처음 굵기가 들어간다');
  const wrong = load({ tool: 'saw', medium: 'tempera', opacity: 0, second: 'red', recent: ['x', 3, '#abc'] });
  assert.deepEqual([wrong.tool, wrong.medium, wrong.opacity, wrong.second, wrong.recent], ['fill', 'pencil', 100, '#FFF6EC', ['#AABBCC']]);
});

test('붓질과 그라데이션이 저장했다 열어도 그대로 남고, 망가진 기록만 빠진다', () => {
  const storage = createStorage();
  const stroke = { x: 5, y: 6, color: '#E0584F', v: 4, m: 'crayon', s: '0A0AzUUz', w: 24, o: 60, r: [6, 1] };
  const gradient = { x: 7, y: 8, color: '#E0584F', to: '#3E6FB0', g: [1, 2, 30, 40], k: 1, v: 4 };
  const fills = [...makeFills(2), stroke, gradient];
  const broken = [{ ...stroke, s: '!!' }, { ...stroke, w: undefined }, { ...stroke, r: [99, 0] }, { ...gradient, to: 'red' }, { ...gradient, g: [1, 2] }];
  open(storage).saveProgressEntry('city-02', { fills: [...fills, ...broken], undoDepth: 2 });
  const entry = plain(open(storage).loadProgress()['city-02']);
  assert.deepEqual(entry.fills, fills);
  assert.equal(entry.undoDepth, 2);
});

test('붓질이 달라지면 작은 그림을 다시 만든다', () => {
  const app = open(createStorage());
  const stroke = { x: 5, y: 6, color: '#E0584F', v: 4, s: '0A0AzUUz', w: 24 };
  app.saveThumb('city-02', [stroke], SNAPSHOT);
  assert.equal(app.loadThumb('city-02', [stroke]), SNAPSHOT);
  assert.equal(app.loadThumb('city-02', [{ ...stroke, s: '0A0AzVVz' }]), null);
});

test('완성작의 화풍이 작품과 함께 남고, 화풍이 없던 옛 작품과 망가진 값은 칠한 그대로 열린다', () => {
  const storage = createStorage();
  const app = open(storage);
  storage.setItem(GALLERY, JSON.stringify([
    { id: 'a', artId: 'city-02', fills: makeFills(1), date: 5, artworkVersion: '1' },
    { id: 'b', artId: 'city-02', fills: makeFills(2), date: 4, artworkVersion: '1', finish: { look: 'oil', bare: true } },
    { id: 'c', artId: 'city-02', fills: makeFills(3), date: 3, artworkVersion: '1', finish: { look: 'laser', bare: 'yes' } },
    { id: 'd', artId: 'city-02', fills: makeFills(4), date: 2, artworkVersion: '1', finish: 'water' },
    { id: 'e', artId: 'city-02', fills: makeFills(5), date: 1, artworkVersion: '1', finish: { look: 'oil', light: 'night' } },
    { id: 'f', artId: 'city-02', fills: makeFills(6), date: 0.5, artworkVersion: '1', finish: { light: 'noon' } },
    { id: 'g', artId: 'city-02', fills: makeFills(7), date: 0.4, artworkVersion: '1', finish: { shade: true } }
  ]));
  const finishes = () => plain(open(storage).loadGallery()).map(({ id, finish }) => [id, finish || null]);
  assert.deepEqual(finishes(), [['a', null], ['b', { look: 'oil', bare: true }], ['c', null], ['d', null], ['e', { look: 'oil', light: 'night' }], ['f', null], ['g', { shade: true }]]);
  app.updateGalleryItem('a', { finish: { look: 'water' } });
  app.updateGalleryItem('b', { finish: null });
  app.updateGalleryItem('e', { finish: { light: 'dusk' } });
  assert.deepEqual(finishes(), [['a', { look: 'water' }], ['b', null], ['c', null], ['d', null], ['e', { light: 'dusk' }], ['f', null], ['g', { shade: true }]]);
  assert.equal(plain(open(storage).loadGallery())[0].fills.length, 1);
});
