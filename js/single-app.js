// 알람(?mode=alarm)·케어(?mode=care) 모드. 도안 한 장을 칠하고 호스트 앱으로 돌아간다.
// 주소와 COLORING_SESSION_END 메시지 모양은 바깥 앱과의 약속이므로 바꾸지 않는다.
(function() {
  if (window.COLORING_SINGLE_REDIRECTING) return;

  const e = React.createElement;
  const { Icon, Confetti } = window.UIComponents;
  const { CanvasArt } = window.ArtworkView;
  const { ColoringScreen } = window;
  const { enterAppDisplay } = window.AppDisplay;
  const MODES = window.COLORING_MODES;
  const RECENT_KEY = window.AppStorage.storageKeys.singleRecent;
  const RECENT_LIMIT = 5;
  const VALID_DIFFICULTIES = ["easy", "normal", "hard"];
  const params = new URLSearchParams(window.location.search);

  function getModeConfig() {
    return MODES[params.get("mode") || "alarm"] || MODES.alarm;
  }

  function getHostContext() {
    return ["session_id", "content_id", "game_key"].reduce((context, key) => {
      const value = params.get(key);
      if (value) context[key] = value;
      return context;
    }, {});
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
    const requestedArt = artworks.find((art) => art.id === requestedId);
    if (requestedArt) return requestedArt;

    const requestedDifficulty = params.get("difficulty");
    const difficulty = modeConfig.selectionPolicy === "care" ? "easy" : VALID_DIFFICULTIES.includes(requestedDifficulty) ? requestedDifficulty : null;
    const pool = difficulty ? artworks.filter((art) => art.difficulty === difficulty) : artworks;
    const recentIds = readRecentIds();
    const freshPool = pool.filter((art) => !recentIds.includes(art.id));
    const candidates = freshPool.length ? freshPool : pool;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function postHostMessage(type, payload) {
    const message = JSON.stringify({ type, payload });
    const bridge = window.ReactNativeWebView;
    if (bridge && typeof bridge.postMessage === "function") {
      bridge.postMessage(message);
      return true;
    }
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === "function") {
      window.parent.postMessage(message, "*");
      return true;
    }
    window.dispatchEvent(new CustomEvent("coloring:host-message", { detail: { type, payload } }));
    return false;
  }

  function SingleIntro({ art, modeConfig, onStart }) {
    return e("main", { className: "single-intro" },
      e("section", { className: "single-intro__panel", "aria-label": "게임방법" },
        e("div", { className: "single-intro__art" },
          e("img", { src: art.thumbSrc, alt: art.title })
        ),
        e("div", { className: "single-intro__copy" },
          modeConfig.introBadge && e("span", { className: "single-pill" }, e(Icon, { name: "pencil", size: 18 }), modeConfig.introBadge),
          e("h1", null, modeConfig.introTitle),
          e("p", { className: "single-intro__subtitle" }, "오늘의 도안은 ", e("strong", null, art.title), "입니다. ", modeConfig.introText),
          e("div", { className: "single-intro__steps" },
            e("span", null, "원하는 색을 고르세요"),
            e("span", null, "그림을 눌러 색칠하세요"),
            e("span", null, "완성하면 저장하거나 돌아갈 수 있어요")
          ),
          e("button", { type: "button", className: "single-intro__start", onClick: onStart },
            e(Icon, { name: "check", size: 24 }),
            e("span", null, modeConfig.startLabel || "시작하기")
          )
        )
      )
    );
  }

  function SingleCompletion({ art, fills, saved, remainingSeconds, returning, onSave, onMore, onReturn, onTimerInteract }) {
    const handlePointerDown = (event) => {
      const target = event.target;
      if (target && target.closest && target.closest("[data-immediate-return='true']")) return;
      onTimerInteract();
    };
    return e("main", { className: "single-completion", onPointerDownCapture: handlePointerDown },
      e(Confetti),
      e("div", { className: "single-completion__frame", "aria-label": "완성 작품" },
        e(CanvasArt, { art, fills })
      ),
      e("section", { className: "single-completion__panel" },
      e("section", { className: "single-completion__copy" },
        e("span", { className: "single-pill" }, e(Icon, { name: saved ? "check" : "star", size: 18 }), saved ? "저장 완료" : "완성"),
        e("h1", null, saved ? "작품을 저장했어요" : "작품이 완성됐어요"),
        e("p", null, "완성한 그림을 확인하고 저장하거나 더 칠할 수 있어요.")
      ),
      e("section", { className: "single-completion__details" },
        e("div", { className: "single-completion__certificate" },
          e("span", null, "완성 작품"),
          e("strong", null, art.title),
          e("small", null, fills.length, "번의 색칠 기록")
        ),
        e("div", { className: "single-completion__actions" },
          e("button", { type: "button", className: "single-completion__primary", onClick: onSave, disabled: returning },
            e(Icon, { name: "save", size: 24 }),
            e("span", null, "핸드폰에 저장")
          ),
          e("div", { className: "single-completion__row" },
            e("button", { type: "button", className: "single-completion__secondary", onClick: onMore, disabled: returning },
              e(Icon, { name: "pencil", size: 22 }),
              e("span", null, "더 칠하기")
            ),
            e("button", { type: "button", className: "single-completion__secondary", onClick: onReturn, disabled: returning, "data-immediate-return": "true" },
              e(Icon, { name: "home", size: 22 }),
              e("span", null, "지금 돌아가기")
            )
          ),
          !returning && e("div", { className: "single-completion__timer", "aria-live": "polite" },
            remainingSeconds + "초 후 자동으로 세션이 종료됩니다"
          )
        )
      )
      )
    );
  }

  function SingleApp() {
    const modeConfig = React.useMemo(getModeConfig, []);
    const [art] = React.useState(() => chooseArtwork(modeConfig));
    const [screen, setScreen] = React.useState("intro");
    // 한 번 칠하고 끝나는 세션이라 진행 기록이나 갤러리를 불러오지도, 남기지도 않는다.
    const [paint, setPaint] = React.useState({ fills: [], undoDepth: 0 });
    const { fills } = paint;
    const [selected, setSelected] = React.useState(window.PALETTE[0].c);
    const [saved, setSaved] = React.useState(false);
    const autoReturnSeconds = Math.ceil(modeConfig.autoReturnMs / 1000);
    const [remainingSeconds, setRemainingSeconds] = React.useState(autoReturnSeconds);
    const [autoReturnResetToken, setAutoReturnResetToken] = React.useState(0);
    const [returning, setReturning] = React.useState(false);
    const [toast, setToast] = React.useState("");
    const sentRef = React.useRef(false);
    const startedAtRef = React.useRef(Date.now());
    const playStartedAtRef = React.useRef(null);

    const toastTimerRef = React.useRef(null);
    const flash = React.useCallback((message) => {
      window.clearTimeout(toastTimerRef.current);
      setToast(message);
      toastTimerRef.current = window.setTimeout(() => setToast(""), 1800);
    }, []);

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
      if (fills.length < modeConfig.minPaintedToFinish) {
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

    return e("div", { className: `app single-app app--${screen} single-app--${modeConfig.id}` + (modeConfig.tone === "calm" ? " single-app--calm" : "") },
      screen === "intro" && e(SingleIntro, { art, modeConfig, onStart: startColoring }),
      screen === "color" && e(ColoringScreen, {
        art,
        paint,
        selected,
        onSelect: setSelected,
        onPaintChange: setPaint,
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
      toast && e("div", { className: "single-toast" }, toast)
    );
  }

  ReactDOM.createRoot(document.getElementById("root")).render(e(SingleApp));
})();
