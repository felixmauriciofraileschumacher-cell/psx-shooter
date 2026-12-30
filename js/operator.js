// Your soldier as a whole person, for the start screen, the model viewer and a view from behind later. While you play, soldier.js shows only trunk and legs, with the feet set back so you see them when you look down.
// Both have the same skin, made here in shapeWhole, and the same skeleton of hips, chest and legs. The gloves come from hand.js. The four-tube night vision goggles are down and on, or folded up at the hinge on the helmet: `fold`.
// cell: how fine the gloves are, in metres; those of the first-person view use 0.0042, which is four times as many triangles
// reach: how far forward the left hand can hold a rifle, on the rifle's own z axis, in metres (the magazine ends at about -0.08)
// arm: shoulder joint [to the side, above the hips, forward], upper and fore: metres. head: base of the skull above the hips. out and bend: how the arms are held while the skin is modelled, in radians
const WHOLE = { arm: [0.186, 0.432, -0.008], upper: 0.295, fore: 0.265, head: 0.542, out: 0.62, bend: 0.32, glow: 0x7dff8a, shape: null, glove: null, cell: 0.0082, reach: -0.165,
  relaxed: { fingers: [[-26, -16, -8], [-22, -14, -8], [-18, -12, -8], [-14, -10, -6]], thumb: [-6, 4, 6], along: [0.7, 0.06, -0.72] } };
// The skeleton goes on where the one in soldier.js ends: 14 head, then for each arm: half shoulder, upper arm, half elbow, forearm (k: 0 = right, 1 = left), 23 goggles
const WHOLE_HEAD = 14, WHOLE_ARM = k => 15 + k * 4, WHOLE_GOGGLES = 23;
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
  const hinge = turned(V(...PNVG.hinge)), goggles = joint(head, ...hinge.toArray()); bones.push(goggles);
  root.updateWorldMatrix(true, true); const start = root.matrixWorld.clone().invert(), skeleton = new THREE.Skeleton(bones, bones.map(b => start.clone().multiply(b.matrixWorld).invert())); let triangles = 0;
  for (const { name, geometry } of WHOLE.shape ??= shapeWhole()) { const m = new THREE.SkinnedMesh(geometry, material(name)); m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; root.add(m); triangles += geometry.index.count / 3; }

  // --- gloves: the left hand of the rifle, opened, and its mirror image ---
  const frame = (d, n) => { const D = d.clone().normalize(), N = n.clone(); N.addScaledVector(D, -N.dot(D)).normalize(); return new THREE.Matrix4().makeBasis(D, N, D.clone().cross(N)); }, own = frame(V(0.724, -0.152, -0.673), V(0.154, 0.987, -0.057)).transpose();      // where the fingers and the palm of that hand point
  // the thumb of that hand grips around a rifle; here it lies beside the first finger
  function lay(bones) { const [from, , , to] = HAND.grip.thumb.map(p => V(...p)), M = () => new THREE.Matrix4(), way = V(...WHOLE.relaxed.along).normalize(), m = M().makeTranslation(...from.toArray()).multiply(M().makeRotationFromQuaternion(Q().setFromUnitVectors(to.sub(from).normalize(), way))).multiply(M().makeTranslation(...from.clone().negate().toArray())); for (const b of bones.slice(13, 16)) { b.matrix.premultiply(m); b.matrixWorldNeedsUpdate = true; } }
  const skin = WHOLE.glove ??= handSkin([0, 0, 0], () => 1, { ...HAND, cell: WHOLE.cell });
  for (const a of arms) {
    const side = new THREE.Group(), g = new THREE.Group(), left = arms[1], rig = handRig(skin, material, [0, 0, 0]); if (a.s > 0) side.scale.x = -1;
    g.quaternion.setFromRotationMatrix(frame(left.dirs[1], V(1, 0.1, 0)).multiply(own)); g.position.set(...HAND.wrist).applyQuaternion(g.quaternion).negate(); g.add(...rig.meshes, ...rig.bones); rig.pose(WHOLE.relaxed); lay(rig.bones); side.add(g); a.hand.add(side); a.glove = side; triangles += skin.triangles;
  }
  // --- the light of the goggles' screens, right in front of the eyes ---
  const lights = []; { const glow = new THREE.MeshBasicMaterial({ color: WHOLE.glow }), disc = new THREE.CircleGeometry(0.0125, 10); glow.defines = { NO_SNAP: '' }; glow.name = 'green light'; for (const { tubes, dir } of PODS) for (const t of tubes) { const m = new THREE.Mesh(disc, glow); m.position.copy(turned(t.from.clone().addScaledVector(dir, -0.0008))).sub(hinge); m.quaternion.setFromUnitVectors(V(0, 0, 1), turned(dir).negate()); goggles.add(m); lights.push(m); } }
  // k: 0 = in front of the eyes and on, 1 = folded up and off, as when they are not in use
  function fold(k) { goggles.rotation.x = PNVG.up * k; for (const m of lights) m.visible = k < 0.02; }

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
  // puts a rifle from makeRifle in their hands. Its own two hands stay on it, without their forearms. Can be called again with another rifle
  function give(r, group) { if (rifle) rifle.group.visible = false; rifle = { r, group }; chest.add(group); if (r.held) return; r.held = true; for (const h of [r.left, r.right]) h.children.forEach(c => { if (c.isMesh && !c.isSkinnedMesh) c.visible = false; }); lighter(r.left, r.grip.toArray ? r.grip.toArray() : r.grip, HAND); lighter(r.right, [0, 0, 0], RIFLE_RIGHT); }
  function lighter(hand, offset, H) { const skin = handSkin(offset, () => 1, { ...H, cell: WHOLE.cell }); hand.children.forEach(c => { if (c.isSkinnedMesh) c.geometry = c.material.name === 'glove' ? skin.cloth : skin.pads; }); }
  const POSES = {
    Standing() { hips.position.set(0.026, H - 0.017, 0); hips.rotation.set(0, 0.07, 0.05, 'YXZ'); leg(legs[0], 0.108, 0, 0.035, -0.14); leg(legs[1], -0.165, 0, -0.065, 0.3); chest.rotation.set(-0.035, -0.04, -0.066, 'YXZ'); head.rotation.set(0.02, -0.06, 0.012, 'YXZ'); for (const a of arms) arm(a, V(a.s * (a.s > 0 ? 0.292 : 0.283), -0.088, a.s > 0 ? -0.035 : -0.075), V(a.s * 0.28, 0, 1)); },      // relaxed: most of the weight on the right leg
    'Rifle ready'() { hips.position.set(0, H - 0.045, 0); hips.rotation.set(-0.03, -0.3, 0, 'YXZ'); for (const l of legs) leg(l, l.s * 0.14, 0, l.s > 0 ? 0.17 : -0.13, -l.s * 0.18 - 0.15); chest.rotation.set(-0.08, -0.22, 0, 'YXZ'); head.rotation.set(0.05, 0.45, 0, 'YXZ'); hold([0.14, 0.4, -0.13], [-0.4, 0.75, 0]); },
    Crouching() { hips.position.set(0, 0.505, 0.1); hips.rotation.set(-0.16, -0.2, 0, 'YXZ'); leg(legs[0], 0.15, 0.1275, 0.31, -0.08, -1.25); leg(legs[1], -0.16, 0, -0.26, 0.12); chest.rotation.set(-0.12, -0.3, 0, 'YXZ'); head.rotation.set(0.25, 0.45, 0, 'YXZ'); hold([0.14, 0.4, -0.13], [-0.1, 0.72, 0]); },
    'Arms out'() { hips.position.set(0, H - 0.004, 0); hips.rotation.set(0, 0, 0); for (const l of legs) leg(l, l.s * 0.12, 0, 0, -l.s * 0.1); chest.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); for (const a of arms) arm(a, V(a.s * 0.71, 0.4, -0.03), V(0, -0.3, 1)); },
  };
  // stock: where its end meets the shoulder, turn: [muzzle up, to the left, roll], both seen from the chest. The left shoulder comes forward, and the hand holds the handguard where it does in the game, but never further forward than WHOLE.reach, or the arm would be too short
  function hold(stock, turn) {
    if (!rifle) return; const { r, group } = rifle; group.rotation.set(turn[0], turn[1], turn[2], 'YXZ'); group.position.set(...stock).sub(V(0, -0.085, 0.33).applyEuler(group.rotation)); group.updateMatrix(); r.left.position.z = Math.max(0, WHOLE.reach - r.grip.z); arms[1].up.position.copy(arms[1].home).add(V(0.02, 0, -0.05)); const from = (g, p) => { g.updateMatrix(); return p.applyMatrix4(g.matrix).applyMatrix4(group.matrix); };
    arm(arms[0], from(r.right, RIFLE_RIGHT.bones().wrist), V(0.75, -1, 0.1)); arm(arms[1], from(r.left, r.joints.wrist.clone().add(r.grip)), V(-0.6, -1, 0));
  }
  function pose(name) { const armed = !!rifle && (name === 'Rifle ready' || name === 'Crouching'); if (rifle) rifle.group.visible = armed; for (const a of arms) { a.glove.visible = !armed; a.up.position.copy(a.home); } POSES[name](); }
  return { root, pose, give, fold, poses: Object.keys(POSES), triangles, hips, chest, head, arms, legs };
}

// The goggles, seen from the base of the skull with the face looking to +z. On each side two tubes share one housing: the inner one looks ahead, the outer one to the side, and the housing looks in between.
// Whole goggles: about 23 cm wide and 13 long; the real ones (GPNVG-18) are listed as 21.6 x 14.3 cm. long: length of the inner and the outer tube.
// at: where the inner tube starts, in front of the eye. apart: from there to the start of the outer one. turn: angle between each tube and its housing, in radians
// hinge: the point on the helmet they turn around. up: how far they fold up, in radians; more, and they would touch the helmet
const PNVG = { hinge: [0, 0.206, 0.1445], up: 1.8, at: [0.0275, 0.147, 0.118], apart: 0.028, turn: 0.2, long: [0.128, 0.118] };
const PODS = [-1, 1].map(s => { const { at: [x, y, z], apart, turn: t } = PNVG, V = (...a) => new THREE.Vector3(...a), from = V(s * x, y, z), side = V(s * Math.cos(t), 0, -Math.sin(t)); return { s, side, dir: V(s * Math.sin(t), 0, Math.cos(t)), mid: from.clone().addScaledVector(side, apart / 2), tubes: [{ from, dir: V(0, 0, 1), long: PNVG.long[0] }, { from: from.clone().addScaledVector(side, apart), dir: V(s * Math.sin(2 * t), 0, Math.cos(2 * t)), long: PNVG.long[1] }] }; });

// Desert camouflage for your trunk and legs, here and when you look down: the same four colours as `camoDesert` in textures.js, but with blotches of 3 to 5 cm. Painted here with its own random numbers, so no other texture changes
// size: metres one picture covers, pixels: along one side
const CAMO = { size: 0.6, pixels: 104 };
function ownCamo(out) {
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, { size, pixels: N } = CAMO, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N; const img = g.createImageData(N, N);
  const noise = (n, m) => { const v = Array.from({ length: n * m }, rnd), e = t => t * t * (3 - 2 * t); return (x, y) => { x *= n; y *= m; const i = Math.floor(x), j = Math.floor(y), s = e(x - i), t = e(y - j), at = (p, q) => v[(q % m) * n + p % n]; return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; }; }, cloud = (n, m) => { const a = noise(n, m), b = noise(n * 2, m * 2), d = noise(n * 4, m * 4); return (x, y) => a(x, y) * 0.55 + b(x, y) * 0.3 + d(x, y) * 0.15; };
  const light = cloud(12, 16), brown = cloud(11, 15), dark = cloud(14, 19), worn = cloud(3, 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / N, v = (y + 0.5) / N; let k = [170, 143, 104]; if (light(u, v) > 0.55) k = [192, 170, 132]; if (brown(u, v) > 0.545) k = [128, 97, 66]; if (dark(u, v) > 0.635) k = [96, 74, 54]; const q = (0.84 + worn(u, v) * 0.24) * (1 + (rnd() - 0.5) * 0.13), i = (y * N + x) * 4; for (let p = 0; p < 3; p++) img.data[i + p] = k[p] * q; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = out.ownCamo = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.repeat.set(1 / size, 1 / size); return out;
}

// The whole body, built like a PS2 character: the budget goes into the outline of the body, the equipment is flat-sided with hard edges, and small things are left to the textures.
// Its proportions are the averages of 4,082 male US soldiers (ANSUR II, 2012), scaled to 1.77 m without boots, plus 1 to 2 cm of cloth: shoulders 51 cm wide, hips 35, chest 29 x 26, waist 33 x 24, crotch at 85 cm, middle of the knee at 49; around the neck 40 cm, upper arm 36, forearm 31, thigh 63, calf 40, ankle 23. The trousers are looser than that, measured from the pictures in references/4-player-gear
// all: false = only trunk and legs, for what you see when you look down (js/soldier.js)
function shapeWhole(all = true) {
  const { hips: H, thigh: L1, shin: L2, ankle: ANKLE, wide } = SOLDIER, tool = skinTools(SOLDIER.light), { V, clamp, ease, hill, TAU, X, Y, Z, both, net, between3, pow, column, route, along, chain, creases, finish } = tool;
  const HIPS = 0, CHEST = 1, HEAD = WHOLE_HEAD, hipY = H - 0.03, kneeY = hipY - L1, cloth = 'ownCamo', gear = 'carrier', black = 'gunBlack', dark = 'gunDark', scarf = 'gloveDark', SQ = 0.86;

  // --- hard-edged shapes. rings: rows of points around the shape. Every side is lit as one flat surface; round: smooth around, but with hard edges between the rows ---
  function facet(m, rings, o = {}) {
    const h = tool.bag(m), n = rings[0].length, P = rings.map(r => r.map(p => p.clone().applyMatrix4(tool.T))), all = P.flat(), mid = all.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / all.length), faces = [], A = V(), B = V(), C = V();
    const face = (ids, row) => { const q = ids.map(([j, i]) => P[j][i]), N = V(); for (let k = 1; k < q.length - 1; k++) N.add(A.copy(q[k]).sub(q[0]).clone().cross(B.copy(q[k + 1]).sub(q[0]))); if (N.lengthSq() > 1e-16) faces.push({ ids, q, N, row }); };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) face([[j, i], [j, (i + 1) % n], [j + 1, (i + 1) % n], [j + 1, i]], j);
    if (o.cap0 !== false) face(rings[0].map((_, i) => [0, n - 1 - i]), -1); if (o.cap1 !== false) face(rings[0].map((_, i) => [rings.length - 1, i]), -2);
    let volume = 0; for (const f of faces) volume += f.N.dot(C.copy(f.q[0]).sub(mid)); const way = volume < 0 ? -1 : 1, sums = {};
    if (o.round) for (const f of faces) for (const [, i] of f.ids) (sums[f.row + '/' + i] ??= V()).add(f.N);
    for (const f of faces) {
      const k0 = h.p.length / 3, flat = f.N.clone().multiplyScalar(way).normalize(), tone = (typeof o.shade === 'function' ? o.shade(f.row) : o.shade ?? 1) * (flat.y < -0.6 ? 0.66 : flat.y > 0.6 ? 1.1 : 1), [ax, ay, az] = flat.toArray().map(Math.abs);
      f.q.forEach((p, k) => { const N = o.round && f.row >= 0 ? sums[f.row + '/' + f.ids[k][1]].clone().multiplyScalar(way).normalize() : flat, w = tool.W(p).filter(e => e[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((s, e) => s + e[1], 0);
        h.p.push(p.x, p.y, p.z); h.n.push(N.x, N.y, N.z); h.u.push(...(ay > ax && ay > az ? [p.x, p.z] : ax > az ? [p.z, p.y] : [p.x, p.y])); h.c.push(tone, tone, tone); for (let q = 0; q < 4; q++) { h.b.push(w[q] ? w[q][0] : 0); h.w.push(w[q] ? w[q][1] / sum : 0); } });
      for (let k = 1; k < f.q.length - 1; k++) h.i.push(k0, k0 + (way > 0 ? k : k + 1), k0 + (way > 0 ? k + 1 : k));
    }
  }
  // a box, half sizes w, h, d, its back towards the body. cut: how much of the two front edges is cut off. top, low: the size of its ends
  function block(m, x, y, z, w, h, d, turn = 0, o = {}) { const cut = o.cut ?? Math.min(0.007, w * 0.3, d * 0.6), S = Math.sin(turn), K = Math.cos(turn), ring = (k, up) => (cut ? [[-w, -d], [-w, d - cut], [-w + cut, d], [w - cut, d], [w, d - cut], [w, -d]] : [[-w, -d], [-w, d], [w, d], [w, -d]]).map(([a, b]) => { a *= k; b = -d + (b + d) * k; return V(x + a * K + b * S, y + up, z - a * S + b * K); }); facet(m, [ring(o.low ?? 1, -h), ring(o.top ?? 1, h)], o); }
  // a flat strap through a few points, half width w, half thickness t. across: which way it is wide
  function strap(m, pts, w, t, shade = 1, across = X) { facet(m, pts.map((p, i) => { const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), a = across.clone().addScaledVector(d, -across.dot(d)).normalize(), n = d.cross(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([q, r]) => p.clone().addScaledVector(a, q * w).addScaledVector(n, r * t)); }), { shade }); }
  // a straight tube with n sides. rows: [along, radius]
  function tube(m, p, dir, rows, n, o = {}) { const d = dir.clone().normalize(), x = (Math.abs(d.y) < 0.9 ? Y : X).clone().cross(d).normalize(), y = d.clone().cross(x); facet(m, rows.map(([q, r]) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * TAU; return p.clone().addScaledVector(d, q).addScaledVector(x, Math.sin(a) * r).addScaledVector(y, Math.cos(a) * r); })), { round: true, ...o }); }
  // a belt around the body. rows: [height, half width, half depth, set back]
  function hoop(m, rows, n, o = {}) { const sq = o.square ?? SQ; facet(m, rows.map(([y, w, d, z = 0, x = 0]) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * TAU; return V(x + pow(Math.sin(a), sq) * w, y, z + pow(Math.cos(a), sq) * d); })), { round: true, cap0: false, cap1: false, ...o }); }

  // Big folds. list: [where along the limb, angle it faces, how far it slants, height, width, 1 = all around to 0 = one side only]. Lighter on top and darker below, so few triangles are enough
  const folds = (list, base = () => 0) => { const at = (a, y) => list.reduce((q, [p, turn, slant, h, w, all = 0]) => { const d = (y - p - slant * Math.sin(a - turn)) / w; return q + h * (Math.exp(-d * d) - 0.75 * Math.exp(-((d + 1.7) ** 2))) * (all + (1 - all) * ease(Math.cos(a - turn) * 0.8 + 0.35)); }, 0); return { push: (a, y) => base(a, y) + at(a, y), tone: (a, y) => 1 + Math.max(-0.34, Math.min(0.14, at(a, y) * 32)) }; };

  // --- shirt, heights from the hips ---
  const bodyW = p => { const k = ease((p.y - H + 0.01) / 0.16); return [[HIPS, 1 - k], [CHEST, k]]; };
  const trunk = [[-0.05, 0.166, 0.117, 0, -0.004, 0.6], [0.02, 0.163, 0.116, 0, -0.002, 0.8], [0.1, 0.158, 0.114, 0, 0.002, 0.85], [0.2, 0.163, 0.119, 0, 0.003, 0.92], [0.3, 0.172, 0.125, 0, 0.001, 0.97], [0.38, 0.179, 0.121, 0, -0.005, 1], [0.436, 0.177, 0.105, 0, -0.013, 1.03], [0.474, 0.163, 0.092, 0, -0.019, 1.04], [0.504, 0.132, 0.081, 0, -0.02, 1.03], [0.526, 0.102, 0.075, 0, -0.018, 1], [0.545, 0.074, 0.069, 0, -0.013, 0.75]], trunkAt = between3(trunk);
  const bodyAt = (a, y, off = 0) => { const [, w, d, x, z] = trunkAt(y); return V(pow(Math.sin(a), SQ) * (w + off) + x, y, pow(Math.cos(a), SQ) * (d + off) + z); }, face = a => Math.atan2(Math.sin(a) / 0.17, Math.cos(a) / 0.115) * 0.92, on = (m, a, y, w, h, d, off, o) => { const p = bodyAt(a, y, off + d); block(m, p.x, y, p.z, w, h, d, face(a), o); };
  tool.T = new THREE.Matrix4().makeTranslation(0, H, 0); tool.W = bodyW; const wrinkle = creases(0.005, 50, [0.09, 0.4], 0.1);
  column(cloth, trunk, 24, { square: SQ, sub: 2, cap1: 0.4, push: (a, y) => wrinkle(a, y) * (y > 0.47 ? 0.35 : 1) });
  hoop(cloth, [[0.51, 0.105, 0.082, -0.016], [0.543, 0.083, 0.081, -0.009], [0.561, 0.079, 0.079, -0.004], [0.561, 0.069, 0.069, -0.004], [0.542, 0.066, 0.066, -0.006]], 14, { square: 1, shade: j => [0.95, 1.08, 1.1, 0.6][j] });      // collar

  // --- plate carrier: two flat plates, a wide belt around the sides, shoulder straps ---
  hoop(gear, [[0.1, 0.164, 0.118, 0.002], [0.1, 0.184, 0.134, 0.002], [0.27, 0.194, 0.138, 0.002], [0.27, 0.168, 0.118, 0.002]], 14, { shade: j => [0.7, 0.95, 1.1][j], square: 0.7 });
  const plate = s => { const row = (y, w, d, z = 0.133) => [[-w, 0], [-w, d * 0.45], [-w * 0.52, d], [w * 0.52, d], [w, d * 0.45], [w, 0]].map(([x, q]) => V(x, y, s * (z + q))); facet(gear, [row(0.074, 0.128, 0.024, 0.118), row(0.084, 0.138, 0.034, 0.118), row(0.33, 0.138, 0.036, 0.118), row(0.43, 0.092, 0.031, 0.104), row(0.438, 0.086, 0.022, 0.104)], { shade: j => [0.8, 0.98, 1.04, 1.1][j] ?? 1 }); }; plate(1); plate(-1);
  block(gear, 0, 0.325, 0.1555, 0.07, 0.0125, 0.002, 0, { cut: 0, shade: 1.15 });      // sewn webbing
  both(s => { strap(gear, [V(s * 0.07, 0.4, 0.131), V(s * 0.081, 0.472, 0.087), V(s * 0.086, 0.52, 0.042), V(s * 0.087, 0.544, -0.012), V(s * 0.086, 0.525, -0.072), V(s * 0.08, 0.476, -0.108), V(s * 0.072, 0.4, -0.134)], 0.029, 0.0075, 1.06); block(black, s * 0.074, 0.407, 0.136, 0.022, 0.011, 0.005, 0, { shade: 1.2, cut: 0 }); });

  // --- on the vest: three magazines, a flat pouch, a radio, a tourniquet; on the back a water bag with a handle ---
  for (const x of [-0.086, 0, 0.086]) { const z = 0.177 - Math.abs(x) * 0.14, turn = x * 2.6; block(gear, x, 0.163, z, 0.0395, 0.089, 0.025, turn, { shade: 0.95, low: 0.94 }); block(dark, x, 0.262, z - 0.001, 0.0315, 0.0155, 0.0115, turn, { shade: 1.5, cut: 0.003 }); const n = V(Math.sin(turn), 0, Math.cos(turn)), at = (y, q) => V(x, y, z).addScaledVector(n, q); strap(black, [at(0.185, 0.0265), at(0.25, 0.0268), at(0.279, 0.0145), at(0.2795, -0.009)], 0.0085, 0.0016, 1.25); }
  block(gear, 0, 0.375, 0.158, 0.062, 0.03, 0.0125, 0, { shade: 1.02 }); block(black, 0, 0.376, 0.1718, 0.026, 0.013, 0.0014, 0, { cut: 0, shade: 1.15 });
  { const a = 1.27, p = bodyAt(a, 0.225, 0.048); block(gear, p.x, 0.203, p.z, 0.036, 0.08, 0.025, face(a), { shade: 0.92 }); block(black, p.x, 0.303, p.z, 0.028, 0.022, 0.016, face(a), { shade: 1.15 }); tube(black, V(p.x + 0.006, 0.325, p.z + 0.012), V(0.02, 1, -0.06), [[0, 0.0055], [0.02, 0.0055], [0.02, 0.0028], [0.15, 0.0022]], 5); tube(dark, V(p.x + 0.004, 0.325, p.z - 0.012), Y, [[0, 0.007], [0.014, 0.0065]], 6, { shade: 1.6 }); }      // radio with aerial and knob
  block(dark, -0.093, 0.352, 0.1435, 0.012, 0.036, 0.0065, -0.35, { shade: 1.5 });

  // --- on the back: one flat pack, about 30 x 40 x 12 cm, with a lower pocket, a lid and a handle ---
  tool.W = () => [[CHEST, 1]];
  { const row = (y, w, d, cut = 0.03, z = -0.146) => [[-w, 0], [-w, d - cut], [cut - w, d], [w - cut, d], [w, d - cut], [w, 0]].map(([x, q]) => V(-x, y, z - q));
    facet(gear, [row(0.088, 0.128, 0.085), row(0.112, 0.148, 0.114), row(0.3, 0.151, 0.118), row(0.42, 0.143, 0.106), row(0.482, 0.118, 0.066)], { shade: j => [0.78, 0.9, 0.97, 1.08][j] ?? 1 });
    facet(gear, [row(0.112, 0.105, 0.014, 0.012, -0.258), row(0.128, 0.113, 0.03, 0.014, -0.258), row(0.242, 0.11, 0.029, 0.014, -0.258), row(0.262, 0.1, 0.008, 0.007, -0.258)], { shade: j => [0.85, 1.02, 1.16][j] ?? 1 });
    facet(gear, [row(0.392, 0.15, 0.114), row(0.404, 0.15, 0.114), row(0.472, 0.13, 0.082), row(0.49, 0.1, 0.05)], { shade: j => [0.8, 1.1, 1.18][j] ?? 1 });
    strap(gear, [V(-0.045, 0.478, -0.168), V(-0.036, 0.51, -0.172), V(0.036, 0.51, -0.172), V(0.045, 0.478, -0.168)], 0.01, 0.004, 1.15, Z); both(s => block(black, s * 0.085, 0.385, -0.256, 0.0095, 0.018, 0.0035, Math.PI, { cut: 0, shade: 1.2 })); }

  // --- belt with its pouches, holster at the right hip ---
  tool.W = p => { const k = 0.35 * ease((p.y - H + 0.01) / 0.16); return [[HIPS, 1 - k], [CHEST, k]]; };
  hoop(gear, [[-0.024, 0.162, 0.115, -0.003], [-0.024, 0.176, 0.129, -0.003], [0.046, 0.174, 0.127, -0.002], [0.046, 0.158, 0.112, -0.002]], 16, { shade: j => [0.65, 0.93, 1.1][j] });
  hoop(black, [[-0.008, 0.173, 0.126, -0.003], [-0.008, 0.18, 0.133, -0.003], [0.032, 0.179, 0.132, -0.002], [0.032, 0.172, 0.125, -0.002]], 16, { shade: j => [0.8, 1.15, 1.2][j] }); block('gunSteel', 0, 0.012, 0.133, 0.033, 0.0195, 0.0055, 0, { shade: 0.9, cut: 0.003 });
  const flap = (a, y, w, h, d) => { on(gear, a, y, w, h, d, 0.016, { low: 0.95, shade: 0.97 }); on(gear, a, y + h * 0.66, w * 1.05, h * 0.36, d * 1.08, 0.016, { shade: 1.14 }); };
  flap(0.62, 0, 0.021, 0.05, 0.013); flap(0.95, 0, 0.021, 0.05, 0.013); flap(1.52, -0.008, 0.047, 0.058, 0.026); flap(2.36, -0.01, 0.052, 0.06, 0.024); flap(-2.36, -0.006, 0.047, 0.054, 0.022); on(gear, -0.75, 0.006, 0.026, 0.035, 0.013, 0.016, { shade: 1.02 }); on(gear, Math.PI, 0.004, 0.05, 0.034, 0.016, 0.016, { shade: 1.02 });
  tool.W = () => [[HIPS, 1]]; { const x = -0.226, z = 0.002, side = -Math.PI / 2; block(black, x + 0.012, 0, z, 0.03, 0.045, 0.014, side, { cut: 0, shade: 0.9 }); block(black, x - 0.006, -0.1, z + 0.004, 0.026, 0.062, 0.0195, side, { shade: 1.1, low: 0.72 }); block(black, x - 0.008, -0.012, z, 0.0375, 0.03, 0.024, side, { shade: 1.25, top: 0.86 }); }

  // --- trousers: seat, then one tube per leg into the boot ---
  tool.W = bodyW; column(cloth, [[-0.165, 0.03, 0.05, 0, -0.008, 0.6], [-0.145, 0.06, 0.082, 0, -0.01, 0.78], [-0.09, 0.13, 0.106, 0, -0.011, 0.88], [-0.045, 0.165, 0.12, 0, -0.009, 0.92], [-0.01, 0.169, 0.122, 0, -0.006, 0.9], [0.015, 0.166, 0.12, 0, -0.004, 0.8]], 18, { square: 0.9, sub: 1, cap0: 0.5 });
  const legRows = [[0.968, 0.082, 0.112, 0.86, -0.006, -0.008], [0.945, 0.092, 0.12, 0.88, -0.004, -0.009], [0.9, 0.104, 0.125, 0.9, 0.001, -0.011], [0.83, 0.108, 0.121, 0.92, 0.006, -0.008], [0.74, 0.104, 0.113, 0.95, 0.008, -0.002], [0.64, 0.096, 0.104, 0.98, 0.006, 0], [0.56, 0.088, 0.096, 1, 0.003, 0], [0.515, 0.085, 0.094, 1, 0.002, 0.002], [0.45, 0.083, 0.092, 0.97, 0.002, -0.004], [0.375, 0.081, 0.093, 0.95, 0.002, -0.012], [0.3, 0.079, 0.087, 0.95, 0.001, -0.012], [0.24, 0.081, 0.086, 1, 0, -0.008], [0.205, 0.076, 0.081, 0.88, 0, -0.008], [0.185, 0.059, 0.066, 0.62, 0, -0.01], [0.182, 0.046, 0.053, 0.45, 0, -0.01]], legAt = between3(legRows.map(([y, w, d, , x, z]) => [y, w, d, x, z]).reverse());
  both((s, k) => {
    const b = SOLDIER_LEG(k), cx = s * wide, legW = y => chain(-y, [[-hipY, 0.085, [HIPS, b, b + 1]], [-kneeY, 0.08, [b + 1, b + 2, b + 3]]]), fold = creases(0.0075, 55, [kneeY, 0.25, hipY - 0.07], 0.085);
    const mirror = f => ({ push: (a, y) => f.push(a * s, y), tone: (a, y) => f.tone(a * s, y) });
    // a flat-sided panel that follows the trouser leg. a: middle, w: half its width, both as angles; rows: [height, how far out, part of the width]
    const panel = (m, a, w, rows, o) => facet(m, rows.map(([y, out, k = 1]) => { const [, W, D, x, z] = legAt(y); return [[-1, -0.012], [-0.94, 1], [-0.4, 1.15], [0.4, 1.15], [0.94, 1], [1, -0.012]].map(([q, f]) => { const A = a + q * w * k, e = f < 0 ? f : f * out; return V(cx + s * x + Math.sin(A) * (W + e), y, z + Math.cos(A) * (D + e)); }); }), o);
    tool.T = new THREE.Matrix4(); tool.W = p => legW(p.y);
    column(cloth, legRows.map(([y, w, d, q, x, z]) => [y, w, d, cx + s * x, z, q]).reverse(), 18, { sub: 2, ...mirror(folds([[0.268, 0, 0.012, 0.011, 0.02, 0.75], [0.335, 2.6, 0.03, 0.009, 0.021, 0.35], [0.425, Math.PI, 0.02, 0.008, 0.02], [0.5, Math.PI, -0.014, 0.01, 0.02], [0.575, 2.7, 0.04, 0.008, 0.022], [0.6, 0.5, -0.035, 0.006, 0.02], [0.8, Math.PI, 0.03, 0.011, 0.024], [0.87, -0.5, 0.05, 0.01, 0.024], [0.72, -1.2, 0.05, 0.007, 0.024]], fold)), off: s * 0.17 });
    panel(cloth, s * 1.5, 0.56, [[0.638, 0.007], [0.65, 0.014], [0.77, 0.013]], { shade: 0.9 }); panel(cloth, s * 1.5, 0.59, [[0.758, 0.017], [0.766, 0.019], [0.808, 0.011]], { shade: 1.02 });      // cargo pocket with its flap

    // knee pad: flat, 11 cm wide, with a strap above and below. It bends with the trousers, so it stays on the knee when kneeling
    panel(gear, 0, 0.62, [[kneeY - 0.088, 0.008, 0.72], [kneeY - 0.062, 0.013], [kneeY - 0.024, 0.017], [kneeY + 0.014, 0.017], [kneeY + 0.052, 0.013], [kneeY + 0.082, 0.008, 0.76]], { shade: 0.95 }); panel(gear, 0, 0.44, [[kneeY - 0.064, 0.014, 0.75], [kneeY - 0.046, 0.021], [kneeY - 0.02, 0.024], [kneeY + 0.006, 0.024], [kneeY + 0.03, 0.022], [kneeY + 0.054, 0.014, 0.8]], { shade: j => [1.05, 1.14, 1.14, 1.14, 1.22][j] ?? 1.1 });
    for (const y of [0.052, -0.062]) hoop(gear, [[-0.012, 0.08, 0.086], [-0.012, 0.0905, 0.1], [0.012, 0.0915, 0.101], [0.012, 0.08, 0.086]].map(([q, w, d]) => [kneeY + y + q, w, d, -0.002, cx + s * 0.002]), 12, { square: 1, shade: 0.85 });

    // boot: shaft, foot, laces, sole
    tool.W = p => chain(-p.y, [[-(ANKLE + 0.035), 0.05, [b + 3, b + 4, b + 5]]]); const m = 'bootTan', lean = 0.06 * s;
    column(m, [[0.05, 0.041, 0.055, cx, -0.018, 0.85], [0.09, 0.0425, 0.059, cx, -0.0155, 0.95], [0.13, 0.0445, 0.056, cx, -0.012, 1], [0.18, 0.048, 0.056, cx, -0.011, 1.03], [0.235, 0.0505, 0.0575, cx, -0.01, 1.08], [0.24, 0.043, 0.05, cx, -0.01, 0.6]], 12, { sub: 1 });
    tool.W = p => { const k = ease((p.y - 0.075) / 0.06) * 0.5 * ease((0.09 - p.z) / 0.06); return [[b + 5, 1 - k], [b + 4, k]]; };
    const shoe = [[-0.088, 0.02, 0.024, 0.85], [-0.078, 0.034, 0.036, 0.92], [-0.05, 0.039, 0.041, 0.96], [0, 0.041, 0.05, 1], [0.045, 0.043, 0.0485, 1], [0.085, 0.0475, 0.0375, 1.02], [0.13, 0.05, 0.0305, 1.06], [0.175, 0.0455, 0.027, 1.08], [0.196, 0.036, 0.0205, 1]], tall = between3(shoe);
    along(m, { at: q => ({ p: V(cx + q * lean, 0.022 + tall(q)[2], q), d: Z, x: X, y: Y }) }, shoe, 12, { sub: 1, cap0: true, cap1: true, square: 0.74 });
    tool.W = p => { const k = clamp((p.y - 0.09) / 0.05); return [[b + 5, 1 - k], [b + 4, k]]; };
    const front = [V(0.115 * lean, 0.094, 0.1), V(0.085 * lean, 0.11, 0.08), V(0.055 * lean, 0.128, 0.057), V(0.03 * lean, 0.155, 0.0455), V(0, 0.19, 0.0455), V(0, 0.232, 0.0495)].map(p => p.add(V(cx, 0, 0)));
    strap(m, front.map((p, i) => p.clone().add(V(0, i ? -0.012 : -0.022, i ? -0.012 : -0.018))), 0.026, 0.014, 1); strap(gear, front.map((p, i) => i ? p : p.clone().add(V(0, -0.004, -0.002))), 0.0155, 0.004, 0.9);      // front of the boot with its tongue
    for (let i = 0; i < 5; i++) { const p = front[i].clone().lerp(front[i + 1], 0.5), d = front[i + 1].clone().sub(front[i]).normalize(), n = V(0, -d.z, d.y); if (n.z < 0) n.negate(); strap('bootSole', [p.clone().add(V(-0.024, 0, 0)).addScaledVector(n, 0.001), p.clone().addScaledVector(n, 0.0065), p.clone().add(V(0.024, 0, 0)).addScaledVector(n, 0.001)], 0.0028, 0.0015, 1.5, d); }      // laces
    tool.W = () => [[b + 5, 1]]; { const line = [[-0.094, 0.02], [-0.08, 0.036], [-0.03, 0.043], [0.02, 0.042], [0.075, 0.05], [0.13, 0.0535], [0.18, 0.047], [0.204, 0.033]], ring = (y, k, up) => [...line.map(([z, w]) => [z, w]), ...[...line].reverse().map(([z, w]) => [z, -w])].map(([z, w]) => V(cx + z * lean + w * k, y + (z > 0.15 ? up : 0), 0.055 + (z - 0.055) * k)); facet('bootSole', [ring(0, 0.95, 0.008), ring(0.006, 1, 0.006), ring(0.032, 1, 0.002)], { shade: j => [0.7, 1.05][j] ?? 0.85 }); }
  });

  // turned around at the end, because you look along -z
  const done = () => finish().map(o => { for (const k of ['position', 'normal']) { const A = o.geometry.attributes[k]; for (let i = 0; i < A.count; i++) { A.setX(i, -A.getX(i)); A.setZ(i, -A.getZ(i)); } } o.geometry.boundingSphere.center.z *= -1; return o; });
  if (!all) {      // no arms: a rounded end closes each shoulder
    tool.T = new THREE.Matrix4().makeTranslation(0, H, 0); tool.W = () => [[CHEST, 1]];
    both(s => net(cloth, 10, 3, (u, v) => { const a = u * TAU, r = Math.cos(v * 1.35); return { p: V(s * (0.158 + Math.sin(v * 1.35) * 0.038), 0.428 + Math.sin(a) * 0.066 * r, -0.01 + Math.cos(a) * 0.07 * r), uv: [u * 0.4, v * 0.1], s: 1 - 0.12 * v }; }, { cap1: 0.85 }));
    return done();
  }

  // --- arms: one sleeve from inside the shoulder to the glove ---
  both((s, k) => {
    const b = WHOLE_ARM(k), { S, E, W, fore } = armRest(s), path = route([V(s * 0.07, S.y + 0.004, S.z), S, E, W, W.clone().addScaledVector(fore, 0.03)], 0.06, Z), s1 = path.near(S), s2 = path.near(E), end = path.length - 0.03, w = q => chain(q, [[s1, 0.085, [CHEST, b, b + 1]], [s2, 0.06, [b + 1, b + 2, b + 3]]]), fold = creases(0.0062, 70, [s1 + 0.03, s2, end - 0.07], 0.075); tool.T = new THREE.Matrix4();
    const F = folds([[s1 + 0.1, 0.4, -0.02, 0.008, -0.02, 0.2], [s2 - 0.05, Math.PI / 2, 0.012, 0.008, -0.018, 0.1], [s2 - 0.004, Math.PI / 2, -0.01, 0.01, -0.018, 0.15], [s2 + 0.045, Math.PI / 2, 0.014, 0.008, -0.018, 0.2], [end - 0.13, -1, 0.02, 0.006, -0.02, 0.5], [end - 0.082, 2, 0.008, 0.008, -0.016, 0.8]], fold), sleeve = [[0, 0.05, 0.05, 0.8], [s1 - 0.05, 0.07, 0.069, 1], [s1 + 0.01, 0.0755, 0.075, 1.05], [s1 + 0.08, 0.072, 0.073, 1], [s1 + 0.16, 0.0675, 0.069, 0.97], [s2 - 0.05, 0.0605, 0.063, 0.93], [s2, 0.062, 0.067, 0.97], [s2 + 0.05, 0.0605, 0.0615, 0.98], [s2 + 0.12, 0.0545, 0.052, 1], [end - 0.075, 0.049, 0.045, 1.02], [end - 0.055, 0.0455, 0.041, 0.95], [end - 0.045, 0.036, 0.031, 0.6]], wide = between3(sleeve), ss = sleeve.slice(1).flatMap((q, i) => [sleeve[i][0], (sleeve[i][0] + q[0]) / 2]).concat(sleeve[sleeve.length - 1][0]);
    net(cloth, 16, ss.length - 1, (u, v, i, j) => { const q = ss[j], [, W, D, k] = wide(q), f = path.at(q), a = (u - 0.5) * TAU, out = F.push(a, q); return { p: f.p.addScaledVector(f.x, Math.sin(a) * (W + out)).addScaledVector(f.y, Math.cos(a) * (D + out)), uv: [u * 0.44 + s * 0.2, q], s: k * F.tone(a, q), w: w(q) }; }, { cap0: true });
    along(scarf, path, [[end - 0.056, 0.034, 0.028, 0.7], [end - 0.054, 0.041, 0.0355, 1.1], [end - 0.004, 0.0345, 0.0265, 1], [end + 0.024, 0.028, 0.021, 0.7]], 10, { sub: 1, w, cap1: 0.6 });      // cuff of the glove
    const side = (q, turn = 0) => { const f = path.at(q), up = f.d.clone().negate(), out = V(s, 0, 0).applyAxisAngle(up, turn); out.addScaledVector(up, -out.dot(up)).normalize(); tool.T = new THREE.Matrix4().makeBasis(up.clone().cross(out), up, out).setPosition(f.p); tool.W = () => w(q); };
    side(s1 + 0.1); block(cloth, 0, 0, 0.068, 0.043, 0.053, 0.0075, 0, { shade: 0.92 }); block(gear, 0, 0.004, 0.0765, 0.03, 0.025, 0.0015, 0, { cut: 0, shade: 1.12 }); block(k ? black : scarf, 0, 0.004, 0.0788, 0.023, 0.0135, 0.0012, 0, { cut: 0, shade: 1.2 });      // pocket with a patch
    side(s2, s * 0.5 + (s > 0 ? Math.PI / 2 : -Math.PI / 2)); block(gear, 0, 0, 0.0585, 0.038, 0.052, 0.0105, 0, { shade: 0.95, cut: 0.011, top: 0.85, low: 0.85 });      // elbow pad
    if (k) { side(end - 0.085); hoop(black, [[-0.011, 0.044, 0.04], [-0.011, 0.0535, 0.0495], [0.011, 0.0545, 0.0505], [0.011, 0.044, 0.04]], 10, { square: 1, shade: 1.1 }); block(black, 0, 0, 0.0535, 0.018, 0.018, 0.005, 0, { shade: 1.4, cut: 0.002 }); block('gunLens', 0, 0, 0.059, 0.014, 0.014, 0.0008, 0, { cut: 0 }); }      // watch
  });

  // --- head: a strip of face, and a black balaclava that follows the jaw and the neck into the collar. One small opening for both eyes ---
  const { turned, skullAt } = headForm(tool), hy = H + WHOLE.head; tool.T = new THREE.Matrix4().makeTranslation(0, hy, 0); tool.W = () => [[HEAD, 1]];
  { const ys = [0.127, 0.139, 0.1475, 0.156, 0.17]; net('ownFace', 20, ys.length - 1, (u, v, i, j) => { const { p, s } = skullAt(turned(u), ys[j]); return { p, s: s * 0.9, uv: [u, ys[j] / 0.268] }; }); }
  tool.W = p => { const k = ease((p.y - hy + 0.035) / 0.07); return [[CHEST, 1 - k], [HEAD, k]]; };
  { const EYES = 0.1475, open = q => 0.0118 * Math.sqrt(Math.max(0, 1 - (q / 0.74) ** 4)), edge = q => 0.0042 - 0.008 * ease(open(q) / 0.006), knit = (a, y, out) => { const L = skullAt(a, y).p, l = Math.hypot(L.x, L.z) || 1; return V(L.x + L.x / l * out, y, L.z + L.z / l * out); }, low = [-0.035, -0.01, 0.01, 0.022, 0.032, 0.045, 0.062, 0.08, 0.098, 0.112, 0.124];
    net('balaclava', 28, low.length + 1, (u, v, i, j) => {
      const a = turned(u), q = Math.abs(a), rim = j > low.length, y = j < low.length ? low[j] : EYES - open(q), jaw = knit(a, Math.max(0.014, y), rim ? edge(q) : 0.0045); if (y > 0.1) return { p: jaw, uv: [u * 0.5, y], s: rim ? 0.6 : 0.95 };
      const neck = V(Math.sin(a) * 0.0655, y, Math.cos(a) * 0.068 - 0.01), J = Math.hypot(jaw.x, jaw.z), N = Math.hypot(neck.x, neck.z), k = ease((J - N) / 0.009 + 0.5), p = neck.lerp(jaw, k); p.y = y; return { p, uv: [u * 0.5, y], s: 0.95 - 0.3 * hill(y - 0.012, 0.014) * clamp(Math.cos(a)) };
    });
    net('balaclava', 28, 4, (u, v, i, j) => { const a = turned(u), q = Math.abs(a), rim = !j, y0 = EYES + open(q), y = y0 + (0.222 - y0) * Math.max(0, j - 1) / 3; return { p: knit(a, y, rim ? edge(q) : 0.0045), uv: [u * 0.5, y], s: rim ? 0.6 : 0.95 }; }); }
  tool.W = () => [[HEAD, 1]];

  // --- helmet: about 24 x 28 cm, down to the eyebrows in front, cut high above the ears, lower at the back of the head ---
  const TOP = 0.302, edge = a => { const q = Math.abs(a); return 0.177 + 0.007 * ease((q - 0.6) / 0.5) - 0.074 * ease((q - 1.9) / 0.5); };
  const shell = (a, y, off = 0) => { const r = y < 0.2 ? 1 - 0.04 * clamp((0.2 - y) / 0.1) : Math.max(0, 1 - ((y - 0.2) / (TOP - 0.2)) ** 2.3) ** 0.5; return V(pow(Math.sin(a), 0.94) * (0.118 * r + off), y + (y > 0.27 ? off * 0.6 : 0), pow(Math.cos(a), 0.94) * (0.138 * r + off) - 0.006); };
  net(cloth, 28, 10, (u, v, i, j) => { const a = (u - 0.5) * TAU, e = edge(a), k = Math.max(0, j - 1) / 9, y = e + (TOP - e) * Math.sin(k * Math.PI / 2); return { p: shell(a, y, j ? 0 : -0.026), uv: [Math.sin(a) * (1 - k) * (0.327 - e), Math.cos(a) * (1 - k) * (0.327 - e)], s: j ? 0.95 + 0.12 * k : 0.35 }; }, { cap1: 1.05 });
  both(s => {
    facet(gear, [[0.86, 0.008], [1.1, 0.019], [1.75, 0.0215], [2.1, 0.013]].map(([a, h]) => { const y = 0.2065 - 0.006 * ease((a - 1.6) / 0.5); return [shell(s * a, y - h, -0.002), shell(s * a, y - h, 0.006), shell(s * a, y + h * 0.6, 0.0065), shell(s * a, y + h, -0.002)]; }), { shade: 0.95 });      // rail
    const cup = V(s * 0.075, 0.128, -0.012), way = V(s, 0.05, 0), oval = (q, h, d) => [[-0.5, -1], [0.5, -1], [1, -0.5], [1, 0.5], [0.5, 1], [-0.5, 1], [-1, 0.5], [-1, -0.5]].map(([z, y]) => cup.clone().addScaledVector(way, q).add(V(0, y * h, z * d)));
    facet(dark, [oval(0, 0.045, 0.036), oval(0.018, 0.045, 0.036)], { shade: 1.25 }); facet(gear, [oval(0.018, 0.043, 0.034), oval(0.038, 0.041, 0.032), oval(0.045, 0.029, 0.021)], { shade: 1.05 }); strap(black, [V(s * 0.12, 0.146, -0.03), V(s * 0.125, 0.194, -0.03)], 0.0075, 0.0035, 1.35, Z);      // headset cup on its arm
    strap(black, [V(s * 0.093, 0.186, 0.04), V(s * 0.0795, 0.11, 0.046), V(s * 0.068, 0.062, 0.052), V(s * 0.05, 0.034, 0.064), V(0, 0.0165, 0.088)], 0.0085, 0.0022, 1.15, Z);      // chin strap
  });
  strap(dark, [V(0.113, 0.106, 0.012), V(0.1, 0.084, 0.06), V(0.066, 0.072, 0.1), V(0.034, 0.071, 0.122)], 0.0026, 0.0024, 1.3, Y); block(dark, 0.03, 0.071, 0.123, 0.0115, 0.008, 0.0065, 0.35, { shade: 1.1 });      // microphone, on the left

  // --- night vision goggles, hung up as in the user's pictures: a wide plate on the front of the helmet, a hinge, a flat arm straight forward, a block down from it, and a long bar on top of both housings ---
  facet(black, [[0.187, 0.05], [0.216, 0.047], [0.242, 0.026], [0.27, 0.013]].map(([y, w]) => { const at = (x, off) => { const p = shell(Math.asin(clamp(x / 0.13, -1, 1)), y, off); p.x = x; return p; }; return [at(-w, -0.006), at(-w * 0.8, 0.0065), at(w * 0.8, 0.0065), at(w, -0.006)]; }), { shade: j => [1.2, 1.35, 1.5][j] ?? 1.1 });
  // the hinge, the arm, the slider on it and the block below. Slider and block sit exactly on the middle of the long bar (z 0.187), and the arm runs only 2 cm above it
  block(black, 0, 0.206, 0.1445, 0.0215, 0.0145, 0.0115, 0, { shade: 1.5, cut: 0.006 }); 
  tool.W = () => [[WHOLE_GOGGLES, 1]]; block(black, 0, 0.2005, 0.182, 0.0135, 0.0028, 0.031, 0, { shade: 1.4, cut: 0.004 }); block(black, 0, 0.2045, 0.187, 0.018, 0.0055, 0.014, 0, { shade: 1.6, cut: 0.004 }); block(black, 0, 0.189, 0.187, 0.0165, 0.0095, 0.0128, 0, { shade: 1.4, cut: 0.003 });
  both(s => facet(black, [[0.006, 0.187, 0.013], [0.05, 0.185, 0.0125], [0.089, 0.178, 0.0105]].map(([x, z, d]) => [[0.1685, -d], [0.1685, d], [0.1775, d], [0.1815, d * 0.4], [0.1815, -d]].map(([y, q]) => V(s * x, y, z + q))), { shade: 1.4 }));
  for (const { s, side, dir, mid, tubes } of PODS) {
    const T = Math.tan(PNVG.turn), hull = (t, r) => { const c = PNVG.apart / 2 + t * T; return [1, -1].flatMap(q => [-2, -1, 0, 1, 2].map(i => { const a = i * Math.PI / 4 * q; return mid.clone().addScaledVector(dir, t).addScaledVector(side, q * (c + Math.cos(a) * r)).add(V(0, Math.sin(a) * r, 0)); })); };
    facet(black, [hull(0, 0.0185), hull(0.004, 0.0208), hull(0.066, 0.0208), hull(0.076, 0.0185)], { shade: j => [1, 1.25, 1.45][j] ?? 0.95 });
    for (const t of tubes) {
      tube(dark, t.from, dir, [[0.001, 0.0175], [-0.0045, 0.017], [-0.0045, 0.014], [0, 0.0138]], 10, { cap0: false, cap1: false, shade: j => [1.2, 1.4, 0.6][j] });      // eyepiece
      tube(black, t.from, t.dir, [[0.06, 0.0196], [t.long, 0.0196], [t.long, 0.0158], [t.long - 0.006, 0.0152]], 12, { cap0: false, cap1: false, shade: j => [1.45, 1.8, 0.6][j] });
      const x = Y.clone().cross(t.dir); net('nvLens', 12, 2, (u, v, i, j) => { const a = u * TAU, k = 1 - j / 2, R = 0.0155 * k; return { p: t.from.clone().addScaledVector(t.dir, t.long - 0.0052 + 0.0025 * (1 - k * k)).addScaledVector(x, Math.cos(a) * R).add(V(0, Math.sin(a) * R, 0)), uv: [0.5 - Math.cos(a) * k * 0.33, 0.5 + Math.sin(a) * k * 0.33], s: 1.25 }; });      // glass
    }
  }
  tool.W = () => [[HEAD, 1]]; block(gear, 0, 0.198, -0.152, 0.038, 0.034, 0.013, Math.PI, { shade: 1, top: 0.92 }); block(dark, 0, TOP + 0.002, -0.03, 0.013, 0.006, 0.022, 0, { shade: 1.5, cut: 0.004 });      // battery pack at the back, marker light on top

  return done();
}
