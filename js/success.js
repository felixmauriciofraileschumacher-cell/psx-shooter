// The sound of the "Extraction successful" screen: a distorted guitar riff with marching drums, ending on a chord that rings out.
// Values to play with. riff: which one the game plays (march, heavy or victory). volume: loudness. dirt: how distorted the guitars are.
const SUCCESS = { riff: 'heavy', volume: 0.3, dirt: 26, hall: 1.8 };
// Times count in sixteenth notes. chords: [start, length, semitones above low D, 1 = short and muted by the palm]. lead: [start, length, semitones]. end: start of the last chord, which rings for `ring` seconds
const RIFFS = {
  march: { bpm: 112, end: 16, ring: 3, chords: [[0, 2, 0], [2, 1, 0, 1], [3, 1, 0, 1], [4, 1, 0, 1], [5, 1, 0, 1], [6, 2, 3], [8, 1, 0, 1], [9, 1, 0, 1], [10, 2, 5], [12, 2, 3], [14, 2, 10], [16, 0, 0]], lead: [[16, 0, 24]],
    kick: [0, 6, 8, 12, 16], snare: [2, 3, 4, 7, 8, 10, 11, 12, 13, 14, 14.5, 15, 15.5, 16] },
  heavy: { bpm: 88, end: 14, ring: 3.4, chords: [[0, 3, 0], [3, 1, 0, 1], [4, 2, 3], [6, 1, 0, 1], [7, 1, 0, 1], [8, 3, 5], [11, 1, 0, 1], [12, 2, 1], [14, 0, 0]], lead: [],
    kick: [0, 3, 6, 7, 8, 11, 14], snare: [4, 12, 13, 13.5, 14] },
  victory: { bpm: 120, end: 16, ring: 3.2, chords: [[0, 1, 0, 1], [1, 1, 0, 1], [2, 1, 0, 1], [3, 1, 0, 1], [4, 3, 8], [7, 1, 8, 1], [8, 1, 8, 1], [9, 1, 8, 1], [10, 4, 10], [14, 1, 10, 1], [15, 1, 10, 1], [16, 0, 12]], lead: [[4, 6, 27], [10, 6, 29], [16, 0, 31]],
    kick: [0, 4, 8, 10, 16], snare: [0, 1, 2, 3, 4, 6, 7, 8, 10, 11, 12, 13, 14, 14.5, 15, 15.5, 16] } };
// one plucked string (Karplus-Strong), added to the samples in `d`. from, to: seconds
function pluck(d, sr, from, to, hz, loud, muted) {
  const soft = muted ? 0.5 : 0.16, total = sr / hz - soft, n = Math.floor(total - 0.2), frac = total - n, ap = (1 - frac) / (1 + frac), line = new Float32Array(n), keep = 10 ** (-3 / (hz * (muted ? 0.28 : 12))), pick = Math.max(1, Math.round(n * 0.14)), raw = new Float32Array(n);
  let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * (muted ? 0.3 : 0.6); raw[i] = low; } for (let i = 0; i < n; i++) line[i] = raw[i] - raw[(i + n - pick) % n];
  let p = 0, before = 0, x1 = 0, y1 = 0; const a = Math.round(from * sr), b = Math.min(d.length, Math.round(to * sr)), fade = sr * 0.006;
  for (let i = a; i < b; i++) { const v = line[p], x = keep * (v + (before - v) * soft), y = ap * (x - y1) + x1; before = v; x1 = x; y1 = y; line[p] = y; if (++p === n) p = 0; d[i] += v * loud * Math.min(1, (b - i) / fade); }
}
// plays it on `ac` into `out`, returns a function that fades it out early
function playSuccess(ac, out, name = SUCCESS.riff) {
  const R = RIFFS[name], sr = ac.sampleRate, step = 15 / R.bpm, last = R.end * step, length = last + R.ring, t0 = ac.currentTime + 0.05, all = [];
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filter = (type, hz, q = 0.7, db = 0) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; f.gain.value = db; return f; }, chain = (...n) => n.reduce((a, b) => (a.connect(b), b));
  const main = gain(SUCCESS.volume), wet = gain(0.3), hall = ac.createConvolver(), n = Math.round(sr * SUCCESS.hall), echo = ac.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = echo.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const k = i / n; low += (Math.random() * 2 - 1 - low) * (0.5 - 0.35 * k); d[i] = low * (1 - k) ** 3; } } hall.buffer = echo; main.connect(out); chain(main, hall, wet, out);
  const play = (buffer, at, ...to) => { const s = ac.createBufferSource(); s.buffer = buffer; chain(s, ...to, main); s.start(t0 + at); all.push(s); }, side = p => { const s = ac.createStereoPanner(); s.pan.value = p; return s; };
  const curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; curve[i] = Math.tanh(x * SUCCESS.dirt + 0.25) - Math.tanh(0.25); }
  // amplifier and speaker box
  const amp = (d, pan, loud) => { const b = ac.createBuffer(1, d.length, sr), w = ac.createWaveShaper(), g = gain(loud); b.copyToChannel(d, 0); w.curve = curve; w.oversample = '4x'; g.gain.setValueAtTime(loud, t0 + last + 1.2); g.gain.linearRampToValueAtTime(0, t0 + length); play(b, 0, filter('highpass', 110), filter('peaking', 750, 0.8, 5), w, filter('highpass', 85), filter('peaking', 420, 1, -4), filter('peaking', 2300, 1, 4), filter('lowpass', 4300, 0.8), filter('lowpass', 5200, 0.6), g, side(pan)); };
  for (const s of [-1, 1]) {      // the same riff played twice, left and right, never exactly alike
    const d = new Float32Array(Math.round(length * sr)); for (const [at, len, up, muted] of R.chords) { const from = at * step + Math.random() * 0.007, to = len ? (at + len) * step : length; [0, 7, 12].forEach((k, i) => pluck(d, sr, from + i * 0.004, to, 73.42 * 2 ** ((up + k) / 12 + s * 0.0022), [0.2, 0.16, 0.1][i], muted)); } amp(d, s * 0.75, 0.24);
  }
  if (R.lead.length) { const d = new Float32Array(Math.round(length * sr)); for (const [at, len, up] of R.lead) pluck(d, sr, at * step, len ? (at + len) * step : length, 73.42 * 2 ** (up / 12), 0.3); amp(d, 0, 0.13); }
  const hit = (sec, make) => { const b = ac.createBuffer(1, Math.round(sec * sr), sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = make(i / sr); return b; }, noise = () => Math.random() * 2 - 1;
  const kick = hit(0.45, t => Math.sin(6.283 * (50 * t + 5.5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 9) + noise() * Math.exp(-t * 260) * 0.4), snare = hit(0.28, t => noise() * Math.exp(-t * 17) * 0.75 + Math.sin(6.283 * 195 * t) * Math.exp(-t * 28) * 0.6), crash = hit(2.4, t => noise() * Math.exp(-t * 2.2) * Math.min(1, t * 400));
  for (const at of R.kick) play(kick, at * step, gain(at === R.end ? 0.95 : 0.7)); for (const at of R.snare) play(snare, at * step + Math.random() * 0.005, filter('highpass', 160), filter('lowpass', 7500), gain(at === R.end ? 0.6 : at % 4 ? 0.2 + 0.012 * at : 0.42));
  play(crash, last, filter('highpass', 3800), filter('lowpass', 9500), gain(0.16));
  return () => { const t = ac.currentTime; for (const g of [main, wet]) g.gain.setTargetAtTime(0, t, 0.08); for (const s of all) { try { s.stop(t + 0.6); } catch { /* already over */ } } };
}
