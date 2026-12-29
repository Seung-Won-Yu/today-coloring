// 재료의 결. 색연필과 수채가 종이에 얼마나 진하게 묻는지를 정한다.
// 같은 자리는 늘 같은 값이라, 다시 열어도 저장한 그림과 똑같이 보인다. 이어 붙여도 티가 나지 않는 무늬 조각이다.
(function(root) {
  const PENCIL_SIZE = 256;
  const WATER_SIZE = 512;
  const TOOTH_SIZE = 256;
  const FOIL_SIZE = 512;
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

  // 방향이 드러나지 않는 고운 알갱이. 잡음을 둘레로 번지게 해서 만든다.
  function createGrain(size, reach, seed) {
    const random = createRandom(seed);
    let values = Float32Array.from({ length: size * size }, random);
    // 가로, 세로를 두 번씩 번지게 하면 네모 자국이 남지 않는다.
    [1, size, 1, size].forEach((step) => {
      const next = new Float32Array(values.length);
      for (let pos = 0; pos < values.length; pos++) {
        const x = pos % size;
        let sum = 0;
        for (let k = -reach; k <= reach; k++) sum += step === 1 ? values[pos - x + (x + k & size - 1)] : values[(pos + k * size + values.length) % values.length];
        next[pos] = sum;
      }
      values = next;
    });
    return values;
  }

  // 알갱이를 한쪽으로 밀어 낸 자국
  function drag(values, size, [dx, dy], reach) {
    return values.map((_, pos) => {
      const x = pos % size;
      const y = (pos - x) / size;
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += values[(y + k * dy & size - 1) * size + (x + k * dx & size - 1)];
      return sum;
    });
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

  // 물이 고이는 자리. 물결 자국의 테두리가 드러나므로, 얼룩을 서로 밀어 네모난 티를 없애고 고운 알갱이는 넣지 않는다.
  function createPool(seed) {
    const [wide, middle, small, sway, swing] = [5, 11, 27, 9, 11].map((cells, index) => createClouds(WATER_SIZE, cells, seed + index));
    const last = WATER_SIZE - 1;
    return spreadEvenly(Float32Array.from(wide, (_, pos) => {
      const x = pos & last;
      const y = pos >> 9;
      const at = (y + (swing[pos] - 0.5) * 60 & last) * WATER_SIZE + (x + (sway[pos] - 0.5) * 60 & last);
      return wide[at] * 0.62 + middle[at] * 0.3 + small[at] * 0.08;
    }));
  }

  // 값의 순서만 남겨 0~255 가 고르게 나오게 한다. 그래야 "이만큼 세게 누르면 이만큼 덮인다"가 맞아떨어진다.
  function spreadEvenly(values) {
    const BINS = 4096;
    let low = Infinity;
    let high = -Infinity;
    for (const value of values) {
      if (value < low) low = value;
      if (value > high) high = value;
    }
    const binOf = (value) => Math.min(BINS - 1, (value - low) / (high - low) * BINS | 0);
    const ranks = new Uint32Array(BINS + 1);
    for (const value of values) ranks[binOf(value) + 1]++;
    for (let bin = 1; bin <= BINS; bin++) ranks[bin] += ranks[bin - 1];
    return Uint8Array.from(values, (value) => ranks[binOf(value)] * 256 / values.length);
  }

  // 종이의 요철. 0 은 색이 먼저 묻는 볼록한 자리, 255 는 끝까지 하얗게 남는 오목한 자리.
  function createTooth(sizes, seed) {
    const layers = sizes.map(([cells, weight], index) => [createClouds(TOOTH_SIZE, cells, seed + index), weight]);
    return spreadEvenly(Float32Array.from({ length: TOOTH_SIZE * TOOTH_SIZE }, (_, pos) => layers.reduce((sum, [values, weight]) => sum + values[pos] * weight, 0)));
  }

  // 크레용. 밀랍이 볼록한 자리에 걸려 비스듬히 밀린다. 값의 뜻은 요철과 같다.
  function createWax(seed) {
    const size = TOOTH_SIZE;
    const layers = [
      [createGrain(size, 1, seed), 0.52],
      [createGrain(size, 3, seed + 1), 0.3],
      [drag(createGrain(size, 1, seed + 2), size, [2, -1], 9), 0.5]
    ].map(([values, weight]) => [spreadEvenly(values), weight]);
    return spreadEvenly(Float32Array.from({ length: size * size }, (_, pos) => layers.reduce((sum, [values, weight]) => sum + values[pos] * weight, 0)));
  }

  // 구겨진 금박에 빛이 닿은 모습. 왼쪽 위에서 오는 빛을 기준으로 0 은 그늘, 255 는 번쩍이는 자리.
  function createFoil(seed) {
    const size = FOIL_SIZE;
    const wide = createClouds(size, 12, seed);
    const middle = createClouds(size, 34, seed + 1);
    const fine = createClouds(size, 110, seed + 2);
    const height = wide.map((value, pos) => value * 1.5 + middle[pos] * 0.62 + fine[pos] * 0.12);
    const at = (x, y) => height[(y & size - 1) * size + (x & size - 1)];
    return spreadEvenly(Float32Array.from(height, (_, pos) => {
      const x = pos % size;
      const y = (pos - x) / size;
      return at(x + 1, y) - at(x - 1, y) + (at(x, y + 1) - at(x, y - 1)) * 1.3;
    }));
  }

  // 반짝이 가루. 0~199 는 바탕의 고운 가루, 200 부터는 빛을 받은 알갱이.
  function createGlitter(seed) {
    const size = TOOTH_SIZE;
    const random = createRandom(seed);
    const tile = Uint8Array.from({ length: size * size }, () => 40 + random() * 150);
    for (let count = 0; count < 2300; count++) {
      const [cx, cy, radius] = [random() * size, random() * size, 0.8 + random() * random() * 2.1];
      const light = 200 + random() * 55;
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          if (Math.abs(x - cx) + Math.abs(y - cy) <= radius * 1.25) tile[(y & size - 1) * size + (x & size - 1)] = light;
        }
      }
    }
    return tile;
  }

  const once = (create) => {
    let made = null;
    return () => made || (made = create());
  };

  root.PaintTexture = {
    PENCIL_SIZE,
    WATER_SIZE,
    TOOTH_SIZE,
    FOIL_SIZE,
    createClouds,
    getPaperTile: once(() => createTooth([[256, 0.5], [128, 0.34], [47, 0.16]], 31)),
    // 색연필로 문지르는 종이. 손끝에 걸리는 결이 보이도록 알갱이가 조금 더 굵다.
    getSketchTile: once(() => createTooth([[168, 0.5], [92, 0.36], [38, 0.14]], 83)),
    getCrayonTile: once(() => createWax(47)),
    getFoilTile: once(() => createFoil(59)),
    getGlitterTile: once(() => createGlitter(71)),
    getPencilTiles: once(() => PENCIL_DIRECTIONS.map((direction, index) => createPencil(direction, 101 + index * 17))),
    getWaterTile: once(() => createWater(7)),
    // 붓으로 문지른 수채의 웅덩이
    getPoolTile: once(() => createPool(211))
  };
})(typeof window === "undefined" ? self : window);
