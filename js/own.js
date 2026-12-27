// The sounds of your own body and the mood: footsteps by floor, the rustle of your gear, a heartbeat when badly hurt and the low hit when you die.
// All made in code with the clip maker of js/hits.js, prepared once and then only played. Enemies don't react to any of it (what they hear is in js/enemies.js).
const OWN = {
  step: { sand: 0.125, stone: 0.17, tile: 0.195, rug: 0.09 },      // loudness of a normal step on each floor
  gear: { walk: 0.035, run: 0.085, crouch: 0.015, move: 0.1, buckle: 0.3 },      // rustling while walking, running, sneaking, and when you crouch, stand up or land. buckle: chance of a soft clink while running
  // from: this much health or less. rate: beats per minute at that health and close to death. loud, calm: volume right after a hit and once you have calmed down, over so many seconds
  heart: { from: 50, rate: [82, 122], loud: 0.5, calm: 0.17, over: 14 },
  fail: 0.6, failAt: 0.45,      // when you die: loudness, seconds after the shot
  kinds: 5,
};
// the rugs you can walk on: middle x, z, size along x and z, height of the floor. Placed in js/art.js
const RUGS = [[9.1, -2.5, 1.7, 2.6, 0], [3.1, -3, 3, 2.2, 0], [3.3, -7.3, 1.5, 2.2, 3], [3.1, -2.6, 2.1, 1.4, 3]];
function floorUnder() {
  const { x, y, z } = player; if (RUGS.some(([a, b, w, d, h]) => Math.abs(x - a) < w / 2 && Math.abs(z - b) < d / 2 && Math.abs(y - h) < 0.1)) return 'rug';
  const hit = shootRay([x, y + 0.4, z], [0, -1, 0], true); if (!hit.box) return 'stone'; const k = surfaceAt(hit); return OWN.step[k] ? k : 'stone';
}
function makeOwnSounds(ac, out, { clip, grains, ring, R }) {
  const clips = {}, last = {}, MAKE = {
    // heel, then the sole rolling off
    sand: () => clip(0.26, [{ fade: 0.018, top: 480, low: 50, v: 3.4 }, { at: 0.004, rise: 0.012, fade: 0.026, top: 3200, low: 650, v: 0.75 }, ...grains(14, 0.02, 0.17, 5200, 1300, 0.42), { at: R(0.075, 0.1), rise: 0.02, fade: 0.022, top: 2700, low: 700, v: 0.32 }]),
    stone: () => clip(0.22, [{ fade: 0.013, top: 620, low: 60, v: 3 }, { fade: 0.005, top: 3000, low: 450, v: 1 }, { at: R(0.06, 0.08), rise: 0.012, fade: 0.018, top: 3600, low: 1000, v: 0.3 }, ...grains(5, 0.02, 0.13, 6000, 1800, 0.3)]),
    tile: () => clip(0.24, [{ fade: 0.011, top: 720, low: 80, v: 2.6 }, { fade: 0.0035, top: 4800, low: 700, v: 1.3 }, ...ring([[390, 0.018, 1], [845, 0.011, 0.7]], R(0.9, 1.1), 0.22), { at: R(0.065, 0.085), fade: 0.006, top: 2600, low: 500, v: 0.5 }, { at: 0.03, fade: 0.02, top: 1300, low: 250, v: 0.35 }]),
    rug: () => clip(0.22, [{ fade: 0.024, top: 330, low: 45, v: 4 }, { at: 0.01, rise: 0.02, fade: 0.026, top: 1300, low: 280, v: 0.5 }]),
    // cloth and straps, a soft double swish
    gear: () => clip(0.34, [{ rise: R(0.03, 0.06), fade: 0.035, top: R(2600, 3800), low: 800, v: 1 }, { at: R(0.09, 0.14), rise: 0.04, fade: 0.04, top: R(2000, 3000), low: 600, v: 0.6 }, ...grains(4, 0.03, 0.2, 3500, 900, 0.5)]),
    buckle: () => clip(0.14, ring([[2350, 0.014, 1], [3700, 0.01, 0.6], [5200, 0.006, 0.3]], R(0.9, 1.1), 0.5).concat({ fade: 0.002, top: 8000, low: 2000, v: 0.5 })),
    // lub-dub. The higher tones are for small speakers, which cannot play the low ones
    heart: () => { const thump = (at, k, v) => [{ at, tone: 74 * k, to: 44 * k, glide: 0.03, rise: 0.008, fade: 0.05, v }, { at, tone: 150 * k, to: 95 * k, glide: 0.02, rise: 0.006, fade: 0.026, v: v * 0.65 }, { at, rise: 0.004, fade: 0.018, top: 260, low: 50, v: v * 1.6 }]; return clip(0.6, [...thump(0, 1, 1), ...thump(0.24, 1.18, 0.62)]); },
    // low steel and rumble that fade out slowly, two tones rub against each other
    fail: () => clip(4.6, [{ fade: 0.05, top: 900, low: 60, v: 2.6 }, { rise: 0.02, fade: 0.5, top: 240, low: 30, v: 3 }, { tone: 98, to: 49, glide: 0.09, fade: 0.5, v: 1 }, { tone: 73.4, fade: 0.95, rise: 0.02, v: 0.5 }, { tone: 77.8, fade: 0.85, rise: 0.05, v: 0.4 }, { tone: 146.8, fade: 0.65, rise: 0.02, v: 0.3 }, { tone: 220.6, to: 207.7, glide: 0.8, rise: 0.08, fade: 0.55, v: 0.2 }, { rise: 0.15, fade: 0.55, top: 1500, low: 350, v: 0.12 }]),
  };
  const todo = Object.keys(MAKE).flatMap(k => { clips[k] = []; return Array(k === 'fail' ? 1 : k === 'heart' ? 2 : OWN.kinds).fill(k); }); (function next() { const k = todo.pop(); if (!k) return; clips[k].push(MAKE[k]()); setTimeout(next, 12); })();
  function play(name, vol, { delay = 0, pan = 0, vary = 0.07 } = {}) {
    const all = clips[name]; if (!all.length || vol < 0.003) return null; let i = Math.floor(Math.random() * all.length); if (all.length > 1 && i === last[name]) i = (i + 1) % all.length; last[name] = i;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = all[i]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * vary; g.gain.value = vol; s.connect(g); let tail = g; if (pan && ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan; g.connect(tail); } tail.connect(out); s.start(ac.currentTime + delay); return { s, g };
  }
  const hush = (q, slow) => { if (!q) return; const t = ac.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, slow); try { q.s.stop(t + slow * 6); } catch { /* already over */ } };
  let ending = null, beat = 0, calm = 99, health = 100, left = 1, low = false;
  return {
    clips, play,
    step(speed, land) {      // speed in m/s, land: after a jump or a fall
      const v = Math.min(1.7, speed / TUNE.walk) ** 1.5 * (player.crouched ? 0.6 : 1), kind = floorUnder(), G = OWN.gear, run = player.sprinting; left = -left;
      play(kind, OWN.step[kind] * v * (0.85 + Math.random() * 0.3), { pan: left * 0.1 }); play('gear', land ? G.move : (run ? G.run : player.crouched ? G.crouch : G.walk) * (0.6 + Math.random() * 0.8), { delay: 0.05 + Math.random() * 0.05, pan: -left * 0.15, vary: 0.15 });
      if (run && Math.random() < G.buckle) play('buckle', 0.035 + Math.random() * 0.03, { delay: 0.03, pan: 0.25 }); return kind;
    },
    died() { ending = play('fail', OWN.fail, { delay: OWN.failAt, vary: 0 }); },
    silence() { hush(ending, 0.06); ending = null; },
    // every frame
    update(dt, playing) {
      if (life.health < health) calm = 0; health = life.health; if (!playing || life.over) return; calm += dt; if (player.crouched !== low) { low = player.crouched; play('gear', OWN.gear.move, { vary: 0.15 }); }
      const H = OWN.heart; if (health > H.from) { beat = 0; return; } if ((beat -= dt) > 0) return; const near = 1 - health / H.from;
      beat = 60 / (H.rate[0] + (H.rate[1] - H.rate[0]) * near); play('heart', H.calm + (H.loud - H.calm) * Math.max(0, 1 - calm / H.over), { vary: 0.02 });
    },
  };
}
