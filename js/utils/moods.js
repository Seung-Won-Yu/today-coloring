// 도안마다의 색. 그 그림에 어울리는 여덟 색을 맨 앞에 두고, 같은 여덟 색에 아침과 저녁, 밤의 빛을 비춘 묶음을 이어 만든다.
// 화면(DOM)을 모르는 순수 계산이다.
(function() {
  const HEX = 6;
  // 하루의 빛. 색은 사람 눈에 고른 색 공간(OKLab)에서 옮긴다.
  //   low, high   가장 어두운 색과 밝은 색이 옮겨 갈 밝기
  //   vivid       본래 빛깔이 남는 정도
  //   shadow, sun 그늘진 색과 밝은 색에 스미는 빛의 빛깔 [붉기, 노랗기]
  //   lamp        불이 켜진 색 하나의 밝기와 빛깔. 밤에만 있다.
  const MOODS = [
    { id: "dawn", name: "이른 아침", low: 0.5, high: 0.97, vivid: 0.8, shadow: [0.01, -0.04], sun: [0.016, 0.026] },
    { id: "sunset", name: "해 질 녘", low: 0.3, high: 0.9, vivid: 0.55, shadow: [0.055, -0.05], sun: [0.045, 0.085] },
    { id: "midnight", name: "깊은 밤", low: 0.29, high: 0.76, vivid: 0.58, shadow: [0.004, -0.07], sun: [-0.012, -0.05], lamp: [0.89, 0.012, 0.115] }
  ];

  const read = (text) => text ? Array.from({ length: text.length / HEX }, (_, index) => "#" + text.slice(index * HEX, (index + 1) * HEX)) : null;

  function light(colors, { low, high, vivid, shadow, sun, lamp }) {
    const labs = colors.map(window.Ink.toLab);
    const lights = labs.map(([lightness]) => lightness);
    const [darkest, brightest] = [Math.min(...lights), Math.max(...lights)];
    // 불빛이 될 색: 밝고 노란 색일수록 먼저다.
    const warmth = labs.map(([lightness, a, b]) => lightness * 0.5 + b * 2 + a * 0.5);
    const lit = lamp ? warmth.indexOf(Math.max(...warmth)) : -1;
    return labs.map(([lightness, a, b], index) => {
      if (index === lit) return window.Ink.fromLab(lamp);
      const share = (lightness - darkest) / Math.max(0.01, brightest - darkest);
      const tint = [0, 1].map((at) => shadow[at] + (sun[at] - shadow[at]) * share);
      return window.Ink.fromLab([low + (high - low) * share, a * vivid + tint[0], b * vivid + tint[1]]);
    });
  }

  const known = new Map();
  // 도안 앞에 두는 묶음들 [{ id, name, colors: [{ c, name }] }]. 정해 둔 여덟 색이 없는 도안은 base 묶음에서 만든다.
  function listMoods(art, base) {
    if (!known.has(art.id)) {
      const own = read((window.ART_COLORS || {})[art.id]);
      const main = own ? { id: "art", name: "이 그림의 색", colors: own.map((c) => ({ c, name: window.ColorGuide.nameOf(c) })) } : base;
      const moods = MOODS.map((mood) => ({ id: mood.id, name: mood.name, colors: light(main.colors.map(({ c }) => c), mood).map((c) => ({ c, name: window.ColorGuide.nameOf(c) })) }));
      known.set(art.id, [main, ...moods]);
    }
    return known.get(art.id);
  }

  window.Moods = { MOODS, light, listMoods };
})();
