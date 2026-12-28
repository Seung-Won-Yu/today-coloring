// 알람·케어 모드를 부른 바깥 앱과의 약속: 주소로 받는 값과 돌려보내는 메시지. 모양을 바꾸지 않는다.
(function() {
  const params = new URLSearchParams(window.location.search);

  // 바깥 앱이 주소에 적어 보낸 값. 메시지에 그대로 실어 돌려준다.
  function getHostContext() {
    return ["session_id", "content_id", "game_key"].reduce((context, key) => {
      const value = params.get(key);
      if (value) context[key] = value;
      return context;
    }, {});
  }

  function postHostMessage(type, payload) {
    const message = JSON.stringify({ type, payload });
    const bridge = window.ReactNativeWebView;
    if (bridge && typeof bridge.postMessage === "function") {
      bridge.postMessage(message);
      return true;
    }
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === "function") {
      window.parent.postMessage(message, "*");
      return true;
    }
    window.dispatchEvent(new CustomEvent("coloring:host-message", { detail: { type, payload } }));
    return false;
  }

  window.HostApp = { params, getHostContext, postHostMessage };
})();
