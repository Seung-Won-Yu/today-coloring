// 누른 그림이 다음 화면의 종이로 이어지게 한다. 이 기능(View Transition)이 없는 브라우저에서는 화면만 바로 바뀐다.
//   그림 자리에는 data-picture 로 도안 id 를 적는다. 두 화면에 같은 도안이 있으면 한 장이 옮겨 간 것처럼 움직인다.
(function() {
  // css/foundation/base.css 의 ::view-transition-*(picture) 와 같은 이름
  const NAME = "picture";
  // 기기가 바쁘면 브라우저가 앞 화면을 담아 두느라 멈춰 있을 때가 있다. 이보다 늦으면 움직임 없이 바로 넘어간다.
  const PATIENCE = 180;

  const isShown = ({ width, bottom, right, top, left }) => width > 0 && bottom > 0 && right > 0 && top < window.innerHeight && left < window.innerWidth;
  const findCenter = ({ left, top, width, height }) => ({ x: left + width / 2, y: top + height / 2 });

  // 액자에 든 그림은 액자를 빼고 그림만 옮긴다. 그래야 앞뒤 화면의 선이 어긋나지 않는다.
  const pickSheet = (element) => element.classList.contains("print--framed") ? element.firstElementChild : element;

  // findRoot  그림을 찾을 곳
  function createCarry(findRoot) {
    // 마지막으로 누른 자리와, 화면마다 그림이 떠난 자리. 한 도안이 여러 곳에 걸려 있으면 여기서 가장 가까운 그림을 고른다.
    let pressed = null;
    const spots = {};
    let named = null;
    let current = null;
    const rememberPress = ({ clientX, clientY }) => { pressed = { x: clientX, y: clientY }; };
    document.addEventListener("pointerdown", rememberPress, { capture: true, passive: true });

    const name = (element) => {
      if (named) named.style.viewTransitionName = "";
      named = element;
      if (named) named.style.viewTransitionName = NAME;
    };
    const findPicture = (picture, spot) => {
      const far = ({ rect }) => {
        const center = findCenter(rect);
        return spot ? Math.hypot(center.x - spot.x, center.y - spot.y) : 0;
      };
      return Array.from(findRoot().querySelectorAll(`[data-picture="${CSS.escape(picture)}"]`), pickSheet)
        .map((element) => ({ element, rect: element.getBoundingClientRect() }))
        .filter(({ rect }) => isShown(rect))
        .sort((a, b) => far(a) - far(b))[0];
    };

    return {
      // from, to  화면 이름, picture  이어질 도안 id, update  화면을 바꾸는 일
      move({ from, to, picture, isCalm, update }) {
        const source = picture && !isCalm && document.startViewTransition && findPicture(picture, pressed);
        if (!source) {
          update();
          return;
        }
        spots[from] = findCenter(source.rect);
        name(source.element);
        let timer = 0;
        const transition = document.startViewTransition(() => {
          window.clearTimeout(timer);
          name(null);
          ReactDOM.flushSync(update);
          const target = findPicture(picture, spots[to]);
          name(target ? target.element : null);
        });
        timer = window.setTimeout(() => transition.skipTransition(), PATIENCE);
        current = transition;
        // 도중에 다른 화면으로 넘어가면 앞의 움직임은 그 자리에서 끝나고, 이름표는 뒤의 움직임이 쓴다.
        transition.ready.catch(() => {});
        transition.finished.catch(() => {}).then(() => { if (transition === current) name(null); });
      },
      dispose: () => document.removeEventListener("pointerdown", rememberPress, { capture: true })
    };
  }

  window.Carry = { createCarry };
})();
