// 그림 파일을 불러와 색칠 엔진이 쓰는 형태(page)로 바꾼다.
(function() {
  // page 하나가 7MB에서, 화풍까지 다 입혀 보면 40MB까지 커진다. 방금 본 도안만 들고 있는다.
  const PAGE_CACHE_LIMIT = 2;
  const pages = new Map();

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      // 지금 펼치려는 도안이다. 목록의 표지보다 먼저 받는다.
      image.fetchPriority = "high";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("이미지를 불러오지 못했습니다: " + src));
      image.src = src;
    });
  }

  // 선 도안은 그림 한 장이 전부다. 어느 화면에서나 같은 크기로 그려야 저장한 자리가 맞는다.
  async function readPage(art) {
    const { width, height } = window.LINE_ART_SIZE;
    const image = await loadImage(art.src);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const { createPaintPage, readLineArt, readOwnArt } = window.PaintPage;
    const page = createPaintPage((art.isOwn && !art.isEndless ? readOwnArt : readLineArt)(context.getImageData(0, 0, width, height).data, width, height));
    // 크기를 키워도 흐려지지 않는 원본 선. 확대했을 때 쓴다.
    if (!art.isOwn || art.isVector) page.lines = image;
    return page;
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
