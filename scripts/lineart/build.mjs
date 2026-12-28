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

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SERIES = [
  ["mandala", "만다라", mandalas],
  ["tile", "무늬", tiles],
  ["plant", "꽃과 식물", plants],
  ["animal", "동물과 자연", animals],
  ["scene", "풍경 여행", scenes],
  ["object", "일상 소품", objects],
  ["patch", "전통과 공예", patches],
  ["heritage", "전통과 공예", heritage]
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
  return `// scripts/lineart/build.mjs 가 만든다. 손으로 고치지 않는다.\nwindow.LINE_ARTWORKS = [\n${rows.join(",\n")}\n];\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const preview = process.argv[2];
  const out = path.resolve(preview || path.join(ROOT, "assets/images/lineart"));
  mkdirSync(out, { recursive: true });
  ITEMS.forEach((item) => writeFileSync(path.join(out, item.id + ".svg"), render(item)));
  if (!preview) writeFileSync(path.join(ROOT, "js/data/lineart.js"), renderList());
  console.log(`${ITEMS.length}장을 ${out} 에 만들었어요`);
}
