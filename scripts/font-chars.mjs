// 화면에 나오는 글자를 모은다. 글꼴에는 이 글자만 담고, 첫 화면에 보이는 글자는 따로 담아 먼저 받는다 (scripts/font.py).
// 쓰는 법: node scripts/font-chars.mjs   (첫 줄은 첫 화면의 글자, 둘째 줄은 나머지)
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");
const isShown = (char) => char > "~" && char.trim() !== "";

// 주석은 화면에 나오지 않는다.
const readScript = (file) => read(file).replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/\s.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
const readPage = () => read("index.html").replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*\/\/.*$/gm, "");
const collect = (...texts) => [...new Set(texts.join(""))].filter(isShown).sort().join("");

export function listChars() {
  const scripts = readdirSync(new URL("js", ROOT), { recursive: true }).map((file) => "js/" + file.replaceAll("\\", "/")).filter((file) => /\.m?js$/.test(file) && !file.includes("/vendor/"));
  return collect(...scripts.map(readScript), readPage());
}

// 앱을 처음 열었을 때 보이는 글자: 첫 화면의 글과 분류, 크게 걸리는 그림의 제목
export function listFirstChars() {
  const data = readScript("js/data/lineart.js");
  const ids = JSON.parse(data.match(/window\.FRONT_IDS = (\[[^\]]*\])/)[1]);
  const titles = ids.map((id) => data.match(new RegExp(`"id":"${id}".*?"title":"([^"]*)"`))[1]);
  const [, categories] = readScript("js/data/artworks.js").match(/CATEGORY_ORDER = \[([^\]]*)\]/);
  return collect(readPage(), readScript("js/screens/home.js"), readScript("js/screens/front.js"), categories, ...titles);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const first = listFirstChars();
  console.log(first + "\n" + [...listChars()].filter((char) => !first.includes(char)).join(""));
}
