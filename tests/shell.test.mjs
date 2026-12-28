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

// Math.sin 같은 계산의 소수점 끝자리는 컴퓨터마다 조금 다르다. 그 때문에 좌표가 0.1쯤 어긋나거나 곡선에서 고른 점이 달라질 수 있어서,
// 글자가 다르면 선이 지나는 자리를 견준다. 선이 SAME_LINE 보다 멀어지거나 선의 개수, 굵기, 색이 다르면 다른 그림이다.
const SAME_LINE = 0.5;
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)/g;
const readNumbers = (text) => Array.from(text.matchAll(NUMBER), Number);

// "M x y l dx dy dx dy … Z" 꼴의 선 하나를 점으로 읽는다. 다른 꼴이면 null
function readLine(path) {
  const match = path.match(/^M([^a-zA-Z]+)l([^a-zA-Z]+)(Z?)$/);
  if (!match) return null;
  let [x, y] = readNumbers(match[1]);
  const points = [[x, y]];
  const steps = readNumbers(match[2]);
  for (let i = 0; i < steps.length; i += 2) points.push([x += steps[i], y += steps[i + 1]]);
  return match[3] ? [...points, points[0]] : points;
}

function isOnLine([x, y], line) {
  return line.some(([ax, ay], i) => {
    const [bx, by] = line[Math.min(i + 1, line.length - 1)];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t) < SAME_LINE;
  });
}

function isSamePath(one, other) {
  if (one === other) return true;
  const [before, after] = [one, other].map(readLine);
  if (before && after) return before.every((point) => isOnLine(point, after)) && after.every((point) => isOnLine(point, before));
  const [shape, otherShape] = [one, other].map((path) => path.replace(NUMBER, "#").replace(/[\s,]+/g, ""));
  const numbers = readNumbers(other);
  return shape === otherShape && readNumbers(one).every((value, i) => Math.abs(value - numbers[i]) < SAME_LINE);
}

function isSameDrawing(one, other) {
  if (one === other) return true;
  const PATH = / d="([^"]*)"/g;
  const [before, after] = [one, other].map((svg) => Array.from(svg.matchAll(PATH), (match) => match[1].split(/(?=M)/)).flat());
  return one.replace(PATH, "") === other.replace(PATH, "") && before.length === after.length && before.every((path, i) => isSamePath(path, after[i]));
}

test("선 도안의 그림과 목록이 그리는 코드와 같다 (다르면 node scripts/lineart/build.mjs)", () => {
  assert.equal(read("js/data/lineart.js"), renderList());
  assert.deepEqual(ITEMS.filter((item) => !isSameDrawing(read(`assets/images/lineart/${item.id}.svg`), render(item))).map((item) => item.id), []);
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
  const samples = [...books.map((book) => book.arts[0]), ...JSON.parse(read("js/screens/home.js").match(/MAKER_SAMPLES = (\[[^\]]+\])/)[1])];
  assert.deepEqual(samples.filter((id) => !exists(`assets/images/covers/${id}.webp`)), []);
});
