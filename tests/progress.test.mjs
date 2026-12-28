import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts, plain } from './helpers.mjs';

const { ProgressRules, ARTWORKS } = loadScripts(['js/data/lineart.js', 'js/data/artworks.js', 'js/utils/progress.js']);
const fills = (...xs) => xs.map((x) => ({ x, y: 1, color: '#E0584F' }));

test('칠하던 그림을 최근 것부터 권하고, 보관을 마친 그림은 뺀다', () => {
  const progress = { a: { fills: fills(1), updatedAt: 5 }, b: { fills: fills(1, 2), updatedAt: 9 }, c: { fills: fills(3) } };
  const list = (...args) => plain(ProgressRules.listResumeIds(...args));
  assert.deepEqual(list(progress, []), ['b', 'a', 'c']);
  assert.deepEqual(list(progress, [{ artId: 'b', fills: fills(1, 2) }]), ['a', 'c']);
  assert.deepEqual(list(progress, [{ artId: 'b', fills: fills(1) }]), ['b', 'a', 'c']);
  assert.deepEqual(list({}, []), []);
});

test('이어 칠한 그림과 새로 칠한 그림을 구분한다', () => {
  assert.equal(ProgressRules.isContinuation(fills(1), fills(1, 2)), true);
  assert.equal(ProgressRules.isContinuation(fills(1, 2), fills(3, 4, 5)), false);
  assert.equal(ProgressRules.sameFills(fills(1), fills(1, 2)), false);
  assert.equal(ProgressRules.sameFills(fills(1), fills(1).map((fill) => ({ ...fill, m: 'pencil' }))), false);
});

test('오늘의 도안은 하루 동안 같고, 도안 수만큼 지나면 모든 도안이 한 번씩 나온다', () => {
  const day = (offset) => new Date(2026, 11, 28 + offset, 15);
  assert.equal(ProgressRules.pickTodayArtwork(ARTWORKS, new Date(2026, 11, 28, 0, 1)).id, ProgressRules.pickTodayArtwork(ARTWORKS, new Date(2026, 11, 28, 23, 59)).id);
  assert.equal(new Set(Array.from({ length: ARTWORKS.length }, (_, i) => ProgressRules.pickTodayArtwork(ARTWORKS, day(i)).id)).size, ARTWORKS.length);
  const today = ProgressRules.pickTodayArtwork(ARTWORKS, day(0)).id;
  assert.notEqual(ProgressRules.pickTodayArtwork(ARTWORKS, day(0), [today]).id, today);
  assert.ok(ProgressRules.pickTodayArtwork(ARTWORKS, day(0), ARTWORKS.map((art) => art.id)));
});
