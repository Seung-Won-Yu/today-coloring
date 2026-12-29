// 도안·선·칸 지도 파일을 바꾸면 올린다. 저장된 그림은 이 값과 상관없이 열린다.
var ARTWORK_VERSION = '2';
// 저장된 그림이 어느 도안 기준인지 나타낸다. 칸 모양이 달라져 옛 기록을 쓸 수 없을 때만 올린다.
var ARTWORK_SAVE_VERSION = '1';
var ARTWORK_IDS = [
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
  '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
  '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
  '31', '32', '33', '34', '35', '36', '37', '38', '39', '40'
];

// 선 도안은 SVG 한 장이고, 이 크기로 그린 자리를 기준으로 색칠 기록을 남긴다. 바꾸면 저장된 그림이 어긋난다.
var LINE_ART_SIZE = { width: 896, height: 1200 };

var CATEGORY_ORDER = ['풍경 여행', '음식과 소품', '동물과 자연', '환상 이야기', '도시와 건축', '방과 가게', '빛과 그림자', '꽃과 식물', '스테인드글라스', '만다라', '무늬', '전통과 공예'];

// difficulty 는 칸 수로 정한다. easy 60칸까지, normal 200칸까지, 나머지는 hard. 선 도안은 시험이 확인한다 (tests/shell.test.mjs).
// set 은 먼저 권하는 색 조합 (palette.js)

var ARTWORK_META = {
  '01': { title: '초원의 양', category: '동물과 자연', difficulty: 'easy', set: 'forest' },
  '02': { title: '대나무 숲 아기 판다', category: '동물과 자연', difficulty: 'easy', set: 'forest' },
  '03': { title: '초원의 젖소', category: '동물과 자연', difficulty: 'easy', set: 'forest' },
  '04': { title: '바다 고래', category: '동물과 자연', difficulty: 'easy', set: 'sea' },
  '05': { title: '농장의 병아리', category: '동물과 자연', difficulty: 'easy', set: 'blossom' },
  '06': { title: '바다거북의 유영', category: '동물과 자연', difficulty: 'normal', set: 'sea' },
  '07': { title: '한 송이 장미', category: '꽃과 식물', difficulty: 'easy', set: 'blossom' },
  '08': { title: '바닷속 해파리', category: '동물과 자연', difficulty: 'easy', set: 'sea' },
  '09': { title: '해 뜨는 산길', category: '풍경 여행', difficulty: 'normal', set: 'sunset' },
  '10': { title: '고즈넉한 한옥', category: '전통과 공예', difficulty: 'normal', set: 'dancheong' },
  '11': { title: '장화 신은 아기 돼지', category: '동물과 자연', difficulty: 'easy', set: 'rain' },
  '12': { title: '창가의 축음기', category: '음식과 소품', difficulty: 'normal', set: 'autumn' },
  '13': { title: '유칼립투스 코알라', category: '동물과 자연', difficulty: 'easy', set: 'forest', requiresVersionedSave: true },
  '14': { title: '찻상의 다기', category: '음식과 소품', difficulty: 'easy', set: 'rain' },
  '15': { title: '달빛 장식', category: '전통과 공예', difficulty: 'easy', set: 'night' },
  '16': { title: '왕관 장식', category: '전통과 공예', difficulty: 'easy', set: 'dancheong' },
  '17': { title: '나무 탈 장식', category: '전통과 공예', difficulty: 'easy', set: 'dancheong' },
  '18': { title: '감나무 열매', category: '꽃과 식물', difficulty: 'easy', set: 'autumn', requiresVersionedSave: true },
  '19': { title: '물 위의 연꽃', category: '꽃과 식물', difficulty: 'easy', set: 'blossom' },
  '20': { title: '대나무 아래 판다', category: '동물과 자연', difficulty: 'easy', set: 'forest' },
  '21': { title: '들판의 해바라기', category: '꽃과 식물', difficulty: 'normal', set: 'autumn' },
  '22': { title: '햇살 아래 고래', category: '동물과 자연', difficulty: 'easy', set: 'sea' },
  '23': { title: '도토리 다람쥐', category: '동물과 자연', difficulty: 'easy', set: 'autumn' },
  '24': { title: '초원의 코끼리', category: '동물과 자연', difficulty: 'easy', set: 'forest' },
  '25': { title: '정원의 공작', category: '동물과 자연', difficulty: 'normal', set: 'tropic' },
  '26': { title: '대나무 숲 판다', category: '동물과 자연', difficulty: 'easy', set: 'forest' },
  '27': { title: '장미 잎 장식', category: '꽃과 식물', difficulty: 'easy', set: 'blossom' },
  '28': { title: '마당의 항아리', category: '전통과 공예', difficulty: 'easy', set: 'autumn' },
  '29': { title: '버섯 아래 아기 여우', category: '동물과 자연', difficulty: 'easy', set: 'autumn' },
  '30': { title: '리본 꽃다발', category: '꽃과 식물', difficulty: 'normal', set: 'candy' },
  '31': { title: '생일 케이크', category: '음식과 소품', difficulty: 'easy', set: 'candy' },
  '32': { title: '정원의 토끼 친구들', category: '동물과 자연', difficulty: 'normal', set: 'blossom' },
  '33': { title: '바닷속 친구들', category: '동물과 자연', difficulty: 'easy', set: 'tropic' },
  '34': { title: '소풍 곰 인형', category: '음식과 소품', difficulty: 'normal', set: 'autumn' },
  '35': { title: '노을 열기구', category: '풍경 여행', difficulty: 'normal', set: 'sunset' },
  '36': { title: '해변의 돛단배', category: '풍경 여행', difficulty: 'easy', set: 'sea' },
  '37': { title: '사막의 선인장', category: '꽃과 식물', difficulty: 'normal', set: 'tropic' },
  '38': { title: '가을 고슴도치', category: '동물과 자연', difficulty: 'easy', set: 'autumn' },
  '39': { title: '전통 놀이 소품', category: '전통과 공예', difficulty: 'normal', set: 'dancheong' },
  '40': { title: '겨울 눈사람', category: '풍경 여행', difficulty: 'normal', set: 'night' }
};

function padArtworkNumber(num) {
  return String(num).padStart(2, '0');
}

function createVerticalArtwork(num) {
  var label = padArtworkNumber(num);
  var file = 'vertical-' + label + '.webp?v=' + ARTWORK_VERSION;
  var meta = ARTWORK_META[label] || { title: '작품 ' + label, category: '꽃과 식물' };
  var version = meta.version || ARTWORK_SAVE_VERSION;
  return {
    id: 'vertical-' + label,
    title: meta.title,
    category: meta.category,
    difficulty: meta.difficulty || 'normal',
    set: meta.set,
    version: version,
    requiresVersionedSave: Boolean(meta.requiresVersionedSave),
    src: 'assets/images/artworks/' + file,
    thumbSrc: 'assets/images/thumbs/' + file,
    // 화면이 촘촘한 휴대폰에서 쓰는 두 배 크기
    thumbLargeSrc: 'assets/images/thumbs-2x/' + file,
    regionMapSrc: 'assets/regionmaps/paint/' + file,
    lineLayerSrc: 'assets/linelayers/paint/' + file
  };
}

function createLineArtwork(item) {
  var src = 'assets/images/lineart/' + (item.file || item.id) + '.svg?v=' + item.version;
  return {
    id: item.id,
    title: item.title,
    category: item.category,
    difficulty: item.difficulty,
    set: item.set,
    version: item.version,
    requiresVersionedSave: false,
    isLineArt: true,
    // 완성한 뒤 노을과 밤의 빛을 입힐 수 있는 장면 (relight.js)
    hasLights: Boolean(item.lights),
    // 구도가 같은 다른 도안. 벽에 떨어뜨려 건다 (home.js)
    twin: item.twin,
    src: src,
    thumbSrc: src
  };
}

window.LINE_ART_SIZE = LINE_ART_SIZE;
window.ARTWORKS = ARTWORK_IDS.map(function(label) {
  return createVerticalArtwork(Number(label));
}).concat((window.LINE_ARTWORKS || []).filter(function(item) { return !item.isShelved; }).map(createLineArtwork));
// 첫 화면의 벽에 거는 도안. 배경이 이미 칠해진 옛 그림은 걸지 않는다. 칠하던 사람에게는 그대로 열린다.
window.WALL_ARTWORKS = window.ARTWORKS.filter(function(art) { return art.isLineArt; });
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
  return window.WALL_ARTWORKS.some(function(art) { return art.category === category; });
}));
