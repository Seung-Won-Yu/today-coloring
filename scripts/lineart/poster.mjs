// 포스터 한 장: 1920~30년대 여행 포스터의 낮은 시점과 과감한 기하. 큰 것은 진짜 원근으로 셈해서 그린다.
import { W, H, createRandom, facing, polar, rect } from "./kit.mjs";
import { TAU, bezier, body, curve, lerp, line, mix, range, stroke, toPath, within } from "./ink.mjs";

const UP = -Math.PI / 2;
const circle = (x, y, r, count = Math.max(32, Math.round(r / 1.3))) => range(count, (i) => polar(x, y, r, i / count * TAU));
const PLAIN = { width: 4.4, weight: 0 };
const sheet = (page, tint) => { page.tint(tint); page.shape(rect(-10, -10, W + 20, H + 20), 1); };
const flat = (page, points, width = 4.4) => page.shape(toPath(points), width);
const field = (page, points) => flat(page, [...points, [W + 30, H + 30], [-30, H + 30]], 5);

// 눈 자리에서 바라본 세상. (x, 높이, 멀리)를 종이 위의 점으로 옮긴다.
function camera(eye, target, focal, [cx, cy]) {
  const unit = (v) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ahead = unit(target.map((n, i) => n - eye[i]));
  const right = unit(cross([0, 1, 0], ahead));
  const up = cross(ahead, right);
  return (...spot) => { const d = spot.map((n, i) => n - eye[i]); const depth = Math.max(0.5, dot(d, ahead)); return [cx + focal * dot(d, right) / depth, cy - focal * dot(d, up) / depth]; };
}
// 길을 따라 양옆으로 벌린 띠. 굵기는 자리마다 다를 수 있다.
const beside = (points, wide) => points.map(([x, y], i) => { const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const w = wide(i / (points.length - 1)); return [x - (b[1] - a[1]) / l * w, y + (b[0] - a[0]) / l * w]; });
const pipe = (points, wide) => [...beside(points, wide), ...beside(points, (t) => -wide(t)).reverse()];
// 한 점에서 퍼지는 빛살 사이의 면
const wedge = (x, y, a, b, r0 = 0, r1 = 1700) => [...(r0 ? [polar(x, y, r0, a)] : [[x, y]]), polar(x, y, r1, a), polar(x, y, r1, b), ...(r0 ? [polar(x, y, r0, b)] : [])];
// 화면에서 오른쪽으로 나아가는 토막만 눈에 보이는 벽이다.
const wall = (low, high) => { const pairs = facingUs(low.map((p, i) => [p, high[i]])); return [...pairs.map((p) => p[0]), ...pairs.map((p) => p[1]).reverse()]; };
const facingUs = (points) => points.filter((point, i) => (i && point[0][0] > points[i - 1][0][0]) || (points[i + 1] && points[i + 1][0][0] > point[0][0]));

// 점들을 고무줄로 두른 바깥 윤곽 (둥근 덩어리의 실루엣)
function outline(points) {
  const list = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (all) => all.reduce((h, p) => { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); return [...h, p]; }, []);
  return [...half(list).slice(0, -1), ...half(list.reverse()).slice(0, -1)];
}
// 동그라미 여럿을 한 덩어리 구름으로 합친다.
function billow(page, puffs, tint, width = 5) {
  page.tint(tint);
  puffs.forEach(([x, y, r]) => page.shape(toPath(circle(x, y, r + width / 2)), width));
  puffs.forEach(([x, y, r]) => page.shape(toPath(circle(x, y, r)), 0));
}

function gull(page, x, y, s, angle = 0) {
  const m = facing(x, y, angle, s);
  const wing = (k) => [...bezier(m(3 * k, -20), m(36 * k, -66), m(84 * k, -66), m(156 * k, -22)), ...bezier(m(156 * k, -22), m(96 * k, -34), m(48 * k, -10), m(8 * k, 22)).slice(1)];
  page.tint("paper");
  [1, -1].forEach((k) => { body(page, wing(k), { width: 4, weight: 2.4 }); page.ink(toPath([...bezier(m(156 * k, -22), m(132 * k, -38), m(116 * k, -46), m(100 * k, -51)), m(110 * k, -31)])); });
  body(page, [...bezier(m(0, -40), m(16, -34), m(15, 10), m(5, 34)), m(17, 62), m(0, 56), m(-17, 62), ...bezier(m(-5, 34), m(-15, 10), m(-16, -34), m(0, -40))], { width: 4, weight: 2.4 });
  page.ink(toPath([m(-6, -37), m(2, -56), m(7, -37)]));
}

// 등을 보이고 선 사람들. 속까지 먹이라 칸이 되지 않는다.
function traveller(page, x, y, s, isLady) {
  const p = (u, v) => [x + u * s, y + v * s];
  const ink = (...points) => page.ink(toPath(points));
  if (isLady) {
    ink(...bezier(p(-13, -112), p(-22, -80), p(-13, -66), p(-25, -30)), ...bezier(p(25, -30), p(13, -66), p(20, -80), p(13, -112)));
    ink(p(-10, -34), p(-4, -34), p(-4, 0), p(-13, 0)); ink(p(10, -34), p(4, -34), p(4, 0), p(13, 0));
    ink(...bezier(p(-15, -122), p(-14, -150), p(14, -150), p(15, -122)), ...bezier(p(15, -122), p(8, -114), p(-8, -114), p(-15, -122)));
    ink(...bezier(p(6, -108), p(30, -112), p(34, -138), p(44, -166)), ...bezier(p(50, -164), p(42, -130), p(34, -98), p(8, -94)));
    ink(...bezier(p(44, -164), p(62, -186), p(74, -168), p(96, -184)), ...bezier(p(92, -170), p(74, -154), p(62, -168), p(46, -158)));
  } else {
    ink(...bezier(p(-18, -124), p(-30, -112), p(-26, -80), p(-24, -40)), ...bezier(p(24, -40), p(26, -80), p(30, -112), p(18, -124)));
    ink(p(-19, -44), p(-2, -44), p(-4, 0), p(-18, 0)); ink(p(19, -44), p(2, -44), p(4, 0), p(18, 0));
    page.ink(toPath(circle(...p(0, -136), 11 * s)));
    ink(...bezier(p(-25, -141), p(-14, -148), p(14, -148), p(25, -141)), ...bezier(p(25, -141), p(12, -138), p(-12, -138), p(-25, -141)));
    ink(p(-14, -142), p(-12, -161), p(-6, -164), p(0, -161), p(6, -164), p(12, -161), p(14, -142));
    ink(p(-26, -112), p(-22, -60), p(-30, -58), p(-34, -100)); ink(p(-52, -46), p(-22, -46), p(-22, -14), p(-52, -14)); page.line(toPath(bezier(p(-44, -46), p(-44, -58), p(-30, -58), p(-30, -46)), false), 3.4);
  }
}

export const posters = [
  { title: "출항", set: "sea", level: "normal", draw(page) {
    const see = camera([17, 2.4, -44], [9, 2.4, 0], 1310, [520, 905]);
    const TOP = 26;
    const SEA = 905;
    const sun = [96, SEA];
    // 해에서 멀어질수록 식어 가는 빛살
    const sky = (x, y) => { const r = Math.hypot(x - sun[0], y - sun[1]); const n = Math.floor((Math.atan2(y - sun[1], x - sun[0]) + 4) / 0.16) % 2; return (r < 360 ? ["yellow", "peach"] : r < 620 ? ["cream", "peach"] : ["sky", "skyDeep"])[n]; };
    sheet(page, sky);
    range(26, (i) => line(page, [polar(...sun, 130, -4 + i * 0.16), polar(...sun, 1400, -4 + i * 0.16)], 4));
    [360, 620].forEach((r) => line(page, circle(...sun, r), 4.4));
    page.tint("sun"); flat(page, circle(...sun, 172)); page.tint("cream"); flat(page, circle(...sun, 122), 5.4);
    // 선체: s 는 뱃머리에서 뒤로 간 정도, h 는 물에서 잰 높이
    const hull = (side, s, h) => { const k = h / TOP; const run = lerp(80, 44, k); const wide = 16 * Math.sin(Math.min(1, s) * Math.PI / 2) ** lerp(1.25, 0.85, k); return see(side * wide, h, -8 * k ** 1.6 + s * run); };
    const edge = (side, h) => { const all = range(90, (_, t) => hull(side, t * t * 2.4, h)); const far = all.reduce((best, p, i) => p[0] * side > all[best][0] * side ? i : best, 0); return all.slice(0, far + 1); };
    const strip = (side, h0, h1) => { const middle = range(5, (_, t) => edge(side, lerp(h0, h1, t)).pop()); return [...edge(side, h0).slice(0, -1), ...middle, ...edge(side, h1).slice(0, -1).reverse()]; };
    const levels = [0, 3.4, 8, 13, 18, 23.4, TOP];
    // 층층이 물러나는 앞이 둥근 선실
    const tier = (w, z0, h0, h1, back, tint, windows) => {
      const plan = (h) => [see(-w, h, 160), ...range(31, (_, t) => { const u = t * 2 - 1; return see(w * Math.sign(u) * Math.abs(u) ** 0.8, h, z0 + back * Math.abs(u) ** 2.6); }), see(w, h, 160)];
      page.tint(tint);
      within(page, wall(plan(h0), plan(h1)), () => { if (windows) range(15, (i) => { const at = 3 + i * 2; const [a, b] = [plan(lerp(h0, h1, 0.3)), plan(lerp(h0, h1, 0.72))]; page.ink(toPath([a[at], a[at + 1], b[at + 1], b[at]])); }); }, PLAIN);
    };
    const funnel = (x, z, h0, h1) => {
      const ringAt = (h) => range(41, (_, t) => see(x + 5.6 * Math.sin((t * 2 - 1) * Math.PI), h, z + 0.22 * (h - h0) - 8 * Math.cos((t * 2 - 1) * Math.PI)));
      [[0, 0.62, "red"], [0.62, 0.78, "paper"], [0.78, 1, "char"]].forEach(([a, b, tint]) => { page.tint(tint); flat(page, wall(ringAt(lerp(h0, h1, a)), ringAt(lerp(h0, h1, b))), 5); });
    };
    // 연기는 바람에 길게 눕는다.
    const plume = (x, z, h, reach, rise, thick) => {
      const [px, py] = see(x, h, z);
      const path = (k) => bezier([px + 50 * k, py + 8], [px - 10 + 60 * k, py - rise * 0.9 - thick * k * 0.5], [px - reach * 0.45, py - rise * 0.3 - thick * k], [px - reach, py - rise * 1.3 - thick * k * 1.5], 14);
      const steps = [-1, -0.45, 0.2, 1];
      range(3, (i) => { page.tint(["stone", "paper", "stone"][i]); flat(page, [...path(steps[i]), ...path(steps[i + 1]).reverse()], 4.6); });
    };
    plume(7, 98, 80, 820, 20, 40); plume(1, 66, 74, 760, 84, 66);
    funnel(13, 134, 40, 84); funnel(7, 98, 40, 80); funnel(1, 66, 44, 74);
    tier(9, 50, 50, 54, 10, "cream", 1); tier(11, 46, 45, 50, 10, "paper"); tier(12.6, 40, 40, 45, 10, "cream", 1); tier(14, 35, 34, 40, 10, "paper"); tier(14.8, 30, 25, 34, 10, "cream");
    range(6, (i) => { page.tint(["red", "skyDeep", "blue", "skyDeep", "blue", "paper"][i]); flat(page, strip(-1, levels[i], levels[i + 1])); });
    range(6, (i) => {
      const mark = hull(1, 0.16 + (i % 2) * 0.075, levels[i])[0];
      page.tint((x) => i === 0 ? "red" : i === 5 ? "paper" : [["blue", "night"], ["night", "navy"]][i % 2][x > mark ? 1 : 0]);
      within(page, strip(1, levels[i], levels[i + 1]), () => { if (i && i < 5) range(5, (k) => { const s = 0.16 + k * 0.15 + (i % 2) * 0.075; line(page, [hull(1, s, levels[i]), hull(1, s, levels[i + 1])], 4); }); }, PLAIN);
    });
    // 뱃머리 날과 둥근 창
    line(page, range(24, (_, t) => hull(1, 0, t * TOP)), 8);
    [15.5, 20.5].forEach((h) => range(14, (i) => { const [x, y] = hull(1, 0.2 + i * 0.046, h); page.ink(toPath(circle(x, y, lerp(8, 3.6, i / 13)))); }));
    // 닻
    const [ax, ay] = hull(1, 0.055, 16.4);
    page.tint("paper"); flat(page, circle(ax, ay, 19), 4.4); page.ink(toPath(circle(ax, ay, 9)));
    page.ink(toPath([[ax - 6, ay], [ax + 6, ay], [ax + 8, ay + 78], [ax - 4, ay + 78]]));
    page.ink(toPath([...bezier([ax - 40, ay + 40], [ax - 30, ay + 76], [ax - 10, ay + 84], [ax + 2, ay + 96]), ...bezier([ax + 2, ay + 96], [ax + 18, ay + 88], [ax + 38, ay + 82], [ax + 48, ay + 48]), ...bezier([ax + 32, ay + 62], [ax + 22, ay + 72], [ax + 12, ay + 76], [ax + 2, ay + 76]), ...bezier([ax + 2, ay + 76], [ax - 8, ay + 72], [ax - 20, ay + 66], [ax - 26, ay + 52])]));
    // 물결과 그림자
    const row = (i) => SEA + 11 * i + 2.1 * i * i;
    page.tint((x, y) => ["water", "waterDeep"][range(9).filter((i) => y > row(i + 1)).length % 2]); field(page, [[-30, SEA], [W + 30, SEA]]);
    range(9, (i) => line(page, range(40, (_, t) => [t * 940 - 20, row(i + 1) + (3 + i * 0.9) * Math.sin(t * (30 - i * 1.6) + i * 2)]), 4));
    const lens = (x0, x1, y, h, tint) => { page.tint(tint); const m = (x0 + x1) / 2; flat(page, [...bezier([x0, y], [m - (x1 - x0) * 0.2, y - h], [m + (x1 - x0) * 0.2, y - h], [x1, y]), ...bezier([x1, y], [m + (x1 - x0) * 0.2, y + h], [m - (x1 - x0) * 0.2, y + h], [x0, y]).slice(1, -1)], 4); };
    range(8, (i) => { const y = (row(i) + row(i + 1)) / 2 + 6; const k = i / 7; lens(lerp(190, 330, k) - (i % 2) * 46, lerp(850, 560, k) + (i % 2) * 40, y, 10 + i * 2.2, i % 2 ? "night" : "navy"); });
    range(4, (i) => { const y = (row(i) + row(i + 1)) / 2 + 4; lens(96 - 110 + i * 14 - (i % 2) * 20, 96 + 90 - i * 12 + (i % 2) * 16, y, 8 + i * 2, i % 2 ? "sun" : "yellow"); });
    // 배웅하는 부두
    const quay = [[-30, 1082], [392, 1106]];
    page.tint("peach"); flat(page, [...quay, [470, H + 30], [-30, H + 30]], 5.4);
    range(3, (i) => line(page, [[-30, 1112 + i * 34], [405 + i * 17.6, 1130 + i * 28]], 4));
    traveller(page, 96, 1150, 1.05, 0); traveller(page, 166, 1152, 1.05, 1);
    gull(page, 610, 800, 1.15, -0.2); gull(page, 800, 640, 0.66, -0.34); gull(page, 60, 470, 0.5, 0.2);
  } },
  { title: "밤을 가르는 급행", set: "night", level: "normal", draw(page) {
    const see = camera([-3.3, 0.9, -6.1], [-0.2, 0.9, 0], 1500, [640, 872]);
    const [NOSE, WIDE, MID, TOP] = [2.7, 1.5, 3.1, 5.5];
    const lamp = see(0, MID, -0.1);
    // 전조등에서 퍼지는 빛살
    sheet(page, "navy");
    range(30, (i) => { page.tint((x, y) => { const r = Math.hypot(x - lamp[0], y - lamp[1]); return i % 2 ? (r < 640 ? "night" : "navy") : r < 400 ? "yellow" : r < 640 ? "sun" : "dusk"; }); flat(page, wedge(...lamp, UP + (i - 0.5) * TAU / 30, UP + (i + 0.5) * TAU / 30), 4); });
    [400, 640].forEach((r) => line(page, circle(...lamp, r), 4));
    // 땅과 철길
    page.tint(["purple", "dawn"]); field(page, [[-30, 872], [W + 30, 872]]);
    [-60, -26, -12, -6.4, -3.9, 9, 20, 60].forEach((x) => line(page, [see(x, 0, 400), see(x, 0, -4)], 4.4));
    page.tint("mauve"); flat(page, [see(-2.3, 0, 300), see(-2.3, 0, -4.9), see(2.3, 0, -4.9), see(2.3, 0, 300)], 5);
    range(12, (i) => { const z = 1.6 - i * 0.6; page.tint("plum"); flat(page, [see(-1.7, 0, z), see(-1.7, 0, z - 0.3), see(1.7, 0, z - 0.3), see(1.7, 0, z)], 4); });
    [-0.95, 0.95].forEach((x) => { page.tint("cream"); flat(page, [see(x - 0.09, 0.14, 60), see(x - 0.09, 0.14, -5), see(x + 0.09, 0.14, -5), see(x + 0.09, 0.14, 60)], 5); });
    // 증기: 뒤로 눕는 세 겹
    const steam = (r, dx, dy, tint) => billow(page, range(13, (i, t) => [lerp(640, -60, t) + dx, 470 * t ** 1.5 + dy, r * (i % 2 ? 1 : 0.74)]), tint);
    steam(168, -30, 0, "dawn"); steam(122, 0, 60, "lilac"); steam(82, 34, 112, "cream");
    // s 0~1 은 둥근 코, 그 뒤는 곧은 몸. a 는 왼쪽 아래(0)에서 등(0.5)을 넘어 오른쪽 아래(1)까지.
    const skin = (s, a) => {
      const q = s >= 1 ? 1 : Math.sin(s * Math.PI / 2) ** 0.8;
      const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.72;
      const u = Math.PI * 1.5 * (a - 0.5);
      return see(WIDE * q * soft(Math.sin(u)), MID + (TOP - MID) * q * soft(Math.cos(u)), s >= 1 ? NOSE + s - 1 : NOSE * (1 - Math.cos(s * Math.PI / 2)));
    };
    const along = (a, s0, s1) => range(24, (_, t) => skin(lerp(s0, s1, s0 < 1 ? t : t * t), a));
    // 코에서 등을 넘어가 보이지 않게 되는 곳
    const rim = (a) => 0.05 + range(48).findIndex((i) => { const [p, q, r] = [skin(0.05 + i * 0.02, a), skin(0.07 + i * 0.02, a), skin(0.05 + i * 0.02, a + 0.01)]; return i === 47 || (q[0] - p[0]) * (r[1] - p[1]) < (q[1] - p[1]) * (r[0] - p[0]); }) * 0.02;
    const band = (a0, a1, s0, s1) => {
      const [e0, e1] = [a0, a1].map((a) => s1 > 1 ? s1 : rim(a));
      const across = (s, t0, a, b) => range(Math.ceil(Math.abs(b - a) * 60) + 2, (_, t) => skin(lerp(s, t0, t), lerp(a, b, t)));
      return [...along(a0, s0, e0), ...across(e0, e1, a0, a1), ...along(a1, s0, e1).reverse(), ...across(s0, s0, a1, a0)];
    };
    const silhouette = outline([...range(20, (i) => i / 20), ...range(30, (i) => 1 + i * i * 0.05)].flatMap((at) => range(41, (_, a) => skin(at, at > 1 ? Math.max(0.1, a) : a))));
    // 바퀴
    page.tint("char"); flat(page, [see(-1.2, 0.2, 1.5), see(-1.2, 2, 1.5), see(-1.2, 2, 60), see(-1.2, 0.2, 60)]);
    range(4, (i) => { const z = 9.85 - i * 2.05; const wheel = (r) => range(40, (_, t) => see(-1.36, 1.02 + r * Math.sin(t * TAU), z + r * Math.cos(t * TAU))).slice(1); page.tint("red"); flat(page, wheel(0.94), 5); page.tint("cream"); flat(page, wheel(0.74), 4); });
    page.tint("char"); flat(page, silhouette);
    // 한 겹씩 번갈아 접힌 붉은 면과 그 사이의 은빛 줄
    const folds = (from, to, s0, s1) => { for (let i = to; i >= from; i--) { page.tint(i % 2 ? "red" : "brick"); flat(page, band(i / 12, (i + 1) / 12, s0, s1), 4); page.tint("cream"); flat(page, band((i + 0.8) / 12, (i + 1) / 12, s0, s1), 4); } };
    folds(1, 5, 1, 40); folds(-2, 13, 0.05, 1);
    range(5, (i) => { page.tint("yellow"); const at = 2 + i * 1.5 + i * i * 0.5; flat(page, band(0.176, 0.218, at, at + 0.9 + i * 0.4), 4); });
    page.tint("cream"); flat(page, band(0, 0.42, 0.97, 1.12), 4.4);
    line(page, [...silhouette, silhouette[0]], 7);
    // 전조등
    const disc = (r, z) => range(41, (_, t) => see(r * Math.cos(t * TAU), MID + r * Math.sin(t * TAU), z)).slice(1);
    [[0.86, 0.1, "cream"], [0.74, -0.1, "red"], [0.62, -0.2, ["sun", "yellow"]], [0.36, -0.24, "cream"], [0.2, -0.24, "yellow"]].forEach(([r, z, tint]) => { page.tint(tint); within(page, disc(r, z), () => { if (r === 0.62) range(20, (i) => line(page, [disc(0.1, z)[i * 2], disc(0.7, z)[i * 2]], 4)); }, { width: 5, weight: 0 }); });
    // 배장기: 앞이 둥근 치마
    const skirt = (h, w) => range(31, (_, t) => { const u = t * 2 - 1; return see(w * Math.sign(u) * Math.abs(u) ** 0.8, h, -0.3 + 2.4 * Math.abs(u) ** 2.4); });
    [[1.5, 1.2, 1.66, "cream"], [1.2, 0.95, 1.7, "red"], [0.95, 0.2, 1.7, "char"]].forEach(([h1, h0, w, tint]) => {
      page.tint(tint === "char" ? ["char", "brick"] : tint);
      within(page, wall(skirt(h0, tint === "char" ? w * 0.86 : w), skirt(h1, w)), () => { if (tint === "char") range(11, (i) => line(page, [skirt(h1, w)[4 + i * 2], skirt(h0, w * 0.86)[4 + i * 2]], 5)); }, { width: 5, weight: 0 });
    });
    range(5, (i) => page.ink(toPath(circle(...skirt(1.075, 1.7)[11 + i * 2], 5))));
    [-0.98, 0.9].forEach((x) => [[0.27, "cream"], [0.16, "sun"]].forEach(([r, tint]) => { page.tint(tint); flat(page, range(28, (_, t) => see(x + r * Math.cos(t * TAU), 1.36 + r * Math.sin(t * TAU), 0.2)).slice(1), 5); }));
  } },
  { title: "탐조등의 밤", set: "forest", level: "hard", draw(page) {
    const random = createRandom(29);
    const see = camera([0, 2, 0], [0, 2 + Math.tan(0.72), 1], 860, [430, 690]);
    // 탐조등: 겹친 만큼 밝아진다.
    const beams = [[150, 1300, 760, -80, 60], [-60, 1250, 420, -80, 64], [820, 1300, 120, -60, 66], [960, 1200, 560, -80, 54]].map(([x0, y0, x1, y1, w]) => { const l = Math.hypot(x1 - x0, y1 - y0); const [nx, ny] = [-(y1 - y0) / l, (x1 - x0) / l]; return [[x0 + nx * 12, y0 + ny * 12], [x1 + nx * w, y1 + ny * w], [x1 - nx * w, y1 - ny * w], [x0 - nx * 12, y0 - ny * 12]]; });
    const isIn = (x, y, points) => points.every(([ax, ay], i) => { const [bx, by] = points[(i + 1) % points.length]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0; });
    const arcs = (x, y) => Math.floor(Math.hypot(x - 430, y - 1250) / 170);
    const night = (x, y) => { const n = beams.filter((b) => isIn(x, y, b) || isIn(x, y, [...b].reverse())).length; return n ? ["mint", "cream", "paper"][Math.min(2, n - 1)] : arcs(x, y) % 2 ? "pine" : "teal"; };
    sheet(page, night);
    range(8, (i) => line(page, circle(430, 1250, 170 * (i + 1)), 4));
    beams.forEach((b) => flat(page, b, 4.4));
    // 비행선
    const ship = facing(176, 122, -0.2);
    const gore = (k) => bezier(ship(-172, 0), ship(-120, 74 * k), ship(80, 84 * k), ship(168, 0));
    [[-122, -20, -178, -66], [-122, 20, -178, 66]].forEach(([u0, v0, u1, v1]) => { page.tint("brick"); flat(page, [ship(u0, v0), ship(u1, v1), ship(u1 - 6, v1 * 0.3), ship(-150, 0)], 5); });
    page.tint("slate"); flat(page, [ship(-30, 50), ship(44, 50), ship(30, 84), ship(-18, 84)], 5);
    page.tint(["cream", "sand"]);
    body(page, [...gore(-1), ...gore(1).reverse().slice(1, -1)], { width: 6, weight: 4 });
    [-0.62, -0.2, 0.24, 0.64].forEach((k) => line(page, gore(k), 4));
    [-90, -10, 74].forEach((u) => line(page, bezier(ship(u, -60 + Math.abs(u) * 0.1), ship(u + 26, -20), ship(u + 26, 20), ship(u, 60 - Math.abs(u) * 0.1)), 4));
    // 탑 하나: 위 단부터 그리면 앞으로 나온 아래 단이 가려 준다.
    const tower = (x, z, turn, tiers, tints, frieze = 0) => [...tiers].reverse().forEach(([w, h0, h1, cols, rows, gap = 0.3]) => {
      const corner = range(4, (i) => [x + w * Math.cos(turn + i * TAU / 4), z + w * Math.sin(turn + i * TAU / 4)]);
      corner.forEach((a, i) => {
        const b = corner[(i + 1) % 4];
        const at = (u, h) => see(lerp(a[0], b[0], u), h, lerp(a[1], b[1], u));
        if (at(0, h1)[0] > at(1, h1)[0]) return;
        const isLit = (a[0] + b[0]) / 2 < x;
        page.tint(tints[isLit ? 0 : 1]);
        within(page, [at(0, h0), at(1, h0), at(1, h1), at(0, h1)], () => {
          range(cols - 1, (c) => line(page, [at((c + 1) / cols, h0), at((c + 1) / cols, h1)], 4));
          if (frieze && w > 30) { flat(page, [at(0, lerp(h1, h0, 0.13)), at(1, lerp(h1, h0, 0.13)), at(1, h1), at(0, h1)], 4.4); page.tint(isLit ? "sun" : "wood"); range(cols, (c) => flat(page, [at(c / cols, lerp(h1, h0, 0.12)), at((c + 0.5) / cols, lerp(h1, h0, 0.015)), at((c + 1) / cols, lerp(h1, h0, 0.12))], 4)); }
        }, { width: 5.6, weight: 0 });
        range(cols, (c) => range(rows, (r) => {
          const u = (k) => (c + lerp(gap, 1 - gap, k)) / cols; const h = (k) => lerp(h0, h1, (r + lerp(0.18, 0.86, k)) / rows * (frieze ? 0.86 : 1));
          const isOn = random() < 0.55;
          page.tint(isOn ? "sun" : "yellow");
          const pane = [at(u(0), h(0)), at(u(1), h(0)), at(u(1), h(1)), at(u(0), h(1))];
          if (random() < 0.3) page.ink(toPath(pane)); else flat(page, pane, 3.6);
        }));
      });
    });
    tower(-70, 150, 0.4, [[26, 0, 110, 4, 6], [18, 110, 140, 2, 2], [10, 140, 160, 1, 1]], ["slate", "char"]);
    tower(78, 160, 1.1, [[30, 0, 120, 4, 6], [20, 120, 150, 2, 2], [11, 150, 172, 1, 1]], ["slate", "char"]);
    // 부채 왕관과 바늘
    const [topX, topY] = see(0, 188, 92);
    const fan = (r, k) => polar(topX, topY + 14, r, Math.PI * (1 + k));
    page.tint("cream"); flat(page, [[topX - 11, topY], [topX - 2.5, topY - 236], [topX + 2.5, topY - 236], [topX + 11, topY]], 5);
    range(18, (i) => { const [a, b] = [i / 18, (i + 1) / 18]; const tip = i % 2 ? [a, b] : [b, a]; page.tint(i % 2 ? "brick" : "sun"); flat(page, [fan(0, 0), fan(158, tip[0]), ...bezier(fan(158, tip[0]), fan(158, lerp(...tip, 0.55)), fan(144, tip[1]), fan(126, tip[1])).slice(1)], 5); });
    page.tint("cream"); flat(page, range(25, (_, t) => fan(56, t)), 5);
    tower(0, 92, 0.16, [[33, 0, 66, 6, 7], [27, 66, 106, 5, 4], [21, 106, 146, 3, 3], [15, 146, 184, 2, 2]], ["cream", "tan"], 1);
    tower(0, 92, 0.16, [[33, 0, 66, 6, 7], [27, 66, 106, 5, 4], [21, 106, 146, 4, 2], [15, 146, 182, 3, 1], [10, 182, 204, 2, 1]], ["cream", "tan"], 1);
    tower(-44, 52, 0.3, [[18, 0, 40, 4, 5], [13, 40, 52, 3, 1]], ["slate", "char"]);
    tower(46, 50, 1.2, [[18, 0, 34, 4, 5], [13, 34, 48, 3, 1]], ["slate", "char"]);
  } },
  { title: "부채를 편 공작", category: "동물과 자연", set: "tropic", level: "hard", draw(page) {
    const root = [448, 830];
    sheet(page, "navy");
    // 꼬리: 바깥 줄부터 안으로 겹친다.
    const TURN = TAU / 32;
    const feather = (R, a, row) => {
      const m = facing(...root, a);
      const h = R * Math.sin(TURN / 2) * 1.04;
      const tip = (k, q) => bezier(m(R - h * 1.5, -h * k), m(R - h * 0.35, -h * k), m(R + h * 0.15 * q, -h * k * 0.62), m(R + h * 0.15 * q, 0));
      const petal = (k, q, low) => [m(low, -h * k * 0.5), ...tip(k, q), ...tip(-k, q).reverse().slice(1), m(low, h * k * 0.5)];
      page.tint(row % 2 ? "leaf" : "teal"); body(page, petal(1, 1, 60), { width: row > 3 ? 4.2 : 4.8, weight: row > 2 ? 0 : 1.8 });
      page.tint(row % 2 ? "teal" : "waterDeep"); if (row < 5) flat(page, petal(0.76, -1.2, 60), 3.8);
      const eye = (u, r, tint, w = 4) => { page.tint(tint); const p = (x, y) => m(R - h * u + x * h * r, y * h * r); flat(page, [...bezier(p(-1.7, 0), p(-0.9, -0.5), p(-0.6, -1), p(0.1, -1)), ...bezier(p(0.1, -1), p(0.7, -1), p(1, -0.5), p(1, 0)).slice(1), ...bezier(p(1, 0), p(1, 0.5), p(0.7, 1), p(0.1, 1)).slice(1), ...bezier(p(0.1, 1), p(-0.6, 1), p(-0.9, 0.5), p(-1.7, 0)).slice(1, -1)], w); };
      eye(0.98, 0.56, "sun"); 
      if (row < 5) eye(0.94, 0.34, "navy", 3.8); 
    };
    [1000, 850, 705, 565, 430, 305].forEach((R, row) => range(23, (i) => feather(R, UP + (i - 11 + (row % 2) * 0.5) * TURN, row)));
    // 층계 받침
    [[-30, 926, 1108, 26], [92, 804, 1066, 18], [226, 670, 1024, 10]].forEach(([x0, x1, y, n]) => {
      range(n, (i) => { page.tint(i % 2 ? "char" : "sand"); flat(page, [[lerp(x0, x1, i / n), y], [lerp(x0, x1, (i + 1) / n), y], [lerp(x0, x1, (i + 1) / n), H + 30], [lerp(x0, x1, i / n), H + 30]], 4.4); });
      page.tint("cream"); flat(page, [[x0 - 8, y - 14], [x1 + 8, y - 14], [x1 + 8, y + 14], [x0 - 8, y + 14]], 5.4);
    });
    range(9, (i) => { page.tint(i % 2 ? "coral" : "sun"); flat(page, [[448, H + 24], ...range(8, (_, t) => polar(448, H + 24, 150, Math.PI * (1 + (i + t) / 9)))], 5); });
    page.tint("cream"); flat(page, circle(448, H + 24, 58), 5);
    // 늘어뜨린 날개깃
    [-1, 1].forEach((k) => range(6, (i) => { const m = facing(448 + k * 60, 790, Math.PI / 2 - k * lerp(1.12, 0.42, i / 5)); page.tint(i % 2 ? "cream" : "coral"); const [L, w] = [lerp(236, 206, i / 5), 26]; body(page, [...bezier(m(0, -w * 0.5), m(L * 0.5, -w), m(L * 0.9, -w), m(L, 0)), ...bezier(m(L, 0), m(L * 0.9, w), m(L * 0.5, w), m(0, w * 0.5)).slice(1)], { width: 4.6, weight: 2 }); }));
    // 다리
    [[414, 940, 404], [482, 940, 492]].forEach(([x, y, foot]) => { page.ink(toPath([[x - 9, y], [x + 9, y], [foot + 5, 1004], [foot - 5, 1004]])); [-30, 0, 30].forEach((u) => stroke(page, [[foot, 994], [foot + u * 0.6, 1003], [foot + u, 1012]], { from: 9, mid: 8, to: 3 })); });
    // 볏: 작은 부채
    range(5, (i) => { const at = (r, k) => polar(436, 404, r, UP - 0.75 + (i + k) * 0.36); page.tint(i % 2 ? "teal" : "sun"); flat(page, [at(0, 0), at(84, 0), ...bezier(at(84, 0), at(108, 0.1), at(108, 0.9), at(84, 1)).slice(1)], 4.8); });
    // 목은 길게 흐르고 가슴은 비늘로 덮인다.
    page.tint("char"); body(page, [...bezier([412, 402], [392, 404], [374, 414], [362, 434]), ...bezier([362, 434], [378, 430], [394, 430], [412, 432])], { width: 5, weight: 2 });
    const torso = curve([[402, 420], [410, 466], [420, 530], [408, 604], [364, 690], [328, 784], [342, 880], [398, 942], [448, 954], [500, 942], [556, 880], [570, 784], [534, 690], [496, 604], [484, 530], [486, 460], [472, 406], [438, 384], [410, 394]], true, 8);
    page.tint((x, y) => y < 600 ? "skyDeep" : y < 700 ? "blue" : y < 830 ? "night" : "navy");
    within(page, torso, () => {
      for (let row = 9; row >= 0; row--) range(9, (i) => body(page, circle(448 + (i - 4 + (row % 2) * 0.5) * 48, 628 + row * 34, 28), { width: 4, weight: 0 }));
      page.tint("skyDeep"); flat(page, [[340, 360], [560, 360], [560, 560], ...bezier([540, 570], [500, 676], [396, 676], [370, 570])], 4.4);
      [[430, 462, 444, 540, 434, 636], [460, 460, 470, 540, 470, 636]].forEach(([x0, y0, x1, y1, x2, y2]) => line(page, curve([[x0, y0], [x1, y1], [x2, y2]]), 4));
      line(page, curve([[380, 446], [440, 460], [500, 440]]), 4.4);
    }, { width: 7, weight: 4 });
    page.tint("paper"); flat(page, circle(434, 418, 15), 4.2); page.ink(toPath(circle(432, 418, 7.5)));
  } },
  { title: "설산 케이블카", set: "sunset", level: "normal", draw(page) {
    const sun = [770, 262];
    sheet(page, "peach");
    range(26, (i) => { page.tint(["yellow", "peach", "dusk"][i % 3]); flat(page, wedge(...sun, i / 26 * TAU, (i + 1) / 26 * TAU), 4); });
    [[140, "peach"], [104, "sun"], [70, "cream"]].forEach(([r, tint]) => { page.tint(tint); flat(page, circle(...sun, r), 5); });
    // 봉우리: 그늘과 빛의 큰 두 면 위에, 등줄기를 따라 번개처럼 꺾인 면을 얹는다.
    const crag = ([ax, ay], [bx, by]) => {
      const random = createRandom(Math.round(Math.min(ax, bx) * 7 + Math.max(ay, by) * 131));
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 46));
      const sway = range(n, () => random.between(-7, 7)); const isBack = ax > bx || (ax === bx && ay > by);
      return range(n, (i) => { const k = isBack ? n - i : i; return [lerp(ax, bx, i / n) + (i ? sway[k] : 0), lerp(ay, by, i / n) + (i ? sway[k] * 0.6 : 0)]; });
    };
    const facet = (tint, ...points) => { page.tint(tint); flat(page, points.flatMap((p, i) => crag(p, points[(i + 1) % points.length])), 4.4); };
    const west = [[540, 66], [490, 140], [462, 226], [396, 296], [368, 380], [290, 446], [240, 540], [140, 604], [80, 700], [-30, 762]];
    const east = [[540, 66], [588, 168], [612, 250], [668, 318], [700, 400], [772, 470], [820, 560], [930, 640]];
    const spine = [[540, 66], [570, 190], [516, 296], [592, 430], [524, 570], [628, 724], [590, 940]];
    facet("blue", ...west, [-30, 940], ...[...spine].reverse().slice(0, -1));
    facet("navy", [396, 296], [334, 470], [350, 520], [196, 670], [212, 730], [40, 940], [250, 940], [300, 720], [390, 570], [404, 420]);
    facet("night", [540, 66], [506, 200], [450, 300], [404, 420], [516, 296], [570, 190]);
    facet("navy", [516, 296], [436, 440], [462, 500], [360, 650], [384, 720], [290, 940], [420, 940], [450, 740], [500, 640], [494, 520], [592, 430]);
    facet("night", [524, 570], [492, 720], [520, 780], [450, 940], [590, 940], [628, 724]);
    facet("paper", ...east, [930, 940], ...[...spine].reverse().slice(0, -1));
    facet("skyDeep", [588, 168], [598, 300], [660, 390], [640, 450], [740, 590], [716, 660], [850, 840], [760, 780], [660, 640], [592, 430], [560, 372], [570, 190]);
    facet("sky", [700, 400], [716, 500], [796, 600], [780, 660], [930, 820], [930, 640], [820, 560], [772, 470]);
    facet("skyDeep", [628, 724], [706, 850], [700, 940], [590, 940]);
    [[626, 300, 22, 60], [742, 486, 26, 58], [690, 700, 18, 60], [836, 640, 20, 56]].forEach(([x, y, w, h]) => page.ink(toPath([[x, y], [x + w, y + h * 0.5], [x + w * 0.8, y + h], [x + w * 0.3, y + h * 0.55]])));
    line(page, [...[...west].reverse(), ...east.slice(1)].flatMap((p, i, all) => all[i + 1] ? crag(p, all[i + 1]) : [p]), 7);
    // 전나무: 층마다 왼쪽은 그늘, 오른쪽은 눈빛
    const fir = (x, y, h, n, tints = ["pine", "leafDark"]) => range(n, (i) => {
      const w = h * lerp(0.27, 0.1, i / n); const top = y - h * (i + 1.9) / (n + 0.9); const low = y - h * i / (n + 0.9);
      const side = (k) => [[x, top], ...bezier([x, top], [x + k * w * 0.3, lerp(top, low, 0.55)], [x + k * w * 0.7, lerp(top, low, 0.8)], [x + k * w, low]), [x + k * w * 0.62, low - h * 0.02], [x + k * w * 0.4, low + h * 0.025], [x + k * w * 0.16, low - h * 0.008], [x, low + h * 0.02]];
      page.tint(tints[0]); body(page, side(-1), { width: 4.6, weight: 0 }); page.tint(tints[1]); body(page, side(1), { width: 4.6, weight: 0 });
    });
    const hill = (tint, points) => { page.tint(tint); field(page, curve(points, false, 14)); };
    const snow = curve([[-30, 884], [200, 850], [460, 838], [700, 872], [930, 890]], false, 14);
    range(13, (i) => { const x = 14 + i * 74; fir(x, snow.find((p) => p[0] >= x)[1] + 6, 124 + (i * 37 % 40), 2); });
    page.tint("sky"); field(page, snow);
    // 산장: 앞벽과 눈 덮인 지붕
    const chalet = (x, y, s, k) => {
      const p = (u, v) => [x + u * s * k, y + v * s];
      page.tint("brick"); flat(page, [p(0, 0), p(0, -52), p(110, -52), p(110, 0)]);
      page.tint("cream"); flat(page, [p(-84, 0), p(-84, -48), p(-42, -88), p(0, -48), p(0, 0)], 5);
      page.tint("paper"); flat(page, [p(-42, -112), p(74, -112), p(126, -44), p(14, -44)], 5); flat(page, [p(-42, -112), p(14, -44), p(0, -40), p(-42, -88), p(-88, -38), p(-104, -44)], 5);
      page.tint("sun"); [[-71, -38, 25, 28], [-38, -38, 25, 28], [16, -40, 32, 28], [62, -40, 32, 28]].forEach(([u, v, w, h]) => flat(page, [p(u, v), p(u + w, v), p(u + w, v + h), p(u, v + h)], 4));
    };
    chalet(300, 942, 0.86, 1); chalet(640, 930, 0.8, -1);
    // 뾰족탑
    page.tint("cream"); flat(page, [[452, 970], [452, 862], [500, 862], [500, 970]], 5); page.tint("brick"); flat(page, [[440, 866], [476, 752], [512, 866]], 5.4); page.ink(toPath([...range(12, (_, t) => polar(476, 894, 9, Math.PI * (1 + t))), [485, 916], [467, 916]]));
    chalet(520, 1000, 1.1, 1);
    hill("paper", [[-30, 990], [180, 970], [420, 1004], [700, 1020], [930, 966]]);
    // 눈밭을 내려가는 사람과 두 줄기 자국
    const trail = curve([[690, 1019], [540, 1032], [420, 1062], [404, 1096], [500, 1136]], false, 12);
    [-9, 9].forEach((d) => line(page, beside(trail, (t) => d * lerp(0.4, 1, t)), 4.2));
    const at = facing(536, 1140, 0.3, 1.05); const blot = (...points) => page.ink(toPath(points.map(([u, v]) => at(u, v))));
    blot([-66, 22], [58, 22], [74, 12], [70, 28], [-66, 30]); blot([-54, 4], [66, 4], [82, -6], [78, 10], [-54, 11]);
    blot([-26, -34], [4, -28], [22, -10], [12, 22], [0, 22], [4, -6], [-22, -16]); blot([-30, -30], [-12, -72], [12, -66], [8, -44], [-6, -16]);
    blot([0, -62], [34, -46], [44, -52], [46, -42], [32, -36], [-4, -50]); blot([42, -50], [46, -50], [-34, 24], [-38, 22]);
    page.ink(toPath(circle(...at(10, -82), 12))); blot([-4, -72], [-30, -84], [-58, -76], [-34, -70], [-2, -62]);
    fir(74, 1190, 330, 4); fir(210, 1230, 250, 4); fir(842, 1210, 350, 4); fir(706, 1240, 220, 3);
    // 케이블과 객차
    const [cx, cy] = [262, 566];
    const rope = (x) => 330 - (x - cx) * 0.62;
    [0, 13].forEach((d) => line(page, [[-20, rope(-20) + d], [548, rope(548) + d]], 5));
    page.tint("red"); flat(page, [[528, 178], [528, 146], [556, 126], [584, 146], [584, 178]], 5);
    page.tint("navy"); flat(page, [[cx - 11, 338], [cx + 13, 330], [cx + 24, 440], [cx + 8, 470], [cx - 8, 470], [cx + 4, 440]], 5);
    [-44, -15, 15, 44].forEach((u) => { page.tint("sun"); flat(page, circle(cx + u, rope(cx + u) - 13, 13), 5); });
    const oval = (w, h, y = 0) => range(72, (i) => { const [c, n] = [Math.cos(i / 72 * TAU), Math.sin(i / 72 * TAU)]; return [cx + w * Math.sign(c) * Math.abs(c) ** 0.52, cy + y + h * Math.sign(n) * Math.abs(n) ** 0.62]; });
    page.tint("navy"); flat(page, oval(120, 40, 80), 5);
    page.tint("red");
    within(page, oval(172, 100), () => {
      page.tint("cream"); flat(page, [[0, cy - 120], [cx + 190, cy - 120], [cx + 190, cy - 62], [0, cy - 62]]);
      [36, 58].forEach((v) => flat(page, [[0, cy + v], [cx + 190, cy + v], [cx + 190, cy + v + 11], [0, cy + v + 11]], 4));
      const posts = [-180, -146, -84, 0, 84, 146, 180];
      range(6, (i) => { page.tint(["skyDeep", "sky"][i % 2]); flat(page, [[cx + posts[i] + 4, cy - 50], [cx + posts[i + 1] - 4, cy - 50], [cx + posts[i + 1] - 4, cy + 16], [cx + posts[i] + 4, cy + 16]], 5); });
      [[-46, 1], [44, 0], [112, 1]].forEach(([u, isHat]) => { page.ink(toPath(circle(cx + u, cy - 16, 11))); page.ink(toPath([[cx + u - 20, cy + 16], [cx + u - 14, cy - 4], [cx + u + 14, cy - 4], [cx + u + 20, cy + 16]])); page.ink(toPath(isHat ? [[cx + u - 19, cy - 20], [cx + u - 11, cy - 24], [cx + u - 9, cy - 38], [cx + u + 9, cy - 38], [cx + u + 11, cy - 24], [cx + u + 19, cy - 20]] : circle(cx + u, cy - 20, 13))); });
    }, { width: 7, weight: 6 });
  } },
  { title: "무대 위의 재즈", category: "음식과 소품", set: "candy", level: "hard", draw(page) {
    const [ox, oy] = [448, 600];
    // 둥근 무대: 빛살처럼 짠 마루와 조명 세 개
    const spots = [[-60, -80, 262, 760, 236], [980, -60, 600, 330, 226], [990, 1230, 700, 800, 200]].map(([ax, ay, x, y, q]) => { const far = Math.hypot(x - ax, y - ay); const a = Math.atan2(y - ay, x - ax); const half = Math.asin(q / far); const reach = Math.cos(half) * far; const [p, e] = [polar(ax, ay, reach, a - half), polar(ax, ay, reach, a + half)]; const from = a - half - Math.PI / 2; return [[ax, ay], ...range(40, (_, t) => polar(x, y, q, from + t * (Math.PI + 2 * half))), e].map((point, i) => i === 1 ? p : point); });
    const isInside = (x, y, points) => points.reduce((is, [ax, ay], i) => { const [bx, by] = points[(i + 1) % points.length]; return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !is : is; }, false);
    sheet(page, (x, y) => (Math.floor((x + 2000) / 74.7) + Math.floor((y + 2000) / 74.7)) % 2 ? "navy" : "night");
    range(12, (i) => line(page, [[i * 74.7 - 1, 0], [i * 74.7 - 1, H]], 4)); range(17, (i) => line(page, [[0, i * 74.7 - 58], [W, i * 74.7 - 58]], 4));
    // 네 귀퉁이의 탁자
    [[-6, H + 6, 3], [W + 6, H + 6, 2], [-6, -6, 0], [W + 6, -6, 1]].forEach(([x, y, k]) => {
      page.tint("brick"); flat(page, circle(x, y, 188), 6);
      range(28, (i) => { page.tint(i % 2 ? "cream" : "coral"); flat(page, wedge(x, y, i / 28 * TAU, (i + 1) / 28 * TAU, 0, 166), 4.4); });
      page.tint("cream"); flat(page, circle(x, y, 104), 5);
      const glass = facing(x, y, (k + 0.5) * Math.PI / 2); page.tint("navy"); flat(page, circle(x, y, 40), 5); [[27, "sun"], [15, "yellow"]].forEach(([q, tint]) => { page.tint(tint); flat(page, circle(...glass(70, 0), q), 4.4); });
    });
    page.tint("sun"); flat(page, circle(ox, oy, 560), 6); page.tint("cream"); flat(page, circle(ox, oy, 530), 5);
    page.tint((x, y) => { const n = Math.floor((Math.atan2(y - oy, x - ox) + 7) / TAU * 28) % 2; return spots.some((spot) => isInside(x, y, spot)) ? ["blush", "pink"][n] : ["plum", "mauve"][n]; });
    within(page, circle(ox, oy, 505), () => { range(28, (i) => line(page, [[ox, oy], polar(ox, oy, 520, i / 28 * TAU - 7)], 4)); spots.forEach((spot) => line(page, [...spot, spot[0]], 4.4)); }, PLAIN);
    const via = (m, points, step = 8) => curve(points.map(([u, v]) => m(u, v)), false, step);
    // 위에서 본 연주자: 어깨, 두 팔, 모자
    const player = (x, y, a, hands, suit, hat, spread = 74) => {
      const m = facing(x, y, a);
      hands.forEach((hand, i) => { const k = i ? 1 : -1; const elbow = m(34, k * spread); page.tint(suit); flat(page, pipe(via((u, v) => [u, v], [m(-6, k * 46), elbow, hand]), (t) => lerp(21, 13, t)), 5); page.tint("peach"); flat(page, circle(...hand, 14), 4.4); });
      page.tint(suit); body(page, [...bezier(m(26, -30), m(34, -78), m(-18, -86), m(-30, -40)), ...bezier(m(-30, -40), m(-38, -16), m(-38, 16), m(-30, 40)), ...bezier(m(-30, 40), m(-18, 86), m(34, 78), m(26, 30))], { width: 5.4, weight: 3 });
      page.tint(hat); body(page, range(40, (i) => m(4 + 50 * Math.cos(i / 40 * TAU), 43 * Math.sin(i / 40 * TAU))), { width: 5.4, weight: 3 });
      page.tint("char"); flat(page, range(30, (i) => m(33 * Math.cos(i / 30 * TAU), 28 * Math.sin(i / 30 * TAU))), 4);
      page.tint(hat); const crown = range(30, (i) => m(27 * Math.cos(i / 30 * TAU), (22 - 5 * Math.cos(i / 30 * TAU)) * Math.sin(i / 30 * TAU))); flat(page, crown, 4); stroke(page, via(m, [[-18, 0], [2, 0], [20, 0]]), { from: 2, mid: 7, to: 2 });
    };
    // 그랜드 피아노
    { const m = facing(262, 740, -0.3, 1.16);
      const lid = (k) => [...bezier(m(-150 + k, 150), m(-150 + k, 0), m(-150 + k, -90), m(-150 + k, -160)), ...bezier(m(-150 + k, -160), m(-146 + k, -226 + k), m(-50, -232 + k), m(-22 - k * 0.4, -168)), ...bezier(m(-22 - k * 0.4, -168), m(10 - k, -70 + k * 0.5), m(150 - k, -70 + k * 0.7), m(150 - k, 20)), m(150 - k, 150)];
      page.tint("char"); body(page, lid(0), { width: 7, weight: 6 });
      page.tint(["sun", "yellow"]);
      within(page, lid(17), () => { range(9, (i) => line(page, [m(-140 + i * 34, 130), m(-140 + i * 15, -230)], 4)); line(page, via(m, [[-150, -40], [-60, -10], [20, 50], [150, 70]]), 6); }, { width: 5, weight: 0 });
      page.tint("char"); flat(page, [m(-150, 96), m(150, 96), m(150, 150), m(-150, 150)], 5); page.tint("cream"); flat(page, [m(-70, 104), m(70, 104), m(70, 122), m(-70, 122)], 4);
      page.tint("char"); flat(page, [m(-160, 140), m(160, 140), m(160, 202), m(-160, 202)], 6);
      range(14, (i) => { const u = -140 + i * 20; page.tint("paper"); flat(page, [m(u, 152), m(u + 20, 152), m(u + 20, 196), m(u, 196)], 3.8); });
      range(14, (i) => { if (i % 7 !== 2 && i % 7 !== 6) page.ink(toPath([m(-126 + i * 20, 152), m(-114 + i * 20, 152), m(-114 + i * 20, 178), m(-126 + i * 20, 178)])); });
      page.tint("brick"); flat(page, [m(-70, 246), m(70, 246), m(70, 300), m(-70, 300)], 5);
      player(...m(0, 262), -0.3 + UP, [m(-60, 186), m(64, 184)], "navy", "cream"); }
    // 드럼
    { const m = facing(622, 300, 0.24, 1.02);
      const drum = (u, v, q, tints) => tints.forEach((tint, i) => { page.tint(tint); body(page, circle(...m(u, v), q * [1, 0.8, 0.3][i]), { width: i ? 4 : 5.4, weight: i ? 0 : 3 }); });
      const cymbal = (u, v, q) => { page.tint(["sun", "yellow"]); within(page, circle(...m(u, v), q), () => { const c = m(u, v); [0.3, 0.9, 1.9, 2.4].forEach((a) => line(page, [polar(...c, q, a), polar(...c, q, a + Math.PI)], 3.8)); page.tint("cream"); flat(page, circle(...c, q * 0.34), 4); }, { width: 5.4, weight: 3 }); page.ink(toPath(circle(...m(u, v), 5))); };
      page.tint("brick"); flat(page, [m(-62, 26), m(62, 26), m(62, 118), m(-62, 118)], 6); page.tint("cream"); [[14, 34], [110, 130]].forEach(([a, b]) => flat(page, [m(-72, a), m(72, a), m(72, b), m(-72, b)], 5));
      drum(-62, -46, 40, ["cream", "paper"]); drum(80, -40, 50, ["brick", "paper"]); drum(-40, 48, 38, ["brick", "paper"]); drum(42, 48, 40, ["brick", "paper"]);
      cymbal(-132, 34, 60); cymbal(136, 62, 66); cymbal(-128, -76, 44);
      player(...m(4, -136), 0.24 - UP, [m(48, -78), m(-46, -84)], "navy", "sun");
      [[48, -78, 70, -20], [-46, -84, -74, -30]].forEach(([u, v, a, b]) => stroke(page, [m(u, v), mix(m(u, v), m(a, b), 0.5), m(a, b)], { from: 8, mid: 7, to: 5 })); }
    // 콘트라베이스
    { const m = facing(222, 356, -0.24, 0.98);
      const half = [[0, -168], [26, -150], [62, -118], [72, -84], [58, -46], [50, -10], [64, 20], [96, 56], [98, 104], [66, 142], [0, 152]];
      const outline = curve([...half, ...half.slice(1, -1).reverse().map(([u, v]) => [-u, v])].map(([u, v]) => m(u, v)), true, 7);
      page.tint("brick"); body(page, outline, { width: 6.4, weight: 6 });
      page.tint(["sun", "orange"]); const heart = m(0, 0); within(page, outline.map(([x, y]) => mix([x, y], heart, 0.12)), () => { line(page, [m(0, -170), m(0, 170)], 4);  }, { width: 4.4, weight: 0 });
      [-1, 1].forEach((k) => stroke(page, via(m, [[k * 42, 2], [k * 32, 0], [k * 36, 22], [k * 48, 42], [k * 54, 62], [k * 44, 62]]), { from: 5, mid: 8, to: 5 }));
      page.tint("char"); flat(page, [m(-9, -322), m(9, -322), m(15, -40), m(-15, -40)], 5); flat(page, [m(-8, 60), m(8, 60), m(16, 138), m(-16, 138)], 5);
      page.tint("cream"); flat(page, [m(-26, 34), m(26, 34), m(22, 50), m(-22, 50)], 4.4);
      page.tint("brick"); body(page, [m(-12, -318), m(-15, -362), ...bezier(m(-15, -362), m(-22, -396), m(22, -396), m(15, -362)), m(12, -318)], { width: 5, weight: 2 });
      [[-338, 1], [-354, -1]].forEach(([v, k]) => stroke(page, [m(k * 12, v), m(k * 24, v), m(k * 34, v)], { from: 6, mid: 7, to: 12 }));
      [-7, 7].forEach((u) => line(page, [m(u, -40), m(u, 60)], 2.6)); player(...m(-132, -28), 0.1, [m(-10, -206), m(-24, 4)], "navy", "orange"); }
    // 트럼펫
    { const m = facing(622, 584, Math.PI + 0.2, 1.06);
      page.tint("sun"); page.tube(toPath(via(m, [[-52, 0], [-76, 6], [-80, 20], [-72, 34], [-40, 38], [30, 38], [58, 34], [66, 20], [58, 5], [30, 0]]), false), 11, 4.4);
      page.tint("yellow"); body(page, pipe(via(m, [[-122, 0], [-60, 0], [20, 0], [74, 0], [112, 0], [138, 0]]), (t) => 7 + 44 * Math.max(0, (t - 0.55) / 0.45) ** 2.6), { width: 5, weight: 3 });
      page.tint("cream"); [-16, 6, 28].forEach((u) => flat(page, [m(u - 9, -14), m(u + 9, -14), m(u + 9, 48), m(u - 9, 48)], 4.4)); page.tint("sun"); flat(page, range(28, (i) => m(140 + 9 * Math.cos(i / 28 * TAU), 52 * Math.sin(i / 28 * TAU))), 5);
      player(...m(-160, 4), Math.PI + 0.2, [m(8, -28), m(-26, 54)], "navy", "cream", 60); }
    // 색소폰
    { const m = facing(676, 852, 0.36, 1.12);
      page.tint("yellow"); body(page, pipe(via(m, [[60, -124], [24, -146], [2, -128], [2, -80], [0, 10], [-6, 62], [-34, 92], [-66, 74], [-80, 20], [-92, -34]], 6), (t) => t < 0.2 ? 7 : lerp(11, 27, (t - 0.2) / 0.6) + 24 * Math.max(0, (t - 0.8) / 0.2) ** 2), { width: 5.4, weight: 4 });
      page.tint("sun"); flat(page, range(30, (i) => m(-94 + 52 * Math.cos(i / 30 * TAU), -38 + 16 * Math.sin(i / 30 * TAU) + 9 * Math.cos(i / 30 * TAU))), 5);
      [-78, -52, -26, 2, 30].forEach((v, i) => page.ink(toPath(circle(...m(i % 2 ? 4 : -3, v), 5 + i * 0.6)))); page.tint("cream"); [[-20, 78], [-62, 44]].forEach(([u, v]) => flat(page, circle(...m(u, v), 12), 4));
      player(...m(104, -96), 0.3 + Math.PI, [m(16, 34), m(14, -62)], "navy", "sun", 58); }
    // 가운데 마이크
    [[46, "char"], [30, "cream"], [15, "sun"]].forEach(([q, tint]) => { page.tint(tint); flat(page, circle(ox, oy, q), 5); });
  } }
];
