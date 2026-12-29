// 손. 고른 도구(tool)에 따라 손의 움직임을 채우기, 붓질, 그러데이션, 지우개, 블렌딩, 색 집기로 바꾼다.
// 확대와 옮기기는 pan-zoom.js 가 맡고, 여기로는 그림에 닿은 움직임만 온다.
(function() {
  // 이만큼(화면 px) 움직이기 전에는 톡 누른 것으로 본다.
  const TAP_REACH = 5;
  // 손가락으로 가만히 누르고 있으면 그 자리의 색을 집는다 (ms).
  const HOLD_TIME = 460;
  // 선을 눌렀을 때 옆 칸을 찾아 보는 거리 (화면 px)
  const NEAR = 12;
  // 붓질의 첫머리를 가늘게 시작하는 거리 (화면 px)
  const TAPER = 16;
  // 손떨림을 누르는 정도. 1 이면 손을 그대로 따라간다.
  const FOLLOW = { pen: 0.82, mouse: 0.6, touch: 0.6 };
  // 펜을 이보다 눕히면(라디안) 넓고 옅게 칠한다.
  const TILTED = 0.75;
  const { LATEST, pickStrokeLook } = window.PaintEngine;
  // 이만큼(화면 px) 거꾸로 가면 손을 되돌린 것으로 본다. 손떨림은 치지 않는다.
  const TURN_BACK = 3;
  // 칠할 칸이 없는 자리에서 시작한 움직임
  const IDLE = { end() {} };

  // canvas 그림, session 색 엔진. onTrace 는 그림 위에 겹칠 안내(그러데이션의 방향과 집은 색), onPut 은 다시 그린 범위를 받는다.
  function createHand({ canvas, session, onFill, onRub, onPick, onTrace, onPut = () => {}, isCalm }) {
    const context = canvas.getContext("2d");
    const filler = window.Brush.createFiller({ canvas, session, onFill, onRub, onPut, isCalm });
    let doing = null;
    let frame = 0;
    let holdTimer = 0;

    const toPoint = ({ clientX, clientY }) => {
      const rect = canvas.getBoundingClientRect();
      const reach = session.width / rect.width;
      return { x: (clientX - rect.left) * reach, y: (clientY - rect.top) * reach, reach };
    };
    const put = (areas) => areas.forEach((area) => {
      const { minX, minY, maxX, maxY } = area;
      context.putImageData(new ImageData(session.pixels, session.width, session.height), 0, 0, minX, minY, maxX - minX + 1, maxY - minY + 1);
      onPut(area);
    });
    const later = (work) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (doing) work();
      });
    };

    // 칠할 수 있는 칸 안의 자리. 선을 눌렀으면 바로 옆 칸으로 옮긴다.
    const findStart = (point) => {
      const [x, y] = [Math.floor(point.x), Math.floor(point.y)];
      return session.labelAt(x, y) ? { x, y } : session.cellNear(x, y, Math.max(3, Math.round(point.reach * NEAR)));
    };

    // 마우스와 손가락에는 힘이 없으므로 빠르기로 흉내 낸다. 빨리 그을수록 가늘어진다.
    const createForce = (type) => {
      let force = type === "pen" ? null : 0.32;
      return (event, distance, elapsed, path) => {
        if (type === "pen") {
          const pressed = Math.pow(Math.max(0, event.pressure || 0), 0.75);
          force = force === null ? pressed : force + (pressed - force) * 0.5;
          return force;
        }
        const speed = distance / Math.max(1, elapsed);
        const steady = Math.max(0.4, 0.74 - speed * 0.13);
        force += (Math.min(steady, 0.32 + path / TAPER * 0.42) - force) * 0.35;
        return force;
      };
    };

    // 오가는 손이 지금 어느 쪽으로 가는지. 가는 길은 0, 돌아오는 길은 1 이다. 두 길의 소리가 다르다.
    const createSwing = () => {
      let [way, x, y, dx, dy] = [0, 0, 0, 0, 0];
      return (moveX, moveY) => {
        x += moveX;
        y += moveY;
        const far = Math.hypot(x, y);
        if (far < TURN_BACK) return way;
        if (x * dx + y * dy < 0) way = 1 - way;
        [dx, dy, x, y] = [x / far, y / far, 0, 0];
        return way;
      };
    };

    // ── 붓질: 붓, 지우개, 블렌딩 ──
    const startStroke = (event, paint) => {
      const point = toPoint(event);
      const start = findStart(point);
      if (!start) return IDLE;
      const { tool, medium, color, size, opacity, spin, isFree } = paint;
      const name = tool === "brush" ? medium : tool;
      const isTilted = event.pointerType === "pen" && Number.isFinite(event.altitudeAngle) && event.altitudeAngle < TILTED;
      const fill = { ...start, color, v: pickStrokeLook(name), w: isTilted ? Math.round(size * 2.4) : size };
      if (name !== "marker") fill.m = name;
      const strength = Math.round(opacity * (isTilted ? 0.55 : 1));
      if (strength < 100 && tool === "brush") fill.o = strength;
      if (spin) fill.r = spin;
      if (isFree) fill.f = 1;
      const stroke = session.openStroke(fill);
      const recorder = window.Stroke.createRecorder(Math.max(1.5, fill.w * 0.09), stroke.add);
      const follow = FOLLOW[event.pointerType] || FOLLOW.mouse;
      const force = createForce(event.pointerType);
      const swing = createSwing();
      let way = 0;
      let hand = point;
      let raw = point;
      let time = event.timeStamp;
      let path = 0;
      recorder.add(point.x, point.y, force(event, 0, 16, 0));
      later(() => put(stroke.flush()));
      const step = (next) => {
        const to = toPoint(next);
        const distance = Math.hypot(to.x - raw.x, to.y - raw.y) / point.reach;
        way = swing((to.x - raw.x) / point.reach, (to.y - raw.y) / point.reach);
        path += distance;
        hand = { x: hand.x + (to.x - hand.x) * follow, y: hand.y + (to.y - hand.y) * follow };
        recorder.add(hand.x, hand.y, force(next, distance, next.timeStamp - time, path));
        raw = to;
        time = next.timeStamp;
        return distance;
      };
      return {
        move(moved) {
          // 한 화면 사이에 지나간 자리까지 모두 받아 곡선이 각지지 않게 한다.
          const events = moved.getCoalescedEvents ? moved.getCoalescedEvents() : [];
          const distance = (events.length > 0 ? events : [moved]).reduce((sum, each) => sum + step(each), 0);
          if (distance > 0) onRub(distance, name, stroke.fullness(), way);
          later(() => put(stroke.flush()));
        },
        end() {
          // 지우개로 톡 누르면 칸을 통째로 비운다.
          if (tool === "erase" && path < TAP_REACH) {
            put(stroke.cancel());
            const wipe = { ...start, color: "#FFFFFF", m: "erase", v: LATEST };
            onFill(spin ? { ...wipe, r: spin } : wipe);
            return;
          }
          if (path > 0) recorder.add(raw.x, raw.y, 0.3);
          const { fill: done, areas } = stroke.end(recorder.end());
          put(areas);
          onFill(done);
        },
        cancel: () => put(stroke.cancel())
      };
    };

    // ── 그러데이션: 누른 자리에서 뗀 자리까지 두 색을 잇는다 ──
    const startGradient = (event, paint) => {
      const from = toPoint(event);
      const start = findStart(from);
      if (!start) return IDLE;
      const { color, second, medium, spin, isRound } = paint;
      let to = null;
      const createFill = (g) => ({
        ...start, color, to: second, g: g.map(Math.round), v: LATEST,
        ...(medium === "marker" ? {} : { m: medium }), ...(isRound ? { k: 1 } : {}), ...(spin ? { r: spin } : {})
      });
      const show = () => {
        const area = session.tryFill(createFill([from.x, from.y, to.x, to.y]));
        if (area) put([area]);
      };
      return {
        move(moved) {
          const point = toPoint(moved);
          if (!to && Math.hypot(point.x - from.x, point.y - from.y) < TAP_REACH * from.reach) return;
          to = point;
          onTrace({ kind: "line", from, to, color, second });
          later(show);
        },
        end() {
          onTrace(null);
          // 끌지 않고 누르기만 했으면 칸의 위에서 아래로 잇는다.
          const { minX, minY, maxX, maxY } = session.page.regions[session.labelAt(start.x, start.y)];
          const middle = (minX + maxX) / 2;
          const whole = isRound ? [middle, (minY + maxY) / 2, maxX, maxY] : [middle, minY, middle, maxY];
          onFill(createFill(to ? [from.x, from.y, to.x, to.y] : whole));
        },
        cancel() {
          onTrace(null);
          const area = session.tryFill(null);
          if (area) put([area]);
        }
      };
    };

    // ── 색 집기 ──
    const startPick = (event) => {
      let color = null;
      const look = (moved) => {
        const point = toPoint(moved);
        color = session.colorNear(Math.floor(point.x), Math.floor(point.y)) || color;
        onTrace({ kind: "pick", from: point, color });
      };
      look(event);
      return {
        move: look,
        end() {
          onTrace(null);
          if (color) onPick(color);
        },
        cancel: () => onTrace(null)
      };
    };

    const startFill = (event, paint) => {
      filler.start(event, paint);
      return { move: filler.move, end: filler.end, cancel: filler.cancel };
    };
    const STARTS = { fill: startFill, brush: startStroke, erase: startStroke, blend: startStroke, gradient: startGradient, pick: startPick };

    const stopHold = () => window.clearTimeout(holdTimer);
    return {
      start(event, paint) {
        const [x, y] = [event.clientX, event.clientY];
        doing = { x, y, ...(event.altKey ? startPick(event) : STARTS[paint.tool](event, paint)) };
        if (event.pointerType !== "touch" || paint.tool === "pick") return;
        // 손가락으로 가만히 누르고 있으면 하던 것을 거두고 색을 집는다. 칠한 자리에서만.
        const point = toPoint(event);
        if (!session.colorNear(Math.floor(point.x), Math.floor(point.y))) return;
        holdTimer = window.setTimeout(() => {
          if (!doing) return;
          if (doing.cancel) doing.cancel();
          doing = { x, y, ...startPick({ clientX: x, clientY: y }) };
          if (navigator.vibrate) navigator.vibrate(12);
        }, HOLD_TIME);
      },
      move(event) {
        if (!doing) return;
        if (Math.hypot(event.clientX - doing.x, event.clientY - doing.y) > TAP_REACH) stopHold();
        if (doing.move) doing.move(event);
      },
      end() {
        stopHold();
        const done = doing;
        doing = null;
        if (done) done.end();
      },
      // 두 번째 손가락이 닿으면 칠하려던 것이 아니다.
      cancel() {
        stopHold();
        const done = doing;
        doing = null;
        if (done && done.cancel) done.cancel();
      },
      sync: filler.sync,
      dispose() {
        stopHold();
        cancelAnimationFrame(frame);
        doing = null;
        filler.dispose();
      }
    };
  }

  window.Hand = { createHand };
})();
