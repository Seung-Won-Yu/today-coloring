// 앱 파일이 바뀌면 HTML 과 sw.js 의 버전, 오프라인용 파일 목록, 먼저 받을 첫 화면 그림의 번호를 함께 맞춘다.
// 쓰는 법: node scripts/stamp.mjs   (tests/shell.test.mjs 가 맞춰져 있는지 확인한다)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const PAGE = "index.html";
const STAMPED = [PAGE, "sw.js"];
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");

// 버전 표시와 자동으로 채우는 목록은 해시에서 뺀다. 그래야 두 번 돌려도 결과가 같다.
const normalize = (text) => text
  .replace(/\?v=[\w-]+/g, "?v=")
  .replace(/const VERSION = '[^']*'/, "const VERSION = ''")
  .replace(/const SHELL_FILES = \[[^\]]*\]/, "const SHELL_FILES = []")
  .replace(/const FRONT_IDS = \[[^\]]*\]/, "const FRONT_IDS = []");

export function listShellFiles() {
  const files = Array.from(read(PAGE).matchAll(/(?:href|src)="((?!https?:)[^"?]+)\?v=[\w-]+"/g), (match) => match[1]);
  return [...new Set(files)].sort();
}

export function stamp() {
  const hash = createHash("sha256");
  for (const path of STAMPED) hash.update(normalize(read(path)));
  for (const file of listShellFiles()) hash.update(file).update(readFileSync(new URL(file, ROOT)));
  const version = hash.digest("hex").slice(0, 8);
  const [, frontIds] = read("js/data/lineart.js").match(/window\.FRONT_IDS = (\[[^\]]*\])/);
  const shellList = listShellFiles().map((file) => `  '${file}'`).join(",\n");

  return STAMPED.map((path) => ({
    path,
    before: read(path),
    after: read(path)
      .replace(/\?v=[\w-]+/g, `?v=${version}`)
      .replace(/const VERSION = '[^']*'/, `const VERSION = '${version}'`)
      .replace(/const SHELL_FILES = \[[^\]]*\]/, `const SHELL_FILES = [\n${shellList}\n]`)
      .replace(/const FRONT_IDS = \[[^\]]*\]/, `const FRONT_IDS = ${frontIds}`)
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const changed = stamp().filter(({ before, after }) => before !== after);
  for (const { path, after } of changed) writeFileSync(new URL(path, ROOT), after);
  console.log(changed.length ? "맞춘 파일: " + changed.map(({ path }) => path).join(", ") : "이미 맞춰져 있어요");
}
