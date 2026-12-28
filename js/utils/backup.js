// 칠한 그림과 내 도안을 파일 하나로 내보내고 다시 불러온다. 다른 기기나 브라우저로 옮길 때, 브라우저가 기록을 지웠을 때 쓴다.
// 불러오기는 더하기만 한다. 지금 있는 그림은 지우지 않는다(storage.js 의 mergeRecords).
(function() {
  const APP = "today-coloring";
  const FORMAT = 1;
  const BYTES = ["line", "photo", "plan"];
  const CHUNK = 0x8000;

  function toText(bytes) {
    const view = new Uint8Array(bytes);
    let text = "";
    for (let start = 0; start < view.length; start += CHUNK) text += String.fromCharCode(...view.subarray(start, start + CHUNK));
    return btoa(text);
  }

  function toBytes(text) {
    return Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0)).buffer;
  }

  // 도안의 그림은 바이트라서 글자로 바꿔 담는다.
  const mapBytes = (record, change) => BYTES.reduce((next, name) => record[name] ? { ...next, [name]: change(record[name]) } : next, record);

  function pack({ progress, gallery, arts }, savedAt) {
    return JSON.stringify({ app: APP, format: FORMAT, savedAt, progress, gallery, arts: arts.map((record) => mapBytes(record, toText)) });
  }

  // 읽을 수 없는 파일이면 던진다.
  function unpack(text) {
    const data = JSON.parse(text);
    if (!data || data.app !== APP || !(data.format >= 1 && data.format <= FORMAT)) throw new Error("오늘의 색칠에서 내보낸 파일이 아닙니다");
    return {
      progress: data.progress,
      gallery: data.gallery,
      arts: (Array.isArray(data.arts) ? data.arts : []).map((record) => mapBytes(record, toBytes))
    };
  }

  // 돌려주는 값: { file, isWhole: 내 도안까지 담았는지 }. 내 도안을 읽지 못해도 칠한 기록은 내보낸다.
  async function createFile(now = new Date()) {
    const arts = await window.OwnArt.exportAll().catch(() => null);
    const text = pack({ ...window.AppStorage.exportRecords(), arts: arts || [] }, now.toISOString());
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
    return { file: new File([text], `오늘의 색칠 ${day}.json`, { type: "application/json" }), isWhole: arts !== null };
  }

  // 도안이 먼저다. 도안이 없으면 그 도안에 칠한 기록을 열 수 없다. 도안을 다 넣지 못해도 칠한 기록은 옮긴다.
  // 읽을 수 없는 파일이면 던진다.
  // 돌려주는 값: { added: 새로 들어온 그림과 도안의 수, parted: 지금 칠하던 그림과 겹쳐 완성작 자리에 담은 수, saved: 자리가 모자라지 않았는지 }
  async function restore(file) {
    const { arts, ...records } = unpack(await file.text());
    const own = await window.OwnArt.importAll(arts);
    const { added, parted, saved } = window.AppStorage.mergeRecords(records);
    return { added: added + own.added, parted, saved: saved && own.saved };
  }

  window.Backup = { pack, unpack, createFile, restore };
})();
