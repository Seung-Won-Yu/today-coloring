// 배포 파일이 서로 맞는지: 버전, 오프라인 목록, 참조하는 파일의 존재
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { render, renderList } from "../scripts/lineart/build.mjs";
import { listChars, listFirstChars } from "../scripts/font-chars.mjs";
import { GLASS } from "../scripts/lineart/glass.mjs";
import { ITEMS } from "../scripts/lineart/items.mjs";
import { PENS } from "../scripts/lineart/pens.mjs";
import { SCENES } from "../scripts/lineart/scenes/index.mjs";
import { WIDE } from "../scripts/lineart/scenes/wide.mjs";
import { slimPath } from "../scripts/lineart/slim.mjs";
import { listShellFiles, stamp } from "../scripts/stamp.mjs";
import { ENGINE, loadScripts, plain } from "./helpers.mjs";

const exists = (path) => existsSync(new URL("../" + path.split("?")[0], import.meta.url));
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("HTML 과 sw.js 의 버전이 지금 파일 내용과 맞는다 (다르면 node scripts/stamp.mjs)", () => {
  assert.deepEqual(stamp().filter(({ before, after }) => before !== after).map(({ path }) => path), []);
});

test("HTML 이 부르는 파일이 모두 있다", () => {
  const files = listShellFiles();
  assert.ok(files.includes("js/app.js") && files.includes("js/screens/coloring.js"));
  assert.deepEqual(files.filter((file) => !exists(file)), []);
});

test("예전 주소(single.html)로 들어온 사람은 첫 화면으로 간다", () => {
  const page = read("single.html");
  assert.match(page, /<meta http-equiv="refresh" content="0; url=\.\/">/);
  assert.ok(page.includes('<a href="./">') && !page.includes("<script"));
});

test("도안마다 그림 파일이 있다", () => {
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  const [ARTWORKS, RETIRED_ARTWORKS] = [plain(app.ARTWORKS), plain(app.RETIRED_ARTWORKS)];
  assert.ok(ARTWORKS.length >= 112);
  assert.equal(new Set(ARTWORKS.map((art) => art.id)).size, ARTWORKS.length);
  const paths = [...ARTWORKS, ...RETIRED_ARTWORKS].map((art) => art.src);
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
  assert.deepEqual(ITEMS.filter((item) => !isSameDrawing(read(`assets/images/lineart/${item.file || item.id}.svg`), render(item))).map((item) => item.id), []);
});

test("도안마다 분류·난이도·어울리는 색 조합이 있고, 조합은 여덟 색이다", () => {
  const app = loadScripts(["js/data/palette.js", "js/data/lineart.js", "js/data/artworks.js"]);
  const { ARTWORKS, CATEGORIES, COLOR_SETS } = plain({ ARTWORKS: app.ARTWORKS, CATEGORIES: app.CATEGORIES, COLOR_SETS: app.COLOR_SETS });
  const sets = COLOR_SETS.map((set) => set.id);
  assert.deepEqual(CATEGORIES.slice(1).sort(), [...new Set(ARTWORKS.map((art) => art.category))].sort());
  assert.deepEqual(ARTWORKS.filter((art) => !art.category || !["easy", "normal", "hard"].includes(art.difficulty) || !sets.includes(art.set)).map((art) => art.id), []);
  COLOR_SETS.forEach((set) => {
    assert.equal(new Set(set.colors.map((item) => item.c)).size, 8, set.name);
    assert.ok(set.colors.every((item) => /^#[0-9A-F]{6}$/.test(item.c) && item.name), set.name);
  });
});

test("벽에 거는 도안마다 그 그림의 색 여덟 개와, 아침·저녁·밤의 묶음이 있다", () => {
  const app = loadScripts([...["palette", "lineart", "artworks", "art-colors"].map((name) => `js/data/${name}.js`), ...ENGINE, "js/utils/color-guide.js", "js/utils/moods.js"]);
  const lightness = (colors) => colors.reduce((sum, { c }) => sum + app.Ink.toLab(c)[0], 0) / colors.length;
  app.ARTWORKS.forEach((art) => {
    assert.ok(app.ART_COLORS[art.id], `${art.id}: python3 scripts/art_colors.py`);
    const sets = app.Moods.listMoods(art, app.COLOR_SETS[0]);
    assert.deepEqual(plain(sets.map((set) => set.id)), ["art", "dawn", "dusk", "midnight"]);
    sets.forEach((set) => {
      assert.equal(new Set(set.colors.map(({ c }) => c)).size, 8, `${art.id} ${set.name}`);
      assert.ok(set.colors.every(({ c, name }) => /^#[0-9A-F]{6}$/.test(c) && name), `${art.id} ${set.name}`);
    });
    const [, dawn, dusk, midnight] = sets.map((set) => lightness(set.colors));
    assert.ok(dawn > dusk && dusk > midnight, `${art.id}: 아침이 가장 밝고 밤이 가장 어둡다`);
  });
});

test("정해 둔 여덟 색이 없는 도안은 권하는 조합에서 아침·저녁·밤을 만든다", () => {
  const app = loadScripts(["js/data/palette.js", ...ENGINE, "js/utils/color-guide.js", "js/utils/moods.js"]);
  const [main, ...moods] = app.Moods.listMoods({ id: "own-1" }, app.COLOR_SETS[3]);
  assert.equal(main, app.COLOR_SETS[3]);
  assert.deepEqual(plain(moods.map((set) => set.colors.length)), [8, 8, 8]);
  // 화면에 나란히 놓이는 묶음이라 이름이 겹치면 안 된다.
  const all = [...app.COLOR_SETS, ...moods];
  assert.deepEqual([new Set(all.map((set) => set.id)).size, new Set(all.map((set) => set.name)).size], [all.length, all.length]);
});

test("글자가 어느 바탕에서도 또렷하다 (명도 대비 4.5 이상)", () => {
  const css = read("css/foundation/base.css");
  const luminance = (name) => [1, 3, 5].map((at) => parseInt(css.match(new RegExp(`--${name}:(#[0-9A-F]{6});`))[1].slice(at, at + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (text, ground) => (Math.max(luminance(text), luminance(ground)) + 0.05) / (Math.min(luminance(text), luminance(ground)) + 0.05);
  const pairs = [...["ink", "ink-2", "danger"].flatMap((text) => ["wall", "desk", "panel", "sheet", "key"].map((ground) => [text, ground])), ["key-on-ink", "key-on"], ["key-on-ink", "accent-press"]];
  assert.deepEqual(pairs.filter((pair) => contrast(...pair) < 4.5), []);
});

// 코드로 그린 도안과, 그 윤곽을 유리 조각으로 가른 도안, 무대에서 찍은 장면, 그림에서 선을 딴 펜화
const LINE_ITEMS = [...ITEMS, ...GLASS, ...SCENES, ...PENS];
const readGuides = () => Object.fromEntries(LINE_ITEMS.map(({ id }) => [id, JSON.parse(read(`assets/guides/${id}.json`))]));

test("선 도안마다 정해 둔 색이 있고, 그 점은 종이 안에 있다 (다르면 scripts/guides.html)", () => {
  const guides = readGuides();
  const { width, height } = plain(loadScripts(["js/data/artworks.js"]).LINE_ART_SIZE);
  assert.deepEqual(readdirSync(new URL("../assets/guides", import.meta.url)).sort(), LINE_ITEMS.map((item) => item.id + ".json").sort());
  Object.entries(guides).forEach(([id, colors]) => {
    assert.ok(colors.length >= 4 && colors.length <= 48, id);
    assert.equal(new Set(colors.map(([color]) => color)).size, colors.length, id);
    colors.forEach(([color, name, points]) => {
      assert.ok(/^#[0-9A-F]{6}$/i.test(color) && name && points.length > 0 && points.length % 4 === 0, id);
      for (let at = 0; at < points.length; at += 4) assert.ok(parseInt(points.slice(at, at + 2), 36) < width && parseInt(points.slice(at + 2, at + 4), 36) < height, id);
    });
  });
});

test("선 도안의 난이도가 칸 수와 맞는다 (60칸까지 쉬움, 200칸까지 보통)", () => {
  const guides = readGuides();
  const countCells = (id) => guides[id].reduce((sum, [, , points]) => sum + points.length / 4, 0);
  const levelOf = (cells) => cells <= 60 ? "easy" : cells <= 200 ? "normal" : "hard";
  assert.deepEqual(LINE_ITEMS.filter((item) => item.difficulty !== levelOf(countCells(item.id))).map((item) => `${item.title} ${countCells(item.id)}칸`), []);
});

test("화면에 나오는 글자가 글꼴에 모두 들어 있다 (빠졌으면 scripts/font.py)", () => {
  const [first, rest] = read("assets/fonts/chars.txt").split("\n");
  assert.deepEqual([...listChars()].filter((char) => !first.includes(char) && !rest.includes(char)), []);
  assert.deepEqual([...listFirstChars()].filter((char) => !first.includes(char)), [], "첫 화면의 글자는 먼저 받는 글꼴에 있어야 한다");
});

test("글꼴 두 파일은 맡은 글자가 겹치지 않고, 첫 화면 뒤에 나머지 글꼴을 부른다", () => {
  const faces = read("css/foundation/base.css").match(/^@font-face.*$/gm);
  const [first, rest] = read("assets/fonts/chars.txt").split("\n");
  const covers = (face, char) => face.match(/unicode-range:([^;]+)/)[1].split(",").some((range) => {
    const [from, to = from] = range.slice(2).split("-").map((code) => parseInt(code, 16));
    return char.codePointAt(0) >= from && char.codePointAt(0) <= to;
  });
  assert.deepEqual(faces.map((face) => exists(face.match(/assets\/fonts\/[\w-]+\.woff2/)[0])), [true, true]);
  assert.ok([...first, ..."0123456789%., "].every((char) => covers(faces[0], char) && !covers(faces[1], char)));
  assert.ok([...rest, ..."AZaz"].every((char) => covers(faces[1], char) && !covers(faces[0], char)));
  const [, letter] = read("js/utils/late.js").match(/REST_LETTER = "(.)"/);
  assert.ok(rest.includes(letter));
});

test("선 도안마다 목록에 거는 표지가 있다 (없으면 scripts/guides.html)", () => {
  assert.deepEqual(LINE_ITEMS.filter((item) => !exists(`assets/images/covers/${item.id}.webp`)).map((item) => item.id), []);
});

test("유리 도안은 모두 다른 도안의 윤곽에서 왔고, 그 윤곽이 되는 도안이 있다", () => {
  assert.deepEqual(GLASS.filter(({ from }) => !ITEMS.some((item) => item.id === from)).map(({ title }) => title), []);
  assert.equal(new Set(GLASS.map(({ from }) => from)).size, GLASS.length);
});

test("첫 화면 앞쪽에 거는 도안이 모두 있다", () => {
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  const books = plain(app.ART_BOOKS);
  assert.ok(books.length > 0);
  assert.deepEqual(books.flatMap((book) => book.arts).filter((id) => !app.findArtwork(id)), []);
  const wall = plain(app.ARTWORKS).map((art) => art.id);
  assert.deepEqual(books.flatMap((book) => book.arts).filter((id) => !wall.includes(id)), []);
  assert.ok(SCENES.every(({ id }) => wall.includes(id)));
});

test("첫 화면에 모든 도안이 한 번씩 걸리고, 구도가 같은 짝은 떨어져 걸린다", () => {
  const view = { React: {}, UIComponents: {}, ArtworkView: {}, Replay: {}, Front: {}, OwnArt: { CATEGORY: "내 도안" } };
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js", "js/data/cover-tones.js", "js/screens/home.js"], view);
  const twins = app.ARTWORKS.filter((art) => app.ARTWORKS.some(({ id }) => id === art.twin));
  assert.ok(twins.length > 5);
  for (const front of app.FRONT_IDS) {
    const wall = plain(app.Wall.mixArtworks(app.findArtwork(front)).map(({ id }) => id));
    assert.equal(wall.at(-1), front, "맨 위에 크게 걸린 그림은 벽의 맨 끝에 둔다");
    assert.equal(wall.length, app.ARTWORKS.length);
    assert.equal(new Set(wall).size, wall.length);
    assert.deepEqual(wall.filter((id, index) => index % app.Wall.BIG_EVERY === app.Wall.BIG_AT).slice(0, PENS.length).sort(), PENS.map(({ id }) => id), `${front} 날 펜화 대작은 앞쪽 큰 자리에`);
    twins.forEach(({ id, twin }) => assert.ok(Math.abs(wall.indexOf(id) - wall.indexOf(twin)) > 12, `${front} 날 ${id} ${twin}`));
  }
});

test("첫 화면에 크게 거는 그림마다 넓은 그림과 세로 그림과 선이 있다", () => {
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  assert.deepEqual(plain(app.FRONT_IDS), Object.keys(WIDE));
  const files = app.FRONT_IDS.flatMap((id) => [`${id}.svg`, `${id}.webp`, `${id}-tall.webp`]);
  assert.deepEqual(plain(files).filter((file) => !exists(`assets/images/front/${file}`)), []);
});

test("HTML 이 먼저 받는 그림은 그날 첫 화면에 걸리는 바로 그 그림이다", () => {
  const code = read("index.html").match(/<script>\s*(\(function\(\) \{\s*const FRONT_IDS[\s\S]*?)<\/script>/)[1];
  for (const [innerWidth, innerHeight] of [[390, 844], [820, 1180], [1440, 900]]) {
    const view = { innerWidth, innerHeight, React: {}, Replay: {} };
    const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js", "js/utils/progress.js", "js/screens/front.js"], view);
    const arts = app.FRONT_IDS.map(app.findArtwork);
    for (let day = 0; day < arts.length; day++) {
      const now = new Date(2026, 11, 29 + day, 9);
      const asked = [];
      const document = { createElement: () => ({}), head: { append: ({ href }) => asked.push(href) } };
      new Function("window", "document", "Date", code)(view, document, Object.assign(function() { return now; }, { UTC: Date.UTC }));
      assert.deepEqual(asked, [app.Front.pathOf(app.ProgressRules.pickTodayArtwork(arts, now), app.Front.shapeOf()).lines]);
    }
  }
});

test("벽에서 내린 도안도 칠하던 사람에게는 열린다", () => {
  const app = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  const shelved = plain(app.SHELVED_ARTWORKS);
  assert.ok(shelved.length > 0);
  assert.deepEqual(shelved.filter((art) => app.ARTWORKS.some(({ id }) => id === art.id) || app.findArtwork(art.id)?.src !== art.src || !exists(art.src)), []);
});

test("점을 줄여 다시 적은 선이 원래 자리에서 벗어나지 않고, 모서리와 닫힌 끝이 남는다", () => {
  const count = 60;
  const at = (angle, radius) => [200 + Math.cos(angle) * radius, 200 + Math.sin(angle) * radius];
  // 반지름 100 인 원을 짧은 곡선 60개로 적고, 네모를 하나 붙인다.
  const reach = 100 * 4 / 3 * Math.tan(Math.PI / count / 2);
  const write = (point) => point.map((value) => value.toFixed(2)).join(" ");
  const arc = Array.from({ length: count }, (_, i) => {
    const [a, b] = [i, i + 1].map((step) => step / count * Math.PI * 2);
    const [p, q] = [at(a, 100), at(b, 100)];
    return `${write([p[0] - Math.sin(a) * reach, p[1] + Math.cos(a) * reach])} ${write([q[0] + Math.sin(b) * reach, q[1] - Math.cos(b) * reach])} ${write(q)}`;
  });
  const long = `M${write(at(0, 100))}C${arc.join(" ")}ZM10 10L50 10L50 50L10 50Z`;
  const short = slimPath(long);
  assert.ok(short.length < long.length / 4, short);
  const [circle, square] = short.split("z");
  const numbers = (text) => text.match(/-?(\d+\.?\d*|\.\d+)/g).map(Number);
  let [x, y, ...rest] = numbers(circle);
  assert.ok(Math.abs(Math.hypot(x - 200, y - 200) - 100) < 0.3);
  for (let i = 0; i < rest.length; i += 6) {
    const [a, b, c, d, dx, dy] = rest.slice(i, i + 6);
    const middle = [x + (3 * a + 3 * c + dx) / 8, y + (3 * b + 3 * d + dy) / 8];
    [x, y] = [x + dx, y + dy];
    [[x, y], middle].forEach((point) => assert.ok(Math.abs(Math.hypot(point[0] - 200, point[1] - 200) - 100) < 0.4, `${point}`));
  }
  assert.equal(numbers(square).length, 2 + 3 * 6);
});
