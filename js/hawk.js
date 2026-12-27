// The Black Hawk (UH-60) that comes to pick you up. Decoration only: it stops no bullets and enemies ignore it. It flies in over the house after you take the documents and hovers with a rope that ends exactly on the exit.
// delay: seconds after taking the documents. fly: seconds it needs to arrive. from: how far away it appears. high: height of its wheels at the start and while hovering. turn: how far it turns sideways at the end. drop: seconds the rope needs to fall
// loud: volume of the rotor right below it. near: metres within which it stays that loud. fade: how fast it gets quieter further away. indoors: volume and muffling inside the house
const HAWK = { delay: 5, fly: 7, from: 95, high: [28, 13], turn: 1.15, drop: 1.3, spin: 27, loud: 0.7, near: 15, fade: 1.5, indoors: [0.6, 420], beam: [1.62, 2.02, -0.1] };      // beam: where the rope hangs, seen from the helicopter

// Collects surfaces per texture. Edges sharper than about 45 degrees stay sharp, the rest is smooth.
function hawkParts(material) {
  let heap = {}, count = 0; const V = (...a) => new THREE.Vector3(...a), TAU = Math.PI * 2, mean = P => P.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / P.length);
  // P: points. F: [[a, b, c, (d)], point inside the body] or [corners, direction, true]. o: s shade, uv one per point, crease, inner: seen from the inside, ref(p): the point inside the body for the surface at p
  function part(m, P, F, o = {}) {
    const h = heap[m] ??= { p: [], n: [], u: [], c: [] }, T = [], at = {}, key = p => Math.round(p.x * 4e3) + ',' + Math.round(p.y * 4e3) + ',' + Math.round(p.z * 4e3), keys = P.map(key), A = V(), B = V();
    for (const [f, ref, way] of F) for (let k = 2; k < f.length; k++) {
      let t = [f[0], f[k - 1], f[k]]; const n = A.copy(P[t[1]]).sub(P[t[0]]).cross(B.copy(P[t[2]]).sub(P[t[0]])).clone(); if (n.lengthSq() < 1e-14) continue;
      const at3 = mean(t.map(i => P[i])), out = way ? ref : at3.clone().sub(o.ref ? o.ref(at3) : ref); if (n.dot(out) < 0 !== !!o.inner) { t = [t[0], t[2], t[1]]; n.negate(); } const u = n.clone().normalize(), q = { t, n, u }; T.push(q); for (const i of new Set(t.map(i => keys[i]))) (at[i] ??= []).push(q);
    }
    for (const { t, u } of T) { const x = Math.abs(u.x), y = Math.abs(u.y), z = Math.abs(u.z); for (const i of t) {
      const p = P[i], n = V(); for (const q of at[keys[i]]) if (q.u.dot(u) > (o.crease ?? 0.7)) n.add(q.n); n.normalize(); const uv = o.uv ? o.uv[i] : x > y && x > z ? [p.z, p.y] : y > z ? [p.z, p.x] : [p.x, p.y], s = typeof o.s === 'function' ? o.s(p) : o.s ?? 1;
      h.p.push(p.x, p.y, p.z); h.n.push(n.x, n.y, n.z); h.u.push(...uv); h.c.push(s, s, s); } }
  }
  // closed rings of points, joined one after the other
  function loft(m, rings, o = {}) {
    const n = rings[0].length, P = rings.flat(), mid = rings.map(mean), F = []; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { if (o.skip && o.skip(i, j)) continue; const a = j * n + i, b = j * n + (i + 1) % n; F.push([[a, b, b + n, a + n], mid[j].clone().add(mid[j + 1]).multiplyScalar(0.5)]); }
    for (const [on, j, k] of [[o.cap0, 0, 1], [o.cap1, rings.length - 1, rings.length - 2]]) if (on) F.push([rings[j].map((_, i) => j * n + i), mid[k]]);
    part(m, P, F, o);
  }
  // a round thing around an axis: profile [[radius, distance along the axis], ...]
  function turned(m, c, axis, profile, n, o) { const d = V(...axis).normalize(), x = (Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(), y = d.clone().cross(x); loft(m, profile.map(([r, t]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return V(...c).addScaledVector(d, t).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r); })), o); }
  // a pipe through points. r: a number or one per point
  function tube(m, pts, r, n = 6, o = {}) {
    pts = pts.map(p => p.isVector3 ? p : V(...p)); let x = null; loft(m, pts.map((p, i) => { const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(); x = x ? x.addScaledVector(d, -x.dot(d)).normalize() : (Math.abs(d.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0)).cross(d).normalize(); x = x.clone(); const y = d.clone().cross(x), R = Array.isArray(r) ? r[i] : r; return Array.from({ length: n }, (_, k) => { const a = (k + 0.5) / n * TAU; return p.clone().addScaledVector(x, Math.cos(a) * R).addScaledVector(y, Math.sin(a) * R); }); }), { cap0: true, cap1: true, ...o });
  }
  const box = (m, x0, x1, y0, y1, z0, z1, o = {}) => { const c = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), e = new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0); loft(m, [z0, z1].map(z => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => V(x, y, z).sub(c).applyEuler(e).add(c))), { cap0: true, cap1: true, ...o }); };
  // a wing: sections [middle, chord, thickness], front and up are directions
  const wing = (m, sections, front, up, o = {}) => { const f = V(...front).normalize(), u = V(...up).normalize(); loft(m, sections.map(([c, w, t]) => [[0.5, 0], [0.42, 0.62], [0.22, 1], [-0.12, 0.8], [-0.5, 0.08], [-0.5, -0.08], [-0.12, -0.8], [0.22, -1], [0.42, -0.62]].map(([a, b]) => V(...c).addScaledVector(f, a * w).addScaledVector(u, b * t / 2))), { cap0: true, cap1: true, crease: 0.3, ...o }); };
  // a bent patch between four corners [a, b], which `on` puts on a surface; with an optional frame
  function patch(m, corners, on, nu, nv, out, o = {}) {
    const [a, b, c, d] = corners, mixed = (u, v) => [0, 1].map(k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v), P = [], F = [], uv = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(V(...on(...mixed(i / nu, j / nv)))); uv.push([i / nu, j / nv]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; F.push([[q, q + 1, q + nu + 2, q + nu + 1], V(...out), true]); } part(m, P, F, { ...o, uv: o.fit ? uv : null });
    if (o.frame) { const L = []; const go = (u0, v0, u1, v1, n) => { for (let k = 0; k < n; k++) L.push(V(...on(...mixed(u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n)))); }; go(0, 0, 1, 0, 2); go(1, 0, 1, 1, 2); go(1, 1, 0, 1, 2); go(0, 1, 0, 0, 2); tube(o.frame, [...L, L[0]], 0.021, 4, { s: 0.8, cap0: false, cap1: false }); }
  }
  function finish(to, name) {
    for (const m in heap) { const h = heap[m], g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', h.p, 3], ['normal', h.n, 3], ['uv', h.u, 2], ['color', h.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); count += h.p.length / 9; const q = new THREE.Mesh(g, material(m)); q.castShadow = q.receiveShadow = true; to.add(q); }
    heap = {}; to.userData.part = () => name; return to;
  }
  return { V, part, loft, turned, tube, box, wing, patch, finish, get triangles() { return count; } };
}

// The model. The nose points along +z, the ground is at y = 0 under its wheels, its left side is +x. Real sizes in metres: 15.3 m long, rotor 16.4 m across.
function makeHawkModel(material) {
  const b = hawkParts(material), { V, loft, turned, tube, box, wing, patch, finish } = b, root = new THREE.Group(), G = 'hawkGreen', D = 'hawkDark', W = 'hawkGlass', I = 'hawkCabin', { between3 } = skinTools(1), both = f => { f(1); f(-1); }, pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  const group = (name, parent = root) => { const g = new THREE.Group(); parent.add(g); return finish(g, name); };

  // --- body: [z, half width, bottom, top, corners: 1 = round, lower = boxier] ---
  const hull = [[4.42, 0.1, 0.99, 1.13, 1], [4.3, 0.38, 0.8, 1.32, 0.9], [4.05, 0.62, 0.66, 1.5, 0.8], [3.6, 0.88, 0.55, 1.68, 0.7], [3.1, 1.04, 0.5, 1.87, 0.6], [2.5, 1.13, 0.47, 2.23, 0.54], [2, 1.17, 0.46, 2.42, 0.5], [1.5, 1.18, 0.46, 2.47, 0.48], [-1.7, 1.18, 0.46, 2.47, 0.48], [-2.4, 1.12, 0.5, 2.46, 0.5], [-3.2, 0.95, 0.68, 2.42, 0.55], [-4.2, 0.68, 0.98, 2.37, 0.6], [-5.5, 0.5, 1.22, 2.32, 0.65], [-7.2, 0.36, 1.42, 2.28, 0.7], [-8.6, 0.27, 1.62, 2.3, 0.75], [-9.1, 0.16, 1.8, 2.28, 0.8]];
  const hullAt = between3([...hull].reverse()), half = [0, 6, 14, 24, 34, 45, 55, 65.8, 73, 81, 89, 97, 105, 113, 120.4, 130, 140, 150, 160, 168, 174], turns = [...half, 180, ...half.slice(1).reverse().map(a => 360 - a)].map(a => a * Math.PI / 180), ring = (q, z) => { const [, w, lo, hi, e] = q; return turns.map(a => V(w * pow(Math.sin(a), e), (lo + hi) / 2 + (hi - lo) / 2 * pow(Math.cos(a), e), z)); };
  const zs = [4.42, 4.37, 4.3, 4.2, 4.05, 3.85, 3.6, 3.35, 3.1, 2.8, 2.5, 2.25, 2, 1.75, 1.5, 1.2, 0.95, 0, -0.95, -1.35, -1.7, -2.05, -2.4, -2.8, -3.2, -3.7, -4.2, -4.8, -5.5, -6.3, -7.2, -8, -8.6, -9.1], DOOR = [0.74, 2.12];
  loft(G, zs.map(z => ring(hullAt(z), z)), { cap0: true, cap1: true, s: p => 0.8 + 0.2 * Math.min(1, Math.max(0, (p.y - 0.5) / 1.2)), skip: (i, j) => { const z = (zs[j] + zs[j + 1]) / 2, a = i >= 21 ? 41 - i : i; return Math.abs(z) < 0.95 && a >= 7 && a < 14; } });
  const sideX = (z, y) => { const [, w, lo, hi, e] = hullAt(z), k = Math.min(1, Math.abs((y - (lo + hi) / 2) / ((hi - lo) / 2))); return w * (1 - k ** (2 / e)) ** (e / 2); }, topY = (z, x) => { const [, w, lo, hi, e] = hullAt(z), k = Math.min(1, Math.abs(x) / w); return (lo + hi) / 2 + (hi - lo) / 2 * (1 - k ** (2 / e)) ** (e / 2); };
  // the housing of engines and gearbox on the roof
  const deck = between3([[2.45, 0.24, 2.2, 2.38, 0.9], [2.1, 0.46, 2.25, 2.6, 0.8], [1.5, 0.58, 2.3, 2.84, 0.7], [0.7, 0.62, 2.3, 3, 0.65], [-0.5, 0.62, 2.3, 3.03, 0.65], [-1.5, 0.58, 2.3, 2.95, 0.7], [-2.5, 0.5, 2.25, 2.8, 0.75], [-3.5, 0.36, 2.2, 2.6, 0.8], [-4.5, 0.18, 2.15, 2.4, 0.9]].reverse());
  loft(G, [2.45, 2.28, 2.1, 1.8, 1.5, 1.1, 0.7, 0.1, -0.5, -1, -1.5, -2, -2.5, -3, -3.5, -4, -4.5].map(z => { const [, w, lo, hi, e] = deck(z); return Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.28319; return V(w * pow(Math.sin(a), e), (lo + hi) / 2 + (hi - lo) / 2 * pow(Math.cos(a), e), z); }); }), { cap0: true, cap1: true });
  // sliding doors, pushed back, with rails; hatches, steps and the dull name on the tail
  const doorX = y => sideX(0, y) + 0.075, levels = [0.68, 0.85, 1.1, 1.4, 1.7, 1.95, 2.1, 2.19];
  both(s => {
    loft(G, [-1.0, -1.06, -2.78, -2.84].map((z, k) => { const c = k % 3 ? 0 : 0.05; return [...levels.map((y, i) => V(s * doorX(y), y + (i ? i === 7 ? -c : 0 : c), z)), ...[...levels].reverse().map((y, i) => V(s * (doorX(y) - 0.04), y + (i ? i === 7 ? c : 0 : -c), z))]; }), { cap0: true, cap1: true });
    for (const y of [0.66, 2.2]) tube(D, [[s * (sideX(0, y) + 0.02), y, 1], [s * (sideX(0, y) + 0.02), y, -2.86]], 0.022, 4); box(D, s * 1.27 - 0.02, s * 1.27 + 0.02, 1.32, 1.36, -1.3, -1.12);
    patch('hawkName', s > 0 ? [[-4.7, 1.72], [-6.9, 1.8], [-6.9, 2.0], [-4.7, 1.96]] : [[-6.9, 1.8], [-4.7, 1.72], [-4.7, 1.96], [-6.9, 2.0]], (z, y) => [s * (sideX(z, y) + 0.008), y, z], 4, 1, [s, 0, 0], { fit: true });
    for (const [z0, z1, y0, y1] of [[-3.0, -3.7, 1.15, 1.75], [2.55, 2.95, 0.75, 1.15]]) patch(G, [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], (z, y) => [s * (sideX(z, y) + 0.012), y, z], 2, 2, [s, 0, 0], { s: 0.78 });
    box(D, s * 1.2 - 0.05, s * 1.2 + 0.05, 0.5, 0.54, 1.72, 2.05); tube(D, [[s * 1.1, 0.6, 1.76], [s * 1.2, 0.52, 1.76]], 0.012, 4); tube(D, [[s * 1.1, 0.6, 2.02], [s * 1.2, 0.52, 2.02]], 0.012, 4);
    for (const z of [1.62, 1.0]) tube(D, [[s * 1.15, 1.35, z], [s * 1.215, 1.4, z], [s * 1.215, 1.6, z], [s * 1.15, 1.65, z]], 0.012, 4);
  });
  for (const [x, z, w, l] of [[0, 2.6, 0.32, 0.5], [0.45, 0.9, 0.25, 0.35], [-0.45, 0.9, 0.25, 0.35], [0, -1.9, 0.4, 0.45], [0, -3.1, 0.22, 0.4]]) { const y = z > -2 ? 0.465 : hullAt(z)[2]; box(G, x - w, x + w, y - 0.014, y + 0.05, z - l, z + l, { s: 0.7 }); }      // hatches in the belly
  box(D, -0.16, 0.16, 0.36, 0.5, -0.32, 0.02); tube(D, [[0, 0.38, -0.15], [0, 0.26, -0.15], [0.07, 0.2, -0.15], [0.03, 0.14, -0.15], [-0.05, 0.17, -0.15]], 0.026, 6);      // cargo hook
  const body = group('Fuselage');

  // --- windows ---
  both(s => {
    const side = (z, y) => [s * (sideX(z, y) + 0.012), y, z], up = (x, z) => [s * x, topY(z, x) + 0.012, z], F = { frame: G };
    patch(W, [[0.06, 3.1], [0.58, 3.02], [0.58, 2.3], [0.06, 2.32]], up, 4, 4, [0, 1, 0.6], F); patch(W, [[0.65, 2.98], [0.95, 2.82], [1.0, 2.42], [0.65, 2.3]], up, 4, 4, [s * 0.6, 1, 0.3], F);
    patch(W, [[2.78, 1.36], [1.72, 1.34], [1.72, 2.16], [2.34, 2.02]], side, 4, 4, [s, 0, 0], F); patch(W, [[3.92, 0.82], [3.3, 0.74], [3.26, 1.12], [3.82, 1.16]], side, 4, 3, [s, 0, 0], F);
    for (const [a, c] of [[1.64, 1.38], [1.32, 1.06]]) patch(W, [[a, 1.36], [c, 1.36], [c, 2.1], [a, 2.1]], side, 1, 4, [s, 0, 0], F);
    for (const [a, c] of [[-1.2, -1.85], [-2.0, -2.65]]) patch(W, [[a, 1.36], [c, 1.36], [c, 2.02], [a, 2.02]], (z, y) => [s * (doorX(y) + 0.01), y, z], 1, 4, [s, 0, 0], F);
    tube(D, [up(0.3, 3.16), up(0.12, 2.95), up(0.1, 2.55)].map(p => [p[0], p[1] + 0.02, p[2]]), 0.01, 4);      // wiper
  });
  group('Windows');

  // --- cabin, seen through the open doors ---
  { const x = 1.1, [y0, y1] = [0.72, 2.2], z0 = -1.6, z1 = 1.35, wall = (P, way, s) => b.part(I, P.map(p => V(...p)), [[[0, 1, 2, 3], V(...way), true]], { s });
    wall([[-x, y0, z0], [x, y0, z0], [x, y0, z1], [-x, y0, z1]], [0, 1, 0], 0.7); wall([[-x, y1, z0], [x, y1, z0], [x, y1, z1], [-x, y1, z1]], [0, -1, 0], 0.9); wall([[-x, y0, z0], [x, y0, z0], [x, y1, z0], [-x, y1, z0]], [0, 0, 1], 0.8); wall([[-x, y0, z1], [x, y0, z1], [x, y1, z1], [-x, y1, z1]], [0, 0, -1], 0.8);
    both(s => { for (const [a, c] of [[z0, -0.95], [0.95, z1]]) wall([[s * x, y0, a], [s * x, y0, c], [s * x, y1, c], [s * x, y1, a]], [-s, 0, 0], 0.7); box(G, s * 1.12 - 0.05, s * 1.12 + 0.05, 2.1, 2.2, -0.97, 0.97, { s: 0.75 }); box(D, s * 1.12 - 0.055, s * 1.12 + 0.055, 0.68, 0.75, -0.97, 0.97); for (const z of [-0.96, 0.96]) box(G, s * 1.12 - 0.05, s * 1.12 + 0.05, 0.72, 2.14, z - 0.02, z + 0.02, { s: 0.75 }); });
    for (const x of [-0.72, -0.24, 0.24, 0.72]) for (const [z, w] of [[-1.3, 1], [1.05, -1]]) { box('hawkSeat', x - 0.2, x + 0.2, 1.08, 1.14, z - 0.2, z + 0.2); box('hawkSeat', x - 0.2, x + 0.2, 1.16, 1.85, z - w * 0.2 - 0.025, z - w * 0.2 + 0.025, { rx: -w * 0.08 }); for (const q of [-0.18, 0.18]) tube(D, [[x + q, 0.73, z + w * 0.17], [x + q, 1.1, z + w * 0.17], [x + q, 1.1, z - w * 0.2], [x + q, 2.18, z - w * 0.24]], 0.014, 3); }      // folding seats
    tube(D, [[-1.0, HAWK.beam[1], -0.1], [HAWK.beam[0] + 0.06, HAWK.beam[1], -0.1]], 0.045, 8); tube(D, [[0.75, 2.2, -0.1], [0.75, HAWK.beam[1], -0.1]], 0.03, 6); tube(D, [[1.2, HAWK.beam[1], -0.1], [1.0, 2.2, 0.35]], 0.02, 5); tube(D, [[1.2, HAWK.beam[1], -0.1], [1.0, 2.2, -0.55]], 0.02, 5); turned(D, [HAWK.beam[0], HAWK.beam[1] - 0.12, -0.1], [0, 1, 0], [[0.03, -0.06], [0.07, -0.04], [0.07, 0.06], [0.03, 0.12]], 8, { cap0: true });      // the bar that carries the rope
  }
  const cabin = group('Cabin');

  // --- engines: housings, air intakes, exhausts turned outwards ---
  both(s => {
    const x = s * 0.86, y = 2.68; turned(G, [x, y, 0], [0, 0, 1], [[0.2, 0.82], [0.255, 0.79], [0.285, 0.66], [0.315, 0.3], [0.335, -0.3], [0.33, -0.95], [0.3, -1.4], [0.25, -1.7]], 16, { cap1: true }); turned(D, [x, y, 0], [0, 0, 1], [[0.2, 0.82], [0.17, 0.74], [0.15, 0.6]], 14, { cap1: true, s: 0.6, inner: true });
    turned(G, [x, y, 0], [0, 0, 1], [[0.03, 0.95], [0.1, 0.86], [0.13, 0.7], [0.13, 0.6]], 8, { cap0: true });
    const rect = (cx, cy, z, w, h, q = 0.6) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.28319; return V(cx + w * pow(Math.sin(a), q), cy + h * pow(Math.cos(a), q), z); });
    loft(G, [rect(x, y, -1.5, 0.27, 0.27), rect(x, y + 0.02, -1.75, 0.28, 0.29), rect(s * 0.94, y + 0.03, -2.2, 0.27, 0.27), rect(s * 1.06, y + 0.02, -2.6, 0.24, 0.23), rect(s * 1.13, y + 0.01, -2.78, 0.23, 0.22)], { s: 0.85 }); loft(D, [rect(s * 1.13, y + 0.01, -2.78, 0.23, 0.22), rect(s * 1.125, y + 0.01, -2.75, 0.19, 0.18), rect(s * 1.0, y + 0.01, -2.45, 0.17, 0.16)], { cap1: true, s: 0.5, inner: true });
    for (const z of [-0.1, -0.85]) turned(D, [x, y, z], [0, 0, 1], [[0.33, -0.015], [0.345, -0.012], [0.345, 0.012], [0.33, 0.015]], 16, { s: 1.3 });      // bands around the housing
    for (let k = 0; k < 5; k++) box(D, s * 0.6 - 0.02, s * 0.6 + 0.02, 2.62, 2.86, -1.9 - k * 0.12, -1.85 - k * 0.12, { rx: 0.4 });      // cooling slots
  });
  group('Engines');

  // --- main rotor: turns around the y axis ---
  tube(D, [[0, 2.95, 0], [0, 3.62, 0]], 0.11, 10); turned(G, [0, 2.95, 0], [0, 1, 0], [[0.5, 0], [0.42, 0.08], [0.26, 0.14], [0.16, 0.16]], 16); const mast = group('Main rotor');
  const hub = new THREE.Group(), rotor = new THREE.Group(); hub.position.set(0, 3.66, 0); hub.rotation.x = 0.05; root.add(hub); hub.add(rotor);
  turned(D, [0, 0, 0], [0, 1, 0], [[0.2, -0.13], [0.33, -0.08], [0.33, 0.06], [0.2, 0.11], [0.12, 0.2], [0.12, 0.26]], 14, { cap0: true, cap1: true }); turned('hawkSteel', [0, -0.42, 0], [0, 1, 0], [[0.14, -0.05], [0.34, -0.04], [0.34, 0.03], [0.14, 0.05]], 14);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, dx = Math.cos(a), dz = -Math.sin(a), at = (r, y, q = 0) => [dx * r - dz * q, y, dz * r + dx * q];      // q: towards the back of the blade
    tube(D, [at(0.25, 0), at(0.55, 0), at(0.8, 0.005), at(1.15, 0.01)], [0.11, 0.095, 0.075, 0.06], 8); tube('hawkSteel', [at(0.3, 0.02, 0.2), at(0.85, 0.02, 0.15)], 0.035, 6); tube('hawkSteel', [at(0.34, -0.4, -0.05), at(0.5, -0.03, -0.17)], 0.022, 5); tube(D, [at(0.5, -0.03, -0.17), at(0.7, 0, -0.05)], 0.035, 5); wing(D, [[at(0.12, 0.23), 0.16, 0.05], [at(0.42, 0.23), 0.1, 0.05], [at(0.52, 0.23), 0.2, 0.08], [at(0.62, 0.23), 0.14, 0.06]], [dz, 0, -dx], [0, 1, 0]);
    wing('hawkBlade', [[1.0, 0.16, 0.07], [1.25, 0.36, 0.075], [1.6, 0.53, 0.07], [3.2, 0.53, 0.062], [5, 0.53, 0.058], [6.6, 0.53, 0.054], [7.7, 0.53, 0.05], [7.95, 0.5, 0.045, 0.06], [8.18, 0.34, 0.03, 0.2]].map(([r, w, t, q]) => [at(r, 0.0052 * r * r, q || 0), w, t]), [dz, 0, -dx], [0, 1, 0]);
  }
  finish(rotor, 'Main rotor');

  // --- tail: fin, stabiliser and the small rotor on its right side ---
  wing(G, [[[0, 1.95, -8.75], 1.5, 0.3], [[0, 2.35, -8.95], 1.65, 0.32], [[0, 2.9, -9.3], 1.35, 0.28], [[0, 3.6, -9.75], 1.15, 0.25], [[0, 4.25, -10.15], 1.05, 0.24], [[0, 4.5, -10.32], 0.8, 0.14]], [0, 0, 1], [1, 0, 0]);
  { const t = 0.55, f = [0, Math.sin(t), Math.cos(t)], u = [0, Math.cos(t), -Math.sin(t)]; wing(G, [-2.19, -2.12, -1.1, -0.15, 0.15, 1.1, 2.12, 2.19].map(x => [[x, 2.12, -9.55], Math.abs(x) > 2.15 ? 0.6 : 1.12 - Math.abs(x) * 0.1, Math.abs(x) > 2.15 ? 0.03 : 0.11]), f, u); }      // hangs down at the back while hovering
  turned(D, [0.02, 2.12, -9.55], [1, 0, 0], [[0.1, -0.2], [0.1, 0.2]], 8, { cap0: true, cap1: true }); turned(G, [-0.05, 4.05, -10.05], [-1, 0, 0.0], [[0.2, 0], [0.19, 0.12], [0.12, 0.24]], 10, { cap1: true });
  const tail = group('Tail'), tilt = new THREE.Group(), small = new THREE.Group(); tilt.position.set(-0.36, 4.05, -10.05); tilt.rotation.z = 0.3; root.add(tilt); tilt.add(small);
  turned(D, [0, 0, 0], [-1, 0, 0], [[0.1, -0.12], [0.13, -0.02], [0.13, 0.05], [0.06, 0.12]], 10, { cap0: true, cap1: true });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4, y = Math.cos(a), z = Math.sin(a); wing('hawkBlade', [[0.12, 0.09, 0.05], [0.32, 0.12, 0.05], [0.42, 0.25, 0.04], [1.0, 0.25, 0.035], [1.6, 0.25, 0.028], [1.68, 0.18, 0.015]].map(([r, w, t]) => [[-0.02, y * r, z * r], w, t]), [0.12, -z, y], [1, 0, 0]); }
  finish(small, 'Tail rotor');

  // --- landing gear ---
  const wheel = (x, y, z, r, w) => { turned('hawkTyre', [x, y, z], [1, 0, 0], [[r * 0.55, -w * 0.42], [r * 0.82, -w * 0.5], [r * 0.96, -w * 0.38], [r, -w * 0.15], [r, w * 0.15], [r * 0.96, w * 0.38], [r * 0.82, w * 0.5], [r * 0.55, w * 0.42]], 18, { ref: p => { const d = V(0, p.y - y, p.z - z).setLength(r * 0.75); return d.add(V(x, y, z)); } }); for (const s of [-1, 1]) turned('hawkSteel', [x, y, z], [s, 0, 0], [[r * 0.56, w * 0.4], [r * 0.48, w * 0.3], [r * 0.2, w * 0.34], [r * 0.16, w * 0.46]], 12, { cap1: true, ref: p => V(x - s, p.y, p.z) }); };
  both(s => {
    wheel(s * 1.4, 0.33, 1.25, 0.33, 0.24); tube(G, [[s * 0.95, 0.92, 2.25], [s * 1.18, 0.62, 1.75], [s * 1.24, 0.36, 1.25]], [0.09, 0.08, 0.075], 8); tube(G, [[s * 1.1, 1.85, 1.02], [s * 1.2, 1.1, 1.12]], 0.085, 10); tube('hawkSteel', [[s * 1.2, 1.12, 1.12], [s * 1.245, 0.45, 1.22]], 0.05, 8); tube(D, [[s * 1.18, 0.33, 1.25], [s * 1.45, 0.33, 1.25]], 0.05, 8);
    tube(D, [[s * 1.22, 1.0, 1.05], [s * 1.31, 0.72, 1.0], [s * 1.27, 0.4, 1.12]], 0.014, 4); turned(G, [s * 1.12, 1.88, 1.02], [s, 0, 0], [[0.14, 0], [0.13, 0.08], [0.07, 0.13]], 10, { cap1: true });      // brake hose, upper mount
  });
  wheel(0, 0.22, -7.75, 0.22, 0.17); both(s => tube(G, [[s * 0.05, 0.75, -7.55], [s * 0.13, 0.55, -7.65], [s * 0.13, 0.22, -7.75]], 0.032, 6)); tube(G, [[0, 1.5, -7.0], [0, 0.78, -7.52]], 0.07, 8); tube('hawkSteel', [[0, 1.55, -7.75], [0, 0.72, -7.58]], 0.042, 8);
  group('Landing gear');

  // --- antennas, pitot tubes, wire cutters, flare launchers ---
  for (const [y, z, h, c, d] of [[0.47, 3.0, 0.24, 0.2, -1], [0.47, -1.1, 0.2, 0.26, -1], [1.05, -4.4, 0.3, 0.2, -1], [2.35, -5.2, 0.34, 0.2, 1], [2.86, -2.2, 0.3, 0.18, 1]]) wing(D, [[[0, y, z], c, 0.025], [[0, y + d * h, z - 0.1], c * 0.55, 0.015]], [0, 0, 1], [1, 0, 0]);
  wing(D, [[[0, 2.3, 2.42], 0.34, 0.04], [[0, 2.72, 2.3], 0.16, 0.03], [[0, 2.98, 2.5], 0.1, 0.02]], [0, 0, 1], [1, 0, 0]); wing(D, [[[0, 0.66, 3.85], 0.34, 0.04], [[0, 0.3, 3.95], 0.12, 0.02]], [0, 0, 1], [1, 0, 0]);
  both(s => { tube(D, [[s * 0.55, 2.42, 1.95], [s * 0.55, 2.62, 1.98], [s * 0.55, 2.66, 2.3]], 0.018, 5); box(D, s * 0.62 - 0.09, s * 0.62 + 0.09, 1.55, 1.85, -4.55, -4.2, { ry: s * 0.18, s: 1.2 }); });
  { const P = [[-0.78, 1.75, -4.0], [-0.62, 1.85, -5.4], [-0.52, 1.9, -6.8], [-0.44, 1.95, -8.2]]; tube(D, P, 0.018, 5); for (const [, y, z] of P) tube(D, [[-(sideX(z, y) - 0.02), y, z], [-(sideX(z, y) + 0.17), y, z]].map((p, i) => i ? [P.find(q => q[2] === z)[0], y, z] : p), 0.014, 4); }      // long wire antenna on the right
  turned(D, [0, 0.5, 3.45], [0, -1, 0], [[0.13, 0], [0.14, 0.1], [0.09, 0.19], [0.02, 0.22]], 12, { cap1: true }); turned('hawkGlass', [0, 0.47, 1.9], [0, -1, 0], [[0.11, 0], [0.11, 0.05], [0.07, 0.08]], 12, { cap1: true });      // sensor and landing light
  group('Antennas and equipment');
  return { root, rotor, small, cabin, triangles: b.triangles };
}

// The helicopter in the game, with rope, dust, lights and the haze of the turning blades
function makeHawk(scene, art) {
  const still = m => { m.defines = { NO_SNAP: '' }; return m; }, mats = {}, cache = n => mats[n] ??= still(new THREE.MeshLambertMaterial({ map: art.tex[n], vertexColors: true, shadowSide: THREE.DoubleSide })), m = makeHawkModel(cache), g = new THREE.Group(), V = (...a) => new THREE.Vector3(...a), clamp = v => Math.max(0, Math.min(1, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  g.rotation.order = 'YXZ'; g.add(m.root); g.visible = false; scene.add(g); for (const p of [m.rotor, m.small]) p.traverse(o => { o.castShadow = false; });
  const haze = (r0, r1, parent, flat, power) => { const n = 72, q = new THREE.RingGeometry(r0, r1, n, 1), c = []; if (flat) q.rotateX(-Math.PI / 2); else q.rotateY(Math.PI / 2); for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const k = (i / n * 4) % 1; c.push(0.012, 0.013, 0.015, power * (0.3 + 0.7 * k ** 2)); } q.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); const o = new THREE.Mesh(q, still(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }))); o.renderOrder = 2; if (flat) o.position.y = 0.16; parent.add(o); return o; };
  haze(1.2, 8.15, m.rotor, true, 0.2); haze(0.4, 1.66, m.small, false, 0.25);
  // red on its left, green on its right, white at the tail, and a red one that blinks
  const lights = [[0xff2814, 1.27, 1.0, 1.9, 1.7], [0x20ff60, -1.27, 1.0, 1.9, 1.7], [0xfff0d8, 0, 4.55, -10.78, 1.3], [0xff2010, 0, 0.34, -2.4, 2.4]].map(([color, x, y, z, size]) => { const s = new THREE.Sprite(still(new THREE.SpriteMaterial({ map: art.tex.hawkGlow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); s.position.set(x, y, z); s.scale.setScalar(size); s.renderOrder = 3; g.add(s); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color, fog: false })); bulb.position.copy(s.position); g.add(bulb); s.bulb = bulb; return s; });

  // the rope: rings that follow a swaying line, and the loose end on the ground
  const N = 26, S = 7, R = 0.03, rope = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1, S, N, true), cache('hawkRope')), ropeP = rope.geometry.attributes.position; rope.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(ropeP.count * 3).fill(1), 3)); { const uv = rope.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.19, uv.getY(i) * 15); } rope.frustumCulled = false; rope.castShadow = true; rope.visible = false; scene.add(rope);
  const coil = new THREE.Group(), kit = hawkParts(cache); kit.tube('hawkRope', Array.from({ length: 44 }, (_, i) => { const k = i / 43, a = k * 15, r = 0.05 + 0.2 * k ** 0.7 + 0.02 * Math.sin(a * 2.3); return [Math.cos(a) * r, 0.035 + 0.035 * Math.abs(Math.sin(a * 0.9 + 1)) * (1 - k), Math.sin(a) * r]; }), R, 6); kit.finish(coil, 'Rope'); coil.visible = false; scene.add(coil);

  // dust that the wind of the blades pushes outwards along the ground: flat pictures that face the camera
  const puffs = 34, dustG = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); dustG.index = quad.index; dustG.setAttribute('position', quad.attributes.position); dustG.setAttribute('uv', quad.attributes.uv); { let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; dustG.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: puffs * 4 }, r)), 4)); } dustG.instanceCount = puffs;
  const dustU = { time: { value: 0 }, power: { value: 0 }, tint: { value: new THREE.Color() }, dots: PSX.dots }, dust = new THREE.Mesh(dustG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: dustU,
    vertexShader: `attribute vec4 seed; uniform float time; varying vec2 at; varying float life, own; void main() {
      life = fract(seed.x + time * (0.28 + 0.16 * seed.y)); own = seed.w; at = uv * 2.0 - 1.0; float a = seed.z * 6.2832 + life * 0.5, r = 0.9 + 5.4 * life * (0.7 + 0.5 * seed.w), size = (0.7 + 2.0 * life) * (0.7 + 0.6 * seed.y);
      vec4 p = modelViewMatrix * vec4(cos(a) * r, 0.12 + size * 0.22 + life * 0.25, sin(a) * r, 1.0); p.xy += position.xy * vec2(size, size * 0.55); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float power, dots; uniform vec3 tint; varying vec2 at; varying float life, own; void main() {
      float lump = sin(at.x * 5.0 + own * 40.0) * sin(at.y * 4.0 + own * 17.0 + at.x * 2.0) * 0.18, a = smoothstep(1.0, 0.15, length(at) + lump) * smoothstep(0.0, 0.15, life) * (1.0 - life) * power;
      vec2 d = mod(floor(gl_FragCoord.xy / dots), 4.0), lo = mod(d, 2.0), hi = floor(d / 2.0); float b = (mod(lo.x + lo.y, 2.0) * 2.0 + lo.y) * 4.0 + mod(hi.x + hi.y, 2.0) * 2.0 + hi.y;
      gl_FragColor = vec4(tint, floor(a * 12.0 + (b + 0.5) / 16.0) / 12.0); }` })); dust.frustumCulled = false; dust.visible = false; scene.add(dust);

  let t = 0, dark = true; const top = V(), end = V(), beam = V(...HAWK.beam), turn = new THREE.Euler(0, 0, 0, 'YXZ');
  // dt is 0 while the game is paused
  function update(dt) {
    if (!life.docs) { t = 0; g.visible = rope.visible = coil.visible = dust.visible = false; return; }
    t += dt; const now = t - HAWK.delay; g.visible = now >= 0; if (now < 0) { rope.visible = coil.visible = dust.visible = false; return; }
    // over the house towards the exit, slowing down with the nose up, then turning its side to the player
    const e = exitPoint(), u = clamp(now / HAWK.fly), away = Math.hypot(e.x - 6, e.z + 5), dx = (e.x - 6) / away, dz = (e.z + 5) / away, far = HAWK.from * (1 - u) ** 2.3, hover = ease((now - HAWK.fly + 1.5) / 2.5), bob = k => Math.sin(now * k + k * 5) * hover, side = ease((u - 0.5) / 0.5);
    g.rotation.set(0.07 * (1 - ease(u * 3)) - 0.24 * Math.exp(-(((u - 0.62) / 0.2) ** 2)) + 0.012 * bob(0.9), Math.atan2(dx, dz) + HAWK.turn * side + 0.02 * bob(0.37), -0.16 * Math.exp(-(((u - 0.74) / 0.13) ** 2)) + 0.018 * bob(0.7));
    turn.copy(g.rotation); top.copy(beam).applyEuler(turn); g.position.set(e.x - top.x - dx * far + 0.16 * bob(0.53), HAWK.high[1] + (HAWK.high[0] - HAWK.high[1]) * (1 - ease(u * 1.08)) + 0.13 * bob(0.8), e.z - top.z - dz * far + 0.16 * bob(0.43));
    m.rotor.rotation.y = (m.rotor.rotation.y + HAWK.spin * dt) % 6.28319; m.small.rotation.x = (m.small.rotation.x + HAWK.spin * 2.7 * dt) % 6.28319;
    lights.forEach((l, i) => { const on = i < 3 || now * 0.9 % 1 < 0.12; l.material.opacity = on ? dark ? 1 : 0.45 : 0; l.bulb.visible = on; });
    const fall = clamp((now - HAWK.fly) / HAWK.drop) ** 1.7; rope.visible = fall > 0; coil.visible = fall >= 1; coil.position.set(e.x, 0, e.z);
    if (rope.visible) {
      top.add(g.position); end.set(e.x, 0.03, e.z).sub(top); const loose = 1 - fall, sway = 0.1 + 0.5 * loose;
      for (let j = 0; j <= N; j++) { const k = j / N, w = Math.sin(k * Math.PI * (1 - loose * 0.5)), x = top.x + end.x * k * fall + w * sway * Math.sin(now * 1.3 - k * 3), y = top.y + end.y * k * fall, z = top.z + end.z * k * fall + w * sway * Math.sin(now * 1.05 - k * 4 + 1); for (let i = 0; i <= S; i++) { const a = i / S * 6.28319; ropeP.setXYZ(j * (S + 1) + i, x + Math.sin(a) * R, y, z + Math.cos(a) * R); } } ropeP.needsUpdate = true;
    }
    dust.position.set(e.x, 0, e.z); dustU.time.value = now; dustU.power.value = (dark ? 0.4 : 0.62) * ease((now - HAWK.fly + 2.5) / 3); dust.visible = dustU.power.value > 0;
  }
  return { update, group: g, rope, coil, dust, model: m, triangles: m.triangles, setTime(name) { dark = name === 'night'; cache('hawkCabin').emissive.set(dark ? 0x2a0804 : 0); cache('hawkSeat').emissive.set(dark ? 0x1c0503 : 0); dustU.tint.value.set(PSX.bleak.value ? dark ? 0x1c1c1d : 0x80807c : dark ? 0x17171a : 0xc4b08e); }, get place() { return g.visible ? g.position : null; }, get time() { return t; } };
}

// The helicopter that just dropped you off: only its sound, flying away from the house behind you at the start of every mission.
// near: metres away when you start. speed: metres per second at the start. faster: how much it speeds up every second. high: height at the start, and climb in metres per second. time: seconds until you can't hear it any more. loud: how much louder than the pickup helicopter at the same distance, so it stands out from the background sounds
const LEAVE = { near: 26, speed: 6, faster: 0.8, high: 14, climb: 2, time: 22, loud: 2.5 };
const leaving = { x: 0, y: 0, z: 0, share: 1 };
function leavingHawk() {      // it follows the mission clock, so it waits while the game is paused (main.js keeps it silent in the menus) and starts again with a new mission
  const t = life.time; if (life.over || life.docs || t >= LEAVE.time) return null;
  const s = LEVEL.starts?.[life.start] || LEVEL.start, dx = s.x - 6, dz = s.z + 5, away = Math.hypot(dx, dz), far = LEAVE.near + LEAVE.speed * t + LEAVE.faster * t * t / 2, k = Math.min(1, (LEAVE.time - t) / 8);
  return Object.assign(leaving, { x: s.x + dx / away * far, y: LEAVE.high + LEAVE.climb * t, z: s.z + dz / away * far, share: LEAVE.loud * k * k * (3 - 2 * k) });      // share: the last seconds fade to silence
}

// The rotor sound: one endless loop of blade beats, wind and turbine. Louder and brighter the closer you are, muffled inside the house
function makeHawkSound(ac, out) {
  const rate = ac.sampleRate, beats = 48, beat = Math.round(rate / (HAWK.spin * 4 / 6.28319)), n = beats * beat, buffer = ac.createBuffer(1, n, rate), d = buffer.getChannelData(0);
  const rough = new Float32Array(n); for (let i = 0; i < n; i++) rough[i] = Math.random() * 2 - 1;
  let a = 0, b = 0, c = 0; const each = Array.from({ length: beats }, (_, i) => 0.86 + (i % 4 === 1 ? 0.12 : 0) + Math.random() * 0.12);
  for (let i = -beat * 2; i < n; i++) {      // starts a little early, so the end fits the beginning
    const w = rough[(i + n) % n], q = ((i + n) % n) / beat, k = q % 1, v = each[Math.floor(q) % beats]; a += 0.018 * (w - a); b += 0.11 * (w - b); c += 0.45 * (w - c); if (i < 0) continue;
    const s = k * beat / rate, thump = Math.sin(6.28319 * (62 * s + 1.1 * (1 - Math.exp(-s * 55)))) * Math.exp(-s * 38) * (1 - Math.exp(-s * 900)), slap = b * Math.exp(-(((k - 0.07) / 0.1) ** 2)) * 1.5, whoosh = b * 0.34 * (0.35 + 0.65 * Math.exp(-(((k - 0.3) / 0.22) ** 2)));
    d[i] = (thump * 0.95 + slap) * v + whoosh + a * 1.4 + (c - b) * 0.05;
  }
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] /= top;
  const source = ac.createBufferSource(), tone = ac.createBiquadFilter(), gain = ac.createGain(), pan = ac.createStereoPanner ? ac.createStereoPanner() : null, whine = ac.createOscillator(), whineGain = ac.createGain();
  source.buffer = buffer; source.loop = true; tone.type = 'lowpass'; tone.frequency.value = 800; gain.gain.value = 0; whine.type = 'triangle'; whine.frequency.value = 1240; whineGain.gain.value = 0.012; source.connect(tone); whine.connect(whineGain).connect(tone); tone.connect(gain); if (pan) gain.connect(pan).connect(out); else gain.connect(out); source.start(); whine.start();
  // place: where it is, or null. playing: false in the menu, where it drops to a murmur
  return { gain, update(place, playing, inside) {
    const now = ac.currentTime; if (!place) { gain.gain.setTargetAtTime(0, now, 0.15); return; }
    const dx = place.x - head.x, dz = place.z - head.z, far = Math.hypot(dx, dz, place.y + 2 - head.y), v = Math.min(1, HAWK.near / far) ** HAWK.fade;
    gain.gain.setTargetAtTime(HAWK.loud * v * (place.share ?? 1) * (inside ? HAWK.indoors[0] : 1) * (playing ? 1 : 0.3), now, 0.18); tone.frequency.setTargetAtTime(inside ? HAWK.indoors[1] : 700 + 5200 * v, now, 0.18);
    if (pan) pan.pan.setTargetAtTime(Math.max(-0.7, Math.min(0.7, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(6, Math.hypot(dx, dz)))), now, 0.08);
  } };
}
