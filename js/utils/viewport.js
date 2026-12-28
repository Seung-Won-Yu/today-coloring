// 확대·이동 계산. 그림 왼쪽 위를 기준으로 translate(x, y) scale(scale) 을 쓴다.
//   box  확대하지 않은 그림의 자리 { left, top, width, height }
//   area 그림을 보여 줄 수 있는 영역 { left, top, width, height } (box와 같은 좌표계)
(function() {
  const MIN_SCALE = 1;
  const MAX_SCALE = 5;
  const HOME = Object.freeze({ scale: 1, x: 0, y: 0 });

  function clampScale(scale) {
    return Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
  }

  function clampAxis(offset, boxStart, boxSize, areaStart, areaSize, scale) {
    const size = boxSize * scale;
    if (size <= areaSize) {
      // 자리가 남으면 그림이 화면 안에 있는 한 확대한 점을 따라간다. 배율이 1에 가까울수록 가운데로 모인다.
      const center = areaStart + (areaSize - size) / 2 - boxStart;
      const slack = Math.min(areaSize - size, boxSize * (scale - 1)) / 2;
      return Math.min(center + slack, Math.max(center - slack, offset));
    }
    return Math.min(areaStart - boxStart, Math.max(areaStart + areaSize - size - boxStart, offset));
  }

  // 그림이 화면 밖으로 사라지지 않게 잡아 둔다.
  function clampView(view, box, area) {
    const scale = clampScale(view.scale);
    if (scale <= 1) return HOME;
    return {
      scale,
      x: clampAxis(view.x, box.left, box.width, area.left, area.width, scale),
      y: clampAxis(view.y, box.top, box.height, area.top, area.height, scale)
    };
  }

  // from 자리에 있던 그림의 점이 to 자리로 오도록 확대한다. (두 손가락 확대, 휠 확대)
  function zoomAround(view, box, from, to, nextScale) {
    const scale = clampScale(nextScale);
    const ratio = scale / view.scale;
    return {
      scale,
      x: to.x - box.left - (from.x - box.left - view.x) * ratio,
      y: to.y - box.top - (from.y - box.top - view.y) * ratio
    };
  }

  // 그림 안의 한 점(0~1 비율)을 화면 가운데로 가져온다.
  function centerOn(point, box, area, scale) {
    return clampView({
      scale,
      x: area.left + area.width / 2 - box.left - point.x * box.width * scale,
      y: area.top + area.height / 2 - box.top - point.y * box.height * scale
    }, box, area);
  }

  window.Viewport = { MIN_SCALE, MAX_SCALE, HOME, clampScale, clampView, zoomAround, centerOn };
})();
