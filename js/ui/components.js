// 여러 화면이 함께 쓰는 작은 부품.
(function() {
const e = React.createElement;

function Icon({ name, size = 26, color = "currentColor", stroke = 2.4 }) {
  const p = { fill: "none", stroke: color, strokeWidth: stroke, strokeLinecap: "round", strokeLinejoin: "round" };
  const paths = {
    back: e("g", { ...p, strokeWidth: Math.max(stroke, 3) }, e("path", { d: "M13.5 5L6.5 12l7 7" }), e("path", { d: "M7.5 12H20" })),
    chevronLeft: e("path", { ...p, d: "M15 6l-6 6 6 6" }),
    chevronRight: e("path", { ...p, d: "M9 6l6 6-6 6" }),
    grid: e("g", { ...p }, e("rect", { x: "4", y: "4", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "13", y: "4", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "4", y: "13", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "13", y: "13", width: "7", height: "7", rx: "1.5" })),
    undo: e("g", { ...p }, e("path", { d: "M9 14l-5-5 5-5" }), e("path", { d: "M4 9h10a5 5 0 010 10h-3" })),
    reset: e("g", { ...p }, e("path", { d: "M4 4v6h6" }), e("path", { d: "M5.4 14a7 7 0 101.8-7.1L4 10" }), e("path", { d: "M12 9v4l3 2" })),
    zoomIn: e("g", { ...p }, e("circle", { cx: "11", cy: "11", r: "7" }), e("path", { d: "M16 16l4 4M11 8v6M8 11h6" })),
    zoomOut: e("g", { ...p }, e("circle", { cx: "11", cy: "11", r: "7" }), e("path", { d: "M16 16l4 4M8 11h6" })),
    save: e("g", { ...p }, e("path", { d: "M12 4v10M12 14l-4-4M12 14l4-4" }), e("path", { d: "M5 18h14" })),
    home: e("path", { ...p, d: "M4 11l8-7 8 7M6 10v9h12v-9" }),
    check: e("path", { ...p, d: "M5 12l5 5L19 7" }),
    star: e("path", { ...p, d: "M12 4l2.3 4.9 5.2.7-3.8 3.6.9 5.3L12 16.9 7.4 18.5l.9-5.3L4.5 9.6l5.2-.7z" }),
    plus: e("path", { ...p, d: "M12 5v14M5 12h14" }),
    trash: e("g", { ...p, strokeWidth: Math.max(stroke, 2.7) }, e("path", { d: "M4 7h16" }), e("path", { d: "M9 7V5.5A2.5 2.5 0 0111.5 3h1A2.5 2.5 0 0115 5.5V7" }), e("path", { d: "M7 7l1 13h8l1-13" }), e("path", { d: "M10 11v5M14 11v5" })),
    settings: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "3" }), e("path", { d: "M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1A2 2 0 014.2 17l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.6-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9l-.1-.1A2 2 0 017 4.2l.1.1a1.7 1.7 0 001.9.3 1.7 1.7 0 001-1.6V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1A2 2 0 0119.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" })),
    search: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "8", strokeDasharray: "3.2 3.1" }), e("circle", { cx: "12", cy: "12", r: "2.6", fill: color, stroke: "none" })),
    brush: e("path", { ...p, d: "M18 8a3 3 0 00-3-3l-10 10v3h3L18 8z M14 6l4 4" }),
    fill: e("path", { ...p, d: "M12 22a7 7 0 007-7c0-4.3-7-11-7-11S5 10.7 5 15a7 7 0 007 7z" }),
    pencil: e("path", { ...p, d: "M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" }),
    hand: e("path", { ...p, d: "M18 11V6a2 2 0 00-2-2v0a2 2 0 00-2 2v5m-2-5a2 2 0 00-2-2v0a2 2 0 00-2 2v5m-2-3a2 2 0 00-2 2v0a2 2 0 00-2 2v6a7 7 0 007 7h2a9 9 0 009-9v-5a2 2 0 00-2-2v0a2 2 0 00-2 2" })
  };
  return e("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", style: { display: "block" } }, paths[name]);
}
function BigButton({ children, onClick, variant = "solid", icon, style }) {
  return e("button", { type: "button", className: "bigbtn bigbtn--" + variant, onClick, style }, icon && e(Icon, { name: icon, size: 28 }), e("span", null, children));
}

// 이 색 위에는 어두운 글씨가 어울리는지
function isLight(hex) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 > 165;
}
function Palette({ selected, onSelect, layout }) {
  const side = layout === "side";
  const trackRef = React.useRef(null);
  const [scrollState, setScrollState] = React.useState({ canPrev: false, canNext: false });
  React.useEffect(() => {
    const track = trackRef.current;
    if (!track || side) return;
    const update = () => {
      const canPrev = track.scrollLeft > 2;
      const canNext = track.scrollLeft < track.scrollWidth - track.clientWidth - 2;
      setScrollState((prev) => prev.canPrev === canPrev && prev.canNext === canNext ? prev : { canPrev, canNext });
    };
    update();
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      track.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [side]);
  const scrollPalette = (direction) => {
    const track = trackRef.current;
    track.scrollBy({ left: Math.max(120, Math.round(track.clientWidth * 0.72)) * direction, behavior: "smooth" });
  };
  const renderNav = (name, label, direction, enabled) => e("button", {
    type: "button",
    className: "palette__nav palette__nav--" + name,
    onClick: () => scrollPalette(direction),
    disabled: !enabled,
    "aria-label": label
  }, e(Icon, { name: direction < 0 ? "chevronLeft" : "chevronRight", size: 20 }));
  const className = "palette palette--" + (side ? "side" : "bottom") + (scrollState.canPrev ? " palette--can-prev" : "") + (scrollState.canNext ? " palette--can-next" : "");
  return e("div", { className },
    !side && renderNav("prev", "이전 색 보기", -1, scrollState.canPrev),
    e("div", { ref: trackRef, className: "palette__track", role: "group", "aria-label": "색 고르기" }, window.PALETTE.map((p) => {
      const on = selected === p.c;
      const light = isLight(p.c);
      return e("button", {
        key: p.c,
        type: "button",
        className: "swatch" + (light ? " swatch--light" : "") + (on ? " swatch--on" : ""),
        style: { background: p.c, borderColor: light ? "rgba(74,56,30,.62)" : "rgba(255,255,255,.92)" },
        // 색은 눌렀다 뗄 때 고른다. 누르는 순간 고르면 옆으로 밀어 다른 색을 찾을 때마다 색이 바뀐다.
        onClick: () => onSelect(p.c),
        "aria-label": p.name,
        "aria-pressed": on
      }, on && e("span", { className: "swatch__check", style: { color: light ? "#33291F" : "#fff" } }, "✓"));
    })),
    !side && renderNav("next", "다음 색 보기", 1, scrollState.canNext)
  );
}

function useWindowSize() {
  const read = () => ({ width: window.innerWidth, height: window.innerHeight });
  const [size, setSize] = React.useState(read);
  React.useEffect(() => {
    const update = () => setSize(read());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

function Confetti() {
  const pieces = React.useMemo(() => {
    const colors = ["#E0584F", "#EF9A3D", "#F6C84C", "#6FA84F", "#3E6FB0", "#9B6FB0"];
    return Array.from({ length: 60 }, () => ({
      left: Math.random() * 100 + "%",
      width: Math.random() * 8 + 4 + "px",
      height: Math.random() * 8 + 4 + "px",
      background: colors[Math.floor(Math.random() * colors.length)],
      animationDelay: Math.random() * 3 + "s",
      animationDuration: Math.random() * 2 + 2 + "s"
    }));
  }, []);
  return e("div", { className: "confetti", "aria-hidden": "true" }, pieces.map((style, index) => e("span", { key: index, style })));
}

  window.UIComponents = { Icon, BigButton, isLight, Palette, useWindowSize, Confetti };
})();
