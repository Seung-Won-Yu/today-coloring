// 사용자가 만든 도안: 올린 사진과 그림, 끝없는 도안. 크기가 커서 localStorage 대신 IndexedDB 에 넣는다.
// 올린 사진 자체는 남기지 않는다. 남기는 것은 선만 있는 도안과, 칠하며 곁에 두고 볼 작은 그림뿐이다.
(function() {
  const DATABASE = "sori_own_art_v1";
  const STORE = "arts";
  const CATEGORY = "내 도안";
  const OPEN_LIMIT = 1500;
  const SAVE_LIMIT = 6000;
  const MIN_COLORS = 5;
  const OWN_SET = "own";
  // 그림을 푸는 데 쓰는 주소. 도안을 지우면 함께 거둔다.
  const urls = new Map();
  const listeners = new Set();
  let opening = null;

  function openDatabase() {
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const request = window.indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
        request.onsuccess = () => {
          // 연결이 끊기면(기기가 쉬다 깨어난 뒤 등) 다음 번에 새로 연다.
          request.result.onclose = () => { opening = null; };
          // 다른 탭이 새 형식으로 바꾸려 할 때 길을 막지 않는다.
          request.result.onversionchange = () => {
            opening = null;
            request.result.close();
          };
          resolve(request.result);
        };
        request.onerror = () => reject(request.error);
        // 저장소가 잠겨 끝내 대답이 없으면 저장을 포기하고 알린다.
        window.setTimeout(() => reject(new Error("저장소가 응답하지 않습니다")), SAVE_LIMIT);
      });
      opening.catch(() => { opening = null; });
    }
    return opening;
  }

  function begin(database, mode) {
    try {
      return database.transaction(STORE, mode);
    } catch (_) {
      return null;
    }
  }

  async function run(mode, work) {
    let transaction = begin(await openDatabase(), mode);
    if (!transaction) {
      // 끊긴 줄 모르고 있던 연결이다. 한 번만 다시 연다.
      opening = null;
      transaction = (await openDatabase()).transaction(STORE, mode);
    }
    return new Promise((resolve, reject) => {
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error || request.error);
    });
  }

  // line      선 그림. isVector 면 SVG, 아니면 PNG
  // photo     올린 사진을 작게 줄인 것. 끝없는 도안(set 이 있다)에서는 사진이 아니라 칠할 색을 정해 둔 그림이다.
  // plan      사진 도안의 칠할 색을 정해 둔 그림. 예전에 만든 사진 도안에는 없다.
  function toArtwork({ id, title, line, photo, plan, colors, difficulty, set, isVector = false }) {
    const isEndless = Boolean(set);
    const toUrl = (bytes, type) => bytes ? URL.createObjectURL(new Blob([bytes], { type })) : null;
    const lineSrc = toUrl(line, isVector ? "image/svg+xml" : "image/png");
    const planSrc = toUrl(isEndless ? photo : plan, "image/png");
    const photoSrc = toUrl(isEndless ? null : photo, "image/jpeg");
    urls.set(id, [lineSrc, planSrc, photoSrc]);
    const hasColors = Array.isArray(colors) && colors.length >= MIN_COLORS;
    return {
      id,
      title,
      category: CATEGORY,
      difficulty,
      set: hasColors ? OWN_SET : set || "blossom",
      ownSet: hasColors ? { id: OWN_SET, name: "사진 색", colors: colors.map((c, index) => ({ c, name: `사진 색 ${index + 1}` })) } : null,
      version: "1",
      requiresVersionedSave: false,
      isLineArt: true,
      isOwn: true,
      isVector,
      isEndless,
      src: lineSrc,
      thumbSrc: lineSrc,
      planSrc,
      photoSrc
    };
  }

  // 새로 만든 것부터
  function publish(artworks) {
    window.OWN_ARTWORKS = artworks;
    listeners.forEach((listener) => listener(artworks));
    return artworks;
  }

  // 목록이 바뀔 때마다 알린다. 저장소가 늦게 대답해 뒤늦게 온 목록도 여기로 온다.
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function release(id) {
    (urls.get(id) || []).forEach((url) => url && URL.revokeObjectURL(url));
    urls.delete(id);
  }

  // 저장소가 잠겨 대답이 없어도 앱은 열려야 한다. 그때는 내 도안만 보이지 않고, 칠한 기록은 그대로 남는다.
  function load() {
    const records = run("readonly", (store) => store.getAll()).then((list) => publish(list.sort((a, b) => b.createdAt - a.createdAt).map(toArtwork)));
    const limit = new Promise((resolve) => window.setTimeout(resolve, OPEN_LIMIT));
    return Promise.race([records, limit]).catch(() => {}).then(() => window.OWN_ARTWORKS);
  }

  async function add({ title, line, photo, plan, colors, difficulty, set, isVector }) {
    const createdAt = Date.now();
    const record = { id: "own-" + createdAt, title, createdAt, line, photo, plan, colors, difficulty, set, isVector };
    await run("readwrite", (store) => store.put(record));
    window.AppStorage.keepSafe();
    const art = toArtwork(record);
    publish([art, ...window.OWN_ARTWORKS]);
    return art;
  }

  async function rename(id, title) {
    const record = await run("readonly", (store) => store.get(id));
    await run("readwrite", (store) => store.put({ ...record, title }));
    return publish(window.OWN_ARTWORKS.map((art) => art.id === id ? { ...art, title } : art));
  }

  async function remove(id) {
    await run("readwrite", (store) => store.delete(id));
    publish(window.OWN_ARTWORKS.filter((art) => art.id !== id));
    release(id);
  }

  // 이 탭이 모르는 도안(다른 탭에서 만든 것)까지 모두 지운다.
  async function clear() {
    if (window.indexedDB) await run("readwrite", (store) => store.clear());
    publish([]);
    [...urls.keys()].forEach(release);
  }

  // ── 파일로 옮기기 (backup.js) ──

  const DIFFICULTIES = ["easy", "normal", "hard"];
  const isBytes = (value) => value instanceof ArrayBuffer && value.byteLength > 0;
  const isColor = (value) => /^#[0-9a-f]{6}$/i.test(value);

  function exportAll() {
    return window.indexedDB ? run("readonly", (store) => store.getAll()) : Promise.resolve([]);
  }

  // 파일은 어디서 왔는지 알 수 없으므로, 아는 값만 옮겨 적는다. 도안이 될 수 없으면 null
  function carryRecord({ id, title, createdAt, line, photo, plan, colors, difficulty, set, isVector }) {
    if (!/^own-\d{1,16}$/.test(id) || !isBytes(line)) return null;
    return {
      id,
      title: String(title || CATEGORY).slice(0, 40),
      createdAt: Number.isFinite(createdAt) ? createdAt : Number(id.slice(4)),
      line,
      photo: isBytes(photo) ? photo : null,
      plan: isBytes(plan) ? plan : null,
      colors: Array.isArray(colors) && colors.every(isColor) ? colors : null,
      difficulty: DIFFICULTIES.includes(difficulty) ? difficulty : "normal",
      set: typeof set === "string" ? set : undefined,
      isVector: isVector === true
    };
  }

  // 이 기기에 없는 도안만 더한다. 자리가 모자라면 넣은 데까지만 보여 준다.
  // 돌려주는 값: { added: 더한 수, saved: 모두 넣었는지 }
  async function importAll(list) {
    const records = list.map(carryRecord).filter(Boolean);
    const added = [];
    let saved = true;
    try {
      const kept = new Set(records.length > 0 ? (await exportAll()).map(({ id }) => id) : []);
      for (const record of records) {
        if (kept.has(record.id)) continue;
        await run("readwrite", (store) => store.put(record));
        kept.add(record.id);
        added.push(record);
      }
    } catch (_) {
      saved = false;
    }
    if (added.length > 0) publish([...added.map(toArtwork), ...window.OWN_ARTWORKS].sort((a, b) => Number(b.id.slice(4)) - Number(a.id.slice(4))));
    return { added: added.length, saved };
  }

  window.OwnArt = { CATEGORY, load, subscribe, add, rename, remove, clear, exportAll, importAll };
})();
