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
  const OwnArt = { exportAll: async () => arts, importAll: async (list) => { arts.push(...list); return list.length; } };
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js", "js/utils/stroke.js", "js/utils/symmetry.js", "js/utils/storage.js", "js/utils/backup.js"], { localStorage: storage, OwnArt, File, btoa });
  return { ...app, storage, arts };
}

test("내보낸 파일을 빈 기기에서 불러오면 그대로 돌아온다", async () => {
  const progress = { "vertical-02": entry(3, 10), "wild-01": { ...entry(1, 20), fills: [{ x: 1, y: 2, color: "#112233", m: "water", v: 4, to: "#FFFFFF", g: [0, 0, 9, 9], k: 1 }] } };
  const gallery = [item("g1700000000000", "wild-02", 4)];
  const from = openApp({ [PROGRESS]: progress, [GALLERY]: gallery }, [{ id: "own-1", title: "바다", line: new Uint8Array([0, 200, 255]).buffer, photo: null }]);
  const file = await from.Backup.createFile(new Date(2026, 0, 5));
  assert.equal(file.name, "오늘의 색칠 2026-01-05.json");
  const to = openApp();
  assert.deepEqual(plain(await to.Backup.restore(file)), { added: 4, saved: true });
  assert.deepEqual(plain(to.AppStorage.loadProgress()), plain(from.AppStorage.loadProgress()));
  assert.deepEqual(plain(to.AppStorage.loadGallery()), plain(from.AppStorage.loadGallery()));
  assert.deepEqual([to.arts[0].title, [...new Uint8Array(to.arts[0].line)]], ["바다", [0, 200, 255]]);
  // 한 번 더 불러와도 늘어나지 않는다.
  to.OwnArt.importAll = async () => 0;
  assert.deepEqual(plain(await to.Backup.restore(file)), { added: 0, saved: true });
});

test("같은 도안은 더 나중에 칠한 쪽이 남고, 지금 있는 작품은 그대로다", () => {
  const { AppStorage } = openApp({ [PROGRESS]: { "vertical-02": entry(5, 50), "vertical-03": entry(2, 10) }, [GALLERY]: [item("g1", "wild-02", 4)] });
  const { added, saved } = AppStorage.mergeRecords({ progress: { "vertical-02": entry(9, 40), "vertical-03": entry(7, 90) }, gallery: [item("g1", "wild-02", 1), item("g2", "wild-03", 2)] });
  assert.deepEqual([added, saved], [2, true]);
  const progress = AppStorage.loadProgress();
  assert.deepEqual([progress["vertical-02"].fills.length, progress["vertical-03"].fills.length], [5, 7]);
  assert.deepEqual(plain(AppStorage.loadGallery().map(({ id, fills }) => [id, fills.length])).sort(), [["g1", 4], ["g2", 2]]);
});

test("다른 파일은 열지 않고, 모르는 값은 옮기지 않는다", async () => {
  const { Backup, AppStorage, storage } = openApp();
  for (const text of ["안녕", "{}", "null", JSON.stringify({ app: "today-coloring", format: 99 })]) assert.throws(() => Backup.unpack(text));
  const fills = [...fillsOf(1, { m: "lava", note: "x".repeat(50) }), { x: 1, y: 1, color: "url(x)" }, { x: 1, y: 1, color: "#112233", s: "!!", w: 3 }];
  const text = `{"progress":{"__proto__":{"fills":[]},"../a":{"fills":[]},"vertical-02":{"fills":${JSON.stringify(fills)},"extra":1}},"gallery":[null,{"id":"<b>","artId":"wild-02","fills":[]}, {"id":"g3","artId":"wild-02","fills":[]}]}`;
  assert.equal(AppStorage.mergeRecords(JSON.parse(text)).added, 1);
  assert.deepEqual(storage.json(PROGRESS), { "vertical-02": { fills: [{ x: 100, y: 200, color: "#E0584F", v: 4 }], undoDepth: 0 } });
  assert.equal(storage.getItem(GALLERY), null);
});

test("자리가 모자라면 지금 기록은 그대로 두고 알린다", () => {
  const storage = createStorage({ [PROGRESS]: JSON.stringify({ "vertical-02": entry(2, 5) }) }, 900);
  const { AppStorage } = loadScripts(["js/data/lineart.js", "js/data/artworks.js", "js/utils/stroke.js", "js/utils/symmetry.js", "js/utils/storage.js"], { localStorage: storage });
  const result = AppStorage.mergeRecords({ progress: { "vertical-03": entry(90, 9) }, gallery: [] });
  assert.deepEqual(plain(result), { saved: false, added: 0 });
  assert.deepEqual(Object.keys(AppStorage.loadProgress()), ["vertical-02"]);
});
