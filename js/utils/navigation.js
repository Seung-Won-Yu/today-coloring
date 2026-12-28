// 화면 이동을 브라우저 뒤로 가기와 맞춘다. 휴대폰 뒤로 가기가 앱을 닫지 않고 앞 화면으로 돌아가게 한다.
(function() {
  function createScreenHistory({ root, onChange, target = window }) {
    let stack = [root];
    // 되돌아가는 중에 버튼을 한 번 더 눌러 두 화면을 건너뛰지 않게 한다.
    let isReturning = false;
    const { history } = target;
    const readStack = (state) => state && Array.isArray(state.screens) && state.screens[0] === root ? state.screens : [root];
    const handlePopState = (event) => {
      isReturning = false;
      stack = readStack(event.state);
      onChange(stack[stack.length - 1]);
    };
    history.replaceState({ screens: stack }, "");
    target.addEventListener("popstate", handlePopState);
    return {
      // 지나온 화면이면 거기까지 되돌아가고, 처음 가는 화면이면 한 단계 더 들어간다.
      go(screen) {
        const index = stack.lastIndexOf(screen);
        if (isReturning || index === stack.length - 1) return;
        if (index >= 0) {
          isReturning = true;
          history.go(index - (stack.length - 1));
          return;
        }
        stack = [...stack, screen];
        history.pushState({ screens: stack }, "");
        onChange(screen);
      },
      dispose() {
        target.removeEventListener("popstate", handlePopState);
      }
    };
  }

  window.ScreenHistory = { createScreenHistory };
})();
