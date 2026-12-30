// Your own body, the one you see when you look down: plate carrier, battle belt, desert camouflage, knee pads and boots. No head or arms: those belong to the camera and the gun.
// One continuous skin over all joints, the same as on the full body: shapeWhole in operator.js. The feet are placed first and the knees bend to reach them.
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
  for (const { name, geometry } of SOLDIER.shape ??= shapeWhole(false)) { const m = new THREE.SkinnedMesh(geometry, material(name)); m.bind(skeleton, new THREE.Matrix4()); m.receiveShadow = true; root.add(m); triangles += geometry.index.count / 3; }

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
