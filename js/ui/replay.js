// 칠한 순서대로 다시 채워지는 그림. 완성 화면, 갤러리, 첫 화면이 함께 쓴다.
(function() {
  const e = React.createElement;
  const { CanvasArt, PaintedPrint } = window.ArtworkView;
  const START_DELAY = 500;
  const STEP_TIME = 60;
  const MIN_TIME = 1600;
  const MAX_TIME = 9000;

  function getReplayTime(count) {
    return Math.max(MIN_TIME, Math.min(MAX_TIME, count * STEP_TIME));
  }

  // 처음과 끝은 천천히, 가운데는 빠르게
  function getReplayCount(count, share) {
    const t = Math.max(0, Math.min(1, share));
    return Math.round(count * (t * t * (3 - 2 * t)));
  }

  function prefersCalm() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // playKey 가 바뀔 때마다 처음부터 다시 보여 준다. 0 이면 완성한 그림을 그대로 보여 준다.
  function ReplayPrint({ art, fills, finish, preview, playKey, onEnd }) {
    const [count, setCount] = React.useState(playKey ? 0 : fills.length);
    const [isReady, setIsReady] = React.useState(false);
    React.useEffect(() => {
      if (!playKey || !isReady) return;
      let frame = 0;
      const start = performance.now() + START_DELAY;
      const time = getReplayTime(fills.length);
      setCount(0);
      const step = (now) => {
        const share = (now - start) / time;
        setCount(getReplayCount(fills.length, share));
        if (share < 1) frame = requestAnimationFrame(step);
        else if (onEnd) onEnd();
      };
      frame = requestAnimationFrame(step);
      return () => cancelAnimationFrame(frame);
    }, [playKey, isReady]);
    const isDone = count === fills.length;
    const shown = React.useMemo(() => isDone ? fills : fills.slice(0, count), [fills, count]);
    // 칠하는 동안은 낮이고, 다 칠하면 고른 시간의 빛으로 바뀐다.
    const look = isDone || !finish || !finish.light ? finish : { ...finish, light: null };
    if (!playKey) return e(PaintedPrint, { art, fills, finish, preview });
    return e("div", { className: "painted-print" }, e(CanvasArt, { art, fills: shown, finish: look, willPaint: true, onDraw: () => setIsReady(true) }));
  }

  // 칸을 다 칠한 기록을 칠할 차례대로 묶어 돌려준다.
  async function planBloom(art, medium) {
    await window.Late.arrived;
    const [page, guide] = await Promise.all([window.ArtworkAssets.loadPaintPage(art), window.ColorGuide.load(art).catch(() => null)]);
    const colors = window.Toolbox.listSets(art)[0].colors.map((item) => item.c);
    return guide ? window.ColorGuide.paintAll(page, guide, medium) : window.PaintEngine.suggestFills(page, colors, medium, art.category === "만다라");
  }

  // 다 칠한 예시 한 장. 재료를 바꾸면 그 재료로 다시 칠해 보여 준다. width 는 그림의 가로 픽셀
  const EXAMPLE_WAIT = 240;
  function ExamplePrint({ art, medium, width }) {
    const [src, setSrc] = React.useState(null);
    React.useEffect(() => {
      let cancelled = false;
      const paint = async () => {
        const groups = await planBloom(art, medium);
        if (cancelled) return;
        const canvas = await window.SaveImage.renderArtwork(art, groups.flat());
        if (!cancelled) setSrc(window.SaveImage.toPreviewDataUrl(canvas, width, 0.86));
      };
      const timer = window.setTimeout(() => paint().catch(() => {}), src ? EXAMPLE_WAIT : 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }, [art, medium, width]);
    return e("span", { className: "example-print", style: window.ArtworkView.toneOf(art.id) }, src && e("img", { src, alt: "", draggable: "false" }));
  }

  // 스스로 피어나듯 칠해지는 견본. 손대기 전에 어떤 앱인지 보여 준다.
  // 정해 둔 색이 있으면 그 색으로, 없으면 도안에 어울리는 조합으로 칠한다.
  function BloomPrint({ art, medium }) {
    const [fills, setFills] = React.useState([]);
    React.useEffect(() => {
      let timer = 0;
      let cancelled = false;
      planBloom(art, medium).then((groups) => {
        if (cancelled) return;
        if (prefersCalm()) {
          setFills(groups.flat());
          return;
        }
        let index = 0;
        const step = () => {
          index += 1;
          setFills(groups.slice(0, index).flat());
          if (index < groups.length) timer = window.setTimeout(step, 130);
        };
        timer = window.setTimeout(step, 700);
      }).catch(() => {});
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }, [art]);
    // 도안이 오기 전에는 다 칠한 그림의 색으로 자리를 채워 둔다.
    return e("div", { className: "bloom", style: window.ArtworkView.toneOf(art.id) }, e(CanvasArt, { art, fills, willPaint: true }));
  }

  window.Replay = { ReplayPrint, BloomPrint, ExamplePrint, getReplayTime, getReplayCount, prefersCalm };
})();
