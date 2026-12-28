// 첫 화면과 방법 안내.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { ArtworkImage } = window.ArtworkView;
  const { useDialogKeyboard } = window.Dialogs;

  const GUIDE_STEPS = [
    { kind: "art", title: "그림 고르기", text: "오늘 칠하고 싶은 그림을 천천히 살펴보고 골라요.", points: ["그림을 누르면 바로 색칠 화면으로", "칠하던 그림은 언제든 이어서"] },
    { kind: "palette", title: "색 고르기", text: "아래 팔레트에서 색을 누르면 고른 색이 크게 보여요.", points: ["옆으로 밀면 색이 더 나와요", "이미 칠한 칸도 다른 색으로 바꿀 수 있어요"] },
    { kind: "fill", title: "천천히 색칠", text: "빈칸을 누르면 그 칸이 한 번에 채워져요.", points: ["두 손가락으로 벌려 작은 칸 확대", "‘남은 칸’을 누르면 빈칸을 찾아 줘요"] }
  ];

  function GuidePointer({ kind }) {
    return e("div", { className: "guide-pointer guide-pointer--" + kind, "aria-hidden": "true" },
      e("span", { className: "guide-pointer__halo" }),
      e("span", { className: "guide-pointer__dot" }),
      e("span", { className: "guide-pointer__finger" }, e(Icon, { name: "hand", size: 24, color: "#fff" }))
    );
  }

  function GuideVisual({ kind, art }) {
    if (kind === "palette") {
      return e("div", { className: "guide-visual guide-visual--palette" },
        e("div", { className: "guide-palette-card" },
          e("div", { className: "guide-current-color" }, "고른 색"),
          e("div", { className: "guide-swatches" }, window.PALETTE.slice(0, 8).map((p, index) => e("span", { key: p.c, className: index === 3 ? "is-picked" : "", style: { background: p.c } })))
        ),
        e(GuidePointer, { kind })
      );
    }
    if (kind === "fill") {
      const panda = window.ARTWORKS.find((item) => item.id === "vertical-02");
      return e("div", { className: "guide-visual guide-visual--fill" },
        e("div", { className: "guide-art-card guide-art-card--half" },
          e(ArtworkImage, { art: panda }),
          e("img", { className: "guide-art-card__painted", src: "assets/images/guide/panda-painted.webp?v=1", alt: "", draggable: "false" })
        ),
        e(GuidePointer, { kind })
      );
    }
    return e("div", { className: "guide-visual guide-visual--art" },
      e("div", { className: "guide-art-card" }, e(ArtworkImage, { art })),
      e(GuidePointer, { kind })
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
        e("div", { className: "guide-modal__top" },
          e("button", { type: "button", className: "guide-modal__skip", onClick: onClose }, "닫기")
        ),
        e("div", { className: "guide-carousel", ref: trackRef, onScroll: handleScroll },
          GUIDE_STEPS.map((item, index) => e("section", { className: "guide-slide guide-slide--" + item.kind, key: item.kind, "aria-hidden": index !== step },
            e(GuideVisual, { kind: item.kind, art }),
            e("div", { className: "guide-info-card" },
              e("span", { className: "guide-step-pill" }, index + 1, "단계"),
              e("h2", null, item.title),
              e("p", null, item.text),
              e("div", { className: "guide-short__points" }, item.points.map((point) => e("span", { key: point }, point)))
            )
          ))
        ),
        e("div", { className: "guide-modal__dots" },
          GUIDE_STEPS.map((item, index) => e("button", { key: item.kind, type: "button", className: index === step ? "is-on" : "", onClick: () => showStep(index), "aria-label": item.title, "aria-current": index === step ? "step" : undefined }))
        ),
        e("div", { className: "guide-modal__actions" },
          e("button", { type: "button", className: "guide-modal__prev", onClick: () => showStep(step - 1), disabled: step === 0 }, "이전"),
          e("button", { type: "button", className: "guide-modal__next", onClick: () => step === lastStep ? onClose() : showStep(step + 1) }, step === lastStep ? "시작" : "다음")
        )
      )
    );
  }

  function LobbyScreen({ todayArt, onStart }) {
    const [showGuide, setShowGuide] = React.useState(false);
    const closeGuide = React.useCallback(() => setShowGuide(false), []);
    const sideArts = window.ARTWORKS.filter((art) => art.id !== todayArt.id).slice(0, 2);
    return e("div", { className: "lobby-screen" },
      e("div", { className: "lobby-overlay" },
        e("div", { className: "lobby-copy" },
          e("div", { className: "lobby-brand" },
            e("span", { className: "lobby-brand__mark" }, e(Icon, { name: "fill", size: 22, color: "#fff" })),
            e("span", { className: "lobby-brand__name" }, "오늘의 색칠")
          ),
          e("h1", { className: "lobby-title" }, "한 장 골라 색을 채워요"),
          e("p", { className: "lobby-subtitle" }, "큰 도안을 고르고 천천히 완성해보세요.")
        ),
        e("div", { className: "lobby-showcase", "aria-hidden": "true" },
          e("div", { className: "lobby-showcase__glow" }),
          [todayArt, ...sideArts].map((art, index) => e("div", { key: art.id, className: "lobby-showcase__card lobby-showcase__card--" + index },
            e(ArtworkImage, { art, priority: index === 0 })
          )),
          e("div", { className: "lobby-showcase__badge" },
            e(Icon, { name: "star", size: 16, color: "#fff" }),
            e("span", null, "작품 ", window.ARTWORKS.length, "장")
          )
        ),
        e("div", { className: "lobby-theme-row", "aria-label": "특징" },
          ["큰 도안", "쉬운 색칠", "완성 보관"].map((theme) => e("span", { key: theme }, theme))
        ),
        e("div", { className: "lobby-palette", "aria-hidden": "true" }, window.PALETTE.slice(0, 6).map((p) => e("span", { key: p.c, style: { background: p.c } }))),
        e("div", { className: "lobby-actions" },
          e("button", { type: "button", className: "lobby-start-btn", onClick: onStart }, "그림 고르기"),
          e("button", { type: "button", className: "lobby-guide-btn", onClick: () => setShowGuide(true) }, e(Icon, { name: "pencil", size: 18, color: "#7C695E" }), "방법")
        )
      ),
      showGuide && e(HowToModal, { art: todayArt, onClose: closeGuide })
    );
  }

  window.LobbyScreen = LobbyScreen;
})();
