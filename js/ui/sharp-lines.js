// 확대했을 때 겹치는 또렷한 선. 캔버스의 선은 확대하면 흐려지므로, 화면에 보이는 자리만 원본 선(SVG)으로 다시 그린다.
//   ink    검은 선. 곱해서 겹치면 흐린 선이 있던 자리가 까맣게 다듬어진다.
//   stain  그 자리에 밴 색. 밝게 겹치면 까만 선이 물든 색으로 돌아온다.
(function() {
  // 겹치는 선 그림의 가장 큰 넓이 (픽셀). 많이 확대해도 휴대폰의 메모리를 넘지 않게 한다.
  const LIMIT = 4000000;

  function createSharpLines(ink, stain, session) {
    const { page, width, height } = session;
    // 선이 있는 자리만 하얀 그림과, 선에 밴 색을 원래 크기로 적어 둔 그림
    const [shape, sheet] = [document.createElement("canvas"), document.createElement("canvas")];
    let view = null;

    const resize = (canvas, w, h) => {
      canvas.width = w;
      canvas.height = h;
    };
    const place = (canvas) => Object.assign(canvas.style, { left: view.x * 100 + "%", top: view.y * 100 + "%", width: view.width * 100 + "%", height: view.height * 100 + "%" });

    // 그림의 area 안에서 선에 밴 색을 다시 칠한다.
    function refresh(area) {
      if (!view) return;
      if (!session.isStained()) {
        resize(stain, 0, 0);
        return;
      }
      if (stain.width !== ink.width || stain.height !== ink.height) {
        [stain, shape].forEach((canvas) => resize(canvas, ink.width, ink.height));
        resize(sheet, width, height);
        place(stain);
        const context = shape.getContext("2d");
        context.drawImage(ink, 0, 0);
        context.globalCompositeOperation = "difference";
        context.fillStyle = "#fff";
        context.fillRect(0, 0, shape.width, shape.height);
        area = { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 };
      }
      const [w, h] = [area.maxX - area.minX + 1, area.maxY - area.minY + 1];
      sheet.getContext("2d").putImageData(new ImageData(session.readStains(area), w, h), area.minX, area.minY);
      const [across, down] = [stain.width / (view.width * width), stain.height / (view.height * height)];
      const left = Math.max(0, Math.floor((area.minX - view.x * width) * across));
      const top = Math.max(0, Math.floor((area.minY - view.y * height) * down));
      const right = Math.min(stain.width, Math.ceil((area.maxX + 1 - view.x * width) * across));
      const bottom = Math.min(stain.height, Math.ceil((area.maxY + 1 - view.y * height) * down));
      if (right <= left || bottom <= top) return;
      const context = stain.getContext("2d");
      context.save();
      context.beginPath();
      context.rect(left, top, right - left, bottom - top);
      context.clip();
      context.drawImage(shape, 0, 0);
      context.globalCompositeOperation = "multiply";
      context.drawImage(sheet, view.x * width, view.y * height, view.width * width, view.height * height, 0, 0, stain.width, stain.height);
      context.restore();
    }

    // next 는 화면에 보이는 자리 { x, y, width, height, scale }. 그림에서의 비율이고, 확대하지 않았으면 null 이다.
    function show(next) {
      view = next;
      if (!view) {
        [ink, stain, shape, sheet].forEach((canvas) => resize(canvas, 0, 0));
        return;
      }
      const { offsetWidth, offsetHeight } = ink.parentElement;
      const shownWidth = offsetWidth * view.scale * view.width;
      const shownHeight = offsetHeight * view.scale * view.height;
      const density = Math.min(window.devicePixelRatio, Math.sqrt(LIMIT / (shownWidth * shownHeight)));
      resize(ink, Math.round(shownWidth * density), Math.round(shownHeight * density));
      resize(stain, 0, 0);
      place(ink);
      ink.getContext("2d").drawImage(page.lines, view.x * width, view.y * height, view.width * width, view.height * height, 0, 0, ink.width, ink.height);
      refresh();
    }

    return { show, refresh };
  }

  window.SharpLines = { createSharpLines };
})();
