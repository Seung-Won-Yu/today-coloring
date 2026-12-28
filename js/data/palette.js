(function() {
const PALETTE_GROUPS = [
  {
    name: '따뜻한 색',
    colors: [
      { c: '#E0584F', name: '빨강' },
      { c: '#E63946', name: '홍매색' },
      { c: '#D94F6F', name: '진분홍' },
      { c: '#E79AAE', name: '분홍' },
      { c: '#FFD8C2', name: '복숭아' },
      { c: '#FFC3A0', name: '살구' },
      { c: '#EF9A3D', name: '주황' },
      { c: '#FFD700', name: '개나리' },
      { c: '#FFE98A', name: '연노랑' },
      { c: '#F6C84C', name: '노랑' },
      { c: '#FFF4D6', name: '크림' },
      { c: '#EAD7B0', name: '베이지' },
      { c: '#D4A373', name: '황토색' }
    ]
  },
  {
    name: '자연 색',
    colors: [
      { c: '#9CCF5B', name: '연두' },
      { c: '#BFE37A', name: '새싹' },
      { c: '#808000', name: '올리브' },
      { c: '#6FA84F', name: '초록' },
      { c: '#3E8C6E', name: '진초록' },
      { c: '#A7F2D1', name: '민트' },
      { c: '#2FA39A', name: '청록' },
      { c: '#B7E4F9', name: '물빛' },
      { c: '#8FD0E8', name: '하늘' },
      { c: '#3E6FB0', name: '파랑' },
      { c: '#1A365D', name: '남색' }
    ]
  },
  {
    name: '보라와 중성',
    colors: [
      { c: '#E6E6FA', name: '라벤더' },
      { c: '#C8B6FF', name: '연보라' },
      { c: '#9B6FB0', name: '보라' },
      { c: '#C97B98', name: '자주' },
      { c: '#C96F4A', name: '갈색' },
      { c: '#9A6B44', name: '고동' },
      { c: '#6B4B3A', name: '초콜릿' },
      { c: '#E5E5E5', name: '연회색' },
      { c: '#B0A99C', name: '회색' },
      { c: '#5C6670', name: '차콜' },
      { c: '#4A4036', name: '먹색' },
      { c: '#FFFFFF', name: '하양' }
    ]
  }
];

const PALETTE = PALETTE_GROUPS.reduce(function(colors, group) {
  return colors.concat(group.colors);
}, []);

// 함께 쓰면 어울리는 여덟 색. 도안마다 어울리는 조합 하나를 먼저 권한다 (artworks.js 의 set).
const COLOR_SETS = [
  { id: 'blossom', name: '봄꽃', wall: '#6A3644', colors: [{ c: '#F7C9CF', name: '연분홍' }, { c: '#EE9AA6', name: '꽃분홍' }, { c: '#D9627A', name: '진달래' }, { c: '#FBE3C8', name: '살구빛' }, { c: '#F4C26B', name: '유채' }, { c: '#A9C79A', name: '새순' }, { c: '#5F8F6B', name: '잎초록' }, { c: '#FFF6EC', name: '꽃그늘' }] },
  { id: 'forest', name: '깊은 숲', wall: '#2B4A3B', colors: [{ c: '#E9E4C9', name: '이끼빛' }, { c: '#C7D59F', name: '어린잎' }, { c: '#8DB073', name: '풀잎' }, { c: '#4F8257', name: '숲초록' }, { c: '#2C5545', name: '솔잎' }, { c: '#D9A45B', name: '도토리' }, { c: '#A5683C', name: '나무껍질' }, { c: '#F3EBDD', name: '안개' }] },
  { id: 'sea', name: '여름 바다', wall: '#1C4A5E', colors: [{ c: '#E4F1F1', name: '물거품' }, { c: '#A9D6DC', name: '얕은 물' }, { c: '#5FAFC2', name: '바닷물' }, { c: '#2F7FA3', name: '깊은 물' }, { c: '#1F4E79', name: '먼바다' }, { c: '#F3D9A8', name: '모래' }, { c: '#EE8E6F', name: '산호' }, { c: '#F8FAF7', name: '조개' }] },
  { id: 'sunset', name: '노을', wall: '#4B2A4C', colors: [{ c: '#FBD9A5', name: '해질녘' }, { c: '#F7AE6B', name: '귤빛' }, { c: '#EC7C5A', name: '노을' }, { c: '#C9526B', name: '산딸기' }, { c: '#8A4479', name: '포도' }, { c: '#4C3A73', name: '밤보라' }, { c: '#F7C7C0', name: '분홍 구름' }, { c: '#FFF1DC', name: '첫 별' }] },
  { id: 'autumn', name: '가을 들녘', wall: '#22464A', colors: [{ c: '#F5E2B8', name: '볏짚' }, { c: '#E8B44C', name: '은행잎' }, { c: '#D98032', name: '감' }, { c: '#B5482E', name: '단풍' }, { c: '#7A3B2E', name: '밤' }, { c: '#8B8A4B', name: '마른 풀' }, { c: '#5C6B45', name: '늦여름 잎' }, { c: '#FBF3E3', name: '억새' }] },
  { id: 'night', name: '별밤', wall: '#262F5C', colors: [{ c: '#E9E6F5', name: '달무리' }, { c: '#B9B7E0', name: '새벽' }, { c: '#7F86C6', name: '저녁 하늘' }, { c: '#4A569D', name: '밤하늘' }, { c: '#26305F', name: '한밤' }, { c: '#F5D982', name: '별빛' }, { c: '#E7A9C4', name: '꿈결 분홍' }, { c: '#F8F6FC', name: '눈송이' }] },
  { id: 'candy', name: '솜사탕', wall: '#56406B', colors: [{ c: '#FFD1DC', name: '딸기우유' }, { c: '#FF9EB5', name: '풍선껌' }, { c: '#FFC98F', name: '복숭아맛' }, { c: '#FFEB9C', name: '레몬' }, { c: '#BFE8C6', name: '멜론' }, { c: '#9AD7EC', name: '소다' }, { c: '#C4B2F0', name: '포도맛' }, { c: '#FFFDFB', name: '우유' }] },
  { id: 'tropic', name: '열대', wall: '#0F5250', colors: [{ c: '#F9E27D', name: '망고' }, { c: '#F59E4C', name: '파파야' }, { c: '#E8505B', name: '히비스커스' }, { c: '#17A398', name: '청록 바다' }, { c: '#0B6E6E', name: '야자 그늘' }, { c: '#7BC96F', name: '라임잎' }, { c: '#3066BE', name: '앵무 파랑' }, { c: '#FFF3D6', name: '코코넛' }] },
  { id: 'dancheong', name: '단청', wall: '#7A2C23', colors: [{ c: '#C8372D', name: '주홍' }, { c: '#2F6DA8', name: '쪽빛' }, { c: '#3E8E6B', name: '뇌록' }, { c: '#E8B23A', name: '황토빛' }, { c: '#F3E7CF', name: '한지' }, { c: '#1F3B57', name: '먹청' }, { c: '#7FB7A3', name: '옥색' }, { c: '#E98B73', name: '연지' }] },
  { id: 'rain', name: '비 갠 뒤', wall: '#37505F', colors: [{ c: '#E3ECEF', name: '젖은 하늘' }, { c: '#B4CBD6', name: '빗물' }, { c: '#7FA3B8', name: '웅덩이' }, { c: '#4F7690', name: '먹구름' }, { c: '#C9D3B4', name: '물먹은 잎' }, { c: '#8FA876', name: '들풀' }, { c: '#F0D9C5', name: '햇살' }, { c: '#D9A08B', name: '흙길' }] }
];

window.PALETTE = PALETTE;
window.COLOR_SETS = COLOR_SETS;
})();
