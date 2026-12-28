// "내 사진으로"에서 얼굴 자리를 손보는 덮개. 동그라미를 누르면 빼고, 빈 데를 누르면 더한다.
// 옆모습이나 누운 얼굴은 알아서 찾지 못할 때가 있어 사람이 짚어 준다.
(function() {
  const e = React.createElement;
  const PAPER = window.LINE_ART_SIZE;
  // 이만큼(종이 너비에 대한 비율) 끌면 크기까지 정한 것으로 본다. 덜 끌면 크기는 알아서 찾는다.
  const DRAG = 0.03;
  // 찾은 얼굴 상자(눈썹에서 턱까지)보다 머리까지 넉넉히 두른다.
  const RING = { wide: 1.12, tall: 1.4, up: 0.08 };
  const FIRST_SIZE = 0.3;

  // 얼굴의 자리는 종이에 대한 비율로 주고받지만, 사진을 옮겨도 따라가도록 사진의 픽셀로 적어 둔다.
  const toPicture = (faces, view) => faces.map(({ x, y, size }) => ({ x: (x * PAPER.width - view.x) / view.scale, y: (y * PAPER.height - view.y) / view.scale, size: size && size * PAPER.width / view.scale }));
  const toPaper = (marks, view) => marks.map(({ x, y, size }) => ({ x: (x * view.scale + view.x) / PAPER.width, y: (y * view.scale + view.y) / PAPER.height, size: size && size * view.scale / PAPER.width }))
    .filter(({ x, y }) => x > 0 && x < 1 && y > 0 && y < 1);

  function ringStyle({ x, y, size }) {
    const wide = (size || FIRST_SIZE) * RING.wide;
    const tall = (size || FIRST_SIZE) * RING.tall * PAPER.width / PAPER.height;
    return { left: (x - wide / 2) * 100 + "%", top: (y - tall / 2 - (size || FIRST_SIZE) * RING.up) * 100 + "%", width: wide * 100 + "%", height: tall * 100 + "%" };
  }

  function FaceMarks({ faces, onChange }) {
    const [draft, setDraft] = React.useState(null);
    const readPoint = (event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
    };
    const start = (event) => {
      if (event.target !== event.currentTarget || event.pointerType === "mouse" && event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDraft({ ...readPoint(event), size: null });
    };
    const resize = (event) => {
      if (!draft) return;
      const point = readPoint(event);
      const reach = Math.hypot(point.x - draft.x, (point.y - draft.y) * PAPER.height / PAPER.width);
      setDraft({ ...draft, size: reach > DRAG ? reach * 2 / RING.wide : null });
    };
    const finish = () => {
      if (draft) onChange([...faces, draft]);
      setDraft(null);
    };
    const handleKey = (event) => {
      if (event.target !== event.currentTarget || event.key !== "Enter") return;
      event.preventDefault();
      onChange([...faces, { x: 0.5, y: 0.5, size: null }]);
    };
    return e("div", {
      className: "face-marks",
      role: "group",
      tabIndex: 0,
      "aria-label": "얼굴 자리. 엔터를 누르면 가운데에 하나 더해요.",
      onPointerDown: start,
      onPointerMove: resize,
      onPointerUp: finish,
      onPointerCancel: () => setDraft(null),
      onKeyDown: handleKey
    },
      faces.map((face, i) => e("button", {
        key: `${Math.round(face.x * 1000)}-${Math.round(face.y * 1000)}`,
        type: "button",
        className: "face-marks__ring",
        style: ringStyle(face),
        "aria-label": `얼굴 ${i + 1} 빼기`,
        onClick: () => onChange(faces.filter((other) => other !== face))
      }, e("span", { className: "face-marks__off", "aria-hidden": "true" }))),
      draft && e("span", { className: "face-marks__ring is-draft", style: ringStyle(draft), "aria-hidden": "true" })
    );
  }

  window.MakerFaces = { FaceMarks, toPicture, toPaper };
})();
