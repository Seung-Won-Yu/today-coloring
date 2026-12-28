// 색칠 도구: 재료 고르기, 색연필 통, 색 조합 책.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { useDialogKeyboard } = window.Dialogs;

  const MEDIA = [
    { id: "pencil", name: "색연필" },
    { id: "marker", name: "마카" },
    { id: "water", name: "수채" }
  ];
  const SAMPLE_WIDTH = 60;
  const SAMPLE_HEIGHT = 34;

  // 도안에서 고를 수 있는 조합. 사진으로 만든 내 도안이면 그 사진에서 뽑은 색이 맨 앞에 온다.
  function listSets(art) {
    return art && art.ownSet ? [art.ownSet, ...window.COLOR_SETS] : window.COLOR_SETS;
  }

  function findSet(id, sets = window.COLOR_SETS) {
    return sets.find((set) => set.id === id) || sets[0];
  }

  // 그림을 걸 벽 색. 사진으로 만든 도안은 색을 가리지 않는 먹색 벽에 건다.
  function findWall(art) {
    const set = window.COLOR_SETS.find((item) => item.id === art.set);
    return set && !art.isOwn ? set.wall : "#3A3833";
  }

  function findColorName(color) {
    const all = [...window.PALETTE, ...window.COLOR_SETS.flatMap((set) => set.colors)];
    const found = all.find((item) => item.c === color);
    return found ? found.name : "고른 색";
  }

  // 이 색 위에는 어두운 표시가 어울리는지
  function isLight(hex) {
    const value = parseInt(hex.slice(1), 16);
    return (value >> 16 & 255) * 0.299 + (value >> 8 & 255) * 0.587 + (value & 255) * 0.114 > 165;
  }

  // 칠했을 때와 똑같은 결을 보여 주는 견본
  function MediumSample({ medium, color }) {
    const canvasRef = React.useRef(null);
    React.useEffect(() => {
      const size = SAMPLE_WIDTH * SAMPLE_HEIGHT;
      const page = window.PaintEngine.createPaintPage({
        width: SAMPLE_WIDTH,
        height: SAMPLE_HEIGHT,
        base: new Uint8ClampedArray(size * 4).fill(255),
        lineAlpha: new Uint8Array(size),
        labels: new Uint16Array(size).fill(1)
      });
      const session = window.PaintEngine.createPaintSession(page);
      session.applyFills([{ x: 4, y: 4, color, m: medium }]);
      canvasRef.current.getContext("2d").putImageData(new ImageData(session.pixels, SAMPLE_WIDTH, SAMPLE_HEIGHT), 0, 0);
    }, [medium, color]);
    return e("canvas", { ref: canvasRef, className: "medium__sample", width: SAMPLE_WIDTH, height: SAMPLE_HEIGHT, "aria-hidden": "true" });
  }

  function MediumSwitch({ medium, color, onMedium }) {
    return e("div", { className: "media", role: "group", "aria-label": "재료" }, MEDIA.map((item) => e("button", {
      key: item.id,
      type: "button",
      className: "medium" + (item.id === medium ? " medium--on" : ""),
      "aria-pressed": item.id === medium,
      onClick: () => onMedium(item.id)
    },
      e(MediumSample, { medium: item.id, color }),
      e("span", null, item.name)
    )));
  }

  // 도구 몸통에 붙은 번호표. 다 칠한 번호는 체크로 바뀐다.
  function NumberLabel({ number, isDone }) {
    return e("g", null,
      e("rect", { x: 7, y: 41, width: 26, height: 23, fill: "#FFFEFB" }),
      e("path", { d: "M7 41H33M7 64H33", stroke: "rgba(0,0,0,.16)", strokeWidth: .8 }),
      isDone
        ? e("path", { d: "M14 53l4.4 4.4L26.5 48.5", fill: "none", stroke: "#24221E", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" })
        : e("text", { x: 20, y: 53, className: "tool__number" }, number)
    );
  }

  // 재료마다 다른 모양의 도구 한 자루. 빛은 왼쪽 위에서 온다.
  function Tool({ medium, color, children }) {
    const shade = (d, fill, opacity) => e("path", { d, fill, opacity });
    if (medium === "water") {
      return e("svg", { viewBox: "0 0 40 104", "aria-hidden": "true" },
        e("rect", { x: 2.5, y: 26, width: 35, height: 50, rx: 5, fill: "#FDFDFB", stroke: "rgba(0,0,0,.22)", strokeWidth: 1 }),
        e("rect", { x: 6, y: 30, width: 28, height: 42, rx: 3.5, fill: color, stroke: "rgba(0,0,0,.16)", strokeWidth: .8 }),
        shade("M6 62C12 57 27 57 34 63V68.5A3.5 3.5 0 0 1 30.5 72H9.5A3.5 3.5 0 0 1 6 68.5Z", "#000", .12),
        shade("M10 35H25C27 35 27 38.5 25 38.5H10C8 38.5 8 35 10 35Z", "#fff", .5),
        children
      );
    }
    if (medium === "marker") {
      return e("svg", { viewBox: "0 0 40 104", "aria-hidden": "true" },
        e("path", { d: "M15.5 19V9.5C15.5 6 24.5 3.5 24.5 7V19Z", fill: color, stroke: "rgba(0,0,0,.2)", strokeWidth: .8 }),
        e("path", { d: "M11 33L14 18.5H26L29 33Z", fill: "#F4F3EF", stroke: "rgba(0,0,0,.2)", strokeWidth: .8 }),
        e("path", { d: "M6 38A5 5 0 0 1 11 33H29A5 5 0 0 1 34 38V110H6Z", fill: color, stroke: "rgba(0,0,0,.2)", strokeWidth: .8 }),
        shade("M27.5 33H29A5 5 0 0 1 34 38V110H27.5Z", "#000", .14),
        shade("M10 41H14V110H10Z", "#fff", .34),
        children
      );
    }
    return e("svg", { viewBox: "0 0 40 104", "aria-hidden": "true" },
      e("path", { d: "M20 3L31.5 35H8.5Z", fill: "#E9CDA4" }),
      shade("M20 3L31.5 35H24Z", "#7A4A1E", .2),
      e("path", { d: "M20 3L24 14.2Q20 16.4 16 14.2Z", fill: color, stroke: "rgba(0,0,0,.18)", strokeWidth: .5 }),
      e("path", { d: "M7 36Q11.3 29 15.3 35Q20 28.5 24.7 35Q28.7 29 33 36V110H7Z", fill: color }),
      shade("M24.7 35Q28.7 29 33 36V110H24.7Z", "#000", .17),
      shade("M7 36Q11.3 29 15.3 35V110H7Z", "#fff", .26),
      children,
      e("path", { d: "M20 3L31.5 35M20 3L8.5 35M7 36V110M33 36V110", fill: "none", stroke: "rgba(0,0,0,.2)", strokeWidth: .8 })
    );
  }

  // 고른 조합의 색을 꽂아 둔 통. 조합에 없는 색을 골랐으면 맨 앞에 한 자루 더 꽂힌다.
  function ToolTray({ sets, setId, selected, medium, onSelect }) {
    const { colors } = findSet(setId, sets);
    const shown = colors.some((item) => item.c === selected) ? colors : [{ c: selected, name: findColorName(selected) }, ...colors];
    return e("div", { className: "tray", role: "group", "aria-label": "색 고르기" }, shown.map((item) => e("button", {
      key: item.c,
      type: "button",
      className: "tool" + (item.c === selected ? " tool--on" : ""),
      "aria-label": item.name,
      "aria-pressed": item.c === selected,
      onClick: () => onSelect(item.c)
    }, e(Tool, { medium, color: item.c }))));
  }

  // 번호가 붙은 색을 꽂아 둔 통. left[번호] 는 남은 칸 수다. isPlaced 는 처음 칠할 번호를 정했는지.
  function NumberTray({ colors, number, isPlaced, left, medium, onSelect }) {
    const trayRef = React.useRef(null);
    const wasPlacedRef = React.useRef(false);
    // 고른 번호가 통 밖에 있으면 보이는 자리로 데려온다.
    // 그림을 막 열었을 때는 곧바로 옮긴다. 부드럽게 옮기면 도안을 그리는 동안 도중에 끊긴다.
    React.useEffect(() => {
      const tray = trayRef.current;
      const current = tray.children[number - 1];
      tray.scrollTo({ left: current.offsetLeft - (tray.clientWidth - current.offsetWidth) / 2, behavior: wasPlacedRef.current ? "smooth" : "auto" });
      wasPlacedRef.current = isPlaced;
    }, [number, isPlaced]);
    return e("div", { ref: trayRef, className: "tray tray--numbers", role: "group", "aria-label": "번호 고르기" }, colors.map((item, index) => {
      const own = index + 1;
      const isDone = left[own] === 0;
      return e("button", {
        key: own,
        type: "button",
        className: "tool" + (own === number ? " tool--on" : "") + (isDone ? " tool--done" : ""),
        "aria-label": `${own}번 ${item.name}, ${isDone ? "다 칠함" : `${left[own]}칸 남음`}`,
        "aria-pressed": own === number,
        onClick: () => onSelect(own)
      }, e(Tool, { medium, color: item.c }, e(NumberLabel, { number: own, isDone })));
    }));
  }

  // 번호 따라 칠할지, 자유롭게 칠할지
  function ModeSwitch({ guided, onGuided }) {
    const option = (value, label, name) => e("button", { type: "button", className: "mode" + (guided === value ? " mode--on" : ""), "aria-pressed": guided === value, "aria-label": name, onClick: () => onGuided(value) }, label);
    return e("div", { className: "modes", role: "group", "aria-label": "칠하는 방법" }, option(true, "번호", "번호 따라 칠하기"), option(false, "자유", "자유롭게 칠하기"));
  }

  // 조합과 낱색 전부
  function ColorBook({ sets, setId, selected, onSet, onSelect }) {
    return e("div", { className: "colorbook" },
      e("div", { className: "colorbook__sets", role: "group", "aria-label": "색 조합" }, sets.map((set) => e("button", {
        key: set.id,
        type: "button",
        className: "colorset" + (set.id === setId ? " colorset--on" : ""),
        "aria-pressed": set.id === setId,
        onClick: () => onSet(set.id)
      },
        e("span", { className: "colorset__colors", "aria-hidden": "true" }, set.colors.map((item) => e("span", { key: item.c, style: { background: item.c } }))),
        e("span", { className: "colorset__name" }, set.name)
      ))),
      e("h3", null, "낱색"),
      e("div", { className: "colorbook__all", role: "group", "aria-label": "낱색" }, window.PALETTE.map((item) => e("button", {
        key: item.c,
        type: "button",
        className: "swatch" + (isLight(item.c) ? " swatch--light" : "") + (item.c === selected ? " swatch--on" : ""),
        style: { background: item.c },
        "aria-label": item.name,
        "aria-pressed": item.c === selected,
        onClick: () => onSelect(item.c)
      }, item.c === selected && e(Icon, { name: "check", size: 22, stroke: 3 }))))
    );
  }

  function ColorSheet({ onClose, ...book }) {
    const dialogRef = React.useRef(null);
    useDialogKeyboard(dialogRef, onClose);
    return e("div", { className: "dialog-layer dialog-layer--sheet", role: "presentation", onClick: onClose },
      e("section", { ref: dialogRef, tabIndex: -1, className: "dialog color-sheet", role: "dialog", "aria-modal": "true", "aria-label": "색 고르기", onClick: (event) => event.stopPropagation() },
        e("header", null,
          e("h2", null, "색 조합"),
          e("button", { type: "button", className: "icon-btn", onClick: onClose, "aria-label": "닫기" }, e(Icon, { name: "close", size: 24 }))
        ),
        e(ColorBook, book)
      )
    );
  }

  window.ColorTools = { MediumSwitch, ModeSwitch, Tool, ToolTray, NumberTray, NumberLabel, ColorBook, ColorSheet, findSet, findWall, listSets };
})();
