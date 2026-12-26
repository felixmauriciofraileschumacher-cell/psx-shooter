// Player movement and doors. No graphics here, so it can be tested on its own.
const TUNE = { walk: 2.8, sprint: 6, crouchWalk: 1.4, start: 8, stop: 13, runStart: 4.5, side: 0.92, back: 0.8, radius: 0.28, stand: 1.75, crouch: 1.1, step: 0.35, gravity: 14, reach: 2, doorTime: 0.45, leanOut: 0.4, lookUp: 86, lookDown: 70, leanSpeed: 11, crouchTime: 0.32 };

const clampLook = a => Math.max(-TUNE.lookDown * Math.PI / 180, Math.min(TUNE.lookUp * Math.PI / 180, a));      // lookUp and lookDown are in degrees
const player = { ...LEVEL.start, pitch: 0, vx: 0, vy: 0, vz: 0, h: TUNE.stand, crouched: false, eye: LEVEL.start.y + TUNE.stand - 0.12, lean: 0, duck: 0 };
// where the head really is, once leaning is added: { x, y, z }
const head = { x: player.x, y: player.eye, z: player.z };

const slid = d => d.slide * d.swing * (d.to - d.from), SLIDE_IN = 0.18;      // how far a sliding gate has moved, and how far behind the wall it hangs
function doorBox(d) {
  if (d.slide) { const z = d.at + d.inside * SLIDE_IN; return { x0: d.from + slid(d) - 0.1, x1: d.to + slid(d) + 0.1, y0: d.y, y1: d.y + d.h, z0: z - 0.04, z1: z + 0.04 }; }
  return d.axis === 'x'
    ? { x0: d.from, x1: d.to, y0: d.y, y1: d.y + d.h, z0: d.at - 0.05, z1: d.at + 0.05 }
    : { x0: d.at - 0.05, x1: d.at + 0.05, y0: d.y, y1: d.y + d.h, z0: d.from, z1: d.to };
}
const foeBox = t => ({ x0: t.x - 0.2, x1: t.x + 0.2, y0: t.y, y1: t.y + 1.75, z0: t.z - 0.2, z1: t.z + 0.2 });
// Swinging doors are solid where they really are, at every angle. half: half the thickness, foe: how much room an enemy needs, jam: seconds until a door that an enemy opened no longer waits for other enemies, so two of them can't block each other for good. aside: how fast an enemy steps out of the way of a door, in metres per second
const LEAF = { half: 0.03, foe: 0.2, jam: 4, aside: 1.6 };
// from the door (at a given swing) to a spot on the floor: { dist, nx, nz }, n points away from the door
function leafGap(d, x, z, swing = d.swing) {
  const a = doorAngle(d, swing), c = Math.cos(a), s = -Math.sin(a), px = d.axis === 'x' ? d.from : d.at, pz = d.axis === 'x' ? d.at : d.from, k = Math.max(0, Math.min(d.to - d.from, (x - px) * c + (z - pz) * s));
  const dx = x - px - c * k, dz = z - pz - s * k, dist = Math.hypot(dx, dz) || 1e-6; return { dist, nx: dx / dist, nz: dz / dist };
}
const leaves = (lo, hi) => LEVEL.doors.filter(d => !d.slide && hi > d.y && lo < d.y + d.h);      // the swinging doors at this height
const solids = () => LEVEL.boxes.concat(LEVEL.doors.filter(d => d.slide).map(doorBox), targets.filter(t => !t.down).map(foeBox));
const hits = (b, x, z, lo, hi, r = TUNE.radius) =>
  x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && hi > b.y0 && lo < b.y1;

// input: { f: forward -1..1, s: strafe -1..1, lean: -1 left, 1 right, sprint: held }
function movePlayer(dt, input) {
  const p = player, all = solids();
  let { f, s } = input; const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  p.sprinting = !!input.sprint && f > 0.5 && !p.crouched && !input.aim && !input.fire && !gun.reloading && !gun.checking;
  const speed = (p.crouched ? TUNE.crouchWalk : p.sprinting ? TUNE.sprint : TUNE.walk) * (p.slow || 1), sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
  if (f < 0) f *= TUNE.back; s *= TUNE.side;      // backwards and sideways are a little slower
  const k = 1 - Math.exp(-(len < 0.1 ? TUNE.stop : p.sprinting ? TUNE.runStart : TUNE.start) * dt);    // eases into a walk, stops quickly
  p.vx += ((-sin * f + cos * s) * speed - p.vx) * k;
  p.vz += ((-cos * f - sin * s) * speed - p.vz) * k;

  const free = (x, z) => !all.some(b => hits(b, x, z, p.y + TUNE.step, p.y + p.h));
  const x0 = p.x, z0 = p.z; if (free(p.x + p.vx * dt, p.z)) p.x += p.vx * dt; else p.vx = 0;
  if (free(p.x, p.z + p.vz * dt)) p.z += p.vz * dt; else p.vz = 0;

  // doors: slide along them, or stop when there is no room
  const near = leaves(p.y, p.y + p.h), reach = TUNE.radius + LEAF.half;
  for (const d of near) {
    const g = leafGap(d, p.x, p.z); if (g.dist >= reach || g.dist >= leafGap(d, x0, z0).dist) continue;
    const x = p.x + g.nx * (reach - g.dist), z = p.z + g.nz * (reach - g.dist);
    if (free(x, z) && near.every(o => o === d || leafGap(o, x, z).dist >= reach - 0.001)) { p.x = x; p.z = z; const into = p.vx * g.nx + p.vz * g.nz; if (into < 0) { p.vx -= into * g.nx; p.vz -= into * g.nz; } }
    else { p.x = x0; p.z = z0; p.vx = p.vz = 0; }
  }

  // stand on the highest thing under the feet that is low enough to step on
  let floor = -50;
  for (const b of all) if (b.y1 <= p.y + TUNE.step + 1e-6 && b.y1 > floor && hits(b, p.x, p.z, -99, 99)) floor = b.y1;
  if (p.y - floor <= TUNE.step && p.vy <= 0) { p.y = floor; p.vy = 0; }
  else { p.vy -= TUNE.gravity * dt; p.y = Math.max(floor, p.y + p.vy * dt); if (p.y === floor) p.vy = 0; }

  // the eye glides, which turns the steps into a smooth climb
  const sink = dt / TUNE.crouchTime; p.duck = Math.max(0, Math.min(1, (p.duck || 0) + (p.crouched ? sink : -sink)));
  const target = p.y + TUNE.stand - (TUNE.stand - TUNE.crouch) * p.duck * p.duck * (3 - 2 * p.duck) - 0.12; p.eye += (target - p.eye) * (1 - Math.exp(-14 * dt));

  // lean: slide the head sideways, stopping before it enters a wall
  const want = p.sprinting ? 0 : input.lean || 0; p.lean += (want - p.lean) * (1 - Math.exp(-TUNE.leanSpeed * dt)); if (Math.abs(want - p.lean) < 0.002) p.lean = want;
  const side = Math.sign(p.lean); let room = 0;
  for (let i = 1; i <= 10; i++) {
    const r = Math.min(Math.abs(p.lean), i / 10), hx = p.x + cos * side * r * TUNE.leanOut, hz = p.z - sin * side * r * TUNE.leanOut;
    if (all.some(b => hits(b, hx, hz, p.eye - 0.12, p.eye + 0.1, 0.13)) || near.some(d => { const g = leafGap(d, hx, hz).dist; return g < 0.13 + LEAF.half && g < leafGap(d, p.x, p.z).dist; })) break;
    room = r; if (r >= Math.abs(p.lean)) break;
  }
  p.lean = side * room;
  head.x = p.x + cos * p.lean * TUNE.leanOut; head.z = p.z - sin * p.lean * TUNE.leanOut; head.y = p.eye - 0.06 * Math.abs(p.lean);
}

function toggleCrouch() {
  const p = player;
  if (p.crouched && solids().some(b => hits(b, p.x, p.z, p.y + TUNE.step, p.y + TUNE.stand))) return;
  p.crouched = !p.crouched; p.h = p.crouched ? TUNE.crouch : TUNE.stand;
}

// the closest door in front of the player, on the same floor
function doorInReach() {
  const p = player; let best = null, bd = TUNE.reach;
  for (const d of LEVEL.doors) {
    if (d.slide && d.open) continue;      // broken open, it stays open
    const m = d.slide ? Math.max(d.from + 0.2, Math.min(d.to - 0.2, p.x)) : (d.from + d.to) / 2, dx = (d.axis === 'x' ? m : d.at) - p.x, dz = (d.axis === 'x' ? d.at : m) - p.z, dist = Math.hypot(dx, dz);
    if (Math.abs(d.y - p.y) > 1 || dist > bd) continue;
    if (dist > 0.6 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / dist < 0.6) continue;
    best = d; bd = dist;
  }
  return best;
}
function openDoor(d, side, foe) { if (d.swing < 0.02) d.dir = side > d.at ? 1 : -1; d.open = true; d.foe = foe; d.jam = 0; }      // swings away from whoever opens it, unless it is still on its way back
function useDoor() {
  const d = doorInReach(), p = player; if (!d || d.slide) return false;      // sliding gates are broken open, see breakIn
  if (d.open) { d.open = false; d.foe = false; d.jam = 0; } else openDoor(d, d.axis === 'x' ? p.z : p.x, false);
  gun.events.push({ type: 'door', d }); makeNoise(p.x, p.y, p.z, FOE.hearDoor);
  return true;
}
// Holding F at a sliding gate: every bang is louder than the one before, then it gives way. Letting go starts over.
// time: seconds to hold. bangs: when each bang comes (share of the time) and how far away enemies hear it, in metres. The final one uses the gate's own `noise`. drain: seconds for the outline to run back. slide: seconds to slide open. jolt and shove: how much each bang shakes the view and the gun
const BREAK = { time: 2.4, bangs: [[0.06, 6], [0.29, 7.5], [0.52, 9], [0.75, 10.5]], drain: 0.5, slide: 1.3, jolt: 0.45, shove: 0.35 };
function breakIn(dt, held) {
  const near = held && !gun.reloading && !gun.checking && doorInReach(), p = player;
  for (const d of LEVEL.doors) {
    if (!d.slide || d.open) continue; const was = d.force || 0;
    if (near !== d) { d.force = Math.max(0, was - dt / BREAK.drain); continue; }
    d.force = Math.min(1, was + dt / BREAK.time);
    const bang = (range, type) => { d.rattle = 1; gun.events.push({ type, d }); makeNoise(Math.max(d.from + 0.4, Math.min(d.to - 0.4, p.x)), d.y, d.at + d.inside * 0.8, range); };
    for (const [at, range] of BREAK.bangs) if (was < at && d.force >= at) bang(range, 'bang');
    if (d.force >= 1) { d.open = true; bang(d.noise, 'broken'); }
  }
}
// how far the door has turned, as drawn on screen
const doorAngle = (d, swing = d.swing) => d.slide ? 0 : (d.axis === 'x' ? 1 : -1) * d.dir * swing * 1.65 + (d.axis === 'x' ? 0 : -Math.PI / 2);
function moveDoors(dt) {
  for (const d of LEVEL.doors) { const t = d.open || (!d.slide && d.swing > 0 && someoneInPath(d)) ? 1 : 0, k = dt / (d.slide ? BREAK.slide : TUNE.doorTime); d.rattle = Math.max(0, (d.rattle || 0) - dt * 4); const next = d.swing + Math.max(-k, Math.min(k, t - d.swing)); if (d.slide || next === d.swing) { d.swing = next; d.jam = 0; continue; }
    if (doorBlocked(d, next)) { d.jam = (d.jam || 0) + dt; if (d.open) stepAside(d, next, dt); } else { d.swing = next; if (t === next) d.jam = 0; } }
}
// closing: is anyone still where the door has to pass? Then it stays open, or swings back, until they are gone
function someoneInPath(d) {
  const there = (o, h, r) => { if (o.y + h <= d.y || o.y >= d.y + d.h || Math.hypot(o.x - (d.axis === 'x' ? d.from : d.at), o.z - (d.axis === 'x' ? d.at : d.from)) > d.to - d.from + r + LEAF.half) return false; for (let s = 0; s < d.swing; s += 0.1) if (leafGap(d, o.x, o.z, s).dist < r + LEAF.half - 0.004) return true; return false; };
  return there(player, player.h, TUNE.radius) || targets.some(t => !t.down && there(t, 1.75, LEAF.foe));
}
// an enemy behind a door that is being opened steps back, if there is room
function stepAside(d, next, dt) {
  for (const t of targets) {
    if (t.down || t.y + 1.75 <= d.y || t.y >= d.y + d.h || leafGap(d, t.x, t.z, next).dist >= LEAF.foe + LEAF.half) continue;
    const g = leafGap(d, t.x, t.z), k = LEAF.aside * dt;
    const a = doorAngle(d), was = leafGap(d, t.x, t.z, next).dist;      // straight back, back along a wall, or along the door and around its open end
    for (const [nx, nz] of [[g.nx, g.nz], [Math.sign(g.nx), 0], [0, Math.sign(g.nz)], [Math.cos(a), -Math.sin(a)]]) {
      const x = t.x + nx * k, z = t.z + nz * k, y = NAV.floorAt(x, z, t.y); if (Math.abs(y - t.y) > 0.36 || !NAV.clear(x, z, y) || Math.hypot(player.x - x, player.z - z) < 0.5 || leafGap(d, x, z, next).dist < was - 0.0005) continue;
      t.x = x; t.z = z; t.y = y; t.shoved = LEAF.aside; break;
    }
  }
}
// a door never moves into someone: it waits, and goes on once they have stepped aside
function doorBlocked(d, next) {
  const inWay = (o, h, r) => { if (o.y + h <= d.y || o.y >= d.y + d.h) return false; const g = leafGap(d, o.x, o.z, next).dist; return g < r + LEAF.half - 0.004 && g < leafGap(d, o.x, o.z).dist; };
  return inWay(player, player.h, TUNE.radius) || !(d.foe && d.jam > LEAF.jam) && targets.some(t => !t.down && inWay(t, 1.75, LEAF.foe));
}
const outdoors = () => /street|courtyard|terrace|^$/i.test(roomName());
function roomName() {
  const p = player, r = LEVEL.rooms.find(([, x0, x1, y, z0, z1]) => p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1 && (y > 0 ? p.y > 1.5 : p.y <= 1.5));
  return r ? r[0] : '';
}
