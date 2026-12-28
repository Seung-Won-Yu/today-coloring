// 전체 화면과 세로 고정. 지원하지 않거나 거절되면 조용히 넘어간다.
(function() {
  function matches(query) {
    return typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  }

  function isInstalledApp() {
    return Boolean(window.navigator.standalone) || matches("(display-mode: fullscreen)") || matches("(display-mode: standalone)");
  }

  async function lockPortrait() {
    const orientation = window.screen && window.screen.orientation;
    if (!orientation || !orientation.lock) return;
    const isPhone = Math.min(window.innerWidth, window.innerHeight) < 768;
    try {
      if (isPhone) await orientation.lock("portrait");
      else orientation.unlock();
    } catch (_) {
    }
  }

  // 휴대폰·태블릿에서만 전체 화면으로 바꾼다. PC에서는 창 크기를 사용자가 정한다.
  async function enterAppDisplay() {
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (matches("(pointer: coarse)") && !isInstalledApp() && !document.fullscreenElement && request) {
      try {
        await request.call(root);
      } catch (_) {
      }
    }
    await lockPortrait();
  }

  window.AppDisplay = { enterAppDisplay };
})();
