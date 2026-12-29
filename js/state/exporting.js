// 완성한 그림을 이미지나 영상으로 내보내기
(function() {
  // scene(화면과 화풍)이 바뀌면 만들어 둔 영상을 버린다.
  function useExport(flash, scene) {
    const [videoState, setVideoState] = React.useState("idle");
    const madeRef = React.useRef(null);
    // 장면이 바뀐 횟수. 만드는 사이에 바뀌었으면 그 영상은 지금 보는 그림이 아니다.
    const turnRef = React.useRef(0);
    React.useEffect(() => {
      turnRef.current++;
      madeRef.current = null;
      setVideoState("idle");
    }, [scene]);

    const saveWith = async (save) => {
      try {
        if (await save() === "saved") flash("이미지를 저장했어요");
      } catch (_) {
        flash("저장에 실패했어요");
      }
    };
    const saveImage = (art, fills, finish) => saveWith(() => window.SaveImage.saveArtworkImage(art, fills, finish));
    const saveSunlit = (art, draw) => saveWith(() => window.SaveImage.saveSunlitImage(draw(), art));

    // 영상은 만드는 데 몇 초가 걸린다. 아이폰의 공유 창은 누른 직후에만 열리므로, 다 만든 뒤 한 번 더 누르게 한다.
    const saveVideo = async (art, fills, finish) => {
      const { SaveImage } = window;
      const made = madeRef.current;
      if (made && made.fills === fills) {
        if (await SaveImage.shareFile(made.file) === null) SaveImage.downloadFile(made.file);
        return;
      }
      setVideoState("making");
      const turn = turnRef.current;
      const isCurrent = () => turn === turnRef.current;
      try {
        const file = await SaveImage.makeReplayVideo(art, fills, finish);
        if (SaveImage.canShareFile(file)) {
          if (!isCurrent()) return;
          madeRef.current = { fills, file };
          setVideoState("ready");
          return;
        }
        SaveImage.downloadFile(file);
        flash("영상을 저장했어요");
      } catch (_) {
        flash("영상을 만들지 못했어요");
      }
      if (isCurrent()) setVideoState("idle");
    };

    return { videoState, saveImage, saveSunlit, saveVideo };
  }

  window.Exporting = { useExport };
})();
