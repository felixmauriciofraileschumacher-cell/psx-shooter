// How enemies walk. Each foot stays where it was put down until it is lifted for the next step, and the hips, knees and ankles follow from that. Only looks: where somebody goes is decided in js/enemies.js.
// thigh, shin: metres from hip to knee and from knee to ankle. ankle: its height above the ground. ball, heel: where the sole bends or rests, in front of and behind the ankle. reach: a leg is never stretched further than this
// stairs: longest step on stairs, about two of them. len: length of a step at a standstill and what every m/s adds. down: share of the time a foot is on the ground, and what every m/s takes away. lift: how high a foot is raised. wide: from the middle to a foot, walking and standing. out: how far the toes point outwards
const GAIT = { thigh: 0.43, shin: 0.36, ankle: 0.09, ball: 0.11, heel: -0.06, reach: 0.783, len: [0.42, 0.172], down: [0.64, 0.04], lift: [0.045, 0.028], wide: [0.075, 0.115], out: 0.12, step: 0.34, stairs: 0.5, slack: 0.11, twist: 0.45 };

// How enemies turn: the head looks first, then the chest follows, then the hips, and the feet step around. t.rot, which decides what they see and when they shoot, stays as it is (js/enemies.js); the chest and rifle keep close to it while aiming.
// twist: how far the chest turns before the hips follow, [relaxed, rifle up]. settle: seconds until the hips follow a smaller turn. most: the furthest the chest turns on the hips, and the head on the chest. speed: how quickly each part follows, higher = quicker, [relaxed, rifle up]; shot: the chest just before shooting. share: how much of a small turn the chest does while relaxed; the head does the rest. side: how far the hips turn towards where they walk while looking elsewhere
const TURN = { twist: [0.5, 0.35], settle: 0.7, most: { chest: 0.7, head: 0.95 }, speed: { hips: [6, 8], walk: 9, chest: [12, 40], shot: 100, head: [11, 14] }, share: 0.55, side: 0.65 };
const turnBody = (() => {
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mix = ([a, b], k) => a + (b - a) * k, within = (v, m) => Math.max(-m, Math.min(m, v));
  const follow = (o, k, to, w, dt) => { const v = k + 'v', d = wrap(o[k] - to), e = Math.exp(-w * dt), q = ((o[v] || 0) + w * d) * dt; o[k] = to + (d + q) * e; o[v] = ((o[v] || 0) - w * q) * e; };
  // up: 0 = rifle down, 1 = at the shoulder. Sets t.hip and t.chest, and returns how far the chest turns on the hips and the head on the chest
  return function (t, up, dt) {
    const b = t.body, look = t.look ?? t.rot, f = b.turn ??= { hip: t.rot, chest: t.rot, head: t.rot, still: 0, on: false, was: t.rot }, moving = t.moving > 0.3 || t.belt > 0.3;
    if (dt > 0) {
      const off = Math.abs(wrap(t.rot - f.hip)), speed = Math.abs(wrap(t.rot - f.was)) / dt; f.was = t.rot;
      if (moving) { f.on = true; follow(f, 'hip', t.rot + (t.moving > 0.3 ? within(wrap(t.heading - t.rot), TURN.side) : 0), TURN.speed.walk, dt); }
      else {
        f.still = off > 0.15 ? f.still + dt : 0; if (off > mix(TURN.twist, up) || f.still > TURN.settle) f.on = true; else if (off < 0.05 && speed < 0.2) f.on = false;
        follow(f, 'hip', f.on ? t.rot : f.hip, mix(TURN.speed.hips, up), dt);
      }
      f.hip = t.rot - within(wrap(t.rot - f.hip), TURN.most.chest);
      const d = wrap(t.rot - f.hip), small = 1 - Math.max(0, Math.min(1, (Math.abs(d) - 0.15) / 0.3));
      follow(f, 'chest', f.hip + d * mix([moving ? 1 : 1 - (1 - TURN.share) * small, 1], up), t.mood === 2 && t.wait < 0.15 ? TURN.speed.shot : mix(TURN.speed.chest, up), dt); f.chest = f.hip + within(wrap(f.chest - f.hip), TURN.most.chest);
      follow(f, 'head', f.chest + within(wrap(look - f.chest), TURN.most.head), mix(TURN.speed.head, up), dt);
    }
    t.hip = f.hip; t.chest = f.chest; return { chest: wrap(f.chest - f.hip), head: within(wrap(f.head - f.chest), TURN.most.head) };
  };
})();

const walkBody = (() => {
  const V = () => new THREE.Vector3(), H = V(), A = V(), P = V(), X = V(), U = V(), F = V(), M = new THREE.Matrix4(), hipQ = new THREE.Quaternion(), all = new THREE.Quaternion(), tmp = new THREE.Quaternion(), foot = new THREE.Euler(0, 0, 0, 'YXZ');
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ground = (x, z, y) => { const f = NAV.floorAt(x, z, y, 0.05); return y - f > 0.42 ? y : f; };      // never down over an edge
  // the height of the ground under somebody: on stairs the slope, not every single step. Looks a little ahead, because the body follows a little late
  function slope(t, g, s, c) {
    const q = Math.hypot(g.vx, g.vz), ux = q > 0.2 ? g.vx / q : s, uz = q > 0.2 ? g.vz / q : c, h = { 0: t.y }, at = i => h[i] ??= ground(t.x + ux * i * 0.2, t.z + uz * i * 0.2, at(i - Math.sign(i))); if (at(1) === t.y && at(2) === t.y && at(3) === t.y && at(-1) === t.y && at(-2) === t.y) { g.steep = 0; return t.y; } g.steep = Math.min(1, Math.abs(at(2) - at(-2)) / 0.4);
    const o = Math.min(q, 3) * 0.7; let y = 0; for (const d of [-2, -1, 0, 1, 2]) { const e = d + o, n = Math.floor(e); y += (at(n) + (at(n + 1) - at(n)) * (e - n)) / 5; } return y;
  }
  const spring = (o, k, to, w, dt) => { const v = k + 'v', d = o[k] - to, e = Math.exp(-w * dt), q = ((o[v] || 0) + w * d) * dt; o[k] = to + (d + q) * e; o[v] = ((o[v] || 0) - w * q) * e; };      // follows softly, without jolts and without swinging back
  const side = i => i ? 1 : -1;      // 0 = right, 1 = left
  function fresh(t) {
    const c = Math.cos(t.hip), s = Math.sin(t.hip);
    return { x: t.x, y: t.y, z: t.z, vx: 0, vz: 0, push: 0, hip: null, feet: [0, 1].map(i => ({ x: t.x + c * side(i) * GAIT.wide[1], z: t.z - s * side(i) * GAIT.wide[1], y: t.y, yaw: t.hip + side(i) * GAIT.out, pitch: 0, air: null })) };
  }
  // sets the legs and hips and returns what the upper body needs: on: 0 standing, 1 walking, yaw and roll of the hips, lean: forwards, beat: up and down with the steps
  return function (t, dt) {
    const b = t.body, me = b.me, S = b.style; let g = b.gait; if (!g || Math.hypot(t.x - g.x, t.z - g.z) > 1 || Math.abs(t.y - g.y) > 1.2) g = b.gait = fresh(t);
    const c = Math.cos(t.hip), s = Math.sin(t.hip), belt = (t.belt || 0) * dt;      // belt: walking on the spot, for the model viewer
    if (dt > 0) {
      const k = 1 - Math.exp(-12 * dt), was = g.vx * s + g.vz * c; g.vx += ((t.x - g.x + belt * s) / dt - g.vx) * k; g.vz += ((t.z - g.z + belt * c) / dt - g.vz) * k; g.push += ((g.vx * s + g.vz * c - was) / dt - g.push) * (1 - Math.exp(-7 * dt));
      g.x = t.x; g.z = t.z; const y = slope(t, g, s, c); spring(g, 'y', y, 14, dt);
      if (belt) for (const f of g.feet) for (const p of [f, f.air]) if (p) { p.x -= belt * s; p.z -= belt * c; }
    }
    g.y = clamp(g.y, t.y - 0.75, t.y + 0.75); t.rise = g.y - t.y;      // on stairs the body follows a little later. js/weapon.js moves the places you can hit along with it
    const speed = Math.hypot(g.vx, g.vz), going = speed > 0.25, on = ease(speed / 0.8), fx = speed > 0.01 ? g.vx / speed : s, fz = speed > 0.01 ? g.vz / speed : c;
    g.short = (g.short || 0) + ((g.steep || 0) - (g.short || 0)) * (1 - Math.exp(-8 * dt)); const flat = Math.min(GAIT.len[0] + GAIT.len[1] * speed, 0.2 + speed * 0.5), len = (flat + (Math.min(flat, GAIT.stairs) - flat) * g.short) * (1 - 0.1 * S.search) * me.pace, down = GAIT.down[0] - GAIT.down[1] * speed, ahead = len * down, wide = GAIT.wide[1] + (GAIT.wide[0] - GAIT.wide[1]) * on + 0.03 * S.fight + me.wide, out = GAIT.out + me.out * (S.calm + 0.4), stance = [-0.12, 0.17];
    const home = i => { const z = stance[i] * b.lift * (1 - on), x = side(i) * (wide + 0.015 * b.lift); return [t.x + c * x + s * z, t.z - s * x + c * z]; }, homes = [home(0), home(1)], feet = g.feet;
    const rel = feet.map((f, i) => (f.x - homes[i][0]) * fx + (f.z - homes[i][1]) * fz);      // how far a foot is in front of where it would stand

    // lift a foot? Only while the other one is on the ground
    if (!feet[0].air && !feet[1].air) {
      let pick = -1, dur = GAIT.step;
      if (going) { const i = rel[0] < rel[1] ? 0 : 1; if (rel[i] < -ahead || rel[1 - i] < 0.08 && rel[i] < -0.05) { pick = i; dur = clamp((1 - down) * 2 * len / speed, 0.17, 0.46); } }
      else { const off = feet.map((f, i) => Math.hypot(f.x - homes[i][0], f.z - homes[i][1]) / GAIT.slack + Math.abs(turn(t.hip + side(i) * out - f.yaw)) / GAIT.twist), i = off[0] > off[1] ? 0 : 1; if (off[i] > 1) pick = i; }
      if (pick >= 0) { const f = feet[pick]; f.air = { x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch, s: 0, dur }; }
    }
    feet.forEach((f, i) => {
      const a = f.air;
      if (!a) {      // on the ground: the toes come down after landing, and the heel comes up before the next step
        const heel = ease((-rel[i] - 0.1) / (ahead * 1.15)) * 0.7 * on; f.pitch = f.pitch < 0 ? Math.min(0, f.pitch + 4.5 * dt) : f.pitch + (heel - f.pitch) * (1 - Math.exp(-20 * dt)); return;
      }
      const o = feet[1 - i], late = Math.hypot(o.x - t.x, o.z - t.z) - Math.max(0.3, ahead * 1.1); a.s = Math.min(1, a.s + dt / a.dur * (1 + clamp(late / 0.1, 0, 2.5)));      // the other foot is getting too far behind: hurry
       const left = (1 - a.s) * a.dur, reach = going ? ahead : 0; let x = homes[i][0] + g.vx * left + fx * reach, z = homes[i][1] + g.vz * left + fz * reach;
      const y = ground(x, z, t.y); a.to = a.to === undefined ? y : a.to + (y - a.to) * (1 - Math.exp(-28 * dt)); const e = ease(a.s), up = y > a.y + 0.03 ? ease(a.s * 1.7) : e, yaw = t.hip + side(i) * out;
      f.x = a.x + (x - a.x) * e; f.z = a.z + (z - a.z) * e; f.y = a.y + (a.to - a.y) * up + Math.sin(Math.PI * a.s) * (GAIT.lift[0] + GAIT.lift[1] * speed) * (1 - 0.3 * S.search); f.yaw = a.yaw + turn(yaw - a.yaw) * e; f.pitch = a.pitch * (1 - ease(a.s * 1.4)) - 0.28 * on * ease(a.s * 2 - 1);
      if (a.s === 1) { f.air = null; f.y = y; if (speed > 0.5 && !t.belt) life.events.push({ type: 'step', from: t, speed: t.moving || speed }); }
    });

    // the hips: between the feet, lower the further these are apart, never higher than the legs can reach
    const local = feet.map(f => { const p = f.pitch, q = p > 0 ? GAIT.ball : GAIT.heel, h = GAIT.ankle * Math.cos(p) + q * Math.sin(p), far = q + GAIT.ankle * Math.sin(p) - q * Math.cos(p), x = f.x + Math.sin(f.yaw) * far - t.x, z = f.z + Math.cos(f.yaw) * far - t.z; return { x: x * c - z * s, y: f.y + h - g.y, z: x * s + z * c }; });
    const apart = local[0].z - local[1].z, air = feet.map(f => f.air ? Math.sin(Math.PI * f.air.s) : 0), yaw = clamp(apart * 0.26, -0.2, 0.2) * (0.35 + 0.65 * on), roll = (air[0] - air[1]) * 0.045 * on * (1 + 0.5 * S.calm) + b.rest * 0.1 + b.push.sag, sway = (air[0] - air[1]) * 0.018 * on * (1 + 0.8 * S.calm) + b.rest * -0.055;      // b.rest: standing with the weight on one leg
    let high = PERSON.hip - 0.012 - b.lift * 0.035 - S.search * 0.03 - S.fight * 0.045 - me.low * (1 - S.calm) - Math.abs(b.rest) * 0.012 - b.startle * 0.05 - b.push.drop - on * (0.012 + 0.008 * speed) - apart * apart * 0.06; local.forEach((p, i) => { const a = feet[i].air, h = Math.hypot(p.x - side(i) * 0.088 - sway, p.z); high = Math.min(high, p.y + Math.sqrt(Math.max(0.05, GAIT.reach ** 2 - h * h)) + (a ? Math.sin(Math.PI * a.s) * 0.35 : 0)); });
    if (g.hip === null) g.hip = high; const before = g.hip; spring(g, 'hip', high, 21, dt); b.hips.position.set(sway, g.hip, 0); b.hips.rotation.set(0, yaw, roll); hipQ.copy(b.hips.quaternion);

    b.legs.forEach((l, i) => {      // two bones from the hip to the ankle, with the knee towards the front
      const p = local[i], f = feet[i], look = turn(f.yaw - t.hip); H.set(side(i) * 0.088, 0, 0).applyQuaternion(hipQ).add(b.hips.position); A.set(p.x, p.y, p.z).sub(H); const T = GAIT.thigh, S = GAIT.shin, L = clamp(A.length(), 0.25, GAIT.reach + 0.004); U.copy(A).normalize().negate();
      P.set(Math.sin(look * 0.6 + side(i) * 0.05), 0, Math.cos(look * 0.6 + side(i) * 0.05)); X.crossVectors(U, P).normalize(); F.crossVectors(X, U);
      const a = Math.acos(clamp((T * T + L * L - S * S) / (2 * T * L), -1, 1)), k = Math.acos(clamp((S * S + L * L - T * T) / (2 * S * L), -1, 1)); U.multiplyScalar(Math.cos(a)).addScaledVector(F, -Math.sin(a)); F.crossVectors(X, U); M.makeBasis(X, U, F); all.setFromRotationMatrix(M);
      l.thigh.quaternion.copy(hipQ).invert().multiply(all); l.shin.rotation.set(a + k, 0, 0); all.multiply(l.shin.quaternion).invert(); foot.set(f.pitch, look, 0); l.foot.quaternion.copy(all).multiply(tmp.setFromEuler(foot));
    });
    return { on, yaw, roll, lean: on * 0.028 * Math.min(speed, 3) + clamp(g.push * 0.022, -0.09, 0.09), beat: dt > 0 ? clamp((g.hip - before) / dt, -0.5, 0.5) * on : 0 };
  };
})();
