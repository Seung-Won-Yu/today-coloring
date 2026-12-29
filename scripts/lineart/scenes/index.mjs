// 무대에서 그린 도안의 목록. 한 장이 { title, category, set, view(무대의 설정), draw(무대), engrave(새기는 설정) }
// 이름은 묶음 안에서의 차례다. 새 도안은 묶음의 맨 끝에 더한다. 사이에 끼우면 이미 칠한 그림이 다른 도안으로 열린다.
import { BEYOND } from "./beyond.mjs";
import { CITIES } from "./cities.mjs";
import { CREATURES } from "./creatures.mjs";
import { FOOD } from "./food.mjs";
import { LANDS } from "./lands.mjs";
import { LIGHTS } from "./lights.mjs";
import { PETS } from "./pets.mjs";
import { QUIET } from "./quiet.mjs";
import { ROOMS } from "./rooms.mjs";
import { SHAPES } from "./shapes.mjs";
import { TALES } from "./tales.mjs";
import { TOWNS } from "./towns.mjs";

const GROUPS = { rooms: ROOMS, city: [...SHAPES, ...CITIES], tale: TALES, wild: CREATURES, quiet: QUIET, food: FOOD, pets: PETS, lands: LANDS, beyond: BEYOND, towns: TOWNS };
// 난이도는 칸 수로 정한다 (js/data/artworks.js). 여기 없으면 모두 hard
const EASY = ["quiet-01", "quiet-02", "quiet-03", "quiet-04", "quiet-07", "quiet-08", "food-05", "lands-10"];
const NORMAL = ["rooms-01", "rooms-03", "city-07", "tale-04", "quiet-05", "quiet-06",
  "food-01", "food-02", "food-03", "food-07", "pets-01", "pets-02", "pets-03", "pets-05", "pets-06", "lands-08", "beyond-03", "beyond-04", "towns-03"];
// 온통 스스로 빛나는 면이라 그림자가 없는 장면. 밑그림 명암(scripts/shades.py)을 굽지 않는다.
const SHADELESS = ["quiet-02"];

export const SCENES = Object.entries(GROUPS).flatMap(([group, scenes]) => scenes.map((scene, index) => {
  const id = `${group}-${String(index + 1).padStart(2, "0")}`;
  return { id, version: "1", difficulty: EASY.includes(id) ? "easy" : NORMAL.includes(id) ? "normal" : "hard", ...scene, ...(LIGHTS[id] ? { lights: true } : {}), ...(SHADELESS.includes(id) ? {} : { shades: true }) };
}));
