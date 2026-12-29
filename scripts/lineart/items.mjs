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
import { portraits } from "./portrait.mjs";
import { calm } from "./calm.mjs";
import { posters } from "./poster.mjs";
import { arcana } from "./arcana.mjs";
import { specimens } from "./specimen/index.mjs";
import { windows } from "./window.mjs";

const SERIES = [
  ["mandala", "만다라", mandalas],
  ["tile", "무늬", tiles],
  ["plant", "꽃과 식물", plants],
  ["animal", "동물과 자연", animals],
  ["scene", "풍경 여행", scenes],
  ["object", "음식과 소품", objects],
  ["patch", "전통과 공예", patches],
  ["heritage", "전통과 공예", heritage],
  ["endless", "무늬", endless],
  ["vista", "풍경 여행", vistas],
  ["garden", "꽃과 식물", garden],
  ["folk", "전통과 공예", folk],
  ["portrait", "동물과 자연", portraits],
  // 분류가 여럿이라 도안마다 적는다.
  ["calm", null, calm],
  ["poster", "풍경 여행", posters],
  ["arcana", "환상 이야기", arcana],
  ["specimen", "동물과 자연", specimens],
  ["window", "스테인드글라스", windows]
];

// 벽에서 내린 도안. 칠하던 사람에게는 그대로 열리고, 목록에만 나오지 않는다.
const SHELVED = {
  tile: [8, 9],
  plant: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12],
  animal: [1, 2, 3, 4, 5, 7, 8],
  scene: [1, 2, 3, 4, 5, 6, 7, 8],
  object: [1, 2, 3, 4, 5, 6, 7, 8],
  patch: [1, 3, 4, 6, 7],
  portrait: [6],
  heritage: [1, 2, 3, 4],
  calm: [1, 2, 3, 4, 5, 6, 7, 8]
};

// redrawn: true  이미 공개한 도안을 다시 그린 것. 새 이름(b)으로 낸다. 같은 이름을 쓰면 저장된 그림에 빈칸이 생기거나 자리가 어긋난다.
//   옛 그림은 lineart/old/ 에 두고, 그 도안을 칠하던 사람에게만 계속 열어 준다.
export const ITEMS = SERIES.flatMap(([series, category, items]) => items.map(({ title, set, level, category: own = category, redrawn = false, draw }, index) => {
  const name = `${series}-${String(index + 1).padStart(2, "0")}`;
  const file = redrawn ? { id: name + "b", version: "2", file: name } : { id: name, version: "1" };
  return { id: file.id, title, category: own, difficulty: level, set, ...file, ...(SHELVED[series]?.includes(index + 1) ? { isShelved: true } : {}), draw };
}));
