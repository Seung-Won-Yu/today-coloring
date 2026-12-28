// 첫 화면과 방법 안내.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, Room } = window.UIComponents;
  const { ArtworkImage } = window.ArtworkView;
  const { BloomPrint } = window.Replay;
  const { useDialogKeyboard } = window.Dialogs;

  const GUIDE_STEPS = [
    { kind: "art", title: "그림 고르기", text: "분류와 난이도로 마음에 드는 도안을 찾아요.", points: ["그림을 누르면 바로 색칠 화면으로", "칠하던 그림은 언제든 이어서"] },
    { kind: "palette", title: "색 고르기", text: "번호를 따라가면 어울리는 색으로 완성돼요.", points: ["고른 번호의 칸만 칠해져서 틀릴 일이 없어요", "'자유'로 바꾸면 마음에 드는 색으로 칠해요"] },
    { kind: "fill", title: "쓱쓱 색칠", text: "문지르면 색이 차올라요. 선 밖으로는 나가지 않아요.", points: ["톡 눌러도 한 칸이 채워져요", "작은 칸은 두 손가락으로 벌려 확대해요"] }
  ];

  const GUIDE_IMAGE_SIZES = "(min-width: 700px) 280px, 46vw";

  function GuidePointer({ kind }) {
    return e("span", { className: "guide-pointer guide-pointer--" + kind, "aria-hidden": "true" });
  }

  function GuideVisual({ kind, art, isShown }) {
    if (kind === "palette") {
      return e("div", { className: "guide-visual guide-visual--palette", "aria-hidden": "true" },
        e("div", { className: "tray guide-tray" }, window.ColorTools.findSet(art.set).colors.map((item, index) => e("span", { key: item.c, className: "tool" + (index === 2 ? " tool--on" : "") }, e(window.ColorTools.Tool, { medium: "pencil", color: item.c }))))
      );
    }
    if (kind === "fill") {
      return e("div", { className: "guide-visual guide-visual--fill", "aria-hidden": "true" },
        e("div", { className: "guide-print" }, isShown && e(BloomPrint, { art, medium: "pencil" }))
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
            e(GuideVisual, { kind: item.kind, art, isShown: index === step }),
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

  // 도안 한 장이 눈앞에서 저절로 칠해진다. 설명보다 먼저 무엇을 하는 앱인지 보여 준다.
  function LobbyScreen({ art, medium, onStart }) {
    const [showGuide, setShowGuide] = React.useState(false);
    const closeGuide = React.useCallback(() => setShowGuide(false), []);
    return e(React.Fragment, null,
      e(Room, { as: "div", className: "screen lobby-screen", wall: window.ColorTools.findWall(art) },
        e("header", { className: "lobby-top" },
          e("span", { className: "wordmark" }, "오늘의 색칠"),
          e("button", { type: "button", className: "lobby-guide-btn text-btn", onClick: () => setShowGuide(true) }, "방법")
        ),
        e("figure", { className: "lobby-print" },
          e("div", { className: "print" }, e(BloomPrint, { art, medium })),
          e("figcaption", null, e("strong", null, art.title), e("span", null, art.category))
        ),
        e("div", { className: "lobby-copy" },
          e("h1", null, "쓱쓱 문지르면 그림이 완성돼요"),
          e("p", null, `번호를 따라가도, 마음대로 칠해도 좋아요. 도안 ${window.ARTWORKS.length}장에 내\u00a0사진도 도안이 돼요.`),
          e(BigButton, { className: "lobby-start-btn", onClick: onStart }, "그림 고르기")
        )
      ),
      showGuide && e(HowToModal, { art, onClose: closeGuide })
    );
  }

  window.LobbyScreen = LobbyScreen;
  window.HowToModal = HowToModal;
})();
