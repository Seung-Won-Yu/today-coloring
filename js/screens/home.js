// 도안 고르기. 첫 탭은 골라 주는 추천, 나머지 탭은 분류별 전체 목록이다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, Room } = window.UIComponents;
  const { ArtworkThumb, CoverImage, PaintedPrint } = window.ArtworkView;
  const { Tool, NumberLabel, findSet, findWall } = window.ColorTools;
  const { BloomPrint } = window.Replay;
  const RECOMMENDED = "추천";
  const ALL = window.CATEGORIES[0];
  const OWN = window.OwnArt.CATEGORY;
  const TABS = [RECOMMENDED, OWN, ...window.CATEGORIES];
  const CARD_SIZES = "(min-width: 1200px) 220px, (min-width: 700px) 22vw, 44vw";
  const SHELF_SIZES = "(min-width: 700px) 190px, 38vw";
  const SHELF_COUNT = 8;
  const QUICK_COUNT = 6;
  const QUICK_TITLE = "금방 끝나는 그림";
  // 사진이 도안으로 바뀌는 모습을 보여 줄 그림. 사진, 도안, 번호대로 칠한 그림
  const MAKER_SAMPLES = ["photo", "photo-lines", "photo-painted"];
  const SCENES_TITLE = "배경이 그려진 도안";
  // 전체 목록에서 앞에 놓을 순서: 첫 화면에 묶어 건 모음, 금방 끝나는 그림, 나머지
  const FRONT_ARTS = [...window.ART_BOOKS.flatMap((book) => book.arts), ...window.QUICK_ARTS];
  const FRONT_ORDER = new Map(FRONT_ARTS.map((id, index) => [id, index]));
  const getOrder = (art) => FRONT_ORDER.has(art.id) ? FRONT_ORDER.get(art.id) : FRONT_ARTS.length;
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

  function ArtworkCard({ art, entry, sizes, priority, hasLevel = true, onPick }) {
    return e("button", { type: "button", className: "artcard", onClick: () => onPick(art.id) },
      e("span", { className: "print", "data-picture": art.id }, e(ArtworkThumb, { art, entry, sizes, priority })),
      e("span", { className: "artcard__label" }, art.title),
      entry ? e("span", { className: "artcard__hint" }, getProgressText(entry)) : hasLevel && e("span", { className: "artcard__date" }, LEVEL_NAMES[art.difficulty])
    );
  }

  // 그림 한 장을 크게 건 방. 칠하던 기록(entry)이 있으면 칠하던 모습이, 없으면 저절로 칠해지는 도안이 걸린다.
  function FeaturedRoom({ title, art, entry, onPick }) {
    const [guide, setGuide] = React.useState(null);
    React.useEffect(() => {
      let cancelled = false;
      if (window.ColorGuide.canGuide(art)) window.ColorGuide.load(art).then((loaded) => { if (!cancelled) setGuide(loaded); }).catch(() => {});
      return () => { cancelled = true; };
    }, [art]);
    const cellCount = guide ? guide.numberOf.filter(Boolean).length : 0;
    const colors = guide ? guide.colors : findSet(art.set, window.ColorTools.listSets(art)).colors;
    return e(Room, { className: "featured", wall: findWall(art), "aria-label": title },
      e("button", { type: "button", className: "featured__print", onClick: () => onPick(art.id), tabIndex: -1, "aria-hidden": "true" },
        e("span", { className: "print", "data-picture": art.id }, entry
          ? e(PaintedPrint, { art, fills: entry.fills, preview: window.AppStorage.loadThumb(art.id, entry.fills) })
          : e(BloomPrint, { key: art.id, art, medium: "pencil" }))
      ),
      e("div", { className: "featured__copy" },
        e("p", null, title),
        e("h2", null, art.title),
        e("p", { className: "featured__facts" }, entry ? getProgressText(entry) : cellCount ? `${cellCount}칸, 색 ${colors.length}가지` : LEVEL_NAMES[art.difficulty]),
        entry
          ? e("div", { className: "featured__starts" }, e(BigButton, { onClick: () => onPick(art.id) }, "이어 칠하기"))
          : e("div", { className: "featured__starts" },
            e(BigButton, { onClick: () => onPick(art.id, true) }, "번호 따라 칠하기"),
            e(BigButton, { variant: "soft", onClick: () => onPick(art.id, false) }, "자유롭게")
          )
      ),
      // 이 그림에 쓰는 색연필이 방 아래쪽에 꽂혀 있다.
      e("div", { className: "featured__tools", "aria-hidden": "true" }, colors.map((item, index) => e("span", { key: index, className: "tool" },
        e(Tool, { medium: "pencil", color: item.c }, guide && e(NumberLabel, { number: index + 1 }))
      )))
    );
  }

  function Shelf({ title, artworks, progress, onPick, onMore, count, first }) {
    const moreLabel = count + "장 모두";
    return e("section", { className: "shelf", "aria-label": title },
      e("header", null,
        e("h2", null, title),
        onMore && e("button", { type: "button", className: "text-btn", onClick: onMore, "aria-label": `${title}, ${moreLabel} 보기` }, moreLabel)
      ),
      e("div", { className: "shelf__track" }, first, artworks.map((art) => e(ArtworkCard, { key: art.id, art, entry: progress[art.id], sizes: SHELF_SIZES, onPick })))
    );
  }

  // 모음 하나를 여섯 칸 격자에 빈 자리 없이 거는 순서. 큰 그림은 네 칸을 쓴다.
  //   big   늘 크게 거는 그림(모음의 첫 도안), wide  넓은 화면에서만 크게 거는 그림
  function hangArts(arts, isMirrored) {
    const [lead, ...rest] = arts.map((art, index) => ({ art, size: index === 0 ? " is-big" : "" }));
    if (rest.length < 5) return [lead, ...rest.map((item) => ({ ...item, size: " is-wide" }))];
    if (rest.length > 5) return [...rest.slice(0, 4), lead, ...rest.slice(4)];
    const last = { ...rest[4], size: " is-wide" };
    return isMirrored ? [rest[0], rest[1], lead, last, rest[2], rest[3]] : [lead, rest[0], rest[1], last, rest[2], rest[3]];
  }

  function BookRoom({ book, isMirrored, progress, onPick, onTab }) {
    const arts = book.arts.map(window.findArtwork);
    const { category } = arts[0];
    return e(Room, { className: "book", wall: book.wall, "aria-label": book.title },
      e("header", null,
        e("h2", null, book.title),
        e("p", null, book.note)
      ),
      e("div", { className: "hang" + (arts.length < 4 ? " hang--big" : "") },
        hangArts(arts, isMirrored).map(({ art, size }) => e("button", {
          key: art.id,
          type: "button",
          className: "artcard" + size,
          onClick: () => onPick(art.id),
          "aria-label": progress[art.id] ? `${art.title}, ${getProgressText(progress[art.id])}` : art.title
        }, e("span", { className: "print", "data-picture": art.id }, e(ArtworkThumb, { art, entry: progress[art.id], sizes: SHELF_SIZES, isLarge: size !== "" })))),
        arts.length === 8 && e("button", { type: "button", className: "hang__more", onClick: () => onTab(category) }, `${category} 도안 모두 보기`)
      )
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
    const [photo, lines, painted] = MAKER_SAMPLES;
    return e("section", { className: "maker-intro", "aria-label": "내 사진으로 도안 만들기" },
      e("div", { className: "maker-intro__copy" },
        e("h2", null, "내 사진도 도안이 돼요"),
        e("p", null, "사진이나 그림을 올리면 선만 남겨 칠할 수 있게 바꿔요. 올린 그림은 이 기기 밖으로 나가지 않아요."),
        e(BigButton, { variant: "soft", onClick: onMake }, "사진 올리기")
      ),
      e("span", { className: "print", "aria-hidden": "true" }, e(CoverImage, { name: photo }), e("span", { className: "maker-intro__line" }, e(CoverImage, { name: lines }))),
      e("span", { className: "print", "aria-hidden": "true" }, e(CoverImage, { name: painted }))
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

  // 칸이 크고 적은 도안. 아직 칠하지 않은 것부터 건다.
  // 앱을 켜 둔 동안에는 바꿔 걸지 않는다. 칠하고 돌아왔을 때 고른 그림이 그 자리에 있어야 한다.
  let quickArts = null;
  function QuickSection({ progress, onPick, onMore }) {
    quickArts = quickArts || window.QUICK_ARTS.map(window.findArtwork).sort((a, b) => Boolean(progress[a.id]) - Boolean(progress[b.id])).slice(0, QUICK_COUNT);
    const arts = quickArts;
    const easyCount = window.ARTWORKS.filter((art) => art.difficulty === "easy").length;
    return e("section", { className: "light", "aria-label": QUICK_TITLE },
      e("header", null,
        e("h2", null, QUICK_TITLE),
        e("button", { type: "button", className: "text-btn", onClick: onMore, "aria-label": `쉬운 도안 ${easyCount}장 보기` }, `쉬운 도안 ${easyCount}장`)
      ),
      e("div", { className: "hang" }, arts.map((art) => e(ArtworkCard, { key: art.id, art, entry: progress[art.id], sizes: SHELF_SIZES, hasLevel: false, onPick })))
    );
  }

  function Recommended({ todayArt, resumeArts, ownArts, progress, onTab, onLevel, onPick, onPickAny, onMake }) {
    const openAll = (level) => { onLevel(level); onTab(ALL); };
    const [current, ...others] = resumeArts;
    const rooms = window.ART_BOOKS.map((book, index) => e(BookRoom, { key: book.id, book, isMirrored: index % 2 === 1, progress, onPick, onTab }));
    return e(React.Fragment, null,
      current && e(FeaturedRoom, { title: "칠하던 그림", art: current, entry: progress[current.id], onPick }),
      others.length > 0 && e(Shelf, { title: "이어 칠하기", artworks: others, progress, onPick }),
      e(FeaturedRoom, { title: "오늘의 도안", art: todayArt, onPick }),
      e(QuickSection, { progress, onPick, onMore: () => openAll("easy") }),
      rooms.slice(0, 2),
      ownArts.length > 0
        ? e(Shelf, { title: OWN, artworks: ownArts.slice(0, SHELF_COUNT), count: ownArts.length, progress, onPick, onMore: () => onTab(OWN), first: e(MakeCard, { onMake }) })
        : e(MakerIntro, { onMake }),
      rooms.slice(2),
      e("div", { className: "home-all" },
        e(BigButton, { variant: "soft", onClick: () => openAll("all") }, `도안 ${window.ARTWORKS.length}장 모두 보기`),
        e(BigButton, { variant: "soft", onClick: onPickAny }, "아무거나 한 장")
      )
    );
  }

  function Catalog({ tab, level: wanted, progress, simple, onLevel, onPick }) {
    const inTab = window.ARTWORKS.filter((art) => tab === ALL || art.category === tab).sort((a, b) => getOrder(a) - getOrder(b));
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

  function HomeScreen({ todayArt, resumeArts, ownArts, progress, tab, level, simple, onTab, onLevel, onPick, onPickAny, onMake, onManage, onSettings }) {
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
        tab === RECOMMENDED ? e(Recommended, { todayArt, resumeArts, ownArts, progress, onTab, onLevel, onPick, onPickAny, onMake })
          : tab === OWN ? e(OwnCatalog, { artworks: ownArts, progress, onPick, onMake, onManage })
          : e(Catalog, { tab, level, progress, simple, onLevel, onPick })
      )
    );
  }

  window.HomeScreen = HomeScreen;
})();
