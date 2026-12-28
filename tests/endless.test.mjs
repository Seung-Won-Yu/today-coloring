import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, sketch } from '../js/utils/endless.mjs';
import { loadScripts, plain } from './helpers.mjs';

const { COLOR_SETS } = loadScripts(['js/data/palette.js']);
const SETS = plain(COLOR_SETS);
const SEEDS = [1, 77, 2026, 987654321];
const LEVELS = [0, 1, 2];
const draw = (kind, seed, level = 1, options) => sketch({ kind, seed, level }, SETS, options);

test('끝없는 도안은 종류마다 이름이 다르고, 화면에 보일 이름이 있다', () => {
  assert.equal(new Set(KINDS.map(({ id }) => id)).size, KINDS.length);
  assert.deepEqual(KINDS.filter(({ name }) => !name).map(({ id }) => id), []);
});

test('같은 씨앗이면 같은 그림이 나오고, 다른 씨앗이면 다른 그림이 나온다', () => {
  KINDS.forEach(({ id }) => {
    assert.equal(draw(id, 77).svg, draw(id, 77).svg, id);
    assert.notEqual(draw(id, 77).svg, draw(id, 78).svg, id);
  });
});

test('색을 정하려고 다시 그려도 선은 그대로다', () => {
  KINDS.forEach(({ id }) => {
    const [plainOne, tinted] = [draw(id, 2026), draw(id, 2026, 1, { isTinted: true })];
    assert.equal(plainOne.set.id, tinted.set.id, id);
    const paths = ({ svg }) => [...svg.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d);
    assert.deepEqual(paths(plainOne), paths(tinted), id);
  });
});

KINDS.forEach(({ id, name }) => test(`${name}: 어떤 씨앗과 칸 크기에서도 그림이 깨지지 않는다`, () => {
  SEEDS.forEach((seed) => LEVELS.forEach((level) => {
    const { svg, set } = draw(id, seed, level);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|null/, `${id} ${seed} ${level}`);
    assert.match(svg, /viewBox="0 0 896 1200"/);
    assert.ok(svg.length > 1500, `${id} ${seed} ${level}: 거의 빈 그림`);
    assert.ok(SETS.some((item) => item.id === set.id));
  }));
}));
