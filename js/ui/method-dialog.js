// 도안을 처음 열 때 한 번 묻는 창: 번호 따라 칠할지, 자유롭게 칠할지.
(function() {
  const e = React.createElement;
  const { useDialogKeyboard } = window.Dialogs;
  const { CanvasArt } = window.ArtworkView;
  const { Tool, findSet, listSets } = window.ColorTools;
  // 견본 그림의 폭. 칸이 큰 도안은 작게 놓아 번호가 여러 개 보이게 한다.
  const SAMPLE_WIDTH = { easy: 290, other: 448 };
  const NO_FILLS = [];

  function Choice({ title, text, onClick, children }) {
    return e("button", { type: "button", className: "method", onClick },
      e("span", { className: "method__picture", "aria-hidden": "true" }, children),
      e("strong", null, title),
      e("span", { className: "method__text" }, text)
    );
  }

  function MethodDialog({ art, guide, onChoose, onClose }) {
    const dialogRef = React.useRef(null);
    const [fills, setFills] = React.useState(NO_FILLS);
    useDialogKeyboard(dialogRef, onClose);
    React.useEffect(() => {
      window.ArtworkAssets.loadPaintPage(art).then((page) => {
        // 왼쪽은 칠한 모습, 오른쪽은 아직 번호가 남은 모습
        setFills(window.ColorGuide.paintAll(page, guide, "pencil").flat().filter((fill) => fill.x < page.width / 2));
      }).catch(() => {});
    }, [art, guide]);
    const sampleWidth = SAMPLE_WIDTH[art.difficulty] || SAMPLE_WIDTH.other;
    const colors = findSet(art.set, listSets(art)).colors.slice(1, 6);
    return e("div", { className: "dialog-layer dialog-layer--method", role: "presentation", onClick: onClose },
      e("section", { ref: dialogRef, tabIndex: -1, className: "dialog method-sheet", role: "dialog", "aria-modal": "true", "aria-label": "어떻게 칠할까요?", onClick: (event) => event.stopPropagation() },
        e("h2", null, "어떻게 칠할까요?"),
        e("div", { className: "method-sheet__choices" },
          e(Choice, { title: "번호 따라", text: "번호에 맞춰 칠하면 어울리는 색으로 완성돼요", onClick: () => onChoose(true) },
            e("span", { className: "method__art", style: { width: sampleWidth, "--unit": sampleWidth / window.LINE_ART_SIZE.width } }, e(CanvasArt, { art, fills, guide: { ...guide, number: 0 } }))
          ),
          e(Choice, { title: "자유롭게", text: "마음에 드는 색으로 아무 칸이나 칠해요", onClick: () => onChoose(false) },
            e("span", { className: "method__tools" }, colors.map((item) => e("span", { key: item.c, className: "tool" }, e(Tool, { medium: "pencil", color: item.c }))))
          )
        ),
        e("p", null, "칠하다가 언제든 바꿀 수 있어요.")
      )
    );
  }

  window.MethodDialog = MethodDialog;
})();
