// 그림 파일을 불러와 색칠 엔진이 쓰는 형태(page)로 바꾼다.
(function() {
  // page 하나가 약 8MB라서, 방금 본 도안만 들고 있는다.
  const PAGE_CACHE_LIMIT = 2;
  const pages = new Map();

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("이미지를 불러오지 못했습니다: " + src));
      image.src = src;
    });
  }

  function readPixels(image) {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height).data;
  }

  async function readPage(art) {
    const [base, line, region] = await Promise.all([art.src, art.lineLayerSrc, art.regionMapSrc].map(loadImage));
    const { width, height } = base;
    if ([line, region].some((image) => image.width !== width || image.height !== height)) throw new Error("도안 파일의 크기가 서로 다릅니다: " + art.id);
    return window.PaintEngine.createPaintPage({
      width,
      height,
      base: readPixels(base),
      lineAlpha: window.PaintEngine.decodeLineAlpha(readPixels(line)),
      labels: window.PaintEngine.decodeLabels(readPixels(region))
    });
  }

  function loadPaintPage(art) {
    let promise = pages.get(art.id);
    pages.delete(art.id);
    if (!promise) {
      promise = readPage(art);
      promise.catch(() => { if (pages.get(art.id) === promise) pages.delete(art.id); });
    }
    pages.set(art.id, promise);
    if (pages.size > PAGE_CACHE_LIMIT) pages.delete(pages.keys().next().value);
    return promise;
  }

  window.ArtworkAssets = { loadPaintPage };
})();
