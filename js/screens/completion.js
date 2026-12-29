// 완성 화면. 칸이 남아도 언제든 마칠 수 있다. 칠한 과정을 한 번 되돌려 보여 준다. 그림 뒤로는 그 그림에 쓴 색이 은은하게 번진다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton } = window.UIComponents;
  const { ReplayPrint, getReplayTime, prefersCalm } = window.Replay;
  const { Shine } = window.Shine;
  // 다시 그려지는 그림이 끝나고 빛이 지나갈 때까지
  const SHINE_REST = 700;

  const VIDEO_LABELS = { idle: "영상 저장", making: "만드는 중", ready: "영상 공유" };
  const GLOW_SPOTS = ["34% 30%", "12% 78%", "62% 88%"];

  // 가장 많이 쓴 색 셋이 화면 뒤에서 비치는 빛이 된다.
  function mixGlow(fills) {
    const counts = new Map();
    fills.forEach(({ color, m }) => { if (m !== "erase" && m !== "blend") counts.set(color, (counts.get(color) || 0) + 1); });
    const colors = [...counts].sort((a, b) => b[1] - a[1]).slice(0, GLOW_SPOTS.length).map(([color]) => color);
    return colors.map((color, index) => `radial-gradient(60vmax 60vmax at ${GLOW_SPOTS[index]}, ${color}, transparent 70%)`).join(", ") || "none";
  }

  function Stage({ fills, children, ...rest }) {
    const glow = React.useMemo(() => mixGlow(fills), [fills]);
    return e("main", { className: "screen completion", ...rest }, e("span", { className: "completion__glow", "aria-hidden": "true", style: { backgroundImage: glow } }), children);
  }

  function ReplayTools({ onReplay, onSaveVideo, videoState }) {
    return e(React.Fragment, null,
      e("button", { type: "button", className: "view-btn", onClick: onReplay }, e(Icon, { name: "replay", size: 20 }), "다시 보기"),
      onSaveVideo && window.SaveImage.canSaveVideo() && e("button", { type: "button", className: "view-btn", onClick: onSaveVideo, disabled: videoState === "making" },
        e(Icon, { name: "film", size: 20 }), VIDEO_LABELS[videoState])
    );
  }

  // 유리로 칠한 그림에만 붙는 단추. 그림 위에 얹어, 화풍을 바꿔도 화면이 밀리지 않는다.
  function SunlightButton({ fills, finish, onOpen }) {
    return window.Sunlight.canShine(fills, finish) && e("button", { type: "button", className: "chip print__sunlight", onClick: onOpen }, e(Icon, { name: "sun", size: 18 }), "빛에 비추기");
  }

  // percent 는 완성을 누른 순간 칠한 정도
  function CompletionScreen({ art, fills, percent, finish, onFinishChange, onSunlight, saved, calm, videoState, onSave, onSaveVideo, onKeep, onNew, onBack, onGallery }) {
    const [playKey, setPlayKey] = React.useState(() => calm || prefersCalm() ? 0 : 1);
    return e(Stage, { fills },
      e("div", { className: "completion__art" },
        e("div", { className: "print", "data-picture": art.id }, e(ReplayPrint, { art, fills, finish, playKey }), e(Shine, { art, fills, delay: playKey === 1 ? getReplayTime(fills.length) + SHINE_REST : 0 }), e(SunlightButton, { fills, finish, onOpen: onSunlight }))
      ),
      e("div", { className: "completion__copy" },
        e("h1", { className: "completion__title" }, art.title),
        e("p", null, saved ? "내 작품에 담았어요" : percent === 100 ? "다 칠했어요" : percent ? `${percent}% 칠했어요` : "조금 칠했어요"),
        e(window.FinishPicker, { art, fills, finish, onChange: onFinishChange }, e(ReplayTools, { onReplay: () => setPlayKey((key) => key + 1), onSaveVideo, videoState }))
      ),
      e("div", { className: "completion__actions" },
        saved ? e(BigButton, { icon: "save", onClick: onSave }, "이미지 저장") : e(BigButton, { icon: "frame", onClick: onKeep }, "내 작품에 담기"),
        e("div", { className: "completion__row" },
          saved ? e(BigButton, { onClick: onNew, variant: "soft" }, "다음 그림") : e(BigButton, { onClick: onSave, variant: "soft" }, "이미지 저장"),
          e(BigButton, { onClick: onBack, variant: "soft" }, "더 칠하기")
        ),
        // 담은 뒤에도 단추 수가 같아서 그림이 제자리에 있다.
        saved ? e(BigButton, { onClick: onGallery, variant: "ghost" }, "내 작품 보기") : e(BigButton, { onClick: onNew, variant: "ghost" }, "담지 않고 다음 그림")
      )
    );
  }

  window.CompletionScreen = CompletionScreen;
  window.Finished = { Stage, ReplayTools, SunlightButton };
})();
