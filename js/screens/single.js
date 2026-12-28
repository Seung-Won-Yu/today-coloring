// 알람·케어 모드의 첫 안내와 완성 화면
(function() {
  const e = React.createElement;
  const { BigButton } = window.UIComponents;
  const { ArtworkImage, CanvasArt } = window.ArtworkView;

  function SingleIntro({ art, modeConfig, onStart }) {
    return e("main", { className: "screen completion single-intro" },
      e("div", { className: "completion__art" },
        e("div", { className: "print" }, e(ArtworkImage, { art, sizes: "(min-width: 900px) 480px, 66vw", priority: true }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, modeConfig.introTitle),
        e("p", null, "오늘의 도안은 ", e("strong", null, art.title), "입니다. ", modeConfig.introText),
        e("ol", { className: "single-steps" },
          e("li", null, "원하는 색을 고르세요"),
          e("li", null, "그림을 눌러 색칠하세요"),
          e("li", null, "완성하면 저장하거나 돌아갈 수 있어요")
        )
      ),
      e("div", { className: "completion__actions" },
        e(BigButton, { className: "single-intro__start", onClick: onStart }, modeConfig.startLabel)
      )
    );
  }

  function SingleCompletion({ art, fills, saved, remainingSeconds, returning, onSave, onMore, onReturn, onTimerInteract }) {
    const handlePointerDown = (event) => {
      if (!event.target.closest("[data-immediate-return='true']")) onTimerInteract();
    };
    return e("main", { className: "screen completion single-completion", onPointerDownCapture: handlePointerDown },
      e("div", { className: "completion__art" },
        e("div", { className: "print print--framed print--framing" }, e(CanvasArt, { art, fills }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, saved ? "작품을 저장했어요" : "작품이 완성됐어요"),
        e("p", null, "완성한 그림을 확인하고 저장하거나 더 칠할 수 있어요.")
      ),
      e("div", { className: "completion__actions" },
        e(BigButton, { className: "single-completion__primary", icon: "save", onClick: onSave, disabled: returning }, "핸드폰에 저장"),
        e("div", { className: "completion__row" },
          e(BigButton, { className: "single-completion__secondary", variant: "soft", onClick: onMore, disabled: returning }, "더 칠하기"),
          e(BigButton, { className: "single-completion__secondary", variant: "soft", onClick: onReturn, disabled: returning, "data-immediate-return": "true" }, "지금 돌아가기")
        ),
        e("p", { className: "single-completion__timer" }, returning ? "" : remainingSeconds + "초 후 자동으로 세션이 종료됩니다")
      )
    );
  }

  window.SingleScreens = { SingleIntro, SingleCompletion };
})();
