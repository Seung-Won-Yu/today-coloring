// 저장된 기록을 보고 "무엇을 보여 줄지" 정하는 규칙들.
(function() {
  function sameFill(a, b) {
    return Boolean(a && b) && a.x === b.x && a.y === b.y && a.color === b.color;
  }

  // next 가 previous 에서 이어 칠한 그림인지 (같은 그림도 포함)
  function isContinuation(previous, next) {
    return Array.isArray(previous) && Array.isArray(next) && previous.length <= next.length && previous.every((fill, index) => sameFill(fill, next[index]));
  }

  function sameFills(a, b) {
    return isContinuation(a, b) && a.length === b.length;
  }

  // 가장 최근에 칠하다 만 그림. 이미 갤러리에 그대로 보관한 그림은 빼고 고른다.
  function findResumeId(progress, gallery) {
    let best = null;
    Object.keys(progress || {}).forEach((artId) => {
      const entry = progress[artId];
      if (gallery.some((item) => item.artId === artId && sameFills(item.fills, entry.fills))) return;
      const updatedAt = entry.updatedAt || 0;
      if (!best || updatedAt >= best.updatedAt) best = { artId, updatedAt };
    });
    return best ? best.artId : null;
  }

  // 날짜마다 다른 도안을 고르되, 아직 손대지 않은 도안을 먼저 권한다.
  function pickTodayArtwork(artworks, date, usedIds = []) {
    if (!artworks.length) return null;
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    for (let step = 0; step < artworks.length; step++) {
      const candidate = artworks[(day * 7 + step) % artworks.length];
      if (!usedIds.includes(candidate.id)) return candidate;
    }
    return artworks[day * 7 % artworks.length];
  }

  window.ProgressRules = { sameFills, isContinuation, findResumeId, pickTodayArtwork };
})();
