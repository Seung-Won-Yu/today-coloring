// 벽에 거는 견본의 색. 물은 물빛, 꽃은 꽃빛이 되도록 칸마다 직접 정한다.
// 번호는 색칠 화면이 도안을 읽을 때 매기는 칸 순서다. 도안의 선을 고치면 번호가 밀리므로 여기도 함께 본다.
(function() {
  const mix = (from, to, t) => "#" + [1, 3, 5].map((at) => {
    const [a, b] = [from, to].map((color) => parseInt(color.slice(at, at + 2), 16));
    return Math.round(a + (b - a) * t).toString(16).padStart(2, "0");
  }).join("");
  // 여러 색 사이를 매끄럽게 잇는다. t 는 0에서 1까지
  const ramp = (colors, t) => {
    const at = Math.max(0, Math.min(1, t)) * (colors.length - 1);
    const from = Math.min(colors.length - 2, Math.floor(at));
    return mix(colors[from], colors[from + 1], at - from);
  };

  // 선 하나를 사이에 두고 맞닿은 칸
  function findNeighbors(page) {
    const { labels, width, height, cells } = page;
    const order = new Map(cells.map((cell, index) => [cell.label, index]));
    const near = cells.map(() => new Set());
    const scan = (start, step, length) => {
      let last = -1;
      let gap = 0;
      for (let i = 0, pos = start; i < length; i++, pos += step) {
        const index = order.get(labels[pos]);
        if (index === undefined) { gap++; continue; }
        if (last >= 0 && last !== index && gap < 9) { near[last].add(index); near[index].add(last); }
        last = index;
        gap = 0;
      }
    };
    for (let y = 0; y < height; y += 3) scan(y * width, 1, width);
    for (let x = 0; x < width; x += 3) scan(x, width, height);
    return near;
  }

  const pick = (table) => {
    const colors = new Map();
    Object.entries(table).forEach(([color, ids]) => ids.forEach((id) => colors.set(id, color)));
    return colors;
  };

  function paintPoppies(cells) {
    const fixed = pick({
      "#F6B04E": [14], "#FFE9BD": [12],
      "#D98C93": [27], "#E3A08F": [24], "#A96A8E": [35], "#B7768F": [40], "#AD6E8E": [43, 41],
      "#C9352C": [34, 69, 71], "#E2513C": [39, 44, 74, 75, 76, 77], "#F0785A": [52, 83, 80],
      "#D9577A": [29, 68], "#EB8098": [36, 37, 70, 73], "#F6A9B0": [49, 78],
      "#D8B35C": [28, 42, 50, 72], "#8FB072": [30, 31, 45, 46, 56, 57], "#B5CB8B": [32, 33, 47, 55, 58]
    });
    const rays = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 15, 17, 19, 21, 23];
    const lowRays = [11, 16, 18, 20, 22, 25, 26];
    const field = new Set([48, 51, 53, 59, 60, 62, 66]);
    return cells.map((cell, index) => {
      if (fixed.has(index)) return fixed.get(index);
      const ray = rays.includes(index) ? rays.indexOf(index) : lowRays.indexOf(index) + 1;
      if (rays.includes(index) || lowRays.includes(index)) return ray % 2 ? "#FBD9A5" : "#F5B183";
      if (field.has(index)) return "#7E9C70";
      return ["#2F6A4B", "#6FA35F", "#4A8557", "#9DBF78", "#3C7850"][index % 5];
    });
  }

  function paintBalls(cells) {
    const balls = [[318, 363, 292], [610, 896, 282], [761, 150, 130], [163, 1020, 138]];
    const holds = (outer, inner) => outer !== inner && outer.minX <= inner.minX && outer.maxX >= inner.maxX && outer.minY <= inner.minY && outer.maxY >= inner.maxY;
    return cells.map((cell) => {
      const x = (cell.minX + cell.maxX) / 2;
      const y = (cell.minY + cell.maxY) / 2;
      const isShape = cells.some((other) => holds(other, cell));
      const ball = balls.find(([bx, by, r]) => Math.hypot(x - bx, y - by) < r);
      if (!ball) return isShape ? "#D9A3A8" : "#3A3768";
      // 빛이 왼쪽 위에서 오는 것처럼 밝은 자리를 조금 옮긴다.
      const depth = Math.hypot(x - ball[0] + ball[2] * 0.24, y - ball[1] + ball[2] * 0.24) / (ball[2] * 1.2);
      return isShape
        ? ramp(["#E4573D", "#D8464F", "#A83A68", "#F2A07A", "#F6C79B"], depth)
        : ramp(["#FFF0CF", "#FFD592", "#F8A463", "#DE5F55", "#8E3568"], depth);
    });
  }

  function paintStarryNight(cells, page) {
    const fixed = pick({
      "#7C95D6": [5, 6, 7, 53, 69, 73], "#BFCBEE": [10, 12, 55, 70, 75], "#F6E2A4": [11, 13, 16, 58, 72, 76], "#F3BE45": [17], "#FFF7DF": [22], "#E9A62F": [15, 19, 62, 74, 78],
      "#EFE3B8": [48, 35, 63, 71],
      "#F4C24A": [122, 133, 134, 135, 136, 137, 138, 142, 143, 144, 145, 146],
      "#F1E3CC": [125, 140, 113], "#E6CDAE": [127, 139, 141],
      "#B34E3A": [110, 121], "#C9764B": [117, 111], "#7A4A73": [120, 94],
      "#4E7D5C": [128, 132],
      "#25483F": [52, 61, 65, 104, 108, 115, 159], "#35614D": [56, 68, 147, 105, 124, 161], "#4B7E5C": [64, 112]
    });
    const fields = [154, 156, 158, 160, 150, 148, 149, 152, 157, 155, 153, 151];
    const hills = new Set([90, 92, 96, 99, 101, 102, 103, 106, 107, 109, 114, 116, 118, 119, 123, 126, 129, 130, 131]);
    // 하늘의 결은 소용돌이 가운데에서 멀어질수록 어두워졌다 밝아졌다 한다.
    const near = findNeighbors(page);
    const isSky = (index) => !fixed.has(index) && !hills.has(index) && !fields.includes(index);
    const steps = new Map([[46, 0], [47, 0], [26, 0], [60, 1], [67, 1]]);
    for (const [index, step] of steps) near[index].forEach((other) => { if (isSky(other) && !steps.has(other)) steps.set(other, step + 1); });
    const blues = ["#8BA3DA", "#6883C8", "#4A63AE", "#354A92", "#28376F", "#354A92", "#4A63AE", "#6883C8"];
    return cells.map((cell, index) => {
      if (fixed.has(index)) return fixed.get(index);
      if (fields.includes(index)) return ["#D9BE62", "#A9B565", "#E8D28B", "#86A262"][fields.indexOf(index) % 4];
      if (hills.has(index)) return ramp(["#4C6D92", "#6F93AE", "#9DBAC4", "#BFD2C8"], ((cell.minY + cell.maxY) / 2 - 760) / 170);
      return blues[(steps.get(index) || 0) % blues.length];
    });
  }

  function paintFivePeaks(cells) {
    const fixed = pick({
      "#C8372D": [13], "#F0C766": [10], "#FBF6E6": [14], "#EADBB4": [9], "#D9C48E": [12],
      "#F6EBD3": [3, 4, 7, 8, 29, 30, 40, 41, 34, 35, 46, 47, 45, 51, 56, 50, 55, 59, 28, 31], "#EDB9A0": [5, 37, 39],
      "#3C8A86": [53, 63, 64], "#67A992": [82, 97, 98], "#A3C79A": [137, 149, 151], "#E3D08D": [190],
      "#F2F5EC": [140, 142, 141, 143], "#A8D0D2": [138, 144, 139, 145],
      "#B1492F": [174, 182, 200, 204, 194, 173, 175, 183, 196, 203, 186, 199], "#DE9468": [187, 201, 205, 209, 230, 269, 188, 202, 206, 210, 235, 270, 291],
      "#D8BC84": [225, 218, 243, 219, 227, 245], "#BF9A62": [226, 242, 244, 228],
      "#8DB073": [261, 262, 267, 276, 292, 265, 266, 268, 277, 293], "#3E7C58": [310, 311], "#6A9F61": [294, 295], "#A9C27C": [323, 324], "#E3D08D ": [348, 349],
      "#1F4B3C": [101, 102, 131, 132, 133, 134, 152, 154, 180, 181], "#2D6A4E": [125, 126, 148, 150, 176, 177]
    });
    const peaks = new Set([22, 23, 24, 25, 43, 44, 76, 78, 135, 136, 184, 185, 32, 33, 54, 58, 71, 70, 38, 42, 48, 60, 65, 67, 69, 72, 73, 74, 75, 77, 79, 80]);
    const slopes = new Set([164, 165, 171, 172, 178, 179, 166, 156, 163, 191, 192, 193, 195, 197, 198, 189, 146, 147, 153, 155, 207, 208]);
    return cells.map((cell, index) => {
      if (fixed.has(index)) return fixed.get(index).trim();
      const y = (cell.minY + cell.maxY) / 2;
      if (peaks.has(index)) return index % 2 ? "#1F5670" : "#2A6A80";
      if (slopes.has(index)) return index % 2 ? "#4E8F7C" : "#78AD8D";
      if (index >= 85 && index <= 170) return ["#3E8E6B", "#5BA57A", "#4A9870"][index % 3];
      // 물결 비늘: 바깥 띠는 깊은 물, 안쪽은 물거품
      if (y > 870) return cell.maxX - cell.minX > 104 ? "#2B7597" : cell.maxX - cell.minX > 66 ? "#74B5C1" : "#EAF3EE";
      return ramp(["#4C86A8", "#7FAFBD", "#B5D0C6", "#E8E0C2"], y / 560);
    });
  }

  window.CoverColors = { "garden-04": paintPoppies, "endless-07": paintBalls, "vista-01": paintStarryNight, "folk-01": paintFivePeaks };
})();
