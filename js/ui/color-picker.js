// 색 고르기: 앞뒤 두 색, 색 만들기, 밝기 단계, 팔레트
(function() {
  const e = React.createElement;
  const HUES = 360;

  const toHex = (channels) => "#" + channels.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("").toUpperCase();
  function hsvToHex({ h, s, v }) {
    const channel = (n) => {
      const k = (n + h / 60) % 6;
      return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    };
    return toHex([channel(5), channel(3), channel(1)]);
  }
  function hexToHsv(hex) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
    const v = Math.max(r, g, b);
    const span = v - Math.min(r, g, b);
    const h = span === 0 ? 0 : v === r ? 60 * ((g - b) / span) : v === g ? 60 * ((b - r) / span + 2) : 60 * ((r - g) / span + 4);
    return { h: (h + HUES) % HUES, s: v === 0 ? 0 : span / v, v };
  }

  // 이 색 위에는 어두운 표시가 어울리는지
  function isLight(hex) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    return r * 0.299 + g * 0.587 + b * 0.114 > 165;
  }

  function Swatch({ color, name, isOn, onSelect }) {
    return e("button", {
      type: "button",
      className: "swatch" + (isLight(color) ? " swatch--light" : "") + (isOn ? " swatch--on" : ""),
      style: { "--c": color },
      "aria-label": name || color,
      "aria-pressed": isOn,
      onClick: () => onSelect(color)
    });
  }

  // 지금 색과 두 번째 색. 뒤의 색을 누르면 서로 바뀐다.
  function ColorPair({ color, second, onSwap, onOpen }) {
    const front = { className: "pair__front", style: { "--c": color } };
    return e("div", { className: "pair" },
      e("button", { type: "button", className: "pair__back", style: { "--c": second }, onClick: onSwap, "aria-label": "두 색 바꾸기", title: "두 색 바꾸기 (X)" }),
      onOpen ? e("button", { type: "button", ...front, onClick: onOpen, "aria-label": "색 만들기", "aria-haspopup": "dialog" }) : e("span", { ...front, "aria-hidden": "true" })
    );
  }

  // 채도와 밝기를 고르는 네모와 색상 띠. 손이 움직이는 대로 바로 바뀐다.
  function ColorField({ color, onChange }) {
    const [hsv, setHsv] = React.useState(() => hexToHsv(color));
    const areaRef = React.useRef(null);
    // 밖에서 색이 바뀌었을 때만 맞춘다. 회색이나 검정에서는 고르던 색상을 잃지 않게 한다.
    React.useEffect(() => {
      if (hsvToHex(hsv) === color) return;
      const next = hexToHsv(color);
      setHsv(next.s === 0 || next.v === 0 ? { ...next, h: hsv.h } : next);
    }, [color]);
    const change = (patch) => {
      const next = { ...hsv, ...patch };
      setHsv(next);
      onChange(hsvToHex(next));
    };
    const clamp = (value) => Math.max(0, Math.min(1, value));
    const drag = (event) => {
      if (event.type === "pointerdown") event.currentTarget.setPointerCapture(event.pointerId);
      else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const rect = areaRef.current.getBoundingClientRect();
      change({ s: clamp((event.clientX - rect.left) / rect.width), v: clamp(1 - (event.clientY - rect.top) / rect.height) });
    };
    const nudge = (event) => {
      const moves = { ArrowLeft: { s: -0.02 }, ArrowRight: { s: 0.02 }, ArrowUp: { v: 0.02 }, ArrowDown: { v: -0.02 } }[event.key];
      if (!moves) return;
      event.preventDefault();
      event.stopPropagation();
      change({ s: clamp(hsv.s + (moves.s || 0)), v: clamp(hsv.v + (moves.v || 0)) });
    };
    return e("div", { className: "colorfield", style: { "--hue": hsv.h, "--c": hsvToHex(hsv) } },
      e("div", {
        ref: areaRef, className: "colorfield__area", role: "slider", tabIndex: 0, "aria-label": "진하기와 밝기",
        "aria-valuenow": Math.round(hsv.v * 100), "aria-valuetext": `진하기 ${Math.round(hsv.s * 100)}, 밝기 ${Math.round(hsv.v * 100)}`,
        onPointerDown: drag, onPointerMove: drag, onKeyDown: nudge
      }, e("span", { className: "colorfield__dot", style: { left: hsv.s * 100 + "%", top: (1 - hsv.v) * 100 + "%" } })),
      e("input", { className: "colorfield__hue", type: "range", min: 0, max: HUES - 1, value: Math.round(hsv.h) % HUES, "aria-label": "색상", onChange: (event) => change({ h: Number(event.target.value) }) })
    );
  }

  // 같은 색의 밝기 단계. 명암을 넣을 때 바로 옆 색을 집는다.
  function ToneRow({ color, onSelect }) {
    // 단계 하나를 골라도 줄은 그대로 있어야 다음 단계를 이어 고를 수 있다.
    const [base, setBase] = React.useState(color);
    const tones = React.useMemo(() => window.Ink.createTones(base), [base]);
    React.useEffect(() => { if (!tones.includes(color)) setBase(color); }, [color]);
    return e("div", { className: "tones", role: "group", "aria-label": "밝기 단계" }, tones.map((tone, index) => e(Swatch, { key: index, color: tone, name: `밝기 ${index + 1}단계`, isOn: tone === color, onSelect })));
  }

  // 조합마다 한 줄. 휴대폰에서는 옆으로, 넓은 화면에서는 아래로 이어진다. 맨 앞 조합은 최근 색이 늘어도 제자리에 있다.
  function PaletteList({ sets: [main, ...rest], recent, color, onSelect }) {
    const used = recent.length > 0 ? [{ id: "recent", name: "최근", colors: recent.map((c) => ({ c, name: "최근에 쓴 색" })) }] : [];
    const groups = [main, ...used, ...rest, { id: "all", name: "낱색", colors: window.PALETTE }];
    return e("div", { className: "palettes" }, groups.map((group) => e("section", { key: group.id, className: "palette", "aria-label": group.name },
      e("h3", null, group.name),
      e("div", { className: "palette__colors" }, group.colors.map((item) => e(Swatch, { key: item.c, color: item.c, name: item.name, isOn: item.c === color, onSelect })))
    )));
  }

  window.ColorPicker = { ColorPair, ColorField, ToneRow, PaletteList };
})();
