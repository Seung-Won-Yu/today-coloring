// 도안 목록. 여기 적힌 순서가 그대로 번호(id)가 되므로, 새 도안은 묶음의 맨 뒤에 더한다.
import { mandalas } from "./mandala.mjs";
import { patches, tiles } from "./pattern.mjs";
import { plants } from "./plant.mjs";
import { scenes } from "./scene.mjs";
import { animals } from "./animal.mjs";
import { heritage, objects } from "./object.mjs";
import { endless } from "./endless.mjs";
import { vistas } from "./vista.mjs";
import { garden } from "./garden.mjs";
import { folk } from "./folk.mjs";

const SERIES = [
  ["mandala", "만다라", mandalas],
  ["tile", "무늬", tiles],
  ["plant", "꽃과 식물", plants],
  ["animal", "동물과 자연", animals],
  ["scene", "풍경 여행", scenes],
  ["object", "일상 소품", objects],
  ["patch", "전통과 공예", patches],
  ["heritage", "전통과 공예", heritage],
  ["endless", "무늬", endless],
  ["vista", "풍경 여행", vistas],
  ["garden", "꽃과 식물", garden],
  ["folk", "전통과 공예", folk]
];

// redrawn: true  이미 공개한 도안을 다시 그린 것. 새 이름(b)으로 낸다. 같은 이름을 쓰면 저장된 그림에 빈칸이 생기거나 자리가 어긋난다.
//   옛 그림은 lineart/old/ 에 두고, 그 도안을 칠하던 사람에게만 계속 열어 준다.
export const ITEMS = SERIES.flatMap(([series, category, items]) => items.map(({ title, set, level, redrawn = false, draw }, index) => {
  const name = `${series}-${String(index + 1).padStart(2, "0")}`;
  const file = redrawn ? { id: name + "b", version: "2", file: name } : { id: name, version: "1" };
  return { id: file.id, title, category, difficulty: level, set, ...file, draw };
}));
