// 기록을 파일로 내보내고 다시 불러오기: 그대로 돌아오는지, 지금 있는 그림을 지키는지, 이상한 파일을 거르는지
import assert from "node:assert/strict";
import test from "node:test";
import { createStorage, loadScripts, plain } from "./helpers.mjs";

const PROGRESS = "sori_progress_v1";
const GALLERY = "sori_gallery_v1";
const fillsOf = (count, more = {}) => Array.from({ length: count }, (_, i) => ({ x: 100 + i, y: 200 + i, color: "#E0584F", m: "oil", v: 4, ...more }));
const entry = (count, updatedAt) => ({ fills: fillsOf(count), undoDepth: 1, artworkVersion: "1", updatedAt, percent: 12 });
const item = (id, artId, count) => ({ id, artId, fills: fillsOf(count), date: 1700000000000, artworkVersion: "1", finish: { look: "water", light: "dusk" } });

function openApp(initial = {}, arts = []) {
  const storage = createStorage(Object.fromEntries(Object.entries(initial).map(([key, value]) => [key, JSON.stringify(value)])));
  const OwnArt = { exportAll: async () => arts, importAll: async (list) => { arts.push(...list); return { added: list.length, saved: true }; } };
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js", "js/utils/stroke.js", "js/utils/symmetry.js", "js/utils/storage.js", "js/utils/progress.js", "js/utils/backup.js"], { localStorage: storage, OwnArt, File, btoa });
  return { ...app, storage, arts };
}

test("내보낸 파일을 빈 기기에서 불러오면 그대로 돌아온다", async () => {
  const progress = { "city-02": { ...entry(3, 10), shade: true }, "wild-01": { ...entry(1, 20), fills: [{ x: 1, y: 2, color: "#112233", m: "water", v: 4, to: "#FFFFFF", g: [0, 0, 9, 9], k: 1, r: [4, 1] }] } };
  const gallery = [{ ...item("g1700000000000", "wild-02", 4), finish: { look: "water", shade: true } }];
  const from = openApp({ [PROGRESS]: progress, [GALLERY]: gallery }, [{ id: "own-1", title: "바다", line: new Uint8Array([0, 200, 255]).buffer, photo: null }]);
  const { file, isWhole } = await from.Backup.createFile(new Date(2026, 0, 5));
  assert.deepEqual([file.name, isWhole], ["오늘의 색칠 2026-01-05.json", true]);
  const to = openApp();
  assert.deepEqual(plain(await to.Backup.restore(file)), { added: 4, parted: 0, saved: true });
  assert.deepEqual(plain(to.AppStorage.loadProgress()), plain(from.AppStorage.loadProgress()));
  assert.equal(to.AppStorage.loadProgress()["city-02"].shade, true);
  assert.deepEqual(plain(to.AppStorage.loadGallery()), plain(from.AppStorage.loadGallery()));
  assert.deepEqual([to.arts[0].title, [...new Uint8Array(to.arts[0].line)]], ["바다", [0, 200, 255]]);
  // 한 번 더 불러와도 늘어나지 않는다.
  to.OwnArt.importAll = async () => ({ added: 0, saved: true });
  assert.deepEqual(plain(await to.Backup.restore(file)), { added: 0, parted: 0, saved: true });
});

test("같은 도안을 이어 칠한 그림은 더 나아간 쪽만 남긴다", () => {
  const ahead = { ...entry(7, 5), undoDepth: 3 };
  const { AppStorage } = openApp({ [PROGRESS]: { "city-02": entry(5, 90), "city-03": entry(2, 90) }, [GALLERY]: [item("g1", "wild-02", 4)] });
  // 시각이 아니라 내용으로 가린다. 시각은 기기마다 다를 수 있다.
  const result = AppStorage.mergeRecords({ progress: { "city-02": entry(3, 99), "city-03": ahead }, gallery: [item("g1", "wild-02", 1), item("g2", "wild-03", 2)] });
  assert.deepEqual(plain(result), { saved: true, added: 2, parted: 0 });
  const progress = AppStorage.loadProgress();
  assert.deepEqual([progress["city-02"].fills.length, progress["city-03"].fills.length, progress["city-03"].undoDepth], [5, 7, 3]);
  assert.deepEqual(plain(AppStorage.loadGallery().map(({ id, fills }) => [id, fills.length])).sort(), [["g1", 4], ["g2", 2]]);
});

test("같은 도안을 따로 칠했으면 지금 칠하던 그림은 그대로 두고 파일의 그림은 내 작품에 담는다", () => {
  const { AppStorage } = openApp({ [PROGRESS]: { "city-02": entry(5, 10), "city-03": { fills: fillsOf(4) } } });
  const file = { progress: { "city-02": { ...entry(1, 99), fills: fillsOf(1, { x: 7 }) }, "city-03": { ...entry(2, 99), fills: fillsOf(2, { y: 9 }) } }, gallery: [] };
  assert.deepEqual(plain(AppStorage.mergeRecords(file)), { saved: true, added: 2, parted: 2 });
  assert.deepEqual(["city-02", "city-03"].map((id) => AppStorage.loadProgress()[id].fills.length), [5, 4]);
  assert.deepEqual(plain(AppStorage.loadGallery().map(({ artId, fills, date }) => [artId, fills.length, date])).sort(), [["city-02", 1, 99], ["city-03", 2, 99]]);
  // 같은 파일을 다시 불러와도 늘지 않는다.
  assert.deepEqual(plain(AppStorage.mergeRecords(file)), { saved: true, added: 0, parted: 0 });
});

test("열 수 없는 기록이 열 수 있는 그림을 덮지 않는다", () => {
  const old = (count, updatedAt) => ({ ...entry(count, updatedAt), artworkVersion: "0" });
  const { AppStorage, storage } = openApp({ [PROGRESS]: { "city-02": entry(5, 1), "city-03": old(5, 1), "gone-01": entry(4, 1) } });
  AppStorage.mergeRecords({ progress: { "city-02": old(9, 99), "city-03": entry(2, 9), "gone-01": { ...entry(1, 99), fills: fillsOf(1, { x: 3 }) } }, gallery: [] });
  const progress = storage.json(PROGRESS);
  assert.deepEqual(["city-02", "city-03", "gone-01"].map((id) => progress[id].fills.length), [5, 2, 4]);
});

test("내 도안을 읽거나 넣지 못해도 칠한 기록은 옮긴다", async () => {
  const from = openApp({ [PROGRESS]: { "city-02": entry(3, 10) } });
  from.OwnArt.exportAll = async () => { throw new Error("저장소가 응답하지 않습니다"); };
  const { file, isWhole } = await from.Backup.createFile();
  assert.equal(isWhole, false);
  const to = openApp();
  to.OwnArt.importAll = async () => ({ added: 0, saved: false });
  assert.deepEqual(plain(await to.Backup.restore(file)), { added: 1, parted: 0, saved: false });
  assert.equal(to.AppStorage.loadProgress()["city-02"].fills.length, 3);
});

test("다른 파일은 열지 않고, 모르는 값은 옮기지 않는다", async () => {
  const { Backup, AppStorage, storage } = openApp();
  for (const text of ["안녕", "{}", "null", JSON.stringify({ app: "today-coloring", format: 99 })]) assert.throws(() => Backup.unpack(text));
  const fills = [...fillsOf(1, { m: "lava", note: "x".repeat(50) }), { x: 1, y: 1, color: "url(x)" }, { x: 1, y: 1, color: "#112233", s: "!!", w: 3 }];
  const text = `{"progress":{"__proto__":{"fills":[]},"../a":{"fills":[]},"city-02":{"fills":${JSON.stringify(fills)},"extra":1}},"gallery":[null,{"id":"<b>","artId":"wild-02","fills":[]}, {"id":"g3","artId":"wild-02","fills":[]}]}`;
  assert.equal(AppStorage.mergeRecords(JSON.parse(text)).added, 1);
  assert.deepEqual(storage.json(PROGRESS), { "city-02": { fills: [{ x: 100, y: 200, color: "#E0584F", v: 4 }], undoDepth: 0 } });
  assert.equal(storage.getItem(GALLERY), null);
});

test("자리가 모자라면 지금 기록은 그대로 두고 알린다", () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ "city-02": entry(2, 5) }) }, 900);
  const { AppStorage } = loadScripts(["js/data/lineart.js", "js/data/artworks.js", "js/utils/stroke.js", "js/utils/symmetry.js", "js/utils/storage.js", "js/utils/progress.js"], { localStorage: storage });
  const result = AppStorage.mergeRecords({ progress: { "city-03": entry(90, 9) }, gallery: [] });
  assert.deepEqual(plain(result), { saved: false, added: 0, parted: 0 });
  assert.deepEqual(Object.keys(AppStorage.loadProgress()), ["city-02"]);
});
