// 완성작의 화풍. 칠한 기록은 그대로 두고, 같은 색을 다른 재료로 다시 칠해 보여 준다. 화면(DOM)을 모르는 순수 계산이다.
//   finish  { look, bare, light, shade }  look 은 "water"(수채화), "oil"(유화), "glass"(유리), 없으면 칠한 그대로. bare 가 true 면 윤곽선을 지운다.
//   light 는 "dusk"(노을) 나 "night"(밤). 다 칠한 그림 위에 따로 입힌다 (relight.js).
//   shade 가 true 면 밑그림 명암을 깔고 칠한 그림이다. 색칠 화면에서 정하고, 완성작까지 따라간다 (relight.js).
(function() {
  // 반짝이와 금속은 어느 화풍에서나 반짝여야 하고, 지우개와 블렌딩은 색이 아니다.
  const KEPT = ["metal", "glitter", "erase", "blend"];

  // 엔진이 다시 그려야 하는지 가르는 이름. 빛은 엔진과 상관없다.
  const keyOf = (finish) => finish ? `${finish.look || ""}${finish.bare ? "-bare" : ""}` : "";

  // 밑그림 명암만 켜거나 끈 화풍. 남은 것이 없으면 null
  function withShade(finish, isShaded) {
    const { shade, ...rest } = finish || {};
    const next = isShaded ? { ...rest, shade: true } : rest;
    return Object.keys(next).length > 0 ? next : null;
  }

  // 선이 물들지 않던 때의 그림은 화풍을 입혀도 검은 선 그대로다 (paint.js 의 v).
  // 기록마다 바꾼 것을 기억해 둔다. 같은 기록은 늘 같은 객체라야 엔진이 달라진 칸만 다시 그린다.
  const changed = { water: new WeakMap(), oil: new WeakMap(), glass: new WeakMap() };
  function dress(fills, finish) {
    if (!finish || !finish.look) return fills;
    const { look } = finish;
    const known = changed[look];
    return fills.map((fill) => {
      if (KEPT.includes(fill.m)) return fill;
      if (!known.has(fill)) known.set(fill, { ...fill, m: look, v: Math.max(window.PaintEngine.WASHED, fill.v || 0) });
      return known.get(fill);
    });
  }

  function openPage(page, finish) {
    if (!finish || !finish.bare) return page;
    if (!page.bare) page.bare = window.PaintPage.removeLines(page);
    return page.bare;
  }

  // 이 화풍으로 그리는 엔진. 쓰는 법은 createPaintSession 과 같다.
  function createSession(page, finish) {
    const session = window.PaintEngine.createPaintSession(openPage(page, finish));
    return finish ? { ...session, applyFills: (fills) => session.applyFills(dress(fills, finish)) } : session;
  }

  window.Finish = { keyOf, withShade, dress, createSession };
})();
