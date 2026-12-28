// 그림의 대칭. 만다라처럼 돌려도 같은 그림이나 좌우가 같은 그림을 찾아, 한 번 칠하면 짝이 되는 칸이 함께 칠해지게 한다.
// 기록에는 r: [돌리는 수, 뒤집는지] 만 남긴다. 그림 한가운데를 중심으로 한다.
(function() {
  const MAX_TURNS = 24;
  // 이 간격으로 자리를 골라 옮겨 보고, 이만큼이 제 짝을 찾으면 대칭으로 본다.
  const STEP = 8;
  const ENOUGH = 0.9;

  // 원래 자리까지 포함해 짝이 되는 자리로 옮기는 함수들
  function listTurns({ width, height }, spin) {
    const [count, mirrored] = spin || [1, 0];
    const cx = width / 2;
    const cy = height / 2;
    return Array.from({ length: count * (mirrored ? 2 : 1) }, (_, index) => {
      const angle = Math.PI * 2 * (index % count) / count;
      const flip = index >= count ? -1 : 1;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return (x, y) => {
        const dx = (x - cx) * flip;
        const dy = y - cy;
        return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
      };
    });
  }

  function isSpin(spin) {
    return Array.isArray(spin) && spin.length === 2 && Number.isInteger(spin[0]) && spin[0] >= 1 && spin[0] <= MAX_TURNS && (spin[1] === 0 || spin[1] === 1);
  }

  // 칸마다 여러 자리를 옮겨 본다. 짝이 맞으면 한 칸의 자리들이 모두 한 칸으로 옮겨 간다.
  // 가장 촘촘한 대칭 [돌리는 수, 뒤집는지]. 대칭이 아니면 null
  function findSymmetry(page) {
    if (page.symmetry !== undefined) return page.symmetry;
    const { width, height, labels, lineAlpha, cells } = page;
    const points = [];
    for (let y = STEP >> 1; y < height; y += STEP) for (let x = STEP >> 1; x < width; x += STEP) {
      const pos = y * width + x;
      if (labels[pos] && lineAlpha[pos] === 0) points.push([x, y, labels[pos]]);
    }
    const fits = (turn) => {
      const pairs = new Map();
      let inside = 0;
      for (const [x, y, label] of points) {
        const moved = turn(x + 0.5, y + 0.5);
        const [px, py] = [Math.floor(moved.x), Math.floor(moved.y)];
        // 돌리면 종이 밖으로 나가는 자리는 따지지 않는다.
        if (px < 0 || py < 0 || px >= width || py >= height) continue;
        inside++;
        const key = label * 65536 + labels[py * width + px];
        if (labels[py * width + px]) pairs.set(key, (pairs.get(key) || 0) + 1);
      }
      const best = new Map();
      pairs.forEach((count, key) => best.set(Math.floor(key / 65536), Math.max(best.get(Math.floor(key / 65536)) || 0, count)));
      return inside > points.length / 3 && [...best.values()].reduce((sum, count) => sum + count, 0) > inside * ENOUGH;
    };
    let count = 1;
    for (let turns = MAX_TURNS; turns >= 2 && count === 1; turns--) if (fits(listTurns(page, [turns, 0])[1])) count = turns;
    const mirrored = fits(listTurns(page, [1, 1])[1]) ? 1 : 0;
    page.symmetry = cells.length > 1 && (count > 1 || mirrored) ? [count, mirrored] : null;
    return page.symmetry;
  }

  window.Symmetry = { listTurns, isSpin, findSymmetry };
})();
