// 표지를 어떤 재료로 다 칠해 걸지 정한다. 묶음마다 어울리는 재료가 있고, 유화가 잘 받는 도안은 따로 적는다.
const OIL = [
  "rooms-02", "rooms-05", "city-04", "city-05", "city-08", "tale-04", "tale-06", "wild-01", "wild-03", "wild-05", "wild-06", "quiet-02", "quiet-04", "quiet-07",
  "vista-01", "vista-02", "vista-04", "garden-04", "portrait-01", "portrait-05", "endless-01", "endless-06", "poster-01", "poster-05", "specimen-04", "specimen-05"
];
const FLAT = { glass: "glass", window: "glass", mandala: "pencil", tile: "pencil", patch: "pencil", endless: "pencil" };

export const lookOf = (id) => OIL.includes(id) ? "oil" : FLAT[id.split("-")[0]] || "water";
