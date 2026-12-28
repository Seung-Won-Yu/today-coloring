// 재료의 결. 색연필과 수채가 종이에 얼마나 진하게 묻는지를 정한다.
// 같은 자리는 늘 같은 값이라, 다시 열어도 저장한 그림과 똑같이 보인다. 이어 붙여도 티가 나지 않는 무늬 조각이다.
(function() {
  const PENCIL_SIZE = 256;
  const WATER_SIZE = 512;
  // 색연필을 눕힌 방향. 칸마다 하나씩 달라 보이게 한다.
  const PENCIL_DIRECTIONS = [[2, 3], [3, 2], [-2, 3], [1, 3]];

  function createRandom(seed) {
    let state = seed;
    return () => {
      state = state + 0x6D2B79F5 | 0;
      let t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // 가로세로가 이어지는 부드러운 얼룩
  function createClouds(size, cells, seed) {
    const random = createRandom(seed);
    const grid = Float32Array.from({ length: cells * cells }, random);
    const values = new Float32Array(size * size);
    const step = cells / size;
    const smooth = (t) => t * t * (3 - 2 * t);
    for (let y = 0, pos = 0; y < size; y++) {
      const gy = Math.floor(y * step);
      const ty = smooth(y * step - gy);
      const top = gy * cells;
      const bottom = (gy + 1) % cells * cells;
      for (let x = 0; x < size; x++, pos++) {
        const gx = Math.floor(x * step);
        const tx = smooth(x * step - gx);
        const right = (gx + 1) % cells;
        const a = grid[top + gx] + (grid[top + right] - grid[top + gx]) * tx;
        const b = grid[bottom + gx] + (grid[bottom + right] - grid[bottom + gx]) * tx;
        values[pos] = a + (b - a) * ty;
      }
    }
    return values;
  }

  // 0~255. 255 는 색이 꽉 찬 자리, 낮을수록 종이가 비친다.
  function createPencil([a, b], seed) {
    const size = PENCIL_SIZE;
    const random = createRandom(seed);
    const lines = Float32Array.from({ length: size }, random);
    const tooth = createClouds(size, 128, seed + 1);
    const pressure = createClouds(size, 16, seed + 2);
    const tile = new Uint8Array(size * size);
    for (let y = 0, pos = 0; y < size; y++) {
      for (let x = 0; x < size; x++, pos++) {
        const line = lines[(a * x + b * y & size - 1) >> 1 << 1];
        const depth = 0.93 + (line - 0.5) * 0.34 + (tooth[pos] - 0.5) * 0.5 + (pressure[pos] - 0.5) * 0.22;
        tile[pos] = Math.round(Math.max(0.42, Math.min(1, depth)) * 255);
      }
    }
    return tile;
  }

  function createWater(seed) {
    const wide = createClouds(WATER_SIZE, 6, seed);
    const middle = createClouds(WATER_SIZE, 19, seed + 1);
    const fine = createClouds(WATER_SIZE, 128, seed + 2);
    return Uint8Array.from(wide, (value, pos) => Math.round((value * 0.58 + middle[pos] * 0.3 + fine[pos] * 0.12) * 255));
  }

  const once = (create) => {
    let made = null;
    return () => made || (made = create());
  };

  window.PaintTexture = {
    PENCIL_SIZE,
    WATER_SIZE,
    getPencilTiles: once(() => PENCIL_DIRECTIONS.map((direction, index) => createPencil(direction, 101 + index * 17))),
    getWaterTile: once(() => createWater(7))
  };
})();
