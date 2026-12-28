// 끝없는 도안을 화면과 따로 그린다. 부르는 쪽은 js/ui/endless-view.js
import "./paint-page.js";
import "./texture.js";
import { preview, sketch } from "./endless.mjs";

self.onmessage = ({ data: { pattern, sets, plain, tinted } }) => {
  if (plain) {
    const plan = preview(pattern, sets, plain, tinted);
    self.postMessage(plan, [plan.data.buffer]);
    return;
  }
  self.postMessage({ svg: sketch(pattern, sets).svg, tintedSvg: sketch(pattern, sets, { isTinted: true }).svg });
};
