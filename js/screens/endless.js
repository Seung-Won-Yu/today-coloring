// 끝없는 도안. 내려가는 만큼 새 무늬가 이어 걸리는 벽에서 마음에 드는 것을 골라 칠한다.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { PatternImage, createSeed, load } = window.EndlessView;
  const { BIG_EVERY } = window.Wall;
  const LEVELS = [{ id: 0, name: "큼직하게" }, { id: 1, name: "보통" }, { id: 2, name: "촘촘하게" }];
  const ANY = "전체";
  // 한 번에 이어 거는 장수
  const PATTERN_STEP = 18;
  // 한 번 읽은 무늬 종류. 다시 들어왔을 때 분류 줄이 늦게 뜨지 않게 한다.
  let loadedKinds = [];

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
        const { finish } = await load();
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

  // onSave 는 OwnArt.add 가 받는 도안을 넘겨받아 저장하고, 저장하지 못하면 던진다.
  function EndlessScreen({ onSave, onFail }) {
    const screenRef = React.useRef(null);
    const [kinds, setKinds] = React.useState(loadedKinds);
    // 고른 종류가 바뀔 때마다 벽을 새로 건다.
    const [version, setVersion] = React.useState(0);
    React.useEffect(() => {
      load().then(({ KINDS }) => {
        loadedKinds = KINDS;
        setKinds(KINDS);
      }).catch(onFail);
    }, []);
    React.useLayoutEffect(() => { screenRef.current.scrollTop = endlessWall.top; }, [kinds.length > 0]);
    const rehang = (patch) => {
      Object.assign(endlessWall, { patterns: [], top: 0 }, patch);
      screenRef.current.scrollTop = 0;
      setVersion(version + 1);
    };
    const filter = (name, isOn, onClick) => e("button", { key: name, type: "button", className: "filter" + (isOn ? " filter--on" : ""), "aria-pressed": isOn, onClick }, name);
    return e("div", { ref: screenRef, className: "screen endless", onScroll: () => { endlessWall.top = screenRef.current.scrollTop; } },
      e("header", { className: "appbar" },
        e("h1", { className: "wordmark" }, "오늘의 색칠"),
        e("div", { className: "appbar__tools" }, e("button", { type: "button", className: "appbar__any", onClick: () => rehang({}) }, e(Icon, { name: "dice", size: 22 }), "다시 섞기"))
      ),
      e("div", { className: "filters", role: "group", "aria-label": "무늬와 칸 크기" },
        [{ id: ANY, name: ANY }, ...kinds].map(({ id, name }) => filter(name, id === endlessWall.kind, () => rehang({ kind: id }))),
        e("span", { className: "filters__gap", "aria-hidden": "true" }),
        LEVELS.map(({ id, name }) => filter(name, id === endlessWall.level, () => rehang({ level: id })))
      ),
      e(EndlessWall, { key: version, kinds, version, onSave, onFail })
    );
  }

  window.EndlessScreen = EndlessScreen;
})();
