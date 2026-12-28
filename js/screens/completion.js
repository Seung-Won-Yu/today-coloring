// 표준 모드의 완성 화면. 칠한 과정을 한 번 되돌려 보여 준 뒤 액자에 넣는다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, Room } = window.UIComponents;
  const { ReplayPrint, prefersCalm } = window.Replay;

  const VIDEO_LABELS = { idle: "영상 저장", making: "영상 만드는 중", ready: "영상 내보내기" };

  function ReplayTools({ onReplay, onSaveVideo, videoState }) {
    return e("div", { className: "replay-tools" },
      e("button", { type: "button", className: "view-btn", onClick: onReplay }, e(Icon, { name: "replay", size: 20 }), "과정 다시 보기"),
      onSaveVideo && window.SaveImage.canSaveVideo() && e("button", { type: "button", className: "view-btn", onClick: onSaveVideo, disabled: videoState === "making" },
        e(Icon, { name: "film", size: 20 }), VIDEO_LABELS[videoState])
    );
  }

  function CompletionScreen({ art, fills, saved, calm, videoState, onSave, onSaveVideo, onKeep, onNew, onBack }) {
    const [playKey, setPlayKey] = React.useState(() => calm || prefersCalm() ? 0 : 1);
    return e(Room, { as: "div", className: "screen completion", wall: window.ColorTools.findWall(art) },
      e("div", { className: "completion__art" },
        e("div", { className: "print print--framed print--framing", "data-picture": art.id }, e(ReplayPrint, { art, fills, playKey }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, saved ? "갤러리에 담았어요" : "작품이 완성됐어요"),
        e("p", null, saved ? "이미지로 저장하거나 다음 작품을 골라보세요." : "보관하거나 이미지로 저장할 수 있어요."),
        e(ReplayTools, { onReplay: () => setPlayKey((key) => key + 1), onSaveVideo, videoState })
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
  window.ReplayTools = ReplayTools;
})();
