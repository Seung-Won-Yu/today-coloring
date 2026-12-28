// 색칠 화면. 표준 모드와 알람·케어 모드가 함께 쓴다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, useWindowSize } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;
  const { ConfirmDialog } = window.Dialogs;
  const { MediumSwitch, ToolTray, ColorBook, ColorSheet, findSet, listSets } = window.ColorTools;
  const { usePanZoom } = window.PanZoom;
  const { Feel } = window;

  const ZOOM_SCALE = 2.2;
  const FOCUS_CELL_SIZE = 72;
  // 남은 칸이 이보다 많으면 전체를 반짝이고, 적으면 한 칸씩 찾아가 확대한다.
  const TOUR_LIMIT = 12;
  const REMAINING_COLOR = "#F2A33A";
  const FIRST_COLOR_INDEX = 2;

  // 이어 칠하면 마지막에 쓰던 색에서, 처음이면 고른 조합이나 도안에 어울리는 조합에서 시작한다.
  function chooseFirstColors(art, fills, startSet) {
    const sets = listSets(art);
    const own = findSet(startSet || art.set, sets);
    const last = fills.length > 0 ? fills[fills.length - 1].color : null;
    if (!last) return { setId: own.id, color: own.colors[FIRST_COLOR_INDEX].c };
    const holds = (set) => set.colors.some((item) => item.c === last);
    const set = holds(own) ? own : sets.find(holds) || own;
    return { setId: set.id, color: last };
  }

  function ToolButton({ icon, label, ...rest }) {
    return e("button", { type: "button", className: "tool-btn", ...rest }, e(Icon, { name: icon, size: 23 }), e("span", null, label));
  }

  // paint     { fills, undoDepth }. 칠한 순서대로 쌓이고, 되돌리기는 마지막 하나를 뺀다.
  // simple    누르면 칠해지기만 하는 쉬운 화면. 끌면 그림이 움직이고 재료는 마카 하나다.
  // calm      색이 번지는 움직임을 끈다.
  function ColoringScreen({ art, paint, startSet, onPaintChange, onExit, onFinish, exitLabel = "목록", artApiRef, medium = "pencil", onMedium, sound = false, onSound, calm = false, simple = false }) {
    const size = useWindowSize();
    const layout = size.width > size.height ? "side" : "bottom";
    const areaRef = React.useRef(null);
    const boxRef = React.useRef(null);
    const ownApiRef = React.useRef(null);
    const apiRef = artApiRef || ownApiRef;
    const tourRef = React.useRef(-1);
    const paintRef = React.useRef(paint);
    const [first] = React.useState(() => chooseFirstColors(art, paint.fills, startSet));
    const [setId, setSetId] = React.useState(first.setId);
    const [selected, setSelected] = React.useState(first.color);
    const [aspect, setAspect] = React.useState(896 / 1200);
    const [progress, setProgress] = React.useState(null);
    const [isMoving, setIsMoving] = React.useState(false);
    const [justDone, setJustDone] = React.useState(false);
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
    const [showsPhoto, setShowsPhoto] = React.useState(false);
    const { fills, undoDepth } = paint;
    const sets = listSets(art);
    const set = findSet(setId, sets);
    const activeMedium = simple ? "marker" : medium;
    paintRef.current = paint;

    const change = (next) => {
      paintRef.current = next;
      onPaintChange(next);
    };
    // 한 번에 여러 칸을 이어 칠하면 화면이 다시 그려지기 전에 다음 칸이 들어온다.
    const addFill = (fill) => {
      const current = paintRef.current;
      change({ fills: [...current.fills, fill], undoDepth: current.undoDepth + 1 });
      if (sound) Feel.fill(set.colors.findIndex((item) => item.c === fill.color));
    };
    const selectColor = (color) => {
      setSelected(color);
      if (sound) Feel.note(set.colors.findIndex((item) => item.c === color));
    };
    const selectSet = (id) => {
      setSetId(id);
      const index = set.colors.findIndex((item) => item.c === selected);
      setSelected(findSet(id, sets).colors[index >= 0 ? index : FIRST_COLOR_INDEX].c);
    };

    const { isZoomed, focus, measure } = usePanZoom({
      areaRef,
      boxRef,
      getBrush: () => !showsPhoto && apiRef.current && apiRef.current.getBrush(),
      paint: { color: selected, medium: activeMedium },
      drags: simple || isMoving ? "pan" : "paint"
    });
    React.useEffect(() => { if (!isZoomed) setIsMoving(false); }, [isZoomed]);
    React.useEffect(() => () => Feel.hush(), []);

    // 마지막 칸을 채운 순간에만 축하한다. 다 칠한 그림을 다시 열었을 때는 조용하다.
    const leftRef = React.useRef(null);
    const handleDraw = (session) => {
      const next = session.getProgress();
      setAspect(session.width / session.height);
      setProgress(next);
      if (leftRef.current > 0 && next.left === 0) {
        setJustDone(true);
        if (sound) Feel.finish();
      } else if (next.left > 0) setJustDone(false);
      leftRef.current = next.left;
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

    const undo = () => change({ fills: fills.slice(0, -1), undoDepth: undoDepth - 1 });
    const reset = () => {
      change({ fills: [], undoDepth: 0 });
      setResetConfirmOpen(false);
    };

    const isDone = Boolean(progress) && progress.left === 0;
    const book = { sets, setId, selected, onSet: selectSet, onSelect: selectColor };
    return e("div", { className: "screen color color--" + layout + (simple ? " color--simple" : "") },
      e("header", { className: "appbar appbar--color" },
        e("button", { type: "button", className: "appbar__back icon-btn", onClick: onExit, "aria-label": exitLabel }, e(Icon, { name: "back", size: 26 })),
        e("h1", { className: "appbar__center-title" }, art.title),
        art.photoSrc && e("button", { type: "button", className: "photo-btn", onClick: () => setShowsPhoto(!showsPhoto), "aria-label": "원래 사진 보기", "aria-pressed": showsPhoto }, e("img", { src: art.photoSrc, alt: "" })),
        onSound && e("button", { type: "button", className: "icon-btn", onClick: () => onSound(!sound), "aria-label": "칠하는 소리", "aria-pressed": sound }, e(Icon, { name: sound ? "sound" : "soundOff", size: 24 })),
        e(BigButton, { className: "appbar__save" + (justDone ? " appbar__save--ready" : ""), onClick: onFinish }, "완성하기"),
        e("div", { className: "color-progress", role: "progressbar", "aria-label": "색칠한 정도", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": progress ? progress.percent : 0 },
          e("span", { style: { transform: `scaleX(${progress ? progress.done / Math.max(1, progress.total) : 0})` } })
        )
      ),
      e("div", { className: "colorbody" },
        e("div", { className: "canvaswrap" + (isZoomed ? " is-zoomed" : "") + (isMoving ? " is-moving" : ""), ref: areaRef },
          e("div", { className: "canvasinner" + (justDone ? " canvasinner--done" : ""), ref: boxRef, style: { "--aspect": aspect } },
            e(CanvasArt, {
              art,
              fills,
              apiRef,
              onDraw: handleDraw,
              brush: { onFill: addFill, onRub: (distance) => { if (sound) Feel.rub(activeMedium, distance); }, isCalm: calm }
            }),
            // 사진을 덮어 두는 동안은 칠해지지 않는다. 누르면 도안으로 돌아온다.
            showsPhoto && e("img", { className: "canvas-photo", src: art.photoSrc, alt: "원래 사진", draggable: "false", onClick: () => setShowsPhoto(false) })
          )
        ),
        e("div", { className: "deck deck--" + layout },
          e("div", { className: "deck__top" },
            !simple && e(MediumSwitch, { medium, color: selected, onMedium }),
            e("div", { className: "deck__tools" },
              e(ToolButton, { icon: "undo", label: "되돌리기", onClick: undo, disabled: undoDepth === 0 }),
              e(ToolButton, {
                icon: isDone ? "check" : "search",
                label: isDone ? "다 칠함" : progress ? "남은 " + progress.left : "남은 칸",
                onClick: findRemaining,
                disabled: !progress || isDone,
                "aria-label": isDone ? "빈칸을 모두 칠했어요" : progress ? `남은 칸 ${progress.left}개 찾기` : "남은 칸 찾기"
              })
            )
          ),
          e(ToolTray, { sets, setId, selected, medium: activeMedium, onSelect: selectColor }),
          e("div", { className: "deck__bottom" },
            layout === "bottom" ? e("button", { type: "button", className: "set-btn", onClick: () => setSheetOpen(true), "aria-haspopup": "dialog", "aria-label": `색 조합 바꾸기, 지금은 ${set.name}` },
              e("span", null, set.name), e(Icon, { name: "chevronUp", size: 18 })
            ) : e("span", { className: "set-btn" }, set.name),
            e("div", { className: "deck__view" },
              isZoomed && !simple && e("button", { type: "button", className: "view-btn" + (isMoving ? " view-btn--on" : ""), "aria-pressed": isMoving, onClick: () => setIsMoving(!isMoving) }, "옮기기"),
              e("button", { type: "button", className: "view-btn", onClick: () => isZoomed ? focus() : focus({ x: 0.5, y: 0.5 }, ZOOM_SCALE) }, isZoomed ? "전체 보기" : "크게 보기"),
              e("button", { type: "button", className: "view-btn", onClick: () => setResetConfirmOpen(true), disabled: fills.length === 0 }, "처음부터")
            )
          ),
          layout === "side" && e(ColorBook, book)
        )
      ),
      sheetOpen && layout === "bottom" && e(ColorSheet, { ...book, onClose: () => setSheetOpen(false) }),
      resetConfirmOpen && e(ConfirmDialog, { title: "처음부터 색칠할까요?", message: "지금 작품의 색칠 기록만 지워져요.", confirmLabel: "초기화", cancelLabel: "계속 색칠", danger: true, onConfirm: reset, onCancel: () => setResetConfirmOpen(false) })
    );
  }

  window.ColoringScreen = ColoringScreen;
})();
