// 첫 화면에 거는 넓은 그림. 장면 도안을 같은 자리에서 옆으로 더 넓게 찍는다. 가운데에는 원래 도안의 구도가 그대로 들어 있다.
// 여기 적힌 장면만 옆으로 넓혀도 빈 곳이 보이지 않는다. 날마다 하나씩 차례로 걸린다 (js/screens/front.js).
export const WIDE_SIZE = { width: 1920, height: 900 };
export const WIDE = {
  "city-08": "oil", "lands-09": "oil", "tale-04": "oil", "beyond-01": "water", "city-03": "water",
  "pets-03": "water", "quiet-07": "oil", "lands-02": "water", "city-02": "water", "tale-02": "water",
  "beyond-02": "oil", "city-10": "oil", "lands-04": "water", "wild-04": "oil", "quiet-01": "water",
  "lands-05": "oil", "city-06": "water", "pets-06": "water", "tale-03": "water"
};

// 하늘은 종이의 가로를 0~1 로 보고 그리므로, 넓어진 만큼 가운데에서 바깥으로 늘려 준다.
export function widen({ id, view, engrave, ...scene }, { width, height }) {
  const reach = width / height / (896 / 1200);
  const { sky } = view;
  return {
    ...scene,
    id: id + "-wide",
    view: { ...view, width: width * 2, height: height * 2, ...(sky ? { sky: (x, y, ...rest) => sky(0.5 + (x - 0.5) * reach, y, ...rest) } : {}) },
    engrave: { limit: 32, ...engrave, weight: 0.8 }
  };
}
