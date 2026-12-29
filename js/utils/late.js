// 첫 화면을 그린 뒤에 불러오는 파일. 색칠 도구와 끝없는 도안까지 기다리지 않고 그림이 걸린 벽부터 보여 준다.
// 무엇을 뒤로 미룰지는 index.html 의 <template id="next-files"> 에 적는다. 그런 칸이 없는 화면에서는 모두 불러온 것으로 친다.
(function() {
  const template = document.getElementById("next-files");
  let rest = template ? Array.from(template.content.querySelectorAll("script"), (script) => script.getAttribute("src")) : [];
  let loading = null;
  let announce;
  // 다 오면 풀리는 약속. 기다리기만 할 뿐 받기를 재촉하지 않는다.
  const arrived = new Promise((resolve) => { announce = resolve; });
  if (rest.length === 0) announce();

  const add = (src) => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    // 받는 것은 한꺼번에, 실행은 적힌 순서대로
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error("파일을 불러오지 못했습니다: " + src));
    document.body.append(script);
  });

  // 첫 화면에 없는 글자(scripts/font.py 의 today-sans-rest)도 함께 받아, 다음 화면의 글씨가 도중에 바뀌지 않게 한다.
  const REST_LETTER = "붓";
  function loadLetters() {
    if (document.fonts) document.fonts.load('600 16px "Today Sans"', REST_LETTER).catch(() => {});
  }

  // 도중에 끊기면 못 받은 파일부터 다시 받는다. 뒤의 파일은 앞의 파일이 있어야 돌아가므로 함께 다시 받는다.
  function load() {
    if (!loading) {
      const files = rest;
      loadLetters();
      loading = Promise.allSettled(files.map(add)).then((results) => {
        const failed = results.findIndex(({ status }) => status === "rejected");
        rest = failed < 0 ? [] : files.slice(failed);
        if (failed < 0) {
          announce();
          return;
        }
        loading = null;
        throw results[failed].reason;
      });
    }
    return loading;
  }

  // 다 왔으면 바로, 아직이면 온 뒤에 한다. 전체 화면이나 공유 창은 누른 그 순간에만 열리므로 바로 할 수 있으면 미루지 않는다.
  function whenReady(run, onFail = () => {}) {
    if (rest.length === 0) run();
    else load().then(run, onFail);
  }

  // 눈에 보이는 그림이 먼저다. 그림이 다 걸리거나 PATIENCE 만큼 기다린 뒤에 받는다. 그 사이에 누르면 whenReady 가 바로 받는다.
  // 캔버스에 그릴 그림처럼 화면에서 찾을 수 없는 것은 waitFor 로 알린다.
  const PATIENCE = 4000;
  const awaited = [];
  const waitFor = (picture) => { awaited.push(picture.then(() => {}, () => {})); };
  function loadAfterImages() {
    const inView = (image) => image.getBoundingClientRect().top < window.innerHeight;
    const settled = (image) => image.complete || new Promise((resolve) => { image.onload = image.onerror = resolve; });
    const images = Array.from(document.images).filter(inView).map(settled);
    const hung = Promise.all(images).then(() => Promise.all(awaited));
    Promise.race([hung, new Promise((resolve) => window.setTimeout(resolve, PATIENCE))]).then(load).catch(() => {
      window.addEventListener("online", () => load().catch(() => {}), { once: true });
    });
  }

  window.Late = { arrived, load, loadAfterImages, waitFor, whenReady };
})();
