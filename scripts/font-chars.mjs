// 화면에 나오는 글자를 모은다. 글꼴에는 이 글자만 담는다 (scripts/font.py).
// 쓰는 법: node scripts/font-chars.mjs
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");
const isShown = (char) => char > "~" && char.trim() !== "";

// 주석은 화면에 나오지 않는다.
export function listChars() {
  const scripts = readdirSync(new URL("js", ROOT), { recursive: true }).map((file) => "js/" + file.replaceAll("\\", "/")).filter((file) => /\.m?js$/.test(file) && !file.includes("/vendor/"));
  const text = [
    ...scripts.map((file) => read(file).replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/\s.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "")),
    ...["index.html", "single.html"].map((file) => read(file).replace(/<!--[\s\S]*?-->/g, ""))
  ].join("");
  return [...new Set(text)].filter(isShown).sort().join("");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(listChars());
