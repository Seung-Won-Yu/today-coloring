// 만들기. 끝없이 이어지는 무늬의 벽에서 마음에 드는 것을 고르거나, 내 사진과 그림을 도안으로 바꾼다.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { ANY, LEVELS, EndlessWall, state: endlessWall } = window.EndlessWall;
  const { PhotoStart, PhotoMaker } = window.PhotoMaker;
  const MODES = [
    { id: "endless", name: "끝없는 도안" },
    { id: "photo", name: "내 사진으로" }
  ];
  // 한 번 읽은 무늬 종류. 다시 들어왔을 때 분류 줄이 늦게 뜨지 않게 한다.
  let loadedKinds = [];

  // 그림 파일을 화면 아무 데나 끌어 놓거나 붙여 넣으면 onFile 이 받는다.
  function useDroppedFile(onFile) {
    const onFileRef = React.useRef(onFile);
    onFileRef.current = onFile;
    React.useEffect(() => {
      const take = (event, files) => {
        const file = Array.from(files).find(({ type }) => type.startsWith("image/"));
        if (!file) return;
        event.preventDefault();
        onFileRef.current(file);
      };
      const handleOver = (event) => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); };
      const handleDrop = (event) => {
        // 그림이 아니어도 브라우저가 그 파일을 열어 앱을 떠나지 않게 한다.
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
        take(event, event.dataTransfer.files);
      };
      const handlePaste = (event) => take(event, event.clipboardData.files);
      const listeners = [["dragover", handleOver], ["drop", handleDrop], ["paste", handlePaste]];
      listeners.forEach(([name, listener]) => window.addEventListener(name, listener));
      return () => listeners.forEach(([name, listener]) => window.removeEventListener(name, listener));
    }, []);
  }

  // onSave 는 OwnArt.add 가 받는 도안과 칠할 재료(정하지 않았으면 없음)를 넘겨받아 저장하고, 저장하지 못하면 던진다.
  function MakerScreen({ mode, onMode, file, onFile, number, onPickFile, onSave, onFail }) {
    const screenRef = React.useRef(null);
    const [kinds, setKinds] = React.useState(loadedKinds);
    // 고른 종류가 바뀔 때마다 벽을 새로 건다.
    const [version, setVersion] = React.useState(0);
    const isEndless = mode === "endless";
    useDroppedFile(onFile);
    React.useEffect(() => {
      window.EndlessView.load().then(({ KINDS: all }) => {
        loadedKinds = all;
        setKinds(all);
      }).catch(onFail);
    }, []);
    React.useLayoutEffect(() => { if (isEndless) screenRef.current.scrollTop = endlessWall.top; }, [isEndless, kinds.length > 0]);
    const rehang = (patch) => {
      Object.assign(endlessWall, { patterns: [], top: 0 }, patch);
      screenRef.current.scrollTop = 0;
      setVersion(version + 1);
    };
    const filter = (name, isOn, onClick) => e("button", { key: name, type: "button", className: "filter" + (isOn ? " filter--on" : ""), "aria-pressed": isOn, onClick }, name);
    return e("div", { ref: screenRef, className: "screen maker" + (isEndless ? " maker--endless" : ""), onScroll: () => { if (isEndless) endlessWall.top = screenRef.current.scrollTop; } },
      e("header", { className: "appbar" },
        e("h1", { className: "wordmark" }, "오늘의 색칠"),
        isEndless && e("div", { className: "appbar__tools" }, e("button", { type: "button", className: "appbar__any", onClick: () => rehang({}) }, e(Icon, { name: "dice", size: 22 }), "다시 섞기"))
      ),
      e("div", { className: "filters", role: "group", "aria-label": "만드는 방법과 무늬" },
        MODES.map(({ id, name }) => filter(name, id === mode, () => onMode(id))),
        isEndless && kinds.length > 0 && e(React.Fragment, null,
          e("span", { className: "filters__gap", "aria-hidden": "true" }),
          [{ id: ANY, name: ANY }, ...kinds].map(({ id, name }) => filter(name, id === endlessWall.kind, () => rehang({ kind: id }))),
          e("span", { className: "filters__gap", "aria-hidden": "true" }),
          LEVELS.map(({ id, name }) => filter(name, id === endlessWall.level, () => rehang({ level: id })))
        )
      ),
      isEndless ? e(EndlessWall, { key: version, kinds, version, onSave, onFail })
        : file ? e(PhotoMaker, { file, defaultTitle: `내 도안 ${number}`, onSave, onPick: onPickFile })
        : e(PhotoStart, { onPick: onPickFile })
    );
  }

  window.MakerScreen = MakerScreen;
})();
