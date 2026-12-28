// 파일끼리 주고받는 이름이 맞는지. 빌드가 없어서, 이름이 틀리면 화면을 열기 전에는 알 수 없다.
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import { read, ROOT } from "./helpers.mjs";

// 화면이 실제로 부르는 파일만 본다.
const pages = ["index.html", "single.html", "scripts/guides.html"].map(read).join("\n");
const files = readdirSync(ROOT + "/js", { recursive: true }).map((file) => "js/" + file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith(".js") && !file.includes("/vendor/") && pages.includes(file));
const sources = files.map((file) => ({ file, code: read(file).replace(/^\s*\/\/.*$/gm, "") }));
const splitNames = (list) => list.split(",").map((item) => item.trim().split(":")[0].trim()).filter((name) => /^\w+$/.test(name));

// window.이름 = { 하나, 둘 }
const modules = new Map();
sources.forEach(({ file, code }) => {
  for (const [, name, list] of code.matchAll(/(?:window|root)\.([A-Z]\w+) = \{((?:[^{}]|\{[^{}]*\})*)\};/g)) {
    modules.set(name, { file, names: splitNames(list.replace(/\([^()]*\([^()]*\)[^()]*\)|\([^()]*\)/g, "")) });
  }
});

// window.이름.하나 와 const { 하나, 둘 } = window.이름
const uses = sources.flatMap(({ file, code }) => [
  ...Array.from(code.matchAll(/(?:window|self|root)\.([A-Z]\w+)\.(\w+)/g), ([, name, member]) => ({ file, name, member })),
  ...Array.from(code.matchAll(/\{([^{}]*)\} = (?:window|self|root)\.([A-Z]\w+)\b(?!\.)/g), ([, list, name]) => splitNames(list).map((member) => ({ file, name, member }))).flat()
]).filter(({ name }) => modules.has(name));

test("다른 파일에서 부르는 이름이 모두 있다", () => {
  assert.ok(modules.size > 15 && uses.length > 80, `모듈 ${modules.size}개, 부르는 곳 ${uses.length}군데`);
  assert.deepEqual(uses.filter(({ name, member }) => !modules.get(name).names.includes(member)).map(({ file, name, member }) => `${file}: ${name}.${member}`), []);
});

test("내보내는 파일이 부르는 파일보다 먼저 불린다", () => {
  ["index.html", "single.html"].forEach((page) => {
    // <template id="next-files"> 안의 파일은 첫 화면의 파일이 모두 불린 뒤에 온다.
    const next = read(page).match(/<template id="next-files">[\s\S]*?<\/template>/)?.[0] ?? "";
    const list = (html) => Array.from(html.matchAll(/<script src="([^"?]+)/g), (match) => match[1]);
    const order = [...list(read(page).replace(next, "")), ...list(next)];
    // 파일을 읽는 순간 꺼내 쓰는 것만 순서가 중요하다. 함수 안에서 부르는 것은 나중 일이다.
    const early = sources.flatMap(({ file, code }) => Array.from(code.matchAll(/^  const \{[^{}]*\} = window\.([A-Z]\w+);/gm), ([, name]) => ({ file, from: modules.get(name)?.file })));
    const wrong = early.filter(({ file, from }) => from && order.includes(file) && (!order.includes(from) || order.indexOf(from) > order.indexOf(file)));
    assert.deepEqual(wrong, [], page);
  });
});

test("첫 화면은 나중에 받는 파일을 부르지 않는다", () => {
  const next = read("index.html").match(/<template id="next-files">[\s\S]*?<\/template>/)[0];
  const late = [...modules].filter(([, { file }]) => next.includes(file)).map(([name]) => name);
  assert.ok(late.length > 10);
  const { code } = sources.find(({ file }) => file === "js/screens/home.js");
  assert.deepEqual(late.filter((name) => code.includes(`window.${name}`)), []);
});
