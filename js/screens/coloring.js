// 색칠 화면. 표준 모드와 알람·케어 모드가 함께 쓴다.
//   넓은 화면  왼쪽 도구 줄, 가운데 그림, 오른쪽 색과 재료
//   좁은 화면  위에 그림, 아래 도구판(재료, 색, 도구)
(function() {
  const e = React.createElement;
  const { Icon, BigButton, useWindowSize } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;
  const { ConfirmDialog, ShortcutDialog, SheetDialog } = window.Dialogs;
  const { ColorPair, ColorField, ToneRow, PaletteList, NumberList } = window.ColorPicker;
  const { ToolBar, ToolOptions, MediumList, BrushRing } = window.ToolPanel;
  const { TOOLS, listSets, useToolbox } = window.Toolbox;
  const { usePanZoom } = window.PanZoom;
  const { useNumbers } = window.Numbers;
  const { Feel } = window;

  const FOCUS_CELL_SIZE = 72;
  // 남은 칸이 이보다 많으면 전체를 반짝이고, 적으면 한 칸씩 찾아가 확대한다.
  const TOUR_LIMIT = 12;
  const REMAINING_COLOR = "#F2A33A";
  const ZOOM_STEP = 1.5;
  // 도구판에 거는 "다 칠하면" 견본의 가로 픽셀
  const GOAL_WIDTH = 448;

  // 남은 칸 찾기. 많이 남았으면 전체를 반짝이고, 적게 남았으면 한 칸씩 찾아가 확대한다.
  function useRemainingTour({ apiRef, boxRef, allows, focus, measure }) {
    const lastRef = React.useRef(-1);
    return () => {
      const cells = apiRef.current.getRemainingCells(allows);
      if (cells.length === 0) return;
      apiRef.current.flashRemaining(REMAINING_COLOR, allows);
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

  // 번호 따라 칠할지, 자유롭게 칠할지
  function ModeSwitch({ guided, onGuided }) {
    const option = (value, label, name) => e("button", { type: "button", className: "mode" + (guided === value ? " mode--on" : ""), "aria-pressed": guided === value, "aria-label": name, onClick: () => onGuided(value) }, label);
    return e("div", { className: "modes", role: "group", "aria-label": "칠하는 방법" }, option(true, "번호", "번호 따라 칠하기"), option(false, "자유", "자유롭게 칠하기"));
  }

  // paint     { fills, undoDepth }. 칠한 순서대로 쌓이고, 되돌리기는 마지막 하나를 뺀다.
  // settings  도구와 색, 소리 (storage.js 의 createSettings)
  // hasNumbers  번호 따라 칠하기를 고를 수 있는 화면인지
  // shaded    재료에 명암을 넣는다.
  function ColoringScreen({ art, paint, onPaintChange, onExit, onFinish, exitLabel = "목록", artApiRef, settings, onSettings, hasNumbers = false, shaded = false }) {
    const size = useWindowSize();
    const isWide = size.width > size.height;
    const areaRef = React.useRef(null);
    const boxRef = React.useRef(null);
    const ownApiRef = React.useRef(null);
    const apiRef = artApiRef || ownApiRef;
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
    // 종이 위에 덮어 보는 것: null | "photo" 원래 사진 | "goal" 다 칠한 모습
    const [covered, setCovered] = React.useState(null);
    const { fills, undoDepth } = paint;
    const { sound } = settings;
    const box = useToolbox({ art, fills, settings, onSettings });
    const sets = React.useMemo(() => listSets(art), [art]);
    paintRef.current = paint;

    const [remaining, setRemaining] = React.useState([]);
    const numbers = useNumbers({ art, isWanted: hasNumbers, guided: settings.guided !== false, remaining });
    const { guide, isGuided, isWaiting, number, left, totals } = numbers;
    const showsPhoto = covered === "photo";
    const showsGoal = covered === "goal" && isGuided;
    const toggleCover = (name) => setCovered(covered === name ? null : name);
    const allows = numbers.allowsOnly(number);
    const color = isGuided ? guide.colors[number - 1].c : box.color;
    // 번호를 따라갈 때 그러데이션은 그 색의 밝은 쪽으로 이어진다.
    const second = React.useMemo(() => isGuided ? window.Ink.createTones(color)[1] : box.second, [isGuided, color, box.second]);
    const tool = isGuided && box.tool === "pick" ? "fill" : box.tool;
    const canMirror = React.useMemo(() => Boolean(symmetry) && (!isGuided || apiRef.current.isSymmetricBy(symmetry, guide.numberOf)), [symmetry, isGuided]);
    const spin = canMirror && settings.symmetric ? symmetry : undefined;
    const look = React.useMemo(() => shaded ? window.PaintEngine.pickLook(fills) : window.PaintEngine.FLAT, [shaded, fills]);
    // 지우개와 블렌딩은 이미 칠한 자리를 다루므로 번호를 가리지 않는다.
    const isMending = tool === "erase" || tool === "blend";

    const change = (next) => {
      paintRef.current = next;
      onPaintChange(next);
    };
    const ringFor = (used) => {
      const colors = isGuided ? guide.colors : sets[0].colors;
      return isGuided ? number : Math.max(0, colors.findIndex((item) => item.c === used));
    };
    // 한 번에 여러 칸을 이어 칠하면 화면이 다시 그려지기 전에 다음 칸이 들어온다.
    const addFill = (fill) => {
      const current = paintRef.current;
      numbers.noteFill();
      if (undone.length > 0) setUndone([]);
      change({ fills: [...current.fills, fill], undoDepth: current.undoDepth + 1 });
      if (!isGuided && !isMending) box.rememberColor(color);
      if (sound && !fill.s && fill.m !== "erase") Feel.fill(ringFor(color));
    };
    const selectNumber = (next) => {
      numbers.pick(next);
      if (isMending) box.pickTool("fill");
      if (sound) Feel.note(next);
    };
    const selectColor = (next) => {
      box.pickColor(next);
      if (sound) Feel.note(ringFor(next));
    };
    // 다른 번호의 칸을 살짝 누르면 그 번호를 집는다. 지금 번호를 이미 다 칠했으면 누른 칸을 바로 제 색으로 채운다.
    const pickNumberAt = (point) => {
      const next = numbers.numberAt(apiRef.current.labelAt(Math.floor(point.x), Math.floor(point.y)));
      if (!next || next === number) return;
      selectNumber(next);
      if (tool !== "fill" || left[number] > 0) return;
      apiRef.current.getBrush().tap(point, { color: guide.colors[next - 1].c, medium: box.medium, look, spin, allows: numbers.allowsOnly(next) });
    };
    const pickColorAt = (picked) => {
      if (!isGuided) {
        selectColor(picked);
        return;
      }
      const own = guide.colors.findIndex((item) => item.c === picked);
      if (own >= 0) selectNumber(own + 1);
    };

    const { isZoomed, focus, measure, zoomBy } = usePanZoom({
      areaRef,
      boxRef,
      getBrush: () => !showsPhoto && !showsGoal && apiRef.current && apiRef.current.getBrush(),
      paint: { tool, color, second, medium: box.medium, size: box.size, opacity: settings.opacity, isFree: settings.free && !isGuided, isRound: settings.round, spin, look, allows: isMending ? undefined : allows },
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
      setRemaining(session.getRemainingCells());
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

    const findRemaining = useRemainingTour({ apiRef, boxRef, allows, focus, measure });

    const undo = () => {
      if (undoDepth === 0) return;
      const last = fills[fills.length - 1];
      numbers.pick(numbers.numberAt(apiRef.current.labelAt(last.x, last.y)) || number);
      setUndone([...undone, last]);
      change({ fills: fills.slice(0, -1), undoDepth: undoDepth - 1 });
    };
    const redo = () => {
      if (undone.length === 0) return;
      const next = undone[undone.length - 1];
      setUndone(undone.slice(0, -1));
      change({ fills: [...fills, next], undoDepth: undoDepth + 1 });
    };
    const reset = () => {
      numbers.pick(1);
      setUndone([]);
      change({ fills: [], undoDepth: 0 });
      setOpened(null);
    };
    const stepNumber = (direction) => selectNumber((number - 1 + direction + guide.colors.length) % guide.colors.length + 1);

    const bar = { ...box, tool, symmetric: Boolean(spin) };
    useShortcuts({
      ...Object.fromEntries(TOOLS.filter(({ id }) => !(isGuided && id === "pick")).map(({ id, key }) => [key, () => box.pickTool(id)])),
      "cmd+z": undo,
      "cmd+shift+z": redo,
      "cmd+y": redo,
      "0": () => focus(),
      "=": () => zoomBy(ZOOM_STEP),
      "-": () => zoomBy(1 / ZOOM_STEP),
      ...(box.hasSize ? { "[": () => box.changeSize(-1), "]": () => box.changeSize(1) } : {}),
      ...(canMirror ? { m: () => onSettings({ symmetric: !settings.symmetric }) } : {}),
      ...(isGuided ? { ArrowLeft: () => stepNumber(-1), ArrowRight: () => stepNumber(1) } : { x: box.swapColors })
    }, setIsSpaceHeld);

    // 완성 모습은 번호가 있을 때만 보여 준다. 알람·케어 화면은 그 부품(replay.js)을 받지 않으므로 쓸 때 꺼낸다.
    // 끝없는 도안은 사진 대신 정해 둔 색을 들고 있다. "다 칠하면" 견본이 그 일을 한다.
    const hasPhoto = Boolean(art.photoSrc);
    const isDone = Boolean(progress) && progress.left === 0;
    const leftCount = isGuided ? left[number] : progress ? progress.left : 0;
    const usesMedium = !isMending;
    const toolbar = e(ToolBar, { box: bar, hidden: isGuided ? ["pick"] : [], symmetry: canMirror });
    const media = usesMedium && e(MediumList, { medium: box.medium, tool: box.tool, color, onSelect: box.pickMedium });
    const numberList = isGuided && e(NumberList, { colors: guide.colors, number, isPlaced: numbers.isPlaced, left, totals, onSelect: selectNumber });
    const colorMaker = !isGuided && e(React.Fragment, null,
      e(ColorField, { color, onChange: box.pickColor }),
      e(ToneRow, { color, onSelect: selectColor })
    );

    return e("div", { className: "screen color " + (isWide ? "color--wide" : "color--tall") },
      e("header", { className: "studio-bar" },
        e("button", { type: "button", className: "icon-btn", onClick: onExit, "aria-label": exitLabel }, e(Icon, { name: "back", size: 26 })),
        e("h1", { className: "studio-bar__title" }, art.title, progress && e("small", null, progress.percent + "%")),
        guide && e(ModeSwitch, { guided: isGuided, onGuided: (guided) => { setCovered(null); onSettings({ guided }); } }),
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
              apiRef,
              onDraw: handleDraw,
              guide: isGuided ? { numberOf: guide.numberOf, number, left: remaining } : null,
              brush: { onFill: addFill, onMiss: pickNumberAt, onPick: pickColorAt, onRub: (distance, name = box.medium) => { if (sound) Feel.rub(name, distance); }, isCalm: !settings.paintFeedback }
            }),
            // 덮어 두는 동안은 칠해지지 않는다. 누르면 칠하던 종이로 돌아온다.
            showsPhoto && e("img", { className: "canvas-cover", src: art.photoSrc, alt: "원래 사진", draggable: "false", onClick: () => setCovered(null) }),
            showsGoal && e("div", { className: "canvas-cover", role: "img", "aria-label": "다 칠한 모습", onClick: () => setCovered(null) }, e(window.Replay.GoalPrint, { art, medium: box.medium, width: window.LINE_ART_SIZE.width }))
          ),
          e(BrushRing, { areaRef, boxRef, size: box.size, paperWidth, isShown: box.hasSize && !isMoving && !isSpaceHeld })
        ),
        e("div", { className: "stage__left" },
          progress && e("button", { type: "button", className: "chip", onClick: findRemaining, disabled: leftCount === 0, "aria-label": isDone ? "빈칸을 모두 칠했어요" : `${isGuided ? number + "번 " : ""}남은 칸 ${leftCount}개 찾기` },
            e(Icon, { name: isDone ? "check" : "search", size: 18 }),
            isDone ? "다 칠했어요" : leftCount === 0 ? `${number}번 다 칠했어요` : `${isGuided ? number + "번 " : ""}${leftCount}칸 남음`
          )
        ),
        e("div", { className: "stage__right" },
          isZoomed && isWide && e("button", { type: "button", className: "chip" + (isMoving ? " chip--on" : ""), "aria-pressed": isMoving, onClick: () => setIsMoving(!isMoving) }, "옮기기"),
          isWide && e("div", { className: "chip chip--zoom", role: "group", "aria-label": "확대" },
            e("button", { type: "button", onClick: () => zoomBy(1 / ZOOM_STEP), disabled: !isZoomed, "aria-label": "작게" }, e(Icon, { name: "minus", size: 18 })),
            e("button", { type: "button", onClick: () => focus(), disabled: !isZoomed, "aria-label": "전체 보기" }, e(Icon, { name: "fit", size: 18 })),
            e("button", { type: "button", onClick: () => zoomBy(ZOOM_STEP), "aria-label": "크게" }, e(Icon, { name: "plus", size: 18 }))
          ),
          !isWide && isGuided && (showsGoal || !isZoomed) && e("button", { type: "button", className: "chip" + (showsGoal ? " chip--on" : ""), "aria-pressed": showsGoal, onClick: () => toggleCover("goal") }, e(Icon, { name: "photo", size: 18 }), "완성 모습"),
          isZoomed && !isWide && !showsGoal && e("button", { type: "button", className: "chip", onClick: () => focus() }, e(Icon, { name: "fit", size: 18 }), "전체 보기")
        ),
        !isWide && opened === "size" && e("div", { className: "tool-card", onPointerDownCapture: (event) => event.stopPropagation() }, e(ToolOptions, { box: bar, isGuided }))
      ),
      isWide
        ? e("aside", { className: "panel", "aria-label": "색과 재료" },
            e("section", { className: "panel__colors" },
              isWaiting ? null : isGuided
                ? e(React.Fragment, null,
                    e("h2", { className: "panel__number" }, e("span", { style: { "--c": color } }, number), guide.colors[number - 1].name, e("small", null, leftCount > 0 ? `${leftCount}칸 남음` : "다 칠함")),
                    numberList,
                    e("button", { type: "button", className: "panel__goal", "aria-pressed": showsGoal, onClick: () => toggleCover("goal") }, e("span", { className: "print" }, e(window.Replay.GoalPrint, { art, medium: box.medium, width: GOAL_WIDTH })), e("span", null, showsGoal ? "칠하던 종이로" : "다 칠하면"))
                  )
                : e(React.Fragment, null,
                    e("div", { className: "panel__pair" }, e(ColorPair, { color, second: box.second, onSwap: box.swapColors }), e("code", null, color)),
                    colorMaker,
                    e(PaletteList, { sets, recent: settings.recent, color, onSelect: selectColor })
                  )
            ),
            e("section", { className: "panel__tool" }, media, e(ToolOptions, { box: bar, isGuided }))
          )
        : e("div", { className: "dock" },
            e("div", { className: "dock__options" },
              tool === "brush" && e("button", { type: "button", className: "size-btn", "aria-expanded": opened === "size", "aria-label": `굵기 ${box.size}, 바꾸기`, onClick: () => setOpened(opened === "size" ? null : "size") },
                e("span", { className: "size-btn__dot", style: { "--size": box.size } }), "굵기"),
              tool === "gradient" && e("button", { type: "button", className: "size-btn", "aria-pressed": settings.round, onClick: () => onSettings({ round: !settings.round }) }, e("span", { className: "size-btn__ramp" + (settings.round ? " size-btn__ramp--round" : ""), style: { "--from": color, "--to": second } }), settings.round ? "둥글게" : "곧게"),
              media || e(ToolOptions, { box: bar, isGuided })
            ),
            e("div", { className: "dock__colors" },
              isWaiting ? null : isGuided ? numberList : e(React.Fragment, null,
                e(ColorPair, { color, second: box.second, onSwap: box.swapColors, onOpen: () => setOpened("color") }),
                e(PaletteList, { sets, recent: settings.recent, color, onSelect: selectColor })
              )
            ),
            toolbar
          ),
      opened === "color" && !isWide && !isGuided && e(SheetDialog, { title: "색 만들기", onClose: () => setOpened(null) }, colorMaker, e(PaletteList, { sets, recent: settings.recent, color, onSelect: selectColor })),
      opened === "keys" && e(ShortcutDialog, { tools: TOOLS, onClose: () => setOpened(null) }),
      opened === "reset" && e(ConfirmDialog, { title: "처음부터 다시 칠할까요?", message: "이 그림에 칠한 것이 모두 지워져요.", confirmLabel: "모두 지우기", cancelLabel: "계속 칠하기", danger: true, onConfirm: reset, onCancel: () => setOpened(null) })
    );
  }

  window.ColoringScreen = ColoringScreen;
})();
