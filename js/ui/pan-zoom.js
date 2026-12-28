// 한 손가락은 칠하기(또는 옮기기), 두 손가락은 확대·이동, 휠은 확대. 손짓을 한곳에서 처리한다.
// 두 손가락으로 톡 누르면 되돌리고, 세 손가락이면 다시 실행한다. 펜을 쓰기 시작하면 손가락은 그림을 옮기기만 한다.
(function() {
  const { HOME, clampView, zoomAround, centerOn, clampScale } = window.Viewport;
  const DRAG_THRESHOLD = 8;
  // 움직임이 멎고 이만큼 지나면 확대한 그림을 또렷하게 다시 그린다. 미끄러질 때는 CSS 의 .28s 가 끝난 뒤다.
  const SETTLE_DELAY = { drag: 140, glide: 320 };
  // 보이는 자리보다 이만큼(px) 넓게 알려 준다. 가장자리에서 또렷한 선이 끊겨 보이지 않게 한다.
  const SPARE = 6;
  // 여러 손가락으로 톡 누른 것으로 보는 시간(ms)과 움직임(px)
  const TAP_TIME = 280;
  const TAP_SLIP = 12;

  // getBrush  칠하는 붓을 돌려주는 함수. start·move·end·cancel 을 부른다.
  // paint     붓에 넘기는 것 (hand.js)
  // paperWidth  그림의 원래 폭. 화면에서 몇 배로 보이는지(--unit)를 재는 데 쓴다.
  // drags     한 손가락으로 끌면 "paint" 는 칠하고, "pan" 은 그림을 옮긴다. 마우스 휠을 누른 채 끌어도 옮긴다.
  // onSettle  움직임이 멎으면 화면에 보이는 자리를 알려 준다. { x, y, width, height } 는 그림에서의 비율, scale 은 배율. 확대하지 않았으면 null
  function usePanZoom({ areaRef, boxRef, getBrush, paint, drags, paperWidth, onSettle, onTwoFingerTap, onThreeFingerTap }) {
    const viewRef = React.useRef(HOME);
    const optionsRef = React.useRef(null);
    const [isZoomed, setIsZoomed] = React.useState(false);
    const settleTimerRef = React.useRef(0);
    optionsRef.current = { getBrush, paint, drags, paperWidth, onSettle, onTwoFingerTap, onThreeFingerTap };

    const measure = () => {
      const area = areaRef.current;
      const box = boxRef.current;
      const style = window.getComputedStyle(area);
      const left = parseFloat(style.paddingLeft);
      const top = parseFloat(style.paddingTop);
      return {
        box: { left: box.offsetLeft, top: box.offsetTop, width: box.offsetWidth, height: box.offsetHeight },
        area: { left, top, width: area.clientWidth - left - parseFloat(style.paddingRight), height: area.clientHeight - top - parseFloat(style.paddingBottom) }
      };
    };

    const settle = () => {
      const { scale, x, y } = viewRef.current;
      boxRef.current.classList.remove("is-shifting");
      if (scale === 1) {
        optionsRef.current.onSettle(null);
        return;
      }
      const { box } = measure();
      const span = (start, length, visible) => {
        const from = Math.max(0, (-SPARE - start) / length);
        return [from, Math.min(1, (visible + SPARE - start) / length) - from];
      };
      const [left, width] = span(box.left + x, box.width * scale, areaRef.current.clientWidth);
      const [top, height] = span(box.top + y, box.height * scale, areaRef.current.clientHeight);
      optionsRef.current.onSettle({ x: left, y: top, width, height, scale });
    };

    const applyView = (view, animated) => {
      viewRef.current = view;
      const box = boxRef.current;
      box.classList.add("is-shifting");
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(settle, animated ? SETTLE_DELAY.glide : SETTLE_DELAY.drag);
      box.classList.toggle("is-gliding", Boolean(animated));
      box.style.transform = view.scale === 1 ? "" : `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
      box.style.setProperty("--unit", (box.offsetWidth / optionsRef.current.paperWidth * view.scale).toFixed(4));
      setIsZoomed(view.scale > 1);
    };

    React.useEffect(() => {
      const area = areaRef.current;
      const pointers = new Map();
      let tap = null;
      let brush = null;
      let gesture = null;
      let hasPen = false;
      // 여러 손가락이 닿은 한 번의 손짓. 톡 누른 것인지 보려고 센다.
      let touch = null;

      const toLocal = (point) => {
        const rect = area.getBoundingClientRect();
        return { x: point.x - rect.left, y: point.y - rect.top };
      };
      // 손가락 수가 바뀔 때마다 그 순간의 화면을 기준으로 다시 잡아, 이어지는 동작이 튀지 않게 한다.
      const startGesture = () => {
        const points = Array.from(pointers.values());
        gesture = { view: viewRef.current, points, ...measure() };
      };
      const moveGesture = () => {
        const points = Array.from(pointers.values());
        if (!gesture || points.length !== gesture.points.length) return;
        const [a, b] = gesture.points;
        const [c, d] = points;
        let view;
        if (points.length === 1) {
          view = { ...gesture.view, x: gesture.view.x + c.x - a.x, y: gesture.view.y + c.y - a.y };
        } else {
          const middle = (p, q) => toLocal({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
          const spread = (p, q) => Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
          view = zoomAround(gesture.view, gesture.box, middle(a, b), middle(c, d), gesture.view.scale * spread(c, d) / spread(a, b));
        }
        applyView(clampView(view, gesture.box, gesture.area));
      };
      // 끌어 옮긴 뒤 손을 떼면 브라우저가 누른 것으로도 알려 준다. 그림 위에서는 그 한 번을 넘긴다.
      let hasPanned = false;
      const skipClickAfterPan = (event) => {
        if (hasPanned && boxRef.current.contains(event.target)) event.stopPropagation();
        hasPanned = false;
      };
      const handleDown = (event) => {
        const isWheelButton = event.pointerType === "mouse" && event.button === 1;
        if (event.pointerType === "mouse" && event.button !== 0 && !isWheelButton) return;
        if (event.pointerType === "pen") hasPen = true;
        // 펜으로 긋는 동안 닿은 손바닥은 못 본 척한다.
        if (brush && hasPen && event.pointerType === "touch") return;
        if (event.pointerType === "touch") {
          if (pointers.size === 0) touch = { count: 0, since: event.timeStamp, slip: 0 };
          if (touch) touch.count += 1;
        }
        if (pointers.size >= 2) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        // 두 번째 손가락이 닿으면 칠하기가 아니라 확대다. 모두 뗄 때까지 칠하지 않는다.
        const isFirst = pointers.size === 1;
        if (isFirst) hasPanned = false;
        const options = optionsRef.current;
        const isMover = isWheelButton || hasPen && event.pointerType === "touch";
        tap = isFirst ? { x: event.clientX, y: event.clientY } : null;
        if (isWheelButton) event.preventDefault();
        if (brush) brush.cancel();
        brush = isFirst && !isMover && options.drags === "paint" && boxRef.current.contains(event.target) ? options.getBrush() : null;
        if (brush) brush.start(event, options.paint);
        startGesture();
      };
      const handleMove = (event) => {
        if (!pointers.has(event.pointerId)) return;
        const point = { x: event.clientX, y: event.clientY };
        const before = pointers.get(event.pointerId);
        if (touch) touch.slip += Math.hypot(point.x - before.x, point.y - before.y);
        pointers.set(event.pointerId, point);
        if (brush) {
          brush.move(event);
          return;
        }
        if (tap) {
          if (Math.hypot(point.x - tap.x, point.y - tap.y) <= DRAG_THRESHOLD) return;
          tap = null;
          hasPanned = true;
          area.classList.add("is-panning");
        }
        moveGesture();
      };
      const handleUp = (event) => {
        if (!pointers.delete(event.pointerId)) return;
        area.classList.remove("is-panning");
        tap = null;
        if (pointers.size > 0) startGesture();
        else if (brush) {
          if (event.type === "pointerup") brush.end();
          else brush.cancel();
        } else if (touch && touch.count > 1 && event.type === "pointerup" && event.timeStamp - touch.since < TAP_TIME && touch.slip < TAP_SLIP) {
          const { onTwoFingerTap: undo, onThreeFingerTap: redo } = optionsRef.current;
          if (touch.count === 2) undo();
          else redo();
        }
        if (pointers.size === 0) {
          brush = null;
          touch = null;
        }
      };
      const handleWheel = (event) => {
        event.preventDefault();
        const { box, area: visible } = measure();
        const pointer = toLocal({ x: event.clientX, y: event.clientY });
        const scale = clampScale(viewRef.current.scale * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002)));
        applyView(clampView(zoomAround(viewRef.current, box, pointer, pointer, scale), box, visible));
      };
      const keepInside = () => {
        const { box, area: visible } = measure();
        applyView(clampView(viewRef.current, box, visible));
      };
      // 화면을 돌리거나 도구 받침의 높이가 달라져 그림 크기가 바뀔 때마다 다시 맞춘다.
      const sizes = new ResizeObserver(keepInside);
      sizes.observe(area);
      sizes.observe(boxRef.current);
      area.addEventListener("pointerdown", handleDown);
      area.addEventListener("click", skipClickAfterPan, true);
      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleUp);
      area.addEventListener("wheel", handleWheel, { passive: false });
      return () => {
        window.clearTimeout(settleTimerRef.current);
        sizes.disconnect();
        area.removeEventListener("pointerdown", handleDown);
        area.removeEventListener("click", skipClickAfterPan, true);
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
        area.removeEventListener("wheel", handleWheel);
      };
    }, []);

    // 그림 안의 한 점(0~1 비율)을 가운데로 가져온다. 배율을 주지 않으면 처음 크기로 돌아간다.
    const focus = (point, scale = 1) => {
      const { box, area } = measure();
      applyView(scale > 1 ? centerOn(point, box, area, scale) : HOME, true);
    };

    // 보고 있는 자리의 가운데를 붙잡고 확대한다.
    const zoomBy = (ratio) => {
      const { box, area } = measure();
      const middle = { x: area.left + area.width / 2, y: area.top + area.height / 2 };
      applyView(clampView(zoomAround(viewRef.current, box, middle, middle, clampScale(viewRef.current.scale * ratio)), box, area), true);
    };

    return { isZoomed, focus, measure, zoomBy };
  }

  window.PanZoom = { usePanZoom };
})();
