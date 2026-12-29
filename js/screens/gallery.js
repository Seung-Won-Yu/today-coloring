// 내 작품: 칠하는 중인 그림과 완성한 그림, 그리고 완성작 한 장 보기.
(function() {
  const e = React.createElement;
  const { BigButton } = window.UIComponents;
  const { CoverImage, PaintedThumb, PaintedPrint } = window.ArtworkView;
  const { ReplayPrint } = window.Replay;
  const { Shine } = window.Shine;
  const { Tile } = window.Wall;
  const { Stage, ReplayTools, SunlightButton } = window.Finished;
  const { findArtwork } = window;
  // 빈 화면에 부채처럼 펼쳐 놓는 표지
  const EMPTY_COVERS = [1, 2, 0].map((index) => window.ART_BOOKS[index].arts[0]);

  const formatDate = (date, options) => new Date(date).toLocaleDateString("ko-KR", options);

  function Section({ title, count, children }) {
    return e("section", { "aria-label": title }, e("h2", null, title, e("small", null, count)), e("div", { className: "wall" }, children));
  }

  function GalleryScreen({ items, resumeArts, progress, onBack, onKeepSafe, onView, onPick }) {
    const isEmpty = items.length + resumeArts.length === 0;
    return e("div", { className: "screen gallery" },
      e("header", { className: "appbar" }, e("h1", { className: "wordmark" }, "오늘의 색칠")),
      isEmpty ? e("main", { className: "gallery-empty" },
        e("div", { className: "gallery-empty__fan", "aria-hidden": "true" }, EMPTY_COVERS.map((name) => e("span", { key: name }, e(CoverImage, { name })))),
        e("p", null, "칠한 그림이 여기에 모여요"),
        e(BigButton, { onClick: onBack }, "그림 고르기")
      ) : e("main", null,
        window.AppDisplay.isForgetful() && e("p", { className: "gallery__note" }, "사파리는 일주일 동안 열지 않으면 그림을 지울 수 있어요.", e("button", { type: "button", onClick: onKeepSafe }, "그림 지키기")),
        resumeArts.length > 0 && e(Section, { title: "칠하는 중", count: resumeArts.length }, resumeArts.map((art) => e(Tile, { key: art.id, art, entry: progress[art.id], onPick }))),
        items.length > 0 && e(Section, { title: "완성", count: items.length }, items.map((item, index) => {
          const art = findArtwork(item.artId);
          // 가장 최근에 완성한 그림을 크게 건다. 작은 그림은 크게 걸면 흐려서 다시 그린다.
          const isBig = index === 0;
          return e(Tile, { key: item.id, art, size: isBig ? "big" : "", state: formatDate(item.date, { month: "long", day: "numeric" }), onPick: () => onView(item) }, isBig
            ? e(PaintedPrint, { art, fills: item.fills, finish: item.finish, preview: item.snapshotDataUrl })
            : e(PaintedThumb, { art, fills: item.fills, finish: item.finish, src: item.snapshotDataUrl }));
        }))
      )
    );
  }

  function ViewScreen({ item, videoState, onFinishChange, onSunlight, onBack, onSave, onSaveVideo, onRecolor, onDelete }) {
    const [playKey, setPlayKey] = React.useState(0);
    const art = findArtwork(item.artId);
    return e(Stage, { fills: item.fills },
      e("div", { className: "completion__art" },
        e("div", { className: "print", "data-picture": art.id }, e(ReplayPrint, { art, fills: item.fills, finish: item.finish, preview: item.snapshotDataUrl, playKey }), e(Shine, { art, fills: item.fills }), e(SunlightButton, { fills: item.fills, finish: item.finish, onOpen: onSunlight }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, art.title),
        e("p", null, formatDate(item.date, { year: "numeric", month: "long", day: "numeric" })),
        e(window.FinishPicker, { art, fills: item.fills, finish: item.finish, onChange: onFinishChange }, e(ReplayTools, { onReplay: () => setPlayKey((key) => key + 1), onSaveVideo, videoState }))
      ),
      e("div", { className: "completion__actions" },
        e(BigButton, { icon: "save", onClick: onSave }, "이미지 저장"),
        e("div", { className: "completion__row" },
          e(BigButton, { onClick: onRecolor, variant: "soft" }, "다시 색칠"),
          e(BigButton, { onClick: onBack, variant: "soft" }, "내 작품으로")
        ),
        e(BigButton, { onClick: onDelete, variant: "danger" }, "작품 삭제")
      )
    );
  }

  window.GalleryScreens = { GalleryScreen, ViewScreen };
})();
