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

  // ── 앱으로 두기 ──

  // 크롬과 엣지는 설치할 수 있을 때 알려 준다. 그 알림을 쥐고 있다가 설정에서 누르면 설치 창을 연다.
  let offer = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event;
  });
  window.addEventListener("appinstalled", () => { offer = null; });

  const canInstall = () => Boolean(offer);
  function install() {
    if (!offer) return;
    offer.prompt();
    offer = null;
  }

  // 아이폰과 아이패드의 사파리에서 연 것인지. 이 값은 그 브라우저에만 있고, 홈 화면에서 열었으면 true 다.
  // 사파리는 이레 동안 쓰지 않은 사이트의 저장소를 비운다. 홈 화면에 둔 앱은 비우지 않는다.
  const isForgetful = () => window.navigator.standalone === false;

  window.AppDisplay = { enterAppDisplay, canInstall, install, isForgetful };
})();
