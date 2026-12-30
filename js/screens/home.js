// 그림 고르기. 화면 가득 칠해지는 오늘의 그림(front.js) 아래로, 칠하던 그림과 도안을 가득 건 벽이 이어진다.
(function() {
  const e = React.createElement;
  const { BigButton, Icon, bringToCenter } = window.UIComponents;
  const { ArtworkThumb } = window.ArtworkView;
  const { FrontPicture } = window.Front;
  const ALL = window.CATEGORIES[0];
  const OWN = window.OwnArt.CATEGORY;
  const LEVELS = [{ id: "easy", name: "쉬움" }, { id: "normal", name: "보통" }, { id: "hard", name: "촘촘함" }];
  const LEVEL_NAMES = Object.fromEntries(LEVELS.map(({ id, name }) => [id, name]));
  // 크게 거는 그림의 간격. 좁은 화면(두 줄)과 넓은 화면 모두 빈칸 없이 맞물린다.
  const BIG_EVERY = 11;
  const BIG_AT = 6;
  const FRONT_ARTS = window.ART_BOOKS.flatMap((book) => book.arts);
  const rank = (art) => FRONT_ARTS.includes(art.id) ? FRONT_ARTS.indexOf(art.id) : FRONT_ARTS.length;
  const byRank = (arts) => [...arts].sort((a, b) => rank(a) - rank(b));

  // ── 벽에 거는 차례 ── 오늘의 그림과 닮은 색에서 시작해, 내려갈수록 색이 차례로 바뀌어 한 바퀴를 돈다.
  // 구도가 같은 짝(유리 조각판과 원래 도안)은 이만큼 떨어뜨려 건다.
  const TWINS_APART = 24;
  const isTwin = (a, b) => a.twin === b.id || b.twin === a.id;
  // 색의 차례에서 이만큼 안쪽의 그림끼리는 자리를 바꾼다. 비슷한 그림이 나란히 놓이지 않고, 큰 자리에는 장면이 온다.
  const LOOK_AHEAD = 9;
  const isScene = (art) => /^(city|rooms|tale|wild|quiet|food|pets|lands|beyond|towns|poster|specimen|arcana|window)-/.test(art.id);

  // 가장 공들인 펜화 대작은 앞쪽의 큰 자리에 하나씩 건다.
  const isMaster = (art) => art.id.startsWith("pen-");

  function mixArtworks(startArt) {
    const hueOf = (art) => ((window.COVER_HUES[art.id] || 0) - (window.COVER_HUES[startArt.id] || 0) + 360) % 360;
    const sorted = window.ARTWORKS.filter((art) => art !== startArt).sort((a, b) => hueOf(a) - hueOf(b));
    const rest = sorted.filter((art) => !isMaster(art));
    const masters = sorted.filter(isMaster);
    const wall = [];
    const isBig = (index) => index % BIG_EVERY === BIG_AT;
    const isNearTwin = (art, index) => wall.slice(Math.max(0, index - TWINS_APART), index + TWINS_APART).some((other) => isTwin(art, other));
    const cost = (art, step) => {
      const recent = wall.slice(-3).filter((other) => other.category === art.category).length;
      return step + recent * 5 + (isBig(wall.length) && !isScene(art) ? 40 : 0) + (isNearTwin(art, wall.length) ? 1000 : 0);
    };
    while (rest.length > 0) {
      if (masters.length > 0 && isBig(wall.length)) wall.push(masters.shift());
      let [best, least] = [0, Infinity];
      // 가까운 데에 걸 만한 그림이 없으면 더 멀리 본다.
      for (let step = 0; step < rest.length && (step < LOOK_AHEAD || least >= 40); step++) {
        const price = cost(rest[step], step);
        if (price < least) [best, least] = [step, price];
      }
      const [art] = rest.splice(best, 1);
      // 끝자락에 짝만 남으면, 앞쪽에서 가장 가까운 자리의 그림과 바꿔 건다.
      const spot = least < 1000 ? -1 : wall.map((other, index) => !isBig(index) && !isNearTwin(art, index) && !isNearTwin(other, wall.length)).lastIndexOf(true);
      if (spot < 0) wall.push(art);
      else wall.push(...wall.splice(spot, 1, art));
    }
    // 오늘의 그림은 이미 맨 위에 크게 걸려 있으므로 벽에서는 맨 끝에 둔다.
    return [...wall, startArt];
  }

  // 앱을 켜 둔 동안에는 바꿔 걸지 않는다. 칠하고 돌아왔을 때 고른 그림이 그 자리에 있어야 한다.
  let wallArts = null;
  function hangWall(todayArt) {
    if (!wallArts) wallArts = mixArtworks(todayArt);
    return wallArts;
  }

  // 벽에 걸린 그림 한 장. 칠하던 그림이면 아래에 얼마나 칠했는지가 보인다.
  function Tile({ art, entry, state: given, size = "", onPick, children }) {
    const percent = entry && Number.isFinite(entry.percent) ? entry.percent : null;
    const state = given || (entry ? percent === null ? "칠하는 중" : percent === 100 ? "다 칠했어요" : `${percent}% 칠했어요` : LEVEL_NAMES[art.difficulty]);
    return e("button", { type: "button", className: "tile" + (size && ` tile--${size}`), onClick: () => onPick(art.id), "aria-label": `${art.title}, ${state}` },
      e("span", { className: "tile__print", "data-picture": art.id }, children || e(ArtworkThumb, { art, entry, isLarge: size === "big" })),
      e("span", { className: "tile__name", "aria-hidden": "true" }, art.title, e("small", null, state)),
      percent !== null && e("span", { className: "tile__progress", "aria-hidden": "true" }, e("span", { style: { width: percent + "%" } }))
    );
  }

  // 화면 맨 위의 오늘의 그림
  function TodayFront({ art, entry, onPick }) {
    return e(FrontPicture, { art },
      e("div", { className: "front__words" },
        e("h2", null, art.title),
        e("p", null, "오늘의 그림이에요. 문지르면 칠해져요"),
        e(BigButton, { className: "front__go", icon: "brush", onClick: () => onPick(art.id) }, entry ? "이어 칠하기" : "칠하기")
      )
    );
  }

  // 칠하던 그림. 방금 칠하던 것부터 옆으로 늘어놓는다.
  const RESUME_COUNT = 12;
  function ResumeShelf({ arts, progress, onPick }) {
    return e("section", { className: "shelf", "aria-label": "칠하던 그림" },
      e("h2", null, "칠하던 그림"),
      e("div", { className: "shelf__row" }, arts.slice(0, RESUME_COUNT).map((art) => e(Tile, { key: art.id, art, entry: progress[art.id], onPick })))
    );
  }

  // 끝없는 도안으로 가는 자리. 다른 그림들 사이에 함께 걸린다.
  function EndlessTile({ onClick }) {
    return e("button", { type: "button", className: "tile tile--endless", onClick },
      e("span", { className: "tile__print", "aria-hidden": "true" }, e(window.EndlessView.EndlessLoop)),
      e("span", { className: "tile__sign" }, e(Icon, { name: "endless", size: 22 }), "끝없는 도안")
    );
  }

  // 첫 장면이 보이는 동안 위쪽 막대를 그림 위에 비치게 한다.
  function useOverFront(homeRef) {
    const [isOver, setIsOver] = React.useState(true);
    React.useEffect(() => {
      // 그림의 제목이 막대에 닿으면 바탕을 깐다. 글자끼리 겹쳐 지나가지 않는다.
      const words = homeRef.current.querySelector(".front__words");
      const bar = homeRef.current.querySelector(".appbar").offsetHeight;
      const observer = new IntersectionObserver(([entry]) => setIsOver(entry.boundingClientRect.top >= entry.rootBounds.top), { root: homeRef.current, rootMargin: `-${bar}px 0px 0px 0px`, threshold: 1 });
      observer.observe(words);
      return () => observer.disconnect();
    }, []);
    return isOver;
  }

  function HomeScreen({ todayArt, resumeArts, ownArts, progress, tab, level, onTab, onLevel, onPick, onPickAny, onEndless, onManage, onSettings }) {
    const homeRef = React.useRef(null);
    const filtersRef = React.useRef(null);
    const isOver = useOverFront(homeRef);
    const tabs = [ALL, ...(ownArts.length > 0 ? [OWN] : []), ...window.CATEGORIES.slice(1)];
    const shown = tabs.includes(tab) ? tab : ALL;
    // 분류를 바꾸면 벽의 처음으로 데려간다. 화면이 처음 열릴 때는 보던 자리를 지킨다 (app.js).
    const seenRef = React.useRef(shown + level);
    React.useEffect(() => {
      const row = filtersRef.current;
      bringToCenter(row, row.querySelector(".filter--on"));
      if (seenRef.current === shown + level) return;
      seenRef.current = shown + level;
      const home = homeRef.current;
      const bar = parseFloat(getComputedStyle(row).top) || 0;
      const top = home.querySelector(".wall").offsetTop - row.offsetHeight - bar;
      home.scrollTo({ top, behavior: home.scrollTop < top ? "smooth" : "auto" });
    }, [shown, level]);
    const wall = hangWall(todayArt);
    const inTab = shown === ALL ? wall
      : shown === OWN ? ownArts
      : byRank(window.ARTWORKS.filter((art) => art.category === shown));
    const list = level === "all" ? inTab : inTab.filter((art) => art.difficulty === level);
    const isWhole = shown === ALL && level === "all";
    const filter = (name, isOn, onClick) => e("button", { key: name, type: "button", className: "filter" + (isOn ? " filter--on" : ""), "aria-pressed": isOn, onClick }, name);

    const tiles = list.map((art, index) => {
      const size = shown !== OWN && index % BIG_EVERY === (isWhole ? BIG_AT : 0) ? "big" : "";
      const tile = e(Tile, { key: art.id, art, entry: progress[art.id], size, onPick });
      return shown !== OWN ? tile : e("div", { key: art.id, className: "tilebox" }, tile,
        e("button", { type: "button", className: "tilebox__more icon-btn", onClick: () => onManage(art), "aria-label": `${art.title} 이름 바꾸기와 삭제` }, e(Icon, { name: "more", size: 22 })));
    });
    if (isWhole) tiles.splice(3, 0, e(EndlessTile, { key: "endless", onClick: onEndless }));
    if (shown === OWN) tiles.unshift(e(EndlessTile, { key: "endless", onClick: onEndless }));

    return e("div", { ref: homeRef, className: "screen home" + (isOver ? " home--over" : "") },
      e("header", { className: "appbar" },
        e("h1", { className: "wordmark" }, "오늘의 색칠"),
        e("div", { className: "appbar__tools" },
          e("button", { type: "button", className: "appbar__any", onClick: onPickAny }, e(Icon, { name: "dice", size: 22 }), "아무거나"),
          e("button", { type: "button", className: "icon-btn", onClick: onSettings, "aria-label": "설정" }, e(Icon, { name: "settings", size: 23 }))
        )
      ),
      e(TodayFront, { art: todayArt, entry: progress[todayArt.id], onPick }),
      resumeArts.length > 0 && e(ResumeShelf, { arts: resumeArts, progress, onPick }),
      e("div", { ref: filtersRef, className: "filters", role: "group", "aria-label": "분류와 난이도" },
        tabs.map((name) => filter(name, name === shown, () => onTab(name))),
        e("span", { className: "filters__gap", "aria-hidden": "true" }),
        LEVELS.map(({ id, name }) => filter(name, level === id, () => onLevel(level === id ? "all" : id)))
      ),
      e("main", { className: "wall" }, tiles.length > 0 ? tiles : e("p", { className: "wall__empty" }, "이 난이도의 그림은 아직 없어요."))
    );
  }

  window.HomeScreen = HomeScreen;
  window.Wall = { Tile, BIG_EVERY, BIG_AT, mixArtworks };
})();
