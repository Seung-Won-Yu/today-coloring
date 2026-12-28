// 색칠 화면. 표준 모드와 알람·케어 모드가 함께 쓴다.
(function() {
  const e = React.createElement;
  const { Icon, isLight, Palette, useWindowSize } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;
  const { ConfirmDialog } = window.Dialogs;
  const { usePanZoom } = window.PanZoom;

  const ZOOM_SCALE = 2.2;
  const FOCUS_CELL_SIZE = 72;
  // 남은 칸이 이보다 많으면 전체를 반짝이고, 적으면 한 칸씩 찾아가 확대한다.
  const TOUR_LIMIT = 12;
  const REMAINING_COLOR = "#F2A33A";

  function ColorToolbelt({ canUndo, isZoomed, progress, onUndo, onReset, onZoom, onFindRemaining }) {
    const isDone = Boolean(progress) && progress.left === 0;
    const renderButton = (icon, label, onClick, disabled = false, extra = {}) => e("button", { type: "button", className: "color-toolbelt__btn", onClick, disabled, ...extra },
      e(Icon, { name: icon, size: 19 }),
      e("span", { className: "color-toolbelt__label" }, label)
    );
    return e("div", { className: "color-toolbelt" },
      renderButton("undo", "되돌리기", onUndo, !canUndo),
      renderButton("reset", "처음부터", onReset, !canUndo && !(progress && progress.done > 0)),
      renderButton(isZoomed ? "zoomOut" : "zoomIn", isZoomed ? "축소하기" : "크게 보기", onZoom),
      renderButton(isDone ? "check" : "search", isDone ? "다 칠함" : progress ? "남은 " + progress.left : "남은 칸", onFindRemaining, !progress || isDone, {
        "aria-label": isDone ? "빈칸을 모두 칠했어요" : progress ? `남은 칸 ${progress.left}개 찾기` : "남은 칸 찾기"
      })
    );
  }

  function getCanvasWidth(layout, size, aspect) {
    if (layout === "side") {
      const usesDesktopStage = size.width >= 1024 && size.height >= 740;
      const heightLimit = usesDesktopStage ? `calc((100dvh - 124px) * ${aspect}), calc(861px * ${aspect})` : `calc((100dvh - 84px) * ${aspect})`;
      return `min(100%, ${heightLimit}, calc(100dvw - var(--color-side-reserved, 320px)), var(--color-canvas-max-side, 920px))`;
    }
    const bottomChrome = size.width >= 521 && size.width <= 1024 ? 295 : size.width >= 768 ? 250 : 268;
    return `min(calc(100dvw - 10px), calc((100dvh - ${bottomChrome}px) * ${aspect}), var(--color-canvas-max-bottom, 680px))`;
  }

  // paint: { fills, undoDepth }. 칠한 순서대로 쌓이고, 되돌리기는 마지막 하나를 뺀다.
  function ColoringScreen({ art, paint, selected, onSelect, onPaintChange, onExit, onFinish, paintFeedback = true, exitLabel = "목록", artApiRef }) {
    const size = useWindowSize();
    const layout = size.width > size.height ? "side" : "bottom";
    const areaRef = React.useRef(null);
    const boxRef = React.useRef(null);
    const ownApiRef = React.useRef(null);
    const apiRef = artApiRef || ownApiRef;
    const tourRef = React.useRef(-1);
    const [aspect, setAspect] = React.useState(896 / 1200);
    const [progress, setProgress] = React.useState(null);
    const [pulse, setPulse] = React.useState(null);
    const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
    const { fills, undoDepth } = paint;

    const handleTap = (clientX, clientY) => {
      const target = apiRef.current && apiRef.current.findFill(clientX, clientY, selected);
      if (!target) return;
      onPaintChange({ fills: [...fills, { x: target.x, y: target.y, color: selected, v: 2 }], undoDepth: undoDepth + 1 });
      if (paintFeedback) setPulse({ id: Date.now(), x: target.x, y: target.y });
    };
    const { isZoomed, focus, measure } = usePanZoom({ areaRef, boxRef, onTap: handleTap });

    const handleDraw = (session) => {
      setAspect(session.width / session.height);
      setProgress(session.getProgress());
    };

    const findRemaining = () => {
      const cells = apiRef.current.getRemainingCells();
      if (cells.length === 0) return;
      apiRef.current.flashRemaining(REMAINING_COLOR);
      if (cells.length > TOUR_LIMIT) {
        focus();
        return;
      }
      // 방금 보여 준 칸 다음부터 차례로 돈다. 그 사이 칠한 칸은 목록에서 빠져 있다.
      const position = cells.findIndex((cell) => cell.label === tourRef.current);
      const cell = cells[(position + 1) % cells.length];
      tourRef.current = cell.label;
      const { box } = measure();
      const { width, height } = boxRef.current.querySelector("canvas");
      const shown = Math.max((cell.maxX - cell.minX) / width * box.width, (cell.maxY - cell.minY) / height * box.height);
      const scale = shown >= FOCUS_CELL_SIZE ? 1 : FOCUS_CELL_SIZE / Math.max(1, shown);
      focus({ x: (cell.minX + cell.maxX) / 2 / width, y: (cell.minY + cell.maxY) / 2 / height }, scale);
    };

    const undo = () => onPaintChange({ fills: fills.slice(0, -1), undoDepth: undoDepth - 1 });
    const reset = () => {
      onPaintChange({ fills: [], undoDepth: 0 });
      setResetConfirmOpen(false);
    };

    const selectedColor = window.PALETTE.find((p) => p.c === selected);
    const selectedName = selectedColor ? selectedColor.name : "";
    const inkColor = isLight(selected) ? "#4A4036" : "#fff";
    const canvas = boxRef.current && boxRef.current.querySelector("canvas");
    return e("div", { className: "screen color color--" + layout },
      e("header", { className: "appbar appbar--color" },
        e("button", { type: "button", className: "appbar__back", onClick: onExit, "aria-label": exitLabel },
          e(Icon, { name: "back", size: 28 }),
          e("span", { className: "hide-narrow" }, exitLabel)
        ),
        e("div", { className: "appbar__center-txt appbar__center-title" }, art.title),
        e("div", { className: "appbar__tools appbar__tools--color" },
          e("button", { type: "button", className: "appbar__save", onClick: onFinish },
            e(Icon, { name: "check", size: 19 }),
            e("span", null, "완성하기")
          )
        ),
        e("div", { className: "color-progress", role: "progressbar", "aria-label": "색칠한 정도", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": progress ? progress.percent : 0 },
          e("span", { style: { transform: `scaleX(${progress ? progress.done / Math.max(1, progress.total) : 0})` } })
        )
      ),
      e("div", { className: "colorbody" },
        e("div", { className: "canvaswrap" + (isZoomed ? " is-zoomed" : ""), ref: areaRef },
          e("div", { className: "canvasinner", ref: boxRef, style: { width: getCanvasWidth(layout, size, aspect), aspectRatio: aspect } },
            e(CanvasArt, { art, fills, apiRef, onDraw: handleDraw }),
            pulse && canvas && e("span", {
              key: pulse.id,
              className: "paint-feedback",
              style: { left: pulse.x / canvas.width * 100 + "%", top: pulse.y / canvas.height * 100 + "%" },
              onAnimationEnd: () => setPulse(null)
            })
          )
        ),
        e("div", { className: "palettezone palettezone--" + layout },
          e("div", { className: "color-controls" },
            e("div", { className: "curcolor", role: "status", "aria-label": "선택한 색 " + selectedName, style: { background: selected, borderColor: isLight(selected) ? "rgba(74,64,54,.3)" : "transparent" } },
              e("span", { className: "curcolor__brush", "aria-hidden": "true" }, e(Icon, { name: "brush", size: 18, color: inkColor })),
              e("span", { className: "curcolor__name", style: { color: inkColor } }, selectedName)
            ),
            e(ColorToolbelt, {
              canUndo: undoDepth > 0,
              isZoomed,
              progress,
              onUndo: undo,
              onReset: () => setResetConfirmOpen(true),
              onZoom: () => isZoomed ? focus() : focus({ x: 0.5, y: 0.5 }, ZOOM_SCALE),
              onFindRemaining: findRemaining
            })
          ),
          e(Palette, { selected, onSelect, layout })
        )
      ),
      resetConfirmOpen && e(ConfirmDialog, { title: "처음부터 색칠할까요?", message: "지금 작품의 색칠 기록만 지워져요.", confirmLabel: "초기화", cancelLabel: "계속 색칠", danger: true, icon: "reset", onConfirm: reset, onCancel: () => setResetConfirmOpen(false) })
    );
  }

  window.ColoringScreen = ColoringScreen;
})();
