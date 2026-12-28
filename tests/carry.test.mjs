// 화면 전환: 그림을 이어 주되, 무슨 일이 있어도 화면은 바뀌어야 한다
import assert from "node:assert/strict";
import test from "node:test";
import { loadScripts } from "./helpers.mjs";

const HOME = { left: 20, top: 100, width: 100, height: 130 };
const PAGE = { left: 10, top: 80, width: 370, height: 490 };

function createStage({ hasTransition = true, isStuck = false } = {}) {
  const createPicture = (id, rect) => ({
    id,
    style: {},
    classList: { contains: () => false },
    getBoundingClientRect: () => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height })
  });
  const log = [];
  const timers = [];
  const stage = { pictures: [createPicture("a", HOME), createPicture("b", { ...HOME, left: 140 })] };
  const root = { querySelectorAll: (selector) => stage.pictures.filter((picture) => selector.includes(`"${picture.id}"`)) };
  const document = { addEventListener() {}, removeEventListener() {} };
  if (hasTransition) {
    document.startViewTransition = (update) => {
      let isDone = false;
      const run = () => {
        if (isDone) return;
        isDone = true;
        log.push("담음 " + stage.pictures.filter((picture) => picture.style.viewTransitionName).map((picture) => picture.id));
        update();
        log.push("바뀜 " + stage.pictures.filter((picture) => picture.style.viewTransitionName).map((picture) => picture.id));
      };
      if (!isStuck) run();
      return { ready: Promise.resolve(), finished: Promise.resolve(), skipTransition: () => { log.push("건너뜀"); run(); } };
    };
  }
  const { Carry } = loadScripts(["js/utils/carry.js"], {
    document,
    innerWidth: 390,
    innerHeight: 844,
    CSS: { escape: String },
    ReactDOM: { flushSync: (update) => update() },
    setTimeout: (run) => timers.push(run),
    clearTimeout: (id) => { timers[id - 1] = null; }
  });
  const carry = Carry.createCarry(() => root);
  const open = (picture, isCalm = false) => carry.move({ from: "home", to: "color", picture, isCalm, update: () => { log.push("화면"); stage.pictures = [createPicture("a", PAGE)]; } });
  return { stage, log, open, runTimers: () => timers.forEach((run) => run && run()) };
}

test("고른 그림과 다음 화면의 같은 그림이 이어진다", async () => {
  const { stage, log, open } = createStage();
  open("a");
  assert.deepEqual(log, ["담음 a", "화면", "바뀜 a"]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(stage.pictures[0].style.viewTransitionName, "", "끝나면 이름표를 뗀다");
});

test("이어 줄 그림이 없거나, 움직임을 끄거나, 기능이 없는 브라우저에서는 바로 바뀐다", () => {
  const cases = [[createStage(), "없는 도안"], [createStage(), null], [createStage(), "a", true], [createStage({ hasTransition: false }), "a"]];
  cases.forEach(([{ log, open }, ...args]) => {
    open(...args);
    assert.deepEqual(log, ["화면"]);
  });
});

test("브라우저가 준비에서 멈춰 있으면 움직임을 건너뛰고 넘어간다", () => {
  const { log, open, runTimers } = createStage({ isStuck: true });
  open("a");
  assert.deepEqual(log, []);
  runTimers();
  assert.deepEqual(log, ["건너뜀", "담음 a", "화면", "바뀜 a"]);
});
