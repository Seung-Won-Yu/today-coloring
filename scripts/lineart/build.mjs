// 코드로 그린 선 도안을 SVG 로 만들고 목록(js/data/lineart.js)을 채운다. 도안 한 장이 파일 하나다.
// 스테인드글라스와 장면(scenes/)의 그림은 브라우저가 필요해 scripts/guides.html 이 만든다. 여기서는 목록에만 넣는다.
// 쓰는 법: node scripts/lineart/build.mjs [저장할 폴더]
//   폴더를 주면 그림만 그곳에 만들어 미리 볼 수 있다.
// 펜화 대작은 그림에서 선을 딴 것이라 scripts/lineart/pen.mjs 가 만든다. 역시 목록에만 넣는다.
// 이미 공개한 도안의 모양을 바꾸면 저장된 그림의 자리가 어긋난다. 그때는 옛 그림을 lineart/old/ 로 옮기고
//   그 도안에 redrawn: true 를 준다 (items.mjs).
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GLASS } from "./glass.mjs";
import { ITEMS } from "./items.mjs";
import { createPage } from "./kit.mjs";
import { PENS } from "./pens.mjs";
import { SCENES } from "./scenes/index.mjs";
import { WIDE } from "./scenes/wide.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// 앞쪽에 거는 도안과 그 순서. "오늘의 그림"도 여기서 고른다.
const BOOKS = [
  { id: "pen", title: "펜화 대작", order: [2, 1, 6, 4, 5, 3] },
  { id: "city", title: "도시와 건축", order: [5, 8, 3, 2, 9, 6, 10, 7, 4, 1] },
  { id: "poster", title: "포스터 한 장", order: [4, 1, 6, 3, 2, 5] },
  { id: "rooms", title: "방과 가게", order: [2, 4, 1, 5, 6, 3] },
  { id: "tale", title: "환상 이야기", order: [4, 3, 1, 6, 5, 2] },
  { id: "specimen", title: "세밀한 표본", order: [4, 1, 2, 5, 3, 6] },
  { id: "wild", title: "살아 있는 것", order: [1, 6, 3, 4, 2, 5] },
  { id: "quiet", title: "빛과 그림자", order: [8, 6, 4, 1, 5, 7, 3, 2] },
  { id: "arcana", title: "별과 카드", order: [2, 6, 1, 5, 4, 3] },
  { id: "window", title: "빛이 드는 창", order: [1, 4, 3, 5, 2, 6] },
  { id: "glass", title: "스테인드글라스", order: [14, 7, 29, 12, 28, 11, 21, 30, 13, 10, 27, 31, 16] },
  { id: "portrait", title: "동물 초상", order: [2, 3, 5, 4, 1] },
  { id: "garden", title: "펜화 정원", order: [4, 2, 3, 6, 5, 1] },
  { id: "endless", title: "끝없는 무늬", order: [7, 5, 6, 4, 8, 1, 2, 3] },
  { id: "vista", title: "겹겹 풍경", order: [1, 2, 4, 3, 6, 5] },
  { id: "folk", title: "민화 한 폭", order: [1, 2, 3] },
  { id: "food", title: "맛있는 식탁", order: [6, 1, 7, 4, 5, 2, 3, 8] },
  { id: "pets", title: "곁의 동물", order: [2, 1, 3, 5, 4, 6] },
  { id: "lands", title: "떠나고 싶은 풍경", order: [2, 5, 9, 1, 8, 6, 3, 7, 4, 10] },
  { id: "beyond", title: "바다와 우주", order: [2, 5, 1, 4, 6, 3] },
  { id: "towns", title: "거리와 작업실", order: [1, 2, 4, 3] }
];

export function render({ draw }) {
  const page = createPage();
  draw(page);
  return page.toSvg();
}

export function renderList() {
  // 유리 조각판은 원래 도안과 구도가 같다. 벽에 나란히 걸리지 않도록 짝(twin)을 적어 둔다.
  const onWall = new Set([...SCENES, ...ITEMS].map(({ id }) => id));
  const list = (items) => items.map(({ draw, from, piece, light, view, engrave, mend, ...item }) => "  " + JSON.stringify(onWall.has(from) ? { ...item, twin: from } : item)).join(",\n");
  const retired = ITEMS.filter((item) => item.file).map((item) => ({ ...item, id: item.file, version: "1", file: "old/" + item.file }));
  const hang = ({ id, order }) => order.map((number) => `${id}-${String(number).padStart(2, "0")}`);
  const books = BOOKS.map(({ order, ...book }) => "  " + JSON.stringify({ ...book, arts: hang({ id: book.id, order }) }));
  return `// scripts/lineart/build.mjs 가 만든다. 손으로 고치지 않는다.\nwindow.LINE_ARTWORKS = [\n${list([...PENS, ...SCENES, ...GLASS, ...ITEMS])}\n];\n// 다시 그리기 전의 도안. 목록에는 없고, 칠하던 기록이 있을 때만 열린다.\nwindow.RETIRED_LINE_ARTWORKS = [\n${list(retired)}\n];\nwindow.ART_BOOKS = [\n${books.join(",\n")}\n];\n// 첫 화면에 넓게 거는 장면 (scenes/wide.mjs)\nwindow.FRONT_IDS = ${JSON.stringify(Object.keys(WIDE))};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const preview = process.argv[2];
  const out = path.resolve(preview || path.join(ROOT, "assets/images/lineart"));
  mkdirSync(out, { recursive: true });
  ITEMS.forEach((item) => writeFileSync(path.join(out, (item.file || item.id) + ".svg"), render(item)));
  if (!preview) writeFileSync(path.join(ROOT, "js/data/lineart.js"), renderList());
  console.log(`${ITEMS.length}장을 ${out} 에 만들었어요`);
}
