// 브라우저 저장소(localStorage)에 색칠 기록·갤러리·설정을 넣고 꺼낸다.
//
// 지키는 규칙
//   - 저장할 때마다 저장소를 다시 읽어 해당 그림만 바꾼다. 다른 탭에서 칠한 기록을 덮지 않는다.
//   - 도안 목록을 못 불러왔을 때는 아무것도 지우지 않는다.
//   - 자리가 모자라면 다시 만들 수 있는 미리보기부터 지우고, 칠한 기록은 끝까지 지킨다.
//   - 갤러리에 보관한 작품은 사용자가 지우기 전에는 스스로 지우지 않는다.
(function() {
  const STORAGE_VERSION = "v1";
  const GALLERY_KEY = "sori_gallery_" + STORAGE_VERSION;
  const PROGRESS_KEY = "sori_progress_" + STORAGE_VERSION;
  const SETTINGS_KEY = "sori_settings_v1";
  const THUMB_PREFIX = "sori_thumb_v1_";
  // 예전 버전이 남긴 것 가운데 이제 아무도 읽지 않는 항목. 칠한 기록은 들어 있지 않다.
  const LEFTOVER_PREFIXES = ["sori_app_ver", "sori_artwork_refresh_", "sori_single_recent_"];
  const MEDIUM_OPTIONS = ["pencil", "crayon", "marker", "water", "oil", "glass", "air", "metal", "glitter"];
  const FINISH_LOOKS = ["water", "oil", "glass"];
  const FINISH_LIGHTS = ["dusk", "night"];
  const TOOL_OPTIONS = ["fill", "brush", "gradient", "blend", "erase"];
  // 처음 쓰는 사람의 붓 굵기 (그림 픽셀)
  const DEFAULT_SIZES = { pencil: 22, crayon: 26, marker: 22, water: 34, oil: 40, glass: 28, air: 60, metal: 12, glitter: 26, blend: 44, erase: 30 };
  const SIZE_RANGE = [2, 160];
  const RECENT_COLORS = 12;

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeText(key, text) {
    try {
      localStorage.setItem(key, text);
      return true;
    } catch (_) {
      return false;
    }
  }

  function listKeys(prefix) {
    try {
      return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter((key) => key && key.indexOf(prefix) === 0);
    } catch (_) {
      return [];
    }
  }

  function removeKeys(keys) {
    keys.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch (_) {
      }
    });
  }

  function clearLeftovers() {
    LEFTOVER_PREFIXES.forEach((prefix) => removeKeys(listKeys(prefix)));
  }

  function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  // ── 도안 ──

  // 앱에 든 도안과 사용자가 올려 만든 도안에서 찾는다.
  function getArtworkById(artId) {
    return window.findArtwork ? window.findArtwork(artId) : null;
  }

  // 도안 그림이 바뀌면 예전 좌표가 맞지 않으므로, 저장 당시와 버전이 같은 기록만 쓴다.
  // 버전이 없던 시절의 기록은 현재 기본 버전으로 본다.
  function matchesArtworkVersion(saved, art) {
    const savedVersion = isRecord(saved) && saved.artworkVersion ? String(saved.artworkVersion) : "";
    if (savedVersion) return savedVersion === String(art.version);
    return String(art.version) === String(window.ARTWORK_SAVE_VERSION || art.version);
  }

  // ── 색칠 기록 ──

  function normalizeColor(color) {
    const match = typeof color === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
    if (!match) return null;
    const hex = match[1].length === 3 ? match[1].replace(/./g, "$&$&") : match[1];
    return "#" + hex.toUpperCase();
  }

  const isBetween = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;

  // 붓질(s)과 그라데이션(to)에만 있는 값이 말이 되는지. 칸을 채운 옛 기록에는 없는 값들이다 (paint.js).
  function isDrawable(fill) {
    if (fill.r !== undefined && !window.Symmetry.isSpin(fill.r)) return false;
    if (fill.s !== undefined) return window.Stroke.isStroke(fill.s) && Number.isFinite(fill.w) && fill.w > 0 && fill.w <= 400;
    if (fill.to !== undefined) return Boolean(normalizeColor(fill.to)) && Array.isArray(fill.g) && fill.g.length === 4 && fill.g.every(Number.isFinite);
    return true;
  }

  function normalizeFills(fills) {
    if (!Array.isArray(fills)) return [];
    return fills.reduce((list, fill) => {
      const color = fill && Number.isInteger(fill.x) && fill.x >= 0 && Number.isInteger(fill.y) && fill.y >= 0 ? normalizeColor(fill.color) : null;
      if (color && isDrawable(fill)) list.push(fill.color === color ? fill : { ...fill, color });
      return list;
    }, []);
  }

  // 예전에는 되돌리기용으로 매 단계의 그림 전체를 저장해 기록이 칠한 횟수의 제곱으로 커졌다.
  // 각 단계는 항상 "마지막 한 번을 뺀 것"이므로 되돌릴 수 있는 횟수만 남기면 된다.
  function readUndoDepth(saved, fills) {
    if (!isRecord(saved)) return 0;
    if (Number.isInteger(saved.undoDepth)) return Math.max(0, Math.min(fills.length, saved.undoDepth));
    if (!Array.isArray(saved.undoHistory)) return 0;
    const steps = saved.undoHistory;
    let depth = 0;
    while (depth < steps.length && depth < fills.length) {
      const step = steps[steps.length - 1 - depth];
      if (!Array.isArray(step) || step.length !== fills.length - 1 - depth) break;
      depth++;
    }
    return depth;
  }

  function createProgressEntry(art, saved) {
    const fills = normalizeFills(Array.isArray(saved) ? saved : saved && saved.fills);
    const entry = { fills, undoDepth: readUndoDepth(saved, fills), artworkVersion: String(art.version) };
    if (isRecord(saved) && Number.isFinite(saved.updatedAt)) entry.updatedAt = saved.updatedAt;
    if (isRecord(saved) && Number.isFinite(saved.percent)) entry.percent = saved.percent;
    if (isRecord(saved) && saved.shade === true) entry.shade = true;
    return entry;
  }

  function readProgress() {
    const raw = readJson(PROGRESS_KEY, {});
    return isRecord(raw) ? raw : {};
  }

  function toProgress(raw) {
    return Object.keys(raw).reduce((map, artId) => {
      const art = getArtworkById(artId);
      if (!art || !matchesArtworkVersion(raw[artId], art)) return map;
      const entry = createProgressEntry(art, raw[artId]);
      if (entry.fills.length > 0) map[artId] = entry;
      return map;
    }, {});
  }

  // 옛 형식이 남아 있으면 한 번만 새 형식으로 바꿔 자리를 되찾는다. 모르는 도안의 기록은 그대로 둔다.
  function loadProgress() {
    const raw = readProgress();
    const progress = toProgress(raw);
    const outdated = Object.keys(progress).filter((artId) => Array.isArray(raw[artId]) || raw[artId].undoHistory);
    if (outdated.length > 0) {
      const next = { ...raw };
      outdated.forEach((artId) => { next[artId] = progress[artId]; });
      writeText(PROGRESS_KEY, JSON.stringify(next));
    }
    return progress;
  }

  function writeProgress(raw) {
    const text = JSON.stringify(raw);
    if (writeText(PROGRESS_KEY, text)) return true;
    clearThumbs();
    if (writeText(PROGRESS_KEY, text)) return true;
    // 갤러리 미리보기는 칠한 기록으로 다시 그릴 수 있다.
    writeText(GALLERY_KEY, JSON.stringify(readGallery().map(withoutSnapshot)));
    return writeText(PROGRESS_KEY, text);
  }

  // shade 는 밑그림 명암을 깔고 칠하는 그림인지 (relight.js). 예전 기록에는 없는 값이고, 없으면 깔지 않는다.
  function saveProgressEntry(artId, { fills, undoDepth, percent, shade }) {
    const art = getArtworkById(artId);
    if (!art) return { saved: false, value: loadProgress() };
    const raw = { ...readProgress() };
    if (fills.length === 0) {
      delete raw[artId];
      removeKeys([THUMB_PREFIX + artId]);
    } else {
      raw[artId] = createProgressEntry(art, { fills, undoDepth, percent, shade, updatedAt: Date.now() });
    }
    return { saved: writeProgress(raw), value: toProgress(raw) };
  }

  function clearProgress() {
    removeKeys([PROGRESS_KEY]);
    clearThumbs();
  }

  // ── 진행 중인 그림의 작은 미리보기 (없으면 다시 그리면 되는 값) ──

  function getFillsSignature(fills) {
    let hash = 2166136261;
    const text = fills.map((fill) => fill.x + "," + fill.y + "," + fill.color + (fill.s || fill.to || "")).join(";");
    for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    return fills.length + "-" + (hash >>> 0).toString(36);
  }

  // 밑그림 명암을 켜고 끄면 같은 기록이라도 모습이 다르다.
  const getThumbSignature = (fills, shade) => getFillsSignature(fills) + (shade ? "-shade" : "");

  function loadThumb(artId, fills, shade) {
    try {
      const [signature, dataUrl] = (localStorage.getItem(THUMB_PREFIX + artId) || "").split("|");
      return signature === getThumbSignature(fills, shade) ? dataUrl : null;
    } catch (_) {
      return null;
    }
  }

  function saveThumb(artId, fills, dataUrl, shade) {
    return writeText(THUMB_PREFIX + artId, getThumbSignature(fills, shade) + "|" + dataUrl);
  }

  function clearThumbs() {
    removeKeys(listKeys(THUMB_PREFIX));
  }

  // ── 갤러리 ──

  function readGallery() {
    const raw = readJson(GALLERY_KEY, []);
    return Array.isArray(raw) ? raw : [];
  }

  function withoutSnapshot(item) {
    if (!item || !item.snapshotDataUrl) return item;
    const { snapshotDataUrl, ...rest } = item;
    return rest;
  }

  // 완성작의 화풍과 빛 { look, bare, light, shade } (finish.js). 예전 작품에는 없는 값이고, 없으면 칠한 그대로 보여 준다.
  function normalizeFinish(value) {
    const look = isRecord(value) && FINISH_LOOKS.includes(value.look) ? value.look : null;
    const bare = isRecord(value) && value.bare === true;
    const light = isRecord(value) && FINISH_LIGHTS.includes(value.light) ? value.light : null;
    const shade = isRecord(value) && value.shade === true;
    return look || bare || light || shade ? { ...(look ? { look } : {}), ...(bare ? { bare } : {}), ...(light ? { light } : {}), ...(shade ? { shade } : {}) } : null;
  }

  function createGalleryItem(item) {
    const { finish, ...rest } = withoutSnapshot(item);
    const normalized = { ...rest, fills: normalizeFills(item.fills), artworkVersion: String(getArtworkById(item.artId).version) };
    const shown = normalizeFinish(finish);
    if (shown) normalized.finish = shown;
    if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(item.snapshotDataUrl || "")) normalized.snapshotDataUrl = item.snapshotDataUrl;
    return normalized;
  }

  function getGalleryTimestamp(item) {
    if (Number.isFinite(item.date)) return item.date;
    const savedAt = typeof item.savedAt === "string" ? Date.parse(item.savedAt) : item.savedAt;
    if (Number.isFinite(savedAt)) return savedAt;
    const idMatch = /^g(\d+)$/.exec(item.id || "");
    return idMatch ? Number(idMatch[1]) : 0;
  }

  // 열 수 있는 작품인지. 앱에 없는 도안이거나 도안의 버전이 달라졌으면 화면에는 보이지 않는다.
  function canOpen(item) {
    const art = item && getArtworkById(item.artId);
    return Boolean(art) && matchesArtworkVersion(item, art);
  }

  // 같은 도안을 여러 번 칠한 작품도 모두, 최근 순으로
  function toGallery(raw) {
    return raw.filter(canOpen).sort((a, b) => getGalleryTimestamp(b) - getGalleryTimestamp(a)).map(createGalleryItem);
  }

  function loadGallery() {
    return toGallery(readGallery());
  }

  function writeGallery(value) {
    if (writeText(GALLERY_KEY, JSON.stringify(value))) return { saved: true, value, snapshotsTrimmed: false };
    clearThumbs();
    if (writeText(GALLERY_KEY, JSON.stringify(value))) return { saved: true, value, snapshotsTrimmed: false };
    // 최근 작품의 미리보기를 반씩 줄여 남긴다. 지운 미리보기는 갤러리를 열 때 다시 그려진다.
    for (let kept = value.length >> 1; ; kept >>= 1) {
      const compact = value.map((item, index) => index < kept ? item : withoutSnapshot(item));
      if (writeText(GALLERY_KEY, JSON.stringify(compact))) return { saved: true, value: compact, snapshotsTrimmed: true };
      if (kept === 0) break;
    }
    return { saved: false, value: loadGallery(), snapshotsTrimmed: false };
  }

  // 지금 열 수 없는 작품은 화면에 보이지 않아도 저장소에는 남겨 둔다.
  function updateGallery(change) {
    const raw = readGallery();
    const changed = change(raw);
    const unknown = changed.filter((item) => item && !canOpen(item));
    const result = writeGallery([...toGallery(changed), ...unknown]);
    return { ...result, value: toGallery(result.value) };
  }

  // replacedId  이어 칠해서 이 작품을 대신하게 된 예전 작품
  function addGalleryItem(item, replacedId) {
    return updateGallery((raw) => [item, ...raw.filter((other) => !replacedId || other && other.id !== replacedId)]);
  }

  // 담아 둔 작품에서 바뀐 값만 고친다: 미리보기(snapshotDataUrl), 화풍(finish)
  function updateGalleryItem(itemId, changes) {
    return updateGallery((raw) => raw.map((item) => item && item.id === itemId ? { ...item, ...changes } : item));
  }

  function removeGalleryItem(itemId) {
    return updateGallery((raw) => raw.filter((item) => item && item.id !== itemId));
  }

  // 내 도안을 지울 때: 그 도안을 칠한 기록과 보관한 작품까지 함께 비운다.
  function forgetArtwork(artId) {
    const raw = { ...readProgress() };
    delete raw[artId];
    writeProgress(raw);
    removeKeys([THUMB_PREFIX + artId]);
    return updateGallery((items) => items.filter((item) => item && item.artId !== artId)).value;
  }

  function clearGallery() {
    removeKeys([GALLERY_KEY]);
  }

  // ── 기록 옮기기 (backup.js) ──

  const FILL_NUMBERS = ["x", "y", "v", "w", "o", "f", "k"];
  const FILL_MEDIUMS = [...MEDIUM_OPTIONS, "blend", "erase"];
  const isRecordId = (id) => typeof id === "string" && /^[\w-]{1,60}$/.test(id);

  // 지금 열 수 없는 기록까지 모두 담는다.
  function exportRecords() {
    return { progress: readProgress(), gallery: readGallery() };
  }

  // 파일은 어디서 왔는지 알 수 없으므로, 아는 값만 새로 옮겨 적는다.
  function carryFills(fills) {
    return normalizeFills(fills).map((fill) => {
      const next = { color: fill.color };
      FILL_NUMBERS.forEach((name) => { if (Number.isFinite(fill[name])) next[name] = fill[name]; });
      if (FILL_MEDIUMS.includes(fill.m)) next.m = fill.m;
      if (fill.s !== undefined) next.s = fill.s;
      if (fill.r !== undefined) next.r = [...fill.r];
      if (fill.to !== undefined) Object.assign(next, { to: normalizeColor(fill.to), g: fill.g });
      return next;
    });
  }

  function carryVersion(saved) {
    return isRecord(saved) && saved.artworkVersion ? { artworkVersion: String(saved.artworkVersion).slice(0, 20) } : {};
  }

  function carryEntry(saved) {
    const fills = carryFills(Array.isArray(saved) ? saved : saved && saved.fills);
    const entry = { fills, undoDepth: readUndoDepth(saved, fills), ...carryVersion(saved) };
    ["updatedAt", "percent"].forEach((name) => { if (isRecord(saved) && Number.isFinite(saved[name])) entry[name] = saved[name]; });
    if (isRecord(saved) && saved.shade === true) entry.shade = true;
    return entry;
  }

  function carryItem(saved) {
    const finish = normalizeFinish(saved.finish);
    return {
      id: saved.id,
      artId: saved.artId,
      fills: carryFills(saved.fills),
      date: getGalleryTimestamp(saved),
      ...carryVersion(saved),
      ...(finish ? { finish } : {}),
      ...(typeof saved.snapshotDataUrl === "string" ? { snapshotDataUrl: saved.snapshotDataUrl } : {})
    };
  }

  // 같은 도안을 따로 칠한 그림은 완성작 자리에 담는다. 같은 파일을 다시 불러와도 늘지 않게, 이름을 내용에서 짓는다.
  function toKeptItem(artId, { fills, updatedAt, artworkVersion, shade }) {
    return { id: `p-${artId}-${getFillsSignature(fills)}`, artId, fills, date: updatedAt || Date.now(), artworkVersion, ...(shade ? { finish: { shade } } : {}) };
  }

  // 지금 기록에 더한다. 지금 열 수 있는 그림은 지우지 않는다.
  // 같은 도안은 한쪽이 다른 쪽을 이어 칠한 것이면 더 나아간 쪽만 남긴다. 따로 칠한 것이면 칠하던 자리는 그대로 두고 파일의 그림을 완성작 자리에 담는다.
  // 돌려주는 값: { added: 새로 들어온 그림의 수, parted: 그 가운데 완성작 자리에 담은 칠하던 그림의 수, saved }
  function mergeRecords({ progress, gallery }) {
    const { isContinuation } = window.ProgressRules;
    const raw = { ...readProgress() };
    const parted = [];
    let moved = 0;
    Object.keys(isRecord(progress) ? progress : {}).filter(isRecordId).forEach((artId) => {
      const entry = carryEntry(progress[artId]);
      if (entry.fills.length === 0) return;
      if (raw[artId]) {
        const mine = carryEntry(raw[artId]);
        const [opensMine, opensEntry] = [mine, entry].map((saved) => saved.fills.length > 0 && canOpen({ ...saved, artId }));
        const isAhead = entry.fills.length > mine.fills.length && isContinuation(mine.fills, entry.fills);
        if (opensMine === opensEntry ? !isAhead : opensMine) {
          if (opensMine && opensEntry && !isContinuation(entry.fills, mine.fills)) parted.push(toKeptItem(artId, entry));
          return;
        }
      }
      raw[artId] = entry;
      moved++;
    });
    const savedProgress = moved === 0 || writeProgress(raw);

    const now = readGallery();
    const known = new Set(now.map((item) => item && item.id));
    const items = (Array.isArray(gallery) ? gallery : [])
      .filter((item) => isRecord(item) && isRecordId(item.id) && isRecordId(item.artId) && !known.has(item.id))
      .map(carryItem)
      .filter((item) => item.fills.length > 0);
    const kept = [...now, ...items].filter((item) => isRecord(item) && Array.isArray(item.fills));
    const added = parted.filter(({ artId, fills }) => !kept.some((item) => item.artId === artId && isContinuation(fills, item.fills)));
    const savedGallery = items.length + added.length === 0 || updateGallery((list) => [...list, ...items, ...added]).saved;
    return {
      saved: savedProgress && savedGallery,
      added: (savedProgress ? moved : 0) + (savedGallery ? items.length + added.length : 0),
      parted: savedGallery ? added.length : 0
    };
  }

  // 브라우저가 자리를 비울 때 이 앱의 기록을 먼저 지우지 않도록 부탁한다. 물어보는 창이 뜨는 브라우저도 있어 켤 때마다 한 번만 부탁한다.
  let isAsked = false;
  function keepSafe() {
    const { storage } = window.navigator || {};
    if (isAsked || !storage || !storage.persist) return;
    isAsked = true;
    storage.persisted().then((isKept) => isKept || storage.persist()).catch(() => {});
  }

  // ── 설정 ──

  // 예전 버전의 글씨 크기, 색감, 쉬운 색칠 값은 읽지 않고 지나간다.
  function createSettings(settings) {
    const source = isRecord(settings) ? settings : {};
    const pick = (options, value, fallback) => options.includes(value) ? value : fallback;
    const sizes = isRecord(source.sizes) ? source.sizes : {};
    return {
      paintFeedback: source.paintFeedback !== false,
      sound: source.sound !== false,
      tool: pick(TOOL_OPTIONS, source.tool, "fill"),
      medium: pick(MEDIUM_OPTIONS, source.medium, "pencil"),
      sizes: Object.keys(DEFAULT_SIZES).reduce((map, name) => ({ ...map, [name]: isBetween(sizes[name], ...SIZE_RANGE) ? sizes[name] : DEFAULT_SIZES[name] }), {}),
      opacity: isBetween(source.opacity, 10, 100) ? source.opacity : 100,
      // 두 번째 색. 그라데이션의 끝 색이고, 앞 색과 맞바꿔 쓴다.
      second: normalizeColor(source.second) || "#FFF6EC",
      recent: (Array.isArray(source.recent) ? source.recent : []).map(normalizeColor).filter(Boolean).slice(0, RECENT_COLORS),
      symmetric: source.symmetric === true,
      free: source.free === true,
      round: source.round === true,
      // 새로 펴는 장면에 밑그림 명암을 깔지. 마지막에 고른 대로 따라간다.
      shade: source.shade === true
    };
  }

  function loadSettings() {
    return createSettings(readJson(SETTINGS_KEY, {}));
  }

  function saveSettings(settings) {
    return writeText(SETTINGS_KEY, JSON.stringify(createSettings(settings)));
  }

  window.AppStorage = {
    storageKeys: { progress: PROGRESS_KEY, gallery: GALLERY_KEY, settings: SETTINGS_KEY },
    loadProgress,
    saveProgressEntry,
    clearProgress,
    loadThumb,
    saveThumb,
    loadGallery,
    addGalleryItem,
    updateGalleryItem,
    removeGalleryItem,
    clearGallery,
    forgetArtwork,
    exportRecords,
    mergeRecords,
    keepSafe,
    clearLeftovers,
    SIZE_RANGE,
    createSettings,
    loadSettings,
    saveSettings
  };
})();
