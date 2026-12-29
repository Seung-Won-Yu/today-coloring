// 완성작에 입히는 노을과 밤, 칠하는 동안 까는 밑그림 명암: 빛 계산, 지도 파일, 도안의 모양을 바꾸지 않는지
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { LIGHTS } from "../scripts/lineart/scenes/lights.mjs";
import { SCENES } from "../scripts/lineart/scenes/index.mjs";
import { createStage } from "../scripts/lineart/stage.mjs";
import { loadScripts, plain, ROOT } from "./helpers.mjs";

const { Relight } = loadScripts(["js/utils/relight.js"]);
// 지도에 적는 방법은 scripts/lights.py 의 encode 와 같다.
const encode = (value) => Math.round(Math.min(1, value / 2.6) ** (1 / 2.2) * 255);

// 한 점짜리 그림에 빛을 입힌다.
function light(color, { ratio = [1, 1, 1], glow = [0, 0, 0], mono = 0, bloom = [0, 0, 0] }) {
  const panels = { ratio: ratio.map(encode), glow: glow.map(encode), mono: [mono, mono, mono].map((value) => Math.round(value * 255)), bloom: bloom.map(encode) };
  const out = new Uint8ClampedArray(4);
  Relight.castStrip(new Uint8ClampedArray([...color, 255]), out, 1, 0, 1, (name) => [...panels[name], 255]);
  return [...out];
}

test("빛이 그대로면 칠한 색이 그대로 보이고, 어두워지면 어두워진다", () => {
  const paint = [200, 120, 60];
  light(paint, {}).slice(0, 3).forEach((value, k) => assert.ok(Math.abs(value - paint[k]) <= 3, `${value} ${paint[k]}`));
  light(paint, { ratio: [0.2, 0.2, 0.3] }).slice(0, 3).forEach((value, k) => assert.ok(value < paint[k] * 0.62));
  assert.equal(light(paint, {})[3], 255);
});

test("불 켜진 창은 빛나지만 그 위의 검은 선은 검은 채로 남는다", () => {
  const glow = [2.4, 1.15, 0.32];
  const [r, g, b] = light([90, 110, 150], { ratio: [0.1, 0.1, 0.2], glow });
  assert.ok(r > 190 && r > g && g > b, [r, g, b].join());
  assert.ok(Math.max(...light([0, 0, 0], { glow, bloom: [1, 1, 1] }).slice(0, 3)) < 10);
});

test("하늘은 어떤 색으로 칠했어도 그 시간의 빛깔이 된다", () => {
  const night = { ratio: [0.05, 0.08, 0.26], mono: 0.85 };
  [[230, 90, 60], [90, 190, 80], [250, 240, 200]].forEach((paint) => { const [r, , b] = light(paint, night); assert.ok(b > r, paint.join()); });
});

test("빛은 장면 도안에서만, 아는 이름만 입힌다", () => {
  assert.equal(Relight.lightOf({ hasLights: true }, { light: "dusk" }), "dusk");
  assert.equal(Relight.lightOf({ hasLights: true }, { light: "laser" }), null);
  assert.equal(Relight.lightOf({ hasLights: false }, { light: "dusk" }), null);
  assert.equal(Relight.lightOf({ hasLights: true }, null), null);
});

test("빛을 고를 수 있는 도안마다 노을과 밤의 지도가 있다", () => {
  const { ARTWORKS } = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  const lit = plain(ARTWORKS.filter((art) => art.hasLights).map((art) => art.id)).sort();
  assert.deepEqual(lit, Object.keys(LIGHTS).sort());
  const folder = path.join(ROOT, "assets/lights");
  assert.deepEqual(readdirSync(folder).sort(), lit.flatMap((id) => Relight.LIGHTS.map((name) => `${id}-${name}.webp`)).sort());
  readdirSync(folder).forEach((file) => assert.ok(statSync(path.join(folder, file)).size < 60000, file));
});

test("빛을 재어도 도안의 칸은 그대로다", () => {
  const scene = SCENES.find((item) => item.id === "quiet-08");
  const shoot = (extra) => { const stage = createStage({ ...scene.view, ...extra, width: 112, height: 150 }); scene.draw(stage); return stage.shoot(); };
  const [plainShot, probed] = [shoot({}), shoot({ probe: () => null })];
  assert.equal(plainShot.rays, undefined);
  assert.deepEqual([...probed.keys], [...plainShot.keys]);
  assert.equal(probed.rays.light.length, 112 * 150 * 3);
});

test("밑그림 명암은 장면 도안에서만 깔고, 노을과 밤의 빛에는 겹치지 않는다", () => {
  const scene = { hasLights: true, hasShade: true };
  assert.equal(Relight.isShaded(scene, { shade: true }), true);
  assert.equal(Relight.isShaded(scene, { look: "oil", shade: true }), true);
  assert.equal(Relight.isShaded(scene, { shade: true, light: "night" }), false);
  assert.equal(Relight.isShaded(scene, { look: "oil" }), false);
  assert.equal(Relight.isShaded(scene, null), false);
  assert.equal(Relight.isShaded({ hasShade: false }, { shade: true }), false);
});

test("명암을 깔 수 있는 도안마다 그 그림이 한 장씩 있다", () => {
  const { ARTWORKS } = loadScripts(["js/data/lineart.js", "js/data/artworks.js"]);
  const shaded = plain(ARTWORKS.filter((art) => art.hasShade).map((art) => art.id)).sort();
  assert.ok(shaded.length > 60, String(shaded.length));
  const folder = path.join(ROOT, "assets/shades");
  assert.deepEqual(readdirSync(folder).sort(), shaded.map((id) => `${id}.webp`).sort());
  readdirSync(folder).forEach((file) => assert.ok(statSync(path.join(folder, file)).size < 40000, file));
});
