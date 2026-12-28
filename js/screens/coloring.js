// 색칠 화면. 표준 모드와 알람·케어 모드가 함께 쓴다.
(function() {
  const e = React.createElement;
  const { Icon, BigButton, useWindowSize } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;
  const { ConfirmDialog } = window.Dialogs;
  const { MediumSwitch, ModeSwitch, ToolTray, NumberTray, ColorBook, ColorSheet, findSet, listSets } = window.ColorTools;
  const { usePanZoom } = window.PanZoom;
  const { ColorGuide, Feel, MethodDialog } = window;

  const ZOOM_SCALE = 2.2;
  const FOCUS_CELL_SIZE = 72;
  // 남은 칸이 이보다 많으면 전체를 반짝이고, 적으면 한 칸씩 찾아가 확대한다.
  const TOUR_LIMIT = 12;
  const REMAINING_COLOR = "#F2A33A";
  const FIRST_COLOR_INDEX = 2;
  // 한 번호를 다 칠한 뒤 다음 번호로 넘어가기까지. 마지막 칸이 번지는 모습을 보고 넘어간다.
  const NEXT_NUMBER_DELAY = 520;
  // 칠한 기록의 v (paint.js). 명암은 새로 시작한 그림에만 넣어, 예전에 칠하던 그림의 느낌이 중간에 바뀌지 않게 한다.
  const LOOKS = { flat: 2, shaded: 3 };

  // 이어 칠하면 마지막에 쓰던 색에서, 처음이면 도안에 어울리는 조합에서 시작한다.
  function chooseFirstColors(art, fills) {
    const sets = listSets(art);
    const own = findSet(art.set, sets);
    const last = fills.length > 0 ? fills[fills.length - 1].color : null;
    if (!last) return { setId: own.id, color: own.colors[FIRST_COLOR_INDEX].c };
    const holds = (set) => set.colors.some((item) => item.c === last);
    const set = holds(own) ? own : sets.find(holds) || own;
    return { setId: set.id, color: last };
  }

  function ToolButton({ icon, label, ...rest }) {
    return e("button", { type: "button", className: "tool-btn", ...rest }, e(Icon, { name: icon, size: 23 }), e("span", null, label));
  }

  // 넓은 화면의 빈자리: 고른 색의 이름과, 다 칠했을 때의 모습
  function GuideNote({ art, color, number, left }) {
    return e("div", { className: "guide-note" },
      e("p", null, e("strong", null, `${number}번 ${color.name}`), e("span", null, left > 0 ? `${left}칸 남았어요` : "다 칠했어요")),
      e("figure", null,
        e("div", { className: "print" }, e(window.Replay.BloomPrint, { art, medium: "pencil", isStill: true })),
        e("figcaption", null, "다 칠하면 이런 그림이 돼요")
      )
    );
  }

  // 도안에 정해 둔 색을 읽는다. undefined 는 읽는 중, null 은 없음
  function useColorGuide(art, isWanted) {
    const canGuide = isWanted && ColorGuide.canGuide(art);
    const [guide, setGuide] = React.useState(canGuide ? undefined : null);
    React.useEffect(() => {
      if (!canGuide) return;
      let cancelled = false;
      ColorGuide.load(art).catch(() => null).then((loaded) => { if (!cancelled) setGuide(loaded); });
      return () => { cancelled = true; };
    }, [art, canGuide]);
    return guide;
  }

  // paint     { fills, undoDepth }. 칠한 순서대로 쌓이고, 되돌리기는 마지막 하나를 뺀다.
  // simple    누르면 칠해지기만 하는 쉬운 화면. 끌면 그림이 움직이고 재료는 마카 하나다.
  // calm      색이 번지는 움직임을 끈다.
  // guided    번호 따라 칠하기. true, false, 아직 고르지 않았으면 null. onGuided 를 주지 않으면 늘 자유롭게 칠한다.
  // shaded    색연필과 수채에 명암을 넣는다.
  function ColoringScreen({ art, paint, onPaintChange, onExit, onFinish, exitLabel = "목록", artApiRef, medium = "pencil", onMedium, sound = false, onSound, calm = false, simple = false, guided = false, onGuided, shaded = false }) {
    const size = useWindowSize();
    const layout = size.width > size.height ? "side" : "bottom";
    const areaRef = React.useRef(null);
    const boxRef = React.useRef(null);
    const ownApiRef = React.useRef(null);
    const apiRef = artApiRef || ownApiRef;
    const tourRef = React.useRef(-1);
    const paintRef = React.useRef(paint);
    const [first] = React.useState(() => chooseFirstColors(art, paint.fills));
    const [setId, setSetId] = React.useState(first.setId);
    const [selected, setSelected] = React.useState(first.color);
    const [aspect, setAspect] = React.useState(896 / 1200);
    const [paperWidth, setPaperWidth] = React.useState(window.LINE_ART_SIZE.width);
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

    const guide = useColorGuide(art, Boolean(onGuided));
    const isGuided = Boolean(guide) && guided === true;
    const [number, setNumber] = React.useState(1);
    // left[번호] 는 남은 칸 수
    const [remaining, setRemaining] = React.useState([]);
    const left = React.useMemo(() => {
      if (!guide) return [];
      const counts = Array(guide.colors.length + 1).fill(0);
      remaining.forEach((cell) => { counts[guide.numberOf[cell.label]] += 1; });
      return counts;
    }, [guide, remaining]);
    const allows = isGuided ? (label) => guide.numberOf[label] === number : undefined;
    const color = isGuided ? guide.colors[number - 1].c : selected;
    const look = shaded && (fills.length === 0 || fills.some((fill) => fill.v >= LOOKS.shaded)) ? LOOKS.shaded : LOOKS.flat;
    const findNext = (from) => [...left.keys()].slice(1).sort((a, b) => (a <= from) - (b <= from) || a - b).find((other) => left[other] > 0);

    // 칠하다 만 그림을 열면 아직 남은 첫 번호부터 시작한다.
    const [isPlaced, setIsPlaced] = React.useState(false);
    React.useEffect(() => {
      if (!isGuided || isPlaced || !left.some(Boolean)) return;
      setIsPlaced(true);
      setNumber(findNext(0));
    }, [isGuided, left]);
    // 칠해서 끝난 번호만 넘긴다. 다 칠한 번호를 일부러 골랐을 때는 그대로 둔다.
    const hasFilledRef = React.useRef(false);
    React.useEffect(() => {
      if (!isGuided || !hasFilledRef.current || left[number] !== 0) return;
      const next = findNext(number);
      if (!next) return;
      const timer = window.setTimeout(() => {
        hasFilledRef.current = false;
        setNumber(next);
      }, NEXT_NUMBER_DELAY);
      return () => window.clearTimeout(timer);
    }, [isGuided, left, number]);

    const change = (next) => {
      paintRef.current = next;
      onPaintChange(next);
    };
    // 한 번에 여러 칸을 이어 칠하면 화면이 다시 그려지기 전에 다음 칸이 들어온다.
    const addFill = (fill) => {
      const current = paintRef.current;
      hasFilledRef.current = true;
      change({ fills: [...current.fills, fill], undoDepth: current.undoDepth + 1 });
      if (sound) Feel.fill(isGuided ? number % set.colors.length : set.colors.findIndex((item) => item.c === fill.color));
    };
    const selectNumber = (next) => {
      hasFilledRef.current = false;
      setNumber(next);
      if (sound) Feel.note(next % set.colors.length);
    };
    // 다른 번호의 칸을 살짝 누르면 그 번호를 집는다.
    // 쉬운 색칠이거나 지금 번호를 이미 다 칠했으면, 누른 칸을 바로 제 색으로 칠한다.
    const pickNumberAt = (point) => {
      const next = isGuided ? guide.numberOf[apiRef.current.labelAt(Math.floor(point.x), Math.floor(point.y))] : 0;
      if (!next || next === number) return;
      selectNumber(next);
      if (!simple && left[number] > 0) return;
      apiRef.current.getBrush().tap(point, { color: guide.colors[next - 1].c, medium: activeMedium, look, allows: (label) => guide.numberOf[label] === next });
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
      paint: { color, medium: activeMedium, look, allows },
      paperWidth,
      drags: simple || isMoving ? "pan" : "paint",
      onSettle: (view) => { if (apiRef.current) apiRef.current.sharpenLines(view); }
    });
    React.useEffect(() => { if (!isZoomed) setIsMoving(false); }, [isZoomed]);
    React.useEffect(() => () => Feel.hush(), []);

    // 마지막 칸을 채운 순간에만 축하한다. 다 칠한 그림을 다시 열었을 때는 조용하다.
    const leftRef = React.useRef(null);
    const handleDraw = (session) => {
      const next = session.getProgress();
      setAspect(session.width / session.height);
      setPaperWidth(session.width);
      setProgress(next);
      setRemaining(session.getRemainingCells());
      if (leftRef.current > 0 && next.left === 0) {
        setJustDone(true);
        if (sound) Feel.finish();
      } else if (next.left > 0) setJustDone(false);
      leftRef.current = next.left;
    };

    const isReady = Boolean(progress);
    // 첫 획에서 멈칫하지 않도록 종이 결과 명암을 미리 준비해 둔다.
    React.useEffect(() => {
      if (!isReady) return;
      let timer = 0;
      const prepare = () => { if (apiRef.current && apiRef.current.warmUp()) timer = window.setTimeout(prepare, 20); };
      timer = window.setTimeout(prepare, 60);
      return () => window.clearTimeout(timer);
    }, [isReady]);

    const findRemaining = () => {
      const cells = apiRef.current.getRemainingCells(allows);
      if (cells.length === 0) return;
      apiRef.current.flashRemaining(REMAINING_COLOR, allows);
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

    const undo = () => {
      const last = fills[fills.length - 1];
      hasFilledRef.current = false;
      if (isGuided) setNumber(guide.numberOf[apiRef.current.labelAt(last.x, last.y)] || number);
      change({ fills: fills.slice(0, -1), undoDepth: undoDepth - 1 });
    };
    const reset = () => {
      hasFilledRef.current = false;
      if (isGuided) setNumber(1);
      change({ fills: [], undoDepth: 0 });
      setResetConfirmOpen(false);
    };

    const isDone = Boolean(progress) && progress.left === 0;
    const book = { sets, setId, selected, onSet: selectSet, onSelect: selectColor };
    const leftCount = isGuided ? left[number] : progress ? progress.left : 0;
    // 색 정보를 읽는 잠깐 동안 다른 통이 보였다 바뀌지 않게 자리만 비워 둔다.
    const isWaiting = guide === undefined && guided === true;
    const [isMethodClosed, setIsMethodClosed] = React.useState(false);
    const asksMethod = Boolean(guide) && guided === null && fills.length === 0 && !isMethodClosed;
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
              guide: isGuided ? { numberOf: guide.numberOf, number } : null,
              brush: { onFill: addFill, onMiss: pickNumberAt, onRub: (distance) => { if (sound) Feel.rub(activeMedium, distance); }, isCalm: calm }
            }),
            // 사진을 덮어 두는 동안은 칠해지지 않는다. 누르면 도안으로 돌아온다.
            showsPhoto && e("img", { className: "canvas-photo", src: art.photoSrc, alt: "원래 사진", draggable: "false", onClick: () => setShowsPhoto(false) })
          )
        ),
        e("div", { className: "deck deck--" + layout },
          e("div", { className: "deck__top" },
            !simple && e(MediumSwitch, { medium, color, onMedium }),
            e("div", { className: "deck__tools" },
              e(ToolButton, { icon: "undo", label: "되돌리기", onClick: undo, disabled: undoDepth === 0 }),
              e(ToolButton, {
                icon: isDone ? "check" : "search",
                label: isDone ? "다 칠함" : progress ? "남은 " + leftCount : "남은 칸",
                onClick: findRemaining,
                disabled: !progress || leftCount === 0,
                "aria-label": isDone ? "빈칸을 모두 칠했어요" : progress ? `${isGuided ? number + "번 " : ""}남은 칸 ${leftCount}개 찾기` : "남은 칸 찾기"
              })
            )
          ),
          isWaiting ? e("div", { className: "tray" })
            : isGuided ? e(NumberTray, { colors: guide.colors, number, isPlaced, left, medium: activeMedium, onSelect: selectNumber })
            : e(ToolTray, { sets, setId, selected, medium: activeMedium, onSelect: selectColor }),
          e("div", { className: "deck__bottom" },
            e("div", { className: "deck__mode" },
              guide && e(ModeSwitch, { guided: isGuided, onGuided }),
              !isGuided && !isWaiting && layout === "bottom" && e("button", { type: "button", className: "set-btn", onClick: () => setSheetOpen(true), "aria-haspopup": "dialog", "aria-label": `색 조합 바꾸기, 지금은 ${set.name}` },
                guide ? e("span", { className: "set-btn__colors" }, set.colors.map((item) => e("span", { key: item.c, style: { background: item.c } }))) : e("span", null, set.name),
                e(Icon, { name: "chevronUp", size: 18 })
              )
            ),
            e("div", { className: "deck__view" },
              isZoomed && !simple && e("button", { type: "button", className: "view-btn" + (isMoving ? " view-btn--on" : ""), "aria-pressed": isMoving, onClick: () => setIsMoving(!isMoving) }, "옮기기"),
              e("button", { type: "button", className: "view-btn", onClick: () => isZoomed ? focus() : focus({ x: 0.5, y: 0.5 }, ZOOM_SCALE) }, isZoomed ? "전체 보기" : "크게 보기"),
              e("button", { type: "button", className: "view-btn", onClick: () => setResetConfirmOpen(true), disabled: fills.length === 0 }, "처음부터")
            )
          ),
          layout === "side" && !isGuided && !isWaiting && e(ColorBook, book),
          layout === "side" && isGuided && e(GuideNote, { art, color: guide.colors[number - 1], number, left: leftCount })
        )
      ),
      asksMethod && e(MethodDialog, { art, guide, onChoose: onGuided, onClose: () => setIsMethodClosed(true) }),
      sheetOpen && layout === "bottom" && !isGuided && e(ColorSheet, { ...book, onClose: () => setSheetOpen(false) }),
      resetConfirmOpen && e(ConfirmDialog, { title: "처음부터 색칠할까요?", message: "지금 작품의 색칠 기록만 지워져요.", confirmLabel: "초기화", cancelLabel: "계속 색칠", danger: true, onConfirm: reset, onCancel: () => setResetConfirmOpen(false) })
    );
  }

  window.ColoringScreen = ColoringScreen;
})();
