// 표준 모드. 화면을 오가는 길과 창을 맡는다. 칠한 기록, 갤러리, 내 도안, 내보내기는 js/state/ 에 있다.
(function() {
  const e = React.createElement;
  const { Icon, useToast, useWall } = window.UIComponents;
  const { ConfirmDialog, OwnArtDialog, SettingsDialog } = window.Dialogs;
  // 색칠, 완성, 끝없는 도안, 내 작품 화면은 첫 화면 뒤에 온다(js/utils/late.js). 그래서 여기서 미리 꺼내지 않고 그릴 때 꺼낸다.
  const { AppStorage, HomeScreen, Late, OwnArt, ProgressRules, findArtwork } = window;
  const { enterAppDisplay } = window.AppDisplay;

  const FIRST_TAB = window.CATEGORIES[0];
  // 첫 장면에 크게 거는 오늘의 그림. 옆으로 넓게 찍어 둔 장면이 날마다 차례로 걸린다.
  const TODAY_ARTWORKS = window.FRONT_IDS.map(findArtwork);
  const ROOT_SCREEN = "home";
  const NAV_ITEMS = [{ id: "home", name: "그림", icon: "grid" }, { id: "make", name: "끝없는 도안", icon: "endless" }, { id: "gallery", name: "내 작품", icon: "frame" }];

  function Nav({ active, onGo }) {
    return e("nav", { className: "nav", "aria-label": "메뉴" }, NAV_ITEMS.map(({ id, name, icon }) => e("button", {
      key: id,
      type: "button",
      className: "nav__item" + (active === id ? " nav__item--on" : ""),
      "aria-current": active === id ? "page" : undefined,
      onClick: () => onGo(id)
    }, e(Icon, { name: icon, size: 23 }), name)));
  }

  // 색칠, 완성, 끝없는 도안, 내 작품의 파일이 아직이면 온 뒤에 한다. 오래 걸리면 누른 것이 먹혔다는 것부터 알린다.
  function whenLoaded(flash, run, onFail = () => {}) {
    const waiting = window.setTimeout(() => flash("여는 중이에요"), 200);
    const stopWaiting = (then) => () => { window.clearTimeout(waiting); then(); };
    Late.whenReady(stopWaiting(run), stopWaiting(() => {
      flash("불러오지 못했어요. 인터넷 연결을 확인해 주세요");
      onFail();
    }));
  }

  function useSettings() {
    const [settings, setSettings] = React.useState(AppStorage.loadSettings);
    // 한 번의 손짓에서 여러 값이 잇달아 바뀌기도 하므로 화면이 다시 그려지기 전의 값도 이어받는다.
    const latestRef = React.useRef(settings);
    const update = (patch) => {
      latestRef.current = AppStorage.createSettings({ ...latestRef.current, ...patch });
      AppStorage.saveSettings(latestRef.current);
      setSettings(latestRef.current);
    };
    return [settings, update];
  }

  // 목록은 보던 자리로 돌아온다.
  function useHomeScroll(appRef, screen) {
    const topRef = React.useRef(0);
    React.useLayoutEffect(() => {
      if (screen !== "home") return undefined;
      const scroller = appRef.current.querySelector(".home");
      scroller.scrollTop = topRef.current;
      const remember = () => { topRef.current = scroller.scrollTop; };
      scroller.addEventListener("scroll", remember, { passive: true });
      return () => scroller.removeEventListener("scroll", remember);
    }, [screen]);
  }

  function App() {
    const appRef = React.useRef(null);
    const navRef = React.useRef(null);
    const [toast, flash] = useToast();
    const [settings, updateSettings] = useSettings();
    const painting = window.Painting.usePainting(flash);
    const gallery = window.GalleryState.useGallery(flash);
    // 완성 화면에서 고른 화풍. 아직 내 작품에 담지 않은 그림의 것이고, 담은 뒤에는 작품과 함께 저장된다.
    const [draftLook, setDraftLook] = React.useState(null);
    const [measured, setMeasured] = React.useState(null);
    // 빛에 비추는 그림 { art, fills, finish }. from 은 돌아갈 화면
    const [sunlit, setSunlit] = React.useState(null);
    const reloadRecords = () => {
      painting.reload();
      gallery.reload();
    };
    const own = window.OwnArtState.useOwnArts(flash, reloadRecords);
    const [tab, setTab] = React.useState(FIRST_TAB);
    const [level, setLevel] = React.useState("all");
    const [screen, setScreen] = React.useState(ROOT_SCREEN);
    // 열려 있는 창 하나: { kind: "settings" | "own" } 또는 확인을 묻는 창(confirmations 의 이름)
    const [dialog, setDialog] = React.useState(null);
    useHomeScroll(appRef, screen);
    useWall(appRef, [screen, painting.artId, gallery.viewed]);

    const { art, paint, progress } = painting;
    const { viewed } = gallery;
    // 완성 화면의 그림을 이미 담아 두었으면 그 작품
    const kept = screen === "done" && art ? gallery.findKept(art.id, paint.fills, paint.shade) : null;
    const shownFinish = screen === "view" ? viewed && viewed.finish : kept ? kept.finish : draftLook && draftLook.finish;
    const { videoState, saveImage, saveSunlit, saveVideo } = window.Exporting.useExport(flash, [screen, window.Finish.keyOf(shownFinish), shownFinish && shownFinish.light, shownFinish && shownFinish.shade].join());
    const resumeArts = ProgressRules.listResumeIds(progress, gallery.items).map(findArtwork);
    const usedIds = [...Object.keys(progress), ...gallery.items.map((item) => item.artId)];
    // 앱을 켜 둔 동안에는 바꾸지 않는다. 자정이 지나도 보던 그림이 그 자리에 있다.
    const todayArt = React.useMemo(() => ProgressRules.pickTodayArtwork(TODAY_ARTWORKS, new Date()), []);
    const go = (next) => whenLoaded(flash, () => navRef.current.go(next));
    const ask = (kind, detail) => setDialog({ kind, ...detail });
    const closeDialog = () => setDialog(null);

    // 화면 이동 처리기는 처음 한 번만 만들므로, 최신 상태는 여기서 읽는다.
    const latestRef = React.useRef({});
    latestRef.current = { painting, gallery, own, screen, settings, sunlit };
    // 끝없는 도안에서 방금 뽑아, 아직 한 번도 칠하지 않은 도안
    const untouchedRef = React.useRef(null);
    if (art && art.id === untouchedRef.current && paint.fills.length > 0) untouchedRef.current = null;
    React.useEffect(() => {
      const leaveColoring = () => latestRef.current.painting.leave();
      // 방금 뽑은 끝없는 도안을 펴 보기만 하고 나오면 내 도안에 남기지 않는다. 화면이 다 바뀐 뒤에 거두고, 그 전에 다시 열면 그만둔다.
      let dropping = 0;
      const dropBlank = (next) => {
        window.clearTimeout(dropping);
        const id = untouchedRef.current;
        if (!id || ["color", "done"].includes(next)) return;
        dropping = window.setTimeout(() => {
          if (untouchedRef.current !== id || latestRef.current.screen === "color") return;
          untouchedRef.current = null;
          latestRef.current.own.remove(id).catch(() => {});
        }, 1000);
      };
      const canShow = {
        view: () => latestRef.current.gallery.hasViewed(),
        color: () => latestRef.current.painting.hasArt(),
        done: () => latestRef.current.painting.hasArt(),
        sunlight: () => Boolean(latestRef.current.sunlit)
      };
      const carry = window.Carry.createCarry(() => appRef.current);
      // 색칠, 완성, 작품 보기에는 그림이 한 장 걸려 있다. 그리로 가거나 거기서 떠날 때 그 그림을 이어 준다.
      const findPicture = (name) => ["color", "done"].includes(name) ? latestRef.current.painting.getArtId() : name === "view" ? latestRef.current.gallery.getViewedArtId() : null;
      const show = (next) => {
        leaveColoring();
        dropBlank(next);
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
      };
      let moves = 0;
      const nav = window.ScreenHistory.createScreenHistory({
        root: ROOT_SCREEN,
        canShow: (next) => !canShow[next] || canShow[next](),
        // 새로 고친 직후 뒤로 가면 그 화면의 파일이 아직일 수 있다. 기다리는 사이에 또 옮겼으면 그만두고, 끝내 못 받으면 첫 화면으로 돌아간다.
        onChange: (next) => {
          const move = ++moves;
          const ifCurrent = (then) => () => { if (move === moves) then(); };
          if (next === ROOT_SCREEN) show(next);
          else whenLoaded(flash, ifCurrent(() => show(next)), ifCurrent(() => nav.go(ROOT_SCREEN)));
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

    const pickArt = (id) => {
      enterAppDisplay();
      painting.open(id, { shade: settings.shade && findArtwork(id).hasShade });
      go("color");
    };
    // 아직 손대지 않은 도안에서 하나를 뽑는다.
    const pickAnyArt = () => {
      const pool = window.ARTWORKS;
      const fresh = pool.filter((item) => !usedIds.includes(item.id));
      const list = fresh.length > 0 ? fresh : pool;
      pickArt(list[Math.floor(Math.random() * list.length)].id);
    };
    const finish = () => {
      if (window.PaintEngine.countPaint(paint.fills) === 0) flash("한 칸 이상 색칠한 뒤 완성할 수 있어요");
      else {
        const origin = gallery.findOrigin(art.id, paint.fills);
        const originId = origin && origin.id;
        // 더 칠하고 돌아와도 고른 화풍을 지킨다. 담아 둔 작품을 이어 칠했으면 그 작품의 화풍에서 시작한다.
        const isSameDraft = draftLook && draftLook.artId === art.id && draftLook.originId === originId;
        setDraftLook({ artId: art.id, originId, finish: window.Finish.withShade(isSameDraft ? draftLook.finish : origin && origin.finish, paint.shade) });
        // 저장된 값은 한 칸 더 칠하기 전까지 비어 있을 수 있어, 지금 종이에서 잰다.
        setMeasured(painting.artApiRef.current && { fills: paint.fills, percent: painting.artApiRef.current.getProgress().percent });
        go("done");
      }
    };

    const openSunlight = (picture) => {
      setSunlit({ ...picture, from: screen });
      go("sunlight");
    };

    // ── 내 도안 ──

    // 끝없는 도안에서 고른 무늬를 내 도안에 담고 바로 칠하러 간다.
    const pickPattern = async (made) => {
      const { id } = await own.add(made);
      // 저장하는 사이 다른 화면으로 갔으면 끌고 오지 않는다.
      if (latestRef.current.screen !== "make") {
        own.remove(id).catch(() => {});
        return;
      }
      painting.open(id);
      untouchedRef.current = id;
      go("color");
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
      const { artId, fills, finish: look } = viewed;
      const next = { fills, undoDepth: 0, shade: Boolean(look && look.shade) };
      painting.replaceRecord(artId, next);
      painting.open(artId, { next });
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

    // ── 파일로 옮기기 ──

    const saveBackup = () => whenLoaded(flash, async () => {
      try {
        const { file, isWhole } = await window.Backup.createFile();
        const isDownloaded = await window.SaveImage.shareFile(file) === null;
        if (isDownloaded) window.SaveImage.downloadFile(file);
        if (!isWhole) flash("내 도안은 읽지 못해 빼고 담았어요");
        else if (isDownloaded) flash("파일로 저장했어요");
      } catch (_) {
        flash("파일을 만들지 못했어요");
      }
    });
    const sayRestored = ({ added, parted, saved }) => {
      if (!saved) return "저장 공간이 부족해 다 불러오지 못했어요";
      if (parted > 0) return `그림 ${added}장을 불러왔어요. 칠하던 도안과 겹친 ${parted}장은 내 작품에 있어요`;
      return added > 0 ? `그림 ${added}장을 불러왔어요` : "새로 더할 그림이 없어요";
    };
    const restoreBackup = (file) => {
      closeDialog();
      whenLoaded(flash, async () => {
        try {
          const restored = await window.Backup.restore(file);
          reloadRecords();
          flash(sayRestored(restored));
        } catch (_) {
          flash("오늘의 색칠에서 내보낸 파일이 아니에요");
        }
      });
    };

    // ── 기록 지우기 ──

    const resetProgress = () => {
      painting.clear();
      closeDialog();
      flash("색칠 기록을 초기화했어요");
    };
    const deleteAllRecords = () => {
      painting.clear();
      painting.close();
      gallery.clear();
      closeDialog();
      own.clear().then(() => flash("기록을 모두 삭제했어요")).catch(() => flash("내 도안은 삭제하지 못했어요. 잠시 후 다시 시도해 주세요"));
    };

    const confirmations = {
      delete: { title: "이 작품을 삭제할까요?", message: "삭제한 완성작은 다시 복구할 수 없어요.", confirmLabel: "삭제", onConfirm: deleteViewed },
      resetProgress: { title: "색칠 기록을 초기화할까요?", message: "모든 도안의 색칠 진행 기록만 지워져요. 완성해서 담아 둔 작품은 그대로 남아요.", confirmLabel: "초기화", onConfirm: resetProgress },
      deleteAll: { title: "모든 기록을 삭제할까요?", message: "칠하던 그림과 완성작, 내 도안이 모두 지워져요. 되돌릴 수 없어요.", confirmLabel: "전체 삭제", onConfirm: deleteAllRecords },
      deleteOwn: { title: "이 도안을 삭제할까요?", message: "이 도안에 칠한 기록과 완성작도 함께 지워져요. 되돌릴 수 없어요.", confirmLabel: "삭제", onConfirm: deleteOwnArt },
      recolor: { title: "칠하던 그림이 있어요", message: "완성작에서 다시 시작하면 이 도안에 지금 칠하던 내용은 사라져요.", confirmLabel: "완성작에서", cancelLabel: "취소", onConfirm: recolor }
    };

    // 열어 둔 도안이 다른 탭에서 지워졌으면 첫 화면을 보여 준다.
    const shown = ["color", "done"].includes(screen) && !art ? ROOT_SCREEN : screen;
    const screens = {
      home: () => e(HomeScreen, {
        todayArt,
        resumeArts,
        ownArts: own.arts,
        progress,
        tab,
        level,
        onTab: setTab,
        onLevel: setLevel,
        onPick: pickArt,
        onPickAny: pickAnyArt,
        onEndless: () => go("make"),
        onManage: (item) => ask("own", { art: item }),
        onSettings: () => ask("settings")
      }),
      make: () => e(window.EndlessScreen, {
        onSave: pickPattern,
        onFail: () => flash("무늬를 불러오지 못했어요. 인터넷 연결을 확인해 주세요")
      }),
      color: () => e(window.ColoringScreen, {
        key: art.id,
        art,
        paint,
        onPaintChange: painting.change,
        onExit: () => go("home"),
        onFinish: finish,
        settings,
        onSettings: updateSettings,
        apiRef: painting.artApiRef
      }),
      done: () => e(window.CompletionScreen, {
        art,
        fills: paint.fills,
        finish: shownFinish,
        onFinishChange: (next) => {
          if (kept) gallery.changeFinish(kept, next);
          else setDraftLook({ ...draftLook, finish: next });
        },
        percent: measured && measured.fills === paint.fills ? measured.percent : progress[art.id]?.percent,
        saved: Boolean(kept),
        calm: !settings.paintFeedback,
        videoState,
        onSunlight: () => openSunlight({ art, fills: paint.fills, finish: shownFinish }),
        onSave: () => saveImage(art, paint.fills, shownFinish),
        onSaveVideo: () => saveVideo(art, paint.fills, shownFinish),
        onKeep: () => gallery.keep(art, paint.fills, shownFinish),
        onNew: () => go("home"),
        onBack: () => go("color"),
        onGallery: () => go("gallery")
      }),
      gallery: () => e(window.GalleryScreens.GalleryScreen, {
        items: gallery.items,
        resumeArts,
        progress,
        onBack: () => go("home"),
        onKeepSafe: () => ask("settings"),
        onPick: pickArt,
        onView: (item) => {
          gallery.view(item);
          go("view");
        }
      }),
      view: () => e(window.GalleryScreens.ViewScreen, {
        item: viewed,
        videoState,
        onFinishChange: (next) => gallery.changeFinish(viewed, next),
        onSunlight: () => openSunlight({ art: findArtwork(viewed.artId), fills: viewed.fills, finish: viewed.finish }),
        onBack: () => go("gallery"),
        onSave: () => saveImage(findArtwork(viewed.artId), viewed.fills, viewed.finish),
        onSaveVideo: () => saveVideo(findArtwork(viewed.artId), viewed.fills, viewed.finish),
        onRecolor: requestRecolor,
        onDelete: () => ask("delete")
      }),
      sunlight: () => e(window.SunlightScreen, {
        ...sunlit,
        onBack: () => go(sunlit.from),
        onSave: (draw) => saveSunlit(sunlit.art, draw),
        onFail: () => {
          flash("이 기기에서는 빛에 비추지 못해요");
          go(sunlit.from);
        }
      })
    };

    const dialogs = {
      settings: () => e(SettingsDialog, {
        settings,
        onChange: updateSettings,
        onClose: closeDialog,
        progressCount: Object.keys(progress).length,
        galleryCount: gallery.items.length,
        ownCount: own.arts.length,
        onSaveBackup: () => Late.whenReady(saveBackup),
        onRestoreBackup: (picked) => Late.whenReady(() => restoreBackup(picked)),
        onResetProgress: () => ask("resetProgress"),
        onDeleteAllRecords: () => ask("deleteAll")
      }),
      own: () => e(OwnArtDialog, { art: dialog.art, onRename: renameOwnArt, onDelete: () => ask("deleteOwn", { art: dialog.art }), onClose: closeDialog })
    };
    const renderDialog = ({ kind }) => dialogs[kind] ? dialogs[kind]() : e(ConfirmDialog, { key: kind, danger: true, ...confirmations[kind], onCancel: closeDialog });

    return e("div", { ref: appRef, className: "app app--" + screen },
      screens[shown](),
      toast && e("div", { className: "toast toast--" + screen, role: "status" }, toast),
      NAV_ITEMS.some(({ id }) => id === screen) && e(Nav, { active: screen, onGo: go }),
      dialog && renderDialog(dialog)
    );
  }

  // 내 도안을 먼저 읽어야 그 도안에 칠한 기록도 함께 열린다.
  OwnArt.load().then(() => {
    ReactDOM.createRoot(document.getElementById("root")).render(e(App));
    AppStorage.clearLeftovers();
    requestAnimationFrame(() => window.setTimeout(Late.loadAfterImages, 0));
  });
})();
