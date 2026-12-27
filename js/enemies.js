// Enemy senses, aiming and shooting, plus player health. No graphics here.
// guard (stand or stroll) -> look (heard something) -> hunt (come looking) -> fight (saw you) -> hunt again, then home.
const FOE = {
  sight: 16, cone: 1.05, near: 1.3,            // metres, half the viewing angle in radians, always noticed within `near`
  noticeBase: 0.2, noticePerMetre: 0.045,      // seconds to notice you: longer from far away, or if you crouch
  react: [0.4, 0.6], reactAgain: [0.2, 0.35],  // pause between noticing you and shooting
  turn: 4, burst: [2, 3], gap: 0.1, rest: [0.7, 1.2],
  spread: [0.045, 0.13], firstSpread: [0.09, 0.24], movingSpread: 0.03,   // aim error [up close, far away]; the first shot is wilder
  close: 3, far: 11,                           // the distances those two values apply at
  damage: { legs: 30, body: 55, head: 100 }, flinch: 0.6,   // you have 100 health; being hit interrupts an enemy
  still: 0.65, running: 1.6, edge: 0.5,       // how fast you are noticed when motionless, sprinting, or at the edge of their view
  dark: 0.3, lit: 0.6, darkNear: [2, 5],      // how fast you are noticed in full darkness (1 = no difference), the light that counts as fully lit, and the distances in metres between which darkness starts to help
  lookFor: 12,
  stroll: 1.1, hunt: 2.1, rush: 2.9, hunters: 2, holdOff: [0.8, 2.5], search: [3, 6],   // speeds, how many come at once, pauses
  mag: [14, 22], reload: 2.6,                  // shots until an enemy has to reload, and the seconds it takes: your moment to move
  gain: 4.5, slow: 6,                          // m/s that they gain or lose per second when they start or stop
  hearSprint: 8, hearStep: 6, hearSlow: 3.5, hearCrouch: 1.5, hearDoor: 5, hearAK: 25, wall: 0.65,
  nearMiss: 1.5, guess: { off: 0.35, far: [0.4, 0.75] },      // your bullet passes this close to a head, or hits this close to a body: they notice it. guess: they only know roughly where it came from: radians to either side, and the share of the real distance they go to look
};
const life = { health: 100, over: null, time: 0, events: [], walked: 0 };
// how well lit the player is, 0 to 1. js/main.js connects `measure` to the real lights
const exposure = { value: 1, wait: 0, measure: null };
function seenInLight(dist) { const [a, b] = FOE.darkNear, help = Math.max(0, Math.min(1, (dist - a) / (b - a))); return 1 - (1 - FOE.dark) * (1 - exposure.value) * help; }
const between = ([a, b]) => a + Math.random() * (b - a);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function resetFoe(t) {
  [t.x, t.y, t.z] = t.home;
  Object.assign(t, { rot: t.base, heading: t.base, hits: 0, down: false, jolt: false, kick: false, hurt: { dir: [0, 0, 1], part: 'body' }, state: 'guard', notice: 0, wary: false, seen: false, spot: null, guess: null, since: 0, wait: 0, shots: 0, quiet: 0, ouch: 0, left: Math.round(between(FOE.mag)), reloading: 0, first: true, pitch: 0, phase: Math.random() * 6, think: Math.random() * 0.05, path: null, goal: null, hold: 0, pause: 2 + Math.random() * 4, away: false, moving: 0, pace: 0, running: false, rise: 0, hip: null, chest: null, look: null, mood: 0, eyeing: false, dip: 0, fore: 0, aside: 0, stuck: 0, repath: 0 });
}
// put everyone in place. With no number given, picks a random layout, never the same one twice running.
function useLayout(n) {
  if (n === undefined) do n = Math.floor(Math.random() * LEVEL.layouts.length); while (n === life.layout);
  life.layout = n;
  LEVEL.layouts[n].forEach(([x, y, z, tx, tz, px, pz], i) => { const t = targets[i]; t.home = [x, y, z]; t.base = Math.atan2(tx - x, tz - z); t.trip = px === undefined ? null : [px, pz]; resetFoe(t); });
}
useLayout();
// put the player at one of the starting points. With no number given, picks a random one, never the same one twice running.
function useStart(n) {
  const all = LEVEL.starts || [LEVEL.start]; if (n === undefined) do n = Math.floor(Math.random() * all.length); while (n === life.start && all.length > 1);
  life.start = n; const S = all[n];
  Object.assign(player, S, { pitch: 0, vx: 0, vy: 0, vz: 0, h: TUNE.stand, crouched: false, eye: S.y + TUNE.stand - 0.12, lean: 0, duck: 0, slow: 1 });
  Object.assign(head, { x: player.x, y: player.eye, z: player.z });
}
useStart();

// can a straight line get from a to b without hitting the house?
function clearLine(a, b) {
  const d = b.map((v, i) => v - a[i]), len = Math.hypot(...d);
  return shootRay(a, d.map(v => v / len), true).t >= len - 0.02;
}
const eyeOf = t => [t.x, t.y + 1.6, t.z];
const chest = () => [player.x + (head.x - player.x) * 0.4, player.eye - 0.4, player.z + (head.z - player.z) * 0.4];
// the part of the player this enemy can see, or null
function visiblePart(t) {
  const c = chest(), dx = head.x - t.x, dz = head.z - t.z, dist = Math.hypot(dx, dz, head.y - t.y - 1.6);
  if (dist > FOE.sight) return null;
  const off = Math.abs(wrap(Math.atan2(dx, dz) - t.rot)); if (off > FOE.cone * (t.state === 'guard' ? 1 : 1.25) && dist > FOE.near) return null;
  const e = eyeOf(t); if (clearLine(e, c)) return c; const h = [head.x, head.y, head.z]; return clearLine(e, h) ? h : null;
}

// something made a sound: enemies in range turn towards it
let foesOff = false;      // "Disable enemies" in the Dev settings: they spawn and can be killed, but stand still and never react
function makeNoise(x, y, z, range, from) {
  if (foesOff) return;
  for (const t of targets) {
    if (t.down || t === from || t.state === 'fight') continue;
    const d = Math.hypot(x - t.x, z - t.z) + Math.abs(y - t.y) * 1.5; if (d > range) continue;
    if (d > range * FOE.wall && !clearLine(eyeOf(t), [x, y + 1.4, z])) continue;
    if (t.state !== 'hunt') { t.state = 'look'; t.hold = between(FOE.holdOff); } else t.goal = null;
    t.wary = true; t.spot = [x, y + 1.3, z]; t.since = 0; t.guess = null;
  }
}
// Your bullet flew from `from` in direction `dir` for `len` metres, where it hit something (or not). Whoever it nearly hit is startled and comes looking, but only roughly in your direction. Hearing the gun itself (makeNoise) tells them exactly where you are
function nearMiss(from, dir, len, struck) {
  if (foesOff) return;
  for (const t of targets) {
    if (t.down || t === struck || t.state === 'fight' || t.wary && t.since < 2 && t.state !== 'guard') continue;      // someone who has just heard something keeps to that
    const e = eyeOf(t), along = Math.max(0, Math.min(len, e.reduce((s, v, i) => s + (v - from[i]) * dir[i], 0))), at = k => from.map((v, i) => v + dir[i] * k), end = at(len), body = Math.max(t.y + 0.2, Math.min(e[1], end[1]));
    const p = Math.hypot(...at(along).map((v, i) => v - e[i])) < FOE.nearMiss ? at(Math.min(along, len - 0.05)) : Math.hypot(end[0] - t.x, end[1] - body, end[2] - t.z) < FOE.nearMiss ? at(len - 0.05) : null;
    if (!p || !clearLine(e, p)) continue;      // the wall in between took it
    const way = Math.atan2(from[0] - t.x, from[2] - t.z); t.guess = { way, far: Math.hypot(from[0] - t.x, from[2] - t.z), tries: 8 }; t.spot = [t.x + Math.sin(way), t.y + 1.3, t.z + Math.cos(way)];
    t.state = 'look'; t.path = t.goal = null; t.hold = between(FOE.holdOff); t.wary = true; t.since = 0;
  }
}
// where to go and look after a near miss: a place they can walk to without a long detour. One try at a time while they look around, because finding a way takes a few milliseconds. No luck: they search where they stand
function guessSpot(t) {
  const G = t.guess, a = G.way + (Math.random() * 2 - 1) * FOE.guess.off, d = G.far * between(FOE.guess.far) * (0.3 + G.tries * 0.0875), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, y = NAV.floorAt(x, z, t.y); if (!--G.tries) t.guess = null;
  if (y < -5 || !NAV.clear(x, z, y)) return; const r = NAV.route([t.x, t.y, t.z], [x, y, z], doorBetween); let long = 0, q = t; for (const n of r || []) { long += Math.hypot(n.x - q.x, n.z - q.z); q = n; }
  if (r && long < d * 1.5 + 3) { t.spot = [x, y + 1.3, z]; t.guess = null; }
}
// is an open door between two points? Doors that are still opening count as fully open. Moving away from a door is always allowed
const ROOM = LEAF.foe + LEAF.half + 0.06;
function doorBetween(x0, z0, x1, z1, y) {
  for (const d of LEVEL.doors) {
    if (d.slide || !d.open || y + 1.75 <= d.y || y >= d.y + d.h) continue;
    const hx = d.axis === 'x' ? d.from : d.at, hz = d.axis === 'x' ? d.at : d.from, L = Math.hypot(x1 - x0, z1 - z0); if (Math.hypot(x0 - hx, z0 - hz) > d.to - d.from + ROOM + L) continue;
    const start = leafGap(d, x0, z0, 1).dist, n = Math.max(1, Math.ceil(L / 0.15)); for (let i = 1; i <= n; i++) { const g = leafGap(d, x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 1).dist; if (g < ROOM && g < start) return true; }
  }
  return false;
}
// walk along a route towards a point. Returns true on arrival, or when there is no way through.
function walkTo(t, goal, speed, dt) {
  t.repath -= dt;
  if (!t.path || !t.goal || Math.hypot(goal[0] - t.goal[0], goal[2] - t.goal[2]) > 0.6) {
    if (t.repath > 0) return false; t.repath = 0.4; t.goal = [...goal]; t.path = NAV.route([t.x, t.y, t.z], goal, doorBetween); t.stuck = 0;
    if (!t.path) {      // shut in by an open door: close it and try again. Otherwise there is no way
      const by = leaves(t.y, t.y + 1.75).find(d => d.open && d.swing === 1 && leafGap(d, t.x, t.z).dist < 0.8); if (!by) return true;
      by.open = by.foe = false; by.jam = 0; life.events.push({ type: 'door', from: t }); return false;
    }
  }
  // aim for the furthest point ahead that can be reached in a straight line
  t.trim = (t.trim || 0) - dt; if (t.trim <= 0) { t.trim = 0.15; for (let i = Math.min(8, t.path.length - 1); i > 0; i--) if (NAV.straight(t.x, t.z, t.y, t.path[i]) && !doorBetween(t.x, t.z, t.path[i].x, t.path[i].z, t.y)) { t.path.splice(0, i); break; } if (doorBetween(t.x, t.z, t.path[0].x, t.path[0].z, t.y)) { t.path = null; return false; } }      // a door opened across the route: find another way
  const n = t.path[0], dx = n.x - t.x, dz = n.z - t.z, d = Math.hypot(dx, dz);
  if (d < 0.08) { t.path.shift(); if (!t.path.length) { t.path = null; t.goal = null; return true; } return false; }
  // doors on the way: open them and wait until they have swung clear. Someone holding the door: give up after a while
  const wait = most => { t.held = (t.held || 0) + dt; if (t.held < most) return false; t.held = 0; t.path = t.goal = null; return true; };
  for (const k of LEVEL.doors) {
    if (k.slide) continue;
    if (Math.abs(k.y - t.y) > 1 || (k.open && k.swing === 1)) continue;
    const b = doorBox(k), ahead = [[t.x + dx / d * 0.5, t.z + dz / d * 0.5], [t.x + dx / d * 0.25, t.z + dz / d * 0.25]];
    if (!ahead.some(([x, z]) => x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3)) continue;
    const at = k.axis === 'x' ? t.z : t.x, to = k.axis === 'x' ? n.z : n.x; if ((at - k.at) * (to - k.at) > 0 && Math.abs(to - k.at) > 0.1) continue;
    if (!k.open) { openDoor(k, at, true); life.events.push({ type: 'door', from: t }); }
    else if ([0.15, 0.3, 0.45, 0.6, 0.75, 0.9].every(s => leafGap(k, t.x + dx / d * s, t.z + dz / d * s).dist > LEAF.foe + LEAF.half)) continue;      // already clear
    return wait(3);
  }
  // speed up gradually, slow down before the end, and don't run off sideways while still turning around
  let left = d; for (let i = 1; i < t.path.length && left < 1; i++) left += Math.hypot(t.path[i].x - t.path[i - 1].x, t.path[i].z - t.path[i - 1].z);
  const want = Math.min(speed, 0.25 + Math.sqrt(2 * FOE.slow * 0.7 * Math.max(0, left - 0.08))) * (0.7 + 0.3 * Math.cos(wrap(Math.atan2(dx, dz) - t.rot))); t.pace = want > t.pace ? Math.min(want, t.pace + FOE.gain * dt) : Math.max(want, t.pace - FOE.slow * dt);
  const step = Math.min(d, t.pace * dt), nx = t.x + dx / d * step, nz = t.z + dz / d * step;
  // a door that is still moving: don't walk into it
  if (leaves(t.y + 0.4, t.y + 1.7).some(k => { if (k.swing === (k.open ? 1 : 0)) return false; const g = leafGap(k, nx, nz).dist; return g < LEAF.foe + LEAF.half && g < leafGap(k, t.x, t.z).dist; })) { wait(1.5); return false; }      // after a while: look for another way
  // a door that stands still is solid too: walk around it
  if (leaves(t.y, t.y + 1.75).some(k => { const g = leafGap(k, nx, nz).dist; return k.open && k.swing === 1 && g < LEAF.foe + LEAF.half && g < leafGap(k, t.x, t.z).dist - 1e-6; })) { t.path = null; return false; }
  t.held = Math.max(0, (t.held || 0) - dt);
  const blocked = targets.some(o => o !== t && !o.down && Math.abs(o.y - t.y) < 1 && Math.hypot(o.x - nx, o.z - nz) < 0.5 && Math.hypot(o.x - nx, o.z - nz) < Math.hypot(o.x - t.x, o.z - t.z)) || Math.hypot(player.x - nx, player.z - nz) < 0.6 && Math.abs(player.y - t.y) < 1;
  if (t.y - NAV.floorAt(nx, nz, t.y) > 0.5) { t.path = t.goal = null; t.trim = 1; return false; }      // never step off an edge: look for the way again, without shortcuts
  if (blocked && t.stuck < 1.2) { t.stuck += dt; return false; }      // wait for the other one, then squeeze past
  if (!blocked) t.stuck = Math.max(0, t.stuck - dt);
  t.x = nx; t.z = nz; t.y = NAV.floorAt(nx, nz, t.y); t.heading = Math.atan2(dx, dz); t.moving = Math.max(0.05, t.pace); t.running = speed === FOE.rush && t.pace > 2;      // running: the rifle is held in front of the chest
  return false;
}
// nobody stops dead: one or two more steps, unless something is in the way
function runOut(t, dt) {
  t.pace = Math.max(0, t.pace - FOE.slow * dt); const step = t.pace * dt, nx = t.x + Math.sin(t.heading) * step, nz = t.z + Math.cos(t.heading) * step; if (t.pace < 0.05) { t.pace = 0; return; }
  const y = NAV.floorAt(nx, nz, t.y), nearer = (x, z) => Math.hypot(x - nx, z - nz) < 0.6 && Math.hypot(x - nx, z - nz) < Math.hypot(x - t.x, z - t.z);
  if (Math.abs(y - t.y) > 0.36 || y - NAV.floorAt(nx, nz, y, 0.16) > 0.3 || !NAV.clear(nx, nz, y) || targets.some(o => o !== t && !o.down && Math.abs(o.y - t.y) < 1 && nearer(o.x, o.z)) || Math.abs(player.y - t.y) < 1 && nearer(player.x, player.z)
    || leaves(t.y, t.y + 1.75).some(k => { const g = leafGap(k, nx, nz).dist; return g < LEAF.foe + LEAF.half + 0.02 && g < leafGap(k, t.x, t.z).dist; })
    || LEVEL.doors.some(k => { if (!k.slide) return false; const b = doorBox(k); return nx > b.x0 - 0.3 && nx < b.x1 + 0.3 && nz > b.z0 - 0.3 && nz < b.z1 + 0.3 && t.y < b.y1 && t.y + 1.7 > b.y0; })) { t.pace = 0; return; }
  t.x = nx; t.z = nz; t.y = y; t.moving = t.pace;
}
// calling out, so you hear what they know. spot: sees you, search: comes looking, lost: gives up, reload: changes the magazine, hit: wounded, once per enemy, down: saw someone die. gap: seconds of silence between two calls, own: the same for one enemy, chance: how often they say it
const CALL = { gap: 1.6, own: 7, chance: { spot: 0.9, search: 0.7, lost: 0.7, reload: 0.6, hit: 0.85, down: 0.85 }, late: { hit: 0.3, down: [0.5, 0.9] } };      // late: seconds until they say it. A second shot that kills comes before that
function callOut(t, what) { if (what === 'spot' && t.ouch > 0) return; if (what !== 'hit' && (life.time < (life.quiet || 0) || (what !== 'down' && life.time < (t.quiet || 0))) || Math.random() > CALL.chance[what]) return; life.quiet = life.time + CALL.gap; t.quiet = life.time + CALL.own; life.events.push({ type: 'call', what, from: t }); }
function startFight(t, react) { if (!t.down) callOut(t, 'spot'); t.state = 'fight'; t.path = t.goal = null; t.wary = true; t.since = 0; t.wait = between(react); t.shots = 0; t.spot = chest(); }
// the nearest alert enemy who could see this one fall says so
function witness(t) {
  const seen = o => { const dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz); return d < FOE.sight && (d < FOE.near || Math.abs(wrap(Math.atan2(dx, dz) - o.rot)) < FOE.cone * 1.25) && clearLine(eyeOf(o), [t.x, t.y + 1, t.z]); };
  return targets.filter(o => o !== t && !o.down && o.state !== 'guard' && seen(o)).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
}
function lateCalls(dt) {
  for (const t of targets) if (!t.down && t.ouch > 0 && (t.ouch -= dt) <= 0) { t.ouch = -1; callOut(t, 'hit'); }
  const f = life.fallen; if (f && life.time > f.at) { life.fallen = null; const o = witness(f.t); if (o) callOut(o, 'down'); }
}
function foeHit(t) { if (foesOff) return; if (t.down) life.fallen = { t, at: life.time + between(CALL.late.down) }; else if (!t.ouch) t.ouch = CALL.late.hit; if (!t.down && t.state !== 'fight') startFight(t, FOE.react); t.shots = 0; t.wait = Math.max(t.wait, FOE.flinch); }

function hurtPlayer(t, part = 'body', share = 1) {
  life.health = Math.max(0, life.health - Math.round(FOE.damage[part] * share)); life.events.push({ type: 'hurt', from: t, part }); gun.climb += 0.012;
  if (!life.health) { life.over = 'lost'; life.events.push({ type: 'dead' }); }
}
function foeFire(t) {
  const o = [t.x, t.y + 1.42, t.z], a = t.spot, d = a.map((v, i) => v - o[i]), len = Math.hypot(...d);
  const k = Math.max(0, Math.min(1, (len - FOE.close) / (FOE.far - FOE.close))), [near0, far0] = t.first ? FOE.firstSpread : FOE.spread;
  const spread = near0 + (far0 - near0) * k + FOE.movingSpread * Math.min(1, Math.hypot(player.vx, player.vz) / TUNE.walk); t.first = false;
  const r = spread * Math.sqrt(Math.random()), q = Math.random() * 6.283, yaw = Math.atan2(d[0], d[2]) + r * Math.cos(q), pitch = Math.asin(d[1] / len) + r * Math.sin(q), c = Math.cos(pitch);
  const way = [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c], p = player, m = chest();
  const parts = [
    { x0: p.x - 0.2, x1: p.x + 0.2, y0: p.y, y1: p.eye - 0.6, z0: p.z - 0.2, z1: p.z + 0.2 },
    { x0: m[0] - 0.22, x1: m[0] + 0.22, y0: p.eye - 0.6, y1: p.eye - 0.15, z0: m[2] - 0.22, z1: m[2] + 0.22 },
    { x0: head.x - 0.12, x1: head.x + 0.12, y0: head.y - 0.15, y1: head.y + 0.1, z0: head.z - 0.12, z1: head.z + 0.12 },
  ];
  let part = 'body', struck = false;      // the last thing the bullet met, set by `see`
  const see = (o, dir, skip) => { const hit = shootRay(o, dir, true, skip); let near = Infinity; parts.forEach((b, i) => { const h = rayBox(o, dir, b); if (h && h.t < near) { near = h.t; part = ['legs', 'body', 'head'][i]; } });
    struck = near < hit.t; if (struck) { hit.t = near; hit.kind = 'player'; hit.p = o.map((v, i) => v + dir[i] * near); } return hit; };
  const { hit, last, dir, passed } = shootPath(o, way, see);
  life.events.push({ type: 'ak', from: t, dir: way, hit }); t.kick = true; t.left--; shootGlass(o, way, hit.t, t); if (passed) shootGlass(hit.p, dir, last.t, t);
  makeNoise(a[0], a[1] - 1.3, a[2], FOE.hearAK, t);     // everyone in earshot turns towards the player
  if (struck) hurtPlayer(t, part, passed ? THROUGH.ak : 1);
}

function updateFoes(dt) {
  if (life.over) return; life.time += dt;
  if (exposure.measure && (exposure.wait -= dt) <= 0) { exposure.wait = 0.1; const [x, y, z] = chest(); exposure.value = Math.min(1, exposure.measure(x, y, z).level / FOE.lit); }
  if (!foesOff) lateCalls(dt);
  // the player's own footsteps
  const speed = Math.hypot(player.vx, player.vz); life.walked += speed * dt;
  if (life.walked > 1.2) { life.walked = 0; makeNoise(player.x, player.y, player.z, player.crouched ? FOE.hearCrouch : player.sprinting ? FOE.hearSprint : gun.aim > 0.5 ? FOE.hearSlow : FOE.hearStep); }

  for (const t of targets) {
    if (t.down) continue;
    if (foesOff) { Object.assign(t, { look: null, mood: 0, eyeing: false, state: 'guard', path: null, goal: null, moving: 0, running: false, pace: 0, notice: 0, seen: false, wary: false, shots: 0, hold: 0, shoved: 0 }); t.pitch -= t.pitch * Math.min(1, 10 * dt); continue; }
    t.think -= dt; t.since += dt; t.phase += dt;
    if (t.think <= 0) {                                 // look around 20 times a second
      t.think += 0.05; if (t.guess) { if (t.state === 'look') guessSpot(t); else t.guess = null; } const part = visiblePart(t), was = t.seen; t.seen = !!part;
      if (part) {
        if (t.state === 'fight') { if (!was && t.since > 1) t.wait = Math.max(t.wait, between(FOE.reactAgain)); t.spot = part; t.since = 0; }
        else {
          const dist = Math.hypot(head.x - t.x, head.z - t.z);
          t.notice += 0.05 / (FOE.noticeBase + dist * FOE.noticePerMetre) * (player.crouched ? 0.6 : 1) * (player.sprinting ? FOE.running : Math.hypot(player.vx, player.vz) < 0.2 ? FOE.still : 1)
            * (1 - (1 - FOE.edge) * Math.min(1, Math.abs(wrap(Math.atan2(head.x - t.x, head.z - t.z) - t.rot)) / FOE.cone)) * (t.wary ? 1.7 : 1) * seenInLight(dist);
          if (t.notice >= 1) startFight(t, t.wary ? FOE.reactAgain : FOE.react);
        }
      } else t.notice = Math.max(0, t.notice - 0.03);
    }
    t.moving = 0; t.running = false; if (t.state === 'guard' && t.orders && t.orders.length) { t.state = 'order'; t.hold = 0; t.path = t.goal = null; }
    // decide where to go
    if (t.state === 'guard') {
      const home = t.home, trip = t.trip, away = Math.hypot(t.x - home[0], t.z - home[2]) + Math.abs(t.y - home[1]);
      const goal = t.away && trip ? [trip[0], home[1], trip[1]] : home;
      if ((t.pause -= dt) <= 0 && (trip || away > 0.3) && walkTo(t, goal, FOE.stroll, dt)) { t.pause = 3 + Math.random() * 4; t.away = !t.away; }
    } else if (t.state === 'look') {
      if ((t.hold -= dt) <= 0) { if (targets.filter(o => !o.down && o.state === 'hunt').length < FOE.hunters || t.backup) { t.state = 'hunt'; t.hold = 0; t.path = t.goal = null; callOut(t, 'search'); } else t.hold = 1 + Math.random(); }
      if (t.state === 'look' && t.since > FOE.lookFor) { t.state = 'guard'; t.pause = 0; }
    } else if (t.state === 'hunt') {
      if (t.hold > 0) { if ((t.hold -= dt) <= 0) { t.state = 'guard'; t.pause = 0; t.away = false; t.path = t.goal = null; callOut(t, 'lost'); } }   // searched, nobody here
      else if (walkTo(t, [t.spot[0], t.spot[1] - 1.3, t.spot[2]], t.fresh ? FOE.rush : FOE.hunt, dt)) { t.hold = between(FOE.search); t.phase = 0; t.fresh = false; t.search = t.rot; }
    }
    else if (t.state === 'order') followOrders(t, dt);
    if (!t.moving && t.pace) runOut(t, dt);
    // turn towards whatever matters
    let aim = t.base + Math.sin(t.phase * 0.5) * 0.4, up = 0, near = false;      // t.mood: how the body looks, 0 relaxed, 1 searching, 2 combat
    if (t.moving) aim = t.heading;
    else if (t.state === 'guard' && t.away === false && t.trip && Math.hypot(t.x - t.home[0], t.z - t.home[2]) > 1) aim = t.heading + Math.sin(t.phase * 0.7) * 0.8;
    else if ((t.state === 'hunt' || t.state === 'order') && t.hold > 0) aim = t.search + Math.sin(t.phase * 1.1) * 2;
    if (t.state === 'look' || t.state === 'fight' || (t.moving && t.state === 'hunt' && Math.hypot(t.spot[0] - t.x, t.spot[2] - t.z) < 4 && Math.abs(t.spot[1] - t.y) < 2)) { const dx = t.spot[0] - t.x, dz = t.spot[2] - t.z; if (Math.hypot(dx, dz) > 0.3) { near = t.state !== 'look'; t.running = false; aim = Math.atan2(dx, dz); up = Math.atan2(t.spot[1] - t.y - 1.42, Math.hypot(dx, dz)); } }
    t.eyeing = t.state === 'guard' && t.seen && t.notice > 0.3; t.look = t.eyeing ? Math.atan2(head.x - t.x, head.z - t.z) : aim; t.mood = t.state === 'guard' ? 0 : t.state === 'fight' || near ? 2 : 1; const off = wrap(aim - t.rot), most = (t.state === 'guard' && !t.moving ? 1 : FOE.turn) * dt; t.rot += Math.max(-most, Math.min(most, off));
    t.pitch += (up - t.pitch) * Math.min(1, 10 * dt); if (t.shoved) { t.moving = t.moving || t.shoved; t.shoved = 0; }

    // out of ammunition: reload, also while searching. The rifle comes down meanwhile
    if (t.reloading) { if ((t.reloading -= dt) <= 0) { t.reloading = 0; t.left = Math.round(between(FOE.mag)); } else if (t.mood === 2) t.mood = 1; }
    else if (t.left <= 0 && !t.shots) { t.reloading = FOE.reload; t.wait = Math.max(t.wait, FOE.reload + 0.25); life.events.push({ type: 'foeReload', from: t }); callOut(t, 'reload'); }

    if (t.state === 'fight') {
      t.wait -= dt;
      if (t.wait <= 0 && !t.reloading && Math.abs(off) < 0.12 && (t.seen || t.shots > 0)) {
        if (!t.shots) t.shots = Math.round(between(FOE.burst));
        foeFire(t); t.shots--; t.wait = t.shots ? FOE.gap : between(FOE.rest); if (life.over) return;
      }
      // lost you: go to where you were last seen
      if (t.since > 1.2) { t.state = 'hunt'; t.hold = 0; t.notice = 0; t.fresh = Math.random() < 0.5; t.path = t.goal = null; }
    }
  }
}

// the objective: take the documents, then return to the start (js/exit.js)
function docsInReach() {
  if (life.docs) return false; const d = LEVEL.documents, v = [d.x - head.x, d.y + 0.05 - head.y, d.z - head.z], dist = Math.hypot(...v); if (dist > 2.3) return false;
  const c = Math.cos(player.pitch), look = (-Math.sin(player.yaw) * c * v[0] + Math.sin(player.pitch) * v[1] - Math.cos(player.yaw) * c * v[2]) / dist;
  return look > 0.7 && clearLine([head.x, head.y, head.z], [d.x, d.y + 0.05, d.z]);
}
function interact() {
  if (life.over) return; if (!docsInReach()) return useDoor();
  takeDocuments();
}

function restartMission(layout, start) {
  useStart(start);
  for (const d of LEVEL.doors) { d.open = false; d.swing = d.force = d.rattle = d.jam = 0; d.foe = false; }
  useLayout(layout);
  resetGuns(); resetGlass();
  Object.assign(life, { health: 100, over: null, time: 0, quiet: 0, fallen: null, walked: 0 }); resetExit(); life.events.length = gun.events.length = 0;
}
