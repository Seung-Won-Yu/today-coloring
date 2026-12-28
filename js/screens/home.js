// 도안 고르기. 첫 탭은 골라 주는 추천, 나머지 탭은 분류별 전체 목록이다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, useWindowSize } = window.UIComponents;
  const { ArtworkThumb } = window.ArtworkView;
  const { findSet } = window.ColorTools;
  const { BloomPrint } = window.Replay;
  const RECOMMENDED = "추천";
  const ALL = window.CATEGORIES[0];
  const TABS = [RECOMMENDED, ...window.CATEGORIES];
  const CARD_SIZES = "(min-width: 1200px) 220px, (min-width: 700px) 22vw, 44vw";
  const SHELF_SIZES = "(min-width: 700px) 190px, 38vw";
  const SHELF_COUNT = 8;
  const OTHER_SET_STEPS = [3, 5, 8];
  const OTHER_SETS_WIDTH = 1100;
  const LEVELS = [
    { id: "all", name: "전체" },
    { id: "easy", name: "쉬움" },
    { id: "normal", name: "보통" },
    { id: "hard", name: "촘촘함" }
  ];
  const LEVEL_NAMES = { easy: "쉬움", normal: "보통", hard: "촘촘함" };
  const LEVEL_ORDER = { easy: 0, normal: 1, hard: 2 };

  function getProgressText(entry) {
    if (!Number.isFinite(entry.percent)) return "칠하는 중";
    return entry.percent === 100 ? "다 칠했어요" : entry.percent + "% 칠했어요";
  }

  function ArtworkCard({ art, entry, sizes, priority, onPick }) {
    return e("button", { type: "button", className: "artcard", onClick: () => onPick(art.id) },
      e("span", { className: "print" }, e(ArtworkThumb, { art, entry, sizes, priority })),
      e("span", { className: "artcard__label" }, art.title),
      entry ? e("span", { className: "artcard__hint" }, getProgressText(entry)) : e("span", { className: "artcard__date" }, LEVEL_NAMES[art.difficulty])
    );
  }

  // 오늘의 도안을 다른 조합으로 칠하면 어떤지. 도안마다 다른 세 가지가 나오도록 띄엄띄엄 고른다.
  function pickOtherSets(art) {
    const sets = window.COLOR_SETS;
    const own = sets.findIndex((set) => set.id === art.set);
    return OTHER_SET_STEPS.map((step) => sets[(own + step) % sets.length]);
  }

  function FeaturedArtwork({ art, onPick }) {
    const set = findSet(art.set);
    const hasRoom = useWindowSize().width >= OTHER_SETS_WIDTH;
    return e("section", { className: "home-featured", "aria-label": "오늘의 도안" },
      e("button", { type: "button", className: "home-featured__print", onClick: () => onPick(art.id), tabIndex: -1, "aria-hidden": "true" },
        e("span", { className: "print" }, e(BloomPrint, { key: art.id, art, medium: "pencil" }))
      ),
      e("div", { className: "home-featured__copy" },
        e("p", null, "오늘의 도안"),
        e("h2", null, art.title),
        e("div", { className: "home-featured__set" },
          e("span", { className: "colorset__colors", "aria-hidden": "true" }, set.colors.map((item) => e("span", { key: item.c, style: { background: item.c } }))),
          e("span", null, `‘${set.name}’ 색으로 칠한 견본`)
        ),
        e(BigButton, { className: "home-featured__start", onClick: () => onPick(art.id) }, "색칠 시작")
      ),
      hasRoom && e("div", { className: "home-featured__others", role: "group", "aria-label": "다른 색 조합으로 시작" }, pickOtherSets(art).map((other) => e("button", { key: other.id, type: "button", className: "artcard", onClick: () => onPick(art.id, other.id), "aria-label": `${other.name} 색으로 시작` },
        e("span", { className: "print" }, e(BloomPrint, { key: art.id, art, medium: "pencil", setId: other.id, isStill: true })),
        e("span", { className: "artcard__label" }, other.name)
      )))
    );
  }

  function Shelf({ title, artworks, progress, onPick, onMore, count }) {
    return e("section", { className: "shelf", "aria-label": title },
      e("header", null,
        e("h2", null, title),
        onMore && e("button", { type: "button", className: "text-btn", onClick: onMore, "aria-label": `${title} ${count}장 모두 보기` }, count + "장 모두")
      ),
      e("div", { className: "shelf__track" }, artworks.map((art) => e(ArtworkCard, { key: art.id, art, entry: progress[art.id], sizes: SHELF_SIZES, onPick })))
    );
  }

  function Recommended({ todayArt, resumeArts, progress, onTab, onLevel, onPick }) {
    const artworks = window.ARTWORKS;
    const easy = artworks.filter((art) => art.difficulty === "easy");
    // 선반에는 아직 칠하지 않은 도안을 먼저 놓는다.
    const pickForShelf = (list) => [...list].sort((a, b) => Boolean(progress[a.id]) - Boolean(progress[b.id])).slice(0, SHELF_COUNT);
    return e(React.Fragment, null,
      resumeArts.length > 0 && e(Shelf, { title: "이어 칠하기", artworks: resumeArts, progress, onPick }),
      e(FeaturedArtwork, { art: todayArt, onPick }),
      e(Shelf, { title: "가볍게 한 장", artworks: pickForShelf(easy), count: easy.length, progress, onPick, onMore: () => { onLevel("easy"); onTab(ALL); } }),
      window.CATEGORIES.slice(1).map((name) => {
        const list = artworks.filter((art) => art.category === name);
        return e(Shelf, { key: name, title: name, artworks: pickForShelf(list), count: list.length, progress, onPick, onMore: () => { onLevel("all"); onTab(name); } });
      })
    );
  }

  function Catalog({ tab, level: wanted, progress, simple, onLevel, onPick }) {
    const inTab = window.ARTWORKS.filter((art) => tab === ALL || art.category === tab);
    const count = (id) => id === "all" ? inTab.length : inTab.filter((art) => art.difficulty === id).length;
    // 이 분류에 없는 난이도를 골라 둔 채 넘어왔으면 전체를 보여 준다.
    const level = count(wanted) > 0 ? wanted : "all";
    const list = inTab.filter((art) => level === "all" || art.difficulty === level);
    if (simple) list.sort((a, b) => LEVEL_ORDER[a.difficulty] - LEVEL_ORDER[b.difficulty]);
    return e(React.Fragment, null,
      e("div", { className: "levels", role: "group", "aria-label": "난이도" }, LEVELS.filter((item) => count(item.id) > 0).map((item) => e("button", {
        key: item.id,
        type: "button",
        className: "level" + (item.id === level ? " level--on" : ""),
        "aria-pressed": item.id === level,
        onClick: () => onLevel(item.id)
      }, item.name, e("small", null, count(item.id))))),
      e("div", { className: "cardgrid" }, list.map((art, index) => e(ArtworkCard, { key: art.id, art, entry: progress[art.id], sizes: CARD_SIZES, priority: index < 4, onPick })))
    );
  }

  function HomeScreen({ todayArt, resumeArts, progress, tab, level, simple, onTab, onLevel, onPick, onSettings }) {
    const tabsRef = React.useRef(null);
    // 고른 탭이 화면 밖에 있으면 보이는 자리로 데려온다.
    React.useEffect(() => {
      const tabs = tabsRef.current;
      const current = tabs.querySelector(".cat--on");
      tabs.scrollTo({ left: current.offsetLeft - (tabs.clientWidth - current.offsetWidth) / 2 });
    }, [tab]);
    return e("div", { className: "screen home" },
      e("header", { className: "appbar" },
        e("h1", { className: "wordmark" }, "오늘의 색칠"),
        e("button", { type: "button", className: "appbar__settings icon-btn", onClick: onSettings, "aria-label": "설정" }, e(Icon, { name: "settings", size: 24 }))
      ),
      e("main", null,
        e("div", { ref: tabsRef, className: "cats", role: "group", "aria-label": "분류" },
          TABS.map((name) => e("button", { key: name, type: "button", className: "cat" + (name === tab ? " cat--on" : ""), "aria-pressed": name === tab, onClick: () => onTab(name) }, name))
        ),
        tab === RECOMMENDED
          ? e(Recommended, { todayArt, resumeArts, progress, onTab, onLevel, onPick })
          : e(Catalog, { tab, level, progress, simple, onLevel, onPick })
      )
    );
  }

  window.HomeScreen = HomeScreen;
})();
