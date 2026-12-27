// Death cries: real recordings (see sounds/CREDITS.md), packed into recordings.js.
// The pitch changes a little each time, and the same clip never plays twice in a row.
const VOICE = { enemy: 0.95, head: 0.8, player: 0.6, call: 0.8, vary: 0.07 };      // volumes; pitch change
const voiceClips = {}, lastClip = {}; let voicesFrom = null;
let voicesWait = null;      // the recordings are most of the download, so start-game.html fetches them after the menu is there. Then this is called again
function loadVoices(ac = voicesWait) {
  if (typeof RECORDINGS === 'undefined') { voicesWait = ac; return; }
  if (!ac || voicesFrom === ac) return; voicesFrom = ac;
  for (const pack in RECORDINGS) { voiceClips[pack] = []; for (const name in RECORDINGS[pack]) { const s = atob(RECORDINGS[pack][name]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); ac.decodeAudioData(b.buffer, clip => voiceClips[pack].push({ name, clip }), () => console.warn('Could not read the recording ' + name)); } }
}
// start: only clips whose name begins with this, who: remembers what they are saying, so it can be cut off
function playVoice(ac, out, pack, { vol, pan = 0, muffled = false, delay = 0, start = '', who = null }) {
  const all = (voiceClips[pack] || []).filter(c => c.name.startsWith(start)), list = all.length > 1 ? all.filter(c => c.name !== lastClip[pack]) : all; if (!list.length) return;
  const c = list[Math.floor(Math.random() * list.length)], s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); lastClip[pack] = c.name;
  s.buffer = c.clip; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * VOICE.vary; f.type = 'lowpass'; f.frequency.value = muffled ? 750 : 9000; g.gain.value = vol; s.connect(f).connect(g);
  if (pan && ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(out); } else g.connect(out);
  s.start(ac.currentTime + delay); if (who) who.saying = { s, g }; return c.name;
}
function hushVoice(ac, who) { const q = who.saying; if (!q) return; who.saying = null; q.g.gain.setTargetAtTime(0, ac.currentTime, 0.015); q.s.stop(ac.currentTime + 0.1); }      // shot in the middle of a word
const enemyCry = (ac, out, { head, vol, pan, muffled }) => playVoice(ac, out, head ? 'enemy-headshot' : 'enemy', { vol: vol * (head ? VOICE.head : VOICE.enemy), pan, muffled });
function playerCry(ac, out) { playVoice(ac, out, 'player', { vol: VOICE.player }); }

// Your own shots: real recordings from sounds/rifle-shot and sounds/pistol-shot. vol: loudness, vary: small pitch change per shot,
// echo: [seconds later, loudness, tone in Hz] for each reflection, short in rooms and long outside.
const SHOTS = {
  rifle: { pack: 'rifle-shot', vol: 1.2, vary: 0.04, inside: [[0.021, 0.16, 1500], [0.047, 0.1, 900]], outside: [[0.19, 0.05, 700]] },
  mcx: { pack: 'mcx-shot', vol: 1.25, vary: 0.03, inside: [[0.021, 0.12, 1500], [0.047, 0.07, 900]], outside: [[0.19, 0.03, 700]] },      // quieter than the KS rifles on purpose
  sr: { pack: 'rifle-shot', vol: 1.5, vary: 0.02, pitch: 0.74, inside: [[0.023, 0.24, 1400], [0.052, 0.15, 850]], outside: [[0.2, 0.12, 750], [0.41, 0.05, 500]] },      // the KS recording, played lower. pitch: 1 = as recorded
  pistol: { pack: 'pistol-shot', vol: 0.78, vary: 0.025, inside: [[0.019, 0.4, 3200], [0.043, 0.28, 2000], [0.085, 0.16, 1200]], outside: [[0.17, 0.16, 1500], [0.34, 0.09, 800]] },
};
function playShot(ac, out, which, inside, delay = 0) {      // false if the recordings are not ready yet
  const S = SHOTS[which], all = voiceClips[S.pack] || []; if (!all.length) return false;
  const list = all.length > 1 ? all.filter(c => c.name !== lastClip[S.pack]) : all, c = list[Math.floor(Math.random() * list.length)], rate = (S.pitch || 1) * (1 + (Math.random() * 2 - 1) * S.vary); lastClip[S.pack] = c.name;
  for (const [late, vol, tone] of [[0, 1, 0], ...(inside ? S.inside : S.outside)]) {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = c.clip; s.playbackRate.value = rate; g.gain.value = S.vol * vol; let end = s;
    if (tone) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tone; s.connect(f); end = f; }
    end.connect(g).connect(out); s.start(ac.currentTime + delay + late);
  }
  return c.name;
}

// Enemy AK-47. Further away it gets quieter, duller and slightly later; behind walls it is muffled.
const AK = { vol: 1.15, vary: 0.04, fade: 0.08, wall: 0.55, near: 14000, far: 2600, muffled: 700, echo: [0.21, 0.16, 900] };      // fade: how fast it gets quieter with distance. near, far, muffled: tone in Hz. echo: seconds later, loudness, tone
function playAk(ac, out, dist, open, pan, delay = 0) {
  const all = voiceClips['ak-shot'] || []; if (!all.length) return false;
  const list = all.filter(c => c.name !== lastClip.ak), c = list[Math.floor(Math.random() * list.length)] || all[0], rate = 1 + (Math.random() * 2 - 1) * AK.vary, v = AK.vol * (open ? 1 : AK.wall) / (1 + dist * AK.fade); lastClip.ak = c.name;
  const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = pan; p.connect(out);
  for (const [late, vol, tone] of [[0, 1, open ? AK.far + (AK.near - AK.far) * Math.max(0, 1 - dist / 25) : AK.muffled], AK.echo]) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = c.clip; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = tone; g.gain.value = v * vol;
    s.connect(f).connect(g).connect(p); s.start(ac.currentTime + delay + dist / 340 + late);
  }
  return c.name;
}

// Only acts on the loudest moments, such as several guns at once, so they don't distort. Everything below 80% passes unchanged.
function limiter(ac) {
  const half = ac.createGain(), w = ac.createWaveShaper(), n = 4097, curve = new Float32Array(n), knee = 0.8;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + (0.98 - knee) * Math.tanh((a - knee) / (0.98 - knee))); }
  half.gain.value = 0.25; w.curve = curve; half.connect(w).connect(ac.destination); return half;
}
