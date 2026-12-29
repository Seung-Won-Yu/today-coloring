// 색칠 화면
//   넓은 화면  왼쪽 도구 줄, 가운데 그림, 오른쪽 색과 재료
//   좁은 화면  위에 그림, 아래 도구판(재료, 색, 도구)
(function() {
  const e = React.createElement;
  const { Icon, BigButton, useWindowSize } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;
  const { ConfirmDialog, ShortcutDialog, SheetDialog } = window.Dialogs;
  const { ColorPair, ColorField, ToneRow, PaletteList } = window.ColorPicker;
  const { ToolBar, ToolOptions, MediumList, BrushRing } = window.ToolPanel;
  const { TOOLS, listSets, useToolbox } = window.Toolbox;
  const { usePanZoom } = window.PanZoom;
  const { Feel } = window;

  const FOCUS_CELL_SIZE = 72;
  // 남은 칸이 이보다 많으면 전체를 반짝이고, 적으면 한 칸씩 찾아가 확대한다.
  const TOUR_LIMIT = 12;
  const REMAINING_COLOR = "#F2A33A";
  const ZOOM_STEP = 1.5;
  // 밑그림 명암만 깐 모습 (finish.js)
  const SHADED = { shade: true };

  // 남은 칸 찾기. 많이 남았으면 전체를 반짝이고, 적게 남았으면 한 칸씩 찾아가 확대한다.
  function useRemainingTour({ apiRef, boxRef, focus, measure }) {
    const lastRef = React.useRef(-1);
    return () => {
      const cells = apiRef.current.getRemainingCells();
      if (cells.length === 0) return;
      apiRef.current.flashRemaining(REMAINING_COLOR);
      if (cells.length > TOUR_LIMIT) {
        focus();
        return;
      }
      // 방금 보여 준 칸 다음부터 차례로 돈다. 그 사이 칠한 칸은 목록에서 빠져 있다.
      const position = cells.findIndex((cell) => cell.label === lastRef.current);
      const cell = cells[(position + 1) % cells.length];
      lastRef.current = cell.label;
      const { box } = measure();
      const { width, height } = boxRef.current.querySelector("canvas");
      const shown = Math.max((cell.maxX - cell.minX) / width * box.width, (cell.maxY - cell.minY) / height * box.height);
      const scale = shown >= FOCUS_CELL_SIZE ? 1 : FOCUS_CELL_SIZE / Math.max(1, shown);
      focus({ x: (cell.minX + cell.maxX) / 2 / width, y: (cell.minY + cell.maxY) / 2 / height }, scale);
    };
  }

  // 키보드로 도구 바꾸기. actions 는 { 글쇠: 할 일 }, onSpace 는 스페이스를 누르고 있는 동안 그림을 옮길 때 쓴다.
  function useShortcuts(actions, onSpace) {
    const latestRef = React.useRef(null);
    latestRef.current = { actions, onSpace };
    React.useEffect(() => {
      const isBusy = () => document.querySelector(".dialog") || document.activeElement.matches("input:not([type='range']):not([type='checkbox']), textarea");
      const press = (event) => {
        if (isBusy()) return;
        const { actions: act, onSpace: hold } = latestRef.current;
        if (event.code === "Space") {
          // 키보드로 단추를 옮겨 다니는 중이면 스페이스는 그 단추를 누르는 글쇠다.
          if (document.activeElement.matches("button:focus-visible")) return;
          event.preventDefault();
          hold(true);
          return;
        }
        if (event.altKey) return;
        const isCommand = event.metaKey || event.ctrlKey;
        const key = event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : event.key;
        const name = (isCommand ? "cmd+" : "") + (event.shiftKey ? "shift+" : "") + key;
        if (!act[name]) return;
        event.preventDefault();
        act[name]();
      };
      const release = (event) => {
        if (event.code === "Space") latestRef.current.onSpace(false);
      };
      window.addEventListener("keydown", press);
      window.addEventListener("keyup", release);
      return () => {
        window.removeEventListener("keydown", press);
        window.removeEventListener("keyup", release);
      };
    }, []);
  }

  // 위쪽 막대 끝의 더 보기
  function MoreMenu({ items }) {
    const [isOpen, setIsOpen] = React.useState(false);
    const menuRef = React.useRef(null);
    React.useEffect(() => {
      if (!isOpen) return undefined;
      const close = (event) => { if (event.key === "Escape" || event.type === "pointerdown" && !menuRef.current.contains(event.target)) setIsOpen(false); };
      window.addEventListener("pointerdown", close, true);
      window.addEventListener("keydown", close);
      return () => {
        window.removeEventListener("pointerdown", close, true);
        window.removeEventListener("keydown", close);
      };
    }, [isOpen]);
    return e("div", { ref: menuRef, className: "more" },
      e("button", { type: "button", className: "icon-btn", "aria-label": "더 보기", "aria-haspopup": "menu", "aria-expanded": isOpen, onClick: () => setIsOpen(!isOpen) }, e(Icon, { name: "more", size: 24 })),
      isOpen && e("div", { className: "more__list", role: "menu" }, items.filter(Boolean).map(({ icon, label, onSelect, disabled }) => e("button", {
        key: label,
        type: "button",
        role: "menuitem",
        disabled,
        onClick: () => {
          setIsOpen(false);
          onSelect();
        }
      }, e(Icon, { name: icon, size: 20 }), label)))
    );
  }

  // paint     { fills, undoDepth, shade }. 칠한 순서대로 쌓이고, 되돌리기는 마지막 하나를 뺀다. shade 는 밑그림 명암을 깔았는지
  // settings  도구와 색, 소리 (storage.js 의 createSettings)
  // apiRef    그림판이 화면에 내어 주는 일들 (canvas-art.js). 앱이 작은 그림을 만들 때도 쓴다.
  function ColoringScreen({ art, paint, onPaintChange, onExit, onFinish, apiRef, settings, onSettings }) {
    const size = useWindowSize();
    const isWide = size.width > size.height;
    const areaRef = React.useRef(null);
    const boxRef = React.useRef(null);
    const paintRef = React.useRef(paint);
    const [aspect, setAspect] = React.useState(896 / 1200);
    const [paperWidth, setPaperWidth] = React.useState(window.LINE_ART_SIZE.width);
    const [progress, setProgress] = React.useState(null);
    const [symmetry, setSymmetry] = React.useState(null);
    const [undone, setUndone] = React.useState([]);
    const [isMoving, setIsMoving] = React.useState(false);
    const [isSpaceHeld, setIsSpaceHeld] = React.useState(false);
    const [justDone, setJustDone] = React.useState(false);
    // 열려 있는 것 하나: "size" | "color" | "reset" | "keys"
    const [opened, setOpened] = React.useState(null);
    // 종이 위에 덮어 보는 것: null | "photo" 원래 사진 | "example" 다 칠한 예시
    const [covered, setCovered] = React.useState(null);
    const { fills, undoDepth, shade } = paint;
    const finish = shade ? SHADED : undefined;
    const { sound } = settings;
    const box = useToolbox({ art, fills, settings, onSettings });
    const sets = React.useMemo(() => listSets(art), [art]);
    paintRef.current = paint;

    const showsPhoto = covered === "photo";
    const showsExample = covered === "example";
    const toggleCover = (name) => setCovered(covered === name ? null : name);
    const { color, second, tool } = box;
    const spin = symmetry && settings.symmetric ? symmetry : undefined;
    const look = React.useMemo(() => window.PaintEngine.pickLook(fills), [fills]);
    // 지우개와 블렌딩은 이미 칠한 자리를 다룬다.
    const isMending = tool === "erase" || tool === "blend";

    const change = (next) => {
      paintRef.current = { ...paintRef.current, ...next };
      onPaintChange(paintRef.current);
    };
    // 고른 대로 다음 장면에도 깔아 둔다.
    const toggleShade = () => {
      change({ shade: !shade });
      onSettings({ shade: !shade });
    };
    // 색마다 다른 음. 묶음 하나의 여덟 색이 한 음계를 이룬다.
    const ringFor = (used) => Math.max(0, ...sets.map(({ colors }) => colors.findIndex((item) => item.c === used)));
    // 한 번에 여러 칸을 이어 칠하면 화면이 다시 그려지기 전에 다음 칸이 들어온다.
    const addFill = (fill) => {
      const current = paintRef.current;
      if (undone.length > 0) setUndone([]);
      change({ fills: [...current.fills, fill], undoDepth: current.undoDepth + 1 });
      if (!isMending) box.rememberColor(color);
      if (sound && !fill.s && fill.m !== "erase") Feel.fill(ringFor(color));
    };
    const selectColor = (next) => {
      box.pickColor(next);
      if (sound) Feel.note(ringFor(next));
    };
    const { isZoomed, focus, measure, zoomBy } = usePanZoom({
      areaRef,
      boxRef,
      getBrush: () => !covered && apiRef.current && apiRef.current.getBrush(),
      paint: { tool, color, second, medium: box.medium, size: box.size, opacity: settings.opacity, isFree: settings.free, isRound: settings.round, spin, look },
      paperWidth,
      drags: isMoving || isSpaceHeld ? "pan" : "paint",
      onSettle: (view) => { if (apiRef.current) apiRef.current.sharpenLines(view); },
      onTwoFingerTap: () => undo(),
      onThreeFingerTap: () => redo()
    });
    React.useEffect(() => { if (!isZoomed) setIsMoving(false); }, [isZoomed]);
    React.useEffect(() => () => Feel.hush(), []);

    // 마지막 칸을 채운 순간에만 축하한다. 다 칠한 그림을 다시 열었을 때는 조용하다.
    const drawnRef = React.useRef(null);
    const handleDraw = (session) => {
      const next = session.getProgress();
      const last = drawnRef.current;
      setAspect(session.width / session.height);
      setPaperWidth(session.width);
      setProgress(next);
      if (!last) setSymmetry(session.getSymmetry());
      if (last && last.left > 0 && next.left === 0) {
        setJustDone(true);
        if (sound) Feel.finish();
      } else {
        if (next.left > 0) setJustDone(false);
        // 붓으로 칸 하나를 다 메운 순간에도 음이 울린다.
        const { fills: drawn } = paintRef.current;
        if (sound && last && next.done > last.done && drawn.length > 0 && drawn[drawn.length - 1].s) Feel.fill(ringFor(color));
      }
      drawnRef.current = next;
    };

    const findRemaining = useRemainingTour({ apiRef, boxRef, focus, measure });

    const undo = () => {
      if (undoDepth === 0) return;
      setUndone([...undone, fills[fills.length - 1]]);
      change({ fills: fills.slice(0, -1), undoDepth: undoDepth - 1 });
    };
    const redo = () => {
      if (undone.length === 0) return;
      const next = undone[undone.length - 1];
      setUndone(undone.slice(0, -1));
      change({ fills: [...fills, next], undoDepth: undoDepth + 1 });
    };
    const reset = () => {
      setUndone([]);
      change({ fills: [], undoDepth: 0 });
      setOpened(null);
    };

    const bar = { ...box, symmetric: Boolean(spin) };
    useShortcuts({
      ...Object.fromEntries(TOOLS.map(({ id, key }) => [key, () => box.pickTool(id)])),
      "cmd+z": undo,
      "cmd+shift+z": redo,
      "cmd+y": redo,
      "0": () => focus(),
      "=": () => zoomBy(ZOOM_STEP),
      "-": () => zoomBy(1 / ZOOM_STEP),
      ...(box.hasSize ? { "[": () => box.changeSize(-1), "]": () => box.changeSize(1) } : {}),
      ...(symmetry ? { m: () => onSettings({ symmetric: !settings.symmetric }) } : {}),
      x: box.swapColors
    }, setIsSpaceHeld);

    const hasPhoto = Boolean(art.photoSrc);
    const hasExample = window.ColorGuide.canGuide(art);
    const isDone = Boolean(progress) && progress.left === 0;
    const toolbar = e(ToolBar, { box: bar, symmetry });
    const media = !isMending && e(MediumList, { medium: box.medium, tool, color, onSelect: box.pickMedium });
    const colorMaker = e(React.Fragment, null,
      e(ColorField, { color, onChange: box.pickColor }),
      e(ToneRow, { color, onSelect: selectColor })
    );
    const palettes = e(PaletteList, { sets, recent: settings.recent, color, onSelect: selectColor });

    return e("div", { className: "screen color " + (isWide ? "color--wide" : "color--tall") },
      e("header", { className: "studio-bar" },
        e("button", { type: "button", className: "icon-btn", onClick: onExit, "aria-label": "목록" }, e(Icon, { name: "back", size: 26 })),
        e("h1", { className: "studio-bar__title" }, art.title, progress && e("small", null, progress.percent + "%")),
        e("div", { className: "studio-bar__tools" },
          hasPhoto && isWide && e("button", { type: "button", className: "photo-btn", onClick: () => toggleCover("photo"), "aria-label": "원래 사진 보기", "aria-pressed": showsPhoto }, e("img", { src: art.photoSrc, alt: "" })),
          e("button", { type: "button", className: "icon-btn", onClick: undo, disabled: undoDepth === 0, "aria-label": "되돌리기", title: "되돌리기 (⌘Z)" }, e(Icon, { name: "undo", size: 23 })),
          e("button", { type: "button", className: "icon-btn", onClick: redo, disabled: undone.length === 0, "aria-label": "다시 실행", title: "다시 실행 (⇧⌘Z)" }, e(Icon, { name: "redo", size: 23 })),
          e(MoreMenu, {
            items: [
              hasPhoto && !isWide && { icon: "photo", label: showsPhoto ? "도안 보기" : "원래 사진 보기", onSelect: () => toggleCover("photo") },
              { icon: sound ? "sound" : "soundOff", label: sound ? "소리 끄기" : "소리 켜기", onSelect: () => onSettings({ sound: !sound }) },
              isWide && { icon: "keyboard", label: "단축키 보기", onSelect: () => setOpened("keys") },
              { icon: "restart", label: "처음부터 다시", onSelect: () => setOpened("reset"), disabled: fills.length === 0 }
            ]
          })
        ),
        e(BigButton, { className: "studio-bar__finish" + (justDone ? " studio-bar__finish--ready" : ""), onClick: onFinish }, "완성"),
        e("div", { className: "color-progress", role: "progressbar", "aria-label": "색칠한 정도", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": progress ? progress.percent : 0 },
          e("span", { style: { transform: `scaleX(${progress ? progress.done / Math.max(1, progress.total) : 0})` } })
        )
      ),
      isWide && toolbar,
      e("div", { className: "stage", onPointerDownCapture: () => { if (opened === "size") setOpened(null); } },
        e("div", { className: `canvaswrap canvaswrap--${tool}` + (isZoomed ? " is-zoomed" : "") + (isMoving || isSpaceHeld ? " is-moving" : ""), ref: areaRef },
          e("div", { className: "canvasinner" + (justDone ? " canvasinner--done" : ""), ref: boxRef, "data-picture": isZoomed ? undefined : art.id, style: { "--aspect": aspect } },
            e(CanvasArt, {
              art,
              fills,
              finish,
              apiRef,
              onDraw: handleDraw,
              brush: { tip: isMending ? tool : tool === "brush" ? box.medium : null, onReady: () => { if (sound) Feel.prepare(box.medium); }, onFill: addFill, onPick: selectColor, onRub: (distance, name = box.medium, ...felt) => { if (sound) Feel.rub(name, distance, ...felt); }, isCalm: !settings.paintFeedback }
            }),
            // 덮어 두는 동안은 칠해지지 않는다. 누르면 칠하던 종이로 돌아온다.
            showsPhoto && e("img", { className: "canvas-cover", src: art.photoSrc, alt: "원래 사진", draggable: "false", onClick: () => setCovered(null) }),
            showsExample && e("div", { className: "canvas-cover", role: "img", "aria-label": "다 칠한 예시", onClick: () => setCovered(null) }, e(window.Replay.ExamplePrint, { art, finish, medium: box.medium, width: window.LINE_ART_SIZE.width }))
          ),
          e(BrushRing, { areaRef, boxRef, size: box.size, paperWidth, isShown: box.hasSize && !isMoving && !isSpaceHeld })
        ),
        e("div", { className: "stage__left" },
          progress && e("button", { type: "button", className: "chip", onClick: findRemaining, disabled: isDone, "aria-label": isDone ? "빈칸을 모두 칠했어요" : `남은 칸 ${progress.left}개 찾기` },
            e(Icon, { name: isDone ? "check" : "search", size: 18 }),
            isDone ? "다 칠했어요" : `${progress.left}칸 남음`
          )
        ),
        e("div", { className: "stage__right" },
          isZoomed && isWide && e("button", { type: "button", className: "chip" + (isMoving ? " chip--on" : ""), "aria-pressed": isMoving, onClick: () => setIsMoving(!isMoving) }, "옮기기"),
          art.hasShade && (isWide || !isZoomed) && e("button", { type: "button", className: "chip" + (shade ? " chip--on" : ""), "aria-pressed": Boolean(shade), onClick: toggleShade }, e(Icon, { name: "shade", size: 18 }), "그림자"),
          hasExample && (isWide || showsExample || !isZoomed) && e("button", { type: "button", className: "chip" + (showsExample ? " chip--on" : ""), "aria-pressed": showsExample, "aria-label": "다 칠한 예시 보기", onClick: () => toggleCover("example") }, e(Icon, { name: "photo", size: 18 }), "예시"),
          isWide && e("div", { className: "chip chip--zoom", role: "group", "aria-label": "확대" },
            e("button", { type: "button", onClick: () => zoomBy(1 / ZOOM_STEP), disabled: !isZoomed, "aria-label": "작게" }, e(Icon, { name: "minus", size: 18 })),
            e("button", { type: "button", onClick: () => focus(), disabled: !isZoomed, "aria-label": "전체 보기" }, e(Icon, { name: "fit", size: 18 })),
            e("button", { type: "button", onClick: () => zoomBy(ZOOM_STEP), "aria-label": "크게" }, e(Icon, { name: "plus", size: 18 }))
          ),
          isZoomed && !isWide && !showsExample && e("button", { type: "button", className: "chip", onClick: () => focus() }, e(Icon, { name: "fit", size: 18 }), "전체 보기")
        ),
        !isWide && opened === "size" && e("div", { className: "tool-card", onPointerDownCapture: (event) => event.stopPropagation() }, e(ToolOptions, { box: bar }))
      ),
      isWide
        ? e("aside", { className: "panel", "aria-label": "색과 재료" },
            e("section", { className: "panel__colors" },
              e("div", { className: "panel__pair" }, e(ColorPair, { color, second, onSwap: box.swapColors }), e("code", null, color)),
              colorMaker,
              palettes
            ),
            e("section", { className: "panel__tool" }, media, e(ToolOptions, { box: bar }))
          )
        : e("div", { className: "dock" },
            e("div", { className: "dock__options" },
              tool === "brush" && e("button", { type: "button", className: "size-btn", "aria-expanded": opened === "size", "aria-label": `굵기 ${box.size}, 바꾸기`, onClick: () => setOpened(opened === "size" ? null : "size") },
                e("span", { className: "size-btn__dot", style: { "--size": box.size } }), "굵기"),
              tool === "gradient" && e("button", { type: "button", className: "size-btn", "aria-pressed": settings.round, onClick: () => onSettings({ round: !settings.round }) }, e("span", { className: "size-btn__ramp" + (settings.round ? " size-btn__ramp--round" : ""), style: { "--from": color, "--to": second } }), settings.round ? "둥글게" : "곧게"),
              media || e(ToolOptions, { box: bar })
            ),
            e("div", { className: "dock__colors" },
              e(ColorPair, { color, second, onSwap: box.swapColors, onOpen: () => setOpened("color") }),
              palettes
            ),
            toolbar
          ),
      opened === "color" && !isWide && e(SheetDialog, { title: "색 만들기", onClose: () => setOpened(null) }, colorMaker, palettes),
      opened === "keys" && e(ShortcutDialog, { tools: TOOLS, onClose: () => setOpened(null) }),
      opened === "reset" && e(ConfirmDialog, { title: "처음부터 다시 칠할까요?", message: "이 그림에 칠한 것이 모두 지워져요.", confirmLabel: "모두 지우기", cancelLabel: "계속 칠하기", danger: true, onConfirm: reset, onCancel: () => setOpened(null) })
    );
  }

  window.ColoringScreen = ColoringScreen;
})();
