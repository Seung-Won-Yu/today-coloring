// 도안을 캔버스에 그리는 부품과 목록용 작은 그림.
(function() {
  const e = React.createElement;
  const THUMB_WIDTH = 269;
  const WARM_UP_DELAY = 60;
  const WARM_UP_GAP = 20;
  // 첫 화면에 거는 그림을 다시 만들면 올린다. 그래야 예전에 받아 둔 그림 대신 새 그림이 나온다.
  const COVERS_VERSION = "7";

  // 화면에 rootMargin 만큼 가까워졌는지. 화면마다 안에서 스크롤하므로 그 화면을 기준으로 잰다.
  // 앱을 막 켰을 때는 보이는 것만 친다. 화면 밖 그림을 함께 받으면 첫 화면이 늦어진다.
  function useInViewport(rootMargin) {
    const ref = React.useRef(null);
    const [visible, setVisible] = React.useState(false);
    React.useEffect(() => {
      const node = ref.current;
      let observer = null;
      const watch = (margin) => {
        if (observer) observer.disconnect();
        observer = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          setVisible(true);
          stop();
        }, { root: node.closest(".screen"), rootMargin: margin });
        observer.observe(node);
      };
      let isWatching = true;
      const stop = () => {
        isWatching = false;
        observer.disconnect();
      };
      watch("0px");
      window.Late.arrived.then(() => { if (isWatching) watch(rootMargin); });
      return stop;
    }, []);
    return [ref, visible];
  }

  function ArtworkImage({ art, priority = false }) {
    return e("img", {
      className: "artwork-image artwork-image--paper",
      src: art.src,
      alt: "",
      loading: priority ? "eager" : "lazy",
      decoding: "async",
      draggable: "false"
    });
  }

  function PreviewImage({ src }) {
    return e("img", { className: "preview-image", src, alt: "", decoding: "async", draggable: "false" });
  }

  // 손이 하는 일을 그림 위에 잠깐 보여 준다: 그라데이션의 방향, 집으려는 색.
  function TraceLayer({ width, height, kind, from, to, color, second }) {
    const place = ({ x, y }) => ({ left: x / width * 100 + "%", top: y / height * 100 + "%" });
    if (kind === "pick") return e("span", { className: "trace-pick" + (color ? "" : " trace-pick--empty"), style: { ...place(from), "--pick": color || "transparent" }, "aria-hidden": "true" });
    return e(React.Fragment, null,
      e("svg", { className: "trace-line", viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" }, e("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y }), e("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y })),
      e("span", { className: "trace-end", style: { ...place(from), "--pick": color }, "aria-hidden": "true" }),
      e("span", { className: "trace-end", style: { ...place(to), "--pick": second }, "aria-hidden": "true" })
    );
  }

  // 색칠 엔진은 첫 화면보다 늦게 올 수 있다.
  const loadPage = (art) => window.Late.arrived.then(() => window.ArtworkAssets.loadPaintPage(art));
  const createSession = (page, finish) => window.Finish.keyOf(finish) ? window.Finish.createSession(page, finish) : window.PaintEngine.createPaintSession(page);

  // 다 칠한 그림 위에 빛을 입힌 그림을 겹친다 (relight.js). 시간을 바꾸면 앞의 그림 위로 서서히 떠오른다.
  // 처음부터 빛을 입힌 작품을 열 때는 곧바로 그 모습으로 보인다.
  const LIGHT_FADE = 1100;
  function useLight(boxRef, { art, light, session, fills }) {
    const shownRef = React.useRef(null);
    React.useLayoutEffect(() => {
      const box = boxRef.current;
      if (!box || !session) return undefined;
      const isFirst = shownRef.current === null;
      shownRef.current = light || "day";
      const before = [...box.children];
      let timer = 0;
      const clear = () => before.forEach((canvas) => canvas.remove());
      if (!light) {
        before.forEach((canvas) => canvas.classList.remove("is-on"));
        timer = window.setTimeout(clear, LIGHT_FADE);
        return () => window.clearTimeout(timer);
      }
      let cancelled = false;
      const draw = (sheet) => {
        const canvas = document.createElement("canvas");
        canvas.width = session.width;
        canvas.height = session.height;
        canvas.getContext("2d").putImageData(new ImageData(window.Relight.cast(sheet, session.pixels, session.width, session.height), session.width, session.height), 0, 0);
        box.append(canvas);
        if (!isFirst) void canvas.offsetWidth;
        else canvas.style.transition = "none";
        canvas.classList.add("is-on");
        timer = window.setTimeout(clear, LIGHT_FADE);
      };
      const known = window.Relight.peek(art, light);
      if (isFirst && known) draw(known);
      // 누른 단추가 켜진 모습부터 보여 준다.
      else Promise.all([window.Relight.load(art, light), new Promise((resolve) => { timer = window.setTimeout(resolve, 30); })]).then(([sheet]) => { if (!cancelled) draw(sheet); }).catch(() => {});
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }, [light, session, fills]);
  }

  // apiRef 로 색칠 화면에 넘겨주는 것: 붓, 진행률, 남은 칸, 작은 그림 만들기, 확대한 선
  // brush 는 { tip, onReady, onFill, onRub, onPick, isCalm }. 색칠 화면에서만 준다. tip 은 쥐고 있는 붓이고, 미리 준비할 것이 다 되면 onReady 를 부른다.
  // willPaint 는 곧 이 자리에서 칠해질 그림인지. 다 칠한 그림을 보여 주기만 할 때는 주지 않는다.
  // finish 는 완성작의 화풍 (finish.js)
  function CanvasArt({ art, fills, finish, apiRef, brush, willPaint = Boolean(brush), onDraw }) {
    const canvasRef = React.useRef(null);
    const maskRef = React.useRef(null);
    const inkRef = React.useRef(null);
    const stainRef = React.useRef(null);
    const sharpRef = React.useRef(null);
    const shadeRef = React.useRef(null);
    const brushRef = React.useRef(null);
    const brushOptionsRef = React.useRef(brush);
    brushOptionsRef.current = brush;
    const [session, setSession] = React.useState(null);
    const [failed, setFailed] = React.useState(false);
    const [attempt, setAttempt] = React.useState(0);
    const [trace, setTrace] = React.useState(null);
    const shownArtRef = React.useRef(null);
    const finishKey = finish ? window.Finish.keyOf(finish) : "";
    const light = finish ? window.Relight.lightOf(art, finish) : null;
    const lightRef = React.useRef(null);
    // 색칠 화면에서는 finish 로 밑그림 명암만 온다.
    const isShaded = Boolean(finish && finish.shade) && window.Relight.isShaded(art, finish);
    // 한 번 깔았으면 꺼도 지우지 않고 투명하게만 한다. 다시 켤 때 바로 나온다.
    const [hasShade, setHasShade] = React.useState(isShaded);
    const [isShadeReady, setIsShadeReady] = React.useState(false);
    React.useEffect(() => { if (isShaded) setHasShade(true); }, [isShaded]);
    const tip = brush && brush.tip;

    React.useEffect(() => {
      let cancelled = false;
      // 화풍만 바꿀 때는 새 그림이 준비될 때까지 지금 그림을 그대로 두고, 누른 단추가 켜진 모습부터 보여 준다.
      const isSameArt = shownArtRef.current === art;
      if (!isSameArt) setSession(null);
      setFailed(false);
      const shown = isSameArt ? new Promise((resolve) => window.setTimeout(resolve, 30)) : null;
      Promise.all([loadPage(art), shown, light && window.Relight.load(art, light).catch(() => null)]).then(([page]) => {
        if (cancelled) return;
        shownArtRef.current = art;
        if (canvasRef.current) delete canvasRef.current.dataset.drawn;
        setSession(createSession(page, finish));
      }).catch(() => {
        if (!cancelled) setFailed(true);
      });
      return () => { cancelled = true; };
    }, [art, attempt, finishKey]);

    // 화면이 바뀌는 순간에 맞춰 바뀐 칸만 옮겨 그린다.
    React.useLayoutEffect(() => {
      const canvas = canvasRef.current;
      if (!session || !canvas) return;
      const { width, height, pixels } = session;
      const dirty = session.applyFills(fills);
      const context = canvas.getContext("2d");
      const image = new ImageData(pixels, width, height);
      if (canvas.width !== width || canvas.height !== height || !canvas.dataset.drawn) {
        canvas.width = width;
        canvas.height = height;
        canvas.dataset.drawn = "true";
        context.putImageData(image, 0, 0);
      } else if (brushRef.current) {
        brushRef.current.sync(dirty, fills[fills.length - 1]);
      } else if (dirty) {
        context.putImageData(image, 0, 0, dirty.minX, dirty.minY, dirty.maxX - dirty.minX + 1, dirty.maxY - dirty.minY + 1);
      }
      if (onDraw) onDraw(session);
    }, [session, fills]);
    useLight(lightRef, { art, light, session, fills });

    React.useEffect(() => {
      if (!session || !brushOptionsRef.current) return;
      if (inkRef.current) sharpRef.current = window.SharpLines.createSharpLines(inkRef.current, stainRef.current, session);
      brushRef.current = window.Hand.createHand({
        canvas: canvasRef.current,
        session,
        onFill: (fill) => brushOptionsRef.current.onFill(fill),
        onRub: (...rubbed) => brushOptionsRef.current.onRub(...rubbed),
        onPick: (color) => brushOptionsRef.current.onPick(color),
        onPut: (area) => { if (sharpRef.current) sharpRef.current.refresh(area); },
        onTrace: setTrace,
        isCalm: () => brushOptionsRef.current.isCalm
      });
      return () => {
        brushRef.current.dispose();
        brushRef.current = null;
        sharpRef.current = null;
      };
    }, [session]);

    // 첫 칸에서 멈칫하지 않도록 종이 결과 명암을 조금씩 미리 준비해 둔다.
    React.useEffect(() => {
      if (!session || !willPaint) return undefined;
      let timer = 0;
      const prepare = () => {
        if (session.warmUp(tip)) timer = window.setTimeout(prepare, WARM_UP_GAP);
        else if (brushOptionsRef.current) brushOptionsRef.current.onReady();
      };
      timer = window.setTimeout(prepare, WARM_UP_DELAY);
      return () => window.clearTimeout(timer);
    }, [session, tip]);

    React.useEffect(() => () => { if (apiRef) apiRef.current = null; }, []);

    if (apiRef) {
      apiRef.current = session && {
        getBrush: () => brushRef.current,
        getProgress: session.getProgress,
        getRemainingCells: session.getRemainingCells,
        getSymmetry: session.getSymmetry,
        sharpenLines: (view) => { if (sharpRef.current) sharpRef.current.show(view); },
        createThumb: () => window.SaveImage.toPreviewDataUrl(canvasRef.current, THUMB_WIDTH, 0.74, isShaded ? shadeRef.current : null),
        flashRemaining(color) {
          const mask = maskRef.current;
          mask.width = session.width;
          mask.height = session.height;
          const image = new ImageData(session.width, session.height);
          session.paintRemainingMask(image.data, color);
          mask.getContext("2d").putImageData(image, 0, 0);
          mask.classList.remove("is-on");
          void mask.offsetWidth;
          mask.classList.add("is-on");
        }
      };
    }

    return e("div", { className: "canvas-art-shell" + (session ? " is-ready" : " is-loading") },
      !session && !failed && e("img", { className: "canvas-art-placeholder", src: art.src, alt: "", draggable: "false", onLoad: (event) => event.target.classList.add("is-loaded") }),
      e("canvas", { ref: canvasRef, className: "canvas-art", role: "img", "aria-label": art.title }),
      hasShade && e("img", { ref: shadeRef, className: "canvas-art-shade" + (isShaded && isShadeReady ? " is-on" : ""), src: window.Relight.shadeSrcOf(art), onLoad: () => setIsShadeReady(true), alt: "", draggable: "false", decoding: "async" }),
      art.hasLights && !brush && e("div", { ref: lightRef, className: "canvas-art-light", "aria-hidden": "true" }),
      apiRef && session && session.page.lines && e(React.Fragment, null,
        e("canvas", { ref: inkRef, className: "canvas-art-lines", width: 0, height: 0, "aria-hidden": "true" }),
        e("canvas", { ref: stainRef, className: "canvas-art-lines canvas-art-lines--stain", width: 0, height: 0, "aria-hidden": "true" })),
      apiRef && e("canvas", { ref: maskRef, className: "canvas-art-remaining", "aria-hidden": "true" }),
      session && trace && e(TraceLayer, { width: session.width, height: session.height, ...trace }),
      !session && !failed && e("div", { className: "canvas-art-status", role: "status" }, "도안을 펼치는 중"),
      failed && e("div", { className: "canvas-art-status canvas-art-status--failed", role: "alert" },
        e("span", null, "도안을 불러오지 못했어요"),
        e("button", { type: "button", onClick: () => setAttempt((count) => count + 1) }, "다시 불러오기")
      )
    );
  }

  // 칠한 그림을 화면 밖에서 그려 작은 그림으로 만든다. 여러 장이면 한 장씩 차례로 만들어 화면이 멈추지 않게 한다.
  let thumbQueue = Promise.resolve();
  function createPaintedThumb(art, fills, finish) {
    const result = thumbQueue.then(() => window.Late.arrived).then(() => window.SaveImage.renderArtwork(art, fills, finish)).then((canvas) => window.SaveImage.toPreviewDataUrl(canvas, THUMB_WIDTH, 0.74));
    thumbQueue = result.catch(() => {}).then(() => new Promise((resolve) => setTimeout(resolve, 16)));
    return result;
  }

  // 색칠한 그림의 작은 모습. 만들어 둔 미리보기가 없을 때만 새로 만들고, 그 결과를 onCreate 로 넘긴다.
  function PaintedThumb({ art, fills, finish, src, onCreate }) {
    const [created, setCreated] = React.useState(null);
    const [ref, visible] = useInViewport("200px");
    const missing = visible && !src;
    React.useEffect(() => {
      if (!missing) return;
      let cancelled = false;
      createPaintedThumb(art, fills, finish).then((dataUrl) => {
        if (onCreate) onCreate(dataUrl);
        if (!cancelled) setCreated(dataUrl);
      }).catch(() => {});
      return () => { cancelled = true; };
    }, [art, fills, missing]);
    const image = src || created;
    return e("div", { ref, className: "painted-thumb" }, image ? e(PreviewImage, { src: image }) : e(ArtworkImage, { art }));
  }

  // 칠하다 만 모습의 표지. 그 자리에서 칠하면 화면이 멈칫해서 미리 만들어 둔다 (scripts/guides.html).
  // lines: 크게 걸 때 위에 겹치는 도안의 선. 표지는 폭이 480px 이라 크게 걸면 선이 흐려진다.
  // 그림이 오기 전에는 그 그림의 위, 가운데, 아래 색으로 자리를 채워 둔다.
  const toneOf = (name) => {
    const tones = (window.COVER_TONES || {})[name];
    return tones && { background: `linear-gradient(${tones.match(/.{6}/g).map((hex) => "#" + hex).join()})` };
  };
  // 표지는 가까이 왔을 때 받는다. 브라우저의 loading="lazy" 는 새로고침하면 백 장이 넘는 표지를 한꺼번에 받는다.
  const COVER_MARGIN = "900px";
  // 한 번 건 표지는 다시 걸 때 기다리지 않는다. 목록으로 돌아올 때 그림이 바로 보인다.
  const hungCovers = new Set();
  // 아무것도 보이지 않는 그림 한 점
  const NOTHING = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  function CoverImage({ name, lines, priority = false }) {
    const [ref, isNear] = useInViewport(COVER_MARGIN);
    const isHung = priority || isNear || hungCovers.has(name);
    if (isHung) hungCovers.add(name);
    // 인터넷이 없어 받지 못한 그림은 비워 두어 그 그림의 색만 보이게 하고, 다시 이어지면 받는다.
    const [isLost, setIsLost] = React.useState(false);
    React.useEffect(() => {
      if (!isLost) return;
      const retry = () => setIsLost(false);
      window.addEventListener("online", retry);
      return () => window.removeEventListener("online", retry);
    }, [isLost]);
    const image = (src, className, more) => e("img", { className, src: !isHung ? undefined : isLost ? NOTHING : src, onError: () => setIsLost(true), alt: "", decoding: "async", draggable: "false", ...more });
    return e(React.Fragment, null,
      image(`assets/images/covers/${name}.webp?v=${COVERS_VERSION}`, "artwork-image", { ref, style: toneOf(name) }),
      lines && image(lines, "artwork-image artwork-image--lines")
    );
  }

  // 밑그림 명암만 깐 화풍
  const SHADED = { shade: true };

  // 도안 한 장. 칠하던 기록(entry)이 있으면 칠한 모습으로, 없으면 표지로 보여 준다. 다시 그리기 전의 도안과 내 도안은 표지가 없다.
  function ArtworkThumb({ art, entry, priority, isLarge = false }) {
    if (!entry && !art.isOwn && !art.isRetired) return e(CoverImage, { name: art.id, lines: isLarge ? art.src : null, priority });
    if (!entry) return e(ArtworkImage, { art, priority });
    return e(PaintedThumb, {
      art,
      fills: entry.fills,
      finish: entry.shade ? SHADED : undefined,
      src: window.AppStorage.loadThumb(art.id, entry.fills, entry.shade),
      onCreate: (dataUrl) => window.AppStorage.saveThumb(art.id, entry.fills, dataUrl, entry.shade)
    });
  }

  // 크게 보는 칠한 그림. 목록용 작은 그림(preview)을 먼저 깔고, 선명한 그림이 준비되면 덮는다.
  function PaintedPrint({ art, fills, finish, preview }) {
    return e("div", { className: "painted-print" },
      preview && e(PreviewImage, { src: preview }),
      e(CanvasArt, { art, fills, finish })
    );
  }

  window.ArtworkView = { toneOf, ArtworkThumb, PaintedThumb, CoverImage, PaintedPrint, CanvasArt };
})();
