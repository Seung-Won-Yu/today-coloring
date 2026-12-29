// 첫 화면 뒤에 불러오는 파일: 적힌 순서, 기다리기, 끊긴 뒤 다시 받기
import assert from "node:assert/strict";
import test from "node:test";
import { loadScripts } from "./helpers.mjs";

// 스크립트를 붙이면 바로 불러온 것처럼 답하는 문서. broken 에 있는 파일은 실패한다.
function openPage(files, broken = new Set()) {
  const added = [];
  const document = {
    images: [],
    getElementById: () => files && { content: { querySelectorAll: () => files.map((src) => ({ getAttribute: () => src })) } },
    createElement: () => ({}),
    body: { append: (script) => { added.push(script.src); queueMicrotask(() => broken.has(script.src) ? script.onerror() : script.onload()); } }
  };
  const context = loadScripts(["js/utils/late.js"], { document, setTimeout, queueMicrotask, addEventListener() {} });
  return { Late: context.Late, added, broken };
}

test("적힌 순서대로 한 번만 불러오고, 누른 일은 다 온 뒤에 한다", async () => {
  const { Late, added } = openPage(["a.js", "b.js", "c.js"]);
  let opened = 0;
  Late.whenReady(() => { opened += 1; });
  assert.equal(opened, 0, "아직 오지 않았다");
  await Promise.all([Late.load(), Late.arrived]);
  assert.deepEqual([added, opened], [["a.js", "b.js", "c.js"], 1]);
  // 다 온 뒤에는 누른 그 순간에 바로 한다. 공유 창과 전체 화면은 그때만 열린다.
  Late.whenReady(() => { opened += 1; });
  assert.equal(opened, 2);
});

test("도중에 끊기면 알려 주고, 다시 누르면 못 받은 파일부터 받는다", async () => {
  const { Late, added, broken } = openPage(["a.js", "b.js", "c.js"], new Set(["b.js"]));
  const said = [];
  await new Promise((resolve) => Late.whenReady(() => said.push("열림"), () => { said.push("실패"); resolve(); }));
  broken.clear();
  added.length = 0;
  await new Promise((resolve) => Late.whenReady(() => { said.push("열림"); resolve(); }));
  assert.deepEqual([said, added], [["실패", "열림"], ["b.js", "c.js"]]);
});

test("뒤로 미룬 파일이 없는 화면에서는 기다리지 않는다", async () => {
  const { Late, added } = openPage(null);
  await Late.arrived;
  assert.deepEqual(added, []);
});

test("첫 화면의 그림이 온 뒤에 받고, 캔버스에 그릴 그림도 기다린다", async () => {
  const { Late, added } = openPage(["a.js"]);
  let arrive;
  Late.waitFor(new Promise((resolve) => { arrive = resolve; }));
  Late.waitFor(Promise.reject(new Error("그림이 오지 않았다")));
  Late.loadAfterImages();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(added, []);
  arrive();
  await Late.arrived;
  assert.deepEqual(added, ["a.js"]);
});
