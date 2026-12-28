import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers.mjs';

const { ScreenHistory } = loadScripts(['js/utils/navigation.js']);

// 브라우저의 방문 기록 흉내
function createBrowser() {
  const entries = [null];
  let index = 0;
  let listener = null;
  return {
    get depth() { return index; },
    addEventListener: (_, callback) => { listener = callback; },
    removeEventListener: () => { listener = null; },
    history: {
      replaceState: (state) => { entries[index] = state; },
      pushState: (state) => { entries.splice(++index, Infinity, state); },
      go: (delta) => { index += delta; listener({ state: entries[index] }); }
    }
  };
}

test('뒤로 가기는 앞 화면으로, 목록 버튼은 목록까지 한 번에 돌아간다', () => {
  const browser = createBrowser();
  const seen = [];
  const nav = ScreenHistory.createScreenHistory({ root: 'lobby', onChange: (screen) => seen.push(screen), target: browser });
  ['home', 'color', 'done'].forEach((screen) => nav.go(screen));
  browser.history.go(-1);
  assert.equal(seen.at(-1), 'color');
  nav.go('done');
  nav.go('home');
  assert.equal(seen.at(-1), 'home');
  assert.equal(browser.depth, 1);
  nav.go('home');
  assert.equal(browser.depth, 1);
});

test('갤러리에서 다시 칠한 뒤에도 목록과 갤러리로 돌아갈 수 있다', () => {
  const browser = createBrowser();
  const seen = [];
  const nav = ScreenHistory.createScreenHistory({ root: 'lobby', onChange: (screen) => seen.push(screen), target: browser });
  ['home', 'gallery', 'view', 'color'].forEach((screen) => nav.go(screen));
  browser.history.go(-1);
  assert.equal(seen.at(-1), 'view');
  nav.go('gallery');
  assert.equal(browser.depth, 2);
  browser.history.go(-2);
  assert.equal(seen.at(-1), 'lobby');
});
