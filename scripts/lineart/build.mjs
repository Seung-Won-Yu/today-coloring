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

// 첫 화면에 묶어서 거는 모음. 모음마다 방 하나를 쓰고 wall 이 그 방의 벽 색이다. 맨 앞 도안이 크게 걸린다.
// 모음 하나는 3장, 6장, 8장이어야 줄이 딱 맞는다 (js/screens/home.js 의 hangArts).
const BOOKS = [
  { id: "portrait", title: "동물 초상", note: "눈을 맞추고 칠하는 얼굴", wall: "#5B3A1F", order: [2, 3, 6, 5, 4, 1] },
  { id: "garden", title: "펜화 정원", note: "가까이 들여다본 꽃과 풀", wall: "#2B4A3B", order: [4, 2, 3, 6, 5, 1] },
  { id: "endless", title: "끝없는 무늬", note: "칠할수록 깊어지는 무늬", wall: "#4C2B4A", order: [7, 5, 6, 4, 8, 1, 2, 3] },
  { id: "vista", title: "겹겹 풍경", note: "결을 따라 칠하는 먼 풍경", wall: "#262F5C", order: [1, 2, 4, 3, 6, 5] },
  { id: "folk", title: "민화 한 폭", note: "병풍과 청자에서 빌려 온 그림", wall: "#7A2C23", order: [1, 2, 3] }
];
// 첫 화면의 "금방 끝나는 그림"에 거는 순서. 아직 칠하지 않은 것부터 여섯 장이 걸린다.
const QUICK = { id: "calm", order: [8, 2, 7, 5, 4, 3, 1, 6] };

export function render({ draw }) {
  const page = createPage();
  draw(page);
  return page.toSvg();
}

export function renderList() {
  const list = (items) => items.map(({ draw, ...item }) => "  " + JSON.stringify(item)).join(",\n");
  const retired = ITEMS.filter((item) => item.file).map((item) => ({ ...item, id: item.file, version: "1", file: "old/" + item.file }));
  const hang = ({ id, order }) => order.map((number) => `${id}-${String(number).padStart(2, "0")}`);
  const books = BOOKS.map(({ order, ...book }) => "  " + JSON.stringify({ ...book, arts: hang({ id: book.id, order }) }));
  return `// scripts/lineart/build.mjs 가 만든다. 손으로 고치지 않는다.\nwindow.LINE_ARTWORKS = [\n${list(ITEMS)}\n];\n// 다시 그리기 전의 도안. 목록에는 없고, 칠하던 기록이 있을 때만 열린다.\nwindow.RETIRED_LINE_ARTWORKS = [\n${list(retired)}\n];\nwindow.ART_BOOKS = [\n${books.join(",\n")}\n];\nwindow.QUICK_ARTS = ${JSON.stringify(hang(QUICK))};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const preview = process.argv[2];
  const out = path.resolve(preview || path.join(ROOT, "assets/images/lineart"));
  mkdirSync(out, { recursive: true });
  ITEMS.forEach((item) => writeFileSync(path.join(out, (item.file || item.id) + ".svg"), render(item)));
  if (!preview) writeFileSync(path.join(ROOT, "js/data/lineart.js"), renderList());
  console.log(`${ITEMS.length}장을 ${out} 에 만들었어요`);
}
