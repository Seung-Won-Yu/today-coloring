// 보관한 작품 목록과 작품 보기.
(function() {
  const e = React.createElement;
  const { BigButton, Room } = window.UIComponents;
  const { ArtworkThumb, PaintedThumb, PaintedPrint } = window.ArtworkView;
  const { findWall } = window.ColorTools;
  const { ReplayPrint } = window.Replay;
  const CARD_SIZES = "(min-width: 700px) 22vw, 40vw";
  const SUGGESTIONS = window.ART_BOOKS.slice(0, 3).map((book) => book.arts[0]);

  const { findArtwork } = window;
  const formatDate = (date, options) => new Date(date).toLocaleDateString("ko-KR", options);

  // 가장 최근 작품은 방 하나를 내어 크게 건다.
  function LatestRoom({ item, onView }) {
    const art = findArtwork(item.artId);
    return e(Room, { className: "featured featured--work", wall: findWall(art), "aria-label": "가장 최근 작품" },
      e("button", { type: "button", className: "featured__print", onClick: () => onView(item), tabIndex: -1, "aria-hidden": "true" },
        e("span", { className: "print print--framed", "data-picture": art.id }, e(PaintedPrint, { key: item.id, art, fills: item.fills, preview: item.snapshotDataUrl }))
      ),
      e("div", { className: "featured__copy" },
        e("p", null, "가장 최근 작품"),
        e("h2", null, art.title),
        e("p", { className: "featured__facts" }, formatDate(item.date, { month: "long", day: "numeric" })),
        e("div", { className: "featured__starts" }, e(BigButton, { onClick: () => onView(item) }, "작품 보기"))
      )
    );
  }

  function GalleryScreen({ items, onBack, onView, onPick }) {
    return e("div", { className: "screen gallery" },
      e("header", { className: "appbar" }, e("h1", { className: "wordmark" }, "내 갤러리")),
      items.length === 0 ? e("main", { className: "gallery-empty" },
        e("h2", { className: "empty__title" }, "아직 보관한 작품이 없어요"),
        e("p", null, "마음에 드는 도안을 골라 첫 작품을 완성해보세요."),
        e("div", { className: "gallery-empty__suggestions", role: "group", "aria-label": "추천 도안" },
          SUGGESTIONS.map(findArtwork).map((art) => e("button", { key: art.id, type: "button", className: "artcard", onClick: () => onPick(art.id) },
            e("span", { className: "print", "data-picture": art.id }, e(ArtworkThumb, { art, sizes: "(min-width: 700px) 220px, 30vw" })),
            e("span", { className: "artcard__label" }, art.title)
          ))
        ),
        e(BigButton, { variant: "soft", onClick: onBack }, "작품 모두 보기")
      ) : e("main", null, e(LatestRoom, { item: items[0], onView }), items.length > 1 && e("div", { className: "cardgrid" }, items.slice(1).map((item) => {
        const art = findArtwork(item.artId);
        return e("button", { key: item.id, type: "button", className: "artcard gallery-card", onClick: () => onView(item), "aria-label": art.title + " 보기" },
          e("span", { className: "print print--framed", "data-picture": art.id }, e(PaintedThumb, { art, fills: item.fills, src: item.snapshotDataUrl, sizes: CARD_SIZES })),
          e("span", { className: "artcard__label" }, art.title),
          e("span", { className: "artcard__date" }, formatDate(item.date, { month: "long", day: "numeric" }))
        );
      })))
    );
  }

  function ViewScreen({ item, videoState, onBack, onSave, onSaveVideo, onRecolor, onDelete }) {
    const [playKey, setPlayKey] = React.useState(0);
    const art = findArtwork(item.artId);
    return e(Room, { as: "div", className: "screen completion completion--view", wall: findWall(art) },
      e("div", { className: "completion__art" },
        e("div", { className: "print print--framed", "data-picture": art.id }, e(ReplayPrint, { art, fills: item.fills, preview: item.snapshotDataUrl, playKey }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, art.title),
        e("p", null, formatDate(item.date, { year: "numeric", month: "long", day: "numeric" }), " 완성"),
        e(window.ReplayTools, { onReplay: () => setPlayKey((key) => key + 1), onSaveVideo, videoState })
      ),
      e("div", { className: "completion__actions" },
        e(BigButton, { icon: "save", onClick: onSave }, "이미지 저장"),
        e("div", { className: "completion__row" },
          e(BigButton, { onClick: onRecolor, variant: "soft" }, "다시 색칠"),
          e(BigButton, { onClick: onBack, variant: "soft" }, "갤러리로")
        ),
        e(BigButton, { onClick: onDelete, variant: "danger" }, "작품 삭제")
      )
    );
  }

  window.GalleryScreens = { GalleryScreen, ViewScreen };
})();
