// 지금 칠하는 그림과 도안마다 칠한 기록. 칠하는 대로 저장한다.
(function() {
  const { AppStorage, findArtwork } = window;
  const SAVE_DELAY = 220;
  const EMPTY_PAINT = { fills: [], undoDepth: 0, shade: false };
  const STORAGE_FULL_MESSAGE = "저장 공간이 부족해요. 오래된 작품을 삭제해 주세요";

  function usePainting(flash) {
    const [artId, setArtId] = React.useState(null);
    const [paint, setPaint] = React.useState(EMPTY_PAINT);
    const [progress, setProgress] = React.useState(AppStorage.loadProgress);
    const artApiRef = React.useRef(null);
    const pendingRef = React.useRef(null);
    const timerRef = React.useRef(null);
    // 화면이 다시 그려지기 전에도 읽어야 하는 값
    const shownRef = React.useRef(null);
    shownRef.current = { artId, paint };
    const openedIdRef = React.useRef(null);
    openedIdRef.current = artId;

    const apply = (result) => {
      setProgress(result.value);
      if (!result.saved) flash(STORAGE_FULL_MESSAGE);
    };
    const flush = () => {
      window.clearTimeout(timerRef.current);
      const pending = pendingRef.current;
      if (!pending) return;
      pendingRef.current = null;
      const percent = artApiRef.current ? artApiRef.current.getProgress().percent : undefined;
      apply(AppStorage.saveProgressEntry(pending.artId, { ...pending.paint, percent }));
    };

    return {
      artId,
      art: findArtwork(artId),
      paint,
      progress,
      artApiRef,
      getArtId: () => openedIdRef.current,
      hasArt: () => Boolean(findArtwork(openedIdRef.current)),
      // 저장된 기록이 있으면 이어서, 없으면 빈 도안으로 연다. shade 는 빈 도안에 밑그림 명암을 깔지
      open(id, { next = progress[id], shade = false } = {}) {
        openedIdRef.current = id;
        setArtId(id);
        setPaint(next ? { fills: next.fills, undoDepth: next.undoDepth, shade: Boolean(next.shade) } : { ...EMPTY_PAINT, shade });
      },
      change(next) {
        setPaint(next);
        pendingRef.current = { artId, paint: next };
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(flush, SAVE_DELAY);
      },
      // 색칠 화면을 떠나기 직전: 마지막 한 칸까지 저장하고 목록에 쓸 작은 그림을 만들어 둔다.
      leave() {
        flush();
        const { artId: id, paint: { fills, shade } } = shownRef.current;
        if (artApiRef.current && fills.length > 0) {
          AppStorage.saveThumb(id, fills, artApiRef.current.createThumb(), shade);
          AppStorage.keepSafe();
        }
      },
      // 갤러리 그림으로 바꿔 칠하기 시작한다.
      replaceRecord(id, record) {
        apply(AppStorage.saveProgressEntry(id, { ...record, percent: undefined }));
      },
      reload: () => setProgress(AppStorage.loadProgress()),
      clear() {
        AppStorage.clearProgress();
        setProgress({});
      },
      close() {
        setArtId(null);
        setPaint(EMPTY_PAINT);
      }
    };
  }

  window.Painting = { usePainting, STORAGE_FULL_MESSAGE };
})();
