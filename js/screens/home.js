// 도안 목록.
(function() {
  const e = React.createElement;
  const { Icon, BigButton } = window.UIComponents;
  const { ArtworkThumb } = window.ArtworkView;
  const ALL = window.CATEGORIES[0];
  const CARD_SIZES = "(min-width: 1200px) 220px, (min-width: 700px) 22vw, 44vw";

  function getProgressText(entry) {
    if (!Number.isFinite(entry.percent)) return "칠하는 중";
    return entry.percent === 100 ? "다 칠했어요" : entry.percent + "% 칠했어요";
  }

  // 칠하던 그림이 있으면 그 그림을, 없으면 오늘의 도안을 맨 위에 권한다.
  function FeaturedArtwork({ art, entry, onPick }) {
    return e("section", { className: "home-featured", "aria-label": entry ? "칠하던 그림" : "오늘의 도안" },
      e("div", { className: "print", "aria-hidden": "true" }, e(ArtworkThumb, { key: art.id, art, entry, sizes: "(min-width: 900px) 210px, 38vw", priority: true })),
      e("div", { className: "home-featured__copy" },
        e("h2", null, art.title),
        e("p", null, entry ? "칠하던 그림이에요." + (Number.isFinite(entry.percent) ? " " + getProgressText(entry) + "." : "") : "오늘의 도안이에요. 색을 고르고 빈칸을 눌러요."),
        e(BigButton, { className: "home-featured__start", onClick: () => onPick(art.id) }, entry ? "이어 칠하기" : "색칠 시작")
      )
    );
  }

  function HomeScreen({ todayArt, resumeArt, progress, category, onCategory, onPick, onSettings }) {
    const list = window.ARTWORKS.filter((art) => category === ALL || art.category === category);
    return e("div", { className: "screen home" },
      e("header", { className: "appbar" },
        e("h1", { className: "wordmark" }, "오늘의 색칠"),
        e("button", { type: "button", className: "appbar__settings icon-btn", onClick: onSettings, "aria-label": "설정" }, e(Icon, { name: "settings", size: 24 }))
      ),
      e("main", null,
        e(FeaturedArtwork, { art: resumeArt || todayArt, entry: resumeArt ? progress[resumeArt.id] : null, onPick }),
        e("div", { className: "cats", role: "group", "aria-label": "분류" },
          window.CATEGORIES.map((name) => e("button", { key: name, type: "button", className: "cat" + (name === category ? " cat--on" : ""), "aria-pressed": name === category, onClick: () => onCategory(name) },
            name,
            name === category && e("small", null, list.length)
          ))
        ),
        e("div", { className: "cardgrid" }, list.map((art, index) => {
          const entry = progress[art.id];
          return e("button", { key: art.id, type: "button", className: "artcard", onClick: () => onPick(art.id) },
            e("span", { className: "print" }, e(ArtworkThumb, { art, entry, sizes: CARD_SIZES, priority: index < 4 })),
            e("span", { className: "artcard__label" }, art.title),
            entry && e("span", { className: "artcard__hint" }, getProgressText(entry))
          );
        }))
      )
    );
  }

  window.HomeScreen = HomeScreen;
})();
