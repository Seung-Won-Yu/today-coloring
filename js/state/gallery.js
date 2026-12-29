// 갤러리에 보관한 작품
(function() {
  const { AppStorage, ProgressRules, findArtwork } = window;
  const { STORAGE_FULL_MESSAGE } = window.Painting;
  const PREVIEW = { width: 320, quality: 0.74 };

  function useGallery(flash) {
    const [items, setItems] = React.useState(AppStorage.loadGallery);
    const [viewed, setViewed] = React.useState(null);
    const openedRef = React.useRef(null);
    openedRef.current = viewed;

    // 목록에 거는 작은 그림. 그리는 사이에 화풍이 또 바뀌었으면 버린다.
    const previewRef = React.useRef(0);
    const renderPreview = (art, { id, fills, finish }) => {
      const turn = ++previewRef.current;
      window.SaveImage.renderArtwork(art, fills, finish).then((canvas) => {
        if (turn !== previewRef.current) return;
        const snapshot = AppStorage.updateGalleryItem(id, { snapshotDataUrl: window.SaveImage.toPreviewDataUrl(canvas, PREVIEW.width, PREVIEW.quality) });
        setItems(snapshot.value);
        if (snapshot.snapshotsTrimmed) flash("저장 공간 보호를 위해 오래된 미리보기를 줄였어요");
      }).catch(() => {});
    };
    const isShaded = (finish) => Boolean(finish && finish.shade);
    const findKept = (artId, fills, shade) => items.find((item) => item.artId === artId && isShaded(item.finish) === Boolean(shade) && ProgressRules.sameFills(item.fills, fills));
    // 이 기록이 이어 칠한 것이면, 그 바탕이 된 작품
    const findOrigin = (artId, fills) => items.find((item) => item.artId === artId && ProgressRules.isContinuation(item.fills, fills));

    return {
      items,
      viewed,
      getViewedArtId: () => openedRef.current && openedRef.current.artId,
      hasViewed: () => Boolean(openedRef.current && findArtwork(openedRef.current.artId)),
      view(item) {
        openedRef.current = item;
        setViewed(item);
      },
      // 보관한 뒤 이어 칠한 그림이면 그 작품을 새 모습으로 바꾸고, 새로 칠한 그림이면 따로 보관한다.
      keep(art, fills, finish) {
        const now = Date.now();
        const item = { id: "g" + now, artId: art.id, fills, date: now, ...(finish ? { finish } : {}) };
        const before = findOrigin(art.id, fills);
        const result = AppStorage.addGalleryItem(item, before && before.id);
        setItems(result.value);
        if (!result.saved) {
          flash(STORAGE_FULL_MESSAGE);
          return;
        }
        renderPreview(art, item);
      },
      findKept,
      findOrigin,
      // 담아 둔 작품의 화풍을 바꾼다. 칠한 기록은 그대로다.
      changeFinish(item, finish) {
        const next = { ...item, finish: finish || undefined, snapshotDataUrl: undefined };
        const result = AppStorage.updateGalleryItem(item.id, { finish: next.finish, snapshotDataUrl: undefined });
        setItems(result.value);
        if (openedRef.current && openedRef.current.id === item.id) setViewed(next);
        if (result.saved) renderPreview(findArtwork(item.artId), next);
        else flash(STORAGE_FULL_MESSAGE);
      },
      // 보고 있던 작품을 지운다. 지웠으면 true
      removeViewed() {
        const result = AppStorage.removeGalleryItem(viewed.id);
        setItems(result.value);
        flash(result.saved ? "작품을 삭제했어요" : "삭제하지 못했어요. 잠시 후 다시 시도해 주세요");
        return result.saved;
      },
      forgetArtwork: (artId) => setItems(AppStorage.forgetArtwork(artId)),
      reload: () => setItems(AppStorage.loadGallery()),
      clear() {
        AppStorage.clearGallery();
        setItems([]);
        setViewed(null);
      }
    };
  }

  window.GalleryState = { useGallery };
})();
