// What a bullet sounds like when it lands, passes your head, and the empty case falling to the floor. All made in code, prepared once and then only played, so shooting stays cheap on phones.
// vol: loudness of each. fade: how fast impacts get quieter per metre. reach: metres after which you hear nothing. wall: share left when a wall is in between.
// ricochet: chance that a bullet whines off, by surface; flat hits do it more often. near: a miss closer to your head than this many metres is heard, close: this near it also cracks. brass: seconds the case falls when you stand
const BANGS = {
  vol: { stone: 0.62, plaster: 0.55, sand: 0.6, tile: 0.5, wood: 0.65, metal: 0.42, soft: 0.6, body: 0.85, ricochet: 0.2, whizz: 0.5, crack: 0.75, brass: 0.12, brassSand: 0.1, magOut: 0.6, magIn: 0.7, bolt: 0.75 },      // the last three: an enemy reloading
  fade: 0.11, reach: 60, wall: 0.45, vary: 0.09, kinds: 4,
  ricochet: { stone: 0.12, metal: 0.22, tile: 0.08 }, near: 1.7, close: 0.7, brass: 0.5,
};
// What the objects in the level are made of: a point inside each one [x, z]. Everything else you can hit is wood, and the rubble in the upper floors of the ruins (above 3.5 m) is stone. New objects: add them here.
const MADE_OF = {
  metal: [[10, 10.5], [18.6, 13.7], [-10.5, -6], [-8.6, -13.5], [13.6, -20], [35.5, -20], [35.5, -16], [-23.5, 9], [-23.5, 13], [-36.5, -12.6], [48.7, 4.2], [11.6, -13.8], [11.7, -6.7]],      // cars, van, truck, burning drum, generator, ammo boxes
  stone: [[2, 10.2], [-9, 2], [4, -18.5], [20, -12], [-23.5, -20.5], [-23.5, -17], [-26.5, 11], [35, 8], [35, 11], [-17.5, -18.6], [29.8, -20], [-17.4, 9.4], [30.2, 12.6], [8.4, 5.2], [-3.7, -10], [15.6, -11.4]],      // barriers, low walls, collapsed house, rubble
  soft: [[0.7, -3.3], [1.3, -9], [1, -3.7]],      // sofa, beds
};
const HOUSE = (x, y, z) => x > 0 && x < 12 && z > -10 && z < 0 && y > -0.1 && y < 5.9;
const madeOf = new Map();
function surfaceAt({ box: b, p: [x, y, z], n }) {
  if (!b) return 'stone';
  if (b.kind === 'prop') { if (!madeOf.has(b)) { let k = b.y0 > 3.5 ? 'stone' : 'wood'; for (const m in MADE_OF) if (MADE_OF[m].some(([u, v]) => u > b.x0 && u < b.x1 && v > b.z0 && v < b.z1)) k = m; madeOf.set(b, k); } return madeOf.get(b); }
  const inside = HOUSE(x + n[0] * 0.12, y + n[1] * 0.12, z + n[2] * 0.12);
  if (b.kind === 'ground') return inside ? 'tile' : x > -5 && x < 17 && z > -15 && z < 7 ? 'stone' : 'sand';      // paving in the courtyards, dirt in the streets
  if (b.kind === 'floor') return n[1] > 0 && inside ? 'tile' : n[1] < 0 ? 'plaster' : 'stone';
  if (b.kind === 'stair') return b.flight === 9 || b.ruin ? 'stone' : 'tile';
  return inside ? 'plaster' : 'stone';
}
function makeHits(ac, out) {
  const rate = ac.sampleRate, clips = {}, last = {}, R = (a, b) => a + Math.random() * (b - a);
  // a sound is a sum of layers: hiss (filtered noise that fades), tones that ring, and grains (small bits falling)
  function clip(len, layers) {
    const n = Math.round(rate * len), d = new Float32Array(n);
    for (const L of layers) {
      const from = Math.round((L.at || 0) * rate); let lo = 0, lo2 = 0, hp = 0, ph = 0; const a = L.top ? 1 - Math.exp(-6.283 * L.top / rate) : 1, h = L.low ? 1 - Math.exp(-6.283 * L.low / rate) : 0, end = Math.min(n, from + Math.round(L.fade * 7 * rate) + Math.round((L.rise || 0) * rate));
      for (let i = from; i < end; i++) {
        const t = (i - from) / rate, e = (L.rise && t < L.rise ? t / L.rise : 1) * Math.exp(-Math.max(0, t - (L.rise || 0)) / L.fade); let v;
        if (L.tone) { const f = L.to ? L.to + (L.tone - L.to) * Math.exp(-t / L.glide) : L.tone; ph += f / rate; v = Math.sin(6.283 * ph + (L.shake ? Math.sin(6.283 * L.shake * t) * 0.9 : 0)); }
        else { const w = Math.random() * 2 - 1; lo += (w - lo) * a; lo2 += (lo - lo2) * a; hp += (lo2 - hp) * h; v = lo2 - hp; }
        d[i] += v * e * L.v;
      }
    }
    let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 200) * 0.95 / (top || 1);
    const b = ac.createBuffer(1, n, rate); b.copyToChannel(d, 0); return b;
  }
  const grains = (count, from, to, top, low, v) => Array.from({ length: count }, () => { const k = Math.random() ** 1.6; return { at: from + (to - from) * k, fade: R(0.002, 0.006), top: top * R(0.6, 1.2), low, v: v * R(0.4, 1) * (1 - k * 0.7) }; });
  const ring = (list, k, v) => list.map(([f, fade, w]) => ({ tone: f * k * R(0.97, 1.03), fade, v: v * w }));
  const bounce = (at, k, v) => [{ at, fade: 0.0015, top: 12000, low: 2500, v: v * 0.6 }, ...[[3900, 0.028, 1], [5650, 0.02, 0.7], [8150, 0.012, 0.45]].map(([f, fade, w]) => ({ at, tone: f * k * R(0.98, 1.02), fade, v: v * w * 0.4 }))];
  const MAKE = {
    stone: () => clip(0.42, [{ fade: 0.003, top: 13000, low: 1500, v: 1.3 }, { fade: 0.022, top: 3800, low: 300, v: 2.2 }, { tone: 170, to: 90, glide: 0.02, fade: 0.025, v: 0.45 }, ...grains(11, 0.05, 0.38, 6500, 1200, 0.5)]),
    plaster: () => clip(0.4, [{ fade: 0.004, top: 6500, low: 700, v: 1.1 }, { fade: 0.03, top: 1900, low: 160, v: 3 }, { tone: 140, to: 80, glide: 0.02, fade: 0.03, v: 0.5 }, ...grains(9, 0.06, 0.36, 3600, 700, 0.55)]),
    sand: () => clip(0.3, [{ fade: 0.018, top: 900, low: 60, v: 4.5 }, { tone: 125, to: 60, glide: 0.02, fade: 0.03, v: 0.7 }, { at: 0.012, rise: 0.01, fade: 0.045, top: 5200, low: 1400, v: 0.55 }]),
    tile: () => clip(0.45, [{ fade: 0.002, top: 15000, low: 2500, v: 1.2 }, { fade: 0.014, top: 6000, low: 700, v: 1.2 }, ...ring([[2650, 0.016, 1], [4150, 0.011, 0.7], [6300, 0.007, 0.5]], R(0.9, 1.12), 0.4), ...grains(10, 0.04, 0.42, 11000, 3000, 0.7)]),
    wood: () => clip(0.3, [{ fade: 0.003, top: 6000, low: 500, v: 1 }, { fade: 0.014, top: 1900, low: 200, v: 2 }, ...ring([[205, 0.04, 1], [470, 0.026, 0.8], [910, 0.014, 0.5]], R(0.88, 1.14), 0.55), ...grains(4, 0.04, 0.2, 3200, 600, 0.35)]),
    metal: () => clip(0.6, [{ fade: 0.002, top: 14000, low: 2000, v: 1.1 }, { fade: 0.012, top: 2600, low: 250, v: 1.4 }, ...ring([[315, 0.05, 0.8], [690, 0.09, 0.7], [1180, 0.11, 0.6], [1930, 0.08, 0.45], [3050, 0.05, 0.3], [4400, 0.03, 0.2]], R(0.86, 1.18), 0.42)]),
    soft: () => clip(0.22, [{ fade: 0.02, top: 700, low: 50, v: 4 }, { tone: 105, to: 60, glide: 0.02, fade: 0.03, v: 0.8 }]),
    body: () => clip(0.26, [{ fade: 0.004, top: 3200, low: 300, v: 1 }, { fade: 0.024, top: 850, low: 70, v: 4.4 }, { tone: 165, to: 62, glide: 0.018, fade: 0.034, v: 1 }, { at: 0.018, fade: 0.02, top: 1900, low: 500, v: 0.7 }]),
    ricochet: () => { const f = R(2300, 3500), len = R(0.09, 0.15); return clip(0.75, [{ tone: f, to: f * R(0.4, 0.55), glide: R(0.16, 0.3), rise: 0.012, fade: len, shake: R(24, 40), v: 0.8 }, { tone: f * 1.51, to: f * 0.7, glide: 0.2, rise: 0.012, fade: len * 0.6, shake: 31, v: 0.25 }, { rise: 0.01, fade: len * 0.7, top: 6000, low: 2200, v: 0.35 }]); },
    whizz: () => clip(0.32, [{ rise: 0.03, fade: 0.04, top: 5200, low: 1500, v: 1 }, { tone: R(1500, 2000), to: R(650, 850), glide: 0.05, rise: 0.025, fade: 0.032, shake: 60, v: 0.16 }]),
    crack: () => clip(0.22, [{ fade: 0.0014, top: 16000, low: 1200, v: 2.2 }, { fade: 0.008, top: 7000, low: 900, v: 1 }, { at: 0.006, rise: 0.01, fade: 0.03, top: 4200, low: 1300, v: 0.5 }]),
    brass: () => { const k = R(0.92, 1.1), L = []; let t = 0, gap = R(0.1, 0.15), v = 1; for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) { L.push(...bounce(t, k, v)); t += gap; gap *= R(0.5, 0.72); v *= R(0.45, 0.65); } return clip(t + 0.12, L); },
    magOut: () => clip(0.24, [{ fade: 0.002, top: 9000, low: 1200, v: 1 }, { fade: 0.01, top: 2600, low: 300, v: 1.3 }, ...ring([[880, 0.016, 0.8], [2150, 0.012, 0.6]], R(0.94, 1.06), 0.4), { at: 0.035, rise: 0.02, fade: 0.03, top: 3000, low: 900, v: 0.35 }]),
    magIn: () => clip(0.26, [{ rise: 0.03, fade: 0.012, top: 2600, low: 700, v: 0.35 }, { at: 0.07, fade: 0.003, top: 8000, low: 900, v: 1.2 }, { at: 0.07, fade: 0.014, top: 1500, low: 160, v: 2.4 }, ...ring([[620, 0.02, 0.8], [1540, 0.014, 0.6]], R(0.94, 1.06), 0.4).map(l => ({ ...l, at: 0.07 }))]),
    bolt: () => clip(0.36, [0, R(0.13, 0.16)].flatMap((at, i) => [{ at, fade: 0.003, top: 11000, low: 1500, v: i ? 1.4 : 0.9 }, { at, fade: 0.013, top: 3000, low: 350, v: i ? 1.8 : 1 }, ...ring([[1250, 0.03, 0.7], [2700, 0.022, 0.6], [4300, 0.014, 0.35]], R(0.95, 1.05), i ? 0.4 : 0.25).map(l => ({ ...l, at }))]).concat([{ at: 0.02, rise: 0.05, fade: 0.03, top: 4200, low: 1500, v: 0.3 }])),
    brassSand: () => clip(0.2, [{ fade: 0.006, top: 2600, low: 300, v: 1 }, { at: R(0.07, 0.11), fade: 0.005, top: 2200, low: 300, v: 0.4 }]),
  };
  // prepare them one by one between two frames, so nothing stutters
  const todo = Object.keys(MAKE).flatMap(k => { clips[k] = []; return Array(BANGS.kinds).fill(k); }); (function next() { const k = todo.pop(); if (!k) return; clips[k].push(MAKE[k]()); setTimeout(next, 12); })();
  function play(name, { vol = 1, pan = 0, top = 0, delay = 0, pitch = 1 } = {}) {
    const all = clips[name]; if (!all.length || vol < 0.004) return; let i = Math.floor(Math.random() * all.length); if (i === last[name]) i = (i + 1) % all.length; last[name] = i;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = all[i]; s.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * BANGS.vary); g.gain.value = vol * BANGS.vol[name]; let end = s;
    if (top) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = top; s.connect(f); end = f; } end.connect(g); let tail = g; if (pan && ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan; g.connect(tail); } tail.connect(out); s.start(ac.currentTime + delay); return name;
  }
  const where = p => { const dx = p[0] - head.x, dz = p[2] - head.z, flat = Math.hypot(dx, dz), dist = Math.hypot(flat, p[1] - head.y); return { dist, pan: flat > 0.5 ? Math.max(-0.85, Math.min(0.85, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / flat)) : 0 }; };
  // a sound somewhere in the level: quieter, duller and a little later the further away it is. open: nothing in between
  function at(name, p, open = true, o = {}) { const { dist, pan } = where(p); if (dist > BANGS.reach) return; return play(name, { vol: (o.vol || 1) * (open ? 1 : BANGS.wall) / (1 + dist * BANGS.fade), pan, top: open ? Math.max(1800, 16000 / (1 + dist * 0.09)) : 900, delay: dist / 340 + (o.delay || 0), pitch: o.pitch }); }
  return {
    clips, play, maker: { clip, grains, ring, R },      // js/own.js uses the same maker
    // a bullet lands in the level. mine: your own shot, so you see the place
    impact(hit, dir, mine) {
      const p = hit.p.map((v, i) => v + hit.n[i] * 0.05), open = mine || clearLine([head.x, head.y, head.z], p), kind = surfaceAt(hit); at(kind, p, open);
      const flat = dir ? 1 - Math.abs(dir[0] * hit.n[0] + dir[1] * hit.n[1] + dir[2] * hit.n[2]) : 0.5; if (open && Math.random() < (BANGS.ricochet[kind] || 0) * (0.4 + 1.6 * flat)) at('ricochet', p, open, { delay: 0.015 });
      return kind;
    },
    body(p) { at('body', p); },
    // an enemy changes the magazine. It stops if you shoot them halfway
    reload(t) { for (const [name, share] of [['magOut', 0.12], ['magIn', 0.62], ['bolt', 0.88]]) setTimeout(() => { if (t.reloading && !life.over && ac.state === 'running') { const p = [t.x, t.y + 1.3, t.z]; at(name, p, clearLine([head.x, head.y, head.z], p)); } }, share * FOE.reload * 1000); },
    // an enemy's bullet flies past: from, dir and t (metres) describe its path
    pass(from, dir, t) {
      const to = [head.x - from[0], head.y - from[1], head.z - from[2]], along = to[0] * dir[0] + to[1] * dir[1] + to[2] * dir[2]; if (along < 1 || along > t) return null;
      const p = from.map((v, i) => v + dir[i] * along), miss = Math.hypot(p[0] - head.x, p[1] - head.y, p[2] - head.z); if (miss > BANGS.near) return null;
      const { pan } = where(p), v = 1 - 0.65 * miss / BANGS.near, delay = along / 700; play('whizz', { vol: v, pan, delay }); if (miss < BANGS.close) play('crack', { vol: v, pan: pan * 0.8, delay }); return miss;
    },
    // the empty case lands to your right, or further away if you stand above a drop
    brass(small) {
      const x = head.x + Math.cos(player.yaw) * 0.7, z = head.z - Math.sin(player.yaw) * 0.7, floor = shootRay([x, head.y, z], [0, -1, 0], true); if (!floor.n || floor.t > 9) return; const kind = surfaceAt(floor), hard = kind === 'tile' || kind === 'stone' || kind === 'metal';
      return play(hard ? 'brass' : 'brassSand', { vol: (kind === 'tile' ? 1.15 : 0.8) / (1 + Math.max(0, floor.t - 1.7) * 0.4), pan: 0.45, delay: BANGS.brass * Math.sqrt(floor.t / 1.65) + Math.random() * 0.06, pitch: small ? 1.16 : 0.96 }) && kind;
    },
  };
}
