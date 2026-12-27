// Your soldier as a whole person, for the model viewer now and a view from behind later. The game itself still uses soldier.js: only trunk and legs, with the feet set back so you see them when you look down.
// Trunk, belt, legs and boots are the same shapes as there. New here: arms, gloves (from hand.js), head with helmet, headset, face covering and four-tube night vision goggles, which are always down and on.
// arm: shoulder joint [to the side, above the hips, forward], upper and fore: metres. head: base of the skull above the hips. out and bend: how the arms are held while the skin is modelled, in radians
const WHOLE = { arm: [0.183, 0.418, -0.004], upper: 0.285, fore: 0.255, head: 0.518, out: 0.62, bend: 0.32, glow: 0x7dff8a, shape: null, glove: null,
  relaxed: { fingers: [[-26, -16, -8], [-22, -14, -8], [-18, -12, -8], [-14, -10, -6]], thumb: [-12, -14, -8] } };
// The skeleton goes on where the one in soldier.js ends: 14 head, then for each arm: half shoulder, upper arm, half elbow, forearm. k: 0 = right, 1 = left
const WHOLE_HEAD = 14, WHOLE_ARM = k => 15 + k * 4;
// one arm while the skin is modelled: shoulder, elbow, wrist, facing +z with the right side at -x
function armRest(s) {
  const V = (...a) => new THREE.Vector3(...a), { arm: [x, y, z], out, bend } = WHOLE, S = V(s * x, SOLDIER.hips + y, z), up = V(s * Math.sin(out), -Math.cos(out), 0), fore = V(s * Math.sin(out - 0.14), -Math.cos(out - 0.14), Math.tan(bend)).normalize(), E = S.clone().addScaledVector(up, WHOLE.upper);
  return { S, E, W: E.clone().addScaledVector(fore, WHOLE.fore), up, fore };
}

function makeWholeSoldier(scene, material) {
  const { hips: H, thigh: L1, shin: L2, ankle: ANKLE, wide } = SOLDIER, V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), turned = v => V(-v.x, v.y, -v.z), DOWN = V(0, -1, 0);
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const half = (parent, place, turn) => { const g = joint(parent, 0, 0, 0), q = Q(), none = Q(); g.updateMatrix = function () { g.position.copy(place); turn(q); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); g.quaternion.copy(none).slerp(q, 0.5); THREE.Object3D.prototype.updateMatrix.call(g); }; return g; };
  const root = new THREE.Group(); scene.add(root); const hips = joint(root, 0, H, 0), chest = joint(hips, 0, 0, 0), head = joint(chest, 0, WHOLE.head, 0), bones = [hips, chest];
  const legs = [1, -1].map(s => {
    const thigh = joint(hips, s * wide, -0.03, 0), shin = joint(thigh, 0, -L1, 0), foot = joint(root, s * wide, ANKLE, 0);
    bones.push(half(hips, thigh.position, q => q.copy(thigh.quaternion)), thigh, half(thigh, shin.position, q => q.copy(shin.quaternion)), shin, half(shin, V(0, -L2, 0), q => q.copy(hips.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert().multiply(foot.quaternion)), foot); return { s, thigh, shin, foot };
  });
  bones.push(head);
  const arms = [-1, 1].map(s => {
    const r = armRest(s), S = turned(r.S), E = turned(r.E), W = turned(r.W), up = joint(chest, S.x, S.y - H, S.z), home = up.position.clone(), fore = joint(up, ...E.clone().sub(S).toArray()), hand = joint(fore, ...W.clone().sub(E).toArray());
    bones.push(half(chest, up.position, q => q.copy(up.quaternion)), up, half(up, fore.position, q => q.copy(fore.quaternion)), fore); return { s: -s, home, short: 0, up, fore, hand, dirs: [turned(r.up), turned(r.fore)] };      // s: 1 = right, as for the legs
  });
  root.updateWorldMatrix(true, true); const start = root.matrixWorld.clone().invert(), skeleton = new THREE.Skeleton(bones, bones.map(b => start.clone().multiply(b.matrixWorld).invert())); let triangles = 0;
  for (const { name, geometry } of WHOLE.shape ??= shapeWhole()) { const m = new THREE.SkinnedMesh(geometry, material(name)); m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; root.add(m); triangles += geometry.index.count / 3; }

  // --- gloves: the left hand of the rifle, opened, and its mirror image ---
  const frame = (d, n) => { const D = d.clone().normalize(), N = n.clone(); N.addScaledVector(D, -N.dot(D)).normalize(); return new THREE.Matrix4().makeBasis(D, N, D.clone().cross(N)); }, own = frame(V(0.724, -0.152, -0.673), V(0.154, 0.987, -0.057)).transpose();      // where the fingers and the palm of that hand point
  const skin = WHOLE.glove ??= handSkin([0, 0, 0], () => 1, HAND);
  for (const a of arms) {
    const side = new THREE.Group(), g = new THREE.Group(), left = arms[1], rig = handRig(skin, material, [0, 0, 0]); if (a.s > 0) side.scale.x = -1;
    g.quaternion.setFromRotationMatrix(frame(left.dirs[1], V(1, 0.1, 0)).multiply(own)); g.position.set(...HAND.wrist).applyQuaternion(g.quaternion).negate(); g.add(...rig.meshes, ...rig.bones); rig.pose(WHOLE.relaxed); side.add(g); a.hand.add(side); a.glove = side; triangles += skin.triangles;
  }
  // --- the goggles are on: the light of their screens, right in front of the eyes ---
  { const glow = new THREE.MeshBasicMaterial({ color: WHOLE.glow }), disc = new THREE.CircleGeometry(0.0125, 10); glow.defines = { NO_SNAP: '' }; glow.name = 'green light'; for (const t of TUBES) { const m = new THREE.Mesh(disc, glow), d = V(...t.dir).normalize(); m.position.copy(turned(V(...t.from).addScaledVector(d, -0.0006))); m.quaternion.setFromUnitVectors(V(0, 0, 1), turned(d).negate()); head.add(m); } }

  // --- posing. Everything is seen from the body: x to the right, y up, z back ---
  // two bones from A to B, bent towards pole
  function reach(A, B, a, b, pole) { const w = B.clone().sub(A), L = Math.min(w.length(), a + b - 0.003), dir = w.normalize(), k = (a * a - b * b + L * L) / (2 * L), out = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(), mid = dir.clone().multiplyScalar(k).addScaledVector(out, Math.sqrt(Math.max(0, a * a - k * k))); return [mid.clone().normalize(), dir.multiplyScalar(L).sub(mid).normalize()]; }
  function leg(l, x, y, z, yaw = 0, tip = 0, pole = V(l.s * 0.12, 0, -1)) {
    l.foot.position.set(x, y + ANKLE, z); l.foot.rotation.set(tip, yaw, 0, 'YXZ'); const inv = hips.quaternion.clone().invert(), from = l.thigh.position.clone().applyQuaternion(hips.quaternion).add(hips.position), [d1, d2] = reach(from, l.foot.position, L1, L2, pole), t = Q().setFromUnitVectors(DOWN, d1), sh = Q().setFromUnitVectors(DOWN, d2);
    l.thigh.quaternion.copy(inv).multiply(t); l.shin.quaternion.copy(t.invert()).multiply(sh);
  }
  function arm(a, wrist, pole) {      // wrist: seen from the chest
    a.short = Math.max(0, wrist.distanceTo(a.up.position) - WHOLE.upper - WHOLE.fore + 0.003); const [d1, d2] = reach(a.up.position, wrist, WHOLE.upper, WHOLE.fore, pole), u = Q().setFromUnitVectors(a.dirs[0], d1), f = Q().setFromUnitVectors(a.dirs[1], d2); a.up.quaternion.copy(u); a.fore.quaternion.copy(u.invert()).multiply(f);
  }
  let rifle = null;
  // puts a rifle from makeRifle in their hands. Its own two hands stay on it, without their forearms
  function give(r, group, material2) { rifle = { r, group }; chest.add(group); for (const h of [r.left, r.right]) h.children.forEach(c => { if (c.isMesh && !c.isSkinnedMesh) c.visible = false; }); }
  const POSES = {
    Standing() { hips.position.set(0, H - 0.012, 0); for (const l of legs) leg(l, l.s * 0.125, 0, l.s > 0 ? 0.03 : -0.03, -l.s * 0.16); hips.rotation.set(0, 0, 0); chest.rotation.set(-0.02, 0, 0, 'YXZ'); head.rotation.set(0, 0, 0); for (const a of arms) arm(a, V(a.s * 0.3, -0.085, -0.05), V(a.s * 0.5, 0, 1)); },
    'Rifle ready'() { hips.position.set(0, H - 0.045, 0); hips.rotation.set(-0.03, -0.3, 0, 'YXZ'); for (const l of legs) leg(l, l.s * 0.14, 0, l.s > 0 ? 0.17 : -0.13, -l.s * 0.18 - 0.15); chest.rotation.set(-0.08, -0.22, 0, 'YXZ'); head.rotation.set(0.05, 0.45, 0, 'YXZ'); hold([0.14, 0.4, -0.13], [-0.4, 0.75, 0]); },
    Crouching() { hips.position.set(0, 0.5, 0.1); hips.rotation.set(-0.16, -0.2, 0, 'YXZ'); leg(legs[0], 0.17, 0.035, 0.27, -0.2, -0.75); leg(legs[1], -0.16, 0, -0.26, 0.12); chest.rotation.set(-0.12, -0.3, 0, 'YXZ'); head.rotation.set(0.25, 0.45, 0, 'YXZ'); hold([0.14, 0.4, -0.13], [-0.1, 0.72, 0]); },
    'Arms out'() { hips.position.set(0, H - 0.004, 0); hips.rotation.set(0, 0, 0); for (const l of legs) leg(l, l.s * 0.12, 0, 0, -l.s * 0.1); chest.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); for (const a of arms) arm(a, V(a.s * 0.71, 0.4, -0.03), V(0, -0.3, 1)); },
  };
  // stock: where its end meets the shoulder, turn: [muzzle up, to the left, roll], both seen from the chest. The left shoulder comes forward, and the hand holds the handguard a bit further back than in the game, or the arm would be too short
  function hold(stock, turn) {
    if (!rifle) return; const { r, group } = rifle; group.rotation.set(turn[0], turn[1], turn[2], 'YXZ'); group.position.set(...stock).sub(V(0, -0.085, 0.33).applyEuler(group.rotation)); group.updateMatrix(); r.left.position.z = 0.11; arms[1].up.position.copy(arms[1].home).add(V(0.02, 0, -0.05)); const from = (g, p) => { g.updateMatrix(); return p.applyMatrix4(g.matrix).applyMatrix4(group.matrix); };
    arm(arms[0], from(r.right, RIFLE_RIGHT.bones().wrist), V(0.75, -1, 0.1)); arm(arms[1], from(r.left, r.joints.wrist.clone().add(r.grip)), V(-0.6, -1, 0));
  }
  function pose(name) { const armed = !!rifle && (name === 'Rifle ready' || name === 'Crouching'); if (rifle) rifle.group.visible = armed; for (const a of arms) { a.glove.visible = !armed; a.up.position.copy(a.home); } POSES[name](); }
  return { root, pose, give, poses: Object.keys(POSES), triangles, hips, chest, head, arms, legs };
}

// The goggles' four tubes, seen from the base of the skull with the face looking to +z: where each one starts, in front of the eye, and where it looks. The outer two show what is beside you
const TUBES = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, outer]) => outer ? { from: [s * 0.0575, 0.147, 0.113], dir: [s * 0.62, 0, 1] } : { from: [s * 0.0265, 0.147, 0.12], dir: [0, 0, 1] });

function shapeWhole() {
  return shapeSoldier(({ tool, slab }) => {
    const { V, clamp, ease, hill, TAU, X, Y, Z, both, net, pow, column, route, along, pouch, band, chain, creases } = tool, H = SOLDIER.hips, CHEST = 1, HEAD = WHOLE_HEAD, cloth = 'camoDesert', gear = 'carrier', black = 'gunBlack', scarf = 'gloveDark';

    // --- arms: one sleeve from inside the shoulder to the glove ---
    both((s, k) => {
      const b = WHOLE_ARM(k), { S, E, W, fore } = armRest(s), path = route([V(s * 0.07, S.y + 0.006, S.z), S, E, W, W.clone().addScaledVector(fore, 0.03)], 0.06, Z), s1 = path.near(S), s2 = path.near(E), end = path.length - 0.03, w = q => chain(q, [[s1, 0.085, [CHEST, b, b + 1]], [s2, 0.06, [b + 1, b + 2, b + 3]]]), fold = creases(0.0062, 80, [s1 + 0.03, s2, end - 0.05], 0.075);
      tool.T = new THREE.Matrix4();
      along(cloth, path, [[0, 0.05, 0.05, 0.8], [s1 - 0.045, 0.07, 0.068, 1], [s1 + 0.01, 0.0735, 0.071, 1.05], [s1 + 0.08, 0.067, 0.066, 1], [s2 - 0.09, 0.059, 0.058, 0.95], [s2, 0.057, 0.057, 0.95], [s2 + 0.08, 0.053, 0.05, 1], [end - 0.075, 0.044, 0.039, 0.97], [end - 0.045, 0.04, 0.034, 0.85]], 14, { sub: 3, push: fold, w, cap0: true, off: s * 0.2 });
      along(scarf, path, [[end - 0.058, 0.034, 0.028, 0.7], [end - 0.054, 0.0415, 0.0355, 1.1], [end - 0.03, 0.04, 0.0335, 1.05], [end - 0.004, 0.0345, 0.0265, 1], [end + 0.008, 0.032, 0.0235, 0.9]], 14, { sub: 1, w, push: (a, q) => 0.0012 * Math.sin(q * 330) });      // cuff of the glove
      along(black, path, [[end - 0.03, 0.036, 0.029, 0.9], [end - 0.028, 0.0412, 0.0347, 1.2], [end - 0.012, 0.0385, 0.031, 1.2], [end - 0.01, 0.033, 0.026, 0.9]], 14, { sub: 1, w });      // its strap
      const side = (q, turn = 0) => { const f = path.at(q), up = f.d.clone().negate(), out = V(s, 0, 0).applyAxisAngle(up, turn); out.addScaledVector(up, -out.dot(up)).normalize(); tool.T = new THREE.Matrix4().makeBasis(up.clone().cross(out), up, out).setPosition(f.p); tool.W = () => w(q); };
      side(s1 + 0.095); pouch(cloth, 0, 0, 0.066, 0.045, 0.056, 0.007, 0, { shade: 0.88, puff: 0.005 }); pouch(cloth, 0, 0.05, 0.068, 0.047, 0.014, 0.008, 0, { shade: 1.02 }); slab(gear, 0, -0.006, 0.0785, 0.03, 0.026, 0.0022, 0, 1.12); slab(k ? black : scarf, 0, -0.006, 0.081, 0.024, 0.014, 0.0018, 0, 1.2);      // pocket with a patch on the upper arm
      side(s2, s * 0.5 + (s > 0 ? Math.PI / 2 : -Math.PI / 2) * 1); net(gear, 10, 6, (u, v) => { const p = u * 2 - 1, r = v * 2 - 1, a = p * 1.15, rim = Math.sqrt(Math.max(0, (1 - p ** 6) * (1 - r ** 6))), R = 0.05 + 0.0165 * rim; return { p: V(Math.sin(a) * R, r * 0.062, Math.cos(a) * R), uv: [a * 0.06, r * 0.06], s: 0.7 + 0.3 * rim }; });      // padding on the elbow
      if (k) { tool.T = new THREE.Matrix4(); along(black, path, [[end - 0.093, 0.041, 0.036, 0.9], [end - 0.091, 0.0475, 0.0425, 1.1], [end - 0.069, 0.046, 0.0405, 1.1], [end - 0.067, 0.039, 0.034, 0.9]], 14, { sub: 1, w }); side(end - 0.08); slab(black, 0, 0, 0.0455, 0.0185, 0.0185, 0.0055, 0, 1.4); slab('gunLens', 0, 0, 0.0515, 0.0145, 0.0145, 0.001, 0, 1); }      // watch
    });

    // --- head. Heights from the base of the skull ---
    const { turned, skullAt } = headForm(tool), hy = H + WHOLE.head; tool.T = new THREE.Matrix4().makeTranslation(0, hy, 0); tool.W = () => [[HEAD, 1]];
    { const ys = [0.118, 0.129, 0.1385, 0.1455, 0.1525, 0.161, 0.17, 0.184, 0.2, 0.215]; net('foeFace0', 24, ys.length - 1, (u, v, i, j) => { const a = turned(u), { p, s } = skullAt(a, ys[j]); return { p, s: s * 0.72, uv: [u, ys[j] / 0.268] }; }, { cap0: 0.5, cap1: true }); }
    // face covering: a thin tube of cloth over the nose, loose folds around the neck, tucked into the collar
    tool.W = p => { const k = ease((p.y - hy + 0.075) / 0.1); return [[CHEST, 1 - k], [HEAD, k]]; };
    net(scarf, 28, 16, (u, v, i, j) => {
      const a = turned(u), q = Math.abs(a), rim = j === 16, k = Math.min(1, v * 16 / 15), top = 0.127 + 0.036 * ease((q - 0.5) / 0.9), y = -0.085 + (top + 0.085) * k, base = skullAt(a, Math.max(0.03, y)).p, low = clamp((0.045 - y) / 0.09), L = Math.hypot(base.x, base.z) || 1;
      const f = low * (0.0055 * Math.sin(y * 210 + 1.7 * Math.sin(a * 1.5 + 0.6)) + 0.003 * Math.sin(a * 5 + y * 90)) + (1 - low) * 0.0008 * Math.sin(y * 260 + 2 * Math.cos(a)), out = rim ? -0.004 : 0.0052 + f, wide = 1 + 0.42 * low;
      return { p: V(base.x * wide + base.x / L * out, y, base.z * (1 + 0.1 * low) + base.z / L * out - 0.01 * low), uv: [u * 0.5, y], s: rim ? 0.6 : 0.92 + 0.12 * k + f * 25 };
    });
    tool.W = () => [[HEAD, 1]];

    // --- helmet: cut high above the ears, lower at the back of the head, with a cloth cover ---
    const TOP = 0.303, edge = a => { const q = Math.abs(a); return 0.193 - 0.012 * ease((q - 0.5) / 0.5) - 0.082 * ease((q - 1.85) / 0.55); };
    const shell = (a, y, off = 0) => { const r = y < 0.205 ? 1 - 0.05 * clamp((0.205 - y) / 0.1) : Math.max(0, 1 - ((y - 0.205) / (TOP - 0.205)) ** 2.35) ** 0.47; return V(pow(Math.sin(a), 0.95) * (0.1 * r + off), y + (y > 0.27 ? off * 0.6 : 0), pow(Math.cos(a), 0.95) * (0.123 * r + off) - 0.004); };
    net(cloth, 32, 14, (u, v, i, j) => { const a = (u - 0.5) * TAU, e = edge(a), k = Math.max(0, j - 1) / 13, y = e + (TOP - e) * Math.sin(k * Math.PI / 2), p = shell(a, y, j ? 0.0009 * Math.sin(a * 7 + y * 60) : -0.013); return { p, uv: [u * 0.62, y * 1.25], s: j ? 0.95 + 0.12 * k : 0.4 }; }, { cap1: 1.05 });
    net(black, 5, 64, (u, v, i, j) => { const a = (j % 64 / 64 - 0.5) * TAU, [o, h] = [[-0.004, -0.002], [0.003, -0.003], [0.0038, 0.002], [0.0015, 0.0055], [-0.004, 0.004]][i % 5]; const p = shell(a, edge(a), o); p.y = edge(a) + h; return { p, uv: [o, j * 0.01], s: 1.1 }; });      // rubber edge
    const patch = (m, a0, a1, y0, y1, thick, shade) => net(m, 8, 5, (u, v) => { const r = Math.sqrt(Math.max(0, (1 - (u * 2 - 1) ** 10) * (1 - (v * 2 - 1) ** 10))), a = a0 + (a1 - a0) * u, y = y0 + (y1 - y0) * v; return { p: shell(a, y, -0.002 + (thick + 0.002) * r), uv: [a * 0.11, y], s: shade * (0.7 + 0.3 * r) }; });
    both(s => {
      patch(gear, s * 0.62, s * 1.5, 0.236, 0.277, 0.0022, 1.05); patch(gear, s * 2.2, s * 2.75, 0.2, 0.25, 0.0022, 1);      // velcro
      // rail along the side, with its slots
      const line = Array.from({ length: 7 }, (_, i) => { const a = 0.82 + i * 0.21; return shell(s * a, 0.206 - 0.012 * ease((i - 3) / 3), 0.005); }); band(black, line, 0.0045, 0.0125, 1.25); for (let i = 1; i < 6; i++) { const p = line[i]; slab('gunDark', p.x + s * 0.0042, p.y, p.z, 0.0065, 0.0042, 0.0014, Math.atan2(p.x / 0.01, p.z / 0.0151), 0.9); }
      // headset: padded cup on an arm from the rail
      const cup = { at: q => ({ p: V(s * (0.07 + q), 0.128 + q * 0.06, -0.01), d: X.clone().multiplyScalar(s), x: Y.clone(), y: V(0, 0, s) }) };
      along('gunDark', cup, [[0, 0.034, 0.028, 0.9], [0.004, 0.041, 0.033, 1.3], [0.015, 0.041, 0.033, 1.3], [0.018, 0.036, 0.029, 1]], 18, { sub: 1, square: 0.9 }); along(gear, cup, [[0.016, 0.034, 0.027, 0.7], [0.018, 0.0395, 0.0315, 1], [0.033, 0.038, 0.03, 1.08], [0.04, 0.031, 0.024, 1.15], [0.042, 0.022, 0.016, 1.15]], 18, { sub: 1, cap1: 1.15, square: 0.86 });
      along(black, cup, [[0.041, 0.015, 0.0105, 1], [0.0445, 0.0135, 0.009, 1.3]], 10, { sub: 1, cap1: 1.2, square: 0.7 });
      band(black, [V(s * 0.113, 0.135, -0.036), V(s * 0.117, 0.168, -0.034), V(s * 0.107, 0.2, -0.026)], 0.0035, 0.0055, 1.35);
      band(black, [V(s * 0.088, 0.186, 0.048), V(s * 0.0745, 0.125, 0.05), V(s * 0.066, 0.075, 0.05), V(s * 0.05, 0.035, 0.066), V(s * 0.022, 0.018, 0.088), V(0, 0.017, 0.0925)], 0.0045, 0.0075, 1.1); band(black, [V(s * 0.066, 0.075, 0.05), V(s * 0.064, 0.07, 0), V(s * 0.077, 0.1, -0.06), V(s * 0.072, 0.13, -0.088)], 0.0035, 0.007, 1);      // chin strap
      // the outer goggles have a small cap each, and share a housing with the inner ones
      pouch(black, s * 0.045, 0.1705, 0.146, 0.029, 0.0085, 0.021, s * 0.3, { puff: 0.001, shade: 1.35 });
    });
    const MIC = route([V(0.108, 0.112, 0.012), V(0.1, 0.09, 0.055), V(0.07, 0.074, 0.098), V(0.03, 0.071, 0.122)], 0.04, Y); along('gunDark', MIC, [[0, 0.0026, 0.0026, 1.3], [MIC.length, 0.0022, 0.0022, 1.3]], 6, { sub: 12, cap1: true }); { const e = MIC.at(MIC.length).p; pouch('gunDark', e.x, e.y, e.z, 0.0125, 0.0085, 0.007, 0.35, { puff: 0.002, shade: 1.1 }); }      // microphone, on the left

    // --- mount and night vision goggles ---
    pouch(black, 0, 0.234, 0.1165, 0.021, 0.026, 0.007, 0, { puff: 0.001, shade: 1.25 }); slab('gunDark', 0, 0.236, 0.125, 0.011, 0.017, 0.0025, 0, 1.6);      // plate on the helmet
    band(black, [V(0, 0.244, 0.127), V(0, 0.236, 0.15), V(0, 0.2, 0.158), V(0, 0.182, 0.15)], 0.0115, 0.0065, 1.3); pouch(black, 0, 0.206, 0.157, 0.0155, 0.0095, 0.0105, 0, { puff: 0.001, shade: 1.45 }); both(s => slab('gunSteel', s * 0.0165, 0.206, 0.157, 0.0018, 0.0045, 0.0045, 0, 0.8));      // arm with its hinge
    pouch(black, 0, 0.1745, 0.147, 0.022, 0.0105, 0.019, 0, { puff: 0.001, shade: 1.3 }); pouch(black, 0, 0.152, 0.149, 0.0085, 0.013, 0.012, 0, { puff: 0, shade: 1.15 });      // the bridge
    for (const { from, dir } of TUBES) {
      const d = V(...dir).normalize(), p0 = V(...from), side = Y.clone().cross(d).normalize(), path = { at: q => ({ p: p0.clone().addScaledVector(d, q), d, x: side.clone(), y: d.clone().cross(side) }) };
      along('gunDark', path, [[0, 0.0135, 0.0135, 0.8], [0.0015, 0.0165, 0.0165, 1.2], [0.013, 0.0175, 0.0175, 1.3], [0.015, 0.0155, 0.0155, 1]], 14, { sub: 1 });      // eyepiece
      along(black, path, [[0.013, 0.0155, 0.0155, 1], [0.0145, 0.0163, 0.0163, 1.25], [0.043, 0.0163, 0.0163, 1.35], [0.046, 0.0183, 0.0183, 1.25], [0.0655, 0.0186, 0.0186, 1.45], [0.068, 0.0175, 0.0175, 1.5], [0.068, 0.0152, 0.0152, 0.8], [0.0635, 0.0148, 0.0148, 0.5]], 16, { sub: 1, push: (a, q) => q > 0.047 && q < 0.064 ? 0.0006 * Math.sin(a * 16) : 0 });
      along('gunLens', path, [[0.0635, 0.015, 0.015, 0.9], [0.0655, 0.009, 0.009, 1.3]], 14, { sub: 1, cap1: 1.5 });
    }
    // at the back: battery pack with its cable to the front, a marker light on top
    pouch(gear, 0, 0.196, -0.136, 0.036, 0.031, 0.0125, Math.PI, { shade: 0.95, puff: 0.004 }); pouch(gear, 0, 0.219, -0.1375, 0.0375, 0.0105, 0.0135, Math.PI, { shade: 1.12 }); slab(black, 0, 0.196, -0.1505, 0.012, 0.012, 0.002, Math.PI, 1.2);
    { const c = route([V(-0.02, 0.228, -0.13), shell(-2.75, 0.268, 0.003), shell(-1.9, 0.291, 0.003), shell(-0.9, 0.29, 0.003), shell(-0.25, 0.266, 0.003), V(-0.013, 0.246, 0.122)], 0.03, X); along(black, c, [[0, 0.0026, 0.0026, 1.2], [c.length, 0.0026, 0.0026, 1.2]], 5, { sub: 16 }); }
    pouch('gunDark', 0, TOP + 0.001, -0.03, 0.0135, 0.0065, 0.024, 0, { puff: 0, shade: 1.5 }); slab('gunLens', 0, TOP + 0.009, -0.034, 0.0085, 0.0025, 0.012, 0, 1.4);
  });
}
