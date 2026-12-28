// 선 도안을 SVG 로 만들고 목록(js/data/lineart.js)을 채운다. 도안 한 장이 파일 하나다.
// 쓰는 법: node scripts/lineart/build.mjs [저장할 폴더]
//   폴더를 주면 그림만 그곳에 만들어 미리 볼 수 있다.
// 이미 공개한 도안의 모양을 바꾸면 저장된 그림의 자리가 어긋난다. 그때는 그 도안에 version: "2" 처럼 새 번호를 준다.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createPage } from "./kit.mjs";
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

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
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

// 첫 화면에 묶어서 거는 모음. 맨 앞 도안이 크게 걸리는 칠한 견본이 된다.
const BOOKS = [
  { id: "garden", title: "펜화 정원", note: "가까이 들여다본 꽃과 풀", order: [4, 2, 3, 6, 5, 1] },
  { id: "endless", title: "끝없는 무늬", note: "칠할수록 깊어지는 무늬", order: [7, 5, 6, 4, 8, 1, 2, 3] },
  { id: "vista", title: "겹겹 풍경", note: "결을 따라 칠하는 먼 풍경", order: [1, 2, 4, 3, 6, 5] },
  { id: "folk", title: "민화 한 폭", note: "병풍과 청자에서 빌려 온 그림", order: [2, 1, 3] }
];

export const ITEMS = SERIES.flatMap(([series, category, items]) => items.map(({ title, set, level, version = "1", draw }, index) => ({
  id: `${series}-${String(index + 1).padStart(2, "0")}`, title, category, difficulty: level, set, version, draw
})));

export function render({ draw }) {
  const page = createPage();
  draw(page);
  return page.toSvg();
}

export function renderList() {
  const rows = ITEMS.map(({ draw, ...item }) => "  " + JSON.stringify(item));
  const books = BOOKS.map(({ order, ...book }) => "  " + JSON.stringify({ ...book, arts: order.map((number) => `${book.id}-${String(number).padStart(2, "0")}`) }));
  return `// scripts/lineart/build.mjs 가 만든다. 손으로 고치지 않는다.\nwindow.LINE_ARTWORKS = [\n${rows.join(",\n")}\n];\nwindow.ART_BOOKS = [\n${books.join(",\n")}\n];\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const preview = process.argv[2];
  const out = path.resolve(preview || path.join(ROOT, "assets/images/lineart"));
  mkdirSync(out, { recursive: true });
  ITEMS.forEach((item) => writeFileSync(path.join(out, item.id + ".svg"), render(item)));
  if (!preview) writeFileSync(path.join(ROOT, "js/data/lineart.js"), renderList());
  console.log(`${ITEMS.length}장을 ${out} 에 만들었어요`);
}
