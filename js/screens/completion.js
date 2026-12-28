// 표준 모드의 완성 화면.
(function() {
  const e = React.createElement;
  const { BigButton } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;

  function CompletionScreen({ art, fills, saved, onSave, onKeep, onNew, onBack }) {
    return e("div", { className: "screen completion" },
      e("div", { className: "completion__art" },
        e("div", { className: "print print--framed print--framing" }, e(CanvasArt, { art, fills }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, saved ? "갤러리에 담았어요" : "작품이 완성됐어요"),
        e("p", null, saved ? "이미지로 저장하거나 다음 작품을 골라보세요." : "보관하거나 이미지로 저장할 수 있어요.")
      ),
      e("div", { className: "completion__actions" },
        saved ? e(BigButton, { icon: "save", onClick: onSave }, "이미지 저장") : e(BigButton, { icon: "frame", onClick: onKeep }, "갤러리에 보관"),
        e("div", { className: "completion__row" },
          saved ? e(BigButton, { onClick: onNew, variant: "soft" }, "새 작품") : e(BigButton, { onClick: onSave, variant: "soft" }, "이미지 저장"),
          e(BigButton, { onClick: onBack, variant: "soft" }, "더 칠하기")
        ),
        !saved && e(BigButton, { onClick: onNew, variant: "ghost" }, "새 작품 고르기")
      )
    );
  }

  window.CompletionScreen = CompletionScreen;
})();
