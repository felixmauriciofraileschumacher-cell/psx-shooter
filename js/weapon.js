// The weapons: ammo, recoil, aiming and what a bullet hits. No graphics here.
// power: damage compared with the rifle (a head hit always kills, unless the bullet went through a door). hear: how far away enemies notice a shot, in metres. draw: seconds to raise it after switching.
const WEAPONS = {
  rifle: { name: 'KS-1', mag: 30, spare: 90, rpm: 750, auto: true, reload: 2.3, aimTime: 0.2, aimWalk: 0.6, hipSpread: 0.04, moveSpread: 0.035, aimMoveSpread: 0.01, ready: 0.35, aimSpread: 0.0015, kick: 0.021, aimKick: 0.0155, sideKick: 0.016, bodyHits: 2, power: 1, hear: 12, draw: 0.42, zoom: 0.24,
    cant: { aimTime: 0.2, aimWalk: 0.8, aimSpread: 0.007, aimMoveSpread: 0.015, aimKick: 0.018, zoom: 0.18 } },      // canted aiming, used while the laser is on: as quick as normal aiming (user's choice) and more open, but less exact
  pistol: { name: 'Glock 17', mag: 17, spare: 34, rpm: 400, auto: false, reload: 1.8, aimTime: 0.15, aimWalk: 0.75, hipSpread: 0.045, moveSpread: 0.035, aimMoveSpread: 0.013, ready: 0.22, aimSpread: 0.004, kick: 0.036, aimKick: 0.03, sideKick: 0.02, bodyHits: 2, power: 0.7, hear: 22, draw: 0.24, zoom: 0.24 },
};
WEAPONS.pistol.cant = { ...WEAPONS.pistol, zoom: 0.18 };      // the Glock tilts while aiming with its laser on, with the same accuracy; both zooms are those of the rifles (looks: PISTOL_CANT in viewmodel.js)
// The rifles you can choose in the menu. A value that isn't named here comes from WEAPONS.rifle, which is the KS-1.
// KS-1, 5.56: the all-round rifle, exact and equally strong at any distance. KS-3: quicker to handle, less exact at a distance, a little louder.
// MCX, slow .300 Blackout bullets from a very short barrel inside a big suppressor: very quiet, soft recoil and strong up close, but the bullets lose power and spread out at a distance.
// SR-25, 7.62: the sniper rifle. One hit to the body is enough, also through a wooden door, but it is slow to raise, kicks hard, is wild from the hip and heard from far away. Single shots only.
// cant: seconds to aim canted, or a list of values for the second way of aiming (on the SR-25: the small red dot above the scope). through: share of the damage left behind a door
// startAuto: true starts on full auto, otherwise on semi
// fade: [full power up to this many metres, weakest from here on, power left by then]
const BARRELS = {
  'KS-1': { aimTime: 0.2, draw: 0.42, aimSpread: 0.0015, hear: 12, cant: 0.2 },
  'KS-3': { aimTime: 0.16, draw: 0.35, aimSpread: 0.0028, hear: 14, cant: 0.16 },
  MCX: { startAuto: true, aimTime: 0.16, draw: 0.35, aimSpread: 0.005, hear: 5, cant: 0.16, power: 1.34, fade: [12, 30, 0.7], kick: 0.017, aimKick: 0.0125, sideKick: 0.012, hipSpread: 0.03, moveSpread: 0.026, aimMoveSpread: 0.007, aimWalk: 0.72, ready: 0.28 },
  'SR-25': { mag: 20, spare: 60, auto: false, rpm: 220, aimTime: 0.32, aimWalk: 0.42, hipSpread: 0.075, moveSpread: 0.06, aimMoveSpread: 0.012, ready: 0.45, aimSpread: 0.0003, kick: 0.045, aimKick: 0.026, sideKick: 0.018, power: 2.3, through: 0.9, hear: 20, draw: 0.6, zoom: 0.1,
    cant: { aimTime: 0.26, aimWalk: 0.6, aimSpread: 0.004, aimMoveSpread: 0.016, aimKick: 0.032, zoom: 0.18 } },
};
const RIFLE_BASE = { ...WEAPONS.rifle, startAuto: false, fade: null, through: null };
function setBarrel(name) { const { cant, ...values } = BARRELS[name]; const was = WEAPONS.rifle.mag; Object.assign(WEAPONS.rifle, RIFLE_BASE, values, { name, cant: { ...RIFLE_BASE.cant, ...(typeof cant === 'number' ? { aimTime: cant } : cant) } }); if (WEAPONS.rifle.mag !== was) freshRifle(); gun.auto = WEAPONS.rifle.startAuto; }
function freshRifle() {      // another magazine size: start with full ones
  const { mag: ammo, spare } = WEAPONS.rifle; gun.packs.rifle = { ammo, spare }; if (gun.which === 'rifle') Object.assign(gun, { ammo, spare, reloading: 0, checking: 0, after: false }); gun.auto = gun.laser = gun.torch = false; gun.cant = 0;
}
const powerAt = far => { if (!GUN.fade) return GUN.power; const [a, b, least] = GUN.fade, k = Math.max(0, Math.min(1, (far - a) / (b - a))); return GUN.power + (least - GUN.power) * k; };      // damage after this many metres
const turnView = (x, y) => { player.yaw += x; player.pitch = clampLook(player.pitch + y); };      // the mouse, in radians: the gun always points at the middle of the view
// the direction of a shot in the level, x and y radians away from the middle of the view
function aimWay(x, y) {
  const c = Math.cos(y), t = -0.2 * player.lean, X = -Math.sin(x) * c, Y = Math.sin(y), Z = -Math.cos(x) * c, a = X * Math.cos(t) - Y * Math.sin(t), b = X * Math.sin(t) + Y * Math.cos(t);
  const cp = Math.cos(player.pitch), sp = Math.sin(player.pitch), cy = Math.cos(player.yaw), sy = Math.sin(player.yaw), q = b * cp - Z * sp, z = b * sp + Z * cp; return [a * cy + z * sy, q, z * cy - a * sy];
}
// the other way round: how far a direction in the level is from the middle of the view, x and y in radians
function viewWay([a, b, c]) {
  const cp = Math.cos(player.pitch), sp = Math.sin(player.pitch), cy = Math.cos(player.yaw), sy = Math.sin(player.yaw), X = a * cy - c * sy, z = a * sy + c * cy, Y = b * cp + z * sp, Z = z * cp - b * sp, t = 0.2 * player.lean, x = X * Math.cos(t) - Y * Math.sin(t), y = X * Math.sin(t) + Y * Math.cos(t);
  return [Math.atan2(-x, -Z), Math.asin(Math.max(-1, Math.min(1, y / (Math.hypot(x, y, Z) || 1))))];
}
// Checking the magazine: hold R. hold: seconds until a press counts as holding (a shorter tap reloads), time: seconds the whole movement takes, from and to: the part of it in which you see the magazine, back: when it clicks in again. It stays up while you keep holding R
const CHECK = { hold: 0.25, time: 1.8, from: 0.4, to: 0.62, back: 0.86 };
const HOLSTER = 0.2;      // seconds to lower the current weapon
let GUN = WEAPONS.rifle;      // the weapon in your hands
const gun = { which: 'rifle', next: null, low: 0, packs: {}, aim: 0, cool: 0, reloading: 0, checking: 0, after: false, climb: 0, settle: 0, shots: 0, auto: false, run: 0, laser: false, torch: false, small: { laser: false, torch: false }, cant: 0, point: null, events: [] };      // point: where the laser dot is (it follows the barrel, and from the hip and canted the shots go there), x and y in radians from the middle of the view; laser: switched on; torch: infrared flashlight switched on; small: the same two for the pistol, which has its own module; checking: seconds left of looking at the magazine; after: reload when that is done; cant: 0 = normal aiming, 1 = canted
const aimed = k => GUN.cant ? GUN[k] + (GUN.cant[k] - GUN[k]) * gun.cant : GUN[k];      // an aiming value for the current way of aiming
function resetGuns() {      // both weapons full, rifle in hand
  GUN = WEAPONS.rifle; for (const k in WEAPONS) gun.packs[k] = { ammo: WEAPONS[k].mag, spare: WEAPONS[k].spare };
  Object.assign(gun, gun.packs.rifle, { which: 'rifle', next: null, low: 0, queued: 0, aim: 0, cool: 0, reloading: 0, checking: 0, after: false, climb: 0, settle: 0, shots: 0, auto: !!WEAPONS.rifle.startAuto });
}
resetGuns();
// Switching cancels a reload. Each weapon keeps its own ammo.
function selectGun(name) {
  if (life.over || (gun.next || gun.which) === name) return;
  gun.reloading = gun.checking = gun.queued = 0; gun.after = false; gun.next = name === gun.which ? null : name; if (gun.next) gun.events.push({ type: 'swap' });
}
const otherGun = () => (gun.next || gun.which) === 'rifle' ? 'pistol' : 'rifle';
const targets = LEVEL.layouts[0].map(() => ({}));      // placed by useLayout in enemies.js
const LEGS = 0.75;      // damage of a leg hit compared with the body
const BODY = [      // lean: how much of leaning forward this part follows, see js/bodies.js
  { part: 'legs', lean: 0, x0: -0.2, x1: 0.2, y0: 0, y1: 0.85, z0: -0.12, z1: 0.12 },
  { part: 'body', lean: 0.5, x0: -0.25, x1: 0.25, y0: 0.85, y1: 1.45, z0: -0.14, z1: 0.14 },
  { part: 'head', lean: 1, x0: -0.11, x1: 0.11, y0: 1.45, y1: 1.75, z0: -0.12, z1: 0.12 },
];

// distance along a ray to a box, or null. o = origin, d = direction, both [x, y, z]
function rayBox(o, d, b) {
  const lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1]; let near = 0, far = Infinity, n = null;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
    let a = (lo[i] - o[i]) / d[i], c = (hi[i] - o[i]) / d[i]; const s = a < c ? -1 : 1; if (a > c) [a, c] = [c, a];
    if (a > near) { near = a; n = [0, 0, 0]; n[i] = s; }
    if (c < far) far = c; if (near > far) return null;
  }
  return n && { t: near, n };
}
// the same for a box that has been moved and turned around the vertical axis
function rayTurned(o, d, px, py, pz, rot, b) {
  const c = Math.cos(rot), s = Math.sin(rot), x = o[0] - px, z = o[2] - pz;
  const h = rayBox([x * c - z * s, o[1] - py, x * s + z * c], [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c], b);
  return h && { t: h.t, n: [h.n[0] * c + h.n[2] * s, h.n[1], -h.n[0] * s + h.n[2] * c] };
}
function shootRay(o, d, houseOnly, skip) {      // skip: a door to ignore, because the bullet just went through it
  let best = { t: 100, n: null, kind: 'miss' };
  const see = (h, extra) => { if (h && h.t < best.t) best = { ...h, ...extra }; };
  for (const b of LEVEL.boxes) see(rayBox(o, d, b), { kind: 'wall', box: b });
  for (const k of LEVEL.doors) {
    if (k === skip) continue; const leaf = { x0: 0, x1: k.to - k.from, y0: 0, y1: k.h, z0: -0.03, z1: 0.03 };
    if (k.slide) { see(rayBox(o, d, doorBox(k)), { kind: 'door', door: k }); continue; }
    see(rayTurned(o, d, k.axis === 'x' ? k.from : k.at, k.y, k.axis === 'x' ? k.at : k.from, doorAngle(k), leaf), { kind: 'door', door: k });
  }
  if (!houseOnly) for (const t of targets) if (!t.down) for (const b of BODY) { const lean = (t.fore || 0) * b.lean, aside = (t.aside || 0) * b.lean, rot = (b.part === 'legs' ? t.hip : t.chest) ?? t.rot; see(rayTurned(o, d, t.x + Math.sin(rot) * lean + Math.cos(rot) * aside, t.y + (t.rise || 0) + (b.lean ? t.dip || 0 : 0), t.z + Math.cos(rot) * lean - Math.sin(rot) * aside, rot, b), { kind: 'target', target: t, part: b.part }); }
  best.p = [0, 1, 2].map(i => o[i] + d[i] * best.t);
  return best;
}

// Bullets go through one wooden door, for you and for enemies. The gates of the courtyard are steel and stop everything.
// rifle, pistol, ak: share of the damage that is left behind the door. bend: how far the bullet can turn off its path, in radians
const THROUGH = { rifle: 0.75, pistol: 0.5, ak: 0.75, bend: 0.035 };
const wooden = d => !d.slide && !/gate/.test(d.name);
// Follows a bullet. see(o, d, skip) finds what it hits next. Returns { hit: the first thing it hits, last: where it ends, dir: its final direction, passed: went through a door }
function shootPath(o, dir, see) {
  const hit = see(o, dir, null); if (hit.kind !== 'door' || !hit.n || !wooden(hit.door)) return { hit, last: hit, dir, passed: false };
  const r = THROUGH.bend * Math.sqrt(Math.random()), a = Math.random() * 6.283, flat = Math.hypot(dir[0], dir[2]) || 1e-6, side = [-dir[2] / flat, 0, dir[0] / flat], u = r * Math.cos(a), v = r * Math.sin(a), d = dir.map((q, i) => q + side[i] * u + (i === 1 ? flat * v : -dir[1] * dir[i] / flat * v)), len = Math.hypot(...d), way = d.map(q => q / len);
  const last = see(hit.p, way, hit.door), slope = Math.max(0.25, Math.abs(dir.reduce((s, q, i) => s + q * hit.n[i], 0)));
  hit.through = { p: hit.p.map((q, i) => q + dir[i] * 0.06 / slope), n: hit.n.map(q => -q), dir: way, next: last }; return { hit, last, dir: way, passed: true };
}

function fireOnce() {
  const p = player, spread = (GUN.hipSpread + (aimed('aimSpread') - GUN.hipSpread) * gun.aim) * (p.crouched ? 0.7 : 1)
    + (GUN.moveSpread + (aimed('aimMoveSpread') - GUN.moveSpread) * gun.aim) * Math.min(1, Math.hypot(p.vx, p.vz) / TUNE.walk);
  const r = spread * Math.sqrt(Math.random()), a = Math.random() * 6.283;
  const eye = [head.x, head.y, head.z], [tx, ty] = gun.point ? gun.point.map(q => q * (1 - gun.aim * (1 - gun.cant))) : [0, 0], way = aimWay(tx + r * Math.cos(a), ty + r * Math.sin(a)), { hit: first, last: hit, dir, passed } = shootPath(eye, way, (o, d, skip) => shootRay(o, d, false, skip)), keep = passed ? GUN.through || THROUGH[gun.which] : 1;
  shootGlass(eye, way, first.t); if (passed) shootGlass(first.p, dir, hit.t);
  if (hit.target) { hit.target.jolt = true; hit.target.hurt = { dir, part: hit.part, p: hit.p }; hit.target.hits += (hit.part === 'head' ? GUN.bodyHits : (hit.part === 'legs' ? LEGS : 1) * powerAt(first.t + (passed ? hit.t : 0))) * keep; if (hit.target.hits >= GUN.bodyHits) { hit.target.down = true; life.events.push({ type: 'die', from: hit.target, head: hit.part === 'head' }); } foeHit(hit.target); }
  gun.ammo--; gun.shots++;
  gun.climb += GUN.kick + (aimed('aimKick') - GUN.kick) * gun.aim; p.yaw += (Math.random() - 0.5) * GUN.sideKick;
  gun.events.push({ type: 'shot', hit: first, dir: way }); nearMiss(eye, way, first.t, hit.target); if (passed) nearMiss(first.p, dir, hit.t, hit.target); makeNoise(p.x, p.y, p.z, GUN.hear);
}
function startCheck() {
  if (gun.reloading || gun.checking || gun.next || gun.low > 0.3) return;
  gun.checking = CHECK.time; gun.after = false; gun.events.push({ type: 'check' });
}
const checked = () => gun.checking ? 1 - gun.checking / CHECK.time : 0;      // how far the check is, 0 to 1
function startReload() {
  if (gun.checking) { gun.after = true; return; }
  if (gun.reloading || gun.next || gun.low > 0.3 || gun.ammo === GUN.mag || !gun.spare) return;
  gun.reloading = GUN.reload; gun.events.push({ type: 'reload' });
}
// input: { fire: held, pressed: clicked since the last call, aim: held, check: R held }
function updateGun(dt, input) {
  const want = input.aim && !gun.reloading && !gun.checking && !gun.next && gun.low < 0.5 ? 1 : 0, k = dt / aimed('aimTime'); gun.cant = Math.max(0, Math.min(1, gun.cant + ((gun.which === 'pistol' ? gun.small.laser : gun.laser) && GUN.cant ? dt : -dt) / 0.22));
  gun.aim += Math.max(-k, Math.min(k, want - gun.aim)); player.slow = 1 - (1 - aimed('aimWalk')) * gun.aim;
  gun.run = Math.max(0, Math.min(1, gun.run + (player.sprinting ? dt / 0.18 : -dt / GUN.ready)));   // the gun is lowered while sprinting
  if (gun.next) {      // lower one weapon, then raise the other
    gun.low = Math.min(1, gun.low + dt / HOLSTER);
    if (gun.low === 1) { gun.packs[gun.which] = { ammo: gun.ammo, spare: gun.spare }; gun.which = gun.next; gun.next = null; GUN = WEAPONS[gun.which]; Object.assign(gun, gun.packs[gun.which], { cool: 0, aim: 0 }); }
  } else gun.low = Math.max(0, gun.low - dt / GUN.draw);
  gun.cool = Math.max(0, gun.cool - dt); if (input.pressed) gun.queued = 0.25; else gun.queued = Math.max(0, (gun.queued || 0) - dt);
  if (gun.reloading) {
    gun.reloading -= dt;
    if (gun.reloading <= 0) { gun.reloading = 0; const n = Math.min(GUN.mag - gun.ammo, gun.spare); gun.ammo += n; gun.spare -= n; }
  } else if (gun.checking) {
    const was = checked(); if (!input.check || was < CHECK.to) gun.checking = Math.max(0, gun.checking - dt);
    if (was < CHECK.back && (!gun.checking || checked() >= CHECK.back)) gun.events.push({ type: 'checked' });
    if (!gun.checking && gun.after) { gun.after = false; startReload(); }
  } else if ((gun.queued || (gun.auto && GUN.auto && input.fire)) && gun.cool <= 0 && gun.run < 0.2 && !gun.next && gun.low < 0.15) {
    gun.queued = 0; if (gun.ammo > 0) { fireOnce(); gun.cool += 60 / GUN.rpm; }
    else if (!gun.auto || !GUN.auto || input.pressed) { gun.events.push({ type: 'empty' }); startReload(); }
  }
  // the kick climbs fast, then about half of it settles back
  const up = gun.climb * (1 - Math.exp(-30 * dt)); gun.climb -= up; gun.settle += up * 0.5;
  const back = gun.settle * (1 - Math.exp(-6 * dt)); gun.settle -= back;
  player.pitch = clampLook(player.pitch + up - back);
}
function switchMode() { if (!GUN.auto || gun.next) return; gun.auto = !gun.auto; gun.events.push({ type: 'mode' }); }
const targetsLeft = () => targets.filter(t => !t.down).length;
