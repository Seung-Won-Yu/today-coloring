// 붓질 한 번을 글자로 줄여 적고, 적어 둔 점만으로 언제나 같은 자국을 다시 그린다. 화면(DOM)을 모르는 순수 계산이다.
//
// 기록은 점의 나열이다. 첫 점은 자리(가로 2글자, 세로 2글자)와 힘(1글자), 다음 점부터는 앞 점에서 움직인 만큼(가로, 세로)과 힘을 한 글자씩 적는다.
// 자리는 반 픽셀 단위다. 손으로 그리는 동안에도 이렇게 다듬은 점만 쓰므로, 그릴 때와 다시 열었을 때의 자국이 같다.
(function() {
  const LETTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
  const BASE = LETTERS.length;
  const UNIT = 2;
  const REACH = BASE / 2 - 1;
  const HEAD = 5;
  const STEP = 3;
  const VALID = /^[\w-]+$/;
  const codes = new Map([...LETTERS].map((letter, index) => [letter, index]));

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const toForce = (pressure) => Math.round(clamp(pressure, 0, 1) * (BASE - 1));

  // 손에서 오는 점을 다듬어 적는다. gap 보다 가까운 점은 모아 두었다가 넘어선 순간에 적는다.
  // onPoint 는 새로 적힌 점 { x, y, p } 를 받는다.
  function createRecorder(gap, onPoint) {
    let text = "";
    let last = null;
    let held = null;
    const write = (x, y, force) => {
      if (!last) text += LETTERS[x / BASE | 0] + LETTERS[x % BASE] + LETTERS[y / BASE | 0] + LETTERS[y % BASE] + LETTERS[force];
      else text += LETTERS[x - last.x + REACH + 1] + LETTERS[y - last.y + REACH + 1] + LETTERS[force];
      last = { x, y, force };
      onPoint({ x: x / UNIT, y: y / UNIT, p: force / (BASE - 1) });
    };
    // 한 번에 적을 수 있는 거리보다 멀면 나누어 적는다.
    const reach = ({ x, y, force }) => {
      const from = last;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x - from.x), Math.abs(y - from.y)) / REACH));
      for (let step = 1; step <= steps; step++) {
        const at = (a, b) => Math.round(a + (b - a) * step / steps);
        write(at(from.x, x), at(from.y, y), at(from.force, force));
      }
    };
    return {
      add(x, y, pressure) {
        const point = { x: clamp(Math.round(x * UNIT), 0, BASE * BASE - 1), y: clamp(Math.round(y * UNIT), 0, BASE * BASE - 1), force: toForce(pressure) };
        if (!last) {
          write(point.x, point.y, point.force);
          return;
        }
        held = point;
        if (Math.hypot(point.x - last.x, point.y - last.y) < gap * UNIT) return;
        reach(point);
        held = null;
      },
      end() {
        if (held && (held.x !== last.x || held.y !== last.y)) reach(held);
        held = null;
        return text;
      }
    };
  }

  const isStroke = (text) => typeof text === "string" && VALID.test(text) && text.length >= HEAD && (text.length - HEAD) % STEP === 0;

  function readPoints(text) {
    const at = (index) => codes.get(text[index]);
    let x = at(0) * BASE + at(1);
    let y = at(2) * BASE + at(3);
    const points = [{ x: x / UNIT, y: y / UNIT, p: at(4) / (BASE - 1) }];
    for (let index = HEAD; index < text.length; index += STEP) {
      x += at(index) - REACH - 1;
      y += at(index + 1) - REACH - 1;
      points.push({ x: x / UNIT, y: y / UNIT, p: at(index + 2) / (BASE - 1) });
    }
    return points;
  }

  // 점 사이를 부드러운 곡선으로 잇고, 그 위에 step(힘) 간격으로 도장을 찍는다.
  // 점과 점의 한가운데를 지나는 곡선이라, 마지막 점까지는 end 를 불러야 이어진다.
  function createPath(stamp, step) {
    let from = null;
    let corner = null;
    let left = 0;
    const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: (a.p + b.p) / 2 });
    const curve = (a, b, c) => {
      // 도장 간격보다 촘촘하게 훑어야 간격이 들쭉날쭉하지 않다.
      const count = Math.max(1, Math.ceil((Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y)) / Math.min(1, step(b.p) / 4)));
      let previous = a;
      for (let index = 1; index <= count; index++) {
        const t = index / count;
        const mix = (key) => (a[key] * (1 - t) + b[key] * t) * (1 - t) + (b[key] * (1 - t) + c[key] * t) * t;
        const point = { x: mix("x"), y: mix("y"), p: mix("p") };
        left -= Math.hypot(point.x - previous.x, point.y - previous.y);
        if (left <= 0) {
          stamp(point);
          left += step(point.p);
        }
        previous = point;
      }
    };
    return {
      add(point) {
        if (!corner) {
          stamp(point);
          left = step(point.p);
          from = corner = point;
          return;
        }
        const next = middle(corner, point);
        curve(from, corner, next);
        from = next;
        corner = point;
      },
      end() {
        if (from && from !== corner) curve(from, corner, corner);
      }
    };
  }

  window.Stroke = { createRecorder, createPath, isStroke, readPoints };
})();
