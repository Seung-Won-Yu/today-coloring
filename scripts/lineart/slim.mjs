// 촘촘하게 찍힌 곡선을 적은 수의 곡선으로 다시 적는다. 모양은 TOLERANCE 안에서만 달라지고 파일은 몇 배로 가벼워진다.
// 읽는 글자는 cut/tracing.js 가 쓰는 M, C, L, Z 뿐이다. 화면(DOM)을 모르는 순수 계산이다.
const TOLERANCE = 0.2;
// 이보다 크게 꺾이는 자리는 모서리로 남긴다 (cos 23도)
const CORNER = 0.92;
const MOST_JOINED = 48;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = (a) => { const long = Math.hypot(...a); return long > 1e-9 ? [a[0] / long, a[1] / long] : null; };
const at = ([a, b, c, d], t) => [0, 1].map((n) => (1 - t) ** 3 * a[n] + 3 * (1 - t) ** 2 * t * b[n] + 3 * (1 - t) * t * t * c[n] + t ** 3 * d[n]);

function readPath(d) {
  const lines = [];
  let line = null;
  for (const [, letter, body] of d.matchAll(/([MCLZ])([^MCLZ]*)/g)) {
    const numbers = (body.match(/-?\d*\.?\d+/g) || []).map(Number);
    const points = Array.from({ length: numbers.length / 2 }, (_, i) => [numbers[i * 2], numbers[i * 2 + 1]]);
    if (letter === "M") lines.push(line = { start: points[0], curves: [], isClosed: false });
    const here = () => line.curves.length > 0 ? line.curves.at(-1)[3] : line.start;
    const step = (to) => line.curves.push([here(), to.length > 1 ? to[0] : here(), to.length > 1 ? to[1] : to[0], to.at(-1)]);
    if (letter === "M" || letter === "L") points.slice(letter === "M" ? 1 : 0).forEach((point) => step([point]));
    if (letter === "C") for (let i = 0; i < points.length; i += 3) step(points.slice(i, i + 3));
    if (letter === "Z") line.isClosed = true;
  }
  return lines;
}

const outOf = ([a, b, c, d]) => unit(sub(b, a)) || unit(sub(c, a)) || unit(sub(d, a));
const into = ([a, b, c, d]) => unit(sub(d, c)) || unit(sub(d, b)) || unit(sub(d, a));

// 여러 곡선을 하나로 맞춰 본다. 벗어나는 데가 있으면 null
function fit(curves) {
  const [first, last] = [curves[0], curves.at(-1)];
  const [head, tail] = [first[0], last[3]];
  const [go, come] = [outOf(first), into(last)];
  if (!go || !come) return null;
  const points = [head, ...curves.flatMap((curve) => [0.25, 0.5, 0.75, 1].map((t) => at(curve, t)))];
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(...sub(points[i], points[i - 1])));
  const total = along.at(-1);
  if (total < 1e-6) return null;
  const times = along.map((value) => value / total);
  let made = null;
  for (let round = 0; round < 4; round++) {
    let [aa, ab, bb, xa, xb] = [0, 0, 0, 0, 0];
    points.forEach((point, i) => {
      const t = times[i];
      const [b0, b1, b2, b3] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
      const [p, q] = [[go[0] * b1, go[1] * b1], [-come[0] * b2, -come[1] * b2]];
      const rest = [0, 1].map((n) => point[n] - head[n] * (b0 + b1) - tail[n] * (b2 + b3));
      aa += dot(p, p); ab += dot(p, q); bb += dot(q, q); xa += dot(p, rest); xb += dot(q, rest);
    });
    const area = aa * bb - ab * ab;
    let [a, b] = Math.abs(area) > 1e-9 ? [(xa * bb - xb * ab) / area, (aa * xb - ab * xa) / area] : [total / 3, total / 3];
    if (a < total * 0.02 || b < total * 0.02 || a > total || b > total) [a, b] = [total / 3, total / 3];
    made = [head, [head[0] + go[0] * a, head[1] + go[1] * a], [tail[0] - come[0] * b, tail[1] - come[1] * b], tail];
    let worst = 0;
    points.forEach((point, i) => {
      // 가장 가까운 자리로 조금씩 옮겨 가며 잰다.
      let t = times[i];
      const off = sub(at(made, t), point);
      const step = 1e-3;
      const speed = sub(at(made, Math.min(1, t + step)), at(made, Math.max(0, t - step))).map((value) => value / (Math.min(1, t + step) - Math.max(0, t - step)));
      if (i > 0 && i < points.length - 1 && dot(speed, speed) > 1e-9) t = Math.min(1, Math.max(0, t - dot(off, speed) / dot(speed, speed)));
      times[i] = t;
      worst = Math.max(worst, Math.hypot(...sub(at(made, t), point)));
    });
    if (worst <= TOLERANCE) return made;
    if (worst > TOLERANCE * 12) return null;
  }
  return null;
}

function joinCurves(curves) {
  const out = [];
  for (let from = 0; from < curves.length;) {
    // 모서리를 만나기 전까지만 잇는다.
    let most = 1;
    while (most < MOST_JOINED && from + most < curves.length) {
      const [a, b] = [into(curves[from + most - 1]), outOf(curves[from + most])];
      if (!a || !b || dot(a, b) < CORNER) break;
      most++;
    }
    let [good, made] = [1, curves[from]];
    for (let count = 2, step = 2; count <= most;) {
      const tried = fit(curves.slice(from, from + count));
      if (tried) { [good, made] = [count, tried]; if (count === most) break; count = Math.min(most, count + step); step *= 2; }
      else if (step > 2 && count - good > 1) { count = good + 1; step = 1; }
      else break;
    }
    out.push(made);
    from += good;
  }
  return out;
}

export function slimPath(d) {
  let here = [0, 0];
  const tenth = (value) => Math.round(value * 10);
  const write = (point) => sub(point.map(tenth), here);
  // 앞의 수와 붙여 써도 읽히면 사이를 띄지 않는다.
  const list = (numbers) => numbers.map((value) => String(value / 10).replace(/^(-?)0\./, "$1.")).reduce((text, word) => text && word[0] !== "-" && !(word[0] === "." && /\.\d*$/.test(text)) ? `${text} ${word}` : text + word, "");
  return readPath(d).map(({ start, curves, isClosed }) => {
    const head = "m" + list(write(start));
    here = start.map(tenth);
    const first = here;
    const body = joinCurves(curves).map(([, b, c, to]) => {
      const text = [b, c, to].flatMap(write);
      here = to.map(tenth);
      return text;
    });
    if (isClosed) here = first;
    return head + (body.length > 0 ? "c" + list(body.flat()) : "") + (isClosed ? "z" : "");
  }).join("");
}
