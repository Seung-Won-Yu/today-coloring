// 장면 도안의 밑그림 명암에 쓸 빛과 깊이를 표준 출력에 내보낸다. scripts/shades.py 가 부른다.
// 쓰는 법: node scripts/lineart/shades.mjs <도안>   또는   node scripts/lineart/shades.mjs --list
// 내보내는 것(Float32, 896×1200): 빛 RGB(스스로 빛나거나 하늘인 자리는 -1), 카메라에서 잰 깊이, 그 깊이에서 한 칸의 폭
import { send } from "./lights.mjs";
import { LIGHTS } from "./scenes/lights.mjs";
import { SCENES } from "./scenes/index.mjs";
import { createStage } from "./stage.mjs";

const [width, height] = [896, 1200];
const [id] = process.argv.slice(2);
const OPEN = { light: [-1, -1, -1] };

if (id === "--list") console.log(SCENES.filter((scene) => scene.shades).map((scene) => scene.id).join("\n"));
else {
  const scene = SCENES.find((item) => item.id === id);
  // 도안에 선으로 남지 않은 조각을 둘레에 묻는 설정은 노을과 밤의 것을 함께 쓴다.
  const { day } = LIGHTS[id] || {};
  const probe = (hit) => {
    const { sky, mat } = hit;
    if (sky !== undefined || mat && (mat.glow || mat.isClear)) return OPEN;
    return day && day.probe ? day.probe(hit) : null;
  };
  const stage = createStage({ ...scene.view, probe, width, height });
  scene.draw(stage);
  const { rays, depth } = stage.shoot();
  const { fov = 40, ortho } = scene.view;
  const step = ortho ? ortho / height : 2 * Math.tan(fov * Math.PI / 360) / height;
  [rays.light, depth, depth.map((z) => ortho ? step : z * step)].forEach(send);
}
