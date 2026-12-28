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
      keep(art, fills) {
        const now = Date.now();
        const item = { id: "g" + now, artId: art.id, fills, date: now };
        const before = items.find((other) => other.artId === art.id && ProgressRules.isContinuation(other.fills, fills));
        const result = AppStorage.addGalleryItem(item, before && before.id);
        setItems(result.value);
        if (!result.saved) {
          flash(STORAGE_FULL_MESSAGE);
          return;
        }
        window.SaveImage.renderArtwork(art, fills).then((canvas) => {
          const snapshot = AppStorage.setGallerySnapshot(item.id, window.SaveImage.toPreviewDataUrl(canvas, PREVIEW.width, PREVIEW.quality));
          setItems(snapshot.value);
          if (snapshot.snapshotsTrimmed) flash("저장 공간 보호를 위해 오래된 미리보기를 줄였어요");
        }).catch(() => {});
      },
      isKept: (artId, fills) => items.some((item) => item.artId === artId && ProgressRules.sameFills(item.fills, fills)),
      // 보고 있던 작품을 지운다. 지웠으면 true
      removeViewed() {
        const result = AppStorage.removeGalleryItem(viewed.id);
        setItems(result.value);
        flash(result.saved ? "갤러리에서 삭제했어요" : "삭제하지 못했어요. 잠시 후 다시 시도해 주세요");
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
