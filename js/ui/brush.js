// 채우기. 문지른 자리부터 칸이 칠해지고, 손을 떼거나 어느 정도 채우면 나머지가 번지며 찬다.
// 문지르기 시작한 칸 밖으로 나가지 않으므로 선을 넘을 수 없다.
(function() {
  const FLOW_AT = 0.62;
  // 넓은 칸은 이만큼만 문질러도 나머지가 번진다 (그림 픽셀 넓이).
  const FLOW_AREA = 42000;
  // 옆 칸으로 넘어가면 앞 칸을 마저 채우고 이어 칠한다. 길이는 화면 px.
  //   LEAVE_AT   이만큼 칠했으면 넘어가는 즉시 옮긴다.
  //   AWAY       덜 칠했어도 이만큼 벗어나 있으면 옮긴다.
  //   KEEP_AT, KEEP_PATH  지나가다 이만큼 칠하거나 움직인 칸만 채운다. 그보다 적으면 손이 살짝 삐져나간 것으로 본다.
  //   STEP       빠르게 훑어도 칸을 건너뛰지 않도록 움직임을 이 길이로 나눠 본다.
  const LEAVE_AT = 0.2;
  const AWAY = 10;
  const KEEP_AT = 0.3;
  const KEEP_PATH = 18;
  const STEP = 6;
  // 이만큼 움직이기 전에는 문지르지 않는다. 확대하려고 댄 첫 손가락의 떨림으로 작은 칸이 칠해지지 않게 한다.
  const START_AT = 7;
  // 손이 이만큼(px) 되돌아오면 방향을 바꾼 것으로 본다.
  const TURN_BACK = 3;
  // 화면에서 보이는 붓 굵기(반지름 px)와 자국의 모양
  const TIPS = {
    pencil: { radius: 13, bristles: 16 },
    crayon: { radius: 15, bristles: 12 },
    water: { radius: 21, bristles: 0 },
    air: { radius: 24, bristles: 0 },
    marker: { radius: 16, bristles: 0 },
    oil: { radius: 19, bristles: 9 },
    glass: { radius: 17, bristles: 0 },
    metal: { radius: 13, bristles: 14 },
    glitter: { radius: 17, bristles: 18 }
  };

  // 오가는 길을 가린다. 손이 온 길로 되돌아갈 때마다 0 과 1 이 바뀐다.
  function createSwing() {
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
  }

  function createFiller({ canvas, session, onFill, onRub = () => {}, onPut = () => {}, isCalm = () => false }) {
    const context = canvas.getContext("2d");
    const mask = document.createElement("canvas");
    const maskContext = mask.getContext("2d");
    const ownFills = new WeakSet();
    const flows = new Set();
    let stroke = null;
    let waiting = null;
    let frame = 0;

    const toPoint = ({ clientX, clientY }) => {
      const rect = canvas.getBoundingClientRect();
      const reach = session.width / rect.width;
      return { x: (clientX - rect.left) * reach, y: (clientY - rect.top) * reach, reach };
    };
    const putPixels = (area) => {
      const { minX, minY, maxX, maxY } = area;
      context.putImageData(new ImageData(session.pixels, session.width, session.height), 0, 0, minX, minY, maxX - minX + 1, maxY - minY + 1);
      onPut(area);
    };
    const boundsOf = (layer) => ({ minX: layer.x, minY: layer.y, maxX: layer.x + layer.width - 1, maxY: layer.y + layer.height - 1 });
    const join = (a, b) => !a ? b : { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) };

    // 번지는 칸도, 문지르는 칸도 없을 때 실제 그림으로 맞춘다.
    const settle = () => {
      if (!waiting || flows.size > 0 || stroke && stroke.cell) return;
      putPixels(waiting);
      waiting = null;
    };

    const toImage = (layer) => {
      const image = document.createElement("canvas");
      image.width = layer.width;
      image.height = layer.height;
      image.getContext("2d").putImageData(new ImageData(layer.data, layer.width, layer.height), 0, 0);
      return image;
    };
    const openCell = (target) => {
      const { color, medium, look, spin } = stroke.paint;
      const fill = { x: Math.floor(target.x), y: Math.floor(target.y), color, v: look };
      if (medium !== "marker") fill.m = medium;
      if (spin) fill.r = spin;
      const layer = session.previewFill(fill);
      if (!layer) return;
      const image = toImage(layer);
      stroke.cell = { fill, layer, image, left: layer.points.slice(), total: Math.max(1, layer.points.length), touched: false, away: 0, inside: 0, isFirst: !stroke.hasCell };
      stroke.hasCell = true;
    };

    // 붓이 지나간 띠 모양으로 칠해질 겹을 오려 그림 위에 얹는다.
    const rub = (from, to) => {
      const { cell, tip, radius } = stroke;
      const { layer, image } = cell;
      const left = Math.max(layer.x, Math.floor(Math.min(from.x, to.x) - radius));
      const top = Math.max(layer.y, Math.floor(Math.min(from.y, to.y) - radius));
      const right = Math.min(layer.x + layer.width, Math.ceil(Math.max(from.x, to.x) + radius));
      const bottom = Math.min(layer.y + layer.height, Math.ceil(Math.max(from.y, to.y) + radius));
      if (right > left && bottom > top) {
        mask.width = right - left;
        mask.height = bottom - top;
        maskContext.translate(-left, -top);
        maskContext.lineCap = "round";
        const line = (dx, dy, width) => {
          maskContext.lineWidth = width;
          maskContext.beginPath();
          maskContext.moveTo(from.x + dx, from.y + dy);
          maskContext.lineTo(to.x + dx + 0.01, to.y + dy);
          maskContext.stroke();
        };
        if (tip.bristles) {
          // 색연필은 가느다란 줄 여러 가닥으로 그어, 겹쳐 문지를수록 빈틈이 메워진다.
          stroke.bristles.forEach(({ dx, dy, width }) => line(dx * radius, dy * radius, width * radius));
        } else line(0, 0, radius * 2);
        maskContext.globalCompositeOperation = "source-in";
        maskContext.drawImage(image, layer.x, layer.y);
        context.drawImage(mask, left, top);
        cell.touched = true;
      }
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = dx * dx + dy * dy || 1;
      cell.left = cell.left.filter((point) => {
        const t = Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length));
        return Math.hypot(point.x - from.x - dx * t, point.y - from.y - dy * t) > radius;
      });
    };
    const coverage = () => 1 - stroke.cell.left.length / stroke.cell.total;
    const isMeant = () => stroke.cell.isFirst || coverage() >= KEEP_AT || stroke.cell.inside >= KEEP_PATH;
    // 문지르다 만 자국은 원래 그림으로 되돌린다.
    const dropCell = () => {
      if (stroke.cell && stroke.cell.touched) waiting = join(waiting, boundsOf(stroke.cell.layer));
      stroke.cell = null;
    };
    const dropStroke = () => {
      if (stroke) dropCell();
      stroke = null;
    };

    const drawFlows = (now) => {
      frame = 0;
      flows.forEach((flow) => {
        const t = Math.max(0, Math.min(1, (now - flow.start) / flow.duration));
        const spread = 1 - Math.pow(1 - t, 2.4);
        context.save();
        if (t < 1) {
          context.beginPath();
          context.arc(flow.x, flow.y, flow.from + (flow.to - flow.from) * spread, 0, Math.PI * 2);
          context.clip();
        }
        context.drawImage(flow.image, flow.layer.x, flow.layer.y);
        context.restore();
        if (t === 1) flows.delete(flow);
      });
      if (flows.size > 0) frame = requestAnimationFrame(drawFlows);
      else settle();
    };

    const completeCell = (point) => {
      const { cell, radius } = stroke;
      const { fill, layer, image } = cell;
      stroke.cell = null;
      // 칠한 기록이 화면에 반영되기 전에 다음 움직임이 와도 같은 칸을 두 번 칠하지 않게 한다.
      const images = session.imagesOf(fill);
      images.forEach(({ label }) => stroke.filled.add(label));
      ownFills.add(fill);
      if (!isCalm()) {
        const flow = (layer, image, center, from) => {
          const farthest = Math.max(...[layer.x, layer.x + layer.width].flatMap((x) => [layer.y, layer.y + layer.height].map((y) => Math.hypot(x - center.x, y - center.y))));
          flows.add({ layer, image, x: center.x, y: center.y, from, to: farthest, start: performance.now(), duration: Math.max(240, Math.min(620, 200 + farthest * 0.9)) });
        };
        flow(layer, image, point, cell.touched ? radius * 0.6 : 0);
        // 대칭이면 짝이 되는 칸들도 저마다의 자리에서 함께 번진다.
        images.filter(({ label }) => label !== layer.label).forEach((twin) => {
          const other = session.previewFill(fill, twin.label);
          if (other) flow(other, toImage(other), twin, 0);
        });
        if (!frame) frame = requestAnimationFrame(drawFlows);
      }
      onFill(fill);
    };

    const brushTo = (point, length) => {
      const from = stroke.last;
      stroke.last = point;
      const x = Math.floor(point.x);
      const y = Math.floor(point.y);
      const under = session.emptyCellAt(x, y);
      const next = stroke.filled.has(under) ? 0 : under;
      const { cell } = stroke;
      if (cell) {
        rub(from, point);
        const done = coverage();
        const isInside = session.labelAt(x, y) === cell.layer.label;
        if (isInside) {
          cell.away = 0;
          cell.inside += length;
        } else cell.away += length;
        const isLeaving = next && !isInside && (done >= LEAVE_AT || cell.away >= AWAY);
        if (isLeaving && !isMeant()) {
          dropCell();
          settle();
        } else if (isLeaving || done >= FLOW_AT || done * cell.layer.size >= FLOW_AREA) completeCell(point);
      }
      if (!stroke.cell && next && !stroke.filled.has(next)) {
        openCell(point);
        if (stroke.cell) rub(point, point);
      }
    };

    const begin = (point, paint) => {
      const tip = TIPS[paint.medium] || TIPS.marker;
      stroke = { paint, tip, radius: tip.radius * point.reach, last: point, cell: null, filled: new Set(), isMoving: false, swing: createSwing(), fullness: 0 };
      stroke.bristles = Array.from({ length: tip.bristles }, (_, index) => {
        const angle = index * 2.4;
        const distance = Math.sqrt((index + 0.4) / tip.bristles) * 0.86;
        return { dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance, width: 0.3 + index % 3 * 0.09 };
      });
      const target = session.findTarget(Math.floor(point.x), Math.floor(point.y), paint.color, point.reach, paint.medium);
      if (target) openCell(target);
    };

    return {
      start(event, paint) {
        begin(toPoint(event), paint);
      },
      move(event) {
        if (!stroke) return;
        const point = toPoint(event);
        const from = stroke.last;
        const distance = Math.hypot(point.x - from.x, point.y - from.y);
        if (distance < (stroke.isMoving ? 1 : START_AT * point.reach)) return;
        stroke.isMoving = true;
        const way = stroke.swing((point.x - from.x) / point.reach, (point.y - from.y) / point.reach);
        const steps = Math.ceil(distance / point.reach / STEP);
        for (let step = 1; step <= steps; step++) {
          const share = step / steps;
          brushTo({ x: from.x + (point.x - from.x) * share, y: from.y + (point.y - from.y) * share }, distance / point.reach / steps);
        }
        // 칸이 메워질수록 소리와 진동이 매끄러워진다. 다 찬 칸 위를 지날 때는 마지막 느낌을 잇는다.
        if (stroke.cell) stroke.fullness = Math.min(1, coverage() / FLOW_AT);
        onRub(distance / point.reach, stroke.paint.medium, stroke.fullness, way);
      },
      end() {
        if (stroke && stroke.cell) {
          if (isMeant()) completeCell(stroke.last);
          else dropCell();
        }
        stroke = null;
        settle();
      },
      // 두 번째 손가락이 닿으면 칠하려던 것이 아니므로 문지른 자국을 지운다.
      cancel() {
        dropStroke();
        settle();
      },
      // 칠한 기록이 바뀌어 다시 합성했을 때. 방금 붓으로 채운 칸이면 번지는 동안 기다린다.
      sync(dirty, latestFill) {
        if (!latestFill || !ownFills.has(latestFill)) {
          flows.clear();
          dropStroke();
        }
        if (dirty) waiting = join(waiting, dirty);
        settle();
      },
      dispose() {
        cancelAnimationFrame(frame);
        flows.clear();
        stroke = null;
      }
    };
  }

  window.Brush = { createFiller, createSwing };
})();
