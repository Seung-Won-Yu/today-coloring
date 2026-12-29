// 여러 화면이 함께 쓰는 작은 부품.
(function() {
const e = React.createElement;
const TOAST_TIME = 1800;

function Icon({ name, size = 26, color = "currentColor", stroke = 2 }) {
  const p = { fill: "none", stroke: color, strokeWidth: stroke, strokeLinecap: "round", strokeLinejoin: "round" };
  const paths = {
    back: e("g", { ...p, strokeWidth: Math.max(stroke, 2.4) }, e("path", { d: "M13.5 5L6.5 12l7 7" }), e("path", { d: "M7.5 12H20" })),
    plus: e("path", { ...p, d: "M12 5v14M5 12h14" }),
    more: e("g", { fill: color }, e("circle", { cx: "5.5", cy: "12", r: "1.8" }), e("circle", { cx: "12", cy: "12", r: "1.8" }), e("circle", { cx: "18.5", cy: "12", r: "1.8" })),
    grid: e("g", { ...p }, e("rect", { x: "4", y: "4", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "13", y: "4", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "4", y: "13", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "13", y: "13", width: "7", height: "7", rx: "1.5" })),
    undo: e("g", { ...p }, e("path", { d: "M9 14l-5-5 5-5" }), e("path", { d: "M4 9h10a5 5 0 010 10h-3" })),
    replay: e("g", { ...p }, e("path", { d: "M4 4v6h6" }), e("path", { d: "M5.4 14a7 7 0 101.8-7.1L4 10" })),
    sun: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "4" }), e("path", { d: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" })),
    sunset: e("g", { ...p }, e("path", { d: "M3 17.5h18M7.5 14a4.5 4.5 0 019 0M12 5v2M4 13.5h1.5M18.5 13.5H20M6.3 8.3l1.2 1.2M17.7 8.3l-1.2 1.2M8 21h8" })),
    moon: e("path", { ...p, d: "M19.5 14.2A8 8 0 119.8 4.5a6.4 6.4 0 009.7 9.7z" }),
    shade: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "8" }), e("path", { d: "M15.6 4.9a8 8 0 11-10.7 10.8c6.6 1.6 11.6-4 10.7-10.8z", fill: color, stroke: "none" })),
    film: e("g", { ...p }, e("rect", { x: "3.5", y: "6", width: "12", height: "12", rx: "2" }), e("path", { d: "M15.5 11l5-3v8l-5-3" })),
    sound: e("g", { ...p }, e("path", { d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" }), e("path", { d: "M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11" })),
    soundOff: e("g", { ...p }, e("path", { d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" }), e("path", { d: "M16 9.5l5 5M21 9.5l-5 5" })),
    save: e("g", { ...p }, e("path", { d: "M12 4v10M12 14l-4-4M12 14l4-4" }), e("path", { d: "M5 18h14" })),
    check: e("path", { ...p, d: "M5 12l5 5L19 7" }),
    frame: e("g", { ...p }, e("rect", { x: "4", y: "3.5", width: "16", height: "17", rx: "1.5" }), e("rect", { x: "8", y: "7.5", width: "8", height: "9" })),
    close: e("path", { ...p, d: "M6 6l12 12M18 6L6 18" }),
    settings: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "3" }), e("path", { d: "M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1A2 2 0 014.2 17l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.6-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9l-.1-.1A2 2 0 017 4.2l.1.1a1.7 1.7 0 001.9.3 1.7 1.7 0 001-1.6V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1A2 2 0 0119.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" })),
    redo: e("g", { ...p }, e("path", { d: "M15 14l5-5-5-5" }), e("path", { d: "M20 9H10a5 5 0 000 10h3" })),
    bucket: e("g", { ...p }, e("path", { d: "M10.5 3.5l8 8-6.6 6.6a2 2 0 01-2.8 0l-5.2-5.2a2 2 0 010-2.8z" }), e("path", { d: "M4 11.8h14" }), e("path", { d: "M20.2 15.2c1 1.5 1.5 2.4 1.5 3.2a1.5 1.5 0 01-3 0c0-.8.5-1.7 1.5-3.2z", fill: color })),
    brush: e("g", { ...p }, e("path", { d: "M20.5 3.5c-4 1.5-8 5-10.5 8.7l2 2C15.7 11.6 19.1 7.6 20.5 3.5z" }), e("path", { d: "M9.3 13.2c-2.5-.3-4 1.2-4.2 3.3-.1 1.4-.8 2.4-2.1 3 3.8 1.3 8.4.3 8.3-4.2z", fill: color })),
    gradient: e("g", null, e("rect", { ...p, x: "3.5", y: "5", width: "17", height: "14", rx: "2.5" }), e("g", { fill: color }, e("rect", { x: "5.5", y: "7", width: "4", height: "10" }), e("rect", { x: "9.5", y: "7", width: "3.5", height: "10", opacity: ".6" }), e("rect", { x: "13", y: "7", width: "3", height: "10", opacity: ".28" }))),
    blend: e("g", { ...p }, e("path", { d: "M12 3.5c3.5 4.3 5.5 7.3 5.5 10.3a5.5 5.5 0 01-11 0c0-3 2-6 5.5-10.3z" }), e("path", { d: "M12 8.5v10.7a5.4 5.4 0 01-5.4-5.4c0-1.8 1.6-3.6 5.4-5.3z", fill: color, stroke: "none" })),
    eraser: e("g", { ...p }, e("path", { d: "M8.5 19.5l-4.3-4.3a2 2 0 010-2.8l8.2-8.2a2 2 0 012.8 0l4.6 4.6a2 2 0 010 2.8l-7.9 7.9z" }), e("path", { d: "M8.3 8.3l7.4 7.4M7.5 19.5h12.5" })),
    dropper: e("g", { ...p }, e("path", { d: "M13 7l4 4M11.5 8.5l4 4-7.7 7.7c-.7.7-3.8 1.3-4 1-.3-.3.3-3.3 1-4z" }), e("path", { d: "M13.5 7.5l3-3a2.1 2.1 0 013 3l-3 3z", fill: color })),
    symmetry: e("g", { ...p }, e("path", { d: "M12 3v18", strokeDasharray: "2.6 2.6" }), e("path", { d: "M9 7L3.5 17H9z", fill: color }), e("path", { d: "M15 7l5.5 10H15z" })),
    dice: e("g", { ...p }, e("rect", { x: "4", y: "4", width: "16", height: "16", rx: "3.5" }), e("g", { fill: color, stroke: "none" }, e("circle", { cx: "8.7", cy: "8.7", r: "1.5" }), e("circle", { cx: "15.3", cy: "15.3", r: "1.5" }), e("circle", { cx: "12", cy: "12", r: "1.5" }))),
    endless: e("path", { ...p, d: "M12 12c-1.9-2.7-3.4-4-5.2-4a4 4 0 000 8c1.8 0 3.3-1.3 5.2-4s3.4-4 5.2-4a4 4 0 010 8c-1.8 0-3.3-1.3-5.2-4z" }),
    photo: e("g", { ...p }, e("rect", { x: "3.5", y: "5", width: "17", height: "14", rx: "2.5" }), e("path", { d: "M4 16l4.5-4.5 4 4 2.5-2.5 5 5" }), e("circle", { cx: "15.5", cy: "9.5", r: "1.3", fill: color, stroke: "none" })),
    minus: e("path", { ...p, d: "M5.5 12h13" }),
    restart: e("path", { ...p, d: "M5 5v5h5M5.6 10A7.5 7.5 0 1112 19.5a7.4 7.4 0 01-5.5-2.4" }),
    keyboard: e("g", { ...p }, e("rect", { x: "3", y: "6", width: "18", height: "12", rx: "2.5" }), e("path", { d: "M7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M8 14h8" })),
    fit: e("path", { ...p, d: "M4 9V5.5A1.5 1.5 0 015.5 4H9M15 4h3.5A1.5 1.5 0 0120 5.5V9M20 15v3.5a1.5 1.5 0 01-1.5 1.5H15M9 20H5.5A1.5 1.5 0 014 18.5V15" }),
    search: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "8", strokeDasharray: "3.2 3.1" }), e("circle", { cx: "12", cy: "12", r: "2.6", fill: color, stroke: "none" }))
  };
  return e("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", style: { display: "block" } }, paths[name]);
}
function BigButton({ children, variant = "solid", icon, className = "", ...rest }) {
  return e("button", { type: "button", className: `bigbtn bigbtn--${variant} ${className}`.trim(), ...rest }, icon && e(Icon, { name: icon, size: 22 }), e("span", null, children));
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

// 휴대폰 상태 표시줄과 브라우저 도구줄 뒤의 색을 지금 화면의 벽 색에 맞춘다.
// 안드로이드는 theme-color 를, 아이폰 사파리는 문서의 바탕색을 쓴다. deps 가 바뀔 때마다 다시 맞춘다.
function useWall(appRef, deps) {
  React.useLayoutEffect(() => {
    const wall = getComputedStyle(appRef.current.querySelector(".screen")).getPropertyValue("--wall").trim();
    document.querySelector('meta[name="theme-color"]').content = wall;
    document.body.style.backgroundColor = wall;
  }, deps);
}

// 잠깐 떴다 사라지는 알림: [지금 문구, 띄우기]
function useToast() {
  const [message, setMessage] = React.useState(null);
  const timerRef = React.useRef(null);
  const flash = React.useCallback((text) => {
    window.clearTimeout(timerRef.current);
    setMessage(text);
    timerRef.current = window.setTimeout(() => setMessage(null), TOAST_TIME);
  }, []);
  return [message, flash];
}

  // 옆으로 넘기는 줄에서 고른 것을 가운데로 데려온다. 화면 밖에 있으면 무엇을 골랐는지 알 수 없다.
  function bringToCenter(row, item, isSmooth = false) {
    row.scrollTo({ left: item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2, behavior: isSmooth ? "smooth" : "auto" });
  }

  window.UIComponents = { Icon, BigButton, useWindowSize, useWall, useToast, bringToCenter };
})();
