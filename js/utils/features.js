// 눈, 눈썹, 코, 입, 안경을 삽화처럼 매끈한 펜 선으로 그린다.
// 사진의 화소를 따라 그은 눈코입을 단순한 얼굴 면에 얹으면 가면처럼 섬뜩해진다. 그래서 자리와 표정만 사진에서 읽고 모양은 새로 그린다.
// 길이는 두 눈 사이의 거리를 1로 친다. (u, v) 는 두 눈의 가운데가 원점이다. 화면(DOM)을 모르는 순수 계산이다.
(function(root) {
  // 눈동자 자리에서 어두운 띠가 이보다 얇으면 웃느라 감은 눈(shut)이나 자는 눈(asleep), 두꺼우면 활짝 뜬 눈
  const LID = { shut: 0.082, asleep: 0.05, wide: 0.17 };
  // ring  눈동자를 테와 동공으로 나눠 그릴 반지름(px), white  흰자 한쪽을 칸으로 칠할 수 있는 넓이(px²)
  const EYE = { grow: 1.16, half: [0.23, 0.32], iris: 0.55, tall: [0.185, 0.27], ring: 9, white: 230 };
  // 웃는 입의 가장 얕은 벌림, 휨
  const MOUTH = { gap: [0.13, 0.5], bend: 0.05 };
  const BROW = { pale: 0.014, dark: 0.042 };
  // 안경테로 볼 만큼 고리가 이어진 비율(한 알과 두 알의 합), 테로 볼 밝기의 차이
  const FRAME = { share: 0.44, both: 1, step: 0.05, weight: 0.013 };
  // 도안의 px 로 이보다 가는 선은 긋지 않는다 (반 너비).
  const LEAST = 0.95;
  // pen.js 의 세기와 같은 자릿수로 맞춘다.
  const SLOPE = 0.06;
  // 흰자와 이, 어두운 입속
  const WHITE = [0.975, 0, 0.004];
  const THROAT = [0.42, 0.09, 0.03];

  const clamp = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  const steps = (count, make) => Array.from({ length: count + 1 }, (_, i) => make(i / count));
  // 세 점을 지나는 곡선
  const through = (a, b, c, count = 14) => { const knee = [b[0] * 2 - (a[0] + c[0]) / 2, b[1] * 2 - (a[1] + c[1]) / 2]; return steps(count, (t) => mix(mix(a, knee, t), mix(knee, c, t), t)); };

  // 얼굴 둘레를 오려 낸 판. field 는 먹의 세기 (0보다 크면 먹), toPage 는 (u, v) → 판의 px
  function createPad({ field, light, w, h, size, toPage, toFace }) {
    const box = (points, pad) => {
      const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
      return [Math.max(0, Math.floor(Math.min(...xs) - pad)), Math.max(0, Math.floor(Math.min(...ys) - pad)), Math.min(w - 1, Math.ceil(Math.max(...xs) + pad)), Math.min(h - 1, Math.ceil(Math.max(...ys) + pad))];
    };
    const each = ([left, top, right, bottom], visit) => { for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) visit(x, y, y * w + x); };
    return {
      size,
      lightAt: (u, v) => { const [x, y] = toPage([u, v]); return light[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))]; },
      // points 를 잇는 선. weightAt(0~1) 은 그 자리의 반 너비
      stroke(points, weightAt) {
        const line = points.map(toPage);
        for (let i = 1; i < line.length; i++) {
          const [[x1, y1], [x2, y2]] = [line[i - 1], line[i]];
          const [dx, dy] = [x2 - x1, y2 - y1];
          const [from, to] = [i - 1, i].map((k) => Math.max(LEAST, weightAt(k / (line.length - 1)) * size));
          each(box([line[i - 1], line[i]], Math.max(from, to) + 2), (x, y, pos) => {
            const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1));
            const value = (lerp(from, to, t) - Math.hypot(x - x1 - dx * t, y - y1 - dy * t)) * SLOPE;
            if (value > field[pos]) field[pos] = value;
          });
        }
      },
      // insideOf(u, v) 가 0보다 큰 자리를 먹으로 채우거나(isErase 가 아니면) 비운다. 값은 테두리까지의 거리
      fill(points, insideOf, isErase) {
        each(box(points.map(toPage), 3), (x, y, pos) => {
          const value = insideOf(...toFace([x, y])) * size * SLOPE;
          field[pos] = isErase ? Math.min(field[pos], -value) : Math.max(field[pos], value);
        });
      }
    };
  }

  // 눈동자 자리에서 어두운 띠의 두께. 감은 눈은 얇고 뜬 눈은 두껍다.
  function readLid(pad, [u, v]) {
    const column = (x) => steps(48, (t) => pad.lightAt(x, v - 0.17 + t * 0.34));
    const values = steps(16, (t) => column(u - 0.3 + t * 0.6)).flat().sort((p, q) => p - q);
    const edge = (values[Math.floor(values.length * 0.8)] + values[Math.floor(values.length * 0.02)]) / 2;
    const runs = steps(8, (t) => {
      let [run, longest, end] = [0, 0, 0];
      column(u - 0.08 + t * 0.16).forEach((value, i) => { run = value < edge ? run + 1 : 0; if (run > longest) [longest, end] = [run, i]; });
      return { tall: longest / 48 * 0.34, at: (end - longest / 2) / 48 * 0.34 - 0.17 };
    }).sort((p, q) => p.tall - q.tall);
    return runs[4];
  }

  // 눈 하나의 모양. out 은 눈꼬리, inner 는 눈머리
  function shapeEye(size, { out, inner, pupil }, lid, isSmiling) {
    const center = mix(out, inner, 0.5);
    const reach = Math.hypot(out[0] - inner[0], out[1] - inner[1]) / 2;
    const half = Math.min(EYE.half[1], Math.max(EYE.half[0], reach * EYE.grow));
    const [ax, ay] = [(out[0] - inner[0]) / 2 / reach, (out[1] - inner[1]) / 2 / reach];
    // 눈꼬리가 오른쪽인 눈에서도 아래가 +가 되게 한다.
    const down = ax < 0 ? -1 : 1;
    const shift = Math.max(-0.035, Math.min(0.035, lid.at * 0.6));
    const at = (s, t) => [center[0] + ax * s * half - ay * down * t, center[1] + shift + ay * s * half + ax * down * t];
    const local = (u, v) => { const [du, dv] = [u - center[0], v - center[1] - shift]; return [(du * ax + dv * ay) / half, (-du * ay + dv * ax) * down]; };
    if (lid.tall < (isSmiling ? LID.shut : LID.asleep)) return { at };
    const tall = lerp(...EYE.tall, clamp((lid.tall - LID.shut) / (LID.wide - LID.shut)));
    const upper = (s) => -tall * 0.62 * Math.max(0, 1 - Math.abs(s + 0.1 * (1 - s * s)) ** 2.4) ** 0.68;
    const lower = (s) => tall * 0.38 * Math.max(0, 1 - Math.abs(s - 0.1 * (1 - s * s)) ** 2.5) ** 0.7;
    const radius = half * EYE.iris;
    const [ps] = local(...pupil);
    const iris = [Math.max(-0.3, Math.min(0.3, ps)), tall * -0.06];
    // 눈동자 양옆에 남는 흰자 가운데 좁은 쪽의 넓이
    const sides = [0, 0];
    for (let s = -0.97; s < 1; s += 0.04) sides[s < iris[0] ? 0 : 1] += Math.max(0, lower(s) - upper(s) - 2 * Math.sqrt(Math.max(0, radius ** 2 - ((s - iris[0]) * half) ** 2)) - 3 / size) * 0.04 * half * size * size;
    return { at, local, half, tall, upper, lower, radius, iris, white: Math.min(...sides) };
  }

  // isRinged, isWhite 는 두 눈이 같아야 한다. 돌려주는 것: 색을 칠할 자리들 [{ outline, color }]
  function drawEye(pad, { at, local, half, tall, upper, lower, radius, iris }, { isSmiling, isRinged, isWhite }, irisColor) {
    const { size } = pad;
    if (!radius) {
      const bend = isSmiling ? -0.085 : 0.06;
      pad.stroke(steps(18, (t) => { const s = t * 2 - 1; return at(s * 1.02, bend * (1 - s * s) - bend * 0.35); }), (t) => lerp(0.007, 0.024, Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12))));
      return [];
    }
    const inLids = (s, t) => Math.min(t - upper(s), lower(s) - t);
    const fromIris = (s, t) => Math.hypot((s - iris[0]) * half, t - iris[1]);
    const area = [at(-1.2, -tall), at(1.2, -tall), at(1.2, tall), at(-1.2, tall)];
    const within = (r) => (u, v) => { const [s, t] = local(u, v); return Math.min(r - fromIris(s, t), inLids(s, t)); };
    pad.fill(area, within(radius));
    if (isRinged) {
      pad.fill(area, within(radius - Math.max(0.017, 1.7 / size)), true);
      pad.fill(area, within(radius * 0.56));
    }
    // 두 눈의 빛은 같은 쪽에 맺힌다.
    if (radius * size > 3.4) {
      const spark = at(iris[0], iris[1]).map((value) => value - radius * 0.3);
      pad.fill(area, (u, v) => radius * (isRinged ? 0.24 : 0.32) - Math.hypot(u - spark[0], v - spark[1]), true);
    }
    const lash = steps(20, (t) => { const s = lerp(-1.02, 1.05, t); return at(s, s > 0.98 ? -(s - 0.98) * 0.2 : upper(s)); });
    pad.stroke(lash, (t) => lerp(0.009, 0.024, clamp(t * 1.7)) * (t > 0.84 ? lerp(1, 0.35, (t - 0.84) / 0.16) : 1));
    pad.stroke(steps(16, (t) => { const s = t * 2 - 1; return at(s, lower(s)); }), (t) => lerp(0.005, 0.009, t));
    const lids = [...steps(20, (t) => at(t * 2 - 1, upper(t * 2 - 1))), ...steps(20, (t) => at(1 - t * 2, lower(1 - t * 2)))];
    const round = steps(24, (t) => { const [s, y] = [iris[0] + Math.cos(t * Math.PI * 2) * radius / half, iris[1] + Math.sin(t * Math.PI * 2) * radius]; return at(s, Math.max(upper(s), Math.min(lower(s), y))); });
    return [...isWhite ? [{ outline: lids, color: WHITE }] : [], ...isRinged ? [{ outline: round, color: irisColor(at(...iris), radius) }] : []];
  }

  function drawBrow(pad, points, skinAt) {
    const [end, peak, head] = points;
    // 꼬리를 조금 줄여야 그린 눈썹처럼 보이지 않는다.
    const tail = mix(end, peak, 0.16);
    const curve = through(tail, mix(peak, mix(tail, head, 0.5), 0.2), head);
    const contrast = curve.reduce((sum, [u, v]) => sum + clamp((skinAt(u, v) - Math.min(...[-0.03, 0, 0.03].map((d) => pad.lightAt(u, v + d)))) / 0.24), 0) / curve.length;
    pad.stroke(curve, (t) => lerp(BROW.pale, BROW.dark, contrast) * (t < 0.6 ? lerp(0.4, 1, t / 0.6) : lerp(1, 0.8, (t - 0.6) / 0.4)));
  }

  function drawNose(pad, tip, [left, right]) {
    const base = (left[1] + right[1]) / 2;
    const wide = right[0] - left[0];
    const middle = tip[0] * 0.6 + (left[0] + right[0]) * 0.2;
    const [from, to] = [lerp(middle, left[0], 0.62), lerp(middle, right[0], 0.62)];
    pad.stroke(through([from, base - 0.012], [middle, base + 0.035], [to, base - 0.012]), (t) => 0.006 + 0.008 * Math.sin(Math.PI * t));
    [[left, -1], [right, 1]].forEach(([wing, side]) => {
      // 돌린 얼굴에서 저쪽 콧방울은 보이지 않는다.
      if ((wing[0] - middle) * side < wide * 0.3) return;
      pad.stroke(through([wing[0] - side * 0.035, base - 0.085], [wing[0] + side * 0.012, base - 0.045], [wing[0] - side * 0.02, base - 0.005], 8), (t) => 0.004 + 0.007 * Math.sin(Math.PI * t));
    });
  }

  // 입. 입술 테두리를 두르면 가면처럼 보인다. 입선과 벌어진 속, 아랫입술 밑의 짧은 그늘만 그린다.
  function drawMouth(pad, { shape: { x, y, wide, tilt, bend, gap, lower }, isOpen, isTeeth }) {
    const [depth, hang] = [isOpen ? Math.max(MOUTH.bend, bend) : bend, isOpen ? Math.min(MOUTH.gap[1], Math.max(MOUTH.gap[0], gap * 1.06)) : 0];
    const top = (s) => depth * (1 - s * s) - (Math.abs(s) > 0.94 ? (Math.abs(s) - 0.94) * 0.16 : 0);
    const low = (s) => top(s) + hang * Math.max(0, 1 - Math.abs(s) ** 2.3) ** 0.72;
    const at = (s, v) => [x + s * wide, y + tilt * s + v];
    const ends = isOpen ? 1.08 : 1;
    pad.stroke(steps(28, (t) => { const s = lerp(-ends, ends, t); return at(s, top(s) + (isOpen ? 0 : 0.014 * Math.exp(-((s / 0.16) ** 2)))); }), (t) => isOpen ? lerp(0.01, 0.019, Math.sin(Math.PI * t)) : lerp(0.008, 0.021, Math.sin(Math.PI * t)));
    if (isOpen) pad.stroke(steps(28, (t) => { const s = t * 2 - 1; return at(s, low(s)); }), (t) => lerp(0.008, 0.012, Math.sin(Math.PI * t)));
    const chin = low(0) + Math.max(0.055, lower * 0.8);
    pad.stroke(steps(10, (t) => { const s = (t * 2 - 1) * 0.34; return at(s, chin - 0.03 * (s / 0.34) ** 2); }), (t) => 0.002 + 0.008 * Math.sin(Math.PI * t));
    return isOpen ? [{ outline: [...steps(28, (t) => at(t * 2 - 1, top(t * 2 - 1))), ...steps(28, (t) => at(1 - t * 2, low(1 - t * 2)))], color: isTeeth ? WHITE : THROAT }] : [];
  }

  // 안경테. 눈 둘레를 도는 어두운 고리를 눈마다 따로 찾는다. 고개를 돌리면 두 알의 너비가 다르게 보인다. 없으면 null
  function findFrame(pad, centers) {
    const lineAt = (u, v, du, dv) => clamp((Math.min(pad.lightAt(u + du * 0.055, v + dv * 0.055), pad.lightAt(u - du * 0.055, v - dv * 0.055)) - pad.lightAt(u, v)) / FRAME.step);
    const spots = [2, 2.8].map((power) => steps(27, (t) => { const [c, s] = [Math.cos(t * 6.058), Math.sin(t * 6.058)]; return [Math.sign(c) * Math.abs(c) ** (2 / power), Math.sign(s) * Math.abs(s) ** (2 / power), c, s]; }));
    const rings = centers.map(([cu, cv], k) => {
      let best = { share: 0 };
      spots.forEach((ring, index) => {
        for (let ru = 0.26; ru < 0.47; ru += 0.02) for (let rv = Math.max(0.2, ru * 0.55); rv < Math.min(0.42, ru * 1.1); rv += 0.02) for (let du = -0.06; du < 0.1; du += 0.025) for (let dv = -0.04; dv < 0.15; dv += 0.025) {
          const [x, y] = [cu + (k ? du : -du), cv + dv];
          let sum = 0;
          for (let i = 0; i < ring.length; i++) {
            const [px, py, c, s] = ring[i];
            sum += lineAt(x + px * ru, y + py * rv, c, s);
            // 남은 점이 모두 맞아도 지금까지의 테보다 못하면 그만 본다.
            if (sum + ring.length - 1 - i <= best.share * ring.length) break;
          }
          const share = sum / ring.length;
          if (share > best.share) best = { share, x, y, ru, rv, power: [2, 2.8][index] };
        }
      });
      return best;
    });
    const [one, other] = rings;
    return Math.min(one.share, other.share) > FRAME.share && one.share + other.share > FRAME.both && Math.abs(one.rv - other.rv) < 0.1 && Math.abs(one.y - other.y) < 0.12
      ? rings.map((ring) => ({ ...ring, y: (one.y + other.y) / 2, rv: (one.rv + other.rv) / 2 })) : null;
  }

  function drawFrame(pad, rings, cheeks) {
    rings.forEach(({ x, y, ru, rv, power }) => pad.stroke(steps(44, (t) => { const [c, s] = [Math.cos(t * Math.PI * 2), Math.sin(t * Math.PI * 2)]; return [x + Math.sign(c) * Math.abs(c) ** (2 / power) * ru, y + Math.sign(s) * Math.abs(s) ** (2 / power) * rv]; }), () => FRAME.weight));
    const [from, to] = rings.map(({ x, y, ru, rv }, k) => [x + (k ? -ru : ru), y - rv * 0.25]);
    if (to[0] > from[0]) pad.stroke(through(from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.045], to, 10), () => FRAME.weight);
    rings.forEach(({ x, y, ru, rv }, k) => { const side = k ? 1 : -1; const edge = [x + side * ru, y - rv * 0.35]; if ((cheeks[k][0] - edge[0]) * side > 0.05) pad.stroke([edge, [cheeks[k][0], edge[1] - 0.02]], () => FRAME.weight); });
  }

  // mouth 는 mouth.js 가 읽은 { shape, isOpen, isTeeth }
  // eyes [{ out, inner, pupil, brow [꼬리, 가운데, 머리] }] 왼쪽부터. skinAt(u, v) 는 그 자리 살의 밝기
  // 돌려주는 것: 먹으로 둘러싸인 자리에 칠할 색 [{ outline [(u, v)…], color }]
  function draw(pad, { eyes, nose, mouth, cheeks, isSmiling, hasLens }, skinAt, irisColor) {
    drawNose(pad, nose.tip, nose.wings);
    const inside = drawMouth(pad, mouth);
    // 안경테를 다 읽은 뒤에 눈을 그린다. 그린 먹은 light 에는 나타나지 않는다.
    const centers = eyes.map(({ out, inner }) => mix(out, inner, 0.5));
    if (hasLens) return inside;
    const lids = eyes.map(({ pupil }) => readLid(pad, pupil));
    // 한쪽만 감긴 것으로 읽혔으면 두 눈의 가운데 값을 쓴다. 거의 언제나 잘못 읽은 것이다.
    const tall = Math.max(...lids.map((lid) => lid.tall)) > LID.shut * 1.35 ? null : (lids[0].tall + lids[1].tall) / 2;
    const frame = findFrame(pad, centers);
    if (frame) drawFrame(pad, frame, cheeks);
    eyes.forEach(({ brow }) => drawBrow(pad, brow, skinAt));
    const shapes = eyes.map((eye, k) => shapeEye(pad.size, eye, { ...lids[k], tall: tall === null ? Math.max(LID.shut, lids[k].tall) : tall }, isSmiling));
    const both = { isSmiling, isRinged: Math.min(...shapes.map(({ radius = 0 }) => radius)) * pad.size > EYE.ring, isWhite: Math.min(...shapes.map(({ white = 0 }) => white)) > EYE.white };
    return inside.concat(shapes.flatMap((shape) => drawEye(pad, shape, both, irisColor)));
  }

  root.Features = { createPad, draw };
})(typeof window === "undefined" ? self : window);
