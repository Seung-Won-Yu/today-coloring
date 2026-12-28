// 스테인드글라스 도안. 이미 있는 도안의 윤곽을 그대로 가져와, 면 안을 유리 조각처럼 곧은 선으로 가른다 (js/utils/photo-art.js 의 glass).
// 칠하고 재는 데 브라우저가 필요해서 그림은 scripts/guides.html 이 만들어 저장한다.
// 다시 만들면 조각이 달라져 칠하던 그림이 어긋나므로 이미 있는 그림은 그대로 두고, 새 도안은 맨 뒤에 더한다.
//   from   바탕이 되는 도안
//   piece  조각 하나의 넓이. 작을수록 잘게 갈린다.
//   light  빛이 오는 자리 (종이의 가로세로를 0~1 로 본 값)
// 벽에서 내린 도안의 번호. 칠하던 사람에게는 그대로 열린다 (items.mjs 의 SHELVED 와 같다).
// 1~6 은 눈동자가 없어 얼굴이 어색하다. 같은 동물이 portrait 에 더 잘 그려져 있다.
const SHELVED = [1, 2, 3, 4, 5, 6, 8, 9, 15, 17, 18, 19, 20, 22, 23, 24, 25, 26];

export const GLASS = [
  { title: "사자", difficulty: "normal", set: "autumn", from: "portrait-01", piece: 1700, light: [0.5, 0.42] },
  { title: "호랑이", difficulty: "hard", set: "tropic", from: "portrait-03", piece: 1700, light: [0.5, 0.4] },
  { title: "여우", difficulty: "hard", set: "autumn", from: "portrait-04", piece: 1700, light: [0.5, 0.3] },
  { title: "부엉이", difficulty: "hard", set: "night", from: "portrait-06", piece: 1700, light: [0.5, 0.35] },
  { title: "사슴", difficulty: "hard", set: "forest", from: "portrait-02", piece: 1700, light: [0.5, 0.3] },
  { title: "코끼리", difficulty: "normal", set: "dancheong", from: "portrait-05", piece: 1700, light: [0.5, 0.35] },
  { title: "큰 파도", difficulty: "hard", set: "sea", from: "vista-02", piece: 1500, light: [0.68, 0.24] },
  { title: "양귀비", difficulty: "hard", set: "blossom", from: "garden-04", piece: 1700, light: [0.72, 0.2] },
  { title: "어항", difficulty: "normal", set: "sea", from: "calm-02", piece: 2200, light: [0.4, 0.45] },
  { title: "모란", difficulty: "hard", set: "blossom", from: "garden-01", piece: 1700, light: [0.4, 0.3] },
  { title: "나비", difficulty: "normal", set: "tropic", from: "animal-02", piece: 1700, light: [0.5, 0.45] },
  { title: "바다거북", difficulty: "normal", set: "sea", from: "animal-03", piece: 1700, light: [0.5, 0.3] },
  { title: "수련", difficulty: "hard", set: "blossom", from: "plant-04", piece: 1700, light: [0.5, 0.5] },
  { title: "별밤", difficulty: "hard", set: "night", from: "vista-01", piece: 1700, light: [0.85, 0.2] },
  { title: "초승달", difficulty: "normal", set: "night", from: "scene-08", piece: 1700, light: [0.5, 0.35] },
  { title: "열대 잎", difficulty: "normal", set: "tropic", from: "plant-03", piece: 1700, light: [0.6, 0.3] },
  { title: "튤립", difficulty: "normal", set: "blossom", from: "calm-07", piece: 2000, light: [0.5, 0.35] },
  { title: "등대", difficulty: "normal", set: "night", from: "scene-03", piece: 1700, light: [0.5, 0.25] },
  { title: "고래", difficulty: "normal", set: "sea", from: "calm-08", piece: 2200, light: [0.72, 0.25] },
  { title: "돛단배", difficulty: "normal", set: "sunset", from: "calm-06", piece: 2200, light: [0.72, 0.25] },
  { title: "들판의 해", difficulty: "hard", set: "sunset", from: "vista-03", piece: 1700, light: [0.5, 0.15] },
  { title: "붉은 버섯", difficulty: "normal", set: "forest", from: "plant-06", piece: 1700, light: [0.5, 0.2] },
  { title: "열대어", difficulty: "normal", set: "tropic", from: "animal-05", piece: 1700, light: [0.5, 0.4] },
  { title: "풍차", difficulty: "normal", set: "sunset", from: "scene-07", piece: 1700, light: [0.7, 0.2] },
  { title: "꽃병", difficulty: "hard", set: "blossom", from: "plant-09b", piece: 1700, light: [0.4, 0.4] },
  { title: "해 뜨는 산", difficulty: "normal", set: "sunset", from: "scene-01", piece: 1700, light: [0.65, 0.2] },
  { title: "잉어", difficulty: "hard", set: "dancheong", from: "folk-02", piece: 1700, light: [0.5, 0.4] },
  { title: "등나무", difficulty: "hard", set: "blossom", from: "garden-05", piece: 1700, light: [0.4, 0.3] },
  { title: "수국", difficulty: "hard", set: "sea", from: "garden-06", piece: 1700, light: [0.4, 0.3] },
  { title: "일월오봉도", difficulty: "hard", set: "dancheong", from: "folk-01", piece: 1700, light: [0.5, 0.2] },
  { title: "달과 매화", difficulty: "normal", set: "night", from: "garden-03", piece: 1700, light: [0.6, 0.3] }
].map((item, index) => ({
  id: `glass-${String(index + 1).padStart(2, "0")}`,
  category: "스테인드글라스",
  version: "1",
  ...item,
  ...(SHELVED.includes(index + 1) ? { isShelved: true } : {})
}));
