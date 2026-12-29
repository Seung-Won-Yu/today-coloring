// 도구 고르기와 재료, 굵기.
(function() {
  const e = React.createElement;
  const { Icon, bringToCenter } = window.UIComponents;
  const { TOOLS, MEDIA } = window.Toolbox;
  const SAMPLE = { width: 232, height: 60, brush: 26 };

  function ToolButton({ icon, name, hint, isOn, ...rest }) {
    return e("button", { type: "button", className: "toolbtn" + (isOn ? " toolbtn--on" : ""), title: hint, "aria-pressed": isOn, ...rest }, e(Icon, { name: icon, size: 24, stroke: 1.8 }), e("span", null, name));
  }

  // symmetry 는 대칭으로 칠할 수 있는 그림인지
  function ToolBar({ box, symmetry }) {
    return e("div", { className: "toolbar", role: "group", "aria-label": "도구" },
      TOOLS.map(({ id, name, icon, key }) => e(ToolButton, { key: id, icon, name, hint: `${name} (${key.toUpperCase()})`, isOn: box.tool === id, onClick: () => box.pickTool(id) })),
      symmetry && e(ToolButton, { icon: "symmetry", name: "대칭", hint: "짝이 되는 칸도 함께 칠하기 (M)", isOn: box.symmetric, onClick: () => box.set({ symmetric: !box.symmetric }) })
    );
  }

  // 정말로 그어 본 견본. 칠했을 때와 같은 엔진이 그린다.
  const samples = new Map();
  function drawSample(medium, color) {
    const key = medium + color;
    if (samples.has(key)) return samples.get(key);
    const { width, height, brush } = SAMPLE;
    const size = width * height;
    const page = window.PaintPage.createPaintPage({ width, height, base: new Uint8ClampedArray(size * 4).fill(255), lineAlpha: new Uint8Array(size), labels: new Uint16Array(size).fill(1) });
    const session = window.PaintEngine.createPaintSession(page);
    const stroke = session.openStroke({ x: 20, y: 30, color, v: window.PaintEngine.LATEST, w: medium === "air" ? brush * 1.5 : brush, ...(medium === "marker" ? {} : { m: medium }) });
    const recorder = window.Stroke.createRecorder(2, stroke.add);
    // 문질러 쌓이는 재료는 세 번 오가며 그어야 제 색이 보인다.
    const steps = window.Rub.canRub(medium) ? 120 : 40;
    for (let step = 0; step <= steps; step++) {
      const t = step <= 40 ? step / 40 : Math.abs(step - 80) / 40;
      recorder.add(20 + t * (width - 40), height / 2 + Math.sin(t * Math.PI * 2) * 9, 0.25 + Math.sin(t * Math.PI) * 0.7);
    }
    stroke.end(recorder.end());
    // 종이의 흰색은 비워, 어떤 바탕에도 어울리게 한다.
    const image = new ImageData(session.pixels, width, height);
    samples.set(key, image);
    if (samples.size > 60) samples.delete(samples.keys().next().value);
    return image;
  }
  // 견본은 한 번에 하나씩 그린다. 화면을 열거나 색을 바꿀 때 재료 수만큼 멈칫하지 않는다.
  const waiting = new Set();
  let timer = 0;
  function drawNext() {
    const [draw] = waiting;
    waiting.delete(draw);
    timer = waiting.size ? window.setTimeout(drawNext) : 0;
    if (draw) draw();
  }
  function drawInTurn(draw) {
    waiting.add(draw);
    timer = timer || window.setTimeout(drawNext);
    return () => waiting.delete(draw);
  }
  function StrokeSample({ medium, color }) {
    const canvasRef = React.useRef(null);
    React.useEffect(() => {
      const draw = () => canvasRef.current.getContext("2d").putImageData(drawSample(medium, color), 0, 0);
      if (samples.has(medium + color)) draw();
      else return drawInTurn(draw);
    }, [medium, color]);
    return e("canvas", { ref: canvasRef, className: "stroke-sample", width: SAMPLE.width, height: SAMPLE.height, "aria-hidden": "true" });
  }

  // 도구가 바뀌면 굵기 단추가 끼어들어 줄의 폭도 달라진다.
  function MediumList({ medium, tool, color, onSelect }) {
    const listRef = React.useRef(null);
    const isOpenRef = React.useRef(false);
    React.useEffect(() => {
      bringToCenter(listRef.current, listRef.current.querySelector(".medium--on"), isOpenRef.current);
      isOpenRef.current = true;
    }, [medium, tool]);
    return e("div", { ref: listRef, className: "media", role: "group", "aria-label": "재료" }, MEDIA.map((item) => e("button", {
      key: item.id,
      type: "button",
      className: "medium" + (item.id === medium ? " medium--on" : ""),
      "aria-pressed": item.id === medium,
      onClick: () => onSelect(item.id)
    }, e(StrokeSample, { medium: item.id, color }), e("span", null, item.name))));
  }

  // 작은 값일수록 섬세하게 움직이도록 bend 만큼 휘어 둔 눈금
  function Slider({ label, value, min, max, bend = 1, unit = "", onChange }) {
    const toShare = (number) => ((number - min) / (max - min)) ** (1 / bend);
    const share = toShare(value);
    return e("label", { className: "slider" },
      e("span", { className: "slider__label" }, label, e("output", null, value + unit)),
      e("input", { type: "range", min: 0, max: 1000, value: Math.round(share * 1000), style: { "--share": share * 100 + "%" }, "aria-valuetext": value + unit, onChange: (event) => onChange(Math.round(min + (Number(event.target.value) / 1000) ** bend * (max - min))) })
    );
  }

  function Toggle({ label, checked, onChange }) {
    return e("label", { className: "switch" }, e("span", null, label), e("input", { type: "checkbox", checked, onChange: (event) => onChange(event.target.checked) }), e("span", { className: "switch__track", "aria-hidden": "true" }));
  }

  // 고른 도구에서 바꿀 수 있는 것들
  function ToolOptions({ box }) {
    const [low, high] = window.AppStorage.SIZE_RANGE;
    const { tool } = box;
    return e(React.Fragment, null,
      box.hasSize && e(Slider, { label: "굵기", value: box.size, min: low, max: high, bend: 1.9, onChange: box.setSize }),
      tool === "brush" && e(Slider, { label: "진하기", value: box.opacity, min: 10, max: 100, unit: "%", onChange: (opacity) => box.set({ opacity }) }),
      box.hasSize && e(Toggle, { label: "선 안에만 칠하기", checked: !box.free, onChange: (inside) => box.set({ free: !inside }) }),
      tool === "gradient" && e(Toggle, { label: "둥글게 퍼지기", checked: box.round, onChange: (round) => box.set({ round }) })
    );
  }

  // 마우스를 따라다니는 붓 크기 동그라미
  function BrushRing({ areaRef, boxRef, size, paperWidth, isShown }) {
    const ringRef = React.useRef(null);
    React.useEffect(() => {
      const [area, ring] = [areaRef.current, ringRef.current];
      const follow = (event) => {
        const isOver = isShown && event.pointerType !== "touch" && event.target instanceof Element && boxRef.current.contains(event.target);
        ring.hidden = !isOver;
        if (!isOver) return;
        const rect = area.getBoundingClientRect();
        const shown = Math.max(4, size * boxRef.current.getBoundingClientRect().width / paperWidth);
        ring.style.width = ring.style.height = shown + "px";
        ring.style.transform = `translate(${event.clientX - rect.left - shown / 2}px, ${event.clientY - rect.top - shown / 2}px)`;
      };
      const hide = () => { ring.hidden = true; };
      area.addEventListener("pointermove", follow);
      area.addEventListener("pointerdown", follow);
      area.addEventListener("pointerleave", hide);
      return () => {
        area.removeEventListener("pointermove", follow);
        area.removeEventListener("pointerdown", follow);
        area.removeEventListener("pointerleave", hide);
      };
    }, [size, paperWidth, isShown]);
    return e("span", { ref: ringRef, className: "brush-ring", hidden: true, "aria-hidden": "true" });
  }

  window.ToolPanel = { Toggle, ToolBar, ToolOptions, MediumList, BrushRing };
})();
