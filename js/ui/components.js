// 여러 화면이 함께 쓰는 작은 부품.
(function() {
const e = React.createElement;
const TOAST_TIME = 1800;

function Icon({ name, size = 26, color = "currentColor", stroke = 2 }) {
  const p = { fill: "none", stroke: color, strokeWidth: stroke, strokeLinecap: "round", strokeLinejoin: "round" };
  const paths = {
    back: e("g", { ...p, strokeWidth: Math.max(stroke, 2.4) }, e("path", { d: "M13.5 5L6.5 12l7 7" }), e("path", { d: "M7.5 12H20" })),
    chevronLeft: e("path", { ...p, d: "M15 6l-6 6 6 6" }),
    chevronRight: e("path", { ...p, d: "M9 6l6 6-6 6" }),
    chevronUp: e("path", { ...p, d: "M6 15l6-6 6 6" }),
    plus: e("path", { ...p, d: "M12 5v14M5 12h14" }),
    more: e("g", { fill: color }, e("circle", { cx: "5.5", cy: "12", r: "1.8" }), e("circle", { cx: "12", cy: "12", r: "1.8" }), e("circle", { cx: "18.5", cy: "12", r: "1.8" })),
    grid: e("g", { ...p }, e("rect", { x: "4", y: "4", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "13", y: "4", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "4", y: "13", width: "7", height: "7", rx: "1.5" }), e("rect", { x: "13", y: "13", width: "7", height: "7", rx: "1.5" })),
    undo: e("g", { ...p }, e("path", { d: "M9 14l-5-5 5-5" }), e("path", { d: "M4 9h10a5 5 0 010 10h-3" })),
    replay: e("g", { ...p }, e("path", { d: "M4 4v6h6" }), e("path", { d: "M5.4 14a7 7 0 101.8-7.1L4 10" })),
    film: e("g", { ...p }, e("rect", { x: "3.5", y: "6", width: "12", height: "12", rx: "2" }), e("path", { d: "M15.5 11l5-3v8l-5-3" })),
    sound: e("g", { ...p }, e("path", { d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" }), e("path", { d: "M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11" })),
    soundOff: e("g", { ...p }, e("path", { d: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" }), e("path", { d: "M16 9.5l5 5M21 9.5l-5 5" })),
    save: e("g", { ...p }, e("path", { d: "M12 4v10M12 14l-4-4M12 14l4-4" }), e("path", { d: "M5 18h14" })),
    check: e("path", { ...p, d: "M5 12l5 5L19 7" }),
    frame: e("g", { ...p }, e("rect", { x: "4", y: "3.5", width: "16", height: "17", rx: "1.5" }), e("rect", { x: "8", y: "7.5", width: "8", height: "9" })),
    close: e("path", { ...p, d: "M6 6l12 12M18 6L6 18" }),
    settings: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "3" }), e("path", { d: "M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.6V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1A2 2 0 014.2 17l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.6-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9l-.1-.1A2 2 0 017 4.2l.1.1a1.7 1.7 0 001.9.3 1.7 1.7 0 001-1.6V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.6 1.7 1.7 0 001.9-.3l.1-.1A2 2 0 0119.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.6 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" })),
    search: e("g", { ...p }, e("circle", { cx: "12", cy: "12", r: "8", strokeDasharray: "3.2 3.1" }), e("circle", { cx: "12", cy: "12", r: "2.6", fill: color, stroke: "none" }))
  };
  return e("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", style: { display: "block" } }, paths[name]);
}
function BigButton({ children, variant = "solid", icon, className = "", ...rest }) {
  return e("button", { type: "button", className: `bigbtn bigbtn--${variant} ${className}`.trim(), ...rest }, icon && e(Icon, { name: icon, size: 22 }), e("span", null, children));
}

// 벽 색이 있는 방. 안에 있는 글자와 버튼은 벽에 맞춰 밝아진다 (base.css 의 .room).
function Room({ as = "section", wall, className = "", children, ...rest }) {
  return e(as, { className: `room ${className}`.trim(), style: { "--room": wall }, ...rest }, children);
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

  window.UIComponents = { Icon, BigButton, Room, useWindowSize, useWall, useToast };
})();
