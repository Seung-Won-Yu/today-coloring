// 표준 모드. 화면을 오가며 칠한 기록과 갤러리를 저장한다.
(function() {
  const e = React.createElement;
  const { Icon } = window.UIComponents;
  const { ConfirmDialog, OwnArtDialog, SettingsDialog } = window.Dialogs;
  const { AppStorage, OwnArt, ProgressRules, ColoringScreen, CompletionScreen, HomeScreen, HowToModal, LobbyScreen, MakerScreen, findArtwork } = window;
  const { GalleryScreen, ViewScreen } = window.GalleryScreens;
  const { enterAppDisplay } = window.AppDisplay;

  const SAVE_DELAY = 220;
  const EMPTY_PAINT = { fills: [], undoDepth: 0 };
  const THEME_ATTRIBUTES = { "차분": "cool", "고대비": "contrast" };
  const STORAGE_FULL_MESSAGE = "저장 공간이 부족해요. 오래된 작품을 삭제해 주세요";
  // 처음 온 사람에게 저절로 칠해 보여 주는 도안. 첫 화면에 묶어 건 모음에서 고른다.
  const BLOOM_ARTWORKS = window.ART_BOOKS.flatMap((book) => book.arts).map(findArtwork);
  // 오늘의 도안은 번호와 색이 정해져 있는 것에서 고른다.
  const TODAY_ARTWORKS = window.ARTWORKS.filter(window.ColorGuide.canGuide);

  function useToast() {
    const [message, setMessage] = React.useState(null);
    const timerRef = React.useRef(null);
    const flash = React.useCallback((text) => {
      window.clearTimeout(timerRef.current);
      setMessage(text);
      timerRef.current = window.setTimeout(() => setMessage(null), 1800);
    }, []);
    return [message, flash];
  }

  function BottomNav({ active, galleryCount, onHome, onGallery }) {
    const items = [
      { key: "home", label: "작품", icon: "grid", onClick: onHome },
      { key: "gallery", label: "갤러리", icon: "frame", onClick: onGallery, count: galleryCount }
    ];
    return e("nav", { className: "bottom-nav", "aria-label": "하단 이동" }, items.map((item) => e("button", {
      key: item.key,
      type: "button",
      className: "bottom-nav__item" + (active === item.key ? " bottom-nav__item--on" : ""),
      "aria-current": active === item.key ? "page" : undefined,
      onClick: item.onClick
    },
      e(Icon, { name: item.icon, size: 24 }),
      e("span", null, item.label),
      item.count > 0 && e("small", null, item.count)
    )));
  }

  function App() {
    const [artId, setArtId] = React.useState(null);
    const [paint, setPaint] = React.useState(EMPTY_PAINT);
    const [progress, setProgress] = React.useState(AppStorage.loadProgress);
    const [gallery, setGallery] = React.useState(AppStorage.loadGallery);
    const [ownArts, setOwnArts] = React.useState(window.OWN_ARTWORKS);
    const [pickedFile, setPickedFile] = React.useState(null);
    const [viewItem, setViewItem] = React.useState(null);
    const [settings, setSettings] = React.useState(AppStorage.loadSettings);
    const [tab, setTab] = React.useState("추천");
    const [level, setLevel] = React.useState("all");
    const [videoState, setVideoState] = React.useState("idle");
    // 쓰던 사람은 소개를 건너뛰고 도안부터 본다.
    const [rootScreen] = React.useState(() => Object.keys(progress).length + gallery.length + ownArts.length > 0 ? "home" : "lobby");
    const [screen, setScreen] = React.useState(rootScreen);
    // 열려 있는 창 하나: { kind: "settings" | "guide" | "delete" | "resetProgress" | "deleteAll" | "recolor" | "own" | "deleteOwn" }
    const [dialog, setDialog] = React.useState(null);
    const [toast, flash] = useToast();
    const navRef = React.useRef(null);
    const artApiRef = React.useRef(null);
    const pendingRef = React.useRef(null);
    const saveTimerRef = React.useRef(null);
    const homeScrollRef = React.useRef(0);
    const fileInputRef = React.useRef(null);
    const appRef = React.useRef(null);

    const art = findArtwork(artId);
    const resumeArts = ProgressRules.listResumeIds(progress, gallery).map(findArtwork);
    const todayArt = React.useMemo(() => {
      const usedIds = [...Object.keys(progress), ...gallery.map((item) => item.artId)];
      return ProgressRules.pickTodayArtwork(TODAY_ARTWORKS, new Date(), usedIds);
    }, [progress, gallery]);
    const go = (next) => navRef.current.go(next);

    // ── 칠한 기록 저장 ──

    const flushProgress = () => {
      window.clearTimeout(saveTimerRef.current);
      const pending = pendingRef.current;
      if (!pending) return;
      pendingRef.current = null;
      const percent = artApiRef.current ? artApiRef.current.getProgress().percent : undefined;
      const result = AppStorage.saveProgressEntry(pending.artId, { ...pending.paint, percent });
      setProgress(result.value);
      if (!result.saved) flash(STORAGE_FULL_MESSAGE);
    };
    const handlePaintChange = (next) => {
      setPaint(next);
      pendingRef.current = { artId, paint: next };
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(flushProgress, SAVE_DELAY);
    };
    // 색칠 화면을 떠나기 직전: 마지막 한 칸까지 저장하고 목록에 쓸 작은 그림을 만들어 둔다.
    const leaveColoring = () => {
      flushProgress();
      if (artApiRef.current && paint.fills.length > 0) AppStorage.saveThumb(artId, paint.fills, artApiRef.current.createThumb());
    };

    // 시작 화면을 보는 동안 다음 화면 맨 위에 걸 오늘의 도안을 미리 받아 둔다.
    React.useEffect(() => {
      if (screen !== "lobby") return undefined;
      const timer = setTimeout(() => { new Image().src = todayArt.src; }, 1200);
      return () => clearTimeout(timer);
    }, [screen, todayArt]);

    // 휴대폰 상태 표시줄을 화면 맨 위의 벽 색에 맞춘다.
    React.useEffect(() => {
      const top = appRef.current.querySelector(".screen");
      document.querySelector('meta[name="theme-color"]').content = getComputedStyle(top).getPropertyValue("--wall").trim();
    }, [screen, artId, viewItem, settings.theme]);

    // 화면 이동 처리기는 처음 한 번만 만들므로, 최신 상태는 여기서 읽는다.
    const latestRef = React.useRef({});
    latestRef.current = { leaveColoring, artId, viewItem, pickedFile };

    React.useEffect(() => {
      const nav = window.ScreenHistory.createScreenHistory({
        root: rootScreen,
        canShow: (next) => {
          const latest = latestRef.current;
          if (next === "make") return Boolean(latest.pickedFile);
          if (next === "view") return Boolean(latest.viewItem && findArtwork(latest.viewItem.artId));
          return !["color", "done"].includes(next) || Boolean(findArtwork(latest.artId));
        },
        onChange: (next) => {
          latestRef.current.leaveColoring();
          setDialog(null);
          setScreen(next);
        }
      });
      navRef.current = nav;
      const saveBeforeHide = () => {
        if (document.visibilityState === "hidden") latestRef.current.leaveColoring();
      };
      const handlePageHide = () => latestRef.current.leaveColoring();
      const refreshFromOtherTab = (event) => {
        const { progress: progressKey, gallery: galleryKey } = AppStorage.storageKeys;
        if (event.key === progressKey || event.key === null) setProgress(AppStorage.loadProgress());
        if (event.key === galleryKey || event.key === null) setGallery(AppStorage.loadGallery());
      };
      document.addEventListener("visibilitychange", saveBeforeHide);
      window.addEventListener("pagehide", handlePageHide);
      window.addEventListener("storage", refreshFromOtherTab);
      // 내 도안의 목록이 바뀌면 그 도안에 칠한 기록도 함께 다시 읽는다.
      const refreshOwnArts = () => {
        setOwnArts(window.OWN_ARTWORKS);
        setProgress(AppStorage.loadProgress());
        setGallery(AppStorage.loadGallery());
      };
      const unsubscribe = OwnArt.subscribe(refreshOwnArts);
      refreshOwnArts();
      return () => {
        nav.dispose();
        unsubscribe();
        document.removeEventListener("visibilitychange", saveBeforeHide);
        window.removeEventListener("pagehide", handlePageHide);
        window.removeEventListener("storage", refreshFromOtherTab);
      };
    }, []);

    // 목록은 보던 자리로 돌아온다.
    React.useLayoutEffect(() => {
      if (screen !== "home") return;
      const scroller = appRef.current.querySelector(".home");
      scroller.scrollTop = homeScrollRef.current;
      const rememberScroll = () => { homeScrollRef.current = scroller.scrollTop; };
      scroller.addEventListener("scroll", rememberScroll, { passive: true });
      return () => scroller.removeEventListener("scroll", rememberScroll);
    }, [screen]);

    // ── 화면 이동 ──

    const changeTab = (next) => {
      setTab(next);
      appRef.current.querySelector(".home").scrollTop = 0;
    };
    const openColoring = (id, nextPaint, move = go) => {
      latestRef.current.artId = id;
      setArtId(id);
      setPaint(nextPaint);
      move("color");
    };
    // guided  번호 따라 칠할지를 미리 정하고 들어갈 때만 준다.
    const pickArt = (id, guided) => {
      enterAppDisplay();
      if (typeof guided === "boolean") updateSettings({ guided });
      const saved = progress[id];
      openColoring(id, saved ? { fills: saved.fills, undoDepth: saved.undoDepth } : EMPTY_PAINT);
    };
    const finish = () => {
      if (paint.fills.length === 0) flash("한 칸 이상 색칠한 뒤 완성할 수 있어요");
      else go("done");
    };

    // ── 내 도안 ──

    const pickFile = () => fileInputRef.current.click();
    const handleFile = (event) => {
      const file = event.target.files[0];
      // 같은 그림을 다시 골라도 알아차리도록 비워 둔다.
      event.target.value = "";
      if (!file) return;
      latestRef.current.pickedFile = file;
      setPickedFile(file);
      go("make");
    };
    const saveOwnArt = async (made) => {
      try {
        const own = await OwnArt.add(made);
        latestRef.current.pickedFile = null;
        setPickedFile(null);
        setTab(OwnArt.CATEGORY);
        homeScrollRef.current = 0;
        // 뒤로 가면 이미 끝난 만들기 화면이 아니라 목록이 나오게 한다.
        openColoring(own.id, EMPTY_PAINT, navRef.current.replace);
      } catch (error) {
        flash("도안을 저장하지 못했어요. 저장 공간을 확인해 주세요.");
        throw error;
      }
    };
    const renameOwnArt = (title) => {
      const { art: own } = dialog;
      setDialog(null);
      OwnArt.rename(own.id, title).catch(() => flash("이름을 바꾸지 못했어요"));
    };
    const deleteOwnArt = () => {
      const { art: own } = dialog;
      setDialog(null);
      // 도안이 정말 지워진 뒤에 기록을 지운다. 거꾸로 하면 실패했을 때 기록만 사라진다.
      OwnArt.remove(own.id).then(() => {
        setGallery(AppStorage.forgetArtwork(own.id));
        setProgress(AppStorage.loadProgress());
        flash("도안을 삭제했어요");
      }).catch(() => flash("삭제하지 못했어요. 잠시 후 다시 시도해 주세요"));
    };

    // ── 갤러리 ──

    // 보관한 뒤 이어 칠한 그림이면 그 작품을 새 모습으로 바꾸고, 새로 칠한 그림이면 따로 보관한다.
    const keptItem = gallery.find((item) => item.artId === artId && ProgressRules.isContinuation(item.fills, paint.fills));
    const isKept = Boolean(keptItem) && ProgressRules.sameFills(keptItem.fills, paint.fills);

    const keepInGallery = () => {
      const now = Date.now();
      const item = { id: "g" + now, artId, fills: paint.fills, date: now };
      const result = AppStorage.addGalleryItem(item, keptItem && keptItem.id);
      setGallery(result.value);
      if (!result.saved) {
        flash(STORAGE_FULL_MESSAGE);
        return;
      }
      window.SaveImage.renderArtwork(art, item.fills).then((canvas) => {
        const snapshot = AppStorage.setGallerySnapshot(item.id, window.SaveImage.toPreviewDataUrl(canvas, 320, 0.74));
        setGallery(snapshot.value);
        if (snapshot.snapshotsTrimmed) flash("저장 공간 보호를 위해 오래된 미리보기를 줄였어요");
      }).catch(() => {});
    };
    const recolor = () => {
      const { artId: id, fills } = viewItem;
      const nextPaint = { fills, undoDepth: 0 };
      const result = AppStorage.saveProgressEntry(id, { ...nextPaint, percent: undefined });
      setProgress(result.value);
      openColoring(id, nextPaint);
    };
    const requestRecolor = () => {
      const current = progress[viewItem.artId];
      if (current && ProgressRules.isContinuation(viewItem.fills, current.fills)) pickArt(viewItem.artId);
      else if (current) setDialog({ kind: "recolor" });
      else recolor();
    };
    const deleteGalleryItem = () => {
      const result = AppStorage.removeGalleryItem(viewItem.id);
      setGallery(result.value);
      setDialog(null);
      flash(result.saved ? "갤러리에서 삭제했어요" : "삭제하지 못했어요. 잠시 후 다시 시도해 주세요");
      if (result.saved) go("gallery");
    };
    const saveImage = async (targetArt, fills) => {
      try {
        const result = await window.SaveImage.saveArtworkImage(targetArt, fills);
        if (result === "saved") flash("이미지를 저장했어요");
      } catch (_) {
        flash("저장에 실패했어요");
      }
    };

    // 영상은 만드는 데 몇 초가 걸린다. 아이폰의 공유 창은 누른 직후에만 열리므로, 다 만든 뒤 한 번 더 누르게 한다.
    const videoRef = React.useRef(null);
    const saveVideo = async (targetArt, fills) => {
      const { SaveImage } = window;
      const made = videoRef.current;
      if (made && made.fills === fills) {
        if (await SaveImage.shareFile(made.file) === null) SaveImage.downloadFile(made.file);
        return;
      }
      setVideoState("making");
      try {
        const file = await SaveImage.makeReplayVideo(targetArt, fills);
        if (SaveImage.canShareFile(file)) {
          videoRef.current = { fills, file };
          setVideoState("ready");
          return;
        }
        SaveImage.downloadFile(file);
        flash("영상을 저장했어요");
      } catch (_) {
        flash("영상을 만들지 못했어요");
      }
      setVideoState("idle");
    };
    React.useEffect(() => {
      videoRef.current = null;
      setVideoState("idle");
    }, [screen]);

    // ── 설정 ──

    const updateSettings = (patch) => {
      const next = AppStorage.createSettings({ ...settings, ...patch });
      AppStorage.saveSettings(next);
      setSettings(next);
    };
    const resetProgress = () => {
      AppStorage.clearProgress();
      setProgress({});
      setDialog(null);
      flash("도안 색칠 기록을 초기화했어요");
    };
    const deleteAllRecords = () => {
      AppStorage.clearProgress();
      AppStorage.clearGallery();
      setProgress({});
      setGallery([]);
      setDialog(null);
      setArtId(null);
      setPaint(EMPTY_PAINT);
      setViewItem(null);
      OwnArt.clear().then(() => flash("기록을 모두 삭제했어요")).catch(() => flash("내 도안은 삭제하지 못했어요. 잠시 후 다시 시도해 주세요"));
    };

    const closeDialog = () => setDialog(null);
    const confirmations = {
      delete: { title: "갤러리에서 삭제할까요?", message: "삭제한 완성작은 다시 복구할 수 없어요.", confirmLabel: "삭제", danger: true, onConfirm: deleteGalleryItem },
      resetProgress: { title: "색칠 기록을 초기화할까요?", message: "모든 도안의 색칠 진행 기록만 지워져요. 갤러리에 보관한 완성 작품은 그대로 남아요.", confirmLabel: "초기화", danger: true, onConfirm: resetProgress },
      deleteAll: { title: "모든 기록을 삭제할까요?", message: "진행 중인 작품과 갤러리, 내 도안이 모두 지워져요. 되돌릴 수 없어요.", confirmLabel: "전체 삭제", danger: true, onConfirm: deleteAllRecords },
      deleteOwn: { title: "이 도안을 삭제할까요?", message: "이 도안에 칠한 기록과 갤러리에 보관한 작품도 함께 지워져요. 되돌릴 수 없어요.", confirmLabel: "삭제", danger: true, onConfirm: deleteOwnArt },
      recolor: { title: "칠하던 그림이 있어요", message: "갤러리 그림으로 시작하면 이 도안에서 지금 칠하던 내용은 사라져요.", confirmLabel: "갤러리 그림으로", cancelLabel: "취소", danger: true, onConfirm: recolor }
    };
    const confirmation = dialog && confirmations[dialog.kind];

    const renderScreen = () => {
      switch (screen) {
        case "home":
          return e(HomeScreen, {
            todayArt,
            resumeArts,
            ownArts,
            progress,
            tab,
            level,
            simple: settings.simple,
            onTab: changeTab,
            onLevel: setLevel,
            onPick: pickArt,
            onMake: pickFile,
            onManage: (own) => setDialog({ kind: "own", art: own }),
            onSettings: () => setDialog({ kind: "settings" })
          });
        case "make":
          return e(MakerScreen, { file: pickedFile, defaultTitle: `내 도안 ${ownArts.length + 1}`, onBack: () => go("home"), onSave: saveOwnArt, onPickAnother: pickFile });
        case "color":
          return e(ColoringScreen, {
            key: artId,
            art,
            paint,
            onPaintChange: handlePaintChange,
            onExit: () => go("home"),
            onFinish: finish,
            medium: settings.medium,
            onMedium: (medium) => updateSettings({ medium }),
            sound: settings.sound,
            onSound: (sound) => updateSettings({ sound }),
            calm: !settings.paintFeedback,
            simple: settings.simple,
            guided: settings.guided,
            onGuided: (guided) => updateSettings({ guided }),
            shaded: true,
            artApiRef
          });
        case "done":
          return e(CompletionScreen, { art, fills: paint.fills, saved: isKept, calm: !settings.paintFeedback, videoState, onSave: () => saveImage(art, paint.fills), onSaveVideo: () => saveVideo(art, paint.fills), onKeep: keepInGallery, onNew: () => go("home"), onBack: () => go("color") });
        case "gallery":
          return e(GalleryScreen, {
            items: gallery,
            onBack: () => go("home"),
            onPick: pickArt,
            onView: (item) => {
              latestRef.current.viewItem = item;
              setViewItem(item);
              go("view");
            }
          });
        case "view":
          return e(ViewScreen, { item: viewItem, videoState, onBack: () => go("gallery"), onSave: () => saveImage(findArtwork(viewItem.artId), viewItem.fills), onSaveVideo: () => saveVideo(findArtwork(viewItem.artId), viewItem.fills), onRecolor: requestRecolor, onDelete: () => setDialog({ kind: "delete" }) });
        default:
          return e(LobbyScreen, {
            art: ProgressRules.pickTodayArtwork(BLOOM_ARTWORKS, new Date(), [todayArt.id]),
            medium: settings.medium,
            onStart: () => {
              enterAppDisplay();
              go("home");
            }
          });
      }
    };

    return e("div", { ref: appRef, className: "app app--" + screen, "data-theme": THEME_ATTRIBUTES[settings.theme] || "warm", style: { "--fs": settings.fontScale } },
      renderScreen(),
      e("input", { ref: fileInputRef, type: "file", accept: "image/*", hidden: true, onChange: handleFile }),
      toast && e("div", { className: "toast toast--" + screen, role: "status" }, toast),
      ["home", "gallery"].includes(screen) && e(BottomNav, { active: screen, galleryCount: gallery.length, onHome: () => go("home"), onGallery: () => go("gallery") }),
      dialog && dialog.kind === "settings" && e(SettingsDialog, {
        settings,
        onChange: updateSettings,
        onClose: closeDialog,
        onGuide: () => setDialog({ kind: "guide" }),
        progressCount: Object.keys(progress).length,
        galleryCount: gallery.length,
        ownCount: ownArts.length,
        onResetProgress: () => setDialog({ kind: "resetProgress" }),
        onDeleteAllRecords: () => setDialog({ kind: "deleteAll" })
      }),
      dialog && dialog.kind === "own" && e(OwnArtDialog, { art: dialog.art, onRename: renameOwnArt, onDelete: () => setDialog({ kind: "deleteOwn", art: dialog.art }), onClose: closeDialog }),
      dialog && dialog.kind === "guide" && e(HowToModal, { art: todayArt, onClose: closeDialog }),
      confirmation && e(ConfirmDialog, { key: dialog.kind, ...confirmation, onCancel: closeDialog })
    );
  }

  // 내 도안을 먼저 읽어야 그 도안에 칠한 기록도 함께 열린다.
  OwnArt.load().then(() => ReactDOM.createRoot(document.getElementById("root")).render(e(App)));
})();
