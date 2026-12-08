// Synthesised ambience: wind, lake, waterfall, birds. No audio files. Context starts on the first user gesture.
export function createAudio() {
  let ctx = null, master, dest, wind, lake, fall, fallLow, nextBird = 0, muted = false;
  const buffer = (kind) => {
    const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w * 0.5; }
    return b;
  };
  const layer = (kind, type, freq, q) => {
    const src = ctx.createBufferSource(); src.buffer = buffer(kind); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(master); src.start(); return { f, g };
  };
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; dest = ctx.createMediaStreamDestination();
    master.connect(ctx.destination); master.connect(dest);
    wind = layer('brown', 'bandpass', 500, 0.7); lake = layer('white', 'bandpass', 1500, 0.5);
    fall = layer('white', 'bandpass', 2400, 0.35); fallLow = layer('brown', 'lowpass', 260, 0.7);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 220; lfo.connect(lg).connect(wind.f.frequency); lfo.start();
  }
  function chirp(pan) {
    const t0 = ctx.currentTime, p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(master);
    const base = 2300 + Math.random() * 1700;
    for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.13;
      o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), t + 0.08);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.1);
      o.connect(g).connect(p); o.start(t); o.stop(t + 0.12);
    }
  }
  /** cam: THREE.Vector3, fallBase: THREE.Vector3, lakeDist: horizontal distance to the lake centre */
  function update(cam, fallBase, lakeDist) {
    if (!ctx) return;
    const T = ctx.currentTime, set = (n, v) => n.gain.setTargetAtTime(v, T, 0.3);
    const dFall = cam.distanceTo(fallBase), high = Math.min(1, Math.max(0, (cam.y - 10) / 90));
    set(wind.g, 0.1 + 0.3 * high);
    set(lake.g, 0.045 * Math.max(0, 1 - lakeDist / 140));
    set(fall.g, 0.5 * Math.exp(-dFall / 45)); set(fallLow.g, 0.9 * Math.exp(-dFall / 70));
    if (T > nextBird && cam.y < 70) { chirp(Math.random() * 2 - 1); nextBird = T + 3 + Math.random() * 8; }
  }
  function toggleMute() { muted = !muted; if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.1); return muted; }
  return { ensure, update, toggleMute, get stream() { return dest && dest.stream; } };
}
