// 표준 모드의 완성 화면.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, Confetti } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;

  function CompletionScreen({ art, fills, saved, onSave, onKeep, onNew, onBack }) {
    return e("div", { className: "screen completion" },
      e(Confetti),
      e("div", { className: "completion__inner" },
        e("div", { className: "completion__header" },
          e("p", { className: "completion__eyebrow" }, e(Icon, { name: saved ? "check" : "star", size: 20, color: "var(--ok)" }), saved ? " 보관 완료" : " 완성"),
          e("h2", { className: "completion__title" }, saved ? "갤러리에 담았어요" : "작품이 완성됐어요"),
          e("p", { className: "completion__sub" }, saved ? "이미지로 저장하거나 다음 작품을 골라보세요." : "보관하거나 이미지로 저장할 수 있어요."),
          e("div", { className: "completion__certificate", "aria-label": "완성 작품 정보" },
            e("span", null, saved ? "보관 작품" : "완성 작품"),
            e("strong", null, art.title),
            e("small", null, fills.length, "번의 색칠 기록")
          )
        ),
        e("div", { className: "completion__art-stage" },
          e("div", { className: "completion__frame completion__frame--magic" }, e(CanvasArt, { art, fills }))
        ),
        e("div", { className: "completion__actions" },
          e("div", { className: "completion__btns" },
            saved ? e(BigButton, { icon: "save", onClick: onSave }, "이미지 저장") : e(BigButton, { icon: "check", onClick: onKeep }, "갤러리에 보관"),
            saved ? e("div", { className: "completion__row" },
              e(BigButton, { icon: "star", onClick: onNew, variant: "soft" }, "새 작품"),
              e(BigButton, { onClick: onBack, variant: "ghost" }, "더 칠하기")
            ) : e("div", { className: "completion__row" },
              e(BigButton, { icon: "save", onClick: onSave, variant: "soft" }, "이미지 저장"),
              e(BigButton, { icon: "plus", onClick: onNew, variant: "ghost" }, "새 작품")
            ),
            !saved && e("button", { className: "completion__textbtn", type: "button", onClick: onBack }, "더 칠하기")
          )
        )
      )
    );
  }

  window.CompletionScreen = CompletionScreen;
})();
