// 오프라인에서도 열리게 하는 서비스 워커.
// VERSION 과 SHELL_FILES 는 node scripts/stamp.mjs 가 채운다. 손으로 고치지 않는다.
const VERSION = '23d727f2';
const SHELL_FILES = [
  'assets/icons/apple-touch-icon.png',
  'assets/icons/favicon-64.png',
  'css/components/canvas-feedback.css',
  'css/components/dialogs.css',
  'css/foundation/base.css',
  'css/screens/artworks/base.css',
  'css/screens/coloring/base.css',
  'css/screens/completion/reward.css',
  'css/screens/maker/base.css',
  'css/screens/single/base.css',
  'js/app.js',
  'js/data/artworks.js',
  'js/data/cover-tones.js',
  'js/data/face-model.js',
  'js/data/lineart.js',
  'js/data/modes.js',
  'js/data/palette.js',
  'js/screens/coloring.js',
  'js/screens/completion.js',
  'js/screens/gallery.js',
  'js/screens/home.js',
  'js/screens/maker-endless.js',
  'js/screens/maker-faces.js',
  'js/screens/maker-photo.js',
  'js/screens/maker.js',
  'js/screens/single.js',
  'js/single-app.js',
  'js/state/exporting.js',
  'js/state/gallery.js',
  'js/state/numbers.js',
  'js/state/own-arts.js',
  'js/state/painting.js',
  'js/state/toolbox.js',
  'js/ui/brush.js',
  'js/ui/canvas-art.js',
  'js/ui/color-picker.js',
  'js/ui/components.js',
  'js/ui/dialogs.js',
  'js/ui/endless-view.js',
  'js/ui/finish-picker.js',
  'js/ui/hand.js',
  'js/ui/pan-zoom.js',
  'js/ui/replay.js',
  'js/ui/shine.js',
  'js/ui/tool-panel.js',
  'js/utils/assets.js',
  'js/utils/backup.js',
  'js/utils/carry.js',
  'js/utils/color-guide.js',
  'js/utils/display.js',
  'js/utils/endless-worker.mjs',
  'js/utils/endless.mjs',
  'js/utils/face-finder.js',
  'js/utils/faces.js',
  'js/utils/features.js',
  'js/utils/feel.js',
  'js/utils/finish.js',
  'js/utils/glass-cuts.js',
  'js/utils/host.js',
  'js/utils/ink.js',
  'js/utils/late.js',
  'js/utils/materials.js',
  'js/utils/mouth.js',
  'js/utils/navigation.js',
  'js/utils/own-art.js',
  'js/utils/paint-page.js',
  'js/utils/paint.js',
  'js/utils/painterly.js',
  'js/utils/pen.js',
  'js/utils/photo-art.js',
  'js/utils/progress.js',
  'js/utils/regions.js',
  'js/utils/relight.js',
  'js/utils/save-image.js',
  'js/utils/sketch.js',
  'js/utils/storage.js',
  'js/utils/stroke.js',
  'js/utils/symmetry.js',
  'js/utils/texture.js',
  'js/utils/tracing.js',
  'js/utils/viewport.js',
  'js/vendor/react-dom.production.min.js',
  'js/vendor/react.production.min.js',
  'manifest.webmanifest',
  'scripts/lineart/guide.mjs',
  'scripts/lineart/ink.mjs',
  'scripts/lineart/kit.mjs',
  'scripts/lineart/mandala.mjs',
  'scripts/lineart/tones.mjs'
];
const PAGES = ['./', './index.html', './single.html'];
const SHELL_CACHE = 'today-coloring-shell-v' + VERSION;
// 도안은 파일 주소에 버전이 붙어 있어 앱이 바뀌어도 다시 받지 않고 계속 쓴다.
// 이름 끝의 번호를 올리면 쓰던 기기에 쌓인 옛 그림 파일이 모두 지워진다. 칠한 기록과 작품은 여기에 없다.
const ART_CACHE = 'today-coloring-art-v2';
const ART_PATHS = ['/assets/images/artworks/', '/assets/images/thumbs/', '/assets/images/thumbs-2x/', '/assets/images/lineart/', '/assets/images/covers/', '/assets/lights/', '/assets/guides/', '/assets/fonts/', '/assets/regionmaps/', '/assets/linelayers/'];

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL_CACHE).then(function(cache) {
    return cache.addAll(
      PAGES.map(function(page) { return new Request(page, { cache: 'reload' }); })
        .concat(SHELL_FILES.map(function(file) { return file + '?v=' + VERSION; }))
    );
  }));
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(key) {
        return key.startsWith('today-coloring-') && key !== SHELL_CACHE && key !== ART_CACHE;
      }).map(function(key) { return caches.delete(key); }));
    }).then(function() { return self.clients.claim(); })
  );
});

// 도안이 새 버전으로 바뀌면 같은 파일의 옛 버전은 지운다.
function storeArtwork(request, response) {
  return caches.open(ART_CACHE).then(function(cache) {
    return cache.delete(request, { ignoreSearch: true }).then(function() { return cache.put(request, response); });
  });
}

self.addEventListener('fetch', function(event) {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(function() {
      return caches.match(url.pathname.endsWith('/single.html') ? './single.html' : './index.html');
    }));
    return;
  }

  // 모듈끼리 부르는 주소에는 버전이 없다. 저장해 둔 것이 옛 파일일 수 있어 먼저 받아 보고, 인터넷이 없을 때만 저장한 것을 쓴다.
  if (/\.m?js$/.test(url.pathname) && !url.searchParams.has('v')) {
    event.respondWith(fetch(request).catch(function() { return caches.match(request, { ignoreSearch: true }); }));
    return;
  }

  event.respondWith(caches.match(request).then(function(cached) {
    if (cached) return cached;
    return fetch(request).then(function(response) {
      const isArtwork = ART_PATHS.some(function(path) { return url.pathname.includes(path); });
      if (response.ok && isArtwork) event.waitUntil(storeArtwork(request, response.clone()).catch(function() {}));
      return response;
    });
  }));
});
