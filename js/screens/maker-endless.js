// 만들기의 "끝없는 도안": 내려가는 만큼 새 무늬가 이어 걸리는 벽
(function() {
  const e = React.createElement;
  const { PatternImage, createSeed } = window.EndlessView;
  const { BIG_EVERY } = window.Wall;
  const LEVELS = [{ id: 0, name: "큼직하게" }, { id: 1, name: "보통" }, { id: 2, name: "촘촘하게" }];
  const ANY = "전체";
  // 한 번에 이어 거는 장수
  const PATTERN_STEP = 18;

  // 칠하러 갔다가 돌아와도 보던 벽이 그 자리에 있도록 화면 밖에 둔다.
  const endlessWall = { kind: ANY, level: LEVELS[1].id, patterns: [], top: 0 };
  function hangPatterns(kinds) {
    const { kind, level, patterns } = endlessWall;
    const from = patterns.length;
    // 여러 종류를 함께 볼 때는 한 바퀴씩 섞어서, 같은 종류가 이어지지 않게 한다.
    const deck = (round) => kinds.map((item, index) => kinds[(index + round) % kinds.length].id);
    const next = Array.from({ length: PATTERN_STEP }, (_, index) => {
      const at = from + index;
      return { kind: kind === ANY ? deck(Math.floor(at / kinds.length))[at % kinds.length] : kind, level, seed: createSeed() };
    });
    endlessWall.patterns = [...patterns, ...next];
  }

  // 화면 가까이 온 그림만 그려 둔다. 한참 내려도 무거워지지 않는다.
  function PatternTile({ pattern, name, isBusy, isBig, onPick, onFail }) {
    const ref = React.useRef(null);
    const [isNear, setIsNear] = React.useState(false);
    React.useEffect(() => {
      const observer = new IntersectionObserver(([entry]) => setIsNear(entry.isIntersecting), { rootMargin: "700px 0px" });
      observer.observe(ref.current);
      return () => observer.disconnect();
    }, []);
    return e("button", { ref, type: "button", className: "tile" + (isBig ? " tile--big" : ""), onClick: () => onPick(pattern), "aria-label": `${name} 무늬 칠하기` },
      e("span", { className: "tile__print" }, isNear && e(PatternImage, { pattern, onFail })),
      isBusy && e("span", { className: "tile__badge", role: "status" }, "종이를 펴는 중")
    );
  }

  function EndlessWall({ kinds, onSave, onFail, version }) {
    const endRef = React.useRef(null);
    const [, redraw] = React.useReducer((count) => count + 1, 0);
    const [busySeed, setBusySeed] = React.useState(null);
    if (kinds.length > 0 && endlessWall.patterns.length === 0) hangPatterns(kinds);
    React.useEffect(() => {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || kinds.length === 0) return;
        hangPatterns(kinds);
        redraw();
      }, { rootMargin: "1200px 0px" });
      observer.observe(endRef.current);
      return () => observer.disconnect();
    }, [kinds, version, endlessWall.patterns.length]);
    const nameOf = (kind) => kinds.find((item) => item.id === kind).name;
    const pick = async (pattern) => {
      if (busySeed !== null) return;
      setBusySeed(pattern.seed);
      try {
        // 누른 자리에 알림이 먼저 보이게 한다.
        await new Promise((resolve) => window.setTimeout(resolve, 30));
        const { finish } = await window.EndlessView.load();
        await onSave({ ...await finish(pattern, window.COLOR_SETS), title: nameOf(pattern.kind) });
      } catch (_) {
        setBusySeed(null);
      }
    };
    return e("main", { className: "wall" },
      endlessWall.patterns.map((pattern, index) => e(PatternTile, { key: pattern.seed, pattern, name: nameOf(pattern.kind), isBig: index % BIG_EVERY === 0, isBusy: busySeed === pattern.seed, onPick: pick, onFail })),
      e("span", { ref: endRef, className: "wall__end", "aria-hidden": "true" })
    );
  }

  window.EndlessWall = { ANY, LEVELS, EndlessWall, state: endlessWall };
})();
