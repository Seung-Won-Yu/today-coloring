// 표준 모드. 화면을 오가는 길과 창을 맡는다. 칠한 기록, 갤러리, 내 도안, 내보내기는 js/state/ 에 있다.
(function() {
  const e = React.createElement;
  const { Icon, useToast, useWall } = window.UIComponents;
  const { ConfirmDialog, OwnArtDialog, SettingsDialog } = window.Dialogs;
  const { AppStorage, OwnArt, ProgressRules, ColoringScreen, CompletionScreen, HomeScreen, HowToModal, LobbyScreen, MakerScreen, findArtwork } = window;
  const { GalleryScreen, ViewScreen } = window.GalleryScreens;
  const { enterAppDisplay } = window.AppDisplay;

  const THEME_ATTRIBUTES = { "차분": "cool", "고대비": "contrast" };
  const FIRST_TAB = "추천";
  // 처음 온 사람에게 저절로 칠해 보여 주는 도안. 첫 화면에 묶어 건 모음에서 고른다.
  const BLOOM_ARTWORKS = window.ART_BOOKS.flatMap((book) => book.arts).map(findArtwork);
  // 오늘의 도안은 번호와 색이 정해져 있는 것에서 고른다.
  const TODAY_ARTWORKS = window.ARTWORKS.filter(window.ColorGuide.canGuide);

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

  function useSettings() {
    const [settings, setSettings] = React.useState(AppStorage.loadSettings);
    const update = (patch) => {
      const next = AppStorage.createSettings({ ...settings, ...patch });
      AppStorage.saveSettings(next);
      setSettings(next);
    };
    return [settings, update];
  }

  // 목록은 보던 자리로 돌아온다. 돌려받은 함수를 부르면 맨 위로 올라간다.
  // 칠하고 돌아오면 맨 위에 "칠하던 그림" 방이 새로 생겨 아래가 밀리므로, 보던 구역(section)의 자리를 기준으로 맞춘다.
  function useHomeScroll(appRef, screen) {
    const topRef = React.useRef(0);
    const placeRef = React.useRef(null);
    const findScroller = () => appRef.current.querySelector(".home");
    React.useLayoutEffect(() => {
      if (screen !== "home") return undefined;
      const scroller = findScroller();
      const listSections = () => Array.from(scroller.querySelectorAll("main > section[aria-label]"), (element) => ({ name: element.getAttribute("aria-label"), rect: element.getBoundingClientRect() }));
      scroller.scrollTop = topRef.current;
      const place = placeRef.current;
      const section = place && listSections().find(({ name }) => name === place.name);
      if (section) scroller.scrollTop += section.rect.top - place.top;
      const remember = () => {
        topRef.current = scroller.scrollTop;
        const middle = window.innerHeight / 2;
        const [first, ...rest] = listSections();
        // 첫 구역을 보고 있었으면 새로 생긴 방이 보이도록 그대로 둔다.
        const seen = first && first.rect.bottom < middle && rest.find(({ rect }) => rect.bottom >= middle);
        placeRef.current = seen ? { name: seen.name, top: seen.rect.top } : null;
      };
      scroller.addEventListener("scroll", remember, { passive: true });
      return () => scroller.removeEventListener("scroll", remember);
    }, [screen]);
    return () => {
      topRef.current = 0;
      placeRef.current = null;
      const scroller = findScroller();
      if (scroller) scroller.scrollTop = 0;
    };
  }

  function App() {
    const appRef = React.useRef(null);
    const navRef = React.useRef(null);
    const [toast, flash] = useToast();
    const [settings, updateSettings] = useSettings();
    const painting = window.Painting.usePainting(flash);
    const gallery = window.GalleryState.useGallery(flash);
    const reloadRecords = () => {
      painting.reload();
      gallery.reload();
    };
    const own = window.OwnArtState.useOwnArts(flash, reloadRecords);
    const [tab, setTab] = React.useState(FIRST_TAB);
    const [level, setLevel] = React.useState("all");
    // 쓰던 사람은 소개를 건너뛰고 도안부터 본다.
    const [rootScreen] = React.useState(() => Object.keys(painting.progress).length + gallery.items.length + own.arts.length > 0 ? "home" : "lobby");
    const [screen, setScreen] = React.useState(rootScreen);
    // 열려 있는 창 하나: { kind: "settings" | "guide" | "own" } 또는 확인을 묻는 창(confirmations 의 이름)
    const [dialog, setDialog] = React.useState(null);
    const { videoState, saveImage, saveVideo } = window.Exporting.useExport(flash, screen);
    const scrollHomeToTop = useHomeScroll(appRef, screen);
    useWall(appRef, [screen, painting.artId, gallery.viewed, settings.theme]);

    const { art, paint, progress } = painting;
    const { viewed } = gallery;
    const usedIds = [...Object.keys(progress), ...gallery.items.map((item) => item.artId)];
    const todayArt = React.useMemo(() => ProgressRules.pickTodayArtwork(TODAY_ARTWORKS, new Date(), usedIds), [progress, gallery.items]);
    const go = (next) => navRef.current.go(next);
    const ask = (kind, detail) => setDialog({ kind, ...detail });
    const closeDialog = () => setDialog(null);

    // 시작 화면을 보는 동안 다음 화면 맨 위에 걸 오늘의 도안을 미리 받아 둔다.
    React.useEffect(() => {
      if (screen !== "lobby") return undefined;
      const timer = setTimeout(() => { new Image().src = todayArt.src; }, 1200);
      return () => clearTimeout(timer);
    }, [screen, todayArt]);

    // 화면 이동 처리기는 처음 한 번만 만들므로, 최신 상태는 여기서 읽는다.
    const latestRef = React.useRef({});
    latestRef.current = { painting, gallery, own, screen, settings };
    React.useEffect(() => {
      const leaveColoring = () => latestRef.current.painting.leave();
      const canShow = {
        make: () => latestRef.current.own.hasFile(),
        view: () => latestRef.current.gallery.hasViewed(),
        color: () => latestRef.current.painting.hasArt(),
        done: () => latestRef.current.painting.hasArt()
      };
      const carry = window.Carry.createCarry(() => appRef.current);
      // 색칠, 완성, 작품 보기에는 그림이 한 장 걸려 있다. 그리로 가거나 거기서 떠날 때 그 그림을 이어 준다.
      const findPicture = (name) => ["color", "done"].includes(name) ? latestRef.current.painting.getArtId() : name === "view" ? latestRef.current.gallery.getViewedArtId() : null;
      const nav = window.ScreenHistory.createScreenHistory({
        root: rootScreen,
        canShow: (next) => !canShow[next] || canShow[next](),
        onChange: (next) => {
          leaveColoring();
          const { screen: from, settings: { paintFeedback } } = latestRef.current;
          carry.move({
            from,
            to: next,
            picture: findPicture(next) || findPicture(from),
            isCalm: !paintFeedback || window.Replay.prefersCalm(),
            update: () => {
              setDialog(null);
              setScreen(next);
            }
          });
        }
      });
      navRef.current = nav;
      const saveBeforeHide = () => { if (document.visibilityState === "hidden") leaveColoring(); };
      const refreshFromOtherTab = ({ key }) => {
        const { progress: progressKey, gallery: galleryKey } = AppStorage.storageKeys;
        if (key === progressKey || key === null) latestRef.current.painting.reload();
        if (key === galleryKey || key === null) latestRef.current.gallery.reload();
      };
      document.addEventListener("visibilitychange", saveBeforeHide);
      window.addEventListener("pagehide", leaveColoring);
      window.addEventListener("storage", refreshFromOtherTab);
      return () => {
        nav.dispose();
        carry.dispose();
        document.removeEventListener("visibilitychange", saveBeforeHide);
        window.removeEventListener("pagehide", leaveColoring);
        window.removeEventListener("storage", refreshFromOtherTab);
      };
    }, []);

    // ── 도안 고르기 ──

    // guided  번호 따라 칠할지를 미리 정하고 들어갈 때만 준다.
    const pickArt = (id, guided) => {
      enterAppDisplay();
      if (typeof guided === "boolean") updateSettings({ guided });
      painting.open(id);
      go("color");
    };
    // 아직 손대지 않은 도안에서 하나를 뽑는다. 쉬운 색칠이면 쉬운 도안에서만 고른다.
    const pickAnyArt = () => {
      const pool = window.ARTWORKS.filter((item) => !settings.simple || item.difficulty === "easy");
      const fresh = pool.filter((item) => !usedIds.includes(item.id));
      const list = fresh.length > 0 ? fresh : pool;
      pickArt(list[Math.floor(Math.random() * list.length)].id);
    };
    const changeTab = (next) => {
      setTab(next);
      scrollHomeToTop();
    };
    const finish = () => {
      if (paint.fills.length === 0) flash("한 칸 이상 색칠한 뒤 완성할 수 있어요");
      else go("done");
    };

    // ── 내 도안 ──

    const saveOwnArt = async (made) => {
      const { id } = await own.add(made);
      changeTab(OwnArt.CATEGORY);
      painting.open(id);
      // 뒤로 가면 이미 끝난 만들기 화면이 아니라 목록이 나오게 한다.
      navRef.current.replace("color");
    };
    const renameOwnArt = (title) => {
      own.rename(dialog.art.id, title);
      closeDialog();
    };
    const deleteOwnArt = () => {
      const { id } = dialog.art;
      closeDialog();
      // 도안이 정말 지워진 뒤에 기록을 지운다. 거꾸로 하면 실패했을 때 기록만 사라진다.
      own.remove(id).then(() => {
        gallery.forgetArtwork(id);
        painting.reload();
        flash("도안을 삭제했어요");
      }).catch(() => flash("삭제하지 못했어요. 잠시 후 다시 시도해 주세요"));
    };

    // ── 갤러리 ──

    const recolor = () => {
      const { artId, fills } = viewed;
      painting.replaceRecord(artId, fills);
      painting.open(artId, { fills, undoDepth: 0 });
      go("color");
    };
    const requestRecolor = () => {
      const current = progress[viewed.artId];
      if (!current) recolor();
      else if (ProgressRules.isContinuation(viewed.fills, current.fills)) pickArt(viewed.artId);
      else ask("recolor");
    };
    const deleteViewed = () => {
      closeDialog();
      if (gallery.removeViewed()) go("gallery");
    };

    // ── 기록 지우기 ──

    const resetProgress = () => {
      painting.clear();
      closeDialog();
      flash("도안 색칠 기록을 초기화했어요");
    };
    const deleteAllRecords = () => {
      painting.clear();
      painting.close();
      gallery.clear();
      closeDialog();
      own.clear().then(() => flash("기록을 모두 삭제했어요")).catch(() => flash("내 도안은 삭제하지 못했어요. 잠시 후 다시 시도해 주세요"));
    };

    const confirmations = {
      delete: { title: "갤러리에서 삭제할까요?", message: "삭제한 완성작은 다시 복구할 수 없어요.", confirmLabel: "삭제", onConfirm: deleteViewed },
      resetProgress: { title: "색칠 기록을 초기화할까요?", message: "모든 도안의 색칠 진행 기록만 지워져요. 갤러리에 보관한 완성 작품은 그대로 남아요.", confirmLabel: "초기화", onConfirm: resetProgress },
      deleteAll: { title: "모든 기록을 삭제할까요?", message: "진행 중인 작품과 갤러리, 내 도안이 모두 지워져요. 되돌릴 수 없어요.", confirmLabel: "전체 삭제", onConfirm: deleteAllRecords },
      deleteOwn: { title: "이 도안을 삭제할까요?", message: "이 도안에 칠한 기록과 갤러리에 보관한 작품도 함께 지워져요. 되돌릴 수 없어요.", confirmLabel: "삭제", onConfirm: deleteOwnArt },
      recolor: { title: "칠하던 그림이 있어요", message: "갤러리 그림으로 시작하면 이 도안에서 지금 칠하던 내용은 사라져요.", confirmLabel: "갤러리 그림으로", cancelLabel: "취소", onConfirm: recolor }
    };

    const screens = {
      lobby: () => e(LobbyScreen, {
        art: ProgressRules.pickTodayArtwork(BLOOM_ARTWORKS, new Date(), [todayArt.id]),
        medium: settings.medium,
        onStart: () => {
          enterAppDisplay();
          go("home");
        }
      }),
      home: () => e(HomeScreen, {
        todayArt,
        resumeArts: ProgressRules.listResumeIds(progress, gallery.items).map(findArtwork),
        ownArts: own.arts,
        progress,
        tab,
        level,
        simple: settings.simple,
        onTab: changeTab,
        onLevel: setLevel,
        onPick: pickArt,
        onPickAny: pickAnyArt,
        onMake: own.pickFile,
        onManage: (item) => ask("own", { art: item }),
        onSettings: () => ask("settings")
      }),
      make: () => e(MakerScreen, { file: own.file, defaultTitle: `내 도안 ${own.arts.length + 1}`, onBack: () => go("home"), onSave: saveOwnArt, onPickAnother: own.pickFile }),
      color: () => e(ColoringScreen, {
        key: art.id,
        art,
        paint,
        onPaintChange: painting.change,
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
        artApiRef: painting.artApiRef
      }),
      done: () => e(CompletionScreen, {
        art,
        fills: paint.fills,
        saved: gallery.isKept(art.id, paint.fills),
        calm: !settings.paintFeedback,
        videoState,
        onSave: () => saveImage(art, paint.fills),
        onSaveVideo: () => saveVideo(art, paint.fills),
        onKeep: () => gallery.keep(art, paint.fills),
        onNew: () => go("home"),
        onBack: () => go("color")
      }),
      gallery: () => e(GalleryScreen, {
        items: gallery.items,
        onBack: () => go("home"),
        onPick: pickArt,
        onView: (item) => {
          gallery.view(item);
          go("view");
        }
      }),
      view: () => e(ViewScreen, {
        item: viewed,
        videoState,
        onBack: () => go("gallery"),
        onSave: () => saveImage(findArtwork(viewed.artId), viewed.fills),
        onSaveVideo: () => saveVideo(findArtwork(viewed.artId), viewed.fills),
        onRecolor: requestRecolor,
        onDelete: () => ask("delete")
      })
    };

    const dialogs = {
      settings: () => e(SettingsDialog, {
        settings,
        onChange: updateSettings,
        onClose: closeDialog,
        onGuide: () => ask("guide"),
        progressCount: Object.keys(progress).length,
        galleryCount: gallery.items.length,
        ownCount: own.arts.length,
        onResetProgress: () => ask("resetProgress"),
        onDeleteAllRecords: () => ask("deleteAll")
      }),
      own: () => e(OwnArtDialog, { art: dialog.art, onRename: renameOwnArt, onDelete: () => ask("deleteOwn", { art: dialog.art }), onClose: closeDialog }),
      guide: () => e(HowToModal, { art: todayArt, onClose: closeDialog })
    };
    const renderDialog = ({ kind }) => dialogs[kind] ? dialogs[kind]() : e(ConfirmDialog, { key: kind, danger: true, ...confirmations[kind], onCancel: closeDialog });

    return e("div", { ref: appRef, className: "app app--" + screen, "data-theme": THEME_ATTRIBUTES[settings.theme] || "warm", style: { "--fs": settings.fontScale } },
      screens[screen](),
      e("input", { ref: own.inputRef, type: "file", accept: "image/*", hidden: true, onChange: (event) => { if (own.takeFile(event.target)) go("make"); } }),
      toast && e("div", { className: "toast toast--" + screen, role: "status" }, toast),
      ["home", "gallery"].includes(screen) && e(BottomNav, { active: screen, galleryCount: gallery.items.length, onHome: () => go("home"), onGallery: () => go("gallery") }),
      dialog && renderDialog(dialog)
    );
  }

  // 내 도안을 먼저 읽어야 그 도안에 칠한 기록도 함께 열린다.
  OwnArt.load().then(() => ReactDOM.createRoot(document.getElementById("root")).render(e(App)));
})();
