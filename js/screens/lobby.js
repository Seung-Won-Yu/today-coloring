// 첫 화면과 방법 안내.
(function() {
  const e = React.createElement;
  const { Icon, BigButton } = window.UIComponents;
  const { ArtworkImage, PaintedPrint } = window.ArtworkView;
  const { useDialogKeyboard } = window.Dialogs;

  const GUIDE_STEPS = [
    { kind: "art", title: "그림 고르기", text: "오늘 칠하고 싶은 그림을 천천히 살펴보고 골라요.", points: ["그림을 누르면 바로 색칠 화면으로", "칠하던 그림은 언제든 이어서"] },
    { kind: "palette", title: "색 고르기", text: "아래 팔레트에서 색을 누르면 고른 색이 크게 보여요.", points: ["옆으로 밀면 색이 더 나와요", "이미 칠한 칸도 다른 색으로 바꿀 수 있어요"] },
    { kind: "fill", title: "천천히 색칠", text: "빈칸을 누르면 그 칸이 한 번에 채워져요.", points: ["두 손가락으로 벌려 작은 칸 확대", "‘남은 칸’을 누르면 빈칸을 찾아 줘요"] }
  ];

  const GUIDE_IMAGE_SIZES = "(min-width: 700px) 280px, 46vw";

  function GuidePointer({ kind }) {
    return e("span", { className: "guide-pointer guide-pointer--" + kind, "aria-hidden": "true" });
  }

  function GuideVisual({ kind, art }) {
    if (kind === "palette") {
      return e("div", { className: "guide-visual guide-visual--palette", "aria-hidden": "true" },
        e("div", { className: "guide-swatches" }, window.PALETTE.slice(0, 12).map((p, index) => e("span", { key: p.c, className: index === 6 ? "is-picked" : "", style: { background: p.c } }, index === 6 && e(GuidePointer, { kind }))))
      );
    }
    if (kind === "fill") {
      const panda = window.ARTWORKS.find((item) => item.id === "vertical-02");
      return e("div", { className: "guide-visual guide-visual--fill", "aria-hidden": "true" },
        e("div", { className: "guide-print" },
          e(ArtworkImage, { art: panda, sizes: GUIDE_IMAGE_SIZES }),
          e("img", { className: "guide-print__painted", src: "assets/images/guide/panda-painted.webp?v=2", alt: "", draggable: "false" }),
          e(GuidePointer, { kind })
        )
      );
    }
    return e("div", { className: "guide-visual guide-visual--art", "aria-hidden": "true" },
      e("div", { className: "guide-print" },
        e(ArtworkImage, { art, sizes: GUIDE_IMAGE_SIZES }),
        e(GuidePointer, { kind })
      )
    );
  }

  function HowToModal({ art, onClose }) {
    const dialogRef = React.useRef(null);
    const trackRef = React.useRef(null);
    const [step, setStep] = React.useState(0);
    const lastStep = GUIDE_STEPS.length - 1;
    useDialogKeyboard(dialogRef, onClose);

    const showStep = (index) => {
      const track = trackRef.current;
      track.scrollTo({ left: track.clientWidth * index, behavior: "smooth" });
    };
    const handleScroll = () => {
      const track = trackRef.current;
      setStep(Math.max(0, Math.min(lastStep, Math.round(track.scrollLeft / Math.max(1, track.clientWidth)))));
    };
    return e("div", { className: "guide-modal guide-modal--howto", onClick: onClose },
      e("div", { ref: dialogRef, tabIndex: -1, className: "guide-modal__content", role: "dialog", "aria-modal": "true", "aria-label": "색칠 방법", onClick: (event) => event.stopPropagation() },
        e("button", { type: "button", className: "guide-modal__skip icon-btn", onClick: onClose, "aria-label": "닫기" }, e(Icon, { name: "close", size: 24 })),
        e("div", { className: "guide-carousel", ref: trackRef, onScroll: handleScroll },
          GUIDE_STEPS.map((item, index) => e("section", { className: "guide-slide", key: item.kind, "aria-hidden": index !== step },
            e(GuideVisual, { kind: item.kind, art }),
            e("div", { className: "guide-copy" },
              e("h2", null, `${index + 1}. ${item.title}`),
              e("p", null, item.text),
              e("ul", null, item.points.map((point) => e("li", { key: point }, point)))
            )
          ))
        ),
        e("div", { className: "guide-modal__dots", "aria-hidden": "true" },
          GUIDE_STEPS.map((item, index) => e("span", { key: item.kind, className: index === step ? "is-on" : "" }))
        ),
        e("div", { className: "guide-modal__actions" },
          e(BigButton, { className: "guide-modal__prev", variant: "ghost", onClick: () => showStep(step - 1), disabled: step === 0 }, "이전"),
          e(BigButton, { className: "guide-modal__next", onClick: () => step === lastStep ? onClose() : showStep(step + 1) }, step === lastStep ? "시작" : "다음")
        )
      )
    );
  }

  // 오늘의 도안(칠하던 그림이 있으면 그 그림)을 벽에 걸린 한 장처럼 크게 보여 준다.
  function LobbyScreen({ art, entry, onStart }) {
    const [showGuide, setShowGuide] = React.useState(false);
    const closeGuide = React.useCallback(() => setShowGuide(false), []);
    return e("div", { className: "screen lobby-screen" },
      e("header", { className: "lobby-top" },
        e("span", { className: "wordmark" }, "오늘의 색칠"),
        e("button", { type: "button", className: "lobby-guide-btn text-btn", onClick: () => setShowGuide(true) }, "방법")
      ),
      e("figure", { className: "lobby-print" },
        e("div", { className: "print" }, entry
          ? e(PaintedPrint, { art, fills: entry.fills, preview: window.AppStorage.loadThumb(art.id, entry.fills) })
          : e(ArtworkImage, { art, sizes: "(min-width: 900px) 520px, 74vw", priority: true })),
        e("figcaption", null, e("strong", null, art.title), e("span", null, entry ? "칠하던 그림" : "오늘의 도안"))
      ),
      e("div", { className: "lobby-copy" },
        e("h1", null, "한 장 골라 색을 채워요"),
        e("p", null, "큰 도안을 고르고 천천히 완성해보세요."),
        e(BigButton, { className: "lobby-start-btn", onClick: onStart }, "그림 고르기")
      ),
      showGuide && e(HowToModal, { art, onClose: closeGuide })
    );
  }

  window.LobbyScreen = LobbyScreen;
})();
