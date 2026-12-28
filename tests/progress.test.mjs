import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers.mjs';

const { ProgressRules, ARTWORKS } = loadScripts(['js/data/artworks.js', 'js/utils/progress.js']);
const fills = (...xs) => xs.map((x) => ({ x, y: 1, color: '#E0584F' }));

test('가장 최근에 칠하던 그림을 이어서 권하고, 보관을 마친 그림은 뺀다', () => {
  const progress = { a: { fills: fills(1), updatedAt: 5 }, b: { fills: fills(1, 2), updatedAt: 9 }, c: { fills: fills(3) } };
  assert.equal(ProgressRules.findResumeId(progress, []), 'b');
  assert.equal(ProgressRules.findResumeId(progress, [{ artId: 'b', fills: fills(1, 2) }]), 'a');
  assert.equal(ProgressRules.findResumeId(progress, [{ artId: 'b', fills: fills(1) }]), 'b');
  assert.equal(ProgressRules.findResumeId({}, []), null);
});

test('이어 칠한 그림과 새로 칠한 그림을 구분한다', () => {
  assert.equal(ProgressRules.isContinuation(fills(1), fills(1, 2)), true);
  assert.equal(ProgressRules.isContinuation(fills(1, 2), fills(3, 4, 5)), false);
  assert.equal(ProgressRules.sameFills(fills(1), fills(1, 2)), false);
});

test('오늘의 도안은 하루 동안 같고, 40일이면 모든 도안이 한 번씩 나온다', () => {
  const day = (offset) => new Date(2026, 11, 28 + offset, 15);
  assert.equal(ProgressRules.pickTodayArtwork(ARTWORKS, new Date(2026, 11, 28, 0, 1)).id, ProgressRules.pickTodayArtwork(ARTWORKS, new Date(2026, 11, 28, 23, 59)).id);
  assert.equal(new Set(Array.from({ length: 40 }, (_, i) => ProgressRules.pickTodayArtwork(ARTWORKS, day(i)).id)).size, 40);
  const today = ProgressRules.pickTodayArtwork(ARTWORKS, day(0)).id;
  assert.notEqual(ProgressRules.pickTodayArtwork(ARTWORKS, day(0), [today]).id, today);
  assert.ok(ProgressRules.pickTodayArtwork(ARTWORKS, day(0), ARTWORKS.map((art) => art.id)));
});
