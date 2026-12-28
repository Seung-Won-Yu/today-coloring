// 배포 파일이 서로 맞는지: 버전, 오프라인 목록, 참조하는 파일의 존재
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { ITEMS, render, renderList } from "../scripts/lineart/build.mjs";
import { listShellFiles, stamp } from "../scripts/stamp.mjs";
import { loadScripts, plain } from "./helpers.mjs";

const exists = (path) => existsSync(new URL("../" + path.split("?")[0], import.meta.url));
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("HTML 과 sw.js 의 버전이 지금 파일 내용과 맞는다 (다르면 node scripts/stamp.mjs)", () => {
  assert.deepEqual(stamp().filter(({ before, after }) => before !== after).map(({ path }) => path), []);
});

test("HTML 이 부르는 파일이 모두 있다", () => {
  const files = listShellFiles();
  assert.ok(files.includes("js/app.js") && files.includes("js/single-app.js"));
  assert.deepEqual(files.filter((file) => !exists(file)), []);
});

test("도안마다 그림·작은 그림·칸 지도·선 파일이 모두 있다", () => {
  const ARTWORKS = plain(loadScripts(["js/data/lineart.js", "js/data/artworks.js"]).ARTWORKS);
  assert.ok(ARTWORKS.length >= 112);
  assert.equal(new Set(ARTWORKS.map((art) => art.id)).size, ARTWORKS.length);
  const paths = ARTWORKS.flatMap((art) => art.isLineArt ? [art.src] : [art.src, art.thumbSrc, art.thumbLargeSrc, art.regionMapSrc, art.lineLayerSrc]);
  assert.deepEqual(paths.filter((path) => !exists(path)), []);
});

test("코드에 적힌 그림 파일이 모두 있다", () => {
  const paths = listShellFiles().filter((file) => file.endsWith(".js"))
    .flatMap((file) => Array.from(read(file).matchAll(/["'](assets\/[\w./-]+\.\w+)(?:\?[^"']*)?["']/g), (match) => match[1]));
  assert.deepEqual(paths.filter((path) => !exists(path)), []);
});

test("선 도안의 그림과 목록이 그리는 코드와 같다 (다르면 node scripts/lineart/build.mjs)", () => {
  assert.equal(read("js/data/lineart.js"), renderList());
  assert.deepEqual(ITEMS.filter((item) => read(`assets/images/lineart/${item.id}.svg`) !== render(item)).map((item) => item.id), []);
});

test("도안마다 분류·난이도·어울리는 색 조합이 있고, 조합은 여덟 색이다", () => {
  const app = loadScripts(["js/data/palette.js", "js/data/lineart.js", "js/data/artworks.js"]);
  const { ARTWORKS, CATEGORIES, COLOR_SETS } = plain({ ARTWORKS: app.ARTWORKS, CATEGORIES: app.CATEGORIES, COLOR_SETS: app.COLOR_SETS });
  const sets = COLOR_SETS.map((set) => set.id);
  assert.deepEqual(ARTWORKS.filter((art) => !CATEGORIES.includes(art.category) || !["easy", "normal", "hard"].includes(art.difficulty) || !sets.includes(art.set)).map((art) => art.id), []);
  COLOR_SETS.forEach((set) => {
    assert.equal(new Set(set.colors.map((item) => item.c)).size, 8, set.name);
    assert.ok(set.colors.every((item) => /^#[0-9A-F]{6}$/.test(item.c) && item.name), set.name);
  });
});

test("첫 화면에 거는 묶음의 도안이 모두 있고, 칠한 견본 그림도 있다", () => {
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  const books = plain(app.ART_BOOKS);
  assert.ok(books.length > 0);
  assert.deepEqual(books.flatMap((book) => book.arts).filter((id) => !app.findArtwork(id)), []);
  const samples = [...books.map((book) => book.arts[0]), read("js/screens/home.js").match(/MAKER_SAMPLE = "([^"]+)"/)[1]];
  assert.deepEqual(samples.filter((id) => !exists(`assets/images/covers/${id}.webp`)), []);
});
