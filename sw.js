// 오프라인에서도 열리게 하는 서비스 워커.
// VERSION 과 SHELL_FILES 는 node scripts/stamp.mjs 가 채운다. 손으로 고치지 않는다.
const VERSION = '7c5c81fd';
const SHELL_FILES = [
  'assets/icons/apple-touch-icon.png',
  'assets/icons/favicon-64.png',
  'css/components/canvas-feedback.css',
  'css/components/dialogs.css',
  'css/foundation/base.css',
  'css/screens/artworks/base.css',
  'css/screens/coloring/base.css',
  'css/screens/completion/reward.css',
  'css/screens/guide/modal.css',
  'css/screens/lobby/landing.css',
  'css/screens/maker/base.css',
  'css/screens/single/base.css',
  'js/app.js',
  'js/data/artworks.js',
  'js/data/lineart.js',
  'js/data/modes.js',
  'js/data/palette.js',
  'js/screens/coloring.js',
  'js/screens/completion.js',
  'js/screens/gallery.js',
  'js/screens/home.js',
  'js/screens/lobby.js',
  'js/screens/maker.js',
  'js/screens/single.js',
  'js/single-app.js',
  'js/state/exporting.js',
  'js/state/gallery.js',
  'js/state/numbers.js',
  'js/state/own-arts.js',
  'js/state/painting.js',
  'js/ui/brush.js',
  'js/ui/canvas-art.js',
  'js/ui/color-tools.js',
  'js/ui/components.js',
  'js/ui/dialogs.js',
  'js/ui/method-dialog.js',
  'js/ui/pan-zoom.js',
  'js/ui/replay.js',
  'js/utils/assets.js',
  'js/utils/carry.js',
  'js/utils/color-guide.js',
  'js/utils/display.js',
  'js/utils/feel.js',
  'js/utils/host.js',
  'js/utils/navigation.js',
  'js/utils/own-art.js',
  'js/utils/paint-page.js',
  'js/utils/paint.js',
  'js/utils/progress.js',
  'js/utils/save-image.js',
  'js/utils/sketch.js',
  'js/utils/storage.js',
  'js/utils/texture.js',
  'js/utils/viewport.js',
  'js/vendor/react-dom.production.min.js',
  'js/vendor/react.production.min.js',
  'manifest.webmanifest'
];
const PAGES = ['./', './index.html', './single.html'];
const SHELL_CACHE = 'today-coloring-shell-v' + VERSION;
// 도안은 파일 주소에 버전이 붙어 있어 앱이 바뀌어도 다시 받지 않고 계속 쓴다.
const ART_CACHE = 'today-coloring-art';
const ART_PATHS = ['/assets/images/artworks/', '/assets/images/thumbs/', '/assets/images/thumbs-2x/', '/assets/images/lineart/', '/assets/images/covers/', '/assets/guides/', '/assets/fonts/', '/assets/regionmaps/', '/assets/linelayers/'];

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

  event.respondWith(caches.match(request).then(function(cached) {
    if (cached) return cached;
    return fetch(request).then(function(response) {
      const isArtwork = ART_PATHS.some(function(path) { return url.pathname.includes(path); });
      if (response.ok && isArtwork) event.waitUntil(storeArtwork(request, response.clone()).catch(function() {}));
      return response;
    });
  }));
});
