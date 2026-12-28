// 만들기의 "내 사진으로": 사진에서 윤곽을 따거나 유리 조각으로 가르고, 손그림은 선을 살려 도안으로 바꾼다.
(function() {
  const e = React.createElement;
  const { BigButton } = window.UIComponents;
  const { CoverImage } = window.ArtworkView;
  const { FaceMarks, toPicture, toPaper } = window.MakerFaces;

  const PAPER = window.LINE_ART_SIZE;
  const PHOTO_WIDTH = 448;
  // 아주 큰 사진은 끌어 옮길 때 버거우므로 먼저 이 크기로 줄여 둔다.
  const WORK_LIMIT = 2200;
  const MAX_ZOOM = 5;
  const SETTLE_TIME = 260;
  const NUDGE = 40;
  const HARD_CELLS = 200;
  const EASY_CELLS = 60;
  const TITLE_LIMIT = 20;
  const KINDS = [
    { id: "outline", name: "일반 도안" },
    { id: "glass", name: "유리 조각" },
    { id: "lines", name: "손그림" }
  ];
  // 칠한 모습의 id 는 재료 이름이다.
  const PAINTED = ["water", "oil"];
  const PAINT_GAP = 45;
  // 선이 위에서 아래로 드러나는 시간 (css/screens/maker/base.css)
  const REVEAL_TIME = 900;
  const LOOKS = {
    colored: [{ id: "water", name: "수채화" }, { id: "oil", name: "유화" }, { id: "line", name: "도안" }, { id: "photo", name: "사진" }],
    plain: [{ id: "line", name: "도안" }, { id: "photo", name: "원본" }]
  };
  const SIZES = { label: "칸 크기", first: "medium", options: [{ id: "large", name: "큼직하게" }, { id: "medium", name: "보통" }, { id: "small", name: "촘촘하게" }] };
  const DETAILS = {
    outline: SIZES,
    glass: SIZES,
    lines: { label: "살릴 선", first: "normal", options: [{ id: "bold", name: "진한 선만" }, { id: "normal", name: "보통" }, { id: "faint", name: "연한 선도" }] }
  };
  const FIRST_DETAILS = Object.fromEntries(Object.entries(DETAILS).map(([kind, { first }]) => [kind, first]));

  // ── 그림 읽기와 바꾸기 ──

  async function openPicture(file) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, WORK_LIMIT / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      // 배경이 투명한 그림은 흰 종이 위에 놓인 것으로 본다.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function turn(picture) {
    const canvas = document.createElement("canvas");
    canvas.width = picture.height;
    canvas.height = picture.width;
    const context = canvas.getContext("2d");
    context.translate(canvas.width, 0);
    context.rotate(Math.PI / 2);
    context.drawImage(picture, 0, 0);
    return canvas;
  }

  // 바꾸는 계산은 이 화면에서만 쓰므로 여기서 불러온다. 주소는 index.html 에 적혀 있다.
  const srcOf = (file) => document.getElementById("late-files").content.querySelector(`script[src*='${file}']`).getAttribute("src");
  const SKETCH_SRC = srcOf("utils/sketch.js");
  // 워커를 못 열 때 여기서 직접 부를 파일. 워커는 sketch.js 가 같은 것을 스스로 부른다.
  const HELPERS = ["data/face-model", ...["pen", "face-finder", "mouth", "features", "faces", "regions", "tracing", "glass-cuts", "photo-art"].map((name) => "utils/" + name)].map((name) => name + ".js");
  const loadScript = (src) => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("도안을 만드는 파일을 불러오지 못했습니다"));
    };
    document.head.append(script);
  });
  let sketchLoading = null;
  function loadSketch() {
    if (!sketchLoading) {
      sketchLoading = Promise.all([...HELPERS.map(srcOf), SKETCH_SRC].map(loadScript)).then(() => window.Sketch);
      sketchLoading.catch(() => { sketchLoading = null; });
    }
    return sketchLoading;
  }

  // 계산은 워커에 맡겨 화면이 멈추지 않게 한다. 워커를 열 수 없으면 여기서 바로 한다.
  function createConverter() {
    const waiting = new Map();
    let worker = null;
    let count = 0;
    const convertHere = async (request) => {
      const { convert } = await loadSketch();
      // 화면에 '긋는 중'이 먼저 보이게 한다.
      await new Promise((resolve) => window.setTimeout(resolve, 30));
      return convert(request);
    };
    const giveUp = () => {
      worker = null;
      waiting.forEach(({ request, resolve, reject }) => convertHere(request).then(resolve, reject));
      waiting.clear();
    };
    try {
      worker = new Worker(SKETCH_SRC);
      worker.onerror = giveUp;
      worker.onmessage = ({ data }) => {
        const job = waiting.get(data.id);
        if (!job) return;
        waiting.delete(data.id);
        if (data.error) job.reject(new Error(data.error));
        else job.resolve(data);
      };
    } catch (_) {
    }
    return {
      convert(request) {
        if (!worker) return convertHere(request);
        return new Promise((resolve, reject) => {
          const id = ++count;
          waiting.set(id, { request, resolve, reject });
          worker.postMessage({ id, ...request });
        });
      },
      dispose: () => { if (worker) worker.terminate(); }
    };
  }

  const toBuffer = (canvas, type, quality) => new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? blob.arrayBuffer().then(resolve, reject) : reject(new Error("그림을 저장할 수 없습니다")), type, quality));

  // ── 결과 그리기 ──

  // 칸마다 정해 둔 색을 펴 놓은 작은 그림
  function drawPlan({ width, height, rgba }) {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), width, height), 0, 0);
    return canvas;
  }

  function drawResult(canvas, { rgba, lines, ink }) {
    const context = canvas.getContext("2d");
    if (rgba) {
      context.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), PAPER.width, PAPER.height), 0, 0);
      return;
    }
    context.fillStyle = "#fff";
    context.fillRect(0, 0, PAPER.width, PAPER.height);
    context.strokeStyle = context.fillStyle = "#000";
    context.lineCap = context.lineJoin = "round";
    lines.forEach(({ path, width }) => {
      context.lineWidth = width;
      context.stroke(new Path2D(path));
    });
    if (ink) context.fill(new Path2D(ink), "evenodd");
  }

  // 정해 둔 색을 고른 재료로 눈앞에서 칠해 간다. 색칠 화면에서 칠했을 때와 같은 엔진이다. 돌려주는 함수를 부르면 멈춘다.
  // 준비를 한꺼번에 하면 느린 휴대폰에서 화면이 멈칫하므로 사이사이 쉰다. delay 는 시작하기 전에 기다리는 시간
  function paintResult(canvas, { id, svg, plan }, medium, delay) {
    let isStopped = false;
    const rest = async (time = 0) => {
      await new Promise((resolve) => window.setTimeout(resolve, time));
      if (isStopped) throw new Error("그만 칠한다");
    };
    const paint = async () => {
      await rest(delay);
      const src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const page = await window.ArtworkAssets.loadPaintPage({ id, src, isLineArt: true, isOwn: true, isVector: true }).finally(() => URL.revokeObjectURL(src));
      await rest();
      const guide = window.ColorGuide.guideFromPlan(page, { ...plan, data: plan.rgba });
      await rest();
      const groups = window.ColorGuide.paintAll(page, guide, medium);
      await rest();
      const session = window.PaintEngine.createPaintSession(page);
      while (session.warmUp()) await rest();
      const image = new ImageData(session.pixels, page.width, page.height);
      for (let count = window.Replay.prefersCalm() ? groups.length : 1; count <= groups.length; count++) {
        const area = session.applyFills(groups.slice(0, count).flat());
        if (area) canvas.getContext("2d").putImageData(image, 0, 0, area.minX, area.minY, area.maxX - area.minX + 1, area.maxY - area.minY + 1);
        await rest(PAINT_GAP);
      }
    };
    // 칠한 모습을 못 보여 줘도 선은 이미 그려져 있다.
    paint().catch(() => {});
    return () => { isStopped = true; };
  }

  function createSmall(paint) {
    const canvas = Object.assign(document.createElement("canvas"), { width: PHOTO_WIDTH, height: PHOTO_WIDTH * PAPER.height / PAPER.width });
    paint(canvas.getContext("2d"), canvas);
    return canvas;
  }

  // ── 종이 위의 자리 ──
  // view 는 그림 가운데가 종이의 어디에 있는지(x, y)와 배율(scale). 단위는 모두 종이의 픽셀이다.

  const fitScale = (picture) => Math.min(PAPER.width / picture.width, PAPER.height / picture.height);
  const fillScale = (picture) => Math.max(PAPER.width / picture.width, PAPER.height / picture.height);

  function keepOnPaper(picture, view) {
    const scale = Math.max(fitScale(picture), Math.min(fillScale(picture) * MAX_ZOOM, view.scale));
    const hold = (value, paper, length) => {
      const slack = (length * scale - paper) / 2;
      return slack <= 0 ? paper / 2 : Math.max(paper / 2 - slack, Math.min(paper / 2 + slack, value));
    };
    return { scale, x: hold(view.x, PAPER.width, picture.width), y: hold(view.y, PAPER.height, picture.height) };
  }

  const placeCenter = (picture, scale) => keepOnPaper(picture, { scale, x: PAPER.width / 2, y: PAPER.height / 2 });

  function zoomAt(picture, view, point, scale) {
    const limited = keepOnPaper(picture, { ...view, scale }).scale;
    const ratio = limited / view.scale;
    return keepOnPaper(picture, { scale: limited, x: point.x + (view.x - point.x) * ratio, y: point.y + (view.y - point.y) * ratio });
  }

  function drawOnPaper(canvas, picture, view) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, view.x - picture.width * view.scale / 2, view.y - picture.height * view.scale / 2, picture.width * view.scale, picture.height * view.scale);
  }

  // 끌기·벌리기·휠로 그림을 옮긴다. 손을 대는 동안 onMove, 멈추면 onRest 를 부른다.
  function usePlacing(paperRef, optionsRef) {
    React.useEffect(() => {
      const paper = paperRef.current;
      const pointers = new Map();
      let restTimer = 0;
      const toPaper = (point) => {
        const rect = paper.getBoundingClientRect();
        return { x: (point.x - rect.left) / rect.width * PAPER.width, y: (point.y - rect.top) / rect.height * PAPER.height };
      };
      const middle = (points) => ({ x: points.reduce((sum, point) => sum + point.x, 0) / points.length, y: points.reduce((sum, point) => sum + point.y, 0) / points.length });
      const gap = ([a, b]) => b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
      const handleDown = (event) => {
        if (!optionsRef.current.picture || event.pointerType === "mouse" && event.button !== 0 || pointers.size >= 2) return;
        paper.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, toPaper({ x: event.clientX, y: event.clientY }));
      };
      const handleMove = (event) => {
        if (!pointers.has(event.pointerId)) return;
        const { picture, view, onMove } = optionsRef.current;
        const before = [...pointers.values()];
        pointers.set(event.pointerId, toPaper({ x: event.clientX, y: event.clientY }));
        const after = [...pointers.values()];
        const [from, to] = [middle(before), middle(after)];
        const moved = { ...view, x: view.x + to.x - from.x, y: view.y + to.y - from.y };
        onMove(after.length === 2 ? zoomAt(picture, moved, to, view.scale * gap(after) / gap(before)) : keepOnPaper(picture, moved));
      };
      const handleUp = (event) => {
        if (pointers.delete(event.pointerId) && pointers.size === 0) optionsRef.current.onRest();
      };
      const handleWheel = (event) => {
        const { picture, view, onMove } = optionsRef.current;
        if (!picture) return;
        event.preventDefault();
        onMove(zoomAt(picture, view, toPaper({ x: event.clientX, y: event.clientY }), view.scale * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002))));
        window.clearTimeout(restTimer);
        restTimer = window.setTimeout(() => optionsRef.current.onRest(), SETTLE_TIME);
      };
      const listeners = [["pointerdown", handleDown], ["pointermove", handleMove], ["pointerup", handleUp], ["pointercancel", handleUp], ["wheel", handleWheel, { passive: false }]];
      listeners.forEach(([name, listener, options]) => paper.addEventListener(name, listener, options));
      return () => {
        window.clearTimeout(restTimer);
        listeners.forEach(([name, listener]) => paper.removeEventListener(name, listener));
      };
    }, []);
  }

  function Segment({ label, options, value, onSelect }) {
    return e("div", { className: "settings-field", role: "group", "aria-label": label },
      e("h3", null, label),
      e("div", { className: "settings-segment", style: { "--count": options.length } }, options.map((option) => e("button", {
        key: option.id,
        type: "button",
        className: "settings-segment__btn",
        "aria-pressed": option.id === value,
        onClick: () => onSelect(option.id)
      }, option.name)))
    );
  }

  function NameField({ title, onChange }) {
    return e("label", { className: "settings-field name-field" },
      e("h3", null, "이름"),
      e("input", { type: "text", autoComplete: "off", value: title, maxLength: TITLE_LIMIT, enterKeyHint: "done", onChange: (event) => onChange(event.target.value), onKeyDown: (event) => { if (event.key === "Enter") event.target.blur(); } })
    );
  }

  // ── 화면 ──

  // 아직 고르지 않았을 때: 왼쪽은 사진, 오른쪽은 거기서 나온 도안인 견본
  function PhotoStart({ onPick }) {
    return e(React.Fragment, null,
      e("div", { className: "maker__stage" },
        e("button", { type: "button", className: "print maker__paper maker__paper--sample", onClick: onPick, "aria-label": "사진 고르기" },
          e(CoverImage, { name: "photo" }), e("span", { className: "tile__half" }, e(CoverImage, { name: "photo-outline" })))
      ),
      e("div", { className: "maker__panel" },
        e("p", { className: "maker__lead" }, "사진을 올리면 윤곽을 따라 선을 그어 도안으로 바꿔요. 스테인드글라스처럼 조각내거나, 손으로 그린 선을 그대로 살릴 수도 있어요."),
        e(BigButton, { icon: "photo", onClick: onPick }, "사진 고르기"),
        e("p", { className: "maker__note" }, e("span", { className: "maker__drop" }, "이 화면에 끌어 놓거나 붙여 넣어도 돼요. "), "올린 그림은 이 기기 밖으로 나가지 않아요.")
      )
    );
  }

  function PhotoMaker({ file, defaultTitle, onSave, onPick }) {
    const paperRef = React.useRef(null);
    const photoRef = React.useRef(null);
    const lineRef = React.useRef(null);
    const converterRef = React.useRef(null);
    const requestRef = React.useRef(0);
    const paintedRef = React.useRef(null);
    const [picture, setPicture] = React.useState(null);
    const [failed, setFailed] = React.useState(false);
    const [view, setView] = React.useState(null);
    // 종류를 사람이 고르기 전에는 비워 두고, 그림을 보고 알아서 정한다.
    const [kind, setKind] = React.useState(null);
    const [details, setDetails] = React.useState(FIRST_DETAILS);
    const [result, setResult] = React.useState(null);
    const [isMoving, setIsMoving] = React.useState(false);
    const [isSaving, setIsSaving] = React.useState(false);
    const [title, setTitle] = React.useState(defaultTitle);
    const [look, setLook] = React.useState(LOOKS.colored[0].id);
    // 사람이 손본 얼굴의 자리 (사진의 픽셀). 손대기 전에는 비워 두고 알아서 찾는다.
    const [marks, setMarks] = React.useState(null);
    const [isMarking, setIsMarking] = React.useState(false);
    const shownKind = kind || result && result.kind || "outline";
    const looks = shownKind !== "lines" && (!result || result.plan) ? LOOKS.colored : LOOKS.plain;
    // 선 그림에는 정해 둔 색이 없어 칠한 모습도 없다.
    const shownLook = looks.some(({ id }) => id === look) ? look : looks[0].id;

    React.useEffect(() => {
      converterRef.current = createConverter();
      return () => converterRef.current.dispose();
    }, []);

    React.useEffect(() => {
      let cancelled = false;
      // 앞 그림에서 늦게 온 결과가 새 그림의 것으로 보이지 않게 한다.
      requestRef.current++;
      setPicture(null);
      setFailed(false);
      setResult(null);
      setKind(null);
      setMarks(null);
      setIsMarking(false);
      openPicture(file).then((opened) => {
        if (cancelled) return;
        setPicture(opened);
        setView(placeCenter(opened, fillScale(opened)));
      }).catch(() => { if (!cancelled) setFailed(true); });
      return () => { cancelled = true; };
    }, [file]);

    React.useLayoutEffect(() => { if (picture) drawOnPaper(photoRef.current, picture, view); }, [picture, view]);

    // 자리나 고른 값이 바뀌고 잠시 멈추면 다시 바꾼다. 늦게 온 옛 결과는 버린다.
    const detail = details[shownKind];
    React.useEffect(() => {
      if (!picture || isMoving) return;
      const id = ++requestRef.current;
      setResult((current) => current && { ...current, isOld: true });
      const timer = window.setTimeout(async () => {
        const { width, height } = PAPER;
        const rgba = photoRef.current.getContext("2d").getImageData(0, 0, width, height).data;
        try {
          const made = await converterRef.current.convert({ rgba, width, height, kind, detail, faces: marks ? toPaper(marks, view) : undefined });
          if (made.cells === null) made.cells = (await loadSketch()).countDrawn(made, width, height);
          if (id !== requestRef.current) return;
          setFailed(false);
          setResult({ ...made, id: "photo-" + id });
        } catch (_) {
          if (id === requestRef.current) setFailed(true);
        }
      }, 60);
      return () => window.clearTimeout(timer);
    }, [picture, isMoving, isMoving ? null : view, kind, kind ? detail : details, marks]);

    React.useLayoutEffect(() => {
      if (!result || result.isOld) return undefined;
      drawResult(lineRef.current, result);
      if (!PAINTED.includes(shownLook)) return undefined;
      const isFirst = paintedRef.current !== result.id;
      paintedRef.current = result.id;
      return paintResult(lineRef.current, result, shownLook, isFirst ? REVEAL_TIME : 0);
    }, [result, shownLook]);

    const place = (next) => {
      requestRef.current++;
      setResult((current) => current && { ...current, isOld: true });
      setView(next);
    };
    const optionsRef = React.useRef({});
    optionsRef.current = {
      // 얼굴을 짚는 동안에는 사진이 움직이지 않는다.
      picture: isMarking ? null : picture,
      view,
      onMove: (next) => {
        optionsRef.current.view = next;
        setIsMoving(true);
        place(next);
      },
      onRest: () => setIsMoving(false)
    };
    usePlacing(paperRef, optionsRef);

    const isFilled = Boolean(picture && view) && view.scale >= fillScale(picture) * 0.999;
    const handleKey = (event) => {
      if (!picture || isMarking) return;
      const steps = { ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE] };
      const zooms = { "+": 1.15, "=": 1.15, "-": 1 / 1.15 };
      if (steps[event.key]) place(keepOnPaper(picture, { ...view, x: view.x + steps[event.key][0], y: view.y + steps[event.key][1] }));
      else if (zooms[event.key]) place(zoomAt(picture, view, { x: PAPER.width / 2, y: PAPER.height / 2 }, view.scale * zooms[event.key]));
      else return;
      event.preventDefault();
    };
    const rotate = () => {
      const turned = turn(picture);
      setMarks(null);
      setPicture(turned);
      place(placeCenter(turned, isFilled ? fillScale(turned) : fitScale(turned)));
    };

    const isReady = Boolean(result) && !result.isOld && !isMoving;
    const save = async () => {
      setIsSaving(true);
      const { rgba, cells, svg, plan, colors } = result;
      const common = { title: title.trim() || defaultTitle, difficulty: cells <= EASY_CELLS ? "easy" : cells <= HARD_CELLS ? "normal" : "hard" };
      try {
        if (rgba) {
          drawResult(lineRef.current, result);
          await onSave({ ...common, line: await toBuffer(lineRef.current, "image/png"), photo: null, colors: null });
          return;
        }
        const line = await new Blob([svg]).arrayBuffer();
        if (!plan) {
          await onSave({ ...common, line, isVector: true, photo: null, colors: null });
          return;
        }
        const photo = createSmall((context, { width, height }) => {
          context.imageSmoothingQuality = "high";
          context.drawImage(photoRef.current, 0, 0, width, height);
        });
        await onSave({
          ...common,
          line,
          isVector: true,
          photo: await toBuffer(photo, "image/jpeg", 0.82),
          // 번호 따라 칠하기의 색을 여기서 읽는다.
          plan: await toBuffer(drawPlan(plan), "image/png"),
          colors
        }, PAINTED.includes(shownLook) ? shownLook : null);
      } catch (_) {
        setIsSaving(false);
      }
    };

    // 다시 긋는 동안에는 방금 짚은 자리를 먼저 보여 준다.
    const faces = marks && !isReady ? toPaper(marks, view) : result && result.faces || [];
    const canMark = shownKind !== "lines" && Boolean(result && result.faces);
    const missed = marks && isReady && result.faces && toPaper(marks, view).length > result.faces.length;
    const markHint = missed ? "거기서는 얼굴을 못 찾았어요. 끌어서 크기를 맞춰 보세요" : "얼굴을 누르면 더하고, 동그라미를 누르면 빼요";
    const { label, options } = DETAILS[shownKind];
    const status = isReady ? result.cells > 0 ? `칠할 칸 ${result.cells}개` : "칠할 칸을 찾지 못했어요. 다른 그림을 골라 주세요." : "선을 긋는 중";
    return e(React.Fragment, null,
      e("div", { className: "maker__stage" },
        e("div", {
          ref: paperRef,
          className: "print maker__paper" + (isReady && !isMarking && shownLook !== "photo" ? " is-drawn" : "") + (isMoving ? " is-moving" : ""),
          tabIndex: 0,
          role: "group",
          "aria-label": "그림 자리. 화살표로 옮기고 더하기, 빼기로 크기를 바꿔요.",
          onKeyDown: handleKey
        },
          e("canvas", { ref: photoRef, width: PAPER.width, height: PAPER.height, "aria-hidden": "true" }),
          e("canvas", { ref: lineRef, className: "maker__line", width: PAPER.width, height: PAPER.height, "aria-hidden": "true" }),
          isMarking && canMark && e(FaceMarks, { faces, onChange: (next) => setMarks(toPicture(next, view)) }),
          failed && e("p", { className: "maker__failed", role: "alert" }, "이 그림은 열 수 없어요. JPG나 PNG 그림을 골라 주세요.")
        )
      ),
      e("div", { className: "maker__panel" },
        e("div", { className: "maker__place" },
          e("p", { role: "status" }, failed ? "" : isMarking && canMark ? markHint : status),
          canMark && e("button", { type: "button", className: "chip", "aria-pressed": isMarking, onClick: () => setIsMarking(!isMarking) }, isMarking ? "다 됐어요" : faces.length > 0 ? `얼굴 ${faces.length}` : "얼굴 짚기"),
          !isMarking && e("button", { type: "button", className: "chip", disabled: !picture, onClick: () => place(placeCenter(picture, isFilled ? fitScale(picture) : fillScale(picture))) }, isFilled ? "전체 담기" : "꽉 채우기"),
          !isMarking && e("button", { type: "button", className: "chip", disabled: !picture, onClick: rotate }, "돌리기")
        ),
        e(Segment, { label: "미리 보기", options: looks, value: shownLook, onSelect: setLook }),
        e(Segment, { label: "도안 모양", options: KINDS, value: shownKind, onSelect: setKind }),
        e(Segment, { label, options, value: detail, onSelect: (id) => setDetails({ ...details, [shownKind]: id }) }),
        e(NameField, { title, onChange: setTitle }),
        e("div", { className: "maker__actions" },
          e(BigButton, { variant: "soft", icon: "photo", onClick: onPick }, "다른 사진"),
          e(BigButton, { onClick: save, disabled: !isReady || isSaving || result.cells === 0 }, isSaving ? "펴는 중" : "칠하기")
        )
      )
    );
  }

  window.PhotoMaker = { PhotoStart, PhotoMaker };
})();
