// 빛에 비추기: 어떤 그림을 비출 수 있는지, 끌면 해와 바닥의 빛이 손끝을 따라오는지
import assert from "node:assert/strict";
import test from "node:test";
import { loadScripts, plain } from "./helpers.mjs";

const { Sunlight } = loadScripts(["js/ui/sunlight.js"]);
const fill = (m) => ({ x: 1, y: 1, color: "#336699", ...(m ? { m } : {}) });
const VIEW = { width: 390, height: 844, tall: 1200 / 896, top: 0 };
const near = (a, b, gap = 1e-6) => assert.ok(Math.abs(a - b) < gap, `${a} ${b}`);

test("유리 화풍이거나 절반 넘게 유리로 칠한 그림만 빛에 비춘다", () => {
  assert.equal(Sunlight.isGlass([fill("water")], { look: "glass" }), true);
  assert.equal(Sunlight.isGlass([fill("glass")], { look: "oil" }), false);
  assert.equal(Sunlight.isGlass([fill("glass"), fill("glass"), fill()], null), true);
  assert.equal(Sunlight.isGlass([fill("glass"), fill()], { shade: true }), false);
  assert.equal(Sunlight.isGlass([fill("erase")], null), false);
});

test("해의 자리를 방향으로 바꿨다가 되돌리면 그대로다", () => {
  [[0, 0], [0.4, 0.7], [-1, 1], [1, 0.2]].forEach(([x, y]) => {
    const sun = plain(Sunlight.findSun(Sunlight.aim({ x, y })));
    near(sun.x, x);
    near(sun.y, y);
  });
});

test("창에서 끌면 해가 손가락 쪽으로 가고, 끝에서 멈춘다", () => {
  const sun = { x: 0, y: 0.4 };
  const follow = Sunlight.grab({ ...VIEW, at: [195, 300], sun });
  assert.deepEqual(plain(follow([195, 300])), sun);
  const moved = follow([235, 260]);
  assert.ok(moved.x > 0.1 && moved.y > sun.y);
  assert.deepEqual(plain(follow([5000, -5000])), { x: 1, y: 1 });
});

test("바닥에서 끌면 떨어진 빛이 손가락을 따라온다", () => {
  const sun = { x: 0.2, y: 0.4 };
  const follow = Sunlight.grab({ ...VIEW, at: [180, 720], sun });
  near(follow([180, 720]).x, sun.x);
  near(follow([180, 720]).y, sun.y);
  // 빛을 오른쪽으로 끌면 해는 왼쪽으로, 앞으로 당기면 해는 낮아진다.
  assert.ok(follow([240, 720]).x < sun.x);
  assert.ok(follow([180, 780]).y < sun.y);
});
