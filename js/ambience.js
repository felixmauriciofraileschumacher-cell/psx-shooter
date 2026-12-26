// Village at dusk. The dogs are real recordings (sounds/dogs), the rest is generated and can be swapped for recordings later.
const AMB = {
  wind: 0.24, rumble: 0.1, generator: 0.34,      // constant layers
  chirps: 0.06, quiet: [6, 28],                                // small birds and crickets: volume, and seconds of silence between two calls
  dogs: 0.36, shots: 0.6, moped: 0.13, metal: 0.3,             // occasional sounds
  every: [5, 14],                                              // seconds between occasional sounds
  indoors: 0.6, indoorTone: 750,                               // volume and muffling inside the house
  generatorAt: [11.6, -13.8],                                        // x, z in the level
};
function makeAmbience(ac, out = ac.destination) {
  const rate = ac.sampleRate, node = (type, set = {}) => { const n = ac['create' + type](); for (const k in set) n[k].value = set[k]; return n; };
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  const master = node('Gain', { gain: 0 }), tone = node('BiquadFilter', { frequency: 16000 }); tone.type = 'lowpass'; chain(tone, master, out);
  const filter = (type, frequency, Q = 0.7) => { const f = node('BiquadFilter', { frequency, Q }); f.type = type; return f; };
  const pan = v => { const p = ac.createStereoPanner ? node('StereoPanner', { pan: v }) : node('Gain'); return p; };

  // a loop without an audible seam: the end is blended into the start
  function loop(seconds, make) {
    const n = Math.floor(seconds * rate), x = Math.floor(rate * 0.5), raw = make(n + x), b = ac.createBuffer(1, n, rate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = i < x ? raw[i] * Math.sqrt(i / x) + raw[n + i] * Math.sqrt(1 - i / x) : raw[i];
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s;
  }
  const brown = n => { const d = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; } return d; };
  const pink = n => { const d = new Float32Array(n); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + 0.03 * w; b = 0.963 * b + 0.08 * w; c = 0.57 * c + 0.3 * w; d[i] = (a + b + c) * 0.5; } return d; };
  // slow, uneven swelling
  const swell = (param, depth, ...speeds) => speeds.forEach(f => { const o = node('Oscillator', { frequency: f }), g = node('Gain', { gain: depth / speeds.length }); o.connect(g); g.connect(param); o.start(ac.currentTime); });

  const windVol = node('Gain', { gain: AMB.wind * 0.55 }), windTone = filter('lowpass', 420); chain(loop(11, pink), windTone, windVol, tone);
  swell(windVol.gain, AMB.wind * 0.4, 0.071, 0.113, 0.19); swell(windTone.frequency, 220, 0.071, 0.133);
  const whistle = node('Gain', { gain: AMB.wind * 0.05 }), whistleTone = filter('bandpass', 720, 9); chain(loop(7, pink), whistleTone, whistle, pan(-0.4), tone); swell(whistle.gain, AMB.wind * 0.05, 0.083, 0.147); swell(whistleTone.frequency, 160, 0.097);
  chain(loop(13, brown), filter('lowpass', 140), node('Gain', { gain: AMB.rumble }), tone);
  // a diesel generator somewhere down the street
  const genVol = node('Gain', { gain: 0 }), genPan = pan(0), chug = node('Gain', { gain: 0.7 });
  for (const [f, v] of [[49, 0.5], [73.5, 0.25], [98.6, 0.3]]) { const o = node('Oscillator', { frequency: f }); o.type = 'sawtooth'; chain(o, node('Gain', { gain: v }), chug); o.start(ac.currentTime); }
  { const o = node('Oscillator', { frequency: 12.3 }); const g = node('Gain', { gain: 0.3 }); o.connect(g); g.connect(chug.gain); o.start(ac.currentTime); }
  chain(chug, filter('lowpass', 330), genVol, genPan, tone);

  // occasional sounds go through an echo, which places them far away between buildings
  const far = node('Gain'), echo = ac.createDelay(1), back = node('Gain', { gain: 0.38 }), echoTone = filter('lowpass', 1100); echo.delayTime.value = 0.27; far.connect(tone); chain(far, echo, echoTone, back, tone); back.connect(echo);
  const noiseBuf = (() => { const b = ac.createBuffer(1, rate, rate), d = b.getChannelData(0); for (let i = 0; i < rate; i++) d[i] = Math.random() * 2 - 1; return b; })();
  function puff(t, len, frequency, vol, side, type = 'lowpass', Q = 0.7) { const s = ac.createBufferSource(), g = node('Gain', { gain: 0 }); s.buffer = noiseBuf; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); chain(s, filter(type, frequency, Q), g, pan(side), far); s.start(t, Math.random() * 0.4, len + 0.05); }
  const side = () => Math.random() * 1.6 - 0.8, few = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const events = {
    // real recordings from sounds/dogs: a short group of barks, never the same one twice in a row. Sometimes a second dog answers from elsewhere
    dogs(t) {
      const all = voiceClips.dogs || []; let where = side();
      for (let k = Math.random() < 0.3 ? 2 : 1; k--; where = where > 0 ? where - 0.9 : where + 0.9) {
        const list = all.filter(c => c.name !== lastClip.dogs); if (!list.length) return; const c = list[Math.floor(Math.random() * list.length)]; lastClip.dogs = c.name;
        const s = ac.createBufferSource(), speed = 0.92 + Math.random() * 0.16; s.buffer = c.clip; s.playbackRate.value = speed;
        chain(s, filter('lowpass', 1800 + Math.random() * 1400), node('Gain', { gain: AMB.dogs * (0.5 + Math.random() * 0.5) }), pan(where), far); s.start(t); t += c.clip.duration / speed * (0.6 + Math.random() * 0.5);
      }
    },
    shots(t) { const s = side(), v = AMB.shots * (0.4 + Math.random() * 0.6), auto = Math.random() < 0.5; for (let k = auto ? few(4, 9) : few(1, 4); k--; t += auto ? 0.1 : 0.35 + Math.random() * 0.6) puff(t, 0.22, 420, v, s); },
    moped(t) {
      const o = node('Oscillator'), g = node('Gain', { gain: 0 }), p = pan(-0.8), dir = Math.random() < 0.5 ? 1 : -1; o.type = 'sawtooth'; o.frequency.setValueAtTime(92, t); o.frequency.linearRampToValueAtTime(118, t + 3); o.frequency.linearRampToValueAtTime(84, t + 7);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(AMB.moped, t + 3.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 7.5); if (p.pan) { p.pan.setValueAtTime(-0.8 * dir, t); p.pan.linearRampToValueAtTime(0.8 * dir, t + 7); } chain(o, filter('lowpass', 600), g, p, far); o.start(t); o.stop(t + 7.6);
    },
    metal(t) { const s = side(); for (let k = few(1, 3); k--; t += 0.25 + Math.random() * 0.5) for (const f of [410, 1130, 1740]) puff(t, 0.35, f, AMB.metal * (0.6 + Math.random() * 0.8) * 3, s, 'bandpass', 28); },
  };
  // one call of a bird or cricket: 1 to 4 chirps of a few quick pulses. Every call has its own pitch, speed, rhythm, direction and distance, so none sounds like the one before
  function chirp(t) {
    const any = (a, b) => a + Math.random() * (b - a), pitch = any(3000, 5200), pulses = few(1, 5), pulse = any(0.018, 0.05), rest = pulse * any(1.3, 2), bend = any(-0.12, 0.12), pause = any(0.18, 0.7), o = node('Oscillator'), g = node('Gain', { gain: 0 });
    for (let k = few(1, 4); k--; t += pause * any(0.7, 1.6)) for (let i = few(Math.max(1, pulses - 1), pulses + 1); i--; t += rest) {
      const f = pitch * any(0.97, 1.03); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1 + bend), t + pulse); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + pulse * 0.4); g.gain.linearRampToValueAtTime(0, t + pulse);
    }
    chain(o, g, node('Gain', { gain: AMB.chirps * any(0.3, 1) }), pan(side()), Math.random() < 0.4 ? far : tone); o.start(); o.stop(t + 0.1);
  }
  let wait = 3, calm = 4, last = '', volume = 1;
  return {
    events, chirp,
    setVolume(v) { volume = v; },
    // called every frame. `playing` is false in the menu, where it drops to a murmur
    update(dt, playing, inside) {
      const now = ac.currentTime, level = volume * (inside ? AMB.indoors : 1) * (playing ? 1 : 0.35);
      master.gain.setTargetAtTime(level, now, 0.25); tone.frequency.setTargetAtTime(inside ? AMB.indoorTone : 16000, now, 0.18);
      const dx = AMB.generatorAt[0] - head.x, dz = AMB.generatorAt[1] - head.z, d = Math.hypot(dx, dz); genVol.gain.setTargetAtTime(AMB.generator / (1 + d * 0.16), now, 0.1);
      if (genPan.pan) genPan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(1, d))), now, 0.05);
      if (ac.state === 'running' && (calm -= dt) <= 0) { chirp(now + 0.05); calm = AMB.quiet[0] + Math.random() ** 1.5 * (AMB.quiet[1] - AMB.quiet[0]); }
      if (playing && (wait -= dt) <= 0) { const names = Object.keys(events).filter(n => n !== last); last = names[Math.floor(Math.random() * names.length)]; events[last](now + 0.05); wait = AMB.every[0] + Math.random() * (AMB.every[1] - AMB.every[0]); }
    },
  };
}
