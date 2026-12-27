// Your own body, the one you see when you look down: plate carrier, battle belt, desert camouflage, knee pads and boots. No head or arms: those belong to the camera and the gun.
// One continuous skin over all joints, like the enemies, made with skinTools in people.js. The feet are placed first and the knees bend to reach them.
const SOLDIER = { light: 1, hips: 0.99, thigh: 0.44, shin: 0.43, ankle: 0.09, wide: 0.092 };      // metres, in the straight pose the skin is modelled in; the top of the leg is 3 cm below the hips
// Your own steps. A foot that has landed stays where it is until its next step, in time with the footstep sounds. down: metres you move on while one foot is on the ground, most: and the largest share of the time, for slow steps. lift: how high a foot is raised [slowly, running], reach: a leg is never stretched further than this.
// Standing still: rest: where the right and left foot stand (metres behind the middle), wide: and to the side. A foot only steps when it is off by this much (off: metres, turned: radians), time: seconds for that step
const STRIDE = { down: 0.8, most: 0.6, lift: [0.08, 0.17], reach: 0.862, rest: [-0.1, -0.24], wide: 0.135, off: 0.1, turned: 0.6, time: 0.26 };
// The skeleton, in this order: hips, chest, then for each leg: half hip, thigh, half knee, shin, half ankle, foot. The "half" bones turn half as far as their joint and keep it round. k: 0 = right, 1 = left
const SOLDIER_LEG = k => 2 + k * 6;

function makeSoldier(scene, material) {
  const { hips: H, thigh: L1, shin: L2, ankle: ANKLE, wide } = SOLDIER, Q = () => new THREE.Quaternion(), joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const half = (parent, place, turn) => { const g = joint(parent, 0, 0, 0), q = Q(), none = Q(); g.updateMatrix = function () { g.position.copy(place); turn(q); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); g.quaternion.copy(none).slerp(q, 0.5); THREE.Object3D.prototype.updateMatrix.call(g); }; return g; };
  const root = new THREE.Group(); root.rotation.order = 'YXZ'; root.visible = false; scene.add(root); const hips = joint(root, 0, H, 0), chest = joint(root, 0, H, 0), bones = [hips, chest];
  const legs = [1, -1].map(s => {
    const thigh = joint(hips, s * wide, -0.03, 0), shin = joint(thigh, 0, -L1, 0), foot = joint(root, s * wide, ANKLE, 0);
    const top = half(hips, thigh.position, q => q.copy(thigh.quaternion)), knee = half(thigh, shin.position, q => q.copy(shin.quaternion)), ankle = half(shin, new THREE.Vector3(0, -L2, 0), q => q.copy(hips.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert().multiply(foot.quaternion));
    bones.push(top, thigh, knee, shin, ankle, foot); return { s, thigh, shin, foot, x: 0, z: 0, y: 0, yaw: 0, air: null };
  });
  root.updateWorldMatrix(true, true); const start = root.matrixWorld.clone().invert(), skeleton = new THREE.Skeleton(bones, bones.map(b => start.clone().multiply(b.matrixWorld).invert())); let triangles = 0;
  // it casts no shadow, because it has no head or arms and only exists while you look down
  for (const { name, geometry } of SOLDIER.shape ??= shapeSoldier()) { const m = new THREE.SkinnedMesh(geometry, material(name)); m.bind(skeleton, new THREE.Matrix4()); m.receiveShadow = true; root.add(m); triangles += geometry.index.count / 3; }

  let y = player.y, stepX = 0, stepZ = 0, awake = false, onBelt = false;
  const TURN = Math.PI * 2, smooth = v => v * v * (3 - 2 * v), wrap = a => a - TURN * Math.round(a / TURN), under = (x, z) => { if (onBelt) return player.y; const f = NAV.floorAt(x, z, player.y, 0.05); return Math.abs(player.y - f) > 0.42 ? player.y : f; };      // never down over an edge
  // where a foot is or goes, in the world. l.air: null = on the ground, otherwise { t: 0 to 1, from, first: where in the rhythm it left the ground, slow: a step on the spot }
  function walk(l, dt, phase, speed, dx, dz, duck, sin, cos) {
    const bx = root.position.x, bz = root.position.z, out = (x, z) => [bx + x * cos + z * sin, bz - x * sin + z * cos], moving = speed > 0.3 && Math.hypot(player.vx, player.vz) > 0.16, right = l.s > 0, other = legs[right ? 1 : 0];
    const lx = l.s * (STRIDE.wide + duck * 0.03), still = (right ? STRIDE.rest[0] + 0.16 * duck : STRIDE.rest[1] - 0.1 * duck), toe = player.yaw - l.s * 0.12;
    let goal, k = null;
    if (moving) {
      const rate = player.crouched ? 3.3 : player.sprinting ? 2.05 : 2.5, down = Math.min(STRIDE.most, STRIDE.down / (TURN / rate)), q = (((phase + (right ? Math.PI : 0)) / TURN) % 1 + 1) % 1, half = down * TURN / rate / 2; goal = out(lx + dx * half, -0.14 + (still + 0.17) * duck + dz * half);
      if (q >= down) { const a = (q - down) / (1 - down); if (!l.air || l.air.slow || l.air.late || a < l.air.last) l.air = { from: [l.x, l.z, l.y, l.yaw], off: [l.x - bx, l.z - bz], first: a }; l.air.last = a; k = l.air.k = (a - l.air.first) / Math.max(0.05, 1 - l.air.first); }
      else if (l.air) {      // it lands. Still far from done, because you just set off or changed pace: finish the step quickly instead of jumping there
        if (!l.air.late && (l.air.slow || l.air.k < 0.85)) l.air = { from: [l.x, l.z, l.y, l.yaw], off: [l.x - bx, l.z - bz], late: true, t: 0 };
        if (l.air.late) { l.air.t += dt / 0.14; k = l.air.t; } if (!l.air.late || k >= 1) { l.air = null; k = null; [l.x, l.z] = goal; l.y = under(l.x, l.z); l.yaw = toe; }
      }
    } else {
      goal = out(lx, still); const off = Math.hypot(goal[0] - l.x, goal[1] - l.z), turned = Math.abs(wrap(toe - l.yaw));
      if (l.air ? !l.air.slow : !other.air && (off > STRIDE.off || turned > STRIDE.turned)) l.air = { t: 0, from: [l.x, l.z, l.y, l.yaw], slow: true };
      if (l.air) { l.air.t += dt / STRIDE.time; k = l.air.t; if (k >= 1) { l.air = null; k = null; [l.x, l.z] = goal; l.y = under(l.x, l.z); l.yaw = toe; } }
    }
    let lift = 0;
    if (l.air && k !== null) {
      k = Math.max(0, Math.min(1, k)); const e = smooth(k), f = l.air.from, to = under(...goal), run = Math.min(1, Math.max(0, (speed - 2.8) / 3.2)), high = moving ? STRIDE.lift[0] + (STRIDE.lift[1] - STRIDE.lift[0]) * run : 0.05;
      if (l.air.off) {      // on the move the foot swings along with the body: it trails behind at first and comes back a little just before it lands, so it meets the ground gently
        const o = l.air.off, T = l.air.late ? 0.14 : (1 - l.air.first) * (1 - Math.min(STRIDE.most, STRIDE.down / 3)) * 2.5 / Math.max(1, speed), w = T * (0.25 * k * k * (1 - k) - 0.45 * k * (1 - k) * (1 - k));
        l.x = bx + o[0] + (goal[0] - bx - o[0]) * e + player.vx * w; l.z = bz + o[1] + (goal[1] - bz - o[1]) * e + player.vz * w;
      } else { l.x = f[0] + (goal[0] - f[0]) * e; l.z = f[1] + (goal[1] - f[1]) * e; }
      l.yaw = f[3] + wrap(toe - f[3]) * e; l.y = f[2] + (to - f[2]) * smooth(Math.min(1, to > f[2] ? k * 1.7 : k)); lift = Math.sin(Math.PI * k ** 0.8) * high;
    }
    // where that is, seen from the body. Pulled along when it is really too far away, after a sudden change of direction
    const wx = l.x - bx, wz = l.z - bz; let fx = wx * cos - wz * sin, fz = wx * sin + wz * cos; const far = Math.hypot(fx, fz + 0.1); if (far > 0.62) { const m = 0.62 / far; fx *= m; fz = (fz + 0.1) * m - 0.1; [l.x, l.z] = out(fx, fz); if (l.air && l.air.slow) { l.air.from = [l.x, l.z, l.y, l.yaw]; l.air.t = 0; } }
    return [fx, fz, lift];
  }
  function update(dt, phase, shown, belt) {      // phase: two steps for every 2 pi. belt: walking on the spot, for the model viewer: the ground moves instead
    onBelt = !!belt; if (belt) for (const l of legs) { l.x -= player.vx * dt; l.z -= player.vz * dt; }
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw), side = player.vx * cos - player.vz * sin, ahead = player.vx * sin + player.vz * cos, ease = 1 - Math.exp(-12 * dt); y += (player.y - y) * (1 - Math.exp(-14 * dt)); if (Math.abs(player.y - y) > 1) y = player.y;
    stepX += (side - stepX) * ease; stepZ += (ahead - stepZ) * ease; root.visible = shown; if (!shown) { awake = false; return; }
    const speed = Math.hypot(stepX, stepZ), go = Math.min(1, speed / 1.2), dx = speed > 0.05 ? stepX / speed : 0, dz = speed > 0.05 ? stepZ / speed : 0, duck = player.duck * player.duck * (3 - 2 * player.duck);
    root.position.set(player.x + sin * GEAR.bodyBack, y, player.z + cos * GEAR.bodyBack); root.rotation.y = player.yaw;
    if (!awake || Math.hypot(legs[0].x - root.position.x, legs[0].z - root.position.z) > 1.5) { awake = true; for (const l of legs) { const x = l.s * STRIDE.wide, z = STRIDE.rest[l.s > 0 ? 0 : 1]; l.x = root.position.x + x * cos + z * sin; l.z = root.position.z - x * sin + z * cos; l.y = under(l.x, l.z); l.yaw = player.yaw - l.s * 0.12; l.air = null; } }
    hips.position.set(player.lean * 0.05, 0.93 - 0.51 * duck - go * 0.02 - Math.abs(Math.sin(phase)) * go * 0.015, 0.09 + duck * 0.1); hips.rotation.set(-0.06 - duck * 0.22, 0, 0);
    // the chest hangs between the hips and your head, so it follows crouching and leaning
    const hy = hips.position.y, tall = Math.max(0.2, head.y - y - hy - 0.17), aside = (head.x - player.x) * cos - (head.z - player.z) * sin - hips.position.x; chest.position.copy(hips.position); chest.position.z -= 0.02 * duck; chest.scale.y = Math.hypot(tall, aside) / 0.53 / Math.cos(0.4 * duck); chest.rotation.set(-0.4 * duck, 0, -Math.atan2(aside, tall + 0.17));
    for (const l of legs) {
      const [fx, fz, lift] = walk(l, dt, phase, speed, dx, dz, duck, sin, cos), low = l.y - y + ANKLE + lift + (l.s > 0 ? 0.03 * duck : 0);
      // a leg that would have to stretch too far lifts its heel instead
      const hipAt = root.worldToLocal(hips.localToWorld(l.thigh.position.clone())), wide = Math.hypot(fx - hipAt.x, fz - hipAt.z), fy = Math.max(low, hipAt.y - Math.sqrt(Math.max(0.01, STRIDE.reach ** 2 - wide * wide))), heel = Math.min(0.9, (fy - low) * 5) * (fz > hipAt.z ? 1 : -0.5);
      l.foot.position.set(fx, fy, fz); l.foot.rotation.set(-heel - lift * 3 - (l.s > 0 ? 0.35 * duck : 0), l.yaw - player.yaw, 0);
      // knee: the point that is L1 from the hip and L2 from the ankle, pushed forwards
      const h = hips.localToWorld(l.thigh.position.clone()), q = root.worldToLocal(h), a = new THREE.Vector3(fx, fy, fz).sub(q), d = Math.min(a.length(), L1 + L2 - 0.002), dir = a.normalize(), k = (L1 * L1 - L2 * L2 + d * d) / (2 * d), out = new THREE.Vector3(l.s * 0.12, 0, -1), high = Math.sqrt(Math.max(0, L1 * L1 - k * k)); out.sub(dir.clone().multiplyScalar(out.dot(dir))).normalize();
      const knee = dir.clone().multiplyScalar(k).add(out.multiplyScalar(high)), down = new THREE.Vector3(0, -1, 0), inv = hips.quaternion.clone().invert(), t = new THREE.Quaternion().setFromUnitVectors(down, knee.clone().normalize()), sh = new THREE.Quaternion().setFromUnitVectors(down, dir.clone().multiplyScalar(d).sub(knee).normalize());
      l.thigh.quaternion.copy(inv).multiply(t); l.shin.quaternion.copy(t.clone().invert()).multiply(sh);
    }
  }
  return { update, root, triangles };
}

// The skin: a list of { name: texture, geometry }. Modelled facing +z with the right side at -x, and turned around at the end, because you look along -z
// more: adds parts before it is finished, for the whole body in operator.js
function shapeSoldier(more) {
  const { hips: H, thigh: L1, shin: L2, ankle: ANKLE, wide } = SOLDIER, tool = skinTools(SOLDIER.light), { V, clamp, ease, hill, TAU, X, Y, Z, both, net, between3, pow, column, route, along, pouch, band, chain, creases, finish } = tool;
  const HIPS = 0, CHEST = 1, hipY = H - 0.03, kneeY = hipY - L1, cloth = 'camoDesert', gear = 'carrier', black = 'gunBlack', SQ = 0.84;
  const bodyW = p => { const k = ease((p.y - H + 0.01) / 0.16); return [[HIPS, 1 - k], [CHEST, k]]; }, at = (y = 0) => new THREE.Matrix4().makeTranslation(0, H + y, 0);

  // simpler shapes for small things: a flat plate with four corners (half sizes w, h, d) and a thin cord through a few points
  const slab = (m, x, y, z, w, h, d, turn, shade) => { const C = Math.cos(turn), S = Math.sin(turn); net(m, 4, 1, (u, v, i, j) => { const a = [-w, w, w, -w][i % 4], b = [d, d, -d, -d][i % 4]; return { p: V(x + a * C + b * S, y + (j * 2 - 1) * h, z - a * S + b * C), uv: [i * w, j * h * 2], s: shade }; }, { cap0: shade * 0.8, cap1: shade }); };
  const cord = (pts, w, d, shade) => { const R = route(pts, 0.004, X); along('bootSole', { at: k => R.at(k * R.length) }, pts.map((_, i) => [i / (pts.length - 1), w, d, shade]), 4, { sub: 1 }); };

  // --- shirt, from below the belt to the neck. Heights are measured from the hips. The arms are left out, so the shoulders are closed ---
  const trunk = [[-0.06, 0.158, 0.112, 0, -0.004, 0.6], [0.0, 0.16, 0.114, 0, -0.002, 0.8], [0.07, 0.152, 0.108, 0, 0, 0.8], [0.16, 0.156, 0.108, 0, 0.002, 0.9], [0.25, 0.17, 0.114, 0, 0.003, 0.95], [0.34, 0.185, 0.118, 0, 0, 1], [0.41, 0.19, 0.108, 0, -0.006, 1.03], [0.455, 0.168, 0.09, 0, -0.014, 1.05], [0.49, 0.118, 0.074, 0, -0.018, 1], [0.52, 0.07, 0.062, 0, -0.016, 0.8]], trunkAt = between3(trunk);
  const bodyAt = (a, y, off = 0) => { const [, w, d, x, z] = trunkAt(y); return V(pow(Math.sin(a), SQ) * (w + off) + x, y, pow(Math.cos(a), SQ) * (d + off) + z); }, face = a => Math.atan2(Math.sin(a) / 0.17, Math.cos(a) / 0.115) * 0.92;
  const on = (m, a, y, w, h, d, off, o) => { const p = bodyAt(a, y, off + d * 0.8); pouch(m, p.x, y, p.z, w, h, d, face(a), o); };
  tool.T = at(); tool.W = bodyW; const wrinkle = creases(0.0055, 50, [0.09, 0.4], 0.1);
  column(cloth, trunk, 20, { square: SQ, sub: 1, cap0: 0.5, cap1: 0.4, push: (a, y) => wrinkle(a, y) * (y > 0.48 ? 0.3 : 1) });
  column(cloth, [[0.478, 0.096, 0.082, 0, -0.016, 0.8], [0.515, 0.075, 0.072, 0, -0.012, 1.05], [0.55, 0.076, 0.075, 0, -0.008, 1.1], [0.555, 0.069, 0.068, 0, -0.009, 0.8]], 18, { sub: 1, push: (a, y) => -0.012 * hill(a, 0.22) * hill(y - 0.55, 0.03) });      // collar, open at the throat
  both(s => { const c = V(s * 0.182, 0.375, -0.006); net(cloth, 10, 4, (u, v) => { const a = u * TAU, r = Math.cos(v * 1.35), f = 0.003 * Math.sin(a * 5 + v * 6); return { p: c.clone().add(V(s * (Math.sin(v * 1.35) * 0.03 - 0.012), Math.sin(a) * (0.072 + f) * r, Math.cos(a) * (0.066 + f) * r)), uv: [u * 0.4, v * 0.1], s: 1 - 0.12 * v }; }, { cap1: 0.85 }); });      // rounded shoulders

  // --- plate carrier: side panels, two plates, shoulder straps ---
  column(gear, [[0.125, 0.162, 0.114, 0, 0.002, 0.6], [0.13, 0.176, 0.126, 0, 0.002, 0.9], [0.2, 0.181, 0.129, 0, 0.003, 0.95], [0.285, 0.192, 0.131, 0, 0.002, 1], [0.29, 0.176, 0.116, 0, 0.002, 0.7]], 24, { square: SQ, sub: 1, push: (a, y) => 0.0015 * Math.sin(a * 11) });
  const plate = (z, k) => column(gear, [[0.1, 0.116, 0.018, 0, z, 0.6], [0.108, 0.13, 0.027, 0, z, 0.85], [0.14, 0.139, 0.031, 0, z, 0.95], [0.34, 0.139, 0.031, 0, z, 1], [0.375, 0.128, 0.03, 0, z * 0.985, 1.03], [0.425, 0.1, 0.026, 0, z * 0.95, 1.06], [0.434, 0.09, 0.016, 0, z * 0.94, 0.9]], 16, { square: 0.42, sub: 1, cap0: 0.5, cap1: 1, shape: p => { p.z -= p.x * p.x * 1.5 * k; } });
  plate(0.128, 1); plate(-0.13, -1);
  for (const z of [1, -1]) for (const y of z > 0 ? [0.33] : [0.16, 0.24, 0.32, 0.36]) band(gear, (more ? [-0.108, -0.06, 0, 0.06, 0.108] : [-0.125, -0.06, 0, 0.06, 0.125]).map(x => V(x, y, z * (0.1625 - x * x * 1.5))), 0.0125, 0.0022, 1.16);      // sewn webbing; narrower on the whole body, where you can see its ends
  const rest = (x, y, way, off = 0.007) => { const [, w, d, , z] = trunkAt(y); return V(x, y, z + way * (d * Math.max(0, 1 - (Math.abs(x) / w) ** (2 / SQ)) ** (SQ / 2) + off)); };      // a spot on the front (1) or back (-1) of the shirt
  both(s => {
    band(gear, [V(s * 0.074, 0.38, 0.146), rest(s * 0.08, 0.44, 1, 0.012), rest(s * 0.086, 0.482, 1), V(s * 0.09, 0.516, -0.016), rest(s * 0.086, 0.482, -1), rest(s * 0.08, 0.44, -1, 0.012), V(s * 0.074, 0.37, -0.15)], 0.027, 0.0075, 1.08);
    band(gear, [rest(s * 0.0865, 0.486, 1, 0.012), V(s * 0.09, 0.524, -0.016), rest(s * 0.0865, 0.486, -1, 0.012)], 0.0325, 0.0075, 0.92);      // padding on the shoulder
    band(black, [V(s * 0.0765, 0.402, 0.147), V(s * 0.0785, 0.42, 0.139)], 0.03, 0.004, 1.2);      // buckle
  });

  // --- on the chest: three magazines, a flat pouch, a radio with cable, a tourniquet. On the back: water bag and drag handle ---
  for (const [i, x] of [-0.088, 0, 0.088].entries()) { const z = 0.176 - Math.abs(x) * 0.17, turn = x * 1.7, C = Math.cos(turn), S = Math.sin(turn), spot = (dx, dz) => [x + dx * C + dz * S, z - dx * S + dz * C], put = (m, dx, y, dz, w, h, d, o) => { const [a, b] = spot(dx, dz); pouch(m, a, y, b, w, h, d, turn, o); }, flat = (m, dx, y, dz, w, h, d, shade) => { const [a, b] = spot(dx, dz); slab(m, a, y, b, w, h, d, turn, shade); };
    put(gear, 0, 0.19, 0, 0.039, 0.072, 0.018, { shade: 0.95 }); put('gunDark', 0, 0.262, -0.001, 0.0315, 0.034, 0.0115, { puff: 0.001, shade: 1.5 }); for (const y of [0.271, 0.281]) flat('gunDark', 0, y, 0.0008, 0.0322, 0.0024, 0.0118, 2);      // magazine with ribs
    flat(gear, 0, 0.155, 0.019, 0.0375, 0.011, 0.0018, 1.15); flat(gear, 0, 0.21, 0.019, 0.0375, 0.011, 0.0018, 1.15);
    const over = (dy, dz) => V(x + dz * S, dy, z + dz * C); band(black, [over(0.225, 0.0205), over(0.285, 0.0185), over(0.3005, 0.004), over(0.3005, -0.008)], 0.0075, 0.0018, 1.3); band(gear, [over(0.3, 0.0165), over(0.312, 0.022), over(0.302, 0.0265)], 0.009, 0.002, 1.2); }      // elastic and pull tab
  pouch(gear, 0, 0.362, 0.163, 0.066, 0.036, 0.0105, 0, { shade: 0.98 }); pouch(gear, 0, 0.387, 0.1655, 0.068, 0.0125, 0.0115, 0, { shade: 1.14, puff: 0.002 }); slab(black, 0, 0.358, 0.1755, 0.026, 0.0145, 0.0022, 0, 1.1);
  { const p = bodyAt(1.25, 0.25, 0.042); pouch(gear, p.x, 0.225, p.z, 0.034, 0.062, 0.02, face(1.25), { shade: 0.92 }); pouch(black, p.x, 0.292, p.z, 0.0285, 0.052, 0.0155, face(1.25), { puff: 0, shade: 1.1 });
    column(black, [[0.335, 0.0062, 0.0062, p.x + 0.013, p.z, 0.9], [0.352, 0.0062, 0.0062, p.x + 0.013, p.z, 1.1], [0.354, 0.0036, 0.0036, p.x + 0.013, p.z, 0.8], [0.47, 0.0026, 0.0026, p.x + 0.017, p.z - 0.012, 0.8]], 6, { sub: 1, cap1: true }); column('gunDark', [[0.338, 0.0068, 0.0068, p.x - 0.013, p.z, 1.6], [0.355, 0.0062, 0.0062, p.x - 0.013, p.z, 2]], 8, { sub: 1, cap1: 2 });
    band(gear, [p.clone().add(V(-0.02, 0.028, 0.026)), p.clone().add(V(0.0, 0.03, 0.027)), p.clone().add(V(0.024, 0.028, 0.012))], 0.006, 0.0018, 1.2);
    const wire = route([V(p.x - 0.013, 0.352, p.z), V(p.x - 0.022, 0.385, p.z + 0.02), V(0.115, 0.36, 0.163), V(0.092, 0.392, 0.158)], 0.02, X); along(black, wire, [[0, 0.0028], [wire.length, 0.0028]], 5, { sub: 12, cap1: true }); pouch(black, 0.085, 0.402, 0.158, 0.0155, 0.02, 0.008, 0.25, { puff: 0.002, shade: 1.35 }); }      // radio, aerial, knob, cable and talk button
  { const c = V(-0.076, 0.393, 0.156); band('gunDark', [c.clone().add(V(-0.012, -0.05, 0)), c, c.clone().add(V(0.004, 0.032, -0.012))], 0.0145, 0.006, 1.5); band(black, [c.clone().add(V(-0.011, -0.03, 0.009)), c.clone().add(V(0, 0.012, 0.009))], 0.004, 0.004, 1.5); }      // tourniquet
  pouch(gear, 0, 0.245, -0.178, 0.092, 0.115, 0.022, Math.PI, { shade: 0.92, puff: 0.01 }); pouch(gear, 0, 0.342, -0.181, 0.094, 0.026, 0.023, Math.PI, { shade: 1.1 }); both(s => band(black, [V(s * 0.055, 0.31, -0.207), V(s * 0.055, 0.2, -0.211), V(s * 0.055, 0.15, -0.205)], 0.008, 0.002, 1.2));
  band(gear, [V(-0.04, 0.4, -0.15), V(-0.036, 0.436, -0.158), V(0.036, 0.436, -0.158), V(0.04, 0.4, -0.15)], 0.011, 0.0035, 1.15);      // drag handle
  { const hose = route([V(-0.03, 0.36, -0.185), V(-0.07, 0.462, -0.128), V(-0.088, 0.552, -0.016), V(-0.09, 0.47, 0.094), V(-0.1, 0.4, 0.148), V(-0.108, 0.345, 0.162)], 0.05, X); along(gear, hose, [[0, 0.0065, 0.0065, 0.75], [hose.length, 0.0065, 0.0065, 0.85]], 6, { sub: 12 }); const e = hose.at(hose.length).p; along(black, route([e, e.clone().add(V(-0.004, -0.028, 0))], 0.01, X), [[0, 0.0085], [0.02, 0.008], [0.028, 0.005]], 7, { sub: 1, cap0: true, cap1: true }); }      // drinking tube over the right shoulder

  // --- belt: a padded one with a stiff one on top ---
  tool.W = p => { const k = 0.35 * ease((p.y - H + 0.01) / 0.16); return [[HIPS, 1 - k], [CHEST, k]]; };
  column(gear, [[-0.024, 0.158, 0.112, 0, -0.002, 0.6], [-0.018, 0.17, 0.124, 0, -0.002, 0.85], [0.012, 0.174, 0.128, 0, -0.002, 0.95], [0.042, 0.171, 0.125, 0, -0.001, 1], [0.047, 0.158, 0.112, 0, -0.001, 0.7]], 20, { square: SQ, sub: 1 });
  column(black, [[-0.008, 0.171, 0.125, 0, -0.002, 0.8], [-0.006, 0.1765, 0.1305, 0, -0.002, 1.1], [0.032, 0.1765, 0.1305, 0, -0.002, 1.2], [0.034, 0.171, 0.125, 0, -0.002, 0.9]], 20, { square: SQ, sub: 1 });
  pouch('gunSteel', 0, 0.013, 0.132, 0.034, 0.021, 0.0055, 0, { puff: 0.001, shade: 0.8 }); both(s => slab('gunSteel', s * 0.03, 0.013, 0.134, 0.007, 0.015, 0.0065, 0, 1.1));      // buckle
  const flap = (a, y, w, h, d) => { on(gear, a, y, w, h, d, 0.018); on(gear, a, y + h * 0.62, w * 1.05, h * 0.4, d * 1.06, 0.02, { shade: 1.14, puff: 0.002 }); { const p = bodyAt(a, y + h * 0.4, 0.0226 + d * 1.75); slab(black, p.x, y + h * 0.4, p.z, w * 0.22, h * 0.24, 0.002, face(a), 1.2); } };
  flap(0.6, 0.0, 0.021, 0.052, 0.013); flap(0.92, 0.0, 0.021, 0.052, 0.013); flap(1.5, -0.005, 0.048, 0.058, 0.027); flap(2.35, -0.01, 0.055, 0.062, 0.026); flap(-2.35, -0.005, 0.05, 0.055, 0.024); on(gear, -0.75, 0.006, 0.026, 0.036, 0.015, 0.018); on(gear, Math.PI, 0.005, 0.06, 0.036, 0.02, 0.018);
  tool.W = () => [[HIPS, 1]];
  { const x = -0.213, z = 0.004; slab(black, x + 0.014, -0.005, z, 0.03, 0.045, 0.012, -Math.PI / 2, 0.9);      // holster at the right hip, with its hood closed
    net(black, 14, 6, (u, v, i, j) => { const a = (u - 0.5) * TAU, [y, w, d, s] = [[-0.165, 0.014, 0.017, 0.7], [-0.158, 0.0185, 0.023, 1], [-0.1, 0.02, 0.027, 1.1], [-0.045, 0.0215, 0.035, 1.15], [-0.04, 0.025, 0.039, 1.35], [0.0, 0.0245, 0.0385, 1.25], [0.012, 0.018, 0.031, 1.1]][j]; return { p: V(x - 0.008 + pow(Math.sin(a), 0.55) * w, y, z + pow(Math.cos(a), 0.55) * d + (y + 0.04) * -0.12), uv: [u * 0.16, y], s }; }, { cap0: 0.6, cap1: 1.2 });
    slab('gunDark', x - 0.031, -0.075, z + 0.003, 0.009, 0.016, 0.0022, -Math.PI / 2, 1.8); }

  // --- trousers: the seat, then one tube per leg into the boot ---
  tool.W = bodyW; column(cloth, [[-0.175, 0.066, 0.066, 0, -0.006, 0.5], [-0.145, 0.125, 0.1, 0, -0.006, 0.6], [-0.09, 0.164, 0.117, 0, -0.006, 0.72], [-0.03, 0.169, 0.122, 0, -0.004, 0.85], [0.01, 0.165, 0.12, 0, -0.002, 0.8]], 20, { square: 0.88, sub: 1, cap0: 0.5 });
  const legRows = [[0.99, 0.072, 0.088, 0.7], [0.93, 0.092, 0.11, 0.76], [0.85, 0.097, 0.114, 0.88], [0.72, 0.088, 0.1, 0.95], [0.6, 0.077, 0.087, 0.98], [0.52, 0.071, 0.079, 1], [0.45, 0.07, 0.078, 0.97], [0.36, 0.07, 0.077, 0.95], [0.28, 0.067, 0.072, 0.95], [0.235, 0.069, 0.073, 0.95], [0.21, 0.062, 0.066, 0.8], [0.198, 0.047, 0.051, 0.5]];
  both((s, k) => {
    const b = SOLDIER_LEG(k), cx = s * wide, legW = y => chain(-y, [[-hipY, 0.085, [HIPS, b, b + 1]], [-kneeY, 0.08, [b + 1, b + 2, b + 3]]]), fold = creases(0.0075, 62, [kneeY, 0.25, hipY - 0.07], 0.085), legAt = between3([...legRows].reverse());
    tool.T = new THREE.Matrix4(); tool.W = p => legW(p.y);
    column(cloth, legRows.map(([y, w, d, q]) => [y, w, d, cx - s * (y > 0.88 ? 0.004 : 0), y > 0.55 ? -0.003 : -0.007, q]).reverse(), 16, { sub: 2, push: (a, y) => fold(a * s, y) + 0.005 * hill(y - 0.232, 0.02) * Math.sin(a * 7 + s), off: s * 0.3, cap1: true });
    band(cloth, [0.9, 0.82, 0.72, 0.61].map(y => V(cx + s * (legAt(y)[1] + 0.001), y, 0)), 0.005, 0.002, 0.8);      // side seam
    pouch(cloth, cx + s * 0.088, 0.715, 0.004, 0.06, 0.077, 0.015, s * Math.PI / 2, { shade: 0.84, puff: 0.009 }); pouch(cloth, cx + s * 0.097, 0.782, 0.004, 0.063, 0.022, 0.0135, s * Math.PI / 2, { shade: 0.98 }); for (const z of [-0.04, 0.048]) slab('bootSole', cx + s * 0.1115, 0.772, z, 0.0045, 0.0045, 0.0015, s * Math.PI / 2, 1);      // cargo pocket, flap, buttons

    // knee pad: a hard shell on a soft pad. It sits on the half bone, so it always covers the middle of the bend
    tool.W = () => [[b + 2, 1]];
    const pad = (m, wideA, low, high, thick, rows, shade, bump = () => 0) => net(m, 14, rows, (u, v) => { const q = u * 2 - 1, r = v * 2 - 1, y = kneeY + low + (high - low) * v, a = q * wideA * (1 - 0.22 * Math.abs(r) ** 3), rim = Math.sqrt(Math.max(0, (1 - q ** 8) * (1 - r ** 8))), out = -0.012 + (thick + 0.012) * rim + bump(q, r) * rim; return { p: V(cx + Math.sin(a) * (0.0735 + out), y, Math.cos(a) * (0.083 + out + 0.004 * (1 - r * r)) - 0.004), uv: [a * 0.08, y], s: shade * (0.7 + 0.3 * rim) }; });
    pad(gear, 1.3, -0.105, 0.09, 0.013, 6, 0.92); pad(black, 1.0, -0.078, 0.066, 0.021, 11, 1.3, (q, r) => 0.0055 * hill(q, 0.55) * hill(r, 0.5) - 0.0035 * (hill(Math.abs(r) - 0.62, 0.07) + hill(Math.abs(q) - 0.72, 0.06) * (Math.abs(r) < 0.6 ? 1 : 0)));
    for (const y of [0.052, -0.066]) column(gear, [[-0.0125, 0.066, 0.075], [-0.011, 0.076, 0.085], [0.011, 0.076, 0.085], [0.0125, 0.066, 0.075]].map(r => [kneeY + y + r[0], r[1], r[2], cx, -0.006, 0.85]), 16, { sub: 1 });

    // boot: shaft, foot, tongue, laces, sole with tread
    tool.W = p => chain(-p.y, [[-(ANKLE + 0.035), 0.05, [b + 3, b + 4, b + 5]]]);
    const m = 'bootTan', lean = 0.06 * s;
    column(m, [[0.05, 0.041, 0.056, cx, -0.018, 0.85], [0.085, 0.0425, 0.0625, cx, -0.0155, 0.95], [0.12, 0.0425, 0.0605, cx, -0.012, 0.98], [0.155, 0.0445, 0.0565, cx, -0.0105, 1], [0.215, 0.051, 0.058, cx, -0.01, 1.04], [0.25, 0.055, 0.062, cx, -0.01, 1.08], [0.256, 0.046, 0.053, cx, -0.01, 0.6]], 12, { sub: 2, push: (a, y) => 0.0024 * Math.sin(y * 120 + 1.5 * Math.cos(a)) * hill(y - 0.135, 0.035) });
    tool.W = p => { const k = ease((p.y - 0.075) / 0.06) * 0.5 * ease((0.09 - p.z) / 0.06); return [[b + 5, 1 - k], [b + 4, k]]; };
    const shoe = [[-0.088, 0.018, 0.022, 0.85], [-0.08, 0.031, 0.034, 0.92], [-0.055, 0.0385, 0.04, 0.96], [-0.01, 0.0405, 0.047, 1], [0.035, 0.0425, 0.049, 1], [0.07, 0.0455, 0.0415, 1.02], [0.105, 0.0495, 0.0335, 1.04], [0.14, 0.05, 0.0285, 1.06], [0.172, 0.043, 0.0245, 1.05], [0.192, 0.029, 0.0175, 1], [0.2, 0.015, 0.01, 0.92]], tall = between3(shoe), last = { at: q => ({ p: V(cx + q * lean, 0.022 + tall(q)[2], q), d: Z, x: X, y: Y }) };
    along(m, last, shoe, 12, { sub: 2, cap0: true, cap1: true, square: 0.88, push: (a, q) => 0.0016 * Math.sin(q * 210) * hill(q - 0.075, 0.03) * clamp(Math.cos(a) * 2) });
    along(m, last, [[0.142, 0.044, 0.024, 0.8], [0.146, 0.0512, 0.0296, 1.12], [0.172, 0.0448, 0.0262, 1.12], [0.193, 0.0306, 0.0188, 1.05], [0.2025, 0.015, 0.0105, 0.95]], 12, { sub: 1, cap1: true, square: 0.88 });      // toe cap
    const tongue = [V(cx + 0.115 * lean, 0.0905, 0.108), V(cx + 0.09 * lean, 0.1075, 0.085), V(cx + 0.06 * lean, 0.1285, 0.0605), V(cx + 0.045 * lean, 0.16, 0.0485), V(cx, 0.215, 0.0505), V(cx, 0.262, 0.056)], line = route(tongue, 0.02, X);
    tool.W = p => { const k = clamp((p.y - 0.09) / 0.05); return k < 0.5 ? [[b + 5, 1 - k], [b + 4, k]] : p.y < 0.16 ? [[b + 4, 1]] : [[b + 4, clamp((0.21 - p.y) / 0.05)], [b + 3, 1 - clamp((0.21 - p.y) / 0.05)]]; };
    along(m, { at: q => { const f = line.at(q); f.p.addScaledVector(f.y, f.y.z + f.y.y < 0 ? 0.019 : -0.019); return f; } }, [[-0.004, 0.03, 0.012, 0.9], [0.03, 0.036, 0.018, 0.95], [0.07, 0.036, 0.0185, 1], [0.12, 0.034, 0.017, 1]], 12, { sub: 2, square: 0.8 });      // fills the bend between foot and shaft
    along(gear, line, [[0, 0.016, 0.004, 0.75], [0.03, 0.0185, 0.006, 0.85], [line.length - 0.02, 0.02, 0.006, 0.95], [line.length, 0.017, 0.004, 1.05]], 8, { sub: 3, square: 0.7, cap0: true, cap1: true });
    for (const q of [-1, 1]) { const edge = route(tongue.slice(0, 5).map((p, i) => p.clone().add(V(q * [0.021, 0.0225, 0.0235, 0.0245, 0.027][i], [-0.002, -0.002, -0.002, 0, 0][i], [-0.002, -0.003, -0.003, -0.002, -0.003][i]))), 0.02, X); along(m, edge, [[0, 0.007, 0.0035, 0.9], [edge.length, 0.0075, 0.0035, 1.1]], 6, { sub: 9, cap0: true, cap1: true });      // the edges with the eyelets
      for (let i = 0; i < 7; i++) { const f = edge.at(0.008 + i * (edge.length - 0.016) / 6), up = f.y.clone().multiplyScalar(f.y.z + f.y.y < 0 ? -1 : 1); along('gunDark', { at: t => ({ p: f.p.clone().addScaledVector(up, t), d: up, x: f.x, y: up.clone().cross(f.x) }) }, [[0.002, 0.0034, 0.0034, 1.6], [0.0046, 0.0028, 0.0028, 2.2]], 5, { sub: 1, cap1: 0.6 }); } }
    for (let i = 0; i < 7; i++) for (const q of i < 6 ? [-1, 1] : [0]) { const n = (line.length - 0.05) / 6, a = line.at(0.008 + i * n), c = line.at(0.008 + (i + (q ? 1 : 0)) * n), up = f => f.y.clone().multiplyScalar(f.y.z + f.y.y < 0 ? -1 : 1), w = 0.0215, A = a.p.clone().add(V((q || -1) * -w, 0, 0)).addScaledVector(up(a), 0.0045), C = c.p.clone().add(V((q || -1) * w, 0, 0)).addScaledVector(up(c), 0.0045), M = A.clone().lerp(C, 0.5).addScaledVector(up(a), 0.0055 + (q > 0 ? 0.0018 : 0)); cord([A, M, C], 0.0026, 0.0018, 1.5); }      // crossed laces
    { const k = line.at(line.length - 0.045), c = k.p.clone().add(V(0, 0, 0.011)); for (const q of [-1, 1]) { cord([c, c.clone().add(V(q * 0.018, 0.006, 0.003)), c.clone().add(V(q * 0.024, -0.008, 0.002)), c.clone().add(V(q * 0.006, -0.003, 0.002))], 0.002, 0.0016, 1.6); cord([c, c.clone().add(V(q * 0.01, -0.016, 0.003)), c.clone().add(V(q * 0.013, -0.034, 0.0))], 0.002, 0.0016, 1.5); } }      // bow
    band(m, [V(cx, 0.225, -0.071), V(cx, 0.262, -0.084), V(cx, 0.258, -0.066)], 0.008, 0.002, 1.1);      // pull loop
    tool.W = () => [[b + 5, 1]];
    net('bootSole', 40, 3, (u, v, i, j) => { const a = (u - 0.5) * TAU, z = 0.055 + Math.cos(a) * 0.148, w = 0.0525 - 0.0125 * hill(z - 0.02, 0.05) - 0.006 * clamp(-z * 14), lug = j < 2 && i % 40 % 2 ? 0.0035 : 0, k = [0.93, 1, 1, 0.94][j], arch = 0.009 * hill(z - 0.005, 0.026) * (j < 2 ? 1 : 0), toe = 0.009 * ease((z - 0.14) / 0.07); return { p: V(cx + z * lean + pow(Math.sin(a), 0.8) * (w * k - lug), [0, 0.004, 0.028, 0.035][j] + arch + toe * (1 - j * 0.15), 0.055 + (z - 0.055) * k - Math.cos(a) * lug), uv: [u * 0.7, [0, 0.004, 0.028, 0.035][j]], s: [0.5, 0.75, 1.1, 0.9][j] }; }, { cap0: 0.4, cap1: 0.8 });
  });

  if (more) more({ tool, trunkAt, bodyAt, slab, cord, bodyW });
  return finish().map(o => { for (const k of ['position', 'normal']) { const A = o.geometry.attributes[k]; for (let i = 0; i < A.count; i++) { A.setX(i, -A.getX(i)); A.setZ(i, -A.getZ(i)); } } o.geometry.boundingSphere.center.z *= -1; return o; });
}
