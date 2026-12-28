// 선 도안을 SVG 로 만들고 목록(js/data/lineart.js)을 채운다. 도안 한 장이 파일 하나다.
// 쓰는 법: node scripts/lineart/build.mjs [저장할 폴더]
//   폴더를 주면 그림만 그곳에 만들어 미리 볼 수 있다.
// 이미 공개한 도안의 모양을 바꾸면 저장된 그림의 자리가 어긋난다. 그때는 옛 그림을 lineart/old/ 로 옮기고
//   그 도안에 redrawn: true 를 준다 (items.mjs).
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ITEMS } from "./items.mjs";
import { createPage } from "./kit.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// 첫 화면에 묶어서 거는 모음. 맨 앞 도안이 크게 걸리는 칠한 견본이 된다.
const BOOKS = [
  { id: "garden", title: "펜화 정원", note: "가까이 들여다본 꽃과 풀", order: [4, 2, 3, 6, 5, 1] },
  { id: "endless", title: "끝없는 무늬", note: "칠할수록 깊어지는 무늬", order: [7, 5, 6, 4, 8, 1, 2, 3] },
  { id: "vista", title: "겹겹 풍경", note: "결을 따라 칠하는 먼 풍경", order: [1, 2, 4, 3, 6, 5] },
  { id: "folk", title: "민화 한 폭", note: "병풍과 청자에서 빌려 온 그림", order: [1, 2, 3] }
];

export function render({ draw }) {
  const page = createPage();
  draw(page);
  return page.toSvg();
}

export function renderList() {
  const list = (items) => items.map(({ draw, ...item }) => "  " + JSON.stringify(item)).join(",\n");
  const retired = ITEMS.filter((item) => item.file).map((item) => ({ ...item, id: item.file, version: "1", file: "old/" + item.file }));
  const books = BOOKS.map(({ order, ...book }) => "  " + JSON.stringify({ ...book, arts: order.map((number) => `${book.id}-${String(number).padStart(2, "0")}`) }));
  return `// scripts/lineart/build.mjs 가 만든다. 손으로 고치지 않는다.\nwindow.LINE_ARTWORKS = [\n${list(ITEMS)}\n];\n// 다시 그리기 전의 도안. 목록에는 없고, 칠하던 기록이 있을 때만 열린다.\nwindow.RETIRED_LINE_ARTWORKS = [\n${list(retired)}\n];\nwindow.ART_BOOKS = [\n${books.join(",\n")}\n];\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const preview = process.argv[2];
  const out = path.resolve(preview || path.join(ROOT, "assets/images/lineart"));
  mkdirSync(out, { recursive: true });
  ITEMS.forEach((item) => writeFileSync(path.join(out, (item.file || item.id) + ".svg"), render(item)));
  if (!preview) writeFileSync(path.join(ROOT, "js/data/lineart.js"), renderList());
  console.log(`${ITEMS.length}장을 ${out} 에 만들었어요`);
}
