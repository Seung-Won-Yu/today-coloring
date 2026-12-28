// 한 손가락 누르기·끌기, 두 손가락 확대, 마우스 끌기·휠 확대를 한곳에서 처리한다.
(function() {
  const { HOME, clampView, zoomAround, centerOn, clampScale } = window.Viewport;
  const DRAG_THRESHOLD = 8;

  function usePanZoom({ areaRef, boxRef, onTap }) {
    const viewRef = React.useRef(HOME);
    const onTapRef = React.useRef(onTap);
    const [isZoomed, setIsZoomed] = React.useState(false);
    onTapRef.current = onTap;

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

    const applyView = (view, animated) => {
      viewRef.current = view;
      const box = boxRef.current;
      box.classList.toggle("is-gliding", Boolean(animated));
      box.style.transform = view.scale === 1 ? "" : `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
      setIsZoomed(view.scale > 1);
    };

    React.useEffect(() => {
      const area = areaRef.current;
      const pointers = new Map();
      let tap = null;
      let gesture = null;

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
      const handleDown = (event) => {
        if (event.pointerType === "mouse" && event.button !== 0 || pointers.size >= 2) return;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        // 두 번째 손가락이 닿으면 누르기가 아니라 확대다. 모두 뗄 때까지 칠하지 않는다.
        tap = pointers.size === 1 ? { x: event.clientX, y: event.clientY } : null;
        startGesture();
      };
      const handleMove = (event) => {
        if (!pointers.has(event.pointerId)) return;
        const point = { x: event.clientX, y: event.clientY };
        pointers.set(event.pointerId, point);
        if (tap) {
          if (Math.hypot(point.x - tap.x, point.y - tap.y) <= DRAG_THRESHOLD) return;
          tap = null;
          area.classList.add("is-panning");
        }
        moveGesture();
      };
      const handleUp = (event) => {
        if (!pointers.delete(event.pointerId)) return;
        area.classList.remove("is-panning");
        const point = tap;
        tap = null;
        if (pointers.size > 0) startGesture();
        else if (point && event.type === "pointerup") onTapRef.current(point.x, point.y);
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
      area.addEventListener("pointerdown", handleDown);
      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleUp);
      area.addEventListener("wheel", handleWheel, { passive: false });
      window.addEventListener("resize", keepInside);
      return () => {
        area.removeEventListener("pointerdown", handleDown);
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
        area.removeEventListener("wheel", handleWheel);
        window.removeEventListener("resize", keepInside);
      };
    }, []);

    // 그림 안의 한 점(0~1 비율)을 가운데로 가져온다. 배율을 주지 않으면 처음 크기로 돌아간다.
    const focus = (point, scale = 1) => {
      const { box, area } = measure();
      applyView(scale > 1 ? centerOn(point, box, area, scale) : HOME, true);
    };

    return { isZoomed, focus, measure };
  }

  window.PanZoom = { usePanZoom };
})();
