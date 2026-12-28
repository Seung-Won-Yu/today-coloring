// 그림 고르기. 화면을 도안으로 가득 채운 벽 하나에, 위쪽 줄로 분류와 난이도를 거른다.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { ArtworkThumb, CoverImage, PaintedPrint } = window.ArtworkView;
  const { BloomPrint } = window.Replay;
  const ALL = window.CATEGORIES[0];
  const OWN = window.OwnArt.CATEGORY;
  // 배경이 이미 칠해진 옛 그림들. 선만 있는 도안과 섞이면 어수선해서 따로 모아 둔다.
  const PICTURE_BOOK = "그림책";
  const TILE_SIZES = "(min-width: 900px) 220px, 48vw";
  const LEVELS = [{ id: "easy", name: "쉬움" }, { id: "normal", name: "보통" }, { id: "hard", name: "촘촘함" }];
  const LEVEL_NAMES = Object.fromEntries(LEVELS.map(({ id, name }) => [id, name]));
  // 맨 앞에 거는 칠하던 그림 수
  const RESUME_COUNT = 4;
  // 크게 거는 그림의 간격. 좁은 화면(두 줄)과 넓은 화면 모두 빈칸 없이 맞물린다.
  const BIG_EVERY = 11;
  const BIG_AT = 7;
  const DAY = 86400000;
  const FRONT_ARTS = [...window.ART_BOOKS.flatMap((book) => book.arts), ...window.QUICK_ARTS];
  const rank = (art) => FRONT_ARTS.includes(art.id) ? FRONT_ARTS.indexOf(art.id) : FRONT_ARTS.length;

  // 유리 도안이 걸리는 자리. 크게 거는 자리는 유리 도안과 일반 도안이 번갈아 맡는다.
  const GLASS = window.CATEGORIES[1];
  const GLASS_SPOTS = [0, 4];
  const BIG_BOOKS = ["portrait", "vista", "garden", "folk"];

  // 분류를 번갈아 걸어 비슷한 그림이 나란히 놓이지 않게 한다. 날마다 앞에 오는 그림이 달라진다.
  function mixArtworks(date, front) {
    const day = Math.floor(date.getTime() / DAY);
    const turn = (list, step) => {
      const start = day * step % list.length;
      return [...list.slice(start), ...list.slice(0, start)];
    };
    const isFree = (art) => art.isLineArt && !front.includes(art);
    const listOf = (category, step) => turn(window.ARTWORKS.filter((art) => isFree(art) && art.category === category).sort((a, b) => rank(a) - rank(b)), step);
    // 여러 묶음을 하나씩 번갈아 늘어놓는다. 장수가 적은 묶음도 끝까지 고르게 섞이도록 간격을 벌린다.
    const weave = (groups) => {
      const longest = Math.max(...groups.map((arts) => arts.length));
      return Array.from({ length: longest }, (_, row) => groups.flatMap((arts) => {
        const [from, to] = [row, row + 1].map((step) => Math.floor(step * arts.length / longest));
        return arts.slice(from, to);
      })).flat();
    };
    const glass = listOf(GLASS, 5);
    const bigs = turn(weave(BIG_BOOKS.map((id) => window.ART_BOOKS.find((book) => book.id === id).arts)).map(window.findArtwork).filter(isFree), 3);
    const others = weave(window.CATEGORIES.slice(2).map((category) => listOf(category, 3)));
    const wall = [...front];
    const hang = (...lists) => {
      const art = lists.find((list) => list.length > 0)[0];
      wall.push(art);
      [glass, bigs, others].forEach((list) => { if (list.includes(art)) list.splice(list.indexOf(art), 1); });
    };
    while (glass.length + others.length > 0) {
      const at = wall.length % BIG_EVERY;
      const isBigGlass = Math.floor(wall.length / BIG_EVERY) % 2 === 1;
      if (at === BIG_AT && !isBigGlass) hang(bigs, others, glass);
      else if (at === BIG_AT || GLASS_SPOTS.includes(at)) hang(glass, others);
      else hang(others, glass);
    }
    return wall;
  }

  // 앱을 켜 둔 동안에는 바꿔 걸지 않는다. 칠하고 돌아왔을 때 고른 그림이 그 자리에 있어야 한다.
  let wallArts = null;
  function hangWall(todayArt, resumeArts) {
    if (!wallArts) {
      const front = resumeArts.length > 0 ? resumeArts.slice(0, RESUME_COUNT) : [todayArt];
      wallArts = mixArtworks(new Date(), front).map((art) => art.id);
    }
    // 그사이 지운 내 도안은 빠진다.
    return wallArts.map(window.findArtwork).filter(Boolean);
  }

  // 벽에 걸린 그림 한 장. 칠하던 그림이면 아래에 얼마나 칠했는지가 보인다.
  function Tile({ art, entry, state: given, size = "", priority, badge, onPick, children }) {
    const percent = entry && Number.isFinite(entry.percent) ? entry.percent : null;
    const state = given || (entry ? percent === null ? "칠하는 중" : percent === 100 ? "다 칠했어요" : `${percent}% 칠했어요` : LEVEL_NAMES[art.difficulty]);
    return e("button", { type: "button", className: "tile" + (size && ` tile--${size}`), onClick: () => onPick(art.id), "aria-label": `${art.title}, ${state}` },
      e("span", { className: "tile__print", "data-picture": art.id }, children || e(ArtworkThumb, { art, entry, sizes: TILE_SIZES, priority, isLarge: size === "big" })),
      e("span", { className: "tile__name", "aria-hidden": "true" }, art.title, e("small", null, state)),
      badge && e("span", { className: "tile__badge" }, badge),
      percent !== null && e("span", { className: "tile__progress", "aria-hidden": "true" }, e("span", { style: { width: percent + "%" } }))
    );
  }

  // 맨 앞의 큰 그림. 칠하던 그림이 있으면 그 모습이, 없으면 저절로 칠해지는 오늘의 그림이 걸린다.
  function FrontTile({ art, entry, onPick }) {
    return e(Tile, { art, entry, size: "big", badge: entry ? "이어 칠하기" : "오늘의 그림", onPick }, entry
      ? e(PaintedPrint, { art, fills: entry.fills, preview: window.AppStorage.loadThumb(art.id, entry.fills) })
      : e(BloomPrint, { key: art.id, art, medium: "pencil" }));
  }

  // 도안을 새로 만드는 자리. 다른 그림들 사이에 함께 걸린다.
  function MakeTile({ icon, name, onClick, children }) {
    return e("button", { type: "button", className: "tile tile--make", onClick },
      e("span", { className: "tile__print", "aria-hidden": "true" }, children),
      e("span", { className: "tile__make" }, e(Icon, { name: icon, size: 22 }), name)
    );
  }
  const PhotoTile = ({ onMake }) => e(MakeTile, { icon: "photo", name: "내 사진으로", onClick: () => onMake("photo") },
    e(CoverImage, { name: "photo" }), e("span", { className: "tile__half" }, e(CoverImage, { name: "photo-outline" })));
  const EndlessTile = ({ onMake }) => e(MakeTile, { icon: "dice", name: "끝없는 도안", onClick: () => onMake("endless") }, e(window.EndlessView.EndlessLoop));

  function HomeScreen({ todayArt, resumeArts, ownArts, progress, tab, level, onTab, onLevel, onPick, onPickAny, onMake, onManage, onSettings }) {
    const filtersRef = React.useRef(null);
    // 고른 분류가 화면 밖에 있으면 보이는 자리로 데려온다.
    React.useEffect(() => {
      const row = filtersRef.current;
      const current = row.querySelector(".filter--on");
      row.scrollTo({ left: current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2 });
    }, [tab]);
    const tabs = [ALL, ...(ownArts.length > 0 ? [OWN] : []), ...window.CATEGORIES.slice(1), PICTURE_BOOK];
    const shown = tabs.includes(tab) ? tab : ALL;
    const wall = hangWall(todayArt, resumeArts);
    const inTab = shown === ALL ? wall
      : shown === OWN ? ownArts
      : shown === PICTURE_BOOK ? window.ARTWORKS.filter((art) => !art.isLineArt)
      : window.ARTWORKS.filter((art) => art.isLineArt && art.category === shown).sort((a, b) => rank(a) - rank(b));
    const list = level === "all" ? inTab : inTab.filter((art) => art.difficulty === level);
    const isFront = shown === ALL && level === "all";
    const filter = (name, isOn, onClick) => e("button", { key: name, type: "button", className: "filter" + (isOn ? " filter--on" : ""), "aria-pressed": isOn, onClick }, name);

    const tiles = list.map((art, index) => {
      if (isFront && index === 0) return e(FrontTile, { key: art.id, art, entry: progress[art.id], onPick });
      const size = shown !== OWN && index % BIG_EVERY === (isFront ? BIG_AT : 0) ? "big" : "";
      const tile = e(Tile, { key: art.id, art, entry: progress[art.id], size, priority: index < 6, onPick });
      return shown !== OWN ? tile : e("div", { key: art.id, className: "tilebox" }, tile,
        e("button", { type: "button", className: "tilebox__more icon-btn", onClick: () => onManage(art), "aria-label": `${art.title} 이름 바꾸기와 삭제` }, e(Icon, { name: "more", size: 22 })));
    });
    if (isFront) tiles.splice(3, 0, e(EndlessTile, { key: "endless", onMake }), e(PhotoTile, { key: "photo", onMake }));
    if (shown === OWN) tiles.unshift(e(EndlessTile, { key: "endless", onMake }), e(PhotoTile, { key: "photo", onMake }));

    return e("div", { className: "screen home" },
      e("header", { className: "appbar" },
        e("h1", { className: "wordmark" }, "오늘의 색칠"),
        e("div", { className: "appbar__tools" },
          e("button", { type: "button", className: "appbar__any", onClick: onPickAny }, e(Icon, { name: "dice", size: 22 }), "아무거나"),
          e("button", { type: "button", className: "icon-btn", onClick: onSettings, "aria-label": "설정" }, e(Icon, { name: "settings", size: 23 }))
        )
      ),
      e("div", { ref: filtersRef, className: "filters", role: "group", "aria-label": "분류와 난이도" },
        tabs.map((name) => filter(name, name === shown, () => onTab(name))),
        e("span", { className: "filters__gap", "aria-hidden": "true" }),
        LEVELS.map(({ id, name }) => filter(name, level === id, () => onLevel(level === id ? "all" : id)))
      ),
      e("main", { className: "wall" }, tiles.length > 0 ? tiles : e("p", { className: "wall__empty" }, "이 난이도의 그림은 아직 없어요."))
    );
  }

  window.HomeScreen = HomeScreen;
  window.Wall = { Tile, TILE_SIZES, BIG_EVERY };
})();
