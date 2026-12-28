// 알람(?mode=alarm)·케어(?mode=care) 모드. 도안 한 장을 칠하고 호스트 앱으로 돌아간다.
// 주소와 COLORING_SESSION_END 메시지 모양은 바깥 앱과의 약속이므로 바꾸지 않는다.
(function() {
  if (window.COLORING_SINGLE_REDIRECTING) return;

  const e = React.createElement;
  const { useToast, useWall } = window.UIComponents;
  const { SingleIntro, SingleCompletion } = window.SingleScreens;
  const { params, getHostContext, postHostMessage } = window.HostApp;
  const { ColoringScreen } = window;
  const { enterAppDisplay } = window.AppDisplay;
  const MODES = window.COLORING_MODES;
  const RECENT_KEY = window.AppStorage.storageKeys.singleRecent;
  const RECENT_LIMIT = 5;
  const VALID_DIFFICULTIES = ["easy", "normal", "hard"];

  function getModeConfig() {
    return MODES[params.get("mode") || "alarm"] || MODES.alarm;
  }

  function readRecentIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function rememberRecentId(id) {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...readRecentIds().filter((item) => item !== id)].slice(0, RECENT_LIMIT)));
    } catch (_) {
    }
  }

  function chooseArtwork(modeConfig) {
    const artworks = window.ARTWORKS;
    const requestedId = params.get("art") || params.get("artworkId");
    const requestedArt = window.findArtwork(requestedId);
    if (requestedArt) return requestedArt;

    const requestedDifficulty = params.get("difficulty");
    const difficulty = modeConfig.selectionPolicy === "care" ? "easy" : VALID_DIFFICULTIES.includes(requestedDifficulty) ? requestedDifficulty : null;
    // 난이도를 정해 주지 않으면 오래 걸리는 촘촘한 도안은 빼고 고른다.
    const pool = artworks.filter((art) => difficulty ? art.difficulty === difficulty : art.difficulty !== "hard");
    const recentIds = readRecentIds();
    const freshPool = pool.filter((art) => !recentIds.includes(art.id));
    const candidates = freshPool.length ? freshPool : pool;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function SingleApp() {
    const modeConfig = React.useMemo(getModeConfig, []);
    const [art] = React.useState(() => chooseArtwork(modeConfig));
    const [screen, setScreen] = React.useState("intro");
    // 한 번 칠하고 끝나는 세션이라 진행 기록이나 갤러리를 불러오지도, 남기지도 않는다.
    const [paint, setPaint] = React.useState({ fills: [], undoDepth: 0 });
    const { fills } = paint;
    // 고른 도구는 이 세션 동안만 기억한다. 바깥 앱 안에서 열리므로 소리는 내지 않는다.
    const [settings, setSettings] = React.useState(() => window.AppStorage.createSettings({ sound: false }));
    const [saved, setSaved] = React.useState(false);
    const autoReturnSeconds = Math.ceil(modeConfig.autoReturnMs / 1000);
    const [remainingSeconds, setRemainingSeconds] = React.useState(autoReturnSeconds);
    const [autoReturnResetToken, setAutoReturnResetToken] = React.useState(0);
    const [returning, setReturning] = React.useState(false);
    const [toast, flash] = useToast();
    const appRef = React.useRef(null);
    useWall(appRef, [screen]);
    const sentRef = React.useRef(false);
    const startedAtRef = React.useRef(Date.now());
    const playStartedAtRef = React.useRef(null);

    const sendSessionEnd = React.useCallback((reason, patch) => {
      if (sentRef.current) return;
      sentRef.current = true;
      const endedAt = Date.now();
      postHostMessage("COLORING_SESSION_END", {
        ...getHostContext(),
        mode: modeConfig.id,
        artworkId: art.id,
        title: art.title,
        difficulty: art.difficulty,
        startedAt: new Date(playStartedAtRef.current || startedAtRef.current).toISOString(),
        endedAt: new Date(endedAt).toISOString(),
        durationMs: endedAt - (playStartedAtRef.current || startedAtRef.current),
        completed: screen === "done",
        abandoned: screen !== "done",
        saved,
        fillCount: fills.length,
        reason,
        ...(patch || {})
      });
    }, [art, fills, modeConfig.id, saved, screen]);

    const returnToHost = React.useCallback((reason) => {
      if (returning) return;
      setReturning(true);
      sendSessionEnd(reason, { completed: true, abandoned: false });
    }, [returning, sendSessionEnd]);

    const resetAutoReturnTimer = React.useCallback(() => {
      if (screen !== "done" || returning) return;
      setRemainingSeconds(autoReturnSeconds);
      setAutoReturnResetToken((token) => token + 1);
    }, [autoReturnSeconds, returning, screen]);

    React.useEffect(() => {
      rememberRecentId(art.id);
    }, [art]);

    React.useEffect(() => {
      const handlePageExit = () => {
        const completed = screen === "done" || returning;
        sendSessionEnd("page_exit", { completed, abandoned: !completed });
      };
      const handleVisibility = () => {
        if (document.visibilityState === "hidden") handlePageExit();
      };
      window.addEventListener("pagehide", handlePageExit);
      window.addEventListener("beforeunload", handlePageExit);
      document.addEventListener("visibilitychange", handleVisibility);
      return () => {
        window.removeEventListener("pagehide", handlePageExit);
        window.removeEventListener("beforeunload", handlePageExit);
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }, [returning, screen, sendSessionEnd]);

    React.useEffect(() => {
      if (screen !== "done" || returning) return;
      const timer = window.setInterval(() => {
        setRemainingSeconds((current) => {
          if (current <= 1) {
            window.clearInterval(timer);
            returnToHost("auto_return");
            return 0;
          }
          return current - 1;
        });
      }, 1000);
      return () => window.clearInterval(timer);
    }, [screen, returning, returnToHost, autoReturnResetToken]);

    const startColoring = () => {
      playStartedAtRef.current = Date.now();
      enterAppDisplay();
      setScreen("color");
    };

    const finish = () => {
      if (window.PaintEngine.countPaint(fills) < modeConfig.minPaintedToFinish) {
        flash("한 칸 이상 색칠한 뒤 완성할 수 있어요");
        return;
      }
      setRemainingSeconds(autoReturnSeconds);
      setScreen("done");
    };

    const save = async () => {
      try {
        const result = await window.SaveImage.saveArtworkImage(art, fills);
        if (result !== "cancelled") setSaved(true);
        setRemainingSeconds(autoReturnSeconds);
        setAutoReturnResetToken((token) => token + 1);
        if (result === "saved") flash("이미지를 저장했어요");
      } catch (_) {
        flash("저장에 실패했어요");
      }
    };

    const more = () => {
      setReturning(false);
      setScreen("color");
    };

    return e("div", { ref: appRef, className: `app app--${screen}` },
      screen === "intro" && e(SingleIntro, { art, modeConfig, onStart: startColoring }),
      screen === "color" && e(ColoringScreen, {
        art,
        paint,
        onPaintChange: setPaint,
        settings,
        onSettings: (patch) => setSettings((current) => window.AppStorage.createSettings({ ...current, ...patch })),
        onExit: () => setScreen("intro"),
        onFinish: finish,
        exitLabel: "안내"
      }),
      screen === "done" && e(SingleCompletion, {
        art,
        fills,
        saved,
        remainingSeconds,
        returning,
        onSave: save,
        onMore: more,
        onReturn: () => returnToHost("manual_return"),
        onTimerInteract: resetAutoReturnTimer
      }),
      toast && e("div", { className: "toast single-toast", role: "status" }, toast)
    );
  }

  ReactDOM.createRoot(document.getElementById("root")).render(e(SingleApp));
})();
