// 금속과 반짝이로 칠한 자리에 비치는 빛. 완성한 그림 위에서 한 번 훑고 지나간 뒤, 손과 마우스를 따라 움직인다.
(function() {
  const e = React.createElement;
  const SHINY = ["metal", "glitter"];
  const WHITE = "#FFFFFF";
  const BLACK = "#000000";
  // 이만큼은 칠해져 있어야 빛을 얹는다 (칠한 밝기의 평균)
  const LEAST = 0.004;

  const isShiny = (fills) => fills.some(({ m }) => SHINY.includes(m));

  // 같은 순서로 칠하되 빛나는 재료는 희게, 나머지는 검게 칠하면 그 밝기가 곧 빛이 닿을 자리다.
  async function createMask(art, fills) {
    const page = await window.ArtworkAssets.loadPaintPage(art);
    const session = window.PaintEngine.createPaintSession(page);
    const ground = window.PaintEngine.suggestFills(page, [BLACK], undefined, false).flat();
    const marks = fills.filter(({ m }) => m !== "blend").map(({ m, to, ...fill }) => m === "erase" && fill.s === undefined
      ? { ...fill, color: BLACK }
      : { ...fill, color: SHINY.includes(m) ? WHITE : BLACK, ...(to ? { to: SHINY.includes(m) ? WHITE : BLACK } : {}) });
    session.applyFills([...ground, ...marks]);
    const { width, height, pixels } = session;
    const image = new ImageData(width, height);
    let sum = 0;
    for (let at = 0; at < pixels.length; at += 4) {
      // 칠하지 않은 종이와 선은 밝기가 있어도 빛나지 않는다.
      const light = page.labels[at >> 2] ? pixels[at] : 0;
      image.data[at + 3] = light;
      sum += light;
    }
    if (sum / (width * height * 255) < LEAST) return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").putImageData(image, 0, 0);
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob && URL.createObjectURL(blob)), "image/png"));
  }

  // delay 만큼 기다렸다가(칠한 과정을 다시 보여 주는 동안) 빛을 얹는다.
  function Shine({ art, fills, delay = 0 }) {
    const ref = React.useRef(null);
    const [mask, setMask] = React.useState(null);
    React.useEffect(() => {
      setMask(null);
      if (!isShiny(fills)) return undefined;
      let made = null;
      let cancelled = false;
      const timer = window.setTimeout(() => createMask(art, fills).then((url) => {
        made = url;
        if (cancelled) URL.revokeObjectURL(url);
        else setMask(url);
      }).catch(() => {}), delay);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        if (made) URL.revokeObjectURL(made);
      };
    }, [art, fills, delay]);
    React.useEffect(() => {
      if (!mask) return undefined;
      let frame = 0;
      const follow = ({ clientX, clientY }) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const { left, top, width, height } = ref.current.getBoundingClientRect();
          ref.current.classList.add("is-led");
          ref.current.style.setProperty("--at", `${((clientX - left) / width + (clientY - top) / height) * 50}%`);
        });
      };
      window.addEventListener("pointermove", follow, { passive: true });
      return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", follow);
      };
    }, [mask]);
    return mask && e("span", { ref, className: "shine", "aria-hidden": "true", style: { WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})` } });
  }

  window.Shine = { Shine };
})();
