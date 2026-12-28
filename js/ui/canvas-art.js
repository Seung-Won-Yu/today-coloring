// 도안을 캔버스에 그리는 부품과 목록용 작은 그림.
(function() {
  const e = React.createElement;
  const THUMB_WIDTH = 269;

  function ArtworkImage({ art, priority = false }) {
    return e("img", { className: "artwork-image", src: art.thumbSrc, alt: "", loading: priority ? "eager" : "lazy", decoding: "async", draggable: "false" });
  }

  function PreviewImage({ src }) {
    return e("img", { className: "preview-image", src, alt: "", decoding: "async", draggable: "false" });
  }

  // apiRef 로 색칠 화면에 넘겨주는 것: 누른 자리의 칸 찾기, 진행률, 남은 칸, 작은 그림 만들기
  function CanvasArt({ art, fills, apiRef, onDraw }) {
    const canvasRef = React.useRef(null);
    const maskRef = React.useRef(null);
    const [session, setSession] = React.useState(null);
    const [failed, setFailed] = React.useState(false);
    const [attempt, setAttempt] = React.useState(0);

    React.useEffect(() => {
      let cancelled = false;
      setSession(null);
      setFailed(false);
      window.ArtworkAssets.loadPaintPage(art).then((page) => {
        if (!cancelled) setSession(window.PaintEngine.createPaintSession(page));
      }).catch(() => {
        if (!cancelled) setFailed(true);
      });
      return () => { cancelled = true; };
    }, [art, attempt]);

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
      } else if (dirty) {
        context.putImageData(image, 0, 0, dirty.minX, dirty.minY, dirty.maxX - dirty.minX + 1, dirty.maxY - dirty.minY + 1);
      }
      if (onDraw) onDraw(session, canvas);
    }, [session, fills]);

    React.useEffect(() => () => { if (apiRef) apiRef.current = null; }, []);

    if (apiRef) {
      apiRef.current = session && {
        findFill(clientX, clientY, color) {
          const rect = canvasRef.current.getBoundingClientRect();
          const reach = session.width / rect.width;
          return session.findTarget(Math.floor((clientX - rect.left) * reach), Math.floor((clientY - rect.top) * reach), color, reach);
        },
        getProgress: session.getProgress,
        getRemainingCells: session.getRemainingCells,
        createThumb: () => window.SaveImage.toPreviewDataUrl(canvasRef.current, THUMB_WIDTH, 0.74),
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
      !session && e("img", { className: "canvas-art-placeholder", src: art.thumbSrc, alt: "", draggable: "false" }),
      e("canvas", { ref: canvasRef, className: "canvas-art", role: "img", "aria-label": art.title }),
      apiRef && e("canvas", { ref: maskRef, className: "canvas-art-remaining", "aria-hidden": "true" }),
      !session && !failed && e("div", { className: "canvas-art-status", role: "status" }, "도안을 펼치는 중"),
      failed && e("div", { className: "canvas-art-status canvas-art-status--failed", role: "alert" },
        e("span", null, "도안을 불러오지 못했어요"),
        e("button", { type: "button", onClick: () => setAttempt((count) => count + 1) }, "다시 불러오기")
      )
    );
  }

  function useInViewport(rootMargin) {
    const ref = React.useRef(null);
    const [visible, setVisible] = React.useState(false);
    React.useEffect(() => {
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setVisible(true);
        observer.disconnect();
      }, { rootMargin });
      observer.observe(ref.current);
      return () => observer.disconnect();
    }, []);
    return [ref, visible];
  }

  // 색칠한 그림의 작은 모습. 만들어 둔 미리보기가 없을 때만 실제로 그려서 만들고, 그 결과를 onCreate 로 넘긴다.
  function PaintedThumb({ art, fills, src, onCreate }) {
    const [created, setCreated] = React.useState(null);
    const [ref, visible] = useInViewport("200px");
    const image = src || created;
    return e("div", { ref, className: "painted-thumb" },
      image ? e(PreviewImage, { src: image })
        : !visible ? e(ArtworkImage, { art })
        : e(CanvasArt, {
          art,
          fills,
          onDraw: (_, canvas) => {
            const dataUrl = window.SaveImage.toPreviewDataUrl(canvas, THUMB_WIDTH, 0.74);
            if (onCreate) onCreate(dataUrl);
            setCreated(dataUrl);
          }
        })
    );
  }

  window.ArtworkView = { ArtworkImage, PreviewImage, CanvasArt, PaintedThumb };
})();
