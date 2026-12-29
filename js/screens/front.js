// 첫 장면. 화면 폭을 가득 채운 오늘의 그림이 붓이 지나가듯 칠해지고, 문지르면 남은 자리도 칠해진다.
// 칠하는 엔진을 부르지 않는다. 다 칠한 그림을 덮어 두고 붓이 지나간 자리만 걷어 내므로, 앱이 켜지자마자 움직인다.
(function() {
  const e = React.createElement;
  const { prefersCalm } = window.Replay;
  // 그림을 다시 구우면 올린다 (scripts/guides.html).
  const FRONT_VERSION = "1";
  // 넓은 화면은 옆으로 넓게 찍은 그림을, 세로로 긴 화면은 원래 도안을 쓴다.
  const SHAPES = { wide: { width: 1920, height: 900 }, tall: { width: 896, height: 1200 } };
  const TALL_UNDER = 0.9;
  // 붓이 지나간 자국(mask)은 그림의 절반 크기로 적는다.
  const MASK_SCALE = 0.5;
  const MOST_DENSITY = 2;

  const pathOf = (art, shape) => {
    const front = `assets/images/front/${art.id}`;
    return shape === "tall" ? { lines: art.src, painted: `${front}-tall.webp?v=${FRONT_VERSION}` } : { lines: `${front}.svg?v=${FRONT_VERSION}`, painted: `${front}.webp?v=${FRONT_VERSION}` };
  };

  function loadImage(src) {
    const image = new Image();
    image.fetchPriority = "high";
    image.src = src;
    return image.decode().then(() => image);
  }

  // ── 붓 ── 안쪽은 물감이 넉넉해 고르게 덮이고, 가장자리의 털은 저마다 말랐다 젖었다 하며 갈라진다.
  const BRISTLES = 72;
  function createBrush(radius) {
    const bristles = Array.from({ length: BRISTLES }, (_, index) => {
      const at = (index + 0.5) / BRISTLES * 2 - 1;
      const outer = Math.max(0, (Math.abs(at) - 0.5) / 0.5);
      return { at: at * (1 + (Math.random() - 0.5) * 0.12), wide: radius / BRISTLES * (3.4 - outer * 1.6 + Math.random() * 1.6), start: Math.random() * 7, pace: 0.006 + Math.random() * 0.012, dry: outer ** 1.5 * 0.95 };
    });
    let [last, facing, gone] = [null, null, 0];
    return {
      lift() { last = null; facing = null; },
      // 지나간 자국을 그리고, 바뀐 자리의 둘레를 돌려준다.
      move(context, x, y, press = 1) {
        const from = last || { x: x - 0.5, y: y - 0.5 };
        const length = Math.hypot(x - from.x, y - from.y);
        if (last && length < 1) return null;
        const way = { x: (x - from.x) / (length || 1), y: (y - from.y) / (length || 1) };
        // 손이 방향을 바꿔도 붓은 천천히 따라 돈다.
        const before = facing || way;
        const mixed = { x: before.x * 0.55 + way.x * 0.45, y: before.y * 0.55 + way.y * 0.45 };
        const size = Math.hypot(mixed.x, mixed.y) || 1;
        facing = size < 0.2 ? way : { x: mixed.x / size, y: mixed.y / size };
        const reach = radius * press;
        bristles.forEach(({ at, wide, start, pace, dry }) => {
          const wet = 0.5 + 0.5 * Math.sin(start + gone * pace) - dry;
          if (dry > 0 && wet < 0) return;
          context.globalAlpha = dry > 0 ? Math.min(1, 0.35 + wet * 2.4) : 1;
          context.lineWidth = wide * press;
          context.beginPath();
          context.moveTo(from.x - before.y * at * reach, from.y + before.x * at * reach);
          context.lineTo(x - facing.y * at * reach, y + facing.x * at * reach);
          context.stroke();
        });
        context.globalAlpha = 1;
        last = { x, y };
        gone += length;
        const far = reach + radius * 0.1;
        return { left: Math.min(from.x, x) - far, top: Math.min(from.y, y) - far, right: Math.max(from.x, x) + far, bottom: Math.max(from.y, y) + far };
      }
    };
  }

  // 저절로 칠해지는 길. 오가며 문지르듯 그림을 가로지른다. 넓은 그림은 제목이 놓이는 왼쪽을, 세로 그림은 아래쪽을 덜 칠해 선을 남긴다.
  const ROUTES = {
    wide: { passes: 9, time: 2900, at: (pass, share) => ({ x: 1.02 - pass * 0.079 + (share - 0.5) * 0.18, y: share }), radius: 0.088 },
    tall: { passes: 8, time: 2600, at: (pass, share) => ({ x: share, y: 0.02 + pass * 0.088 + (0.5 - share) * 0.1 }), radius: 0.12 }
  };
  const easeTurn = (t) => 0.5 - Math.cos(t * Math.PI) / 2;
  function findOnRoute({ passes, at }, share) {
    const pass = Math.min(passes - 1e-6, share * passes);
    const index = Math.floor(pass);
    const along = easeTurn(pass - index);
    const over = -0.08 + (index % 2 ? 1 - along : along) * 1.16;
    // 되돌아오는 동안에도 조금씩 앞으로 나아간다.
    return at(index + along * 0.9, over);
  }

  // 앱을 켜 둔 동안에는 칠한 자국을 기억한다. 다른 화면에 다녀와도 처음부터 다시 칠하지 않는다.
  const kept = new Map();
  function keepMask(id, shape) {
    const key = id + shape;
    if (!kept.has(key)) {
      kept.clear();
      const { width, height } = SHAPES[shape];
      const canvas = Object.assign(document.createElement("canvas"), { width: width * MASK_SCALE, height: height * MASK_SCALE });
      const context = canvas.getContext("2d");
      context.lineCap = "round";
      kept.set(key, { canvas, context, isPlayed: false });
    }
    return kept.get(key);
  }

  // 그림판 하나를 맡는다. node 는 첫 장면의 틀, view 는 칠한 그림이 보이는 캔버스
  function createFrontPaint({ node, view, shape, painted, mask }) {
    const { width, height } = SHAPES[shape];
    const context = view.getContext("2d");
    const route = ROUTES[shape];
    const { passes, time } = route;
    const sheet = document.createElement("canvas");
    let place = null;
    let dirty = null;
    let frame = 0;
    let startedAt = 0;
    const brush = createBrush(width * MASK_SCALE * route.radius);
    const hand = createBrush(width * MASK_SCALE * route.radius * 0.72);

    const mark = (area) => {
      if (!area) return;
      dirty = dirty ? { left: Math.min(dirty.left, area.left), top: Math.min(dirty.top, area.top), right: Math.max(dirty.right, area.right), bottom: Math.max(dirty.bottom, area.bottom) } : area;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const whole = { left: 0, top: 0, right: width * MASK_SCALE, bottom: height * MASK_SCALE };

    // 그림을 틀에 꽉 채워 놓는 자리와 배율 (object-fit: cover 와 같다)
    const measure = () => {
      const box = node.getBoundingClientRect();
      const density = Math.min(MOST_DENSITY, window.devicePixelRatio || 1);
      const [w, h] = [Math.round(box.width * density), Math.round(box.height * density)];
      if (!w || !h || place && place.w === w && place.h === h) return;
      const scale = Math.max(w / width, h / height);
      place = { w, h, scale, left: (w - width * scale) / 2, top: (h - height * scale) / 2, density };
      [view.width, view.height, sheet.width, sheet.height] = [w, h, w, h];
      const paper = sheet.getContext("2d");
      paper.imageSmoothingQuality = "high";
      paper.drawImage(painted, place.left, place.top, width * scale, height * scale);
      mark(whole);
    };

    const flush = () => {
      if (!dirty || !place) return;
      const step = place.scale / MASK_SCALE;
      const x = Math.max(0, Math.floor(place.left + dirty.left * step));
      const y = Math.max(0, Math.floor(place.top + dirty.top * step));
      const w = Math.min(place.w, Math.ceil(place.left + dirty.right * step)) - x;
      const h = Math.min(place.h, Math.ceil(place.top + dirty.bottom * step)) - y;
      dirty = null;
      if (w <= 0 || h <= 0) return;
      context.save();
      context.beginPath();
      context.rect(x, y, w, h);
      context.clip();
      context.clearRect(x, y, w, h);
      context.drawImage(sheet, x, y, w, h, x, y, w, h);
      context.globalCompositeOperation = "destination-in";
      context.drawImage(mask.canvas, place.left, place.top, width * place.scale, height * place.scale);
      context.restore();
    };

    // 저절로 칠하기는 시간으로 나아간다. 화면이 늦게 그려져도 자국이 끊기지 않게 사이를 잘게 잇는다.
    let doneShare = 0;
    const playTo = (share) => {
      const steps = Math.max(1, Math.ceil((share - doneShare) * passes * 26));
      const from = doneShare;
      for (let step = 1; step <= steps; step++) {
        const spot = findOnRoute(route, from + (share - from) * step / steps);
        mark(brush.move(mask.context, spot.x * width * MASK_SCALE, spot.y * height * MASK_SCALE));
      }
      doneShare = share;
    };
    function tick(now) {
      frame = 0;
      if (startedAt) {
        const share = Math.min(1, Math.max(0, (now - startedAt) / time));
        if (share > doneShare) playTo(share);
        if (share < 1) frame = requestAnimationFrame(tick);
        else {
          startedAt = 0;
          mask.isPlayed = true;
        }
      }
      flush();
    }

    const toMask = ({ clientX, clientY }) => {
      const box = node.getBoundingClientRect();
      const step = place.density * MASK_SCALE / place.scale;
      return [((clientX - box.left) - place.left / place.density) * step, ((clientY - box.top) - place.top / place.density) * step];
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();

    return {
      play(delay) {
        if (mask.isPlayed) return;
        startedAt = performance.now() + delay;
        if (!frame) frame = requestAnimationFrame(tick);
      },
      showAll() {
        mask.context.fillRect(0, 0, mask.canvas.width, mask.canvas.height);
        mask.isPlayed = true;
        mark(whole);
      },
      rub: (event) => { if (place) mark(hand.move(mask.context, ...toMask(event))); },
      lift: () => hand.lift(),
      dispose() {
        cancelAnimationFrame(frame);
        observer.disconnect();
        // 칠하다 말고 떠났으면 다음에는 다 칠한 데서 이어 본다.
        if (startedAt) playTo(1);
        mask.isPlayed = true;
      }
    };
  }

  // 손가락은 옆으로 문지를 때만 칠한다. 위아래로 움직이면 화면이 넘어간다 (css 의 touch-action).
  function useRubbing(nodeRef, paintRef) {
    React.useEffect(() => {
      const node = nodeRef.current;
      const rub = (event) => {
        const paint = paintRef.current;
        if (!paint) return;
        const moves = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
        (moves.length > 0 ? moves : [event]).forEach(paint.rub);
      };
      const lift = () => { if (paintRef.current) paintRef.current.lift(); };
      const stops = ["pointerleave", "pointerup", "pointercancel"];
      node.addEventListener("pointermove", rub, { passive: true });
      stops.forEach((name) => node.addEventListener(name, lift));
      return () => {
        node.removeEventListener("pointermove", rub);
        stops.forEach((name) => node.removeEventListener(name, lift));
      };
    }, []);
  }

  const START_DELAY = 250;
  const shapeOf = () => window.innerWidth / (window.innerHeight * 0.7) < TALL_UNDER ? "tall" : "wide";

  function FrontPicture({ art, children }) {
    const nodeRef = React.useRef(null);
    const viewRef = React.useRef(null);
    const paintRef = React.useRef(null);
    const [shape, setShape] = React.useState(shapeOf);
    const [isLined, setIsLined] = React.useState(false);
    // 인터넷이 없어 그림을 받지 못했을 때. 빈 자리를 줄이고 제목과 단추만 둔다.
    const [isBare, setIsBare] = React.useState(false);
    useRubbing(nodeRef, paintRef);
    React.useEffect(() => {
      const update = () => setShape(shapeOf());
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }, []);
    const paths = pathOf(art, shape);
    React.useEffect(() => {
      let isGone = false;
      const loading = loadImage(paths.painted);
      window.Late.waitFor(loading);
      loading.then((painted) => {
        if (isGone) return;
        setIsBare(false);
        const paint = createFrontPaint({ node: nodeRef.current, view: viewRef.current, shape, painted, mask: keepMask(art.id, shape) });
        paintRef.current = paint;
        if (prefersCalm()) paint.showAll();
        else paint.play(START_DELAY);
      }).catch(() => { if (!isGone) setIsBare(true); });
      return () => {
        isGone = true;
        if (paintRef.current) paintRef.current.dispose();
        paintRef.current = null;
      };
    }, [art.id, shape]);
    return e("section", { ref: nodeRef, className: "front" + (isBare ? " front--bare" : ""), "data-picture": art.id, "aria-label": `오늘의 그림, ${art.title}` },
      e("img", { key: paths.lines, className: "front__lines" + (isLined ? " is-in" : ""), src: paths.lines, alt: "", draggable: "false", fetchpriority: "high", onLoad: () => setIsLined(true) }),
      e("canvas", { key: shape, ref: viewRef, className: "front__paint", "aria-hidden": "true" }),
      e("span", { className: "front__shade", "aria-hidden": "true" }),
      children
    );
  }

  window.Front = { FrontPicture, pathOf, shapeOf };
})();
