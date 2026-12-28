// 끝없는 도안을 화면에 보여 주는 부품. 그리는 계산(js/utils/endless.mjs)은 처음 쓸 때 불러온다.
(function() {
  const e = React.createElement;
  const LOOP_TIME = 3400;
  // 첫 화면의 다른 그림을 먼저 받는다.
  const LOOP_DELAY = 900;
  const LOOP_KINDS = ["garden", "mandala", "hills", "spiral", "doodle", "kaleido"];

  const createSeed = () => Math.floor(Math.random() * 2 ** 31);

  const urlOf = (file) => new URL(document.getElementById("late-files").content.querySelector(`script[src*='js/utils/${file}']`).getAttribute("src"), document.baseURI).href;

  let loading = null;
  function load() {
    if (!loading) {
      loading = import(urlOf("endless.mjs"));
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  // 무늬 하나를 그리는 데 느린 기기에서는 0.5초도 걸린다. 벽을 내리는 동안 멈칫하지 않도록 화면과 따로 그린다.
  // worker: 아직 부르지 않았으면 null, 쓸 수 없는 브라우저면 false
  let worker = null;
  let current = null;
  const orders = [];

  // 워커를 쓸 수 없으면 선만 그린다. 색까지 정하려면 화면이 멈칫한다.
  const drawHere = ({ request, resolve, reject }) => request.plain ? reject() : load().then(({ sketch }) => resolve({ svg: sketch(request.pattern, window.COLOR_SETS).svg })).catch(reject);
  function startNext() {
    if (current || orders.length === 0) return;
    // 색보다 아직 걸리지 않은 그림이 먼저다.
    const [next] = orders.splice(Math.max(0, orders.findIndex(({ request }) => !request.plain)), 1);
    current = next;
    const { plain, tinted } = next.request;
    worker.postMessage({ ...next.request, sets: window.COLOR_SETS }, plain ? [plain.buffer, tinted.buffer] : []);
  }
  function hireWorker() {
    try {
      worker = new Worker(urlOf("endless-worker.mjs"), { type: "module" });
      worker.onmessage = ({ data }) => {
        current.resolve(data);
        current = null;
        startNext();
      };
      worker.onerror = () => {
        worker.terminate();
        worker = false;
        [current, ...orders.splice(0)].filter(Boolean).forEach(drawHere);
        current = null;
      };
    } catch (_) {
      worker = false;
    }
  }
  // signal 이 끊기면 아직 시작하지 않은 일은 하지 않는다.
  function ask(request, signal) {
    if (worker === null) hireWorker();
    return new Promise((resolve, reject) => {
      const order = { request, resolve, reject };
      if (!worker) {
        drawHere(order);
        return;
      }
      orders.push(order);
      signal.addEventListener("abort", () => { if (orders.includes(order)) orders.splice(orders.indexOf(order), 1); });
      startNext();
    });
  }

  // 색을 정하려면 그림을 두 번 읽어야 해서 느린 기기에서는 멈칫한다. 벽을 내리는 동안에는 선만 걸고, 멈추면 색을 입힌다.
  const STILL = 200;
  let movedAt = -STILL;
  document.addEventListener("scroll", () => { movedAt = performance.now(); }, { capture: true, passive: true });
  async function waitStill(signal) {
    while (!signal.aborted && performance.now() - movedAt < STILL) await new Promise((resolve) => window.setTimeout(resolve, STILL));
  }

  // 도안 한 장. 선이 먼저 걸리고, 칠할 색이 정해지면 그 밑에 번진다. pattern 은 { kind, seed, level }
  function PatternImage({ pattern, onFail }) {
    const { kind, seed, level } = pattern;
    const colorRef = React.useRef(null);
    const [url, setUrl] = React.useState(null);
    const [isColored, setIsColored] = React.useState(false);
    React.useEffect(() => {
      const control = new AbortController();
      const { signal } = control;
      let made = null;
      const hang = async () => {
        const { svg, tintedSvg } = await ask({ pattern }, signal);
        if (signal.aborted) return;
        made = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        setUrl(made);
        if (!tintedSvg) return;
        // 색이 없어도 도안은 걸려 있으므로, 여기서 실패하면 선만 둔다.
        try {
          const { rasterize } = await load();
          await waitStill(signal);
          if (signal.aborted) return;
          const [plain, tinted] = await Promise.all([rasterize(svg), rasterize(tintedSvg)]);
          if (signal.aborted) return;
          const { data, width, height } = await ask({ pattern, plain, tinted }, signal);
          if (signal.aborted) return;
          Object.assign(colorRef.current, { width, height });
          colorRef.current.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
          setIsColored(true);
        } catch (_) {
        }
      };
      hang().catch(() => { if (!signal.aborted && onFail) onFail(); });
      return () => {
        control.abort();
        if (made) URL.revokeObjectURL(made);
      };
    }, [kind, seed, level]);
    return url && e("span", { className: "pattern" },
      e("canvas", { ref: colorRef, className: "pattern__color" + (isColored ? " is-ready" : ""), "aria-hidden": "true" }),
      e("img", { src: url, alt: "", draggable: "false" })
    );
  }

  // 첫 화면에서 저절로 다른 무늬로 바뀌는 견본. 보이지 않는 동안에는 쉰다.
  function EndlessLoop() {
    const ref = React.useRef(null);
    const [patterns, setPatterns] = React.useState([]);
    React.useEffect(() => {
      let isVisible = false;
      let first = 0;
      let count = Math.floor(Math.random() * LOOP_KINDS.length);
      const step = () => {
        const next = { kind: LOOP_KINDS[count++ % LOOP_KINDS.length], seed: createSeed(), level: 1 };
        // 새 무늬가 다 그려질 때까지 앞의 무늬를 밑에 깔아 둔다.
        setPatterns((list) => [...list.slice(-1), next]);
      };
      // 눈에 들어올 때 비로소 불러온다.
      const observer = new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !first) first = window.setTimeout(step, LOOP_DELAY);
      });
      observer.observe(ref.current);
      const timer = window.Replay.prefersCalm() ? 0 : window.setInterval(() => { if (isVisible && first && !document.hidden) step(); }, LOOP_TIME);
      return () => {
        observer.disconnect();
        window.clearTimeout(first);
        window.clearInterval(timer);
      };
    }, []);
    return e("span", { ref, className: "patterns" }, patterns.map((pattern) => e(PatternImage, { key: pattern.seed, pattern })));
  }

  window.EndlessView = { load, createSeed, PatternImage, EndlessLoop };
})();
