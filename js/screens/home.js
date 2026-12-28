// 도안 고르기. 첫 탭은 골라 주는 추천, 나머지 탭은 분류별 전체 목록이다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, useWindowSize } = window.UIComponents;
  const { ArtworkThumb, CoverImage } = window.ArtworkView;
  const { findSet } = window.ColorTools;
  const { BloomPrint } = window.Replay;
  const RECOMMENDED = "추천";
  const ALL = window.CATEGORIES[0];
  const OWN = window.OwnArt.CATEGORY;
  const TABS = [RECOMMENDED, OWN, ...window.CATEGORIES];
  const CARD_SIZES = "(min-width: 1200px) 220px, (min-width: 700px) 22vw, 44vw";
  const SHELF_SIZES = "(min-width: 700px) 190px, 38vw";
  const SHELF_COUNT = 8;
  // 사진이 도안으로 바뀌는 모습을 보여 줄 그림. 바꾸기 전과 후
  const MAKER_SAMPLES = ["photo", "photo-lines"];
  const SCENES_TITLE = "배경이 그려진 도안";
  const OTHER_SET_STEPS = [3, 5, 8];
  const OTHER_SETS_WIDTH = 1100;
  const BOOK_ARTS = new Set(window.ART_BOOKS.flatMap((book) => book.arts));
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

  function Shelf({ title, artworks, progress, onPick, onMore, count, first }) {
    return e("section", { className: "shelf", "aria-label": title },
      e("header", null,
        e("h2", null, title),
        onMore && e("button", { type: "button", className: "text-btn", onClick: onMore, "aria-label": `${title} ${count}장 모두 보기` }, count + "장 모두")
      ),
      e("div", { className: "shelf__track" }, first, artworks.map((art) => e(ArtworkCard, { key: art.id, art, entry: progress[art.id], sizes: SHELF_SIZES, onPick })))
    );
  }

  // 묶음 하나를 벽에 건 모습. 첫 장은 칠한 견본으로 크게 걸고, 짝이 남으면 마지막 장도 크게 걸어 줄을 맞춘다.
  function BookWall({ book, progress, onPick }) {
    const arts = book.arts.map(window.findArtwork);
    const isTall = (index) => index === 0 || index === arts.length - 1 && arts.length % 2 === 0;
    return e("section", { className: "wall", "aria-label": book.title },
      e("header", null,
        e("h2", null, book.title),
        e("p", null, book.note)
      ),
      e("div", { className: "wall__track" }, arts.map((art, index) => e("button", {
        key: art.id,
        type: "button",
        className: "artcard" + (isTall(index) ? " artcard--tall" : ""),
        onClick: () => onPick(art.id),
        "aria-label": progress[art.id] ? `${art.title}, ${getProgressText(progress[art.id])}` : art.title
      }, e("span", { className: "print" }, index === 0 && !progress[art.id] ? e(CoverImage, { name: art.id }) : e(ArtworkThumb, { art, entry: progress[art.id], sizes: SHELF_SIZES })))))
    );
  }

  // ── 내 도안 ──

  function MakeCard({ onMake }) {
    return e("button", { type: "button", className: "artcard makecard", onClick: onMake },
      e("span", { className: "print" }, e(Icon, { name: "plus", size: 34 })),
      e("span", { className: "artcard__label" }, "새로 만들기"),
      e("span", { className: "artcard__date" }, "사진이나 그림")
    );
  }

  function MakerIntro({ onMake }) {
    const [before, after] = MAKER_SAMPLES;
    return e("section", { className: "maker-intro", "aria-label": "내 사진으로 도안 만들기" },
      e("span", { className: "print", "aria-hidden": "true" }, e(CoverImage, { name: before }), e("span", { className: "maker-intro__line" }, e(CoverImage, { name: after }))),
      e("div", null,
        e("h2", null, "내 사진도 도안이 돼요"),
        e("p", null, "사진이나 그림을 올리면 선만 남겨 칠할 수 있게 바꿔요. 올린 그림은 이 기기 밖으로 나가지 않아요."),
        e(BigButton, { variant: "soft", onClick: onMake }, "사진 올리기")
      )
    );
  }

  function OwnCatalog({ artworks, progress, onPick, onMake, onManage }) {
    if (artworks.length === 0) return e(MakerIntro, { onMake });
    return e("div", { className: "cardgrid" },
      e(MakeCard, { onMake }),
      artworks.map((art) => e("div", { key: art.id, className: "owncard" },
        e(ArtworkCard, { art, entry: progress[art.id], sizes: CARD_SIZES, onPick }),
        e("button", { type: "button", className: "owncard__more icon-btn", onClick: () => onManage(art), "aria-label": `${art.title} 이름 바꾸기와 삭제` }, e(Icon, { name: "more", size: 22 }))
      ))
    );
  }

  function Recommended({ todayArt, resumeArts, ownArts, progress, onTab, onLevel, onPick, onMake }) {
    // 배경이 그려져 있어 금방 끝나는 도안을, 아직 칠하지 않은 것부터 놓는다.
    const easy = window.ARTWORKS.filter((art) => art.difficulty === "easy");
    const light = easy.filter((art) => !art.isLineArt).sort((a, b) => Boolean(progress[a.id]) - Boolean(progress[b.id])).slice(0, SHELF_COUNT);
    const openAll = (level) => { onLevel(level); onTab(ALL); };
    return e(React.Fragment, null,
      resumeArts.length > 0 && e(Shelf, { title: "이어 칠하기", artworks: resumeArts, progress, onPick }),
      e(FeaturedArtwork, { art: todayArt, onPick }),
      window.ART_BOOKS.slice(0, 2).map((book) => e(BookWall, { key: book.id, book, progress, onPick })),
      ownArts.length > 0
        ? e(Shelf, { title: OWN, artworks: ownArts.slice(0, SHELF_COUNT), count: ownArts.length, progress, onPick, onMore: () => onTab(OWN), first: e(MakeCard, { onMake }) })
        : e(MakerIntro, { onMake }),
      window.ART_BOOKS.slice(2).map((book) => e(BookWall, { key: book.id, book, progress, onPick })),
      e(Shelf, { title: "가볍게 한 장", artworks: light, count: easy.length, progress, onPick, onMore: () => openAll("easy") }),
      e("div", { className: "home-all" }, e(BigButton, { variant: "soft", onClick: () => openAll("all") }, `도안 ${window.ARTWORKS.length}장 모두 보기`))
    );
  }

  function Catalog({ tab, level: wanted, progress, simple, onLevel, onPick }) {
    // 첫 화면에 묶어 건 모음을 앞에 놓는다.
    const inTab = window.ARTWORKS.filter((art) => tab === ALL || art.category === tab).sort((a, b) => BOOK_ARTS.has(b.id) - BOOK_ARTS.has(a.id));
    const count = (id) => id === "all" ? inTab.length : inTab.filter((art) => art.difficulty === id).length;
    // 이 분류에 없는 난이도를 골라 둔 채 넘어왔으면 전체를 보여 준다.
    const level = count(wanted) > 0 ? wanted : "all";
    const list = inTab.filter((art) => level === "all" || art.difficulty === level);
    if (simple) list.sort((a, b) => LEVEL_ORDER[a.difficulty] - LEVEL_ORDER[b.difficulty]);
    // 배경이 이미 칠해진 그림은 선만 있는 도안과 섞이면 어수선해서 아래에 따로 모은다.
    const lineArts = list.filter((art) => art.isLineArt);
    const scenes = list.filter((art) => !art.isLineArt);
    const grid = (arts, startsHere) => e("div", { className: "cardgrid" }, arts.map((art, index) => e(ArtworkCard, { key: art.id, art, entry: progress[art.id], sizes: CARD_SIZES, priority: startsHere && index < 4, onPick })));
    return e(React.Fragment, null,
      e("div", { className: "levels", role: "group", "aria-label": "난이도" }, LEVELS.filter((item) => count(item.id) > 0).map((item) => e("button", {
        key: item.id,
        type: "button",
        className: "level" + (item.id === level ? " level--on" : ""),
        "aria-pressed": item.id === level,
        onClick: () => onLevel(item.id)
      }, item.name, e("small", null, count(item.id))))),
      lineArts.length > 0 && grid(lineArts, true),
      scenes.length > 0 && e("section", { className: "scenes", "aria-label": SCENES_TITLE },
        e("header", null, e("h2", null, SCENES_TITLE), e("p", null, "주인공만 칠하면 한 장이 완성돼요")),
        grid(scenes, lineArts.length === 0)
      )
    );
  }

  function HomeScreen({ todayArt, resumeArts, ownArts, progress, tab, level, simple, onTab, onLevel, onPick, onMake, onManage, onSettings }) {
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
        tab === RECOMMENDED ? e(Recommended, { todayArt, resumeArts, ownArts, progress, onTab, onLevel, onPick, onMake })
          : tab === OWN ? e(OwnCatalog, { artworks: ownArts, progress, onPick, onMake, onManage })
          : e(Catalog, { tab, level, progress, simple, onLevel, onPick })
      )
    );
  }

  window.HomeScreen = HomeScreen;
})();
