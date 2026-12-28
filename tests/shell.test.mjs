// 배포 파일이 서로 맞는지: 버전, 오프라인 목록, 참조하는 파일의 존재
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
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
  const ARTWORKS = plain(loadScripts(["js/data/artworks.js"]).ARTWORKS);
  assert.ok(ARTWORKS.length >= 40);
  assert.equal(new Set(ARTWORKS.map((art) => art.id)).size, ARTWORKS.length);
  const paths = ARTWORKS.flatMap((art) => [art.src, art.thumbSrc, art.thumbLargeSrc, art.regionMapSrc, art.lineLayerSrc]);
  assert.deepEqual(paths.filter((path) => !exists(path)), []);
});

test("코드에 적힌 그림 파일이 모두 있다", () => {
  const paths = listShellFiles().filter((file) => file.endsWith(".js"))
    .flatMap((file) => Array.from(read(file).matchAll(/["'](assets\/[\w./-]+\.\w+)(?:\?[^"']*)?["']/g), (match) => match[1]));
  assert.ok(paths.length > 0);
  assert.deepEqual(paths.filter((path) => !exists(path)), []);
});
