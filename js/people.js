// Enemy models, after references/5-enemies. One continuous skin per person that stretches over all joints, so no gaps open when they bend. Everyone faces +z; -x is their right side.
// Just under 14,000 triangles each, including 4,200 for the AK-47.
// Three outfits: 0 beret and plate vest, 1 head wrap and cartridge belts, 2 bare head and chest rig. The shape of each outfit is built once and shared by everyone who wears it. The AK-47 comes from ak47.js.
// light: how bright they are, so they can be spotted in dark rooms. hip: height of the hips. The other values are lengths in metres. gunAt: where the rifle is, seen from between the shoulders
const PERSON = { light: 1.45, hip: 0.88, thigh: 0.43, shoulder: 0.5, upper: 0.285, fore: 0.255, gunAt: [-0.1, 0.07, 0.44], shapes: [],
  carry: { grip: [-0.12, -0.18, 0.28], turn: [0.3, 0.85, 0.1] } };      // running: where the right hand is, seen from between the shoulders, and how the rifle is turned (down, to their left, rolled)
PERSON.calm = [{ grip: [-0.13, -0.27, 0.2], turn: [0.62, 0.8, 0.15] }, { grip: [-0.15, -0.3, 0.19], turn: [0.95, 0.35, 0.05] }];      // relaxed, two ways: across the belly, or hanging lower. Everybody is somewhere in between
// The skeleton, in this order. The "half" bones sit in a joint and turn half as far as the joint itself: they keep elbows, knees and shoulders round.
const BONE = { hips: 0, torso: 1, head: 2, arm: k => 3 + k * 4, leg: k => 11 + k * 4, foot: k => 19 + k, hand: k => 21 + k };      // each arm: half, upper, half, lower. each leg the same. k: 0 = right, 1 = left

function makePerson(group, art, outfit, tone) {
  const V = (...a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), Z = V(0, 0, 1);
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const half = (parent, turn, place, rest) => { const g = joint(parent, 0, 0, 0), back = rest.clone().invert(), q = Q(), none = Q(); g.updateMatrix = function () { place(g.position); turn(q).multiply(back); g.quaternion.copy(none).slerp(q, 0.5); THREE.Object3D.prototype.updateMatrix.call(g); }; return g; };
  const hips = joint(group, 0, PERSON.hip, 0), torso = joint(hips, 0, 0, 0), head = joint(torso, 0, 0.57, 0), arms = joint(torso, 0, PERSON.shoulder, 0), bones = [hips, torso, head];

  // --- arms, bent so the hands really hold the rifle. The skin is modelled with the elbows half bent, halfway between holding and letting go ---
  const G = PERSON.gunAt, onGun = (x, y, z) => V(G[0] + x, G[1] + y, G[2] + z);
  function arm(side, z, wrist, pole) {
    const at = V(side * 0.178, -0.035, z), g = joint(arms, at.x, at.y, at.z), up = joint(g, 0, 0, 0), fore = joint(up, 0, 0, PERSON.upper), w = wrist.clone().sub(at), a = PERSON.upper, b = PERSON.fore, L = Math.min(w.length(), a + b - 0.004), dir = w.clone().normalize(), along = (a * a - b * b + L * L) / (2 * L), high = Math.sqrt(Math.max(0, a * a - along * along)), P = pole.clone(), out = P.sub(dir.clone().multiplyScalar(P.dot(dir))).normalize(), elbow = dir.clone().multiplyScalar(along).add(out.multiplyScalar(high));
    const q = Q().setFromUnitVectors(Z, elbow.clone().normalize()), f = Q().setFromUnitVectors(Z, dir.clone().multiplyScalar(L).sub(elbow).applyQuaternion(q.clone().invert()).normalize()), looseFore = Q().setFromAxisAngle(V(1, 0, 0), -0.25), rest = Q().slerpQuaternions(looseFore, f, 0.5);
    const hold = new THREE.Matrix4().compose(at, q, V(1, 1, 1)).multiply(new THREE.Matrix4().compose(V(0, 0, a), f, V(1, 1, 1)));      // the lower arm while holding the rifle, seen from `arms`
    const shoulder = half(torso, o => o.copy(arms.quaternion).multiply(g.quaternion).multiply(up.quaternion), p => p.copy(g.position).applyQuaternion(arms.quaternion).add(arms.position), q), bend = half(up, o => o.copy(fore.quaternion), p => p.copy(fore.position), rest);
    up.quaternion.copy(q); fore.quaternion.copy(rest); bones.push(shoulder, up, bend, fore); return { g, up, fore, side, hold, held: [q, f], loose: [Q(), looseFore], hand: joint(fore, 0, 0, b), at, wrist, pole, grip: q.clone().multiply(f), limp: Q().slerp(Q().setFromUnitVectors(V(...(side < 0 ? [0, -0.384, 0.923] : [-0.8, 0.1, 0.59])).normalize().applyQuaternion(q.clone().multiply(f).invert()), Z), 0.85) };      // limp: the hand almost in line with the lower arm
  }
  const limbs = [arm(-1, 0, onGun(-0.032, -0.082, -0.238), V(-0.75, -1, -0.25)), arm(1, 0.05, onGun(0.045, -0.078, 0.045), V(0.5, -1, 0))];
  const legs = [-1, 1].map(s => {
    const thigh = joint(hips, s * 0.088, 0, 0), shin = joint(thigh, 0, -PERSON.thigh, 0), top = half(hips, o => o.copy(thigh.quaternion), p => p.copy(thigh.position), Q()), knee = half(thigh, o => o.copy(shin.quaternion), p => p.copy(shin.position), Q()); bones.push(top, thigh, knee, shin); return { thigh, shin, foot: joint(shin, 0, -(PERSON.hip - PERSON.thigh - 0.09), 0) };
  }); bones.push(...legs.map(l => l.foot), ...limbs.map(l => l.hand));
  const rifle = joint(arms, ...G); let count = makeAK47(rifle, art); const shapes = [...rifle.children];

  // the pose the skin was modelled in
  group.updateWorldMatrix(true, true); const start = group.matrixWorld.clone().invert(), rest = bones.map(b => start.clone().multiply(b.matrixWorld)), skeleton = new THREE.Skeleton(bones, rest.map(m => m.clone().invert()));
  const skin = PERSON.shapes[outfit] ??= shapePerson(outfit, limbs, rest);
  for (const { name, geometry } of skin) {
    const m = new THREE.SkinnedMesh(geometry, art.mat(name.replace('*', tone), true, true)); m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; group.add(m); shapes.push(m); count += geometry.index.count / 3;
  }
  if (typeof shadowOnly === 'function') {      // in the game, not in the model viewer: their shadows are drawn with one shape for the body and one for the rifle, see js/speed.js
    for (const m of shapes) { m.castShadow = false; m.userData.full = m.geometry; }
    const join = (parts, skinned) => { const g = joinShapes(LIGHT ? parts.map(p => ({ geometry: farShape(p.geometry) })) : parts, skinned); if (skinned) g.boundingSphere = parts[0].geometry.boundingSphere; return g; };
    const body = new THREE.SkinnedMesh(skin.shadow ??= join(skin, true), shadowMaterial()); body.bind(skeleton, new THREE.Matrix4()); group.add(shadowOnly(body)); rifle.add(shadowOnly(new THREE.Mesh(AK47.shadow ??= join(ak47Parts()), shadowMaterial())));
  }
  for (const l of limbs) l.fore.quaternion.copy(l.held[1]);
  // Moves the rifle from aiming (k = 0) to in front of the chest (k = 1), and the arms along with it, so both hands keep holding it. swing: [to the side, up, rolled]
  const g0 = limbs[0].wrist, g1 = V(...PERSON.carry.grip), R = Q(), E = new THREE.Euler(0, 0, 0, 'YXZ'), at = V(), w = V(), out = V(), elbow = V(), q = Q(), f = Q(); let moved = false;
  function carry(k, swing = [0, 0, 0], { grip, turn } = PERSON.carry) {
    if (!k) { if (moved) { rifle.position.set(...G); rifle.quaternion.identity(); for (const l of limbs) { l.up.quaternion.copy(l.held[0]); l.fore.quaternion.copy(l.held[1]); l.hand.quaternion.identity(); } } moved = false; return; }
    moved = true; const [x, y, z] = turn, a = PERSON.upper, b = PERSON.fore; R.setFromEuler(E.set(x * k, y * k, (z + swing[2]) * k)); at.copy(g0).lerp(g1.set(...grip), k); at.x += swing[0] * k; at.y += swing[1] * k;
    rifle.position.set(...G).sub(g0).applyQuaternion(R).add(at); rifle.quaternion.copy(R);
    for (const l of limbs) {      // two bones from the shoulder to the wrist, like arm() above
      w.copy(l.wrist).sub(g0).applyQuaternion(R).add(at).sub(l.at); const L = Math.min(w.length(), a + b - 0.004); w.normalize(); const far = (a * a - b * b + L * L) / (2 * L);
      out.copy(l.pole).addScaledVector(w, -l.pole.dot(w)).normalize(); elbow.copy(w).multiplyScalar(far).addScaledVector(out, Math.sqrt(Math.max(0, a * a - far * far)));
      q.setFromUnitVectors(Z, out.copy(elbow).normalize()); l.up.quaternion.copy(q); f.setFromUnitVectors(Z, w.multiplyScalar(L).sub(elbow).applyQuaternion(l.g.quaternion.copy(q).invert()).normalize()); l.g.quaternion.identity(); l.fore.quaternion.copy(f);
      l.hand.quaternion.copy(q.multiply(f).invert()).multiply(R).multiply(l.grip);      // the wrist bends, so the hand stays on the rifle
    }
  }
  const palms = shapes.find(m => m.geometry.userData.open); if (typeof LIGHT !== 'undefined' && LIGHT) farShape(palms.geometry.userData.open);
  return { carry, palms: { mesh: palms, held: palms.geometry, open: palms.geometry.userData.open }, hips, torso, head, arms, legs, armL: limbs[0].g, armR: limbs[1].g, limbs, rifle, shapes, triangles: count };
}

// Tools to model a body as one skin over a skeleton, used here and in soldier.js. light: how bright it is
function skinTools(light) {
  const V = (...a) => new THREE.Vector3(...a), heap = {}, clamp = v => Math.max(0, Math.min(1, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, hill = (d, w) => Math.exp(-((d / w) ** 2)), TAU = Math.PI * 2, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), both = f => { f(-1, 0); f(1, 1); };
  const tool = { T: new THREE.Matrix4(), W: () => [[1, 1]] };      // T: moves everything that is built next. W(point): which bones move it, [[bone, share], ...]
  const bag = m => heap[m] ??= { p: [], u: [], c: [], i: [], b: [], w: [], n: [] };
  // a net of (a + 1) x (b + 1) points. f(u, v) gives { p, uv, s: shade, w: bones }. Closed at the ends with cap0, cap1. The outside is found from the volume, and the light is smooth
  function net(m, a, b, f, o = {}) {
    const h = bag(m), k0 = h.p.length / 3, tris = [], pts = [], put = q => { const p = q.p.clone().applyMatrix4(tool.T), w = (q.w || tool.W(p)).filter(e => e[1] > 0.001).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = w.reduce((s, e) => s + e[1], 0); pts.push(p); h.p.push(p.x, p.y, p.z); h.u.push(...q.uv); const s = (q.s ?? 1) * light; h.c.push(s, s, s); for (let i = 0; i < 4; i++) { h.b.push(w[i] ? w[i][0] : 0); h.w.push(w[i] ? w[i][1] / sum : 0); } return pts.length - 1; };
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) put(f(i / a, j / b, i, j));
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i, r = q + a + 1; (i + j) % 2 ? tris.push([q, q + 1, r + 1], [q, r + 1, r]) : tris.push([q, q + 1, r], [q + 1, r + 1, r]); }
    for (const [on, j] of [[o.cap0, 0], [o.cap1, b]]) if (on) { const c = V(); let uv = [0, 0], w = {}; for (let i = 0; i < a; i++) { const q = f(i / a, j / b, i, j); c.addScaledVector(q.p, 1 / a); uv = uv.map((x, k) => x + q.uv[k] / a); for (const [x, y] of q.w || tool.W(q.p.clone().applyMatrix4(tool.T))) w[x] = (w[x] || 0) + y; } const mid = put({ p: c, uv, s: on === true ? 0.9 : on, w: Object.entries(w).map(([x, y]) => [+x, y]) }), q = j * (a + 1); for (let i = 0; i < a; i++) tris.push(j ? [q + i, q + i + 1, mid] : [q + i + 1, q + i, mid]); }
    const mid = pts.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / pts.length), A = V(), B = V(), C = V(); let volume = 0; for (const [x, y, z] of tris) volume += A.copy(pts[x]).sub(mid).dot(B.copy(pts[y]).sub(mid).cross(C.copy(pts[z]).sub(mid)));
    const flip = (volume < 0) !== !!o.inside, key = p => Math.round(p.x * 2e4) + ',' + Math.round(p.y * 2e4) + ',' + Math.round(p.z * 2e4), sums = {}, keys = pts.map(key);
    for (const t of tris) { const [x, y, z] = flip ? [t[0], t[2], t[1]] : t, n = B.copy(pts[y]).sub(pts[x]).cross(C.copy(pts[z]).sub(pts[x])); if (n.lengthSq() < 1e-16) continue; h.i.push(k0 + x, k0 + y, k0 + z); for (const q of new Set([keys[x], keys[y], keys[z]])) (sums[q] ??= V()).add(n); }
    for (const q of keys) { const n = (sums[q] || V(0, 1, 0)).clone().normalize(); h.n.push(n.x, n.y, n.z); }
  }
  // smooth values between rows of numbers, the first one is the position; never bulging far past them
  const between3 = R => t => { let i = 0; while (i < R.length - 2 && R[i + 1][0] < t) i++; const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)], k = clamp((t - b[0]) / (c[0] - b[0])); return b.map((v, q) => { if (!q) return t; v ??= 0; const A = a[q] ?? 0, C = c[q] ?? 0, D = d[q] ?? 0, m = 0.5 * (2 * v + (C - A) * k + (2 * A - 5 * v + 4 * C - D) * k * k + (3 * v - A - 3 * C + D) * k * k * k), lo = Math.min(v, C), hi = Math.max(v, C), e = (hi - lo) * 0.12; return Math.max(lo - e, Math.min(hi + e, m)); }); };
  const pow = (v, p) => Math.sign(v) * Math.abs(v) ** p, steps = (R, k) => R.slice(1).flatMap((r, i) => Array.from({ length: k }, (_, j) => R[i][0] + (r[0] - R[i][0]) * j / k)).concat(R[R.length - 1][0]);
  // a standing form. rows: [height, half width, half depth, shift x, shift z, shade], n: corners around. o: sub extra rows, square (1 = round, smaller = boxier), push(angle, height) moves the surface out, shape(point, angle, height), fit: one picture around the whole form, seam: where the picture meets itself
  function column(m, rows, n, o = {}) {
    rows = rows.map(r => [r[0], r[1], r[2], r[3] ?? 0, r[4] ?? 0, r[5] ?? 1]); const at = between3(rows), ys = o.ys || steps(rows, o.sub ?? 2), sq = o.square ?? 1, round = TAU * Math.max(...rows.map(r => (r[1] + r[2]) / 2)), y0 = ys[0], span = ys[ys.length - 1] - y0;
    net(m, n, ys.length - 1, (u, v, i, j) => { const y = ys[j], [, w, d, x, z, s] = at(y), a = (u - 0.5) * TAU + (o.turn || 0), out = o.push ? o.push(a, y) : 0, p = V(pow(Math.sin(a), sq) * (w + out) + x, y, pow(Math.cos(a), sq) * (d + out) + z); if (o.shape) o.shape(p, a, y); return { p, uv: o.fit ? [u, (y - y0) / span] : [u * round + (o.off || 0), y], s: s * (o.tone ? o.tone(a, y) : 1) }; }, o);
  }
  // a form along a line of points. rows: [metres along, half width, half depth, shade]. path from `route`
  function route(points, round = 0.045, start) {
    const line = []; points.forEach((p, i) => { const a = points[i - 1], b = points[i + 1]; if (!a || !b) return line.push(p.clone()); const r = Math.min(round, p.distanceTo(a) * 0.45, p.distanceTo(b) * 0.45), A = p.clone().add(a.clone().sub(p).setLength(r)), B = p.clone().add(b.clone().sub(p).setLength(r)); for (let k = 0; k <= 6; k++) { const t = k / 6; line.push(A.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(B, t * t)); } });
    const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + line[i].distanceTo(line[i - 1])); const dir = line.map((_, i) => line[Math.min(line.length - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize());
    let side = (start || (Math.abs(dir[0].y) < 0.9 ? Y : X)).clone(); const sides = dir.map(d => side = side.clone().addScaledVector(d, -side.dot(d)).normalize());
    const at = s => { let i = 0; while (i < line.length - 2 && far[i + 1] < s) i++; const k = (s - far[i]) / (far[i + 1] - far[i]), d = dir[i].clone().lerp(dir[i + 1], clamp(k)).normalize(), x = sides[i].clone().lerp(sides[i + 1], clamp(k)); x.addScaledVector(d, -x.dot(d)).normalize(); return { p: line[i].clone().addScaledVector(line[i + 1].clone().sub(line[i]), k), d, x, y: d.clone().cross(x) }; };
    const near = p => { let best = 9, s = 0; line.forEach((q, i) => { const d = q.distanceTo(p); if (d < best) { best = d; s = far[i]; } }); return s; }; return { at, length: far[far.length - 1], near };
  }
  function along(m, path, rows, n, o = {}) {
    rows = rows.map(r => [r[0], r[1], r[2] ?? r[1], r[3] ?? 1]); const at = between3(rows), ss = o.ss || steps(rows, o.sub ?? 2), sq = o.square ?? 1, round = TAU * Math.max(...rows.map(r => (r[1] + r[2]) / 2));
    net(m, n, ss.length - 1, (u, v, i, j) => { const s = ss[j], [, w, d, k] = at(s), f = path.at(s), a = (u - 0.5) * TAU + (o.turn || 0), out = o.push ? o.push(a, s) : 0; return { p: f.p.addScaledVector(f.x, pow(Math.sin(a), sq) * (w + out)).addScaledVector(f.y, pow(Math.cos(a), sq) * (d + out)), uv: [u * round + (o.off || 0), s], s: k, w: o.w && o.w(s) }; }, o);
  }
  // a pouch or other box with soft corners, half sizes w, h, d, turned around the vertical axis so its back faces the body
  function pouch(m, x, y, z, w, h, d, turn = 0, o = {}) {
    const c = Math.min(0.012, w * 0.35, d * 0.45), ring = [[-w, -d + c], [-w, d - c], [-w + c, d], [w - c, d], [w, d - c], [w, -d + c], [w - c, -d], [-w + c, -d]], C = Math.cos(turn), S = Math.sin(turn), e = Math.min(c, h * 0.3), puff = o.puff ?? 0.004, rows = [[-h, 0.86, 0.75], [-h + e, 1, 0.92], [0, 1, 1], [h - e, 1, 1.02], [h, 0.88, 1.12]];
    net(m, 8, 4, (u, v, i, j) => { const [a, b] = ring[(i + 6) % 8], [q, k, s] = rows[j], bulge = j === 2 && b > 0 ? puff : 0, px = a * k, pz = b * k + bulge; return { p: V(x + px * C + pz * S, y + q, z - px * S + pz * C), uv: [(i / 8) * (w + d) * 4, q], s: s * (o.shade ?? 1) }; }, { cap0: 0.6, cap1: 1.1 });
  }
  const chain = (s, list) => { let last = list[0][2][0]; for (const [at, r, [a, m, b]] of list) { if (s <= at - r) return [[last, 1]]; if (s < at) { const k = ease((s - at + r) / r); return [[a, 1 - k], [m, k]]; } if (s < at + r) { const k = ease((s - at) / r); return [[m, 1 - k], [b, k]]; } last = b; } return [[last, 1]]; };
  // creases in cloth: strongest near the joints. k: how close together
  const creases = (size, k, joints, wide = 0.09) => (a, s) => { const near = Math.min(1, 0.3 + joints.reduce((q, j) => q + hill(s - j, wide), 0)); return size * near * (Math.sin(s * k + 1.8 * Math.sin(a * 2 + s * 7)) * 0.55 + Math.sin(s * k * 0.47 - a * 3) * 0.45); };

  const band = (m, pts, w, d, s = 1) => { const R = route(pts, 0.04, X), N = Math.max(2, Math.round(R.length / 0.05)); along(m, R, [[0, w, d, s], [R.length, w, d, s]], 6, { square: 0.5, ss: Array.from({ length: N + 1 }, (_, i) => R.length * i / N), cap0: true, cap1: true }); };
  const finish = () => Object.entries(heap).map(([name, h]) => { const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', h.p, 3], ['normal', h.n, 3], ['uv', h.u, 2], ['color', h.c, 3], ['skinWeight', h.w, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(h.b, 4)); g.setIndex(h.i); g.boundingSphere = new THREE.Sphere(V(0, 0.9, 0.1), 1.4); return { name, geometry: g }; });
  return Object.assign(tool, { bag, V, clamp, ease, hill, TAU, X, Y, Z, both, net, between3, pow, column, route, along, pouch, band, chain, creases, finish });
}

// The form of a head, also used in operator.js. Heights from the base of the skull; the face looks to +z. turned: spreads the points, more of them in the face
function headForm({ V, clamp, hill, TAU, between3, pow }) {
  const skull = between3([[0.014, 0.03, 0.034, 0, 0.012, 0.6], [0.026, 0.047, 0.06, 0, 0.019, 0.75], [0.04, 0.054, 0.075, 0, 0.013, 0.85], [0.06, 0.06, 0.084, 0, 0.007, 0.92], [0.085, 0.066, 0.09, 0, 0.003, 0.96], [0.115, 0.0705, 0.0945, 0, 0, 1], [0.15, 0.073, 0.0965, 0, -0.002, 1], [0.185, 0.0745, 0.0975, 0, -0.004, 1.02], [0.215, 0.071, 0.092, 0, -0.006, 1.05], [0.24, 0.058, 0.077, 0, -0.009, 1.08], [0.257, 0.038, 0.052, 0, -0.012, 1.1], [0.267, 0.012, 0.017, 0, -0.014, 1.1]]), turned = u => { const a = (u - 0.5) * TAU; return a - 0.6 * Math.sin(a); };
  const features = (x, y) => { const s = Math.abs(x), n = clamp((y - 0.104) / 0.05), bridge = y < 0.104 ? 0.0225 * hill(y - 0.104, 0.0058) : 0.0225 - 0.017 * n ** 0.8;
    return bridge * hill(x, 0.0078 + 0.0035 * (1 - n)) * (y > 0.154 ? hill(y - 0.154, 0.012) : 1) + 0.0075 * hill(s - 0.0125, 0.0055) * hill(y - 0.103, 0.0062)      // nose and nostrils
      + 0.0062 * hill(y - 0.1635, 0.0075) * hill(s - 0.027, 0.024) - 0.0095 * hill(s - 0.031, 0.0135) * hill(y - 0.147, 0.0105) + 0.0058 * hill(s - 0.031, 0.0095) * hill(y - 0.1455, 0.0058)      // brow, eye sockets, eyeballs under the lids
      + 0.005 * hill(s - 0.048, 0.013) * hill(y - 0.121, 0.012) - 0.0035 * hill(s - 0.05, 0.012) * hill(y - 0.08, 0.016) + 0.006 * hill(x, 0.026) * hill(y - 0.073, 0.017)      // cheekbones, hollow cheeks, around the mouth
      + 0.0036 * hill(x, 0.017) * hill(y - 0.0775, 0.0042) + 0.004 * hill(x, 0.0145) * hill(y - 0.0655, 0.0042) - 0.0042 * hill(x, 0.021) * hill(y - 0.0715, 0.0026) - 0.003 * hill(x, 0.017) * hill(y - 0.056, 0.005) + 0.0085 * hill(x, 0.018) * hill(y - 0.041, 0.011); };      // lips, chin
  const skullAt = (a, y, off = 0) => { const [, w, d, x, z, s] = skull(y), p = V(pow(Math.sin(a), 0.94) * (w + off) + x, y, pow(Math.cos(a), 0.94) * (d + off) + z); if (Math.cos(a) > 0) p.z += features(p.x, y) * clamp(Math.cos(a) * 3); p.x *= 1 - 0.05 * hill(y - 0.165, 0.02) * clamp(Math.cos(a) * 1.6); return { p, s }; };
  return { skull, turned, skullAt };
}

// The skin of one outfit: a list of { name: texture, geometry }. A * in the name becomes the skin tone. rest: where each bone is in the modelling pose
function shapePerson(outfit, limbs, rest) {
  const tool = skinTools(PERSON.light), { V, clamp, ease, hill, TAU, X, Y, Z, both, net, between3, pow, column, route, along, pouch, band, chain, creases, finish } = tool;

  // which cloth goes where
  const O = outfit, shirt = ['foeCamo', 'foeShirt', 'foeOlive'][O], trousers = ['foeCamo', 'foeCamoDark', 'foeTrousers'][O], skin = 'foeSkin*', hand = O === 1 ? 'foeLeather' : skin, hip = PERSON.hip;
  const bodyW = p => { const k = ease((p.y - hip + 0.03) / 0.21); return [[BONE.hips, 1 - k], [BONE.torso, k]]; };

  // --- body: from the hem of the shirt to the neck. Heights are measured from the hips ---
  const trunk = [[-0.09, 0.166, 0.118, 0, -0.008, 0.6], [-0.03, 0.17, 0.12, 0, -0.006, 0.85], [0.06, 0.158, 0.112, 0, 0, 0.8], [0.15, 0.156, 0.108, 0, 0.002, 0.9], [0.26, 0.172, 0.118, 0, 0.004, 0.95], [0.36, 0.184, 0.124, 0, 0.004, 1], [0.44, 0.18, 0.114, 0, -0.004, 1.05], [0.5, 0.15, 0.092, 0, -0.012, 1.05], [0.545, 0.098, 0.07, 0, -0.014, 0.95], [0.58, 0.064, 0.06, 0, -0.01, 0.7]], trunkAt = between3(trunk), SQ = 0.86;
  const skinAt = (a, y, off = 0) => { const [, w, d, x, z] = trunkAt(y); return V(pow(Math.sin(a), SQ) * (w + off) + x, y, pow(Math.cos(a), SQ) * (d + off) + z); }, inTrunk = p => { const [, w, d, x, z] = trunkAt(Math.max(-0.09, Math.min(0.58, p.y))); return p.y < 0.575 && Math.abs((p.x - x) / w) ** (2 / SQ) + Math.abs((p.z - z) / d) ** (2 / SQ) < 1; };
  tool.T = new THREE.Matrix4().makeTranslation(0, hip, 0); tool.W = bodyW;
  const wrinkle = creases(0.0045, 52, [0.08, 0.46], 0.1); column(shirt, trunk, O ? 20 : 16, { square: SQ, sub: 1, ys: O ? [0, 0.04, 0.08, 0.12, 0.16, 0.21, 0.26, 0.31, 0.36, 0.4, 0.44, 0.48, 0.51, 0.545, 0.58] : [0, 0.06, 0.3, 0.4, 0.44, 0.48, 0.51, 0.545, 0.58], push: (a, y) => wrinkle(a, y) + 0.004 * hill(y + 0.07, 0.03) * Math.sin(a * 5) });
  column(trousers, [[-0.15, 0.075, 0.07, 0, -0.008, 0.5], [-0.12, 0.13, 0.1, 0, -0.008, 0.6], [-0.07, 0.164, 0.117, 0, -0.008, 0.7], [0.03, 0.168, 0.12, 0, -0.004, 0.85]], 16, { square: 0.88, sub: 1, cap0: 0.5 });      // the seat, so nothing opens up between the legs
  column('foeLeather', [[0.012, 0.166, 0.118, 0, -0.002, 0.9], [0.018, 0.172, 0.124, 0, -0.002, 1.1], [0.05, 0.169, 0.121, 0, 0, 1.1], [0.056, 0.162, 0.115, 0, 0, 0.9]], 18, { square: SQ, sub: 1 }); pouch('foeSteel', 0, 0.034, 0.122, 0.022, 0.019, 0.005, 0, { puff: 0 });
  if (O !== 1) column(shirt, [[0.535, 0.092, 0.076, 0, -0.012, 0.8], [0.575, 0.074, 0.072, 0, -0.008, 1.05], [0.605, 0.077, 0.078, 0, -0.004, 1.1], [0.598, 0.068, 0.068, 0, -0.005, 0.6]], 16, { sub: 1 });      // collar
  const onBody = (m, a, y, w, h, d, o = {}) => { const p = skinAt(a, y, (o.off || 0) + d * 0.8); pouch(m, p.x, y, p.z, w, h, d, Math.atan2(Math.sin(a) / 0.17, Math.cos(a) / 0.115) * 0.92, o); }, flap = (a, y, w, h, d, o = {}) => { onBody('foePouch', a, y, w, h, d, o); onBody('foePouch', a, y + h * 0.62, w * 1.05, h * 0.4, d * 1.05, { off: (o.off || 0) + 0.004, shade: 1.14, puff: 0.002 }); };

  if (O === 0) {      // plate vest with stitched bands, flasks, pouches, a knife and a radio
    const vest = [[0.035, 0.172, 0.13, 0, 0, 0.6], [0.045, 0.184, 0.143, 0, 0, 0.9], [0.15, 0.186, 0.145, 0, 0.002, 0.95], [0.27, 0.197, 0.151, 0, 0.004, 1], [0.38, 0.2, 0.148, 0, 0.003, 1.05], [0.445, 0.186, 0.134, 0, 0, 1.05], [0.475, 0.165, 0.118, 0, -0.003, 0.9], [0.478, 0.145, 0.1, 0, -0.005, 0.6]];
    column('foeVest', vest, 20, { square: 0.8, sub: 2, fit: true, push: (a, y) => (y > 0.07 && y < 0.36 ? 0.0045 * ((y * 21) % 1 > 0.22 ? 1 : 0) : 0) + 0.002 * Math.sin(a * 4 + y * 30), shape: (p, a, y) => { const arm = hill(Math.abs(p.x) - 0.19, 0.045) * ease((y - 0.33) / 0.12); p.x *= 1 - arm * 0.16; } });
    both(s => band('foeVest', [V(s * 0.098, 0.4, 0.148), V(s * 0.098, 0.485, 0.106), V(s * 0.096, 0.528, 0.02), V(s * 0.096, 0.516, -0.055), V(s * 0.1, 0.47, -0.118), V(s * 0.098, 0.4, -0.146)], 0.031, 0.011, 1.05));
    for (const a of [-0.5, -0.02, 0.46]) flap(a, 0.135, 0.036, 0.07, 0.021, { off: 0.032 }); onBody('foePouch', 0, 0.315, 0.085, 0.045, 0.008, { off: 0.03, shade: 1.08 });
    for (const a of [-1.28, -1.62]) { const p = skinAt(a, 0.17, 0.058); column('foeFlask', [[0.105, 0.025, 0.025, p.x, p.z, 0.8], [0.115, 0.028, 0.028, p.x, p.z, 1], [0.215, 0.028, 0.028, p.x, p.z, 1], [0.225, 0.024, 0.024, p.x, p.z, 1.1], [0.236, 0.01, 0.01, p.x, p.z, 0.9]], 9, { sub: 1, cap0: true, cap1: true }); }      // two flasks at the right side
    onBody('foePouch', Math.PI, 0.27, 0.085, 0.115, 0.034, { off: 0.03, shade: 0.9 }); onBody('foePouch', Math.PI, 0.115, 0.07, 0.04, 0.028, { off: 0.03 }); flap(1.6, 0.13, 0.04, 0.062, 0.022, { off: 0.026 });
    onBody('foeSteel', 2.35, 0.4, 0.026, 0.05, 0.015, { off: 0.026, puff: 0, shade: 0.6 }); { const p = skinAt(2.35, 0.45, 0.05); column('foeSteel', [[0.44, 0.004, 0.004, p.x, p.z, 0.5], [0.6, 0.0028, 0.0028, p.x + 0.004, p.z - 0.012, 0.6]], 5, { sub: 1, cap1: true }); }      // radio with aerial
    { const a = V(-0.052, 0.2, 0.186), b = V(-0.012, 0.29, 0.186), at = k => a.clone().lerp(b, k); band('foeLeather', [at(-0.35), at(0.25), at(0.5)], 0.013, 0.007, 1.2); band('foeSteel', [at(0.5), at(0.62)], 0.019, 0.006, 1.2); band('foePouch', [at(0.6), at(0.8), at(1.1)], 0.009, 0.009, 0.7); }      // knife
  } else if (O === 1) {      // cartridge belts: two across the chest and one around the waist
    const loop = (C, tilt, N, off, from = 0) => { const L = V(Math.sin(tilt), Math.cos(tilt), 0); return Array.from({ length: N + 1 }, (_, i) => { const f = i / N * TAU + from, d = Z.clone().multiplyScalar(Math.cos(f)).addScaledVector(L, Math.sin(f)); let lo = 0, hi = 0.4; for (let k = 0; k < 16; k++) { const mid = (lo + hi) / 2; inTrunk(C.clone().addScaledVector(d, mid)) ? lo = mid : hi = mid; } return C.clone().addScaledVector(d, lo + off); }); };
    const belt = (C, tilt, N, off) => {
      const pts = loop(C, tilt, N, off), wide = V(Math.cos(tilt), -Math.sin(tilt), 0), out = pts.map((p, i) => { const t = pts[(i + 1) % N].clone().sub(pts[(i - 1 + N) % N]).normalize(), o = t.cross(wide).normalize(); return o.dot(p.clone().sub(C)) < 0 ? o.negate() : o; });
      net('foeLeather', 3, N, (u, v, i, j) => { const q = j % N, [a, b] = [[-0.022, -0.002], [-0.022, 0.006], [0.022, 0.006], [0.022, -0.002]][i]; return { p: pts[q].clone().addScaledVector(wide, a).addScaledVector(out[q], b - 0.002), uv: [a + b, j * 0.03], s: 0.8 }; });
      pts.slice(0, N).forEach((p, i) => { if (p.y > 0.505 && Math.abs(p.z) < 0.05 || tilt < 1 && p.y < 0.13) return; const o = out[i], c = p.clone().addScaledVector(o, 0.0085), path = { at: s => ({ p: c.clone().addScaledVector(wide, s), d: wide, x: o, y: wide.clone().cross(o) }) }; along('foeBrass', path, [[-0.032, 0.0068, 0.0068, 0.75], [0.013, 0.0066, 0.0066, 1.05], [0.036, 0.0014, 0.0014, 0.7]], 4, { sub: 1 }); });
    };
    belt(V(0, 0.31, 0), 0.5, 38, 0.006); belt(V(0, 0.3, 0), -0.52, 38, 0.017); belt(V(0, 0.105, 0), Math.PI / 2, 40, 0.008);
    flap(-1.5, 0.01, 0.045, 0.06, 0.024, { off: 0.012 }); flap(1.75, 0.0, 0.04, 0.055, 0.024, { off: 0.012 }); onBody('foePouch', 2.6, 0.01, 0.05, 0.05, 0.024, { off: 0.01 });
  } else {      // chest rig with four magazines, straps, a canteen and a bandage on the shoulder strap
    column('foePouch', [[0.135, 0.158, 0.112, 0, 0.002, 0.7], [0.142, 0.17, 0.124, 0, 0.002, 1], [0.27, 0.184, 0.133, 0, 0.004, 1.05], [0.277, 0.172, 0.12, 0, 0.004, 0.8]], 18, { square: SQ, sub: 1 });
    for (const a of [-0.82, -0.29, 0.25, 0.78]) { flap(a, 0.215, 0.037, 0.078, 0.02, { off: 0.016 }); } flap(1.55, 0.2, 0.034, 0.05, 0.02, { off: 0.014 }); flap(-1.55, 0.2, 0.034, 0.05, 0.02, { off: 0.014 });
    both(s => { band('foeLeather', [V(s * 0.115, 0.27, 0.132), V(s * 0.112, 0.4, 0.126), V(s * 0.105, 0.492, 0.09), V(s * 0.1, 0.538, 0.005), V(s * 0.09, 0.51, -0.085), V(s * 0.03, 0.4, -0.13), V(s * -0.08, 0.24, -0.12)], 0.019, 0.005); band('foeSteel', [V(s * 0.114, 0.33, 0.136), V(s * 0.113, 0.362, 0.135)], 0.023, 0.005, 1.1); });
    { const p = skinAt(-1.75, 0.0, 0.045); column('foeFlask', [[-0.09, 0.036, 0.022, p.x, p.z, 0.7], [-0.075, 0.046, 0.03, p.x, p.z, 0.95], [0.02, 0.047, 0.031, p.x, p.z, 1], [0.045, 0.032, 0.022, p.x, p.z, 1.05], [0.055, 0.014, 0.013, p.x, p.z, 0.8], [0.075, 0.014, 0.013, p.x, p.z, 0.7]], 12, { square: 0.85, sub: 1, cap0: true, cap1: true }); }
    tool.W = p => { const k = ease((hip - 0.01 - p.y) / 0.1) * 0.8, l = ease(p.x / 0.1 + 0.5); return k ? [[BONE.hips, 1 - k], [BONE.leg(0), k * (1 - l)], [BONE.leg(1), k * l]] : bodyW(p); };
    column('foeOlive', [[0.05, 0.171, 0.122, 0, -0.001, 0.75], [0.03, 0.178, 0.129, 0, -0.002, 1], [-0.06, 0.19, 0.138, 0, -0.006, 0.9], [-0.115, 0.199, 0.148, 0, -0.006, 0.8], [-0.118, 0.185, 0.134, 0, -0.006, 0.5]].reverse(), 20, { square: SQ, sub: 1, push: (a, y) => 0.004 * Math.sin(a * 6 + 1) * clamp(-y * 9) }); tool.W = bodyW;      // the jacket hangs over the belt
    both(s => pouch('foeOlive', s * 0.095, 0.375, 0.121, 0.042, 0.045, 0.006, s * 0.3, { shade: 1.05 }));
  }

  const spare = skinTools(PERSON.light), openAt = [], BENDS = [0.14, 0.24, 0.16];      // the same hands again, but open: for the dead, see js/bodies.js
  // --- sleeves and arms: one tube from inside the shoulder to the wrist ---
  limbs.forEach(({ side, hold }, k) => {
    const b = BONE.arm(k), at = i => V().setFromMatrixPosition(rest[b + i]), S = at(1), E = at(3), H = V(0, 0, PERSON.fore).applyMatrix4(rest[b + 3]), path = route([V(side * 0.06, S.y + 0.004, S.z * 0.6 - 0.006), S, E, H.clone().add(H.clone().sub(E).setLength(0.03))], 0.06), s1 = path.near(S), s2 = path.near(E), end = path.length - 0.03, joints = [[s1, 0.085, [BONE.torso, b, b + 1]], [s2, 0.06, [b + 1, b + 2, b + 3]]], w = s => chain(s, joints), fold = creases(0.0055, 85, [s1 + 0.02, s2], 0.07);
    tool.T = new THREE.Matrix4(); const cuff = O === 2 ? end - 0.03 : s2 + 0.06;
    along(shirt, path, [[0, 0.05, 0.05, 0.8], [s1 - 0.05, 0.068, 0.062, 1], [s1 + 0.01, 0.07, 0.066, 1.05], [s1 + 0.08, 0.064, 0.062, 1], [s2 - 0.09, 0.056, 0.055, 0.95], [s2, 0.055, 0.055, 0.95], ...(O === 2 ? [[s2 + 0.08, 0.05, 0.048, 1], [cuff - 0.03, 0.041, 0.039, 0.95], [cuff, 0.036, 0.034, 0.9]] : [[cuff - 0.02, 0.054, 0.053, 0.95], [cuff, 0.053, 0.052, 0.8]])], 12, { sub: 2, push: fold, w, cap0: true });
    if (O === 2) along(shirt, path, [[cuff - 0.022, 0.036, 0.034, 0.8], [cuff - 0.018, 0.041, 0.039, 1.05], [cuff + 0.006, 0.04, 0.038, 1.05], [cuff + 0.01, 0.028, 0.027, 0.6]], 12, { sub: 1, w });
    else for (const [q, r] of [[cuff - 0.03, 0.061], [cuff - 0.008, 0.062]]) along(shirt, path, [[q - 0.014, r - 0.012, r - 0.012, 0.7], [q - 0.008, r, r, 1.05], [q + 0.011, r - 0.001, r - 0.001, 1], [q + 0.016, r - 0.018, r - 0.018, 0.55]], 12, { sub: 1, w, push: (a, s) => 0.002 * Math.sin(a * 3 + s * 60) });      // rolled up twice
    along(skin, path, [[cuff - 0.04, 0.042, 0.042, 0.7], [s2 + 0.075, 0.046, 0.043, 0.9], [s2 + 0.115, 0.045, 0.041, 1], [end - 0.06, 0.032, 0.028, 1], [end - 0.012, 0.0285, 0.0225, 0.98], [end + 0.012, 0.029, 0.021, 1]].filter((r, i) => O !== 2 || i > 2), 10, { sub: 1, w, cap1: true });
    if (O === 1) along('foeLeather', path, [[end - 0.035, 0.029, 0.025, 0.8], [end - 0.03, 0.034, 0.029, 1.15], [end - 0.008, 0.0335, 0.028, 1.1], [end + 0.012, 0.031, 0.024, 1]], 12, { sub: 1, w }); if (O === 0 && k) along('foeSteel', path, [[end - 0.045, 0.03, 0.026, 0.6], [end - 0.043, 0.034, 0.0295, 0.8], [end - 0.027, 0.0335, 0.029, 0.8], [end - 0.025, 0.028, 0.024, 0.6]], 12, { sub: 1, w });

    // the hand, modelled around the rifle: points are measured from the rifle
    const G = PERSON.gunAt; tool.T = rest[b + 3].clone().multiply(hold.clone().invert()).multiply(new THREE.Matrix4().makeTranslation(...G)); const all = () => [[BONE.hand(k), 1]], wrist = V(0, 0, PERSON.fore).applyMatrix4(hold).sub(V(...G));
    openAt.push(tool.bag(hand).p.length); spare.T = tool.T; for (const kit of [tool, spare]) {
    // open: [direction, towards the palm, how much each joint still bends]
    const straight = (pts, [dir, inn, bends]) => { const L = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getLength(), d = V(...dir).normalize(), n = V(...inn); n.addScaledVector(d, -n.dot(d)).normalize(); const p = pts[0].clone(), list = [p.clone()]; let a = 0; [0.42, 0.3, 0.28].forEach((s, i) => { a += bends[i]; for (let j = 0; j < 2; j++) list.push(p.addScaledVector(d, Math.cos(a) * L * s / 2).addScaledVector(n, Math.sin(a) * L * s / 2).clone()); }); return list; };
    const finger = (pts, r, o = {}, flat) => { pts = pts.map(p => p.isVector3 ? p : V(...p)); if (kit === spare) pts = straight(pts, flat); const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), knots = o.knots || [0.42, 0.72], path = route(c.getSpacedPoints(16), 0.001), bump = t => 1 + 0.09 * knots.reduce((q, j) => q + hill(t - j, 0.07), 0); kit.along(hand, path, [0, 0.2, 0.42, 0.57, 0.72, 0.87, 0.98].map(t => { const k = r * (1.08 - 0.24 * t) * bump(t) * (t > 0.95 ? 0.62 : t > 0.9 ? 0.92 : 1); return [t * path.length, k, k * 0.94, 0.86 + 0.16 * (1 - hill(t, 0.12)) - 0.12 * hill(t - knots[0], 0.03) - 0.1 * hill(t - knots[1], 0.03) + (t > 0.9 ? 0.06 : 0)]; }), 6, { sub: 1, w: all, cap1: 1.05 }); };
    // palm: [centre, half width, half thickness]. wide: the direction across the knuckles
    const palm = (rows, wide, sq = 0.8) => { const c = new THREE.CatmullRomCurve3(rows.map(r => r[0]), false, 'centripetal'), N = rows.length + 1, at = between3(rows.map((r, i) => [i / (rows.length - 1), r[1], r[2], r[3] ?? 1])); kit.net(hand, 10, N, (u, v) => { const p = c.getPoint(v), d = c.getTangent(v), x = wide.clone().lerp(rows[0][4] || wide, 1 - v); x.addScaledVector(d, -x.dot(d)).normalize(); const y = d.clone().cross(x), [, w, t, s] = at(v), a = (u - 0.5) * TAU; return { p: p.addScaledVector(x, pow(Math.sin(a), sq) * w).addScaledVector(y, pow(Math.cos(a), sq) * t), uv: [u * 0.2, v * 0.1], s, w: all() }; }, { cap0: 0.8, cap1: 0.85 }); };
    const across = V(1, 0, 0).applyMatrix4(new THREE.Matrix4().extractRotation(hold));
    if (!k) {      // right hand on the pistol grip, finger on the trigger
      const A = V(0, -0.923, -0.384), F = V(0, -0.384, 0.923), on = (t, x, f) => V(0, -0.022, -0.139).addScaledVector(A, t).addScaledVector(X, x).addScaledVector(F, f);
      palm([[wrist, 0.027, 0.021, 0.95], [on(0.046, -0.026, -0.062), 0.031, 0.02], [on(0.04, -0.03, -0.028), 0.038, 0.0175, 1.02], [on(0.037, -0.032, 0.004), 0.04, 0.0135, 1.05], [on(0.036, -0.03, 0.016), 0.036, 0.0095, 0.95]], A);
      [[0.03, 0.0101], [0.05, 0.0097], [0.069, 0.0086]].forEach(([t, r], i) => finger([on(t, -0.034, 0), on(t, -0.033, 0.022), on(t + 0.001, -0.017, 0.035 - i * 0.001), on(t + 0.002, 0.012, 0.0355 - i * 0.002), on(t + 0.002, 0.026, 0.022 - i * 0.002), on(t + 0.001, 0.0255, 0.003)], r, {}, [[0, -0.384 - 0.923 * (i - 0.5) * 0.09, 0.923 - 0.384 * (i - 0.5) * 0.09], [1, 0, 0], BENDS]));
      finger([on(0.006, -0.034, -0.002), on(-0.002, -0.032, 0.026), [-0.0245, -0.033, -0.096], [-0.0145, -0.036, -0.078], [0.004, -0.037, -0.0705]], 0.0098, { knots: [0.38, 0.7] }, [[0, -0.384 + 0.923 * 0.12, 0.923 + 0.384 * 0.12], [1, 0, 0], BENDS]);
      finger([on(0.045, -0.018, -0.05), on(0.018, -0.012, -0.04), on(0.0, 0.012, -0.031), on(-0.001, 0.0265, -0.008), on(0.002, 0.0275, 0.016)], 0.0122, { knots: [0.45, 0.75] }, [[0.3, 0.923 * 0.6 - 0.384 * 0.8, 0.384 * 0.6 + 0.923 * 0.8], [0.6, -0.3, 0.7], [0.05, 0.1, 0.05]]);
    } else {      // left hand under the handguard: fingers up the far side, thumb along the near side
      const wide = V(-0.35, 0, 1).normalize(); palm([[wrist, 0.027, 0.021, 0.95], [V(0.03, -0.064, 0.075), 0.031, 0.02], [V(0.012, -0.052, 0.1), 0.038, 0.0175], [V(-0.008, -0.043, 0.12), 0.041, 0.0135], [V(-0.018, -0.039, 0.127), 0.038, 0.0095, 0.9]], wide);
      [[0.157, 0.0098, 0], [0.137, 0.0102, 0.004], [0.117, 0.0098, 0.002], [0.099, 0.0086, -0.005]].forEach(([z, r, up]) => finger([[-0.004, -0.043, z - 0.004], [-0.022, -0.039, z], [-0.0335, -0.024, z + 0.003], [-0.0335, 0.004, z + 0.005], [-0.029, 0.021 + up, z + 0.006], [-0.0265, 0.034 + up, z + 0.006]], r, {}, [[-0.95, 0.06, 0.28 + (z - 0.128) * 3], [0, 1, 0], BENDS]));
      finger([[0.036, -0.062, 0.078], [0.037, -0.042, 0.104], [0.0345, -0.018, 0.128], [0.0325, 0.002, 0.146], [0.029, 0.016, 0.158]], 0.0118, { knots: [0.45, 0.76] }, [[-0.3, 0.25, 0.9], [-0.6, 0.5, 0], [0.05, 0.1, 0.05]]);
    } }
  });

  // --- trousers and boots: one tube from inside the hips into the boot ---
  const rowsLeg = [[0.95, 0.07, 0.085, 0.7], [0.89, 0.09, 0.108, 0.75], [0.8, 0.094, 0.112, 0.85], [0.66, 0.084, 0.096, 0.9], [0.53, 0.071, 0.08, 0.95], [0.45, 0.066, 0.074, 1], [0.38, 0.064, 0.072, 0.95], [0.28, 0.066, 0.072, 0.9], [0.225, 0.062, 0.066, 0.85], [0.205, 0.046, 0.05, 0.55]];
  both((s, k) => {
    const b = BONE.leg(k), cx = s * 0.088, legW = y => chain(-y, [[-hip, 0.08, [BONE.hips, b, b + 1]], [-(hip - PERSON.thigh), 0.075, [b + 1, b + 2, b + 3]]]), fold = creases(0.0065, 58, [hip - PERSON.thigh, 0.25, 0.84], 0.075); tool.T = new THREE.Matrix4(); tool.W = p => legW(p.y);
    column(trousers, rowsLeg.map(([y, w, d, q]) => [y, w, d, cx + s * (y > 0.8 ? -0.004 : 0), y > 0.5 ? -0.004 : -0.008, q]).reverse(), 12, { sub: 2, push: (a, y) => fold(a * s, y) + 0.004 * hill(a, 0.7) * hill(y - 0.45, 0.05), off: s * 0.3, cap1: true });
    pouch(trousers, cx + s * 0.09, 0.655, 0.004, 0.056, 0.07, 0.012, s * Math.PI / 2, { shade: 0.98, puff: 0.007 }); pouch(trousers, cx + s * 0.096, 0.712, 0.004, 0.059, 0.02, 0.011, s * Math.PI / 2, { shade: 1.12 });      // cargo pocket with flap
    if (O === 0 && !k) { pouch('foePouch', cx - 0.115, 0.735, 0.03, 0.036, 0.085, 0.022, -Math.PI / 2, { shade: 0.95 }); column('foePouch', [[0.7, 0.097, 0.108, cx, -0.004, 0.8], [0.704, 0.101, 0.112, cx, -0.004, 1], [0.73, 0.102, 0.113, cx, -0.004, 1], [0.734, 0.098, 0.109, cx, -0.004, 0.8]], 12, { sub: 1 }); }      // holster and its strap
    if (O === 2) column('foeLeather', [[0.4, 0.062, 0.076, cx, 0, 0.8], [0.41, 0.071, 0.085, cx, 0, 1.15], [0.45, 0.073, 0.091, cx, 0.002, 1.25], [0.495, 0.074, 0.086, cx, 0, 1.15], [0.505, 0.066, 0.078, cx, 0, 0.8]], 12, { sub: 1 });      // knee pads
    const boot = O === 2 ? 'foeBootTan' : 'foeBoot'; tool.W = p => { const q = ease((0.15 - p.y) / 0.09); return [[b + 3, 1 - q], [BONE.foot(k), q]]; };      // the boot bends at the ankle
    column(boot, [[0.055, 0.041, 0.052, cx, -0.004, 0.8], [0.09, 0.043, 0.054, cx, -0.006, 0.95], [0.14, 0.046, 0.055, cx, -0.01, 1], [0.215, 0.053, 0.06, cx, -0.01, 1.05], [0.24, 0.057, 0.063, cx, -0.01, 1.1], [0.243, 0.044, 0.05, cx, -0.01, 0.6]], 12, { sub: 1, push: (a, y) => 0.0018 * Math.sin(y * 130 + a * 2) });
    const shoe = [[-0.07, 0.02, 0.022, 0.9], [-0.062, 0.034, 0.036], [-0.02, 0.042, 0.047], [0.03, 0.045, 0.046], [0.075, 0.049, 0.034], [0.115, 0.051, 0.027, 1.08], [0.15, 0.045, 0.022, 1.1], [0.172, 0.026, 0.013, 1.05]], tall = between3(shoe); along(boot, { at: q => ({ p: V(cx + s * q * 0.06, 0.016 + tall(q)[2], q), d: Z, x: X, y: Y }) }, shoe, 10, { sub: 1, cap0: true, cap1: true, square: 0.9 });
    net('foeSole', 14, 3, (u, v, i, j) => { const a = (u - 0.5) * TAU, z = 0.052 + Math.cos(a) * 0.127, w = 0.05 - 0.014 * hill(z - 0.02, 0.045) - 0.006 * clamp((0.0 - z) * 20), k = [0.95, 1, 1, 0.9][j]; return { p: V(cx + s * z * 0.06 + pow(Math.sin(a), 0.8) * w * k, [-0.002, 0.004, 0.024, 0.029][j] + 0.004 * hill(z - 0.18, 0.05), 0.052 + (z - 0.052) * k), uv: [u * 0.5, j * 0.02], s: [0.5, 0.8, 1, 0.8][j] }; }, { cap0: 0.4, cap1: 0.8 });
    for (let i = 0; i < 5; i++) { const y = 0.098 + i * 0.028, z = i < 1 ? 0.056 : 0.049, x = cx + s * 0.003, q = i % 2 ? 1 : -1; along('foeSole', { at: t => ({ p: V(x + t, y + t * 0.28 * q, z - t * t * 13), d: X, x: Y, y: Z }) }, [[-0.022, 0.0028], [0, 0.0032], [0.022, 0.0028]], 4, { sub: 1 }); }      // laces
  });

  // --- neck and head. Heights from the base of the skull; the picture of the face lies around the whole head ---
  tool.T = new THREE.Matrix4().makeTranslation(0, hip + 0.57, 0); tool.W = p => { const k = ease((p.y - hip - 0.53) / 0.09); return [[BONE.torso, 1 - k], [BONE.head, k]]; };
  column(skin, [[-0.05, 0.075, 0.066, 0, -0.016, 0.7], [-0.005, 0.056, 0.057, 0, -0.012, 0.85], [0.03, 0.052, 0.055, 0, -0.014, 0.85], [0.07, 0.052, 0.054, 0, -0.022, 0.7]], 16, { sub: 2, push: (a, y) => 0.004 * hill(Math.abs(a) - 0.62, 0.2) * hill(y, 0.03) + 0.005 * hill(a, 0.22) * hill(y - 0.024, 0.012) });
  tool.W = () => [[BONE.head, 1]];
  const { skull, turned, skullAt } = headForm(tool);
  const ys = [0.014, 0.026, 0.04, 0.05, 0.059, 0.0655, 0.0715, 0.0775, 0.086, 0.095, 0.102, 0.108, 0.118, 0.129, 0.1385, 0.1455, 0.1525, 0.161, 0.17, 0.184, 0.2, 0.22], rows = O === 1 ? ys.filter(y => y > 0.09 && y < 0.19) : O ? ys : ys.filter(y => y < 0.21);      // hair, a beret or the wrap covers the rest
  net('foeFace*', 24, rows.length - 1, (u, v, i, j) => { const a = turned(u), y = rows[j], { p, s } = skullAt(a, y); return { p, s: s * (1 - 0.16 * hill(Math.abs(p.x) - 0.031, 0.013) * hill(y - 0.149, 0.007) - 0.2 * hill(p.x, 0.014) * hill(y - 0.0965, 0.004)), uv: [u, y / 0.268] }; }, { cap0: 0.5, cap1: true });
  if (O !== 1) both(s => net(skin, 9, 4, (u, v, i, j) => { const f = u * TAU, r = [1, 1.06, 0.9, 0.62, 0.3][j], long = 0.031 * r * (Math.sin(f) < 0 ? 1.02 : 1), wide = 0.0175 * r * (1 - 0.25 * Math.max(0, -Math.sin(f))), out = [0, 0.012, 0.0145, 0.009, 0.007][j]; return { p: V(s * (0.069 + out + 0.35 * Math.max(0, -Math.cos(f) * wide)), 0.13 + Math.sin(f) * long, -0.008 + Math.cos(f) * wide - Math.sin(f) * 0.005), uv: [u * 0.1, v * 0.04], s: [0.8, 1, 1.02, 0.68, 0.55][j] }; }, { cap1: 0.5 }));      // ears

  if (O === 0) {
    const tilt = p => { p.y += p.x * 0.16 - 0.004 + p.z * 0.05; };
    column('foeLeather', [[0.176, 0.076, 0.099, 0, -0.004, 0.7], [0.179, 0.0805, 0.1035, 0, -0.004, 1.1], [0.193, 0.081, 0.104, 0, -0.004, 1.1], [0.197, 0.078, 0.1, 0, -0.004, 0.8]], 20, { sub: 1, shape: tilt });      // the band
    column('foeBeret', [[0.19, 0.08, 0.103, 0, -0.004, 0.75], [0.202, 0.09, 0.112, -0.003, -0.006, 0.95], [0.222, 0.108, 0.125, -0.012, -0.012, 1.02], [0.242, 0.113, 0.127, -0.02, -0.018, 1.05], [0.26, 0.1, 0.112, -0.024, -0.02, 1.1], [0.273, 0.068, 0.08, -0.022, -0.018, 1.15], [0.279, 0.025, 0.03, -0.018, -0.014, 1.15]], 20, { sub: 1, ys: [0.19, 0.2, 0.212, 0.224, 0.236, 0.25, 0.262, 0.272, 0.279], cap1: 1.15, push: (a, y) => 0.0035 * Math.sin(a * 5 + y * 40) * hill(y - 0.225, 0.035) + 0.0025 * Math.sin(a * 9 - y * 60) * hill(y - 0.21, 0.02), shape: (p, a, y) => { tilt(p); p.y -= 0.03 * ease((-p.x - 0.03) / 0.1) + 0.012 * ease((-p.z - 0.02) / 0.1); } });
    pouch('foeBrass', 0.034, 0.214, 0.098, 0.0095, 0.013, 0.004, 0.35, { puff: 0.002 });      // badge
  }
  if (O === 1) {      // the wrap: everything but the eyes is covered
    const cloth = (a, y, k) => 0.0035 * Math.sin(y * 150 + 2.2 * Math.sin(a + k)) + 0.002 * Math.sin(a * 6 + y * 70);
    net('foeWrapGrey', 22, 10, (u, v, i, j) => { const a = (u - 0.5) * TAU, top = 0.122 + 0.04 * ease((Math.abs(a) - 0.55) / 0.8), y = -0.045 + (top + 0.045) * Math.min(1, v * 1.1), q = skullAt(a, Math.max(0.026, y), 0).p, rim = v > 0.95 ? -0.006 : 0.011, low = clamp((0.05 - y) / 0.09), p = V(q.x * (1 + 0.45 * low), y, q.z * (1 + 0.1 * low) - 0.008 * low); const L = Math.hypot(p.x, p.z), r = rim + cloth(a, y, 0) * (v > 0.95 ? 0 : 1); p.x += p.x / L * r; p.z += p.z / L * r; return { p, uv: [u * 0.5, y], s: v > 0.95 ? 0.7 : 0.85 + 0.2 * v }; });
    net('foeWrapGrey', 22, 8, (u, v, i, j) => { const a = (u - 0.5) * TAU, low = 0.166 - 0.028 * ease((Math.abs(a) - 0.55) / 0.8), y = low + (0.2685 - low) * Math.max(0, v * 1.12 - 0.12), q = skullAt(a, Math.min(0.266, y), 0).p, r = v < 0.05 ? -0.005 : 0.0115 + cloth(a, y, 1.5) * (1 - v), L = Math.hypot(q.x, q.z) || 1; return { p: V(q.x + q.x / L * r, y + 0.012 * v * v, q.z + q.z / L * r), uv: [u * 0.5, y + a * 0.02], s: v < 0.05 ? 0.65 : 0.92 + v * 0.15 }; }, { cap1: 1.1 });
    pouch('foeWrapGrey', 0, -0.028, -0.112, 0.042, 0.07, 0.012, Math.PI, { puff: 0.006, shade: 0.95 });      // the loose end at the back
  }
  if (O === 2) net('foeHair', 26, 7, (u, v, i, j) => { const a = turned(u), q = Math.abs(a), edge = q < 0.85 ? 0.217 - 0.012 * ease((q - 0.3) / 0.5) : q < 1.75 ? 0.205 - 0.085 * ease((q - 0.85) / 0.35) + 0.045 * hill(q - 1.62, 0.2) : 0.12 - 0.052 * ease((q - 1.75) / 0.8), y = edge + (0.267 - edge) * Math.max(0, v * 1.12 - 0.12), { p } = skullAt(a, y), L = Math.hypot(p.x, p.z) || 1, r = v < 0.05 ? -0.003 : 0.0065 + 0.0022 * Math.sin(a * 17 + y * 190); p.x += p.x / L * r; p.z += p.z / L * r; p.y += 0.009 * ease(v * 1.4 - 0.3); return { p, uv: [u * 0.6, y], s: v < 0.05 ? 0.7 : 1 }; }, { cap1: true });

  // --- scarves ---
  tool.W = p => { const k = ease((p.y - hip - 0.56) / 0.1) * 0.45; return [[BONE.torso, 1 - k], [BONE.head, k]]; };
  if (O !== 1) { const m = O ? 'foeWrapGrey' : 'foeWrap'; tool.T = new THREE.Matrix4().makeTranslation(0, hip, 0);
    const scarf = between3([[0.47, 0.12, 0.098, 0.004, 0.7], [0.485, 0.138, 0.121, 0.006, 0.9], [0.525, 0.134, 0.126, 0.006, 1], [0.565, 0.11, 0.111, 0.004, 1.05], [0.6, 0.088, 0.094, 0.002, 1.05], [0.612, 0.074, 0.08, 0, 0.8], [0.6, 0.06, 0.066, 0, 0.5]].map((r, i) => [i, ...r]));      // [number, height, half width, half depth, shift, shade]; the last rows fold inwards
    net(m, 20, 10, (u, v) => { const a = (u - 0.5) * TAU, k = v * 6, [, y, w, d, z, s] = scarf(k), f = 0.006 * Math.sin(k * 3.1 + 1.6 * Math.sin(a + 0.6)) + 0.003 * Math.sin(a * 7 + k * 2); return { p: V(Math.sin(a) * (w + f), y - 0.012 * hill(a, 0.8) * (1 - v) + 0.02 * ease((Math.abs(a) - 1.5) / 1.2) * (k > 1 ? 1 : 0.4), Math.cos(a) * (d + f) + z), uv: [u * 0.75, k * 0.035], s: s + f * 18 }; });
    net(m, 8, 7, (u, v, i, j) => { const F = (i > 4 ? 8 - i : i) / 4, back = i > 4, x = (F * 2 - 1) * (0.082 * (1 - v * 0.72)), y = 0.52 - v * (O ? 0.13 : 0.17), z = 0.118 + 0.05 * ease(v * 1.5) - x * x * 5 + (back ? -0.012 : 0) + 0.004 * Math.sin(x * 120 + v * 6); return { p: V(x, y, z - (O ? 0.018 : 0)), uv: [x, y], s: back ? 0.6 : 0.9 + 0.12 * Math.sin(x * 120 + v * 6) }; }, { cap1: 0.8 });      // the corner that hangs down in front
  }

  const list = finish(), own = list.find(e => e.name === hand), g = own.geometry, open = new THREE.BufferGeometry(), extra = spare.bag(hand), half = [0, 0]; for (const a in g.attributes) open.setAttribute(a, a === 'position' || a === 'normal' ? g.attributes[a].clone() : g.attributes[a]); open.setIndex(g.index); open.boundingSphere = g.boundingSphere;
  half[1] = extra.p.length / 2; openAt.forEach((from, k) => { for (const [a, n] of [['position', 'p'], ['normal', 'n']]) open.attributes[a].array.set(extra[n].slice(k * half[1], (k + 1) * half[1]), from); }); open.userData.parts = openAt.map(from => [from, from + half[1]]); g.userData.open = open;      // both hands have the same number of points
  return list;
}
