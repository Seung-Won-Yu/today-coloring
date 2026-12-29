// 고른 도구, 재료, 굵기, 색. 설정에 함께 저장해 다음에 열어도 쓰던 그대로다.
(function() {
  const TOOLS = [
    { id: "fill", name: "채우기", icon: "bucket", key: "g" },
    { id: "brush", name: "붓", icon: "brush", key: "b" },
    { id: "gradient", name: "그러데이션", icon: "gradient", key: "d" },
    { id: "blend", name: "블렌딩", icon: "blend", key: "s" },
    { id: "erase", name: "지우개", icon: "eraser", key: "e" },
    { id: "pick", name: "스포이트", icon: "dropper", key: "i" }
  ];
  const MEDIA = [
    { id: "pencil", name: "색연필" },
    { id: "crayon", name: "크레용" },
    { id: "marker", name: "마카" },
    { id: "water", name: "수채" },
    { id: "oil", name: "유화" },
    { id: "glass", name: "유리" },
    { id: "air", name: "에어브러시" },
    { id: "metal", name: "금속" },
    { id: "glitter", name: "반짝이" }
  ];
  const SIZE_STEP = 1.16;
  const RECENT_LIMIT = 8;
  // 가장 좁은 휴대폰에서도 줄을 밀지 않고 보이는 색의 수
  const SEEN_COLORS = 5;

  // 도안에서 고를 수 있는 조합. 그 그림의 색과 거기에 아침·저녁·밤의 빛을 비춘 묶음이 앞에 오고(moods.js), 어디에나 쓰는 조합이 이어진다.
  function listSets(art) {
    const base = art.ownSet || window.COLOR_SETS.find((set) => set.id === art.set) || window.COLOR_SETS[0];
    const moods = window.Moods.listMoods(art, base);
    return [...moods, ...window.COLOR_SETS.filter((set) => !moods.includes(set))];
  }

  // 흰 종이에 칠했을 때 가장 또렷한 색
  function pickVivid(colors) {
    const strength = ({ c }) => { const [, a, b] = window.Ink.toLab(c); return Math.hypot(a, b); };
    return colors.reduce((best, item) => strength(item) > strength(best) ? item : best).c;
  }

  // 이어 칠하면 마지막에 쓰던 색에서, 처음이면 그 그림의 색에서 시작한다.
  function chooseFirstColor(art, fills) {
    const last = [...fills].reverse().find((fill) => fill.m !== "erase" && fill.m !== "blend");
    return last ? last.color : pickVivid(listSets(art)[0].colors.slice(0, SEEN_COLORS));
  }

  // 스테인드글라스 도안은 다른 재료로 칠한 칸이 생기기 전까지 유리로 연다. 다른 도안에서 쓰던 재료는 그대로 남는다.
  const startsWithGlass = (art, fills) => art.category === "스테인드글라스" && fills.every((fill) => ["glass", "erase", "blend"].includes(fill.m));

  // settings  { tool, medium, sizes, opacity, second, recent, symmetric, free, round }
  function useToolbox({ art, fills, settings, onSettings }) {
    const [color, setColor] = React.useState(() => chooseFirstColor(art, fills));
    // 스포이트는 한 번 쓰면 쓰던 도구로 돌아가므로 저장하지 않는다.
    const [isPicking, setIsPicking] = React.useState(false);
    const [isGlazing, setIsGlazing] = React.useState(() => startsWithGlass(art, fills));
    const { tool, sizes, second } = settings;
    const medium = isGlazing ? "glass" : settings.medium;
    // 굵기를 재는 이름. 붓이면 재료마다 따로 기억한다.
    const tip = tool === "brush" ? medium : tool;
    const setSize = (size) => {
      const [low, high] = window.AppStorage.SIZE_RANGE;
      onSettings({ sizes: { ...sizes, [tip]: Math.max(low, Math.min(high, Math.round(size))) } });
    };
    return {
      ...settings,
      medium,
      tool: isPicking ? "pick" : tool,
      color,
      size: sizes[tip] || 0,
      hasSize: !isPicking && ["brush", "blend", "erase"].includes(tool),
      pickTool(next) {
        setIsPicking(next === "pick");
        if (next !== "pick" && next !== tool) onSettings({ tool: next });
      },
      pickMedium(next) {
        setIsGlazing(false);
        onSettings(tool === "erase" || tool === "blend" ? { medium: next, tool: "brush" } : { medium: next });
      },
      pickColor(next) {
        setIsPicking(false);
        setColor(next);
        // 지우개나 블렌딩을 쥔 채 색을 고르면 칠하려는 것이다.
        if (tool === "erase" || tool === "blend") onSettings({ tool: "brush" });
      },
      // 칠한 색만 최근 색에 남긴다.
      rememberColor(used) {
        if (settings.recent[0] !== used) onSettings({ recent: [used, ...settings.recent.filter((item) => item !== used)].slice(0, RECENT_LIMIT) });
      },
      swapColors() {
        setColor(second);
        onSettings({ second: color });
      },
      setSize,
      changeSize: (direction) => setSize(direction > 0 ? Math.max(sizes[tip] + 1, sizes[tip] * SIZE_STEP) : Math.min(sizes[tip] - 1, sizes[tip] / SIZE_STEP)),
      set: onSettings
    };
  }

  window.Toolbox = { TOOLS, MEDIA, listSets, startsWithGlass, useToolbox };
})();
