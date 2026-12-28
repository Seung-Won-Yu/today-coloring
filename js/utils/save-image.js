// 완성한 그림을 이미지로 만들고 기기에 저장한다.
(function() {
  async function renderArtwork(art, fills) {
    const page = await window.ArtworkAssets.loadPaintPage(art);
    const session = window.PaintEngine.createPaintSession(page);
    session.applyFills(fills);
    const canvas = document.createElement("canvas");
    canvas.width = page.width;
    canvas.height = page.height;
    canvas.getContext("2d").putImageData(new ImageData(session.pixels, page.width, page.height), 0, 0);
    return canvas;
  }

  // 갤러리·목록에 쓰는 작은 그림. Safari는 WebP로 내보내지 못해 큰 PNG를 주므로 JPEG로 바꾼다.
  function toPreviewDataUrl(source, width, quality) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(width, source.width);
    canvas.height = Math.round(canvas.width * source.height / source.width);
    const context = canvas.getContext("2d");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", quality);
    return webp.indexOf("data:image/webp") === 0 ? webp : canvas.toDataURL("image/jpeg", quality);
  }

  function getArtworkFileName(art) {
    return `${art.title}_완성.png`;
  }

  // 앱 안의 WebView에서는 저장을 앱에 맡긴다. 메시지 모양은 바깥 앱과의 약속이다.
  function postImageToNativeBridge(canvas, art) {
    const bridge = window.ReactNativeWebView;
    if (!bridge || typeof bridge.postMessage !== "function") return false;
    try {
      bridge.postMessage(JSON.stringify({
        type: "COLORING_SAVE_IMAGE",
        payload: {
          artId: art.id,
          title: art.title,
          fileName: getArtworkFileName(art),
          mimeType: "image/png",
          base64: canvas.toDataURL("image/png").split(",")[1] || ""
        }
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  function isAppleTouchDevice() {
    const { userAgent, platform, maxTouchPoints } = window.navigator;
    return /iPhone|iPad|iPod/.test(userAgent) || platform === "MacIntel" && maxTouchPoints > 1;
  }

  // 아이폰의 내려받기는 '파일' 앱으로 들어가 사진첩에서 찾을 수 없다. 공유 창을 열면 '이미지 저장'으로 바로 사진첩에 담긴다.
  async function shareFile(file) {
    if (!isAppleTouchDevice() || !window.navigator.canShare || !window.navigator.canShare({ files: [file] })) return null;
    try {
      await window.navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      return error && error.name === "AbortError" ? "cancelled" : null;
    }
  }

  function downloadFile(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    return "saved";
  }

  // 결과: "saved" 저장함 · "shared" 공유 창으로 내보냄 · "cancelled" 사용자가 닫음
  async function saveArtworkImage(art, fills) {
    const canvas = await renderArtwork(art, fills);
    if (postImageToNativeBridge(canvas, art)) return "saved";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("이미지를 만들지 못했습니다");
    const file = new File([blob], getArtworkFileName(art), { type: "image/png" });
    return await shareFile(file) || downloadFile(file);
  }

  window.SaveImage = { renderArtwork, toPreviewDataUrl, saveArtworkImage };
})();
