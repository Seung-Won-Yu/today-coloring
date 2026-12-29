// 장면 도안의 한 시간을 다시 비추고, 자리마다의 빛을 표준 출력에 내보낸다. scripts/lights.py 가 부른다.
// 쓰는 법: node scripts/lineart/lights.mjs <도안> <day|dusk|night>   또는   node scripts/lineart/lights.mjs --list
// 내보내는 것(Float32, 896×1200): 빛 RGB, 스스로 내는 빛 RGB, 색을 빼는 정도, 칸 번호
import { writeSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LIGHTS } from "./scenes/lights.mjs";
import { SCENES } from "./scenes/index.mjs";
import { createStage } from "./stage.mjs";

const [width, height] = [896, 1200];
const [id, time] = process.argv.slice(2);

export function send(array) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  for (let at = 0; at < bytes.length;) {
    try { at += writeSync(1, bytes, at); } catch (error) { if (error.code !== "EAGAIN") throw error; }
  }
}

// shades.mjs 가 send 만 빌려 쓸 때는 아래를 돌리지 않는다.
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain && id === "--list") console.log(Object.keys(LIGHTS).join("\n"));
else if (isMain) {
  const scene = SCENES.find((item) => item.id === id);
  const { view = {}, probe = () => null } = LIGHTS[id][time] || {};
  const stage = createStage({ ...scene.view, ...view, probe, width, height });
  scene.draw(stage);
  const { rays, keys } = stage.shoot();
  const names = new Map();
  const cells = Float32Array.from(keys, (key) => { if (!names.has(key)) names.set(key, names.size); return names.get(key); });
  [rays.light, rays.glow, rays.mono, cells].forEach(send);
}
