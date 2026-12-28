// 완성작의 화풍 고르기: 칠한 그대로, 수채화, 유화, 유리. 고르면 그림 전체가 그 화풍으로 다시 그려진다.
// 장면 도안은 시간도 고른다: 낮, 노을, 밤. 고르면 그 시간의 빛이 그림에 든다 (relight.js).
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { Toggle } = window.ToolPanel;
  // hidesLines  고르면 윤곽선을 지운 모습에서 시작한다. 유리는 윤곽선이 납선이라 남긴다.
  const LOOKS = [{ look: null, name: "그대로" }, { look: "water", name: "수채화", hidesLines: true }, { look: "oil", name: "유화", hidesLines: true }, { look: "glass", name: "유리" }];
  const TIMES = [{ light: null, name: "낮", icon: "sun" }, { light: "dusk", name: "노을", icon: "sunset" }, { light: "night", name: "밤", icon: "moon" }];
  // 화풍의 견본. 이 그림에 많이 쓴 색 셋으로 물결 세 줄을 칠한다.
  const SAMPLE = { width: 192, height: 128, line: 4 };

  function createSamplePage() {
    const { width, height, line } = SAMPLE;
    const labels = new Uint16Array(width * height);
    const lineAlpha = new Uint8Array(width * height);
    const base = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let pos = 0; pos < labels.length; pos++) {
      const [x, y] = [pos % width, Math.floor(pos / width)];
      const borders = [0.36, 0.7].map((share, index) => height * share + Math.sin(x / width * 5 + index * 2.4) * 15);
      if (borders.some((border) => Math.abs(y - border) < line / 2)) {
        lineAlpha[pos] = 255;
        base.fill(0, pos * 4, pos * 4 + 3);
      } else labels[pos] = 1 + borders.filter((border) => y > border).length;
    }
    return window.PaintPage.createPaintPage({ width, height, base, lineAlpha, labels });
  }

  // 많이 쓴 색 셋과 가장 많이 쓴 재료
  function readHabits(fills) {
    const count = (list) => [...list.reduce((map, item) => map.set(item, (map.get(item) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).map(([item]) => item);
    const used = fills.filter(({ m }) => m !== "erase" && m !== "blend");
    const colors = count(used.map(({ color }) => color)).slice(0, 3);
    return { colors: [0, 1, 2].map((index) => colors[index % colors.length] || "#7FA6B8"), medium: count(used.map(({ m }) => m || "marker"))[0] || "pencil" };
  }

  function Swatch({ look, fills, bare }) {
    const canvasRef = React.useRef(null);
    React.useEffect(() => {
      const page = createSamplePage();
      const { colors, medium } = readHabits(fills);
      const session = window.Finish.createSession(page, { look, bare });
      session.applyFills(page.cells.map((cell, index) => ({ ...window.PaintPage.findInside(page, cell), color: colors[index], v: window.PaintEngine.LATEST, ...(medium === "marker" ? {} : { m: medium }) })));
      canvasRef.current.getContext("2d").putImageData(new ImageData(session.pixels, SAMPLE.width, SAMPLE.height), 0, 0);
    }, [look, bare, fills]);
    return e("canvas", { ref: canvasRef, className: "finish__swatch", width: SAMPLE.width, height: SAMPLE.height, "aria-hidden": "true" });
  }

  function TimePicker({ art, light, onChange }) {
    // 누르면 바로 바뀌도록 두 시간의 빛을 미리 받아 둔다.
    React.useEffect(() => { window.Relight.LIGHTS.forEach((name) => window.Relight.load(art, name).catch(() => {})); }, [art]);
    return e("div", { className: "finish__times", role: "group", "aria-label": "시간" }, TIMES.map((item) => e("button", {
      key: item.name,
      type: "button",
      className: "finish__time",
      "aria-pressed": item.light === light,
      onClick: () => { if (item.light !== light) onChange(item.light); }
    }, e(Icon, { name: item.icon, size: 20 }), item.name)));
  }

  // finish { look, bare, light } 또는 null. children 은 윤곽선 스위치 옆에 놓는 단추들
  // 다 그려진 그림 위에 칠하는 도안은 윤곽선을 지울 수 없다 (finish.js).
  function FinishPicker({ art, fills, finish, onChange, children }) {
    const { look = null, bare = false } = finish || {};
    const light = window.Relight.lightOf(art, finish);
    const canBare = Boolean(art.isLineArt);
    const change = (changed) => {
      const next = { look, bare, light, ...changed };
      onChange(next.look || next.bare || next.light ? next : null);
    };
    return e("div", { className: "finish" },
      e("div", { className: "finish__looks", role: "group", "aria-label": "화풍" }, LOOKS.map((item) => e("button", {
        key: item.name,
        type: "button",
        className: "finish__look" + (item.look === look ? " is-on" : ""),
        "aria-pressed": item.look === look,
        onClick: () => { if (item.look !== look) change({ look: item.look, bare: canBare && Boolean(item.hidesLines) }); }
      }, e(Swatch, { look: item.look, fills, bare: canBare && (item.look === look ? bare : Boolean(item.hidesLines)) }), e("span", null, item.name)))),
      window.Relight.canLight(art) && e(TimePicker, { art, light, onChange: (next) => change({ light: next }) }),
      e("div", { className: "finish__tools" }, canBare && e(Toggle, { label: "윤곽선", checked: !bare, onChange: (isShown) => change({ bare: !isShown }) }), children)
    );
  }

  window.FinishPicker = FinishPicker;
})();
