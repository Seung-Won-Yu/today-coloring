// 저장된 기록을 보고 "무엇을 보여 줄지" 정하는 규칙들.
(function() {
  // 하루에 이만큼씩 건너뛴다. 도안 수와 공약수가 없어야 모든 도안이 한 번씩 돌아온다.
  const DAY_STEP = 37;

  function sameFill(a, b) {
    return Boolean(a && b) && a.x === b.x && a.y === b.y && a.color === b.color && a.m === b.m && a.s === b.s && a.to === b.to;
  }

  // next 가 previous 에서 이어 칠한 그림인지 (같은 그림도 포함)
  function isContinuation(previous, next) {
    return Array.isArray(previous) && Array.isArray(next) && previous.length <= next.length && previous.every((fill, index) => sameFill(fill, next[index]));
  }

  function sameFills(a, b) {
    return isContinuation(a, b) && a.length === b.length;
  }

  // 칠하다 만 그림을 최근 것부터. 이미 갤러리에 그대로 보관한 그림은 뺀다.
  function listResumeIds(progress, gallery) {
    const time = (artId) => progress[artId].updatedAt || 0;
    return Object.keys(progress || {})
      .filter((artId) => !gallery.some((item) => item.artId === artId && Boolean(item.finish && item.finish.shade) === Boolean(progress[artId].shade) && sameFills(item.fills, progress[artId].fills)))
      .sort((a, b) => time(b) - time(a));
  }

  // 날짜마다 다른 도안을 고르되, 아직 손대지 않은 도안을 먼저 권한다.
  function pickTodayArtwork(artworks, date, usedIds = []) {
    if (!artworks.length) return null;
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    for (let step = 0; step < artworks.length; step++) {
      const candidate = artworks[(day * DAY_STEP + step) % artworks.length];
      if (!usedIds.includes(candidate.id)) return candidate;
    }
    return artworks[day * DAY_STEP % artworks.length];
  }

  window.ProgressRules = { sameFills, isContinuation, listResumeIds, pickTodayArtwork };
})();
