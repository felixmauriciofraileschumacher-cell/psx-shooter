// The player's own gear: the KS-1 with its attachments, gloved hands, and the body you see when you look down.
// KS-1: 13.7" barrel. KS-3: the same rifle with a shorter barrel and handguard. The SR-25 is a longer relative with its own front, magazine and scope (sr25.js). The MCX has its own body in mcx.js and shares the sights, magazine, pistol grip and hands. Both rifle and sight (xps or vortex, SIGHTS in vortex.js) are chosen in the menu; these are the standard ones.
const GEAR = { rifle: 'KS-1', sight: 'xps', handguard: { 'KS-1': 0.324, 'KS-3': 0.268, 'SR-25': 0.375 }, bodyBack: 0.33 };      // metres; how far the body sits behind your eyes
const RIFLE = { bore: -0.069, front: -0.07 };      // the origin is the centre of the sight, the barrel points along -z
const DBAL_SIZE = 0.88, DBAL_AHEAD = 0.0101;      // the laser module on the KS rifles. Size: 1 = as first built (user's choice: first 20% smaller, then 10% bigger again). Ahead: metres further forward than right in front of the thumb, so it ends level with the front of the rail (user's choice)
const RAIL_TEETH = 0.068;      // no teeth on the rail behind this point
const KS_BORE = RIFLE.bore, rifleLength = kind => { const m = kind === 'MCX'; GEAR.rifle = kind; RIFLE.bore = m ? MCX.bore : KS_BORE; RIFLE.port = m ? MCX.port : -0.01; RIFLE.guard = m ? MCX.back - MCX.long : RIFLE.front - GEAR.handguard[kind]; RIFLE.muzzle = RIFLE.guard - (m ? MCX.tip : kind === 'SR-25' ? 0.125 * SR.suppressor : 0.125); }; rifleLength(GEAR.rifle);

// Collects shapes per texture, then makes one mesh for each.
function makeBuilder(material) {
  let heap = {}, triangles = 0, bend = null; const V = (...a) => new THREE.Vector3(...a), bag = m => heap[m] ??= { p: [], n: [], u: [], c: [], i: [] };
  const put = (h, p, n, u, s) => { h.p.push(p.x, p.y, bend ? bend(p.z) : p.z); h.n.push(n.x, n.y, n.z); h.u.push(u[0], u[1]); h.c.push(s, s, s); };
  function tri(h, a, b, c) {      // always faces outwards
    const P = k => V(h.p[k * 3], h.p[k * 3 + 1], h.p[k * 3 + 2]), A = P(a), f = P(b).sub(A).cross(P(c).sub(A)), N = V(h.n[a * 3] + h.n[b * 3] + h.n[c * 3], h.n[a * 3 + 1] + h.n[b * 3 + 1] + h.n[c * 3 + 1], h.n[a * 3 + 2] + h.n[b * 3 + 2] + h.n[c * 3 + 2]);
    f.dot(N) < 0 ? h.i.push(a, c, b) : h.i.push(a, b, c);
  }
  const flatUv = (p, n) => { const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z); return x > y && x > z ? [p.z, p.y] : y > z ? [p.z, p.x] : [p.x, p.y]; };
  function geometry(m, g, map, shade = 1, skip = null) {      // map moves a point; directions follow from it
    g = g.index ? g.toNonIndexed() : g; const h = bag(m), P = g.attributes.position, N = g.attributes.normal, o = map(V()), k0 = h.p.length / 3;
    for (let i = 0; i < P.count; i++) { const p = map(V(P.getX(i), P.getY(i), P.getZ(i))), n = map(V(N.getX(i), N.getY(i), N.getZ(i))).sub(o).normalize(); put(h, p, n, flatUv(p, n), shade); }
    for (let i = 0; i < P.count; i += 3) if (skip === null || [0, 1, 2].some(k => Math.abs(P.getZ(i + k) - skip) > 1e-7)) tri(h, k0 + i, k0 + i + 1, k0 + i + 2);
  }
  const box = (m, x0, x1, y0, y1, z0, z1, o = {}) => { const c = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), e = new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0); geometry(m, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), v => v.applyEuler(e).add(c), o.shade); };
  // a flat outline with optional holes, given some thickness. axis 'z': points are [x, y]. axis 'x': points are [z, y]. Or pass your own map.
  // hidden: 'd0' or 'd1' leaves out that face, for pieces that lie against something
  function plate(m, pts, holes, d0, d1, axis, shade, hidden) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const q of holes) s.holes.push(new THREE.Path(q.map(p => new THREE.Vector2(...p))));
    geometry(m, new THREE.ExtrudeGeometry(s, { depth: d1 - d0, bevelEnabled: false }), axis === 'z' ? v => V(v.x, v.y, d0 + v.z) : axis === 'x' ? v => V(d0 + v.z, v.y, v.x) : axis, shade, hidden === 'd0' ? 0 : hidden === 'd1' ? d1 - d0 : null);
  }
  // a block with flat sides from its corner points. Each side is a list of corners, and faces away from `inside`
  function solid(m, inside, sides, shade = 1) {
    const h = bag(m), I = V(...inside); for (const [pts, s = 1] of sides) { const q = pts.map(p => V(...p)), k = h.p.length / 3, n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(); if (n.dot(q[0].clone().sub(I)) < 0) n.negate(); for (const p of q) put(h, p, n, flatUv(p, n), shade * s); for (let i = 1; i < q.length - 1; i++) tri(h, k, k + i, k + i + 1); }
  }
  // the hollow front of a tube, seen from -z: a line of [radius, z, shade] from the outer rim to the middle. Its walls face the opening, so nothing is see-through. n: as in limb
  function hollow(m, y, line, n) {
    n = Math.round(n * 1.75); const h = bag(m);
    for (let i = 1; i < line.length; i++) { const [r0, z0, s0 = 1] = line[i - 1], [r1, z1, s1 = s0] = line[i], l = Math.hypot(r1 - r0, z1 - z0), nr = (z0 - z1) / l, nz = (r1 - r0) / l, k = h.p.length / 3;
      for (let j = 0; j <= n; j++) { const a = (j / n) * 6.28319 + Math.PI / n, c = Math.cos(a), q = -Math.sin(a), N = V(c * nr, q * nr, nz); for (const [r, z, s] of [[r0, z0, s0], [r1, z1, s1]]) put(h, V(c * r, y + q * r, z), N, Math.abs(nz) > 0.7 ? [c * r, q * r] : [a * r0, z], s); }
      for (let j = 0; j < n; j++) { const q = k + j * 2; if (r0 > 0) tri(h, q, q + 2, q + 1); if (r1 > 0) tri(h, q + 1, q + 2, q + 3); } }
  }
  // a smooth skin over closed outlines that all have the same number of points: [[x, y, z], ...] each. cap0 and cap1 close the first and last one, for outlines that are the same on the left and the right and start at the top
  function loft(m, rings, shade = 1, o = {}) {
    const h = bag(m), R = rings.map(l => l.map(p => V(...p))), n = R[0].length, k0 = h.p.length / 3, mid = V(); for (const l of R) for (const p of l) mid.add(p); mid.divideScalar(n * R.length);
    const shadeOf = i => Array.isArray(shade) ? shade[i] : shade; let run = 0;
    const across = (i, j) => R[i][(j + 1) % n].clone().sub(R[i][(j + n - 1) % n]).cross(R[Math.min(i + 1, R.length - 1)][j % n].clone().sub(R[Math.max(i - 1, 0)][j % n])).normalize();
    let out = 0; R.forEach((l, i) => l.forEach((p, j) => { out += across(i, j).dot(V(p.x - mid.x, p.y - mid.y, 0)); }));      // which way is outwards, the same for the whole skin
    R.forEach((l, i) => { run = 0; for (let j = 0; j <= n; j++) { const p = l[j % n], w = l[(j + n - 1) % n], N = across(i, j % n); if (out < 0) N.negate(); if (j) run += p.distanceTo(w); put(h, p, N, [run, p.z], shadeOf(i)); } });
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const a = k0 + i * (n + 1) + j, b = a + n + 1; tri(h, a, a + 1, b + 1); tri(h, a, b + 1, b); }
    for (const [on, i, d] of [[o.cap0, 0, -1], [o.cap1, R.length - 1, 1]]) if (on) { const k = h.p.length / 3, N = V(0, 0, d); for (const p of R[i]) put(h, p, N, [p.x, p.y], shadeOf(i)); for (let j = 1; j < n / 2; j++) { const a = k + j, b = k + (n - j) % n, c = k + j - 1, e = k + (n - j + 1) % n; if (c !== e) tri(h, c, a, e); if (a !== b) tri(h, a, b, e); } }
  }
  // a rounded shape along a line of rings: [x, y, z, half width, half thickness, shade, width direction, thickness direction] (the last two are optional). `wide` is the direction of the width.
  function limb(m, rings, n, wide = [1, 0, 0], o = {}) {
    n = Math.round(n * 1.75);
    const h = bag(m), k0 = h.p.length / 3, C = rings.map(r => V(r[0], r[1], r[2])), ends = []; let run = 0;
    rings.forEach((r, i) => {
      const t = C[Math.min(i + 1, C.length - 1)].clone().sub(C[Math.max(i - 1, 0)]).normalize(), u = V(...wide); u.sub(t.clone().multiplyScalar(u.dot(t))).normalize(); const v = t.clone().cross(u); if (r[6]) { u.set(...r[6]).normalize(); v.set(...r[7]).normalize(); } if (i) run += C[i].distanceTo(C[i - 1]);
      const e = []; for (let j = 0; j <= n; j++) { const a = (j / n) * 6.28319 + (o.turn ?? Math.PI / n), c = Math.cos(a), s = Math.sin(a), sq = o.square || 1, f = q => Math.sign(q) * Math.abs(q) ** sq, p = C[i].clone().add(u.clone().multiplyScalar(f(c) * r[3])).add(v.clone().multiplyScalar(f(s) * r[4])); put(h, p, u.clone().multiplyScalar(c / r[3]).add(v.clone().multiplyScalar(s / r[4])).normalize(), [j / n * 3.1 * (rings[0][3] + rings[0][4]), run], r[5] ?? 1); e.push(p); }
      ends.push([e, t, r[5] ?? 1]);
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = k0 + i * (n + 1) + j, b = a + n + 1; tri(h, a, a + 1, b + 1); tri(h, a, b + 1, b); }
    for (const [i, on, sg] of [[0, o.cap0, -1], [rings.length - 1, o.cap1, 1]]) if (on) { const [e, t, s] = ends[i], k = h.p.length / 3, d = t.clone().multiplyScalar(sg), b = o.capOf ? bag(o.capOf) : h, k2 = b.p.length / 3; for (let j = 0; j < n; j++) put(b, e[j], d, flatUv(e[j], d), s * 0.92); for (let j = 1; j < n - 1; j++) tri(b, k2, k2 + j, k2 + j + 1); }
  }
  function finish(to) {
    for (const m in heap) { const h = heap[m], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(h.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(h.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(h.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(h.c, 3)); g.setIndex(h.i); triangles += h.i.length / 3; to.add(new THREE.Mesh(g, material(m))); }
    heap = {}; return to;
  }
  return { box, plate, limb, hollow, solid, loft, finish, V, stretch(f) { bend = f; }, get triangles() { return triangles; } };
}

// a jacket sleeve: thick hem at the glove, then folds. `at` runs from wrist (0) to elbow (1)
function jacketSleeve(limb, at, wide, s) {
  limb('gloveDark', [[...at(s + 0.012), 0.0395, 0.0325, 0.45], [...at(s + 0.03), 0.0395, 0.0325, 0.45]], 12, wide, { cap0: true });
    limb('camoSleeve', [[...at(s), 0.0398, 0.0328, 0.85], [...at(s + 0.012), 0.0418, 0.0348, 1.08], [...at(s + 0.07), 0.0418, 0.0348, 1.02], [...at(s + 0.083), 0.04, 0.033, 0.72], [...at(s + 0.12), 0.0425, 0.0358, 1.08], [...at(s + 0.17), 0.0412, 0.035, 0.82], [...at(s + 0.22), 0.0435, 0.0375, 1.06], [...at(0.38), 0.044, 0.039, 0.95], [...at(0.47), 0.047, 0.042, 1.05], [...at(0.6), 0.049, 0.045, 0.95], [...at(1), 0.056, 0.053, 0.95]], 12, wide);
}

// The left glove is a little darker in the shadow of the laser module.
const glovePadding = (() => { const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }; return p => 1 - 0.16 * smooth(0.004, -0.012, p.z) * smooth(0.012, 0.024, p.y); })();
// The left forearm from wrist W to elbow E: cuff, watch and sleeve. Also used by the hand editor (hand.html).
function leftForearm({ limb, V }, W, E) {
  const at = k => W.map((v, i) => v + (E[i] - v) * k), wide = [0.45, -0.6, 0.66]; jacketSleeve(limb, at, wide, HAND.sleeve);
    limb('gloveDark', [[...at(-0.032), 0.0335, 0.0245, 0.85], [...at(-0.024), 0.0348, 0.0258, 1.1], [...at(-0.004), 0.0342, 0.0252, 1.1], [...at(0.002), 0.0328, 0.0238, 0.8]], 12, wide, { cap0: true, cap1: true });      // glove cuff
    limb('arm0', [[...at(-0.01), 0.0285, 0.021, 0.8], [...at(0.05), 0.0285, 0.0212, 1], [...at(0.12), 0.0305, 0.0235, 0.8]], 12, wide);      // bare wrist
    limb('gunBlack', [[...at(0.013), 0.0302, 0.0228], [...at(0.056), 0.0304, 0.023]], 12, wide, { cap0: true, cap1: true });      // watch strap, right behind the glove
    const d = V(...E).sub(V(...W)).normalize(), n = V(-0.6, 0.78, 0.1); n.sub(d.clone().multiplyScalar(n.dot(d))).normalize(); const c = V(...at(0.0345)), f = k => c.clone().add(n.clone().multiplyScalar(k)).toArray();      // watch face, on the back of the wrist
    limb('gunBlack', [[...f(0.021), 0.0165, 0.0165], [...f(0.0325), 0.016, 0.016]], 8, [1, 0, 0], { cap1: true }); limb('gunLens', [[...f(0.0325), 0.0122, 0.0122], [...f(0.0332), 0.0118, 0.0118]], 8, [1, 0, 0], { cap1: true });
}
function makeRifle(root, material) {
  const sr = GEAR.rifle === 'SR-25', B = RIFLE.bore, F = RIFLE.front - (sr ? SR.longer : 0), G = RIFLE.guard, b = makeBuilder(material), { box, plate, limb, hollow, finish, V } = b, T = 'gunBlack', K = 'gunBlack', mcx = GEAR.rifle === 'MCX', low = mcx ? MCX.drop : 0;
  const asKs = make => { const own = RIFLE.bore; RIFLE.bore = KS_BORE; make(); RIFLE.bore = own; };      // parts the MCX shares are drawn where they sit on the KS, then moved
  const group = () => { const g = new THREE.Group(); root.add(g); return g; };

  if (!mcx) {
  // --- handguard: eight sides, seven of them with real M-LOK slots you can see through ---
  const ap = 0.0205, wall = 0.0026, half = ap * Math.tan(Math.PI / 8), len = F - G;
  const slot = (a, c) => { const w = 0.0036, e = 0.002; return [[a, -w + e], [a + e, -w], [c - e, -w], [c, -w + e], [c, w - e], [c - e, w], [a + e, w], [a, w - e]]; };
  // as on the real one: left, right and bottom start with a full slot at the front and end with a small one. The four slanted sides are the other way around, so all rows start and end together
  const full = 0.032, small = 0.012, gap = 0.0085, count = Math.floor((len * (sr ? 0.95 : 0.84) - 0.008 - small) / (full + gap)), row = first => Array.from({ length: count + 1 }, (_, i) => { const z = 0.008 + i * (full + gap) - (first === small && i ? full - small : 0); return slot(z, z + (i === (first === small ? 0 : count) ? small : full)); }), straight = row(full), slanted = row(small);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, n = V(Math.sin(a), Math.cos(a), 0), t = V(Math.cos(a), -Math.sin(a), 0), c = V(0, B, 0);
    plate(T, [[0, -half], [len, -half], [len, half], [0, half]], k ? k % 2 ? slanted : straight : [], 0, wall, v => c.clone().add(n.clone().multiplyScalar(ap - wall + v.z)).add(t.clone().multiplyScalar(v.y)).add(V(0, 0, G + v.x)), [1.08, 1.04, 0.98, 0.86, 0.74, 0.86, 0.98, 1.04][k], 'd0');
  }
  { const r = (ap - 0.0004) / Math.cos(Math.PI / 8); plate(T, Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4; return [Math.sin(a) * r, B + Math.cos(a) * r]; }), [], F - 0.003, F + 0.0002, 'z', 0.85); }      // closes the back end: the receiver behind it is narrower, so you could see through
  limb('gunDark', [[0, B, F, 0.0155, 0.0155], [0, B, G + 0.004, 0.0155, 0.0155]], 8, [1, 0, 0], { cap1: true });
  limb('gunSteel', [[0, B, G + 0.01, 0.0098, 0.0098], [0, B, G - 0.02, 0.0098, 0.0098]], 8);

  // --- top rail, without teeth where the laser module is clamped on: behind the last tooth a smooth strip runs to the charging handle ---
  box(T, -0.0095, 0.0095, B + 0.019, B + 0.027, G, 0.1022, { shade: 0.8 });
  for (let z = G + 0.001; z < RAIL_TEETH; z += 0.0112) if (sr || !(z > G + 0.022 && z < G + 0.06)) plate(T, [[-0.0085, B + 0.027], [0.0085, B + 0.027], [0.0107, B + 0.0288], [0.0085, B + 0.031], [-0.0085, B + 0.031], [-0.0107, B + 0.0288]], [], z, z + 0.006, 'z', 1.08);

  { let z = G + 0.001; while (z + 0.0112 < RAIL_TEETH) z += 0.0112; plate(T, [[z + 0.0055, B + 0.0265], [z + 0.0055, B + 0.031], [z + 0.0075, B + 0.031], [z + 0.0125, B + 0.0265]], [], -0.0085, 0.0085, 'x', 1.08);      // the last tooth slopes down to the strip
    plate(T, [[-0.0099, B + 0.02], [0.0099, B + 0.02], [0.0099, B + 0.0248], [0.0078, B + 0.0273], [-0.0078, B + 0.0273], [-0.0099, B + 0.0248]], [], z + 0.0085, 0.1025, 'z', 1.02); }

  // --- suppressor: short, nearly as wide as the handguard, with a notched collar behind it ---
  {
  const S = RIFLE.muzzle, R = 0.0208;
  limb('gunDark', [[0, B, G - 0.004, 0.0165, 0.0165], [0, B, G - 0.02, 0.0165, 0.0165]], 12, [1, 0, 0], { cap0: true });
  limb(T, [[0, B, G - 0.0125, 0.0195, 0.0195, 0.85], [0, B, G - 0.0185, 0.0195, 0.0195, 0.85]], 14, [1, 0, 0], { cap0: true });
  for (let k = 0; k < 7; k++) { const a = k * 0.898 + 0.3; box(T, Math.sin(a) * 0.0178 - 0.0028, Math.sin(a) * 0.0178 + 0.0028, B + Math.cos(a) * 0.0178 - 0.0014, B + Math.cos(a) * 0.0178 + 0.0014, G - 0.0126, G - 0.0065, { rz: -a, shade: 0.9 }); }
  limb(T, [[0, B, G - 0.0185, 0.0202, 0.0202, 0.8], [0, B, G - 0.021, R, R, 1], [0, B, S + 0.003, R, R, 1], [0, B, S, 0.0198, 0.0198, 0.9]], 14, [1, 0, 0], { cap0: true });
hollow(T, B, [[0.0198, S, 1.1], [0.0178, S, 1.1], [0.0172, S + 0.0007, 0.8], [0.0172, S + 0.0065, 0.4]], 14); hollow('gunDark', B, [[0.0172, S + 0.0065, 1.1], [0.0076, S + 0.0065, 1.5], [0.0072, S + 0.0022, 2.2], [0.0046, S + 0.0022, 2.2], [0.0044, S + 0.014, 0.4], [0, S + 0.014, 0.2]], 14);      // rim, end plate and the hole for the bullet
  for (let k = 0; k < 6; k++) { const a = k * 1.0472, r = 0.0121; box('gunDark', Math.sin(a) * r - 0.0014, Math.sin(a) * r + 0.0014, B + Math.cos(a) * r - 0.0052, B + Math.cos(a) * r + 0.0052, S + 0.0026, S + 0.0068, { rz: -a, shade: 2.3 }); }      // ribs in front of the end plate
  }

  }
  { const g = group(); asKs(() => makeGrip(b)); if (mcx) finish(g); g.position.y = -low; }      // pistol grip, receiver, charging handle, stock and magazine: receiver.js

  const roundness = (r, n) => Math.min(n, r < 0.003 ? 4.6 : r < 0.0055 ? 6.3 : r < 0.009 ? 8 : 12);      // small parts need fewer sides
  const disc = (m, axis, x, y, z, r, d, shade = 1, n = 10, o = {}) => limb(m, [[x, y, z, r, r, shade], [x + (axis === 'x' ? d : 0), y + (axis === 'y' ? d : 0), z + (axis === 'z' ? d : 0), r * (o.top || 0.94), r * (o.top || 0.94), shade * 1.08]], roundness(r, n), axis === 'x' ? [0, 1, 0] : [1, 0, 0], { cap1: true, capOf: o.cap });      // a knob or screw standing on a surface
  const flip = l => l.map(([a, b]) => [-a, b]).reverse();
  // a picture on a surface: four corners, bottom left first
  const decal = (m, a, b, c, d) => { const g = new THREE.BufferGeometry(), v = [a, b, c, a, c, d], e1 = V(...b).sub(V(...a)), e2 = V(...d).sub(V(...a)), n = e1.cross(e2).normalize(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.flatMap(() => [n.x, n.y, n.z]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(v.flatMap(() => [1, 1, 1]), 3)); const k = new THREE.Mesh(g, material(m)); pictures.push(k); }, pictures = [];

  // --- the sights: both are built, one is shown ---
  if (sr) { makeSrBipod(b, disc); b.stretch(srStretch); makeReceiver(b, disc, (m, ...c) => decal(m, ...c.map(([x, y, z]) => [x, y, srStretch(z)]))); b.stretch(null); } else (mcx ? makeMcx : makeReceiver)(b, disc, decal); { const g = group(); finish(g); g.add(...pictures.splice(0)); } const xps = group(), vortex = group(); xps.position.set(0, SIGHTS.xps.lift, -SIGHTS.xps.ahead); makeVortex(vortex, material); xps.add(sightGlass(new THREE.PlaneGeometry(0.035, 0.02665), -0.011), sightGlass(new THREE.PlaneGeometry(0.035, 0.02665), 0.021));
  finish(vortex);
  const scopeAt = sr ? group() : null, scope = sr ? makeScope(scopeAt, material) : null, setSight = name => { xps.visible = !sr && name !== 'vortex'; vortex.visible = !sr && !xps.visible; };      // the SR-25 always has its scope
  setSight(GEAR.sight);

  // --- holographic sight, measured from photos of an EOTECH XPS: an outer hood around a separate window, with a gap between them ---
  {
    const side = [[-0.0298, -0.0289], [-0.0265, -0.0231], [-0.0227, -0.0153], [-0.0194, -0.0062], [-0.0175, 0.0016], [-0.0159, 0.008], [0.0243, 0.008], [0.0246, 0.0003], [0.0269, -0.0056], [0.0313, -0.0114], [0.033, -0.0133], [0.036, -0.0444]], notch = [[-0.0006, -0.0444], [-0.0006, -0.0365], [-0.004, -0.0315], [-0.009, -0.0302], [-0.014, -0.0317], [-0.0175, -0.0365], [-0.0175, -0.0444]], foot = [[-0.0298, -0.0444]];
    const out = y => 0.0237 + 0.0026 * Math.max(0, Math.min(1, (0.008 - y) / 0.052));      // the hood is wider at the bottom
    plate(K, [...side, ...notch, ...foot], [], 0, 0.00225, v => V(-out(v.y) + v.z, v.y, v.x), 1); plate(K, [...side, ...foot], [], 0, 0.00225, v => V(out(v.y) - v.z, v.y, v.x), 1);
    const o = [[0.0237, 0.0079], [0.0237, 0.0118], [0.0226, 0.016], [0.0196, 0.0189], [0.012, 0.0199]], q = [[0.0118, 0.01785], [0.01855, 0.0169], [0.0207, 0.0148], [0.02145, 0.0114], [0.02145, 0.0079]]; plate(K, [...o, ...flip(o), ...flip(q), ...q], [], -0.0159, 0.0244, 'z', 1.12);
    // the window frame inside it
    const curve = (w, t, b, c) => [[-w + c, b], [w - c, b], [w - c * 0.3, b + c * 0.3], [w, b + c], [w, t - c], [w - c * 0.3, t - c * 0.3], [w - c, t], [-w + c, t], [-w + c * 0.3, t - c * 0.3], [-w, t - c], [-w, b + c], [-w + c * 0.3, b + c * 0.3]];
    const frame = [[-0.02, -0.01415], [0.02, -0.01415], [0.0199, -0.005], [0.0198, 0.009], [0.0185, 0.01385], [0.01475, 0.01635], [-0.01475, 0.01635], [-0.0185, 0.01385], [-0.0198, 0.009], [-0.0199, -0.005]];
    plate(K, frame, [curve(0.017, 0.01315, -0.0124, 0.0042)], -0.0125, 0.0225, 'z', 1.02); plate('gunDark', curve(0.0176, 0.01375, -0.013, 0.0044), [curve(0.01655, 0.0127, -0.01195, 0.004)], 0.0222, 0.0229, 'z', 0.9);
    box(K, -0.0205, 0.0205, -0.0385, -0.01405, -0.026, 0.0265); box(K, -0.0205, -0.0112, -0.044, -0.038, -0.0298, 0.0265, { shade: 0.85 }); box(K, 0.0112, 0.0205, -0.044, -0.038, -0.0298, 0.0265, { shade: 0.85 });
    // the panel facing you: night vision button, up and down buttons, four screws
    plate('gunDark', [[-0.0178, -0.0385], [0.0178, -0.0385], [0.0186, -0.03], [0.0178, -0.01505], [-0.0178, -0.01505], [-0.0186, -0.03]], [], 0.0264, 0.0282, 'z', 1.5);
    disc(K, 'z', 0.0006, -0.0212, 0.028, 0.0043, 0.0016, 0.9); disc(K, 'z', 0.0006, -0.0212, 0.0294, 0.0032, 0.0012, 1.25); for (const x of [-0.0099, 0.0115]) { box(K, x - 0.0048, x + 0.0048, -0.0314, -0.0246, 0.028, 0.0305, { shade: 1.25 }); box('gunMark', x - 0.0006, x + 0.0006, -0.0298, -0.0262, 0.0305, 0.0307, { shade: 0.55 }); }
    for (const x of [-0.0144, 0.0152]) for (const y of [-0.0191, -0.0365]) disc('gunSteel', 'z', x, y, 0.028, 0.0024, 0.0008, 0.55, 7);
    // rounded battery housing across the front, with a sloping top and a knurled cap on the right
    const drum = [[-0.021, -0.01205], [-0.038, -0.0125], [-0.0445, -0.01275], [-0.0508, -0.01435], [-0.0555, -0.018], [-0.0578, -0.0236], [-0.0565, -0.0305], [-0.0523, -0.0357], [-0.046, -0.0383], [-0.0385, -0.0376], [-0.0325, -0.0344], [-0.021, -0.034]];
    plate(K, drum, [], -0.0215, 0.0215, 'x', 1.05); plate(K, drum.map(([z, y]) => [-0.0415 + (z + 0.0415) * 0.93, -0.0243 + (y + 0.0243) * 0.93]), [], -0.0232, 0.0232, 'x', 1);
    disc('gunDark', 'x', 0.0225, -0.0243, -0.0445, 0.0121, 0.0062, 1.35, 16, { top: 1 }); box(K, 0.0282, 0.0296, -0.0258, -0.0228, -0.054, -0.035, { rx: 0.9, shade: 1.2 });
    // right: two adjustment dials. Left: bolts and the clamp screw
    for (const [z, y] of [[0.014, -0.0182], [-0.0166, -0.026]]) { const x = out(y); disc('gunDark', 'x', x - 0.0004, y, z, 0.0088, 0.0007, 1.3, 14); disc(K, 'x', x, y, z, 0.0066, 0.0022, 0.9, 12); box('gunDark', x + 0.002, x + 0.0032, y - 0.0009, y + 0.0009, z - 0.0042, z + 0.0042, { shade: 1.6 }); }
    disc('gunDark', 'x', out(-0.0395) - 0.0004, -0.0395, 0.0165, 0.0032, 0.0009, 1.5, 8); for (const z of [-0.0232, 0.0166]) disc('gunDark', 'x', -out(-0.0393) + 0.0004, -0.0393, z, 0.0032, -0.0009, 1.5, 8); disc('gunDark', 'x', -0.0205, -0.0385, -0.0095, 0.0032, -0.0022, 1.4, 8);
    const X = y => out(y) + 0.0002; decal('xpsMark', [-X(-0.0002), -0.0002, -0.0032], [-X(-0.0002), -0.0002, 0.0084], [-X(0.0088), 0.0088, 0.0084], [-X(0.0088), 0.0088, -0.0032]); decal('xpsMark', [X(-0.0002), -0.0002, 0.0082], [X(-0.0002), -0.0002, -0.0034], [X(0.0088), 0.0088, -0.0034], [X(0.0088), 0.0088, 0.0082]);
    decal('xpsLabel', [-X(-0.0308), -0.0308, 0.0097], [-X(-0.0308), -0.0308, 0.0324], [-X(-0.0205), -0.0205, 0.0324], [-X(-0.0205), -0.0205, 0.0097]);
  }

  // --- quick-detach mount under it: a base that grips the rail, and on the left a throw lever with a round cam and a thumb tab ---
  {
    const t = -0.0443, r = -0.038 - SIGHTS.xps.lift, low = r - 0.0068, D = 'gunDark', mid = (t + low) / 2, LEVER = 0.008;      // top of the mount, top of the rail, lower edge; how far back the lever sits. The mount ends before the round battery housing (user's choice)
    const slice = (left, w, z0, z1, shade = 1) => plate(K, [[-0.0116, low], [-0.0116, r], [0.0116, r], [0.0116, low], [w - 0.002, low], [w, low + 0.0026], [w, t - 0.001], [w - 0.001, t], [-left + 0.001, t], [-left, t - 0.001], [-left, low + 0.0026], [-left + 0.002, low]], [], z0, z1, 'z', shade);
    slice(0.0185, 0.0195, -0.0315, -0.0303, 1.1); slice(0.0205, 0.0215, -0.0303, -0.0255); slice(0.0142, 0.0215, -0.0255, 0.0045, 0.85); slice(0.0228, 0.0215, 0.0045, 0.0325); slice(0.0212, 0.0205, 0.0325, 0.034, 1.1);
    box(K, -0.0112, 0.0112, r, -0.0384, -0.0255, 0.0262, { shade: 0.8 }); box(K, -0.0236, -0.0226, low + 0.003, mid + 0.0004, 0.008, 0.0315, { shade: 1.4 });      // filling, and the long jaw on the left
    const turn = (m, y0, y1, q, shade, x = -0.0162, z = LEVER - 0.0112) => limb(m, [[x, y0, z, q, q, shade], [x, y1, z, q, q, shade]], 12, [1, 0, 0], { cap0: true, cap1: true });
    turn(D, low + 0.0008, t - 0.001, 0.0078, 1.3); turn(D, low + 0.0026, t - 0.0028, 0.0085, 2.1); turn('gunSteel', low - 0.0004, low + 0.001, 0.0024, 0.7);
    const flat = (m, pts, y0, y1, shade) => plate(m, pts, [], y0, y1, v => V(v.x, y0 + v.z, v.y + LEVER), shade);
    flat(K, [[-0.0215, -0.014], [-0.0152, -0.012], [-0.0152, -0.027], [-0.0215, -0.027]], low + 0.0014, t - 0.0016, 1.35);
    flat(K, [[-0.0152, -0.0215], [-0.0152, -0.0295], [-0.0235, -0.0325], [-0.0272, -0.0345], [-0.0288, -0.0338], [-0.029, -0.032], [-0.0262, -0.0235], [-0.0245, -0.0215]], low - 0.0006, t - 0.0008, 1.55);
    for (let i = 0; i < 4; i++) { const k = 0.14 + i * 0.24, x = -0.029 + 0.0028 * k, z = LEVER - 0.032 + 0.0085 * k; box(D, x - 0.0005, x + 0.0006, low + 0.0004, t - 0.0018, z - 0.0005, z + 0.0005, { shade: 2.4 }); }
    for (const z of [-0.0225, 0.0165]) { disc(D, 'x', 0.0215, mid, z, 0.0029, 0.0009, 1.5, 8); disc('gunLens', 'x', 0.0223, mid, z, 0.0014, 0.0002, 1, 6); }
  }

  finish(xps); xps.add(...pictures.splice(0));

  if (mcx) makeMawl(b, disc, decal); else if (!sr) {      // the MCX has a tube-shaped module of its own, see js/mawl.js
  // --- DBAL-A2, measured from photos: a flat box, centred on the rail. `slim` makes it narrower than the real one, which looked too wide next to the handguard (1 = real width; was 0.9, the user wanted it 10% wider again after DBAL_SIZE) ---
  {
    const slim = 0.99, cx = 0, y0 = B + 0.0325, h = 0.0215, y1 = y0 + h, z1 = G + 0.0835, W = 0.033 * slim, ym = y0 + h / 2, at = (px, py) => [cx + (px - 602) * 0.00013 * slim, z1 - (668 - py) * 0.00013];
    const body = (c, top) => [[cx - W + c, y0], [cx + W - c, y0], [cx + W, y0 + c], [cx + W, top - c], [cx + W - c, top], [cx - W + c, top], [cx - W, top - c], [cx - W, y0 + c]];
    plate(K, body(0.0016, y1), [], z1 - 0.0202, z1, 'z', 1); plate(K, body(0.002, y1), [], z1 - 0.0662, z1 - 0.0207, 'z', 1.04); plate('gunDark', body(0.0024, y1 - 0.0006), [], z1 - 0.021, z1 - 0.02, 'z');      // two halves with a seam
    // front: lamp, battery cap and laser openings, with their covers flipped open
    for (const [px, r, end, cap] of [[432, 0.0086, 0.081, 'gunLens'], [765, 0.0078, 0.0785, 'gunLens']]) { const x = at(px, 0)[0], y = ym + 0.0025; limb(K, [[x, y, z1 - 0.06, r * 0.94, r * 0.94], [x, y, z1 - 0.0735, r * 0.94, r * 0.94]], 12); limb('gunDark', [[x, y, z1 - 0.0725, r, r, 1.35], [x, y, z1 - end, r, r, 1.5]], 14, [1, 0, 0], { cap0: true, cap1: true }); disc(cap, 'z', x, y, z1 - end, r * 0.72, -0.0002, 1, 10); const s = px < 600 ? -1 : 1; if (s > 0) RIFLE.lens = [x, y, z1 - end - 0.0005]; box(K, x + s * 0.0098 - 0.0009, x + s * 0.0098 + 0.0009, y - 0.0075, y + 0.0075, z1 - 0.084, z1 - 0.0665, { ry: s * 0.12, shade: 0.9 }); box(K, x - 0.0025, x + s * 0.0098 + 0.0008 * s, y + r - 0.001, y + r + 0.0016, z1 - 0.0755, z1 - 0.0705); disc('gunSteel', 'y', x, y + r + 0.0012, z1 - 0.073, 0.0024, 0.0012, 0.55, 7); }
    limb('gunDark', [[at(592, 0)[0], ym, z1 - 0.064, 0.0095, 0.0095, 1.3], [at(592, 0)[0], ym, z1 - 0.0722, 0.0095, 0.0095, 1.5]], 14, [1, 0, 0], { cap1: true });
    // side adjusters
    for (const s of [-1, 1]) { plate(K, [[z1 - 0.0648, y0 + 0.003], [z1 - 0.04, y0 + 0.003], [z1 - 0.04, y1 - 0.003], [z1 - 0.0648, y1 - 0.003]], [], 0, 0.0038, v => V(cx + s * (W + v.z), v.y + (v.y > ym ? -1 : 1) * v.z * 0.3, v.x + (v.x > z1 - 0.052 ? -1 : 1) * v.z * 0.9), 0.95); disc('gunDark', 'x', cx + s * (W + 0.00295), ym, z1 - 0.0535, 0.0068, s * 0.0027, 1.45, 12, { top: 1 }); }
    // top: two adjusters on raised pads, the ridged cover, the fire button
    const pad = (l, t, sh) => plate(K, l.map(([a, b]) => { const [x, z] = at(a, b); return [x, z]; }), [], 0, t, v => V(v.x, y1 - 0.0003 + v.z, v.y), sh);
    pad([[368, 160], [475, 160], [478, 300], [455, 340], [390, 340], [366, 300]], 0.0036, 1.02); pad([[702, 150], [832, 150], [838, 380], [805, 420], [735, 420], [700, 380]], 0.0024, 0.96); pad([[715, 160], [818, 160], [820, 300], [798, 338], [735, 338], [712, 300]], 0.0046, 1.04);
    for (const [px, py, b] of [[420, 238, 0.003], [764, 232, 0.004]]) { const [x, z] = at(px, py); disc('gunDark', 'y', x, y1 + b, z, 0.0073, 0.0046, 1.4, 14, { top: 1 }); box('gunMark', x - 0.0007, x + 0.0007, y1 + b + 0.0046, y1 + b + 0.0049, z - 0.0066, z - 0.0044); }
    pad([[482, 148], [675, 148], [702, 200], [702, 430], [640, 482], [562, 486], [482, 330]], 0.0034, 1.1); for (const a of [525, 632]) pad([[a, 150], [a + 28, 150], [a + 28, 312], [a, 312]], 0.0054, 1.15); pad([[582, 170], [600, 170], [600, 230], [582, 230]], 0.0042, 0.8);
    { const [x, z] = at(588, 428); disc('gunDark', 'y', x, y1 + 0.003, z, 0.0058, 0.0009, 1.6, 9); const [u, w] = at(675, 410); disc('gunSteel', 'y', u, y1 + 0.003, w, 0.0026, 0.0012, 0.55, 7); const [f, g] = at(430, 440); disc(K, 'y', f, y1 - 0.0003, g, 0.0079, 0.0021, 0.85, 14); disc('gunDark', 'y', f, y1 + 0.0016, g, 0.0058, 0.0012, 1.7, 12); }
    // back: two winged switches, a round port, the blue screw and corner bolts
    const back = (px, py) => [cx + (px - 593) * 0.0000868 * slim, y0 + (757 - py) * 0.0000868];
    for (const px of [335, 667]) { const [x, y] = back(px, 650); disc(K, 'z', x, y, z1, 0.0086, 0.0035, 0.85, 12); plate(K, [[-0.0096, 0.001], [-0.004, 0.0052], [0.004, 0.0052], [0.0092, -0.0008], [0.0092, -0.0026], [-0.0096, -0.0012]], [], 0.003, 0.0094, v => V(x + v.x, y + v.y, z1 + 0.003 + v.z), 1.12); box('gunMark', x - 0.0092, x - 0.002, y - 0.0002, y + 0.001, z1 + 0.0094, z1 + 0.0097, { rz: -0.14 }); }
    { const [x, y] = back(860, 642); disc(K, 'z', x, y, z1, 0.0069, 0.0026, 1.1, 14); disc('gunDark', 'z', x, y, z1 + 0.0026, 0.002, 0.0002, 0.6, 6); const [u, w] = back(410, 562); disc('gunBlue', 'z', u, w, z1, 0.0021, 0.0042, 1, 8); }
    for (const px of [243, 938]) for (const py of [543, 725]) { const [x, y] = back(px, py); disc('gunDark', 'z', x, y, z1, 0.0021, 0.0002, 0.6, 7); }
    const e = 0.0002; decal('dbalTop', [cx - W + 0.002, y1 + e, z1 - 0.0005], [cx + W - 0.002, y1 + e, z1 - 0.0005], [cx + W - 0.002, y1 + e, z1 - 0.0196], [cx - W + 0.002, y1 + e, z1 - 0.0196]); { const [a, b] = at(695, 480), [c, d] = at(822, 448); decal('dbalName', [a, y1 + e, b], [c, y1 + e, b], [c, y1 + e, d], [a, y1 + e, d]); }
    decal('dbalBack', [cx - W + 0.002, y0 + 0.0065, z1 + e], [cx + W - 0.002, y0 + 0.0065, z1 + e], [cx + W - 0.002, y1 - 0.001, z1 + e], [cx - W + 0.002, y1 - 0.001, z1 + e]); decal('dbalCode', [cx + W + e, y0 + 0.003, z1 - 0.003], [cx + W + e, y0 + 0.003, z1 - 0.017], [cx + W + e, y1 - 0.004, z1 - 0.017], [cx + W + e, y1 - 0.004, z1 - 0.003]);
    for (const [a, b] of [[-0.0165, -0.0107], [0.0107, 0.0165]]) box(K, a, b, B + 0.021, y0 + 0.001, z1 - 0.052, z1 - 0.012, { shade: 0.85 }); box(K, -0.0235, -0.016, B + 0.023, y0 + 0.001, z1 - 0.044, z1 - 0.026, { shade: 0.95 });      // rail clamp and lever
  }
  }
  { const g = group(); finish(g); if (pictures.length) g.add(...pictures);
    if (!mcx && !sr) {      // the laser module gets smaller towards the rail it stands on, and moves to the front
      const k = DBAL_SIZE, y = B + 0.031, z = G + 0.0932, m = new THREE.Matrix4().makeScale(k, k, k).setPosition(0, y * (1 - k), z * (1 - k) - DBAL_AHEAD); for (const o of g.children) o.geometry.applyMatrix4(m); RIFLE.lens = new THREE.Vector3(...RIFLE.lens).applyMatrix4(m).toArray(); } }

  // --- moving parts ---
  const selector = group(), wide = mcx ? 0.0174 : 0.0111; selector.position.set(-wide, KS_BORE - 0.031 - low, 0.0645); for (const s of [-1, 1]) { const x = s < 0 ? 0 : wide * 2; disc('gunDark', 'x', x, 0, 0, 0.0052, s * 0.0032, 2.1, 12); disc('gunSteel', 'x', x + s * 0.0032, 0, 0, 0.0022, s * 0.0004, 0.5, 6);
    plate('gunDark', [[0.002, 0.0044], [-0.006, 0.003], [-0.0175, 0.0034], [-0.019, 0.0018], [-0.019, -0.0018], [-0.0175, -0.0034], [-0.006, -0.003], [0.002, -0.0044]], [], Math.min(x + s * 0.0008, x + s * 0.0042), Math.max(x + s * 0.0008, x + s * 0.0042), 'x', 2.3); for (let i = 0; i < 3; i++) box('gunDark', x + s * 0.0046 - 0.0006, x + s * 0.0046 + 0.0006, -0.003, 0.003, -0.0172 + i * 0.0026, -0.016 + i * 0.0026, { shade: 2.9 }); } finish(selector);      // fire selector on both sides
  const mag = group(), magAt = mcx ? MCX.mag : [0, 0, 0]; rounds = (() => { let l; if (sr) l = makeSrMagazine(b); else asKs(() => { l = makeMagazine(b, disc); }); return makeRounds(l, material('ammo')); })(); finish(mag); mag.add(rounds); for (const m of mag.children) m.position.set(...magAt);

  // --- hands ---
  // Left hand: C-clamp grip, see js/hand.js. Thumb over the top rail behind the laser, palm against the left side, fingers underneath.
  const left = group(), y = B, Z = G + (mcx ? MCX.hold : sr ? SR.hold : 0.132), H1 = mcx ? MCX.hand : HAND, joints = handBones(H1); let skin = 0, rig = null;
  { const plain = mcx || sr, kept = H1.skins ??= {}, skinOf = kept[[y, Z, plain]] ??= handSkin([0, y, Z], plain ? () => 1 : glovePadding, H1);      // built once for each place it holds
    skin = skinOf.triangles; rig = handRig(skinOf, material, [0, y, Z], joints); left.add(...rig.meshes, ...rig.bones); }
  { const [wx, wy, wz] = H1.wrist, W = [wx, y + wy, Z + wz]; leftForearm(b, W, W.map((v, i) => v + H1.elbow[i])); }
  finish(left);

  // Right hand: on the pistol grip, first finger on the trigger, see RIFLE_RIGHT in js/hand.js. All rifles share one skin, because it takes a moment to build.
  const right = group(), H = RIFLE_RIGHT; right.position.set(GRIP_AT[0], GRIP_AT[1] - low, GRIP_AT[2]); const own = H.skin ??= handSkin([0, 0, 0], () => 1, H); skin += own.triangles; const rightRig = handRig(own, material, [0, 0, 0], H.bones()); right.add(...rightRig.meshes, ...rightRig.bones);
  { const W = H.bones().wrist.toArray(), E = W.map((v, i) => v + H.elbow[i]), at = k => W.map((v, i) => v + (E[i] - v) * k), wide = [-0.1, 0.9, 0.55];
    limb('gloveDark', [[...at(-0.05), 0.034, 0.0255, 0.85], [...at(-0.04), 0.0352, 0.0268, 1.1], [...at(0.03), 0.0346, 0.026, 1.05]], 12, wide, { cap0: true }); jacketSleeve(limb, at, wide, H.sleeve); }
  finish(right);
  return { selector, mag, rounds, left, right, sights: { xps, vortex }, scope: scope && { lens: scope.lens, group: scopeAt }, module: !sr, setSight, grip: new THREE.Vector3(0, y, Z), pose: rig.pose, finger: rightRig.pose, joints, magAt, turned: H1.turned || null, triangles: b.triangles + skin };
}
