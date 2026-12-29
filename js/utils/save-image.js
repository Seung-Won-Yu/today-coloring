// 완성한 그림을 이미지로 만들고 기기에 저장한다.
(function() {
  // finish 는 완성작의 화풍. 칠한 그대로면 없다.
  const createSession = (page, finish) => finish ? window.Finish.createSession(page, finish) : window.PaintEngine.createPaintSession(page);

  function toCanvas(pixels, { width, height }) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);
    return canvas;
  }

  // 고른 빛의 지도. 고르지 않았으면 null
  async function loadLight(art, finish) {
    const light = finish && window.Relight.lightOf(art, finish);
    return light ? window.Relight.load(art, light) : null;
  }
  // 밑그림 명암. 깔지 않은 그림이면 null
  const loadShade = async (art, finish) => window.Relight.isShaded(art, finish) ? window.Relight.loadShade(art) : null;

  async function renderArtwork(art, fills, finish) {
    const [page, sheet, shade] = await Promise.all([window.ArtworkAssets.loadPaintPage(art), loadLight(art, finish), loadShade(art, finish)]);
    const session = createSession(page, finish);
    session.applyFills(fills);
    const canvas = toCanvas(sheet ? window.Relight.cast(sheet, session.pixels, page.width, page.height) : session.pixels, page);
    if (shade) window.Relight.shadeOver(canvas.getContext("2d"), shade, page.width, page.height);
    return canvas;
  }

  // 갤러리·목록에 쓰는 작은 그림. Safari는 WebP로 내보내지 못해 큰 PNG를 주므로 JPEG로 바꾼다.
  // shade 는 그 위에 곱할 밑그림 명암의 그림. 아직 오지 않았으면 빼고 만든다.
  function toPreviewDataUrl(source, width, quality, shade) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(width, source.width);
    canvas.height = Math.round(canvas.width * source.height / source.width);
    const context = canvas.getContext("2d");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if (shade && shade.complete && shade.naturalWidth > 0) window.Relight.shadeOver(context, shade, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", quality);
    return webp.indexOf("data:image/webp") === 0 ? webp : canvas.toDataURL("image/jpeg", quality);
  }

  // 내 도안의 이름에는 파일 이름에 쓸 수 없는 글자가 들어 있을 수 있다.
  function getFileTitle(art) {
    return art.title.replace(/[\\/:*?"<>|]/g, " ").trim() || "내 도안";
  }

  function getArtworkFileName(art) {
    return `${getFileTitle(art)}_완성.png`;
  }

  // 앱 안의 WebView에서는 저장을 앱에 맡긴다. 메시지 모양은 바깥 앱과의 약속이다.
  function postImageToNativeBridge(canvas, art, fileName) {
    const bridge = window.ReactNativeWebView;
    if (!bridge || typeof bridge.postMessage !== "function") return false;
    try {
      bridge.postMessage(JSON.stringify({
        type: "COLORING_SAVE_IMAGE",
        payload: {
          artId: art.id,
          title: art.title,
          fileName,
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
  function canShareFile(file) {
    return isAppleTouchDevice() && Boolean(window.navigator.canShare) && window.navigator.canShare({ files: [file] });
  }

  async function shareFile(file) {
    if (!canShareFile(file)) return null;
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
  const saveArtworkImage = async (art, fills, finish) => saveCanvas(await renderArtwork(art, fills, finish), art, getArtworkFileName(art));
  // 창에 걸어 빛에 비춘 그림 (sunlight.js)
  const saveSunlitImage = (canvas, art) => saveCanvas(canvas, art, `${getFileTitle(art)}_빛.png`);
  async function saveCanvas(canvas, art, fileName) {
    if (postImageToNativeBridge(canvas, art, fileName)) return "saved";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("이미지를 만들지 못했습니다");
    const file = new File([blob], fileName, { type: "image/png" });
    return await shareFile(file) || downloadFile(file);
  }

  // ── 칠한 과정을 짧은 영상으로 ──

  const VIDEO_SIZE = { width: 720, height: 964 };
  const VIDEO_HOLD = 1200;
  // 빛을 입힌 그림은 다 칠한 뒤에 빛이 서서히 바뀐다.
  const VIDEO_DAWN = 1600;
  const VIDEO_TYPES = ["video/mp4", "video/webm;codecs=vp9", "video/webm"];

  function findVideoType() {
    if (window.ReactNativeWebView || !window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    return VIDEO_TYPES.find((type) => window.MediaRecorder.isTypeSupported(type)) || null;
  }

  async function makeReplayVideo(art, fills, finish) {
    const type = findVideoType();
    const [page, sheet, shade] = await Promise.all([window.ArtworkAssets.loadPaintPage(art), loadLight(art, finish), loadShade(art, finish)]);
    const session = createSession(page, finish);
    const paper = toCanvas(session.pixels, page);
    const paperContext = paper.getContext("2d");
    const canvas = document.createElement("canvas");
    canvas.width = VIDEO_SIZE.width;
    canvas.height = VIDEO_SIZE.height;
    const context = canvas.getContext("2d");
    const draw = (count) => {
      session.applyFills(fills.slice(0, count));
      paperContext.putImageData(new ImageData(session.pixels, page.width, page.height), 0, 0);
      if (shade) window.Relight.shadeOver(paperContext, shade, page.width, page.height);
      context.drawImage(paper, 0, 0, canvas.width, canvas.height);
    };
    draw(0);
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6000000 });
    const chunks = [];
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = () => reject(new Error("영상을 만들지 못했습니다"));
    });
    const time = window.Replay.getReplayTime(fills.length);
    const start = performance.now() + 400;
    let drawn = 0;
    let lit = null;
    recorder.start();
    const timer = window.setInterval(() => {
      const passed = performance.now() - start;
      const count = window.Replay.getReplayCount(fills.length, passed / time);
      if (count !== drawn) draw(drawn = count);
      // 바뀐 것이 없어도 한 번씩 그려 멈춘 장면이 영상에 남게 한다.
      else context.drawImage(paper, 0, 0, canvas.width, canvas.height);
      if (sheet && drawn === fills.length) {
        if (!lit) lit = toCanvas(window.Relight.cast(sheet, session.pixels, page.width, page.height), page);
        context.globalAlpha = Math.max(0, Math.min(1, (passed - time) / VIDEO_DAWN));
        context.drawImage(lit, 0, 0, canvas.width, canvas.height);
        context.globalAlpha = 1;
      }
      if (passed > time + VIDEO_HOLD + (sheet ? VIDEO_DAWN : 0)) {
        window.clearInterval(timer);
        recorder.stop();
      }
    }, 33);
    await stopped;
    const plainType = type.split(";")[0];
    return new File(chunks, `${getFileTitle(art)}_과정.${plainType === "video/mp4" ? "mp4" : "webm"}`, { type: plainType });
  }

  window.SaveImage = { renderArtwork, toPreviewDataUrl, saveArtworkImage, saveSunlitImage, canSaveVideo: () => Boolean(findVideoType()), makeReplayVideo, canShareFile, shareFile, downloadFile };
})();
