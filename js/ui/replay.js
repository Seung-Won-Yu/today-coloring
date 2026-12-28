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
  function ReplayPrint({ art, fills, preview, playKey, onEnd }) {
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
    const shown = React.useMemo(() => count === fills.length ? fills : fills.slice(0, count), [fills, count]);
    if (!playKey) return e(PaintedPrint, { art, fills, preview });
    return e("div", { className: "painted-print" }, e(CanvasArt, { art, fills: shown, willPaint: true, onDraw: () => setIsReady(true) }));
  }

  // 스스로 피어나듯 칠해지는 견본. 손대기 전에 어떤 앱인지 보여 준다.
  // 정해 둔 색이 있으면 그 색으로, 없으면 도안에 어울리는 조합으로 칠한다.
  // isStill 이면 움직임 없이 다 칠한 모습만 보여 준다.
  function BloomPrint({ art, medium, isStill = false }) {
    const [fills, setFills] = React.useState([]);
    React.useEffect(() => {
      let timer = 0;
      let cancelled = false;
      const colors = window.ColorTools.findSet(art.set, window.ColorTools.listSets(art)).colors.map((item) => item.c);
      const guiding = window.ColorGuide.load(art).catch(() => null);
      Promise.all([window.ArtworkAssets.loadPaintPage(art), guiding]).then(([page, guide]) => {
        if (cancelled) return;
        const groups = guide ? window.ColorGuide.paintAll(page, guide, medium) : window.PaintEngine.suggestFills(page, colors, medium, art.category === "만다라");
        if (isStill || prefersCalm()) {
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
    return e(CanvasArt, { art, fills, willPaint: !isStill });
  }

  window.Replay = { ReplayPrint, BloomPrint, getReplayTime, getReplayCount, prefersCalm };
})();
