// 장면 도안의 무대. 물건을 입체로 놓고 카메라와 빛을 정하면, 보이는 면과 그림자의 경계를 칸으로 나눠 준다.
// 화면(DOM)을 모르는 순수 계산이다. 길이의 단위는 미터이고 y 가 위쪽이다.
//   const stage = createStage({ eye, target, fov, ... });
//   stage.at([x, y, z], { turn }, () => stage.box([w, h, d], { color }));
//   const { labels, count, colors, borders, ink } = stage.shoot();
const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));

const toLinear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const toGamma = (value) => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
export const readColor = (hex) => [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255));
// 밝은 빛이 겹친 자리가 하얗게 타지 않게 끝을 눕힌다.
const soften = (value) => value < 0.7 ? value : 0.7 + 0.3 * (1 - Math.exp(-(value - 0.7) / 0.3));
export const toBytes = (color) => color.map((value) => Math.round(255 * toGamma(Math.max(0, Math.min(1, soften(value))))));

// 한 점에서 꺾이는 각이 이보다 크면(도) 다른 면으로 본다.
const CREASE = 34;
const NEAR = 0.05;
const SHADOW_SIZE = 4096;

const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const turnVector = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const move = (m, point) => add(turnVector(m, point), [m[9], m[10], m[11]]);
function combine(m, position, { turn = 0, tilt = 0, roll = 0, scale = 1 } = {}) {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt), Math.cos(roll), Math.sin(roll)];
  // y 축으로 돌리고(turn), 앞뒤로 젖히고(tilt), 옆으로 기울인다(roll).
  const local = [
    cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
    cx * sz, cx * cz, -sx,
    -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx
  ];
  const [sX, sY, sZ] = Array.isArray(scale) ? scale : [scale, scale, scale];
  const columns = [0, 1, 2].map((k) => turnVector(m, [local[k], local[k + 3], local[k + 6]].map((value) => value * [sX, sY, sZ][k])));
  const at = move(m, position);
  return [columns[0][0], columns[1][0], columns[2][0], columns[0][1], columns[1][1], columns[2][1], columns[0][2], columns[1][2], columns[2][2], ...at];
}

// 다각형을 세모로 가른다 (귀 자르기). 돌려주는 것은 점 번호 셋씩
function triangulate(points) {
  const area = points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0);
  const order = points.map((_, i) => i);
  if (area < 0) order.reverse();
  const turn = (a, b, c) => (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) - (points[b][1] - points[a][1]) * (points[c][0] - points[a][0]);
  const made = [];
  let guard = points.length * points.length;
  while (order.length > 3 && guard-- > 0) {
    const at = order.findIndex((b, i) => {
      const [a, c] = [order[(i - 1 + order.length) % order.length], order[(i + 1) % order.length]];
      if (turn(a, b, c) <= 1e-12) return false;
      return !order.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0);
    });
    if (at < 0) break;
    made.push([order[(at - 1 + order.length) % order.length], order[at], order[(at + 1) % order.length]]);
    order.splice(at, 1);
  }
  if (order.length === 3) made.push(order.slice());
  return made;
}

// options
//   eye, target, fov(세로, 도), ortho(직교로 볼 때의 세로 길이)
//   ambient [색, 세기]
//   sun     { from: [방향], color, power }  평행하게 비추는 빛. 그림자가 생긴다.
//   lamps   [{ at, color, power, reach }]   둘레를 밝히는 전등. 그림자는 없다.
//   steps   밝기를 나누는 자리들. 이 경계마다 칸이 나뉜다.
//   sky     (x, y) => { id, color, ink }    아무것도 없는 자리의 색. x, y 는 0~1
//   fog     { color, from, to }             멀수록 섞이는 색
//   probe   (자리) => { light, glow, mono } 또는 null. 주면 자리마다의 빛을 rays 로 함께 돌려준다 (lights.mjs).
//           자리는 { mat, id, part, point }, 하늘이면 { sky: 이름, x, y }. light 는 그 자리에 닿는 빛을 바꾸고,
//           glow 는 스스로 내는 빛, mono 는 칠한 색을 얼마나 빼고 볼지(0~1)다.
export function createStage(options) {
  const { width: W = 1792, height: H = 2400, eye, target, fov = 40, ortho, ambient = ["#FFFFFF", 0.5], sun, lamps = [], steps = [0.5, 0.85], sky, fog, probe, up = [0, 1, 0] } = options;
  const forward = unit(sub(target, eye));
  const right = unit(cross(forward, up));
  const above = cross(right, forward);
  const zoom = ortho ? H / ortho : H / 2 / Math.tan(fov * Math.PI / 360);

  const corners = [];
  const normals = [];
  const spots = [];
  const owners = [];
  // 면 { part, group, mat }
  const facets = [];
  const wires = [];
  let matrix = IDENTITY;
  let parts = 0;
  let groups = 0;
  let group = 0;

  const openFacet = (part, mat) => facets.push({ part, group: group || -part, mat, base: readColor(mat.color || "#FFFFFF") }) - 1;
  function put(facet, points, bends, marks) {
    points.forEach((point, i) => {
      corners.push(...move(matrix, point));
      normals.push(...unit(turnNormal(bends[i])));
      spots.push(...(marks ? marks[i] : [0, 0]));
    });
    owners.push(facet);
  }
  // 늘이거나 줄인 물건에서도 법선이 면에 똑바로 서게 한다.
  function turnNormal(normal) {
    const [x, y, z] = [0, 1, 2].map((k) => [matrix[k], matrix[k + 3], matrix[k + 6]]);
    const mixed = add(add(mul(cross(y, z), normal[0]), mul(cross(z, x), normal[1])), mul(cross(x, y), normal[2]));
    return dot(cross(x, y), z) < 0 ? mul(mixed, -1) : mixed;
  }
  const flat = (facet, points, marks) => {
    const normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    for (let i = 1; i < points.length - 1; i++) put(facet, [points[0], points[i], points[i + 1]], [normal, normal, normal], marks && [marks[0], marks[i], marks[i + 1]]);
  };

  const stage = {
    // 자리를 옮기고 돌린 채로 그린다.
    at(position, turn, draw) {
      const before = matrix;
      if (typeof turn === "function") [turn, draw] = [{}, turn];
      matrix = combine(matrix, position, turn);
      draw();
      matrix = before;
    },
    // 한 물건으로 묶는다. 안쪽의 선은 바깥 윤곽보다 가늘어진다.
    group(draw) {
      const before = group;
      group = before || ++groups;
      draw();
      group = before;
    },
    // 바닥 가운데가 원점인 상자
    box([w, h, d], mat) {
      const part = ++parts;
      const [x, z] = [w / 2, d / 2];
      const faces = [
        [[-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z], w, h], [[x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z], w, h],
        [[x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z], d, h], [[-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z], d, h],
        [[-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z], w, d], [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], w, d]
      ];
      faces.forEach(([a, b, c, e, u, v], index) => flat(openFacet(part, mat.sides && mat.sides[index] ? { ...mat, ...mat.sides[index] } : mat), [a, b, c, e], [[0, 0], [u, 0], [u, v], [0, v]]));
    },
    // 옆모습 [[반지름, 높이], …] 을 한 바퀴 돌린 물건
    lathe(profile, mat, { sides = 48, from = 0, to = TAU } = {}) {
      const part = ++parts;
      let facet = -1;
      const slope = (i) => { const [[r, y], [s, v]] = [profile[i], profile[i + 1]]; return unit([v - y, r - s, 0]); };
      const bendAt = (i, k) => {
        // 이웃한 면과 완만하게 이어지면 법선을 나눠 갖는다.
        const own = slope(i);
        const other = i + (k ? 1 : -1);
        if (other < 0 || other > profile.length - 2) return own;
        const near = slope(other);
        return dot(own, near) > Math.cos(CREASE * Math.PI / 180) ? unit(add(own, near)) : own;
      };
      for (let i = 0; i < profile.length - 1; i++) {
        if (profile[i][0] === profile[i + 1][0] && profile[i][1] === profile[i + 1][1]) continue;
        if (facet < 0 || i === 0 || dot(slope(i), slope(i - 1)) <= Math.cos(CREASE * Math.PI / 180)) facet = openFacet(part, mat);
        const [low, high] = [bendAt(i, 0), bendAt(i, 1)];
        for (let k = 0; k < sides; k++) {
          const [a, b] = [from + (to - from) * k / sides, from + (to - from) * (k + 1) / sides];
          const spin = ([r, y], angle) => [r * Math.sin(angle), y, r * Math.cos(angle)];
          const face = (normal, angle) => [normal[0] * Math.sin(angle), normal[1], normal[0] * Math.cos(angle)];
          const [p, q] = [profile[i], profile[i + 1]];
          put(facet, [spin(p, a), spin(p, b), spin(q, b)], [face(low, a), face(low, b), face(high, b)], [[a, p[1]], [b, p[1]], [b, q[1]]]);
          put(facet, [spin(p, a), spin(q, b), spin(q, a)], [face(low, a), face(high, b), face(high, a)], [[a, p[1]], [b, q[1]], [a, q[1]]]);
        }
      }
    },
    cyl(radius, height, mat, { top = radius, sides = 40 } = {}) {
      stage.lathe([[0, 0], [radius, 0], [top, height], [0, height]], mat, { sides });
    },
    // 가운데가 원점인 타원체
    ball([rx, ry, rz], mat, { sides = 40, from = -90, to = 90 } = {}) {
      const rows = Math.max(6, Math.round(sides / 2 * (to - from) / 180));
      stage.sheet((u, v) => {
        const [angle, lift] = [u * TAU, (from + (to - from) * v) * Math.PI / 180];
        return [rx * Math.cos(lift) * Math.sin(angle), ry * Math.sin(lift), rz * Math.cos(lift) * Math.cos(angle)];
      }, sides, rows, mat);
    },
    // 점들을 따라가는 둥근 관. radius 는 수, 또는 (0~1) => 반지름이나 [가로, 세로]
    tube(points, radius, mat, { sides = 14, isClosed = false } = {}) {
      const read = typeof radius === "function" ? radius : () => radius;
      const n = points.length;
      let side = null;
      const frames = points.map((point, i) => {
        const [a, b] = isClosed ? [points[(i - 1 + n) % n], points[(i + 1) % n]] : [points[Math.max(0, i - 1)], points[Math.min(n - 1, i + 1)]];
        const along = unit(sub(b, a));
        const guess = side || (Math.abs(along[1]) > 0.9 ? [1, 0, 0] : cross([0, 1, 0], along));
        side = unit(sub(guess, mul(along, dot(guess, along))));
        return { point, side, lift: cross(along, side) };
      });
      const rows = isClosed ? n : n - 1;
      stage.sheet((u, v) => {
        const at = Math.round(v * rows);
        const { point, side: s, lift } = frames[at % n];
        const size = read(at / rows);
        const [a, b] = Array.isArray(size) ? size : [size, size];
        return add(point, add(mul(s, a * Math.cos(u * TAU)), mul(lift, b * Math.sin(u * TAU))));
      }, sides, rows, mat);
    },
    // (0~1, 0~1) => 자리 로 정한 휜 면. 앞뒤가 모두 보인다.
    sheet(place, across, down, mat) {
      const facet = openFacet(++parts, mat);
      const grid = Array.from({ length: down + 1 }, (_, j) => Array.from({ length: across + 1 }, (__, i) => place(i / across, j / down)));
      const same = (a, b) => Math.hypot(...sub(a, b)) < 1e-9;
      const wraps = grid.every((row) => Math.hypot(...sub(row[0], row[across])) < 1e-6);
      const bend = grid.map((row, j) => row.map((_, i) => {
        const left = grid[j][i > 0 ? i - 1 : wraps ? across - 1 : 0];
        const next = grid[j][i < across ? i + 1 : wraps ? 1 : across];
        const [low, high] = [grid[Math.max(0, j - 1)][i], grid[Math.min(down, j + 1)][i]];
        const normal = cross(sub(next, left), sub(high, low));
        if (Math.hypot(...normal) > 1e-12) return unit(normal);
        // 극점처럼 한데 모인 자리는 바로 옆 줄에서 가져온다.
        const row2 = grid[j === 0 ? 1 : down - 1];
        const middle = mul(row2.reduce(add, [0, 0, 0]), 1 / row2.length);
        return unit(sub(grid[j][i], middle));
      }));
      for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
        const [a, b, c, d] = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]];
        const pick = (list) => list.map(([row, column]) => grid[row][column]);
        const turn = (list) => list.map(([row, column]) => bend[row][column]);
        const mark = (list) => list.map(([row, column]) => [column / across, row / down]);
        if (!same(grid[j][i], grid[j][i + 1])) put(facet, pick([a, b, c]), turn([a, b, c]), mark([a, b, c]));
        if (!same(grid[j + 1][i], grid[j + 1][i + 1])) put(facet, pick([a, c, d]), turn([a, c, d]), mark([a, c, d]));
      }
    },
    // 평면(x, y)에 그린 모양을 앞뒤(z)로 두껍게 한 판. 앞면이 z = depth
    plate(points, depth, mat) {
      const part = ++parts;
      const marks = points.map(([x, y]) => [x, y]);
      const [front, back] = [openFacet(part, mat), depth ? openFacet(part, mat) : 0];
      triangulate(points).forEach((three) => {
        const spot = three.map((i) => marks[i]);
        put(front, three.map((i) => [...points[i], depth]), [[0, 0, 1], [0, 0, 1], [0, 0, 1]], spot);
        if (depth) put(back, [...three].reverse().map((i) => [...points[i], 0]), [[0, 0, -1], [0, 0, -1], [0, 0, -1]], [...spot].reverse());
      });
      if (!depth) return;
      const area = points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0);
      const rim = area > 0 ? points : [...points].reverse();
      let edge = -1;
      let last = null;
      rim.forEach((a, i) => {
        const b = rim[(i + 1) % rim.length];
        const normal = unit([b[1] - a[1], a[0] - b[0], 0]);
        if (!last || dot(last, normal) < Math.cos(CREASE * Math.PI / 180)) edge = openFacet(part, mat);
        last = normal;
        const quad = [[...a, 0], [...b, 0], [...b, depth], [...a, depth]];
        put(edge, [quad[0], quad[1], quad[2]], [normal, normal, normal]);
        put(edge, [quad[0], quad[2], quad[3]], [normal, normal, normal]);
      });
    },
    // 펜으로만 긋는 가는 줄 (전깃줄, 줄기, 수염). 앞에 가린 데는 끊어진다.
    wire(points, width = 2) {
      wires.push({ points: points.map((point) => move(matrix, point)), width });
    },
    place: (point) => move(matrix, point),
    project,
    shoot
  };

  const toView = (x, y, z) => { const v = [x - eye[0], y - eye[1], z - eye[2]]; return [dot(v, right), dot(v, above), dot(v, forward)]; };
  function project(point) {
    const [x, y, z] = toView(...point);
    const k = ortho ? zoom : zoom / z;
    return [W / 2 + x * k, H / 2 - y * k, z];
  }

  // 세모들을 그려 가장 앞에 보이는 것의 번호와 깊이를 남긴다. write(화면 자리, 세모 번호, 무게 셋)
  function fillTriangle(a, b, c, wide, tall, visit) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) return;
    const minX = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5));
    const maxX = Math.min(wide - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5));
    const minY = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5));
    const maxY = Math.min(tall - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const [px, py] = [x + 0.5, y + 0.5];
      const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
      const v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
      const t = 1 - u - v;
      if (u < -1e-9 || v < -1e-9 || t < -1e-9) continue;
      visit(y * wide + x, u, v, t);
    }
  }

  // 태양에서 본 깊이. 빛이 닿는지 여기에 견주어 안다.
  function openShadow() {
    if (!sun) return null;
    const toSun = unit(sun.from);
    const across = unit(cross(Math.abs(toSun[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], toSun));
    const lift = cross(toSun, across);
    const depth = new Float32Array(SHADOW_SIZE * SHADOW_SIZE).fill(-Infinity);
    const reach = sun.reach || 12;
    const center = sun.center || target;
    const scale = SHADOW_SIZE / (reach * 2);
    const view = (point) => { const v = sub(point, center); return [SHADOW_SIZE / 2 + dot(v, across) * scale, SHADOW_SIZE / 2 + dot(v, lift) * scale, dot(v, toSun)]; };
    for (let i = 0; i < owners.length; i++) {
      const { mat } = facets[owners[i]];
      if (mat.isClear || mat.glow) continue;
      const [a, b, c] = [0, 1, 2].map((k) => view([corners[i * 9 + k * 3], corners[i * 9 + k * 3 + 1], corners[i * 9 + k * 3 + 2]]));
      fillTriangle(a, b, c, SHADOW_SIZE, SHADOW_SIZE, (pos, u, v, t) => { const z = a[2] * u + b[2] * v + c[2] * t; if (z > depth[pos]) depth[pos] = z; });
    }
    const slack = 2.2 / scale;
    return (point, normal) => {
      const slope = Math.max(0, dot(normal, toSun));
      const [x, y, z] = view(add(point, mul(normal, slack * 1.5)));
      const [cx, cy] = [Math.floor(x - 0.5), Math.floor(y - 0.5)];
      if (cx < 2 || cy < 2 || cx >= SHADOW_SIZE - 3 || cy >= SHADOW_SIZE - 3 || slope === 0) return slope;
      // 둘레를 비례로 섞어 견주어야 그림자의 경계가 계단지지 않는다.
      const [tx, ty] = [x - 0.5 - cx, y - 0.5 - cy];
      let dark = 0;
      for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) {
        if (depth[(cy + j) * SHADOW_SIZE + cx + i] <= z + slack * 0.6) continue;
        dark += (i === -1 ? 1 - tx : i === 2 ? tx : 1) * (j === -1 ? 1 - ty : j === 2 ? ty : 1);
      }
      return dark > 4.5 ? 0 : slope;
    };
  }

  function shoot() {
    const seen = new Int32Array(W * H).fill(-1);
    const depth = new Float32Array(W * H).fill(Infinity);
    const weights = new Float32Array(W * H * 2);
    for (let i = 0; i < owners.length; i++) {
      const view = [0, 1, 2].map((k) => toView(corners[i * 9 + k * 3], corners[i * 9 + k * 3 + 1], corners[i * 9 + k * 3 + 2]));
      if (view.every(([, , z]) => z < NEAR)) continue;
      // 카메라 뒤로 넘어간 귀퉁이는 잘라 낸다.
      let poly = view.map((point, k) => ({ point, weight: [0, 1, 2].map((n) => n === k ? 1 : 0) }));
      if (!ortho && view.some(([, , z]) => z < NEAR)) {
        poly = poly.flatMap((here, k) => {
          const next = poly[(k + 1) % poly.length];
          const isIn = here.point[2] >= NEAR;
          const out = isIn ? [here] : [];
          if (isIn !== next.point[2] >= NEAR) {
            const t = (NEAR - here.point[2]) / (next.point[2] - here.point[2]);
            const mix = (a, b) => a.map((value, n) => value + (b[n] - value) * t);
            out.push({ point: mix(here.point, next.point), weight: mix(here.weight, next.weight) });
          }
          return out;
        });
      }
      const flatPoint = ({ point: [x, y, z] }) => { const k = ortho ? zoom : zoom / z; return [W / 2 + x * k, H / 2 - y * k, z]; };
      for (let n = 1; n < poly.length - 1; n++) {
        const trio = [poly[0], poly[n], poly[n + 1]];
        const [a, b, c] = trio.map(flatPoint);
        fillTriangle(a, b, c, W, H, (pos, u, v, t) => {
          let [wa, wb, wc, z] = [u, v, t, 0];
          if (ortho) z = a[2] * u + b[2] * v + c[2] * t;
          else {
            z = 1 / (u / a[2] + v / b[2] + t / c[2]);
            [wa, wb, wc] = [u / a[2] * z, v / b[2] * z, t / c[2] * z];
          }
          if (z >= depth[pos]) return;
          depth[pos] = z;
          seen[pos] = i;
          weights[pos * 2] = trio[0].weight[0] * wa + trio[1].weight[0] * wb + trio[2].weight[0] * wc;
          weights[pos * 2 + 1] = trio[0].weight[1] * wa + trio[1].weight[1] * wb + trio[2].weight[1] * wc;
        });
      }
    }
    return shade(seen, depth, weights);
  }

  function shade(seen, depth, weights) {
    const lit = openShadow();
    // 그늘빛을 흰빛 쪽으로 조금 옮긴다. 그대로 두면 밝은 물건의 그늘이 탁해진다.
    const gray = readColor(ambient[0]).reduce((sum, value) => sum + value, 0) / 3;
    const [ambientColor, ambientPower] = [readColor(ambient[0]).map((value) => value * 0.62 + gray * 0.38), ambient[1]];
    const sunColor = sun && readColor(sun.color || "#FFFFFF");
    const bulbs = lamps.map((lamp) => ({ reach: 2, power: 1, ...lamp, tint: readColor(lamp.color || "#FFE2B0") }));
    const haze = fog && { ...fog, tint: readColor(fog.color) };
    const keys = new Float64Array(W * H);
    const picture = new Float32Array(W * H * 3);
    const inked = new Uint8Array(W * H);
    const rays = probe && { light: new Float32Array(W * H * 3), glow: new Float32Array(W * H * 3), mono: new Float32Array(W * H) };
    const cast = (pos, { light, glow, mono } = {}, own) => {
      rays.light.set(light || own, pos * 3);
      if (glow) rays.glow.set(glow, pos * 3);
      rays.mono[pos] = mono || 0;
    };
    const patterns = new Map();
    const skyIds = new Map();
    for (let pos = 0; pos < seen.length; pos++) {
      const i = seen[pos];
      if (i < 0) {
        const found = sky ? sky((pos % W + 0.5) / W, (Math.floor(pos / W) + 0.5) / H) : { id: 0, color: "#FFFFFF" };
        if (!skyIds.has(found.id)) skyIds.set(found.id, { at: skyIds.size + 1, tint: readColor(found.color) });
        const { at, tint } = skyIds.get(found.id);
        keys[pos] = -at;
        if (found.ink) inked[pos] = 1;
        picture.set(tint, pos * 3);
        if (rays) cast(pos, probe({ sky: found.id, x: (pos % W + 0.5) / W, y: (Math.floor(pos / W) + 0.5) / H }) || {}, [1, 1, 1]);
        continue;
      }
      const facet = facets[owners[i]];
      const [wa, wb] = [weights[pos * 2], weights[pos * 2 + 1]];
      const wc = 1 - wa - wb;
      const blend = (list, size, k) => list[(i * 3) * size + k] * wa + list[(i * 3 + 1) * size + k] * wb + list[(i * 3 + 2) * size + k] * wc;
      const point = [blend(corners, 3, 0), blend(corners, 3, 1), blend(corners, 3, 2)];
      let normal = unit([blend(normals, 3, 0), blend(normals, 3, 1), blend(normals, 3, 2)]);
      const toEye = ortho ? mul(forward, -1) : sub(eye, point);
      if (dot(normal, toEye) < 0) normal = mul(normal, -1);
      const { mat } = facet;
      let base = facet.base;
      let pattern = 0;
      let paintId = null;
      if (mat.paint) {
        const made = mat.paint(blend(spots, 2, 0), blend(spots, 2, 1), point, normal);
        if (made) {
          paintId = made.id;
          const name = `${owners[i]}|${made.id}`;
          if (!patterns.has(name)) patterns.set(name, { at: patterns.size + 1, tint: made.color ? readColor(made.color) : facet.base });
          pattern = patterns.get(name).at;
          base = patterns.get(name).tint;
          if (made.ink) inked[pos] = 1;
        }
      }
      if (mat.ink) inked[pos] = 1;
      let color = mul(ambientColor, ambientPower * (0.84 + 0.16 * normal[1] + 0.09 * normal[0]));
      if (mat.glow) color = [mat.glow, mat.glow, mat.glow];
      else {
        if (lit) color = add(color, mul(sunColor, sun.power * lit(point, normal)));
        for (const bulb of bulbs) {
          const v = sub(bulb.at, point);
          const far = Math.hypot(...v);
          const facing = 0.35 + 0.65 * Math.max(0, dot(v, normal) / (far || 1));
          color = add(color, mul(bulb.tint, bulb.power * facing / (1 + (far / bulb.reach) ** 2)));
        }
      }
      if (rays) cast(pos, probe({ mat, id: paintId, part: facet.part, point }) || {}, color);
      const level = color[0] * 0.3 + color[1] * 0.55 + color[2] * 0.15;
      const cuts = mat.steps || steps;
      let band = 0;
      if (!mat.glow) while (band < cuts.length && level >= cuts[band]) band++;
      let shown = [base[0] * color[0], base[1] * color[1], base[2] * color[2]];
      if (haze) {
        const t = Math.max(0, Math.min(1, (depth[pos] - haze.from) / (haze.to - haze.from))) * (haze.most || 1);
        shown = shown.map((value, k) => value + (haze.tint[k] - value) * t);
      }
      picture.set(shown, pos * 3);
      keys[pos] = (owners[i] * 16384 + pattern) * 16 + band + 1;
    }
    drawWires(depth, inked);
    return { width: W, height: H, keys, picture, inked, rays, depth, seen, partOf: (pos) => seen[pos] < 0 ? 0 : facets[owners[seen[pos]]].part, groupOf: (pos) => seen[pos] < 0 ? 0 : facets[owners[seen[pos]]].group, facetOf: (pos) => seen[pos] < 0 ? -1 : owners[seen[pos]] };
  }

  function drawWires(depth, inked) {
    wires.forEach(({ points, width }) => {
      const radius = width;
      for (let i = 0; i < points.length - 1; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const [p, q] = [project(a), project(b)];
        if (p[2] < NEAR || q[2] < NEAR) continue;
        const count = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
        for (let k = 0; k <= count; k++) {
          const t = k / count;
          const [x, y, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 1 / ((1 - t) / p[2] + t / q[2])];
          const [cx, cy] = [Math.round(x), Math.round(y)];
          if (cx < 0 || cy < 0 || cx >= W || cy >= H || depth[cy * W + cx] < z * 0.995 - 0.004) continue;
          for (let dy = -Math.ceil(radius); dy <= radius; dy++) for (let dx = -Math.ceil(radius); dx <= radius; dx++) {
            if (dx * dx + dy * dy > radius * radius) continue;
            const [u, v] = [cx + dx, cy + dy];
            if (u >= 0 && v >= 0 && u < W && v < H) inked[v * W + u] = 1;
          }
        }
      }
    });
  }

  return stage;
}
