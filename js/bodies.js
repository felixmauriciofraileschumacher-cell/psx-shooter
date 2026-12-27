// Enemy bodies on screen: walking, flinching, dying and the rifle they drop. Rules live in enemies.js.
const BODY_FALL = { time: 0.52, headTime: 0.4, land: 0.85 };   // seconds to fall, faster after a head hit; when the thud plays (share of the fall)
// Shooting and being hit. Everything is a push that swings back softly; w: how quickly, higher = quicker. Angles in radians, distances in metres.
// kick: every shot of their own: rifle up, rifle back into the shoulder, chest back, right shoulder back. hit: along the bullet, sideways, twist (hits beside the middle), rifle dips, then curling up a little
// leg: knee gives way, that side of the hips drops, bent forward. head: head and chest along the bullet. keep: seconds of their speed that stay in the fall. lead: how much that speed decides the way they fall, per m/s
const REACT = { kick: { w: 34, up: 0.03, back: 0.02, chest: 0.018, shoulder: 0.03 }, hit: { w: 20, along: 0.2, side: 0.16, twist: 0.3, dip: 0.22, curl: 0.1, slow: 10 }, leg: { drop: 0.1, tilt: 0.12, bend: 0.15 }, head: { nod: 0.4, chest: 0.1 }, keep: 0.2, lead: 0.45 };
const HITS = ['pitch', 'roll', 'twist', 'dip', 'nod', 'tilt', 'drop', 'sag'], KICKS = ['up', 'back', 'chest', 'shoulder'];
const push = (o, k, far, w) => { if (far) o[k + 'v'] += far * w * Math.E / (1 + 2 * Math.abs(o[k] / far)); };      // far: how far one push goes; several in a row add up less and less
const settle = (o, k, w, dt) => { const e = Math.exp(-w * dt), q = (o[k + 'v'] + w * o[k]) * dt; o[k] = (o[k] + q) * e; o[k + 'v'] = (o[k + 'v'] - w * q) * e; };
const calmBody = () => { const o = { shots: 0 }; for (const k of [...HITS, ...KICKS, 'curl']) o[k] = o[k + 'v'] = 0; return o; };
// moves b.push along: new shots (t.kick) and hits (t.jolt), and swinging back
function react(t, dt) {
  const o = t.body.push, R = REACT, c = Math.cos(t.chest ?? t.rot), s = Math.sin(t.chest ?? t.rot);
  if (t.kick) { const K = R.kick, n = ++o.shots, vary = q => { const v = Math.sin(n * 12.9898 + q * 78.233 + t.body.me.pace * 50) * 43758.5453; return 0.7 + 0.6 * (v - Math.floor(v)); }; t.kick = false; KICKS.forEach((k, i) => push(o, k, K[k] * vary(i), K.w)); }
  if (t.jolt) {
    t.jolt = false; const { dir: [dx, , dz], part, p } = t.hurt, H = R.hit, x = dx * c - dz * s, z = dx * s + dz * c, X = p ? (p[0] - t.x) * c - (p[2] - t.z) * s : 0.08, Z = p ? (p[0] - t.x) * s + (p[2] - t.z) * c : 0, go = (k, far) => push(o, k, far, H.w);      // x, z: the bullet's way, X, Z: where it hit, as they see it (x = their left)
    if (part === 'legs') { const L = R.leg; go('drop', L.drop); go('sag', X > 0 ? -L.tilt : L.tilt); go('pitch', L.bend); go('dip', H.dip * 0.8); go('twist', (X > 0 ? -1 : 1) * 0.08); }
    else if (part === 'head') { go('nod', R.head.nod * z); go('tilt', -R.head.nod * x); go('pitch', R.head.chest * z); go('roll', -R.head.chest * x); go('dip', H.dip); }
    else { go('pitch', H.along * z); go('roll', -H.side * x); go('twist', H.twist * Math.max(-1, Math.min(1, (Z * x - X * z) / 0.16))); go('nod', -H.along * 0.7 * z); go('tilt', H.side * 0.6 * x); go('dip', H.dip); go('drop', 0.025); push(o, 'curl', H.curl, H.slow); }
  }
  for (const k of HITS) settle(o, k, R.hit.w, dt); for (const k of KICKS) settle(o, k, R.kick.w, dt); settle(o, 'curl', R.hit.slow, dt); return o;
}
// How far their own speed carries them on while falling, [x, z] in metres. Not into walls, over steps or edges
function slideOn(t) {
  const g = t.body.gait, v = g ? Math.hypot(g.vx, g.vz) : 0; if (v < 0.5) return [0, 0]; const x = g.vx / v, z = g.vz / v; let far = v * REACT.keep;
  for (const h of [0.3, 0.9]) far = Math.min(far, shootRay([t.x, t.y + h, t.z], [x, 0, z], true).t - 0.35); if (far < 0.05) return [0, 0];
  for (const q of [far / 2, far, far + 0.25]) if (Math.abs(shootRay([t.x + x * q, t.y + 0.5, t.z + z * q], [0, -1, 0], true).t - 0.5) > 0.08) return [0, 0];
  return [x * far, z * far];
}
// Which way to fall. Away from the bullet and on in the direction they were moving if there is room, otherwise another way, otherwise slump on the spot.
function chooseFall(t) {
  const [dx, , dz] = t.hurt.dir, c = Math.cos(t.rot), s = Math.sin(t.rot), front = dx * s + dz * c, right = dx * c - dz * s;   // the bullet's direction as the enemy sees it
  const ways = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };
  const room = ([x, z]) => {
    const wx = x * c + z * s, wz = -x * s + z * c;
    for (const side of [-0.22, 0, 0.22]) for (const h of [0.12, 0.5]) if (shootRay([t.x - wz * side, t.y + h, t.z + wx * side], [wx, 0, wz], true).t < 1.85) return false;
    for (const far of [0.8, 1.6]) if (Math.abs(shootRay([t.x + wx * far, t.y + 0.5, t.z + wz * far], [0, -1, 0], true).t - 0.5) > 0.08) return false;   // not over a step or an edge
    return true;
  };
  const score = { back: -front, front: front + (t.hurt.part === 'legs' ? 0.9 : 0.1), left: -right, right }, g = t.body.gait, on = g ? (g.vx * s + g.vz * c) * REACT.lead : 0, over = g ? (g.vx * c - g.vz * s) * REACT.lead : 0; score.front += on; score.back -= on; score.right += over; score.left -= over; for (const k in score) score[k] += Math.random() * 0.7;
  return Object.keys(ways).sort((a, b) => score[b] - score[a]).find(k => room(ways[k])) || 'slump';
}
// Room beside the body: the arms spread, and next to a wall they would stick out on the other side. So while falling the body moves away from walls, at most by what is missing. Returns [x, z] in metres
const BODY_WIDE = { back: 0.86, front: 0.5, left: 0.5, right: 0.5, slump: 0.6 };      // room it needs on each side of the middle
function makeWay(t, fall) {
  const c = Math.cos(t.rot), s = Math.sin(t.rot), [lx, lz] = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0], slump: [0, 1] }[fall], w = [lx * c + lz * s, -lx * s + lz * c], need = BODY_WIDE[fall], along = fall === 'slump' ? [0] : [0, 0.75, 1.5], out = [0, 0];
  const free = (n, at) => Math.min(...at.map(a => Math.max(0, shootRay([t.x + out[0] + w[0] * a, t.y + 0.3, t.z + out[1] + w[1] * a], [n[0], 0, n[1]], true).t)));
  for (const n of fall === 'slump' ? [w, [-w[1], w[0]]] : [[-w[1], w[0]]]) {
    const a = free(n, along), b = free([-n[0], -n[1]], along); if (a >= need && b >= need) continue;
    const d = a + b < need * 2 ? (a - b) / 2 : a < need ? a - need : need - b, x = out[0] + n[0] * d, z = out[1] + n[1] * d;
    if (along.every(q => Math.abs(shootRay([t.x + x + w[0] * q, t.y + 0.5, t.z + z + w[1] * q], [0, -1, 0], true).t - 0.5) < 0.08)) { out[0] = x; out[1] = z; }      // not over a step or an edge
  }
  return out;
}
// Body language. Everybody is a mix of relaxed, searching and combat (they add up to 1). glance: seconds between looking somewhere else, how far to the sides and how far down or up, in radians
const STYLE = { glance: { calm: [1.8, 4.5, 0.6, 0.14], search: [0.6, 1.5, 0.5, 0.1] }, shift: [4, 11], ready: 0.52 };      // shift: seconds between moving their weight to the other leg. ready: how much lower the rifle is while searching
// How quickly they change, higher = quicker, by what they change to: relaxed, searching. Every change starts and ends softly and keeps its speed when it is interrupted halfway.
// combat: the slowest and quickest into combat; in between it depends on how soon they will shoot, so the rifle is up just before that (ready). leave: out of combat into searching
// style: posture, lift: the rifle to the shoulder, run: into and out of the running carry. keep: seconds they stay ready to shoot after losing you. start: how much they are startled, [relaxed to searching, relaxed to combat, searching to combat], and how long until the peak in seconds
const CHANGE = { style: [2.4, 9], lift: [2.1, 10], leave: 3.8, combat: [11, 24], ready: 5.5, run: [8, 24], keep: 0.5, start: [0.6, 1, 0.35], peak: 0.1 };
// Nobody is quite like the others. sway: how loosely they move, stoop: bent forward, low: how deep they crouch, out, wide: how the feet stand, pace: length of a step, tilt: of the head, hold: which way of PERSON.calm they carry the rifle
function someone(i) {
  const r = k => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  return { sway: 1 + r(1) * 0.3, stoop: 0.02 + r(2) * 0.045, low: r(3) * 0.014, out: 0.05 + r(4) * 0.08, wide: r(5) * 0.012, pace: 1 + r(6) * 0.05, tilt: r(7) * 0.05, hold: r(8) * 0.5 + 0.5, leg: r(9) < 0 ? -1 : 1, slow: 1 + r(10) * 0.25 };
}
function makeBodies(scene, art, blood) {
  const clamp = v => Math.max(0, Math.min(1, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const HIP = PERSON.hip, GUN_AT = PERSON.gunAt, DROP = 0.01;
  targets.forEach((t, i) => {
    const m = t.mesh = new THREE.Group(); m.rotation.order = 'YXZ'; scene.add(m);
    t.body = { ...makePerson(m, art, i % 3, i % 2), me: someone(i), style: { calm: 1, search: 0, fight: 0 }, mix: null, startle: 0, push: calmBody(), rest: 0, dead: 0, fall: null, drop: null, time: i * 1.7 }; t.body.torso.rotation.order = t.body.head.rotation.order = 'YXZ';      // first turned, then leaning that way
  });
  const bend = (leg, a, b) => { leg.thigh.rotation.set(-a, 0, 0); leg.shin.rotation.set(b, 0, 0); };     // a: knee forward, b: heel back

  // The hands: 0 = around the rifle, 1 = open. The shapes are shared by everyone in this outfit, so only while opening someone gets their own copy
  function hands(b, k) {
    const { mesh, held, open } = b.palms, g = b.palms.own; let to = k ? open : held;
    if (k > 0 && k < 1 && !b.far) {
      const own = b.palms.own ??= new THREE.BufferGeometry(); if (own !== g) { for (const a in held.attributes) own.setAttribute(a, a === 'position' || a === 'normal' ? held.attributes[a].clone() : held.attributes[a]); own.setIndex(held.index); own.boundingSphere = held.boundingSphere; own.userData.far = open.userData.far; }
      for (const a of ['position', 'normal']) { const p = held.attributes[a].array, q = open.attributes[a].array, o = own.attributes[a]; for (const [i, j] of open.userData.parts) for (let n = i; n < j; n++) o.array[n] = p[n] + (q[n] - p[n]) * k; o.needsUpdate = true; }
      to = own;
    }
    if (mesh.userData.full === to) return; if (mesh.userData.full) mesh.userData.full = to; mesh.geometry = b.far ? farShape(to) : to; if (g && to !== g) { g.dispose(); b.palms.own = null; }
  }
  function dropRifle(t) {
    const b = t.body, g = b.rifle; scene.updateMatrixWorld(true); scene.attach(g);
    const [dx, , dz] = t.hurt.dir, away = 0.5 + Math.random() * 0.5, side = Math.random() < 0.5 ? 1 : -1;
    const e = new THREE.Euler().setFromQuaternion(g.quaternion, 'YXZ'), was = b.gait || { vx: 0, vz: 0 };
    b.drop = { v: [dx * away + Math.sin(t.rot) * 0.5 + was.vx * 0.5, 0.7 + Math.random() * 0.4, dz * away + Math.cos(t.rot) * 0.5 + was.vz * 0.5], spin: [(Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, side * 4], flat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.y + (Math.random() - 0.5) * 1.6, side * Math.PI / 2, 'YXZ')), hit: 0, rest: false };
  }
  function moveRifle(t, dt) {
    const d = t.body.drop, g = t.body.rifle, p = g.position; if (d.rest) return;
    const flatSpeed = Math.hypot(d.v[0], d.v[2]);
    if (flatSpeed > 0.01 && shootRay([p.x, p.y, p.z], [d.v[0] / flatSpeed, 0, d.v[2] / flatSpeed], true).t < 0.5 + flatSpeed * dt) d.v[0] = d.v[2] = 0;     // stop at walls
    d.v[1] -= 9.8 * dt; p.x += d.v[0] * dt; p.y += d.v[1] * dt; p.z += d.v[2] * dt;
    // it stays on the soldier's side of walls, also low ones such as around the terrace: it is held higher than those, and would fall over them
    const ox = p.x - t.x, oz = p.z - t.z, far = Math.hypot(ox, oz); if (far > 0.01) { const most = Math.max(0, shootRay([t.x, t.y + 0.5, t.z], [ox / far, 0, oz / far], true).t - 0.45); if (far > most) { const k = Math.max(most, far - 4 * dt) / far; p.x = t.x + ox * k; p.z = t.z + oz * k; } }
    const floor = p.y + 0.4 - shootRay([p.x, p.y + 0.4, p.z], [0, -1, 0], true).t + 0.03;
    if (p.y <= floor && d.v[1] < 0) {
      p.y = floor; if (d.hit < 2) life.events.push({ type: 'clatter', from: t, soft: d.hit }); d.hit++;
      if (d.hit > 2) d.v = [0, 0, 0]; else { d.v[1] *= -0.28; d.v[0] *= 0.45; d.v[2] *= 0.45; }
    }
    if (d.hit) { g.quaternion.slerp(d.flat, 1 - Math.exp(-16 * dt)); if (d.hit > 2 && g.quaternion.angleTo(d.flat) < 0.01) { g.quaternion.copy(d.flat); d.rest = true; } }
    else { g.rotateX(d.spin[0] * dt); g.rotateY(d.spin[1] * dt); g.rotateZ(d.spin[2] * dt); }
  }
  function reset(t) {
    const b = t.body; b.arms.add(b.rifle); b.rifle.position.set(...GUN_AT); b.rifle.rotation.set(0, 0, 0); b.carry(1); b.carry(0); hands(b, 0); b.dead = 0; b.push = calmBody(); t.kick = t.jolt = false; b.arms.position.z = 0; b.bleed = false; b.fall = b.drop = null;
    for (const g of [b.hips, b.torso, b.head, b.armL, b.armR, b.arms, ...b.legs.flatMap(l => [l.thigh, l.shin, l.foot])]) g.rotation.set(0, 0, 0); b.hips.position.set(0, HIP, 0); b.gait = b.turn = b.idle = null; b.mix = null; b.rest = b.startle = 0; t.hip = t.chest = t.rot; t.mesh.rotation.set(0, t.rot, 0); for (const l of b.limbs) { l.up.quaternion.copy(l.held[0]); l.fore.quaternion.copy(l.held[1]); }
  }
  function pose(t, dt) {
    const b = t.body, m = t.mesh; if (!b.fall) { b.slide = slideOn(t); const there = Object.assign(Object.create(t), { x: t.x + b.slide[0], z: t.z + b.slide[1] }); b.fall = chooseFall(there); b.way = makeWay(there, b.fall); b.push = calmBody(); const g = b.gait, [lx, lz] = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0], slump: [0, 0] }[b.fall], c = Math.cos(t.rot), s = Math.sin(t.rot); b.along = g ? Math.max(0, Math.min(3, (g.vx * c - g.vz * s) * lx + (g.vx * s + g.vz * c) * lz)) : 0; b.lie = Math.random(); b.from = b.arms.rotation.x; b.grip = b.limbs.map(l => [l.up, l.fore, l.hand].map(g => g.quaternion.clone())); b.last = [b.hips, b.torso, b.head, ...b.legs.flatMap(l => [l.thigh, l.shin, l.foot])].map(g => [g, g.quaternion.clone()]); b.hipAt = b.hips.position.clone(); b.rise = t.rise || 0; b.yaw = t.hip === undefined ? 0 : Math.atan2(Math.sin(t.hip - t.rot), Math.cos(t.hip - t.rot)); dropRifle(t); }
    const P = react(t, dt), was = b.dead, total = t.hurt.part === 'head' ? BODY_FALL.headTime : BODY_FALL.time; b.dead += dt;
    const k = b.dead / total; if (was / total < BODY_FALL.land && k >= BODY_FALL.land) { life.events.push({ type: 'thud', from: t }); b.bleed = true; }
    if (b.bleed && k >= 1.1) { b.bleed = false; m.updateMatrixWorld(true); blood.pool(t); }
    const slump = b.fall === 'slump', buckle = clamp(k / 0.75) ** 1.7, topple = clamp((k - 0.08) / 0.92) ** (2.8 - 0.25 * b.along), limp = smooth((k - 0.1) / 0.7), after = Math.max(0, k - 1), bounce = Math.exp(-after * 9) * Math.sin(after * 16) * 0.05;
    b.hips.rotation.set(0, 0, 0); b.hips.position.x = 0; b.torso.rotation.z = b.head.rotation.y = 0; b.legs.forEach(l => l.foot.rotation.set(0.45 * limp, 0, 0));
    // they don't stand up out of a crouch (bent); the knees give way first, then straighten a little as the body lies down
    const bent = Math.acos(clamp(b.hipAt.y / HIP)) * (1 - topple), knee = Math.max(bent, slump ? 1.35 * buckle : 1.0 * buckle * (1 - 0.65 * topple)), extra = [0.25 + b.lie * 0.4, -0.15 + b.lie * 0.2];
    b.legs.forEach((l, i) => bend(l, Math.max(0, knee + (b.fall === 'front' ? -knee * topple : extra[i] * limp)), 2 * knee * (b.fall === 'front' ? 1 - 0.7 * topple : 1) + Math.max(0, extra[i]) * limp));
    b.hips.position.y = slump ? Math.min(b.hipAt.y, HIP - (HIP - 0.2) * buckle ** 1.3) : HIP * Math.cos(knee);
    b.limbs.forEach((l, i) => { const [up, fore, hand] = b.grip[i]; l.up.quaternion.slerpQuaternions(up, l.loose[0], limp); l.fore.quaternion.slerpQuaternions(fore, l.loose[1], limp); l.hand.quaternion.slerpQuaternions(hand, l.limp, limp); }); hands(b, smooth((k - 0.15) / 0.6));      // elbows, wrists and fingers relax
    const turn = Math.PI / 2 * topple - bounce * topple; m.rotation.set(0, t.rot + b.yaw * (1 - smooth(k / 0.35)), 0);
    if (b.fall === 'back') m.rotation.x = -turn; if (b.fall === 'front') m.rotation.x = turn; if (b.fall === 'left') m.rotation.z = turn; if (b.fall === 'right') m.rotation.z = -turn;
    const side = b.fall === 'left' || b.fall === 'right'; const aside = smooth(k * 1.15), gone = 1 - Math.exp(-b.dead / REACT.keep); m.position.set(t.x + b.slide[0] * gone + b.way[0] * aside, t.y + (slump ? 0 : (side ? 0.28 : 0.14) * topple), t.z + b.slide[1] * gone + b.way[1] * aside);
    b.torso.rotation.x = slump ? 0.75 * limp : b.fall === 'back' ? 0.35 * buckle * (1 - topple) : b.fall === 'front' ? 0.3 * buckle * (1 - topple) : 0.3 * limp; b.torso.rotation.y = (b.lie - 0.5) * 0.4 * limp;
    b.head.rotation.x = slump ? 0.7 * limp : b.fall === 'back' ? -0.25 * limp : 0.15 * limp; b.head.rotation.z = (b.lie - 0.5) * 1.1 * limp;
    // the arms let go and spread
    b.arms.rotation.x = b.from + ((slump ? 1.1 : b.fall === 'back' ? 0.1 : 1.2) - b.from) * limp;
    b.armL.rotation.y = -(b.fall === 'back' ? 1.55 : 0.35) * limp; b.armR.rotation.y = (b.fall === 'back' ? 1.5 : 0.5) * limp;
    if (side) { b.armL.rotation.y = b.fall === 'left' ? 0 : -0.3 * limp; b.armR.rotation.y = b.fall === 'right' ? 0 : 0.3 * limp; b.torso.rotation.y *= 0.4; }
    if (b.fall === 'back') { b.arms.rotation.x = b.from * (1 - limp); b.armL.rotation.z = 1.5 * limp; b.armR.rotation.z = -1.5 * limp; }     // palms flat
    const from = smooth(k / 0.35); if (from < 1) { for (const [g, q] of b.last) { const to = g.quaternion.clone(); g.quaternion.slerpQuaternions(q, to, from); } b.hips.position.lerp(b.hipAt, 1 - from); m.position.y += b.rise * (1 - from); }      // out of the step they were in
    b.torso.rotation.x += P.pitch; b.torso.rotation.y += P.twist; b.torso.rotation.z += P.roll; b.head.rotation.x += P.nod; b.head.rotation.z += P.tilt; b.arms.position.z *= Math.exp(-12 * dt);      // the last hit still goes through the body
  }
  const LOW = { grip: [0, 0, 0], turn: [0, 0, 0] };      // the mix of all ways to carry the rifle
  // which style they are in, where they glance, and on which leg they rest
  function live(t, dt) {
    const b = t.body, S = b.style, ran = (a, z) => a + Math.random() * (z - a), mood = t.mood || 0, X = b.mix ??= { calm: +!mood, fight: +(mood === 2), lift: +!!mood, run: +!!t.running, mood, keep: 0, jump: 9, hard: 0 };
    const to = (k, goal, w) => { const v = k + 'v', d = X[k] - goal, e = Math.exp(-w * dt), q = ((X[v] || 0) + w * d) * dt; X[k] = goal + (d + q) * e; X[v] = ((X[v] || 0) - w * q) * e; return clamp(X[k]); };      // a spring that doesn't swing back
    if (mood > X.mood) { X.jump = 0; X.hard = CHANGE.start[X.mood ? 2 : mood - 1]; X.quick = Math.max(CHANGE.combat[0], Math.min(CHANGE.combat[1], CHANGE.ready / Math.max(0.1, t.wait || 0.45))); } X.keep = mood === 2 ? CHANGE.keep : mood ? Math.max(0, X.keep - dt) : 0; const as = X.keep > 0 && !t.running ? 2 : mood, speed = k => as === 2 ? X.quick || CHANGE.combat[1] : CHANGE[k][as];
    S.calm = to('calm', +!as, speed('style')); S.fight = Math.min(1 - S.calm, to('fight', +(as === 2), as === 1 ? CHANGE.leave : speed('style'))); S.search = 1 - S.calm - S.fight; b.lift = to('lift', +!!as, speed('lift')); b.run = to('run', +!!t.running, CHANGE.run[t.running ? 0 : 1]);
    X.jump += dt; b.startle = X.hard * X.jump / CHANGE.peak * Math.exp(1 - X.jump / CHANGE.peak);
    const I = b.idle ??= { next: ran(0, 2), side: 0, up: 0, atSide: 0, atUp: 0, shift: ran(2, 8), leg: b.me.leg }, walking = t.moving > 0.3 || t.belt > 0.3;
    if (X.mood && !mood) Object.assign(I, { next: 1.1, side: 0.55 * I.leg, last: true }); else if (I.last && I.next <= dt) Object.assign(I, { next: 1.4, side: -I.side, last: false }); X.mood = mood;      // giving up: one last look to both sides
    if (t.eyeing) { I.next = Math.max(I.next, 0.6); I.side = I.up = 0; }      // something is there
    if ((I.next -= dt) <= 0) { const [a, z, w, h] = STYLE.glance[t.mood === 1 ? 'search' : 'calm']; I.next = ran(a, z) * (t.wary ? 0.6 : 1) * b.me.slow; I.side = Math.random() < 0.3 ? 0 : ran(-w, w) * (walking ? 0.7 : 1); I.up = ran(-h * 0.5, h); }
    if ((I.shift -= dt) <= 0) { I.shift = ran(...STYLE.shift) * b.me.slow; I.leg = -I.leg; }
    const k = 1 - Math.exp(-(t.mood === 1 ? 9 : 5) * dt); I.vs = (I.vs || 0) + (I.side - (I.vs || 0)) * k; I.vu = (I.vu || 0) + (I.up - (I.vu || 0)) * k; I.atSide += (I.vs - I.atSide) * k; I.atUp += (I.vu - I.atUp) * k;
    b.rest += ((walking ? 0 : I.leg * S.calm) - b.rest) * (1 - Math.exp(-(walking || t.mood ? 9 : 2.6) * dt)); return I;
  }
  return {
    update(dt) {
      for (const t of targets) {
        const b = t.body, m = t.mesh; if (t.backup) m.visible = !t.absent; if (t.absent) { if (b.fall) reset(t); continue; }
        if (t.down) { if (b.dead < 3) pose(t, dt); moveRifle(t, dt); continue; }
        if (b.fall) reset(t);
        const I = live(t, dt), c = b.run, up = b.lift * (1 - c), jump = b.startle;      // c: running, with the rifle in front of the chest. up: rifle at the shoulder
        const P = react(t, dt); const turned = turnBody(t, t.mood === 2 ? 1 : up, dt), w = walkBody(t, dt), { on } = w; m.position.set(t.x, t.y + t.rise, t.z); m.rotation.set(0, t.hip, 0);      // js/gait.js: which way each part faces, legs and hips
        b.time += dt; const breath = Math.sin(b.time * 1.7) * 0.012, S = b.style, low = up * S.search, still = 1 - S.fight * 0.8, loose = (1 - up * 0.75) * b.me.sway, look = I.atSide * (1 - S.fight) * (1 - 0.5 * c);
        b.beat = (b.beat || 0) + (w.beat - (b.beat || 0)) * (1 - Math.exp(-14 * dt));
        // the shoulders turn against the hips, and the head stays level. With the rifle up all of this is much less, so it keeps pointing the right way
        b.torso.rotation.set(w.lean + up * 0.09 + c * 0.1 + breath * still + b.me.stoop * S.calm + 0.06 * S.search + 0.075 * S.fight - jump * 0.1 + P.pitch + P.curl - P.chest, turned.chest - w.yaw * (1 + 0.75 * on * loose) + look * 0.2 * S.calm + P.twist - P.shoulder, -w.roll * 0.9 - b.rest * 0.05 + P.roll); t.dip = b.hips.position.y - HIP; t.fore = Math.sin(b.torso.rotation.x) * 0.62; t.aside = -Math.sin(P.roll) * 0.62;      // where the head and body can be hit
        b.head.rotation.set(P.nod - P.curl * 0.5 + P.chest * 0.6 - up * 0.06 - c * 0.08 - w.lean * 0.7 - 0.05 * S.search - 0.06 * S.fight - b.me.stoop * 0.6 * S.calm + I.atUp * (1 - S.fight) - jump * 0.04, Math.max(-1.1, Math.min(1.1, turned.head + look)) - P.twist * 0.6 + P.shoulder * 0.7 + w.yaw * 0.75 * on * loose, -up * 0.14 * (1 - low * 0.8) + b.me.tilt * S.calm + b.rest * 0.03 + P.tilt);
        b.arms.rotation.x = (0.75 * (1 - S.calm) + 0.1 * S.calm) * (1 - b.lift) * (1 - c) + STYLE.ready * low + jump * 0.1 * up - jump * 0.16 * (1 - up) - (0.06 * S.search + 0.075 * S.fight) * up - t.pitch * up - up * 0.09 - w.lean * up + P.dip - P.up - b.beat * 0.22 * loose;      // the rifle dips a little with every step
        b.arms.position.z = -P.back;
        const e = Math.max(c, S.calm * (1 - b.lift)), q = e ? c / Math.max(e, c + S.calm * (1 - b.lift)) : 0, [A, B] = PERSON.calm; for (const n of ['grip', 'turn']) for (let j = 0; j < 3; j++) { const calm = A[n][j] + (B[n][j] - A[n][j]) * b.me.hold; LOW[n][j] = calm + (PERSON.carry[n][j] - calm) * q; }
        b.carry(e < 0.001 ? 0 : e, [w.yaw * (0.16 * q + 0.07), b.beat * -0.07 + breath * 0.3, w.yaw * 0.7 * q], LOW);
      }
    },
  };
}
