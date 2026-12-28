// 도안 목록.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { ArtworkImage, PaintedThumb } = window.ArtworkView;
  const ALL = window.CATEGORIES[0];

  function getProgressText(entry) {
    if (!Number.isFinite(entry.percent)) return "이어 색칠하기";
    return entry.percent === 100 ? "다 칠했어요" : entry.percent + "% 칠했어요";
  }

  function StartedThumb({ art, entry }) {
    return e(PaintedThumb, {
      art,
      fills: entry.fills,
      src: window.AppStorage.loadThumb(art.id, entry.fills),
      onCreate: (dataUrl) => window.AppStorage.saveThumb(art.id, entry.fills, dataUrl)
    });
  }

  // 칠하던 그림이 있으면 그 그림을, 없으면 오늘의 도안을 맨 위에 권한다.
  function FeaturedArtwork({ art, entry, galleryCount, onPick, onGallery }) {
    const sideArts = window.ARTWORKS.filter((item) => item.id !== art.id).slice(0, 2);
    return e("section", { className: "home-summary", "aria-label": entry ? "칠하던 그림" : "오늘의 도안" },
      e("div", { className: "home-preview-showcase", "aria-hidden": "true" },
        entry ? e(StartedThumb, { key: art.id, art, entry }) : e(ArtworkImage, { art, priority: true })
      ),
      e("div", { className: "home-summary__copy" },
        e("span", { className: "home-summary__eyebrow" }, entry ? "이어서 칠하기" : "오늘의 도안"),
        e("h2", null, art.title),
        e("p", null, entry ? getProgressText(entry) : "색을 고르고 빈칸을 눌러요."),
        e("div", { className: "home-summary__actions" },
          e("button", { className: "home-summary__start", type: "button", onClick: () => onPick(art.id) },
            e(Icon, { name: "pencil", size: 18 }),
            e("span", null, entry ? "이어 칠하기" : "색칠 시작")
          ),
          e("button", { className: "home-summary__gallery", type: "button", onClick: onGallery },
            e(Icon, { name: "star", size: 18 }),
            e("span", null, "보관 ", galleryCount, "점")
          )
        )
      ),
      e("div", { className: "home-summary__stack", "aria-hidden": "true" },
        sideArts.map((item) => e("div", { key: item.id, className: "home-summary__mini" }, e(ArtworkImage, { art: item })))
      )
    );
  }

  function HomeScreen({ todayArt, resumeArt, progress, galleryCount, category, onCategory, onPick, onGallery, onSettings }) {
    const artworks = window.ARTWORKS;
    const list = artworks.filter((art) => category === ALL || art.category === category);
    const featured = resumeArt || todayArt;
    return e("div", { className: "screen home" },
      e("header", { className: "appbar appbar--home" },
        e("div", { className: "appbar__brand" },
          e("span", { className: "appbar__logo" }, e(Icon, { name: "star", size: 24, color: "#fff" })),
          e("h1", null, "오늘의 색칠")
        ),
        e("div", { className: "appbar__right" },
          e("button", { type: "button", className: "appbar__action appbar__settings", onClick: onSettings, "aria-label": "설정" },
            e(Icon, { name: "settings", size: 20 }),
            e("span", { className: "hide-narrow" }, "설정")
          ),
          e("div", { className: "appbar__count" }, artworks.length, "장")
        )
      ),
      e("main", { className: "home-panel" },
        e(FeaturedArtwork, { art: featured, entry: resumeArt ? progress[resumeArt.id] : null, galleryCount, onPick, onGallery }),
        e("section", { className: "home-library-strip", "aria-label": "작품 현황" },
          [["작품", artworks.length, "장"], ["진행", Object.keys(progress).length, "장"], ["보관", galleryCount, "점"]].map(([label, count, unit]) => e("div", { key: label }, e("span", null, label), e("strong", null, count, unit)))
        ),
        e("div", { className: "cats", role: "group", "aria-label": "분류" },
          window.CATEGORIES.map((name) => e("button", { key: name, type: "button", className: "cat" + (name === category ? " cat--on" : ""), "aria-pressed": name === category, onClick: () => onCategory(name) }, name))
        ),
        e("div", { className: "prompt" },
          e("span", null, category === ALL ? "전체 작품" : category),
          e("em", null, list.length, "장")
        ),
        e("div", { className: "cardgrid" }, list.map((art, index) => {
          const entry = progress[art.id];
          return e("button", { key: art.id, type: "button", className: "artcard" + (entry ? " artcard--started" : ""), onClick: () => onPick(art.id) },
            e("div", { className: "artcard__thumb" }, entry ? e(StartedThumb, { art, entry }) : e(ArtworkImage, { art, priority: index < 6 })),
            e("div", { className: "artcard__body" },
              e("div", { className: "artcard__label" }, art.title),
              e("div", { className: "artcard__hint" }, entry ? getProgressText(entry) : window.THEME_HINTS[art.category])
            )
          );
        }))
      )
    );
  }

  window.HomeScreen = HomeScreen;
})();
