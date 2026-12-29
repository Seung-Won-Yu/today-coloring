// 칠할 때의 소리와 진동. 소리는 파일 없이 바로 만들어 낸다.
//   종이를 긁는 소리는 손의 빠르기를 따라가고, 칸을 채우면 색마다 정해진 음이 울린다.
(function() {
  // 다섯 음만 쓰면 어떤 순서로 울려도 어울린다.
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16];
  const BASE_FREQUENCY = 392;
  // 지우개와 블렌딩은 고른 잡음 하나를 나눠 쓴다. 휴대폰 스피커는 500Hz 아래를 거의 내지 못하므로 그보다 높게 잡는다.
  const VOICES = {
    erase: { frequency: 1500, q: 0.6, level: 0.11 },
    blend: { frequency: 1050, q: 0.7, level: 0.1 }
  };
  // 문질러 쌓이는 재료(rub.js)의 소리. 재료마다 결을 따로 빚어 되풀이하고, 손이 빠르면 결도 빨리 지나간다.
  //   grain  결 만들기   rate 천천히, 빠르게 문지를 때의 빠르기
  //   tone   처음과 다 쌓였을 때의 높이 (Hz)   level 처음과 다 쌓였을 때의 크기
  //   back   돌아오는 길의 높이와 크기. 가는 길을 1 로 본다. 오갈 때 "슥-삭" 하고 소리가 갈린다.
  //   steady 손의 빠르기가 크기를 바꾸는 정도. 적지 않으면 0.6 이고, 작을수록 천천히 움직여도 고르게 들린다.
  //   tick   진동 { gap 이만큼 움직일 때마다(px), length 떨리는 시간(ms), turn 손을 되돌릴 때(ms) } 저마다 처음과 다 쌓였을 때
  const TEXTURES = {
    pencil: { grain: scrape, filter: "bandpass", q: 0.45, rate: [0.72, 1.5], tone: [4200, 2300], level: [0.52, 0.36], back: [0.74, 0.86], tick: { gap: [8, 20], length: [5, 3], turn: 9 } },
    water: { grain: ripple, filter: "bandpass", q: 0.6, rate: [0.75, 1.35], tone: [1350, 860], level: [0.42, 0.6], back: [0.84, 0.92] },
    oil: { grain: smear, filter: "lowpass", q: 1.4, rate: [0.7, 1.4], tone: [2100, 1150], level: [0.5, 0.74], back: [0.78, 1.1], tick: { gap: [34, 20], length: [9, 16], turn: 20 } },
    crayon: { grain: wax, filter: "bandpass", q: 0.5, rate: [0.7, 1.35], tone: [2500, 1500], level: [0.46, 0.4], back: [0.8, 0.9], tick: { gap: [9, 17], length: [7, 5], turn: 12 } },
    marker: { grain: felt, filter: "bandpass", q: 0.7, rate: [0.8, 1.3], tone: [2700, 1900], level: [0.36, 0.44], back: [0.86, 0.94], tick: { gap: [30, 24], length: [4, 6], turn: 9 } },
    air: { grain: spray, filter: "bandpass", q: 0.5, rate: [0.95, 1.08], tone: [5200, 3600], level: [0.12, 0.14], back: [1, 1], steady: 0.2, tick: { gap: [13, 13], length: [3, 3], turn: 3 } },
    metal: { grain: burnish, filter: "bandpass", q: 0.8, rate: [0.8, 1.3], tone: [2600, 4600], level: [0.52, 0.46], back: [0.88, 0.94], tick: { gap: [7, 18], length: [5, 3], turn: 8 } },
    glitter: { grain: tinkle, filter: "highpass", q: 0.4, rate: [0.8, 1.25], tone: [2600, 1900], level: [0.3, 0.46], back: [0.94, 0.94], tick: { gap: [12, 8], length: [3, 5], turn: 7 } },
    glass: { grain: sing, filter: "lowpass", q: 0.6, rate: [0.92, 1.1], tone: [1300, 2300], level: [0.13, 0.19], back: [0.9, 0.94], tick: { gap: [38, 28], length: [6, 9], turn: 14 } }
  };
  // 이만큼(px/ms) 빠르면 가장 빠른 것으로 본다.
  const FAST = 1.6;
  let audio = null;
  let scratch = null;
  let texture = null;
  let quietTimer = 0;
  let rubbedAt = 0;
  let sinceTick = 0;
  let tickedAt = 0;
  let lastWay = 0;

  // ── 결. 끝과 처음이 이어지는 소리 조각을 samples 에 채운다. ──
  // 짧은 잡음을 아무 데나 흩뿌린다. 저마다 뚝 시작해서 잦아든다.
  function strew(samples, rate, { bed, count, size: [short, long] }) {
    for (let at = 0; at < samples.length; at++) samples[at] += (Math.random() * 2 - 1) * bed;
    for (let left = samples.length / rate * count | 0; left > 0; left--) {
      const [start, size, loud] = [Math.random() * samples.length | 0, rate * (short + Math.random() * (long - short)) | 0, 0.15 + Math.random() ** 3 * 0.85];
      for (let step = 0; step < size; step++) samples[(start + step) % samples.length] += (Math.random() * 2 - 1) * loud * (1 - step / size);
    }
  }
  // 두드린 듯 울리다 잦아드는 소리를 흩뿌린다. pitches 는 높이의 범위 (Hz)
  function chime(samples, rate, { count, size: [short, long], pitches: [low, high], loud }) {
    for (let left = samples.length / rate * count | 0; left > 0; left--) {
      const [start, size, turn, level] = [Math.random() * samples.length | 0, rate * (short + Math.random() * (long - short)) | 0, Math.PI * 2 * (low + Math.random() * (high - low)) / rate, loud * (0.3 + Math.random() * 0.7)];
      for (let step = 0; step < size; step++) samples[(start + step) % samples.length] += Math.sin(step * turn) * level * (1 - step / size) ** 3;
    }
  }
  // 종이의 볼록한 자리마다 심이 걸려 바스락거린다.
  function scrape(samples, rate) {
    strew(samples, rate, { bed: 0.1, count: 520, size: [0.0012, 0.0047] });
  }
  // 밀랍은 심보다 무르고 끈끈해서 더 굵고 둔하게 긁힌다.
  function wax(samples, rate) {
    strew(samples, rate, { bed: 0.12, count: 210, size: [0.004, 0.015] });
  }
  // 펠트 심이 매끈한 종이를 쓸고, 이따금 살짝 뽀득거린다.
  function felt(samples, rate) {
    const turn = Math.PI * 2 / samples.length;
    strew(samples, rate, { bed: 0.42, count: 60, size: [0.01, 0.03] });
    for (let at = 0; at < samples.length; at++) samples[at] *= 0.8 + Math.sin(at * turn * 61) * 0.12 + Math.sin(at * turn * 23 + 2) * 0.08;
    chime(samples, rate, { count: 5, size: [0.03, 0.07], pitches: [1700, 2300], loud: 0.16 });
  }
  // 바람에 실린 물방울이 고르게 뿜어져 나온다.
  function spray(samples) {
    const turn = Math.PI * 2 / samples.length;
    for (let at = 0; at < samples.length; at++) samples[at] = (Math.random() * 2 - 1) * (0.85 + Math.sin(at * turn * 31) * 0.08 + Math.sin(at * turn * 47 + 1) * 0.07);
  }
  // 쇠를 닦는 고운 마찰음 사이로 쇠의 울림이 비친다.
  function burnish(samples, rate) {
    strew(samples, rate, { bed: 0.16, count: 380, size: [0.001, 0.004] });
    chime(samples, rate, { count: 34, size: [0.04, 0.12], pitches: [3100, 6200], loud: 0.14 });
  }
  // 반짝이 알갱이가 구르며 서로 부딪친다.
  function tinkle(samples, rate) {
    strew(samples, rate, { bed: 0.05, count: 170, size: [0.0008, 0.0026] });
    chime(samples, rate, { count: 46, size: [0.02, 0.07], pitches: [3600, 8200], loud: 0.3 });
  }
  // 젖은 손끝으로 유리를 문지를 때의 울림. 가까운 두 음이 맞물려 천천히 일렁인다.
  function sing(samples) {
    const turn = Math.PI * 2 / samples.length;
    const waves = samples.length / audio.sampleRate;
    const tones = [[523, 0.3], [526, 0.24], [785, 0.16], [1047, 0.1], [1570, 0.05]].map(([pitch, loud]) => [Math.round(pitch * waves) * turn, loud]);
    for (let at = 0; at < samples.length; at++) samples[at] = tones.reduce((sum, [speed, loud]) => sum + Math.sin(at * speed) * loud, 0) + (Math.random() * 2 - 1) * 0.16;
  }
  // 젖은 붓이 쓸고 지나가고, 사이사이 물방울이 구른다.
  function ripple(samples, rate) {
    const turn = Math.PI * 2 / samples.length;
    for (let at = 0; at < samples.length; at++) {
      const sway = 0.62 + Math.sin(at * turn * 7) * 0.2 + Math.sin(at * turn * 17 + 1.3) * 0.18;
      samples[at] = (Math.random() * 2 - 1) * 0.6 * sway;
    }
    for (let count = samples.length / rate * 7 | 0; count > 0; count--) {
      const [start, size, low, loud] = [Math.random() * samples.length | 0, rate * (0.018 + Math.random() * 0.03) | 0, 620 + Math.random() * 700, 0.1 + Math.random() * 0.22];
      let phase = 0;
      for (let step = 0; step < size; step++) {
        phase += Math.PI * 2 * low * (1 + step / size * 0.9) / rate;
        samples[(start + step) % samples.length] += Math.sin(phase) * loud * Math.sin(step / size * Math.PI) ** 2;
      }
    }
  }
  // 되직한 물감이 붓털에 붙었다 떨어지며 밀린다.
  function smear(samples, rate) {
    for (let at = 0; at < samples.length; at++) samples[at] = (Math.random() * 2 - 1) * 0.14;
    for (let count = samples.length / rate * 46 | 0; count > 0; count--) {
      const [start, size, loud] = [Math.random() * samples.length | 0, rate * (0.012 + Math.random() * 0.03) | 0, 0.25 + Math.random() ** 2 * 0.75];
      for (let step = 0; step < size; step++) samples[(start + step) % samples.length] += (Math.random() * 2 - 1) * loud * Math.sin(step / size * Math.PI) ** 2;
    }
  }

  function open() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    if (!audio) {
      // 듣고 있던 음악을 끊지 않고 함께 울리며, 무음 스위치를 따른다 (Safari).
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
      audio = new Context();
    }
    if (audio.state === "suspended") audio.resume().catch(() => {});
    return audio;
  }
  // 지우개와 블렌딩의 고른 잡음
  function openScratch() {
    if (!scratch) {
      const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      source.buffer = noise;
      source.loop = true;
      filter.type = "bandpass";
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(audio.destination);
      source.start();
      scratch = { filter, gain };
    }
    return scratch;
  }

  // 고른 재료의 결을 틀어 둔다. 재료가 바뀌면 앞의 것은 끈다.
  const loops = new Map();
  function openLoop(medium) {
    if (!loops.has(medium)) {
      const loop = audio.createBuffer(1, Math.round(audio.sampleRate * 1.7), audio.sampleRate);
      TEXTURES[medium].grain(loop.getChannelData(0), audio.sampleRate);
      loops.set(medium, loop);
    }
    return loops.get(medium);
  }
  function playTexture(medium) {
    if (texture && texture.medium === medium) return texture;
    if (texture) stopTexture();
    const { filter: type, q } = TEXTURES[medium];
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = openLoop(medium);
    source.loop = true;
    filter.type = type;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(0, Math.random() * source.buffer.duration);
    texture = { medium, source, filter, gain };
    return texture;
  }
  function stopTexture() {
    texture.gain.gain.setTargetAtTime(0, audio.currentTime, 0.02);
    texture.source.stop(audio.currentTime + 0.15);
    texture = null;
  }

  // 소리 장치를 켜는 데 시간이 걸려, 처음 문지르는 순간 멈칫하지 않도록 미리 켜 둔다.
  // Safari 는 손을 떼거나 누른 순간에만 소리를 풀어 주므로 그때 한 번 더 깨운다.
  let isWaiting = false;
  function prepare(medium) {
    if (!open()) return;
    if (TEXTURES[medium]) openLoop(medium);
    if (isWaiting || audio.state === "running") return;
    isWaiting = true;
    const wake = () => {
      open();
      if (audio.state !== "running") return;
      isWaiting = false;
      ["touchend", "click"].forEach((name) => window.removeEventListener(name, wake, true));
    };
    ["touchend", "click"].forEach((name) => window.addEventListener(name, wake, true));
  }

  function hush() {
    window.clearTimeout(quietTimer);
    [scratch, texture].forEach((voice) => { if (voice) voice.gain.gain.setTargetAtTime(0, audio.currentTime, 0.04); });
  }

  const between = ([from, to], share) => from + (to - from) * share;
  // 움직인 만큼 톡톡 떨린다. 종이 골이 메워지면 매끄러워지고, 물감이 두꺼워지면 묵직해진다. 진동이 없는 기기에서는 소리만 난다.
  // 손을 되돌리는 순간에는 붓이 종이에 걸리듯 한 번 더 또렷하다.
  function tick({ gap, length, turn }, distance, fullness, now, isTurned) {
    if (isTurned && now - tickedAt >= 28) {
      sinceTick = 0;
      tickedAt = now;
      buzz(turn);
      return;
    }
    sinceTick += distance;
    if (sinceTick < between(gap, fullness) || now - tickedAt < 28) return;
    sinceTick = 0;
    tickedAt = now;
    buzz(Math.round(between(length, fullness)));
  }

  // distance 는 화면에서 움직인 거리(px), fullness 는 그 자리에 쌓인 정도(0~1), way 는 오가는 길 (0 가는 길, 1 돌아오는 길)
  function rub(medium, distance, fullness = 0.35, way = 0) {
    if (!TEXTURES[medium]) {
      scrub(medium, distance);
      return;
    }
    const time = performance.now();
    const speed = Math.min(1, distance / Math.max(4, Math.min(48, time - rubbedAt)) / FAST);
    rubbedAt = time;
    const { rate, tone, level, back, steady = 0.6, tick: ticks } = TEXTURES[medium];
    if (ticks) tick(ticks, distance, fullness, time, way !== lastWay);
    lastWay = way;
    const [low, soft] = way ? back : [1, 1];
    if (!open()) return;
    const voice = playTexture(medium);
    const now = audio.currentTime;
    voice.source.playbackRate.setTargetAtTime(between(rate, speed), now, 0.03);
    voice.filter.frequency.setTargetAtTime(between(tone, fullness) * (0.85 + speed * 0.3) * low, now, 0.03);
    voice.gain.gain.setTargetAtTime(between(level, fullness) * Math.pow(speed, steady) * soft, now, 0.018);
    window.clearTimeout(quietTimer);
    quietTimer = window.setTimeout(hush, 70);
  }

  function scrub(medium, speed) {
    if (!open()) return;
    openScratch();
    const voice = VOICES[medium] || VOICES.blend;
    const now = audio.currentTime;
    scratch.filter.frequency.setTargetAtTime(voice.frequency * (0.85 + Math.min(1, speed / 40) * 0.4), now, 0.03);
    scratch.filter.Q.value = voice.q;
    scratch.gain.gain.setTargetAtTime(voice.level * Math.min(1, 0.25 + speed / 26), now, 0.02);
    window.clearTimeout(quietTimer);
    quietTimer = window.setTimeout(hush, 70);
  }

  function ring(step, delay = 0, level = 0.075) {
    if (!open()) return;
    const start = audio.currentTime + delay;
    const frequency = BASE_FREQUENCY * Math.pow(2, NOTES[(step % NOTES.length + NOTES.length) % NOTES.length] / 12);
    [[1, 1], [2.01, 0.28], [3.98, 0.09]].forEach(([ratio, share]) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency * ratio;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(level * share, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75 / ratio);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.8);
    });
  }

  function buzz(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  window.Feel = {
    prepare,
    rub,
    hush,
    fill(step) { hush(); ring(step); buzz(8); },
    note: (step) => ring(step, 0, 0.05),
    finish() { [0, 2, 4, 5].forEach((step, index) => ring(step, index * 0.09, 0.06)); buzz([12, 60, 18]); }
  };
})();
