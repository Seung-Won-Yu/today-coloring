// 앱 파일이 바뀌면 HTML 과 sw.js 의 버전, 오프라인용 파일 목록을 함께 맞춘다.
// 쓰는 법: node scripts/stamp.mjs   (tests/shell.test.mjs 가 맞춰져 있는지 확인한다)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const PAGES = ["index.html", "single.html"];
const STAMPED = [...PAGES, "test-hub.html", "sw.js"];
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");

// 버전 표시와 자동으로 채우는 목록은 해시에서 뺀다. 그래야 두 번 돌려도 결과가 같다.
const normalize = (text) => text
  .replace(/\?v=[\w-]+/g, "?v=")
  .replace(/const VERSION = '[^']*'/, "const VERSION = ''")
  .replace(/const SHELL_FILES = \[[^\]]*\]/, "const SHELL_FILES = []");

export function listShellFiles() {
  const files = PAGES.flatMap((page) => Array.from(read(page).matchAll(/(?:href|src)="((?!https?:)[^"?]+)\?v=[\w-]+"/g), (match) => match[1]));
  return [...new Set(files)].sort();
}

export function stamp() {
  const hash = createHash("sha256");
  for (const page of [...PAGES, "sw.js"]) hash.update(normalize(read(page)));
  for (const file of listShellFiles()) hash.update(file).update(readFileSync(new URL(file, ROOT)));
  const version = hash.digest("hex").slice(0, 8);
  const shellList = listShellFiles().map((file) => `  '${file}'`).join(",\n");

  return STAMPED.map((path) => ({
    path,
    before: read(path),
    after: read(path)
      .replace(/\?v=[\w-]+/g, `?v=${version}`)
      .replace(/const VERSION = '[^']*'/, `const VERSION = '${version}'`)
      .replace(/const SHELL_FILES = \[[^\]]*\]/, `const SHELL_FILES = [\n${shellList}\n]`)
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const changed = stamp().filter(({ before, after }) => before !== after);
  for (const { path, after } of changed) writeFileSync(new URL(path, ROOT), after);
  console.log(changed.length ? "맞춘 파일: " + changed.map(({ path }) => path).join(", ") : "이미 맞춰져 있어요");
}
