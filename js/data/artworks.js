// 저장된 그림이 어느 도안 기준인지 나타낸다. 칸 모양이 달라져 옛 기록을 쓸 수 없을 때만 올린다.
var ARTWORK_SAVE_VERSION = '1';

// 선 도안은 SVG 한 장이고, 이 크기로 그린 자리를 기준으로 색칠 기록을 남긴다. 바꾸면 저장된 그림이 어긋난다.
var LINE_ART_SIZE = { width: 896, height: 1200 };

var CATEGORY_ORDER = ['풍경 여행', '음식과 소품', '동물과 자연', '환상 이야기', '도시와 건축', '방과 가게', '빛과 그림자', '꽃과 식물', '스테인드글라스', '만다라', '무늬', '전통과 공예'];

// difficulty 는 칸 수로 정한다. easy 60칸까지, normal 200칸까지, 나머지는 hard. 시험이 확인한다 (tests/shell.test.mjs).
// set 은 먼저 권하는 색 조합 (palette.js)
function createLineArtwork(item) {
  var src = 'assets/images/lineart/' + (item.file || item.id) + '.svg?v=' + item.version;
  return {
    id: item.id,
    title: item.title,
    category: item.category,
    difficulty: item.difficulty,
    set: item.set,
    version: item.version,
    // 완성한 뒤 노을과 밤의 빛을 입힐 수 있는 장면 (relight.js)
    hasLights: Boolean(item.lights),
    // 밑그림 명암을 깔 수 있는 장면 (relight.js)
    hasShade: Boolean(item.shades),
    // 구도가 같은 다른 도안. 벽에 떨어뜨려 건다 (home.js)
    twin: item.twin,
    src: src
  };
}

window.LINE_ART_SIZE = LINE_ART_SIZE;
// 첫 화면의 벽에 거는 도안
window.ARTWORKS = (window.LINE_ARTWORKS || []).filter(function(item) { return !item.isShelved; }).map(createLineArtwork);
// 벽에서 내린 도안. 칠하던 그림과 완성한 그림을 열 때만 쓴다.
window.SHELVED_ARTWORKS = (window.LINE_ARTWORKS || []).filter(function(item) { return item.isShelved; }).map(createLineArtwork);
window.ARTWORK_SAVE_VERSION = ARTWORK_SAVE_VERSION;
// 다시 그리기 전의 도안. 목록에는 내놓지 않고, 칠하던 그림을 열 때만 쓴다.
window.RETIRED_ARTWORKS = (window.RETIRED_LINE_ARTWORKS || []).map(function(item) {
  return Object.assign(createLineArtwork(item), { isRetired: true });
});
// 사용자가 올려 만든 도안 (own-art.js 가 채운다)
window.OWN_ARTWORKS = [];
window.findArtwork = function(id) {
  var matches = function(art) { return art.id === id; };
  return window.ARTWORKS.find(matches) || window.OWN_ARTWORKS.find(matches) || window.SHELVED_ARTWORKS.find(matches) || window.RETIRED_ARTWORKS.find(matches) || null;
};

window.CATEGORIES = ['전체'].concat(CATEGORY_ORDER.filter(function(category) {
  return window.ARTWORKS.some(function(art) { return art.category === category; });
}));
