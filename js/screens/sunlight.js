// 빛에 비추기. 유리로 칠한 그림을 창에 끼우고, 해를 끌어 바닥에 떨어진 색을 옮긴다 (js/ui/sunlight.js).
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { prefersCalm } = window.Replay;

  // 처음 비추는 해의 자리. 낮은 데서 떠올라 여기에 선다.
  const DAWN = { x: -0.6, y: 0 };
  const REST = { x: 0.26, y: 0.32 };
  const DAWN_TIME = 2400;
  const STEP_TIME = 240;
  // 화살표 키를 한 번 누를 때 옮기는 만큼
  const STEP = 0.14;
  const ARROWS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] };
  const HINT_DELAY = 1500;
  // 이어 그리는 간격(ms)이 이보다 길면 버거운 기기다. 세 번 이어지면 그리는 크기를 줄인다.
  const SLOW_FRAME = 42;
  const LEAST_SHARE = 0.5;

  const settle = (share) => 1 - (1 - share) ** 3;
  const keepIn = (value, low, high) => Math.min(high, Math.max(low, value));

  // 노을과 밤의 빛은 종이에 입히는 것이라, 진짜 빛에 비출 때는 뺀다.
  function dropLight({ light, ...rest }) {
    return Object.keys(rest).length > 0 ? rest : undefined;
  }

  function SunlightScreen({ art, fills, finish, onBack, onSave, onFail }) {
    const canvasRef = React.useRef(null);
    const headRef = React.useRef(null);
    // 그림, 장면, 지금 해의 자리, 움직이는 중인 일
    const roomRef = React.useRef({ sun: DAWN, power: 0, move: null, frame: 0, share: 1, slow: 0 });
    const [isReady, setIsReady] = React.useState(false);
    const [showsHint, setShowsHint] = React.useState(false);

    const draw = () => {
      const { scene, sun, power, top } = roomRef.current;
      scene.draw({ sun, power, top });
    };
    // 화면 크기에 맞추고, 크기를 바꾸면 그림이 지워지므로 바로 다시 그린다.
    const fit = () => {
      const room = roomRef.current;
      const { width, height } = canvasRef.current.getBoundingClientRect();
      if (!width || !height) return;
      room.scene.resize(width, height, room.share);
      room.top = (headRef.current.getBoundingClientRect().bottom + 8) / height;
      draw();
    };
    // 해가 저절로 움직이는 동안에만 잰다. 손으로 끌 때는 천천히 끌어도 간격이 길어진다.
    const keepPace = (now) => {
      const room = roomRef.current;
      const gap = now - room.last;
      room.last = now;
      // 멈췄다가 다시 그린 사이는 세지 않는다.
      room.slow = gap > SLOW_FRAME && gap < 400 ? room.slow + 1 : 0;
      if (room.slow < 3 || room.share <= LEAST_SHARE) return;
      room.share = Math.max(LEAST_SHARE, room.share * 0.75);
      room.slow = 0;
      fit();
    };
    const tick = (now) => {
      const room = roomRef.current;
      room.frame = 0;
      if (room.move) {
        keepPace(now);
        const { from, to, start, time } = room.move;
        const share = time > 0 ? keepIn((now - start) / time, 0, 1) : 1;
        const eased = settle(share);
        room.sun = { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
        room.power = Math.min(1, from.power + (1 - from.power) * share * 1.8);
        if (share === 1) room.move = null;
      }
      draw();
      if (room.move) redraw();
    };
    const redraw = () => {
      const room = roomRef.current;
      if (room.scene && !room.frame) room.frame = requestAnimationFrame(tick);
    };
    const moveSun = (to, time) => {
      const room = roomRef.current;
      room.move = { from: { ...room.sun, power: room.power }, to, start: performance.now(), time: prefersCalm() ? 0 : time };
      redraw();
    };

    React.useEffect(() => {
      const canvas = canvasRef.current;
      const room = roomRef.current;
      let isLeft = false;
      let hint = 0;
      const observer = new ResizeObserver(fit);
      const handleLost = (event) => event.preventDefault();
      const handleRestored = () => {
        room.scene.rebuild();
        redraw();
      };
      window.SaveImage.renderArtwork(art, fills, finish ? dropLight(finish) : undefined).then((picture) => {
        if (isLeft) return;
        room.picture = picture;
        room.scene = window.Sunlight.createScene(canvas, picture);
        canvas.addEventListener("webglcontextlost", handleLost);
        canvas.addEventListener("webglcontextrestored", handleRestored);
        fit();
        observer.observe(canvas);
        setIsReady(true);
        moveSun(REST, DAWN_TIME);
        hint = window.setTimeout(() => setShowsHint(true), prefersCalm() ? 0 : HINT_DELAY);
      }).catch(() => { if (!isLeft) onFail(); });
      return () => {
        isLeft = true;
        window.clearTimeout(hint);
        observer.disconnect();
        cancelAnimationFrame(room.frame);
        canvas.removeEventListener("webglcontextlost", handleLost);
        canvas.removeEventListener("webglcontextrestored", handleRestored);
        if (room.scene) room.scene.dispose();
      };
    }, []);

    React.useEffect(() => {
      const press = (event) => {
        if (event.key === "Escape") onBack();
        const arrow = ARROWS[event.key];
        if (!arrow || event.metaKey || event.ctrlKey || event.altKey) return;
        event.preventDefault();
        const room = roomRef.current;
        const from = room.move ? room.move.to : room.sun;
        moveSun({ x: keepIn(from.x + arrow[0], -1, 1), y: keepIn(from.y + arrow[1], 0, 1) }, STEP_TIME);
        setShowsHint(false);
      };
      window.addEventListener("keydown", press);
      return () => window.removeEventListener("keydown", press);
    }, []);

    const grab = (event) => {
      const room = roomRef.current;
      if (!room.scene || room.hold || event.button > 0) return;
      const { left, top, width, height } = canvasRef.current.getBoundingClientRect();
      const toPoint = ({ clientX, clientY }) => [clientX - left, clientY - top];
      room.move = null;
      room.power = 1;
      room.hold = { id: event.pointerId, toPoint, follow: window.Sunlight.grab({ width, height, tall: room.scene.tall, top: room.top, at: toPoint(event), sun: room.sun }) };
      canvasRef.current.setPointerCapture(event.pointerId);
      redraw();
    };
    const drag = (event) => {
      const room = roomRef.current;
      if (!room.hold || room.hold.id !== event.pointerId) return;
      room.sun = room.hold.follow(room.hold.toPoint(event));
      setShowsHint(false);
      redraw();
    };
    const release = (event) => {
      const room = roomRef.current;
      if (room.hold && room.hold.id === event.pointerId) room.hold = null;
    };

    return e("main", { className: "screen sunlight" },
      e("canvas", {
        ref: canvasRef,
        className: "sunlight__room" + (isReady ? " is-on" : ""),
        role: "img",
        "aria-label": `빛에 비추는 ${art.title}. 화살표 키로 해를 움직여요`,
        onPointerDown: grab,
        onPointerMove: drag,
        onPointerUp: release,
        onPointerCancel: release
      }),
      e("header", { ref: headRef, className: "sunlight__bar" },
        e("button", { type: "button", className: "icon-btn", onClick: onBack, "aria-label": "그림으로" }, e(Icon, { name: "back", size: 26 })),
        e("button", { type: "button", className: "view-btn", disabled: !isReady, onClick: () => onSave(() => window.Sunlight.takePicture(roomRef.current.picture, roomRef.current.sun)) }, e(Icon, { name: "save", size: 20 }), "이미지 저장")
      ),
      e("p", { className: "sunlight__hint" + (showsHint ? " is-on" : "") }, e("span", null, "해를 끌어 보세요"))
    );
  }

  window.SunlightScreen = SunlightScreen;
})();
