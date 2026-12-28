// 칠할 때의 소리와 진동. 소리는 파일 없이 바로 만들어 낸다.
//   종이를 긁는 소리는 손의 빠르기를 따라가고, 칸을 채우면 색마다 정해진 음이 울린다.
(function() {
  // 다섯 음만 쓰면 어떤 순서로 울려도 어울린다.
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16];
  const BASE_FREQUENCY = 392;
  const VOICES = {
    pencil: { frequency: 3100, q: 0.7, level: 0.05 },
    crayon: { frequency: 1900, q: 0.5, level: 0.06 },
    marker: { frequency: 1150, q: 1.1, level: 0.032 },
    air: { frequency: 5200, q: 0.4, level: 0.022 },
    metal: { frequency: 1500, q: 1.4, level: 0.026 },
    glitter: { frequency: 6400, q: 1.6, level: 0.05 },
    erase: { frequency: 900, q: 0.6, level: 0.055 },
    blend: { frequency: 640, q: 0.7, level: 0.03 },
    glass: { frequency: 4400, q: 3.2, level: 0.03 },
    oil: { frequency: 780, q: 0.8, level: 0.045 },
    water: { frequency: 520, q: 0.6, level: 0.05 }
  };
  let audio = null;
  let scratch = null;
  let quietTimer = 0;

  function open() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    if (!audio) {
      // 듣고 있던 음악을 끊지 않고 함께 울리며, 무음 스위치를 따른다 (Safari).
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
      audio = new Context();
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
    if (audio.state === "suspended") audio.resume().catch(() => {});
    return audio;
  }

  function hush() {
    window.clearTimeout(quietTimer);
    if (scratch) scratch.gain.gain.setTargetAtTime(0, audio.currentTime, 0.04);
  }

  function rub(medium, speed) {
    if (!open()) return;
    const voice = VOICES[medium] || VOICES.marker;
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
    rub,
    hush,
    fill(step) { hush(); ring(step); buzz(8); },
    note: (step) => ring(step, 0, 0.05),
    finish() { [0, 2, 4, 5].forEach((step, index) => ring(step, index * 0.09, 0.06)); buzz([12, 60, 18]); }
  };
})();
