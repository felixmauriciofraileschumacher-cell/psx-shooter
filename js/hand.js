// The left hand in a C-clamp grip. Bones first (typical adult lengths), then one continuous skin around them.
// The rifle's own shape is cut out of the hand, so palm, thumb and fingers press flat against it with no gap.
// x is measured from the middle of the barrel, y up from the bore, z along it (minus is forward).
const HAND = {
  moves: true,      // this hand has a skeleton (see handRig), so its skin is complete, also where it touches the rifle
  cell: 0.0042,      // skin detail in metres; smaller = more triangles
  // The grip: joint positions in metres, made with the hand editor (hand.html) so that every joint bends like a real one.
  // fingers, first to little: [back of the palm, knuckle, middle joint, tip joint, tip]. thumb: [base, knuckle, joint, tip]
  grip: {
    fingers: [
      [[-0.0614, -0.0227, 0.0178], [-0.0149, -0.0311, -0.0312], [0.0151, -0.0286, -0.0572], [0.0276, -0.0101, -0.0581], [0.0282, 0.0013, -0.0551]],
      [[-0.0641, -0.0285, 0.0309], [-0.0173, -0.0383, -0.0126], [0.0181, -0.0334, -0.0393], [0.0298, -0.0099, -0.0413], [0.0282, 0.0031, -0.0396]],
      [[-0.0589, -0.0291, 0.0411], [-0.0132, -0.0384, 0.0066], [0.0206, -0.0328, -0.0167], [0.0302, -0.0095, -0.0215], [0.0276, 0.0037, -0.0219]],
      [[-0.0508, -0.0218, 0.0513], [-0.0055, -0.0293, 0.0233], [0.0206, -0.0279, 0.0037], [0.0277, -0.0129, -0.0035], [0.0274, -0.0002, -0.0053]]],
    thumb: [[-0.0515, -0.0106, 0.0165], [-0.0373, 0.0246, -0.01], [-0.0142, 0.0446, -0.0199], [-0.0008, 0.0395, -0.0239]],
  },
  from: [-0.115, -0.074, -0.092], size: [0.18, 0.155, 0.19],      // the space the skin is built in
  thick: [[0.0124, 0.0099, 0.0086, 0.0078], [0.0126, 0.0101, 0.0088, 0.008], [0.0118, 0.0096, 0.0084, 0.0077], [0.0106, 0.0086, 0.0076, 0.007]],      // half thickness at each joint, glove included
  thumb: { thick: [0.0195, 0.0162, 0.0124, 0.0106] },
  wrist: [-0.0702, -0.0288, 0.0491], elbow: [-0.15, -0.155, 0.29], sleeve: 0.075,      // the forearm runs in one line with the hand and thumb; elbow is measured from the wrist; sleeve = where the jacket starts, as a share of the forearm (0 = wrist, higher = shorter sleeve; keep it above 0.07 so the watch stays free)
};

function handBones(H = HAND) {
  const V = l => new THREE.Vector3(...l), { fingers, thumb } = H.grip;
  return { fingers: fingers.map(([back, ...j]) => ({ back: V(back), j: j.map(V) })), thumb: thumb.map(V), wrist: V(H.wrist) };
}

// The glove. In metres: pad = raised padding on the finger backs, guard = over the knuckles, crease = [depth, width] inside the joints, groove = behind the knuckles. dark = how much darker seams and creases are.
const GLOVE = { pad: 0.0013, guard: 0.0021, crease: [0.0013, 0.0026], groove: 0.0011, dark: 0.42 };

const handLength = (x, y, z) => Math.sqrt(x * x + y * y + z * z);      // Math.hypot does the same, but takes several times as long
// Distance to the hand's surface: negative inside.
function handShape(bones, H = HAND) {
  const { fingers, thumb, wrist } = bones, V = (...a) => new THREE.Vector3(...a), mix = (a, b, k) => a.clone().lerp(b, k);
  const bone = (a, b, ra, rb) => { const d = b.clone().sub(a), l = d.lengthSq(); return (x, y, z) => { const px = x - a.x, py = y - a.y, pz = z - a.z, h = Math.max(0, Math.min(1, (px * d.x + py * d.y + pz * d.z) / l)); return handLength(px - d.x * h, py - d.y * h, pz - d.z * h) - ra - (rb - ra) * h; }; };
  const soft = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; }, blend = (l, k) => (x, y, z) => { let d = 1; for (const f of l) d = soft(d, f(x, y, z), k); return d; };
  // A finger: fuller on the inside, flatter on the back, with creases at the joints and raised glove padding (GLOVE) on the back of its bones.
  const step = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }, G = GLOVE;
  const backOf = (j, d) => { const u = [0, 1, 2].map(k => j[k + 1].clone().sub(j[k]).normalize()), h = u[0].clone().cross(u[1]).normalize().add(u[1].clone().cross(u[2]).normalize()); h.addScaledVector(d, -h.dot(d)).normalize(); return d.clone().cross(h); };      // from the finger bone towards the nail side
  const digit = (j, r, first) => [0, 1, 2].slice(first).map(k => {
    const a = j[k], d = j[k + 1].clone().sub(a), l = d.length(); d.normalize(); const n = backOf(j, d), ra = r[k] * (k ? 1 : 0.92), rb = r[k + 1], last = k === 2;
    const at = (x, y, z) => { const px = x - a.x, py = y - a.y, pz = z - a.z, s = px * d.x + py * d.y + pz * d.z, t = Math.max(0, Math.min(1, s / l)), qx = px - d.x * t * l, qy = py - d.y * t * l, qz = pz - d.z * t * l, m = handLength(qx, qy, qz) || 1e-6; return [m, t, (qx * n.x + qy * n.y + qz * n.z) / m]; };
    const pad = (t, up) => last ? 0 : step(0.3, 0.55, up) * step(0.2, 0.32, t) * step(0.88, 0.76, t);
    const f = (x, y, z) => {
      const [m, t, up] = at(x, y, z), belly = Math.sin(t * Math.PI), under = Math.max(0, -up), e = Math.min(k > first ? t * l : 1, last ? 1 : (1 - t) * l) / G.crease[1]; let R = ra + (rb - ra) * t;
      R *= 1 - 0.07 * belly * (1 - under) + 0.06 * belly * under + (last ? 0.1 * under * step(0.2, 0.7, t) - 0.2 * Math.max(0, up) * step(0.25, 0.9, t) : 0);
      return m - R - G.pad * pad(t, up) + G.crease[0] * Math.exp(-e * e) * under; };
    f.mark = (x, y, z) => { const [m, t, up] = at(x, y, z), e = Math.min(k > first ? t * l : 1, last ? 1 : (1 - t) * l) / 0.003; return [m - ra - (rb - ra) * t, pad(t, up), Math.max(0.8 * Math.exp(-e * e), 0.5 * Math.exp(-(((up - 0.05) / 0.22) ** 2)) * (last ? step(1, 0.6, t) : 1))]; };      // distance, padding, seams and creases
    return f; });
  const nearBy = (f, pts) => { const c = pts.reduce((a, b) => a.clone().add(b)).divideScalar(pts.length), r = Math.max(...pts.map(q => q.distanceTo(c))) + 0.022; return (x, y, z) => { const d = handLength(x - c.x, y - c.y, z - c.z) - r; return d > 0.01 ? d : f(x, y, z); }; };      // far away, a safe distance is enough
  const parts = fingers.map((f, i) => digit(f.j, H.thick[i], 0)), F = parts.map((l, i) => nearBy(blend(l, 0.0025), fingers[i].j));
  const Th = H.thumb.thick, thumbParts = digit(thumb, Th, 1), thumbShape = nearBy(blend(thumbParts, 0.0025), thumb.slice(1));
  // the back of the hand: one raised guard over the four knuckles, and shallow grooves between the bones behind it
  const ridge = fingers.map(({ back, j }) => { const m = j[0].clone().sub(back), l = m.length(); m.normalize(); const u = j[1].clone().sub(j[0]).normalize(), way = m.clone().add(u).normalize(), n = backOf(j, m).add(backOf(j, u)).normalize(); return { back, k: j[0], m, l, way, n }; });
  const hood = (x, y, z) => {      // [guard, groove]
    let low = 1, next = 1, near = ridge[0]; for (const b of ridge) { const px = x - b.k.x, py = y - b.k.y, pz = z - b.k.z, t = Math.max(-b.l, Math.min(0.3 * b.l, px * b.m.x + py * b.m.y + pz * b.m.z)), d = handLength(px - b.m.x * t, py - b.m.y * t, pz - b.m.z * t); if (d < low) { next = low; low = d; near = b; } else if (d < next) next = d; }
    const px = x - near.k.x, py = y - near.k.y, pz = z - near.k.z, along = px * near.way.x + py * near.way.y + pz * near.way.z, up = (px * near.n.x + py * near.n.y + pz * near.n.z) / (handLength(px, py, pz) || 1), out = px * near.n.x + py * near.n.y + pz * near.n.z, m = px * near.m.x + py * near.m.y + pz * near.m.z;
    const guard = step(0.3, 0.5, up) * step(-0.0165, -0.0135, along) * step(0.0115, 0.0085, along) * step(0.004, 0.0065, out); return [guard, step(0.003, 0, next - low) * step(-0.018, -0.024, m) * step(-0.052, -0.04, m) * step(0.004, 0.008, out)]; };
  const across = fingers[3].back.clone().sub(fingers[0].back).normalize(), side = k => wrist.clone().addScaledVector(across, k), arm = V(...H.elbow).normalize().multiplyScalar(0.05);
  const palm = blend([...fingers.map((f, i) => bone(f.j[0], f.back, H.thick[i][0], 0.0145)), ...fingers.map((f, i) => { const k = H.out ? f.j[0].clone().add(V(...H.out)) : f.j[0].clone().multiply(V(1.13, 1.13, 1)); return bone(k, mix(k, f.back, 0.3), 0.0098, 0.007); }), ...[-1, 1].flatMap(s => [bone(mix(fingers[0].back, fingers[3].back, s < 0 ? 0.1 : 0.9), side(s * 0.011), 0.0155, 0.0185), bone(side(s * 0.011), side(s * 0.011).add(arm), 0.0185, 0.02)]),
    bone(thumb[0], thumb[1], Th[0], Th[1]), bone(side(-0.01), thumb[0], 0.018, Th[0]),      // ball of the thumb
    bone(mix(thumb[0], thumb[1], 0.75), mix(fingers[0].j[0], fingers[0].back, 0.2), 0.0125, 0.0112), bone(mix(thumb[0], thumb[1], 0.35), mix(fingers[1].j[0], fingers[1].back, 0.35), 0.014, 0.0125),      // web between thumb and first finger, and the flesh behind it
    bone(mix(thumb[0], thumb[1], 0.3), mix(fingers[2].j[0], fingers[2].back, 0.45), 0.0165, 0.014), bone(mix(thumb[0], thumb[1], 0.65), mix(fingers[1].j[0], fingers[1].back, 0.15), 0.0145, 0.012),      // palm
    bone(mix(fingers[3].back, wrist, 0.2), fingers[3].j[0], 0.0155, 0.0115)], 0.009);      // edge of the hand
  // handguard (eight sides) and top rail, a little smaller than the real ones so the skin ends just inside the metal
  const q = Math.SQRT1_2, inset = 0.0007, gun = H.gun || ((x, y) => Math.min(Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * q) - 0.0205, Math.max(Math.abs(x) - 0.0105, y - 0.031, -y)) + inset);
  const hand = (x, y, z) => { let d = palm(x, y, z); d = soft(d, thumbShape(x, y, z), 0.007); let f = 1; for (const g of F) f = Math.min(f, g(x, y, z)); d = soft(d, f, 0.005); if (Math.abs(d) < 0.006) { const [guard, groove] = hood(x, y, z); d += G.groove * groove - G.guard * guard; } return d; };
  // at a point of the skin: [how much it is padding, how dark it is from seams, creases and the edge of the padding]
  const mark = p => { const { x, y, z } = p; let best = [1, 0, 0]; for (const f of [...parts.flat(), ...thumbParts]) { const q = f.mark(x, y, z); if (q[0] < best[0]) best = q; }
    const [guard, groove] = hood(x, y, z), on = step(0.006, 0.003, best[0]), pad = Math.max(guard, best[1] * on), edge = Math.exp(-(((pad - 0.4) / 0.25) ** 2)); return [pad, 1 - G.dark * Math.max(best[2] * on * (1 - guard), groove, pad > 0.02 ? edge : 0)]; };
  return { gun, hand, mark, all: (x, y, z) => Math.max(hand(x, y, z), -gun(x, y, z)) };
}

// Wraps a skin around the shape. `tint(p, n, bones)` darkens parts of the glove (1 = unchanged). Returns { cloth, pads }: two geometries, for the glove and its padding, moved by `offset`.
function handSkin(offset, tint, H = HAND) {
  const bones = H.bones instanceof Function ? H.bones() : handBones(H), S = handShape(bones, H), c = H.cell * 0.85, lo = H.from || [-0.125, -0.085, -0.075], n = (H.size || [0.175, 0.15, 0.2]).map(v => Math.ceil(v / c)), id = (i, j, k) => i + (n[0] + 1) * (j + (n[1] + 1) * k), f = new Float32Array((n[0] + 1) * (n[1] + 1) * (n[2] + 1));
  // in blocks of 4: a block whose middle is far from the skin is filled with one value, which saves time
  const B = 4, far = (B - 1) / 2 * Math.sqrt(3) * c + 0.006; for (let K = 0; K <= n[2]; K += B) for (let J = 0; J <= n[1]; J += B) for (let I = 0; I <= n[0]; I += B) {
    const h = (B - 1) / 2, mid = S.all(lo[0] + (I + h) * c, lo[1] + (J + h) * c, lo[2] + (K + h) * c), skip = Math.abs(mid) > far;
    for (let k = K; k < K + B && k <= n[2]; k++) for (let j = J; j < J + B && j <= n[1]; j++) for (let i = I; i < I + B && i <= n[0]; i++) f[id(i, j, k)] = skip ? mid : S.all(lo[0] + i * c, lo[1] + j * c, lo[2] + k * c); }
  const e = 0.0006, slope = (g, p) => new THREE.Vector3(g(p.x + e, p.y, p.z) - g(p.x - e, p.y, p.z), g(p.x, p.y + e, p.z) - g(p.x, p.y - e, p.z), g(p.x, p.y, p.z + e) - g(p.x, p.y, p.z - e)).normalize();
  const weigh = H.moves && handWeights(bones, H), at = new Map(), corner = [0, 1, 2, 3, 4, 5, 6, 7].map(b => [b & 1, b >> 1 & 1, b >> 2]), edges = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  const vertex = (i, j, k) => {
    const key = id(i, j, k); if (at.has(key)) return at.get(key); const v = corner.map(([a, b, d]) => f[id(i + a, j + b, k + d)]), p = new THREE.Vector3(); let m = 0;
    for (const [a, b] of edges) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]), A = corner[a], B = corner[b]; p.x += A[0] + (B[0] - A[0]) * t; p.y += A[1] + (B[1] - A[1]) * t; p.z += A[2] + (B[2] - A[2]) * t; m++; }
    p.divideScalar(m); p.set(lo[0] + (i + p.x) * c, lo[1] + (j + p.y) * c, lo[2] + (k + p.z) * c); p.addScaledVector(slope(S.all, p), -Math.max(-c / 2, Math.min(c / 2, S.all(p.x, p.y, p.z))));
    const N = slope(S.hand, p), [pad, dark] = S.mark(p), open = k => Math.max(0, Math.min(1, Math.min(S.hand(p.x + N.x * k, p.y + N.y * k, p.z + N.z * k), S.gun(p.x + N.x * k, p.y + N.y * k, p.z + N.z * k) + 0.001) / k)), o = { p, N, shade: (0.36 + 0.4 * open(0.004) + 0.36 * open(0.011)) * tint(p, N, bones) * dark, pad, id: at.size, hidden: !H.moves && S.gun(p.x, p.y, p.z) < 0.0004, w: weigh && weigh(p) }; at.set(key, o); return o;      // creases and contact edges are darker
  };
  const arm = new THREE.Vector3(...H.elbow), reach = arm.length(), end = -0.008 * reach; arm.normalize(); const past = v => v.past ??= v.p.clone().sub(bones.wrist).dot(arm) - end;      // the glove ends at the wrist
  const lists = () => ({ p: [], n: [], u: [], c: [], b: [], w: [] }), cloth = lists(), pads = lists(), EDGE = 0.45, seam = new Map();
  const between = (a, b) => { if (a.pad < b.pad) [a, b] = [b, a]; const k = a.id * 1e7 + b.id; if (!seam.has(k)) { const t = (a.pad - EDGE) / (a.pad - b.pad); seam.set(k, { ...a, p: a.p.clone().lerp(b.p, t), N: a.N.clone().lerp(b.N, t).normalize(), shade: a.shade + (b.shade - a.shade) * t, pad: EDGE }); } return seam.get(k); };
  // the glove's end at the wrist is cut off straight
  const trims = new Map(), rim = (a, b) => { if (a.id > b.id) [a, b] = [b, a]; const k = a.id * 1e7 + b.id; if (!trims.has(k)) { const t = past(a) / (past(a) - past(b)); trims.set(k, { ...a, p: a.p.clone().lerp(b.p, t), N: a.N.clone().lerp(b.N, t).normalize(), shade: a.shade + (b.shade - a.shade) * t, pad: 0, past: 0, id: at.size + trims.size + 1 }); } return trims.get(k); };
  const trim = (...v) => { const off = v.map(q => past(q) > 0), n = off.filter(Boolean).length; if (n === 0) cut(...v); if (n % 3 === 0) return; const i = off.indexOf(n === 1), a = v[i], b = v[(i + 1) % 3], d = v[(i + 2) % 3]; if (n === 2) cut(a, rim(a, b), rim(a, d)); else { cut(rim(a, b), b, d); cut(rim(a, b), d, rim(a, d)); } };
  // a triangle that lies across the edge of the padding is cut along that edge, so the seam is a clean line
  const cut = (...v) => { const on = v.map(q => q.pad > EDGE), n = on.filter(Boolean).length; if (n % 3 === 0) { tri(...v, n ? pads : cloth); return; } const i = on.indexOf(n === 1), a = v[i], b = v[(i + 1) % 3], d = v[(i + 2) % 3], ab = between(a, b), ad = between(a, d), [one, two] = n === 1 ? [pads, cloth] : [cloth, pads]; tri(a, ab, ad, one); tri(ab, b, d, two); tri(ab, d, ad, two); };
  const tri = (a, b, d, h) => {
    if (a.hidden && b.hidden && d.hidden ) return; const N = a.N.clone().add(b.N).add(d.N).normalize(), X = Math.abs(N.x), Y = Math.abs(N.y), Z = Math.abs(N.z);
    for (const v of [a, b, d]) { const q = v.p; h.p.push(q.x + offset[0], q.y + offset[1], q.z + offset[2]); h.n.push(v.N.x, v.N.y, v.N.z); h.u.push(...(X > Y && X > Z ? [q.z, q.y] : Y > Z ? [q.z, q.x] : [q.x, q.y])); h.c.push(v.shade, v.shade, v.shade); if (v.w) { h.b.push(...v.w[0]); h.w.push(...v.w[1]); } }
  };
  for (let k = 1; k < n[2]; k++) for (let j = 1; j < n[1]; j++) for (let i = 1; i < n[0]; i++) for (let ax = 0; ax < 3; ax++) {
    const d = [0, 0, 0]; d[ax] = 1; const a = f[id(i, j, k)] < 0, b = f[id(i + d[0], j + d[1], k + d[2])] < 0; if (a === b) continue;
    const u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1; const v = (s, t) => vertex(i - u[0] * s - w[0] * t, j - u[1] * s - w[1] * t, k - u[2] * s - w[2] * t), Q = [v(1, 1), v(0, 1), v(0, 0), v(1, 0)]; if (!a) Q.reverse();
    if (Q[0].p.distanceTo(Q[2].p) <= Q[1].p.distanceTo(Q[3].p)) { trim(Q[0], Q[1], Q[2]); trim(Q[0], Q[2], Q[3]); } else { trim(Q[0], Q[1], Q[3]); trim(Q[1], Q[2], Q[3]); }
  }
  const made = h => { const g = new THREE.BufferGeometry(); for (const [k, l, s] of [['position', h.p, 3], ['normal', h.n, 3], ['uv', h.u, 2], ['color', h.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, s));
    if (weigh) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(h.b, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(h.w, 4)); } return g; };
  return { cloth: made(cloth), pads: made(pads), triangles: (cloth.p.length + pads.p.length) / 9 };
}

// --- skeleton. Bone 0 is the palm, 1 to 12 the fingers (three each, first finger first), 13 to 15 the thumb. ---
// How much each bone pulls on a point of the skin: the nearest finger wins, and neighbouring bones share the skin around a joint.
function handWeights({ fingers, thumb, wrist }, H) {
  const near = (p, a, b, ra, rb) => { const d = b.clone().sub(a), h = Math.max(0, Math.min(1, p.clone().sub(a).dot(d) / d.lengthSq())); return p.distanceTo(a.clone().addScaledVector(d, h)) - ra - (rb - ra) * h; };
  const chains = [...fingers.map((f, i) => ({ j: f.j, r: H.thick[i], first: 1 + i * 3 })), { j: thumb, r: H.thumb.thick, first: 13 }];
  return p => {
    let best = null, low = 1; for (const c of chains) { const d = [0, 1, 2].map(k => near(p, c.j[k], c.j[k + 1], c.r[k], c.r[k + 1])), m = Math.min(...d); if (m < low) { low = m; best = { c, d }; } }
    const palm = Math.min(...fingers.map((f, i) => near(p, f.j[0], f.back, H.thick[i][0], 0.0145)), near(p, fingers[1].back, wrist, 0.017, 0.022)), d = [palm, ...best.d], m = Math.min(...d), w = d.map(v => Math.exp(-(v - m) / 0.0022)), sum = w.reduce((a, b) => a + b);
    return [[0, best.c.first, best.c.first + 1, best.c.first + 2], w.map(v => v / sum)];
  };
}
// Turns the skin into a hand that can move. pose({ fingers: four times [knuckle, middle, tip], thumb: [base, knuckle, tip] }) bends the joints, in degrees: 0 = the grip it was made in, plus = more closed, minus = more open. raise: the whole first finger upwards.
// skin: from handSkin. material(name) gives the glove's textures.
function handRig(skin, material, offset, joints = handBones()) {
  const { fingers, thumb } = joints, V = THREE.Vector3, I = () => new THREE.Matrix4(), bones = Array.from({ length: 16 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }), meshes = [[skin.cloth, 'glove'], [skin.pads, 'gloveDark']].map(([g, name]) => { const m = new THREE.SkinnedMesh(g, material(name)); m.frustumCulled = false; return m; });
  const chains = [...fingers.map(f => f.j), thumb].map(l => { const j = l.map(p => p.clone().add(new V(...offset))); return { j, axis: j[1].clone().sub(j[0]).cross(j[2].clone().sub(j[1])).normalize() }; });
  const skeleton = new THREE.Skeleton(bones, bones.map(I)); for (const m of meshes) m.bind(skeleton, I()); const turn = I(), there = I(), back = I();
  function pose(p) { chains.forEach(({ j, axis }, c) => { const m = I(); if (!c && p.raise) m.makeTranslation(j[0].x, j[0].y, j[0].z).multiply(turn.makeRotationX(p.raise * Math.PI / 180)).multiply(back.makeTranslation(-j[0].x, -j[0].y, -j[0].z)); (c < 4 ? p.fingers[c] : p.thumb).forEach((deg, k) => { turn.makeRotationAxis(axis, deg * Math.PI / 180); m.multiply(there.makeTranslation(j[k].x, j[k].y, j[k].z)).multiply(turn).multiply(back.makeTranslation(-j[k].x, -j[k].y, -j[k].z)); const b = bones[1 + c * 3 + k]; b.matrix.copy(m); b.matrixWorldNeedsUpdate = true; }); }); }
  return { meshes, bones, pose };
}

// Right hand on the rifle's pistol grip, first finger on the trigger, in the rifle's own metres. Found by the same search as the left hand: every joint within its real limits, wrist bent 23 degrees.
// grip: [middle z, y, half depth] of the pistol grip from top to bottom (see makeGrip in receiver.js).
const RIFLE_RIGHT = {
  cell: 0.0042, from: [-0.0624, -0.2182, -0.005], size: [0.1333, 0.1341, 0.2084], out: [0.004, 0, 0], thick: HAND.thick, thumb: HAND.thumb, elbow: [0.0847, -0.1887, 0.2607], sleeve: 0.01, skin: null, moves: true,      // the first finger moves, see TRIGGER in js/viewmodel.js
 
  grip: [[0.0713, -0.1154, 0.0162], [0.0791, -0.1292, 0.0172], [0.0869, -0.1431, 0.0176], [0.0947, -0.1576, 0.0182], [0.1018, -0.1733, 0.0188], [0.1075, -0.1874, 0.0194]],
  bones() {
    const V = l => new THREE.Vector3(...l), F = [
      [[0.0245, -0.1497, 0.1459], [0.0247, -0.1328, 0.0799], [0.0268, -0.122, 0.0417], [0.0085, -0.1212, 0.029], [-0.0033, -0.121, 0.0296]],
      [[0.0323, -0.1583, 0.1546], [0.0348, -0.146, 0.0912], [0.0141, -0.1454, 0.0517], [-0.0109, -0.1512, 0.0574], [-0.0185, -0.1512, 0.0682]],
      [[0.0339, -0.1697, 0.1555], [0.0369, -0.1644, 0.0978], [0.019, -0.1643, 0.0605], [-0.006, -0.1683, 0.0646], [-0.0146, -0.1677, 0.0749]],
      [[0.0267, -0.183, 0.1548], [0.0284, -0.1831, 0.1011], [0.0158, -0.1832, 0.0709], [-0.0023, -0.184, 0.072], [-0.0118, -0.1842, 0.0806]]];
    return { fingers: F.map(([back, ...j]) => ({ back: V(back), j: j.map(V) })), thumb: [[0.0123, -0.1549, 0.1381], [-0.0119, -0.1231, 0.1146], [-0.0284, -0.1198, 0.0872], [-0.0257, -0.1181, 0.0727]].map(V), wrist: V([0.0353, -0.1703, 0.1693]) };
  },
  gun(x, y, z) {      // grip, receiver, trigger guard with its opening
    const G = RIFLE_RIGHT.grip; let i = 0; while (i < 4 && y < G[i + 1][1]) i++; const a = G[i], b = G[i + 1], t = Math.max(-0.5, Math.min(1.5, (a[1] - y) / (a[1] - b[1]))), h = (a[2] + (b[2] - a[2]) * t) * 1.13, w = 0.0142, ax = Math.abs(x);
    const q = ((ax / w) ** 2.5 + (Math.abs(z - a[0] - (b[0] - a[0]) * t) / h) ** 2.5) ** 0.4;
    const box = (hx, y0, y1, z0, z1) => { const dx = ax - hx, dy = Math.max(y0 - y, y - y1), dz = Math.max(z0 - z, z - z1), o = handLength(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)); return o > 0 ? o : Math.max(dx, dy, dz); };
    return Math.min(Math.max((q - 1) * w, -0.197 - y, y + 0.108), box(0.0146, -0.112, -0.045, -0.06, 0.0916), box(0.0135, -0.1015, -0.045, 0.09, 0.1115), Math.max(box(0.0058, -0.1398, -0.112, 0.0017, 0.0578), -box(9, -0.1322, -0.1, 0.0053, 0.0479))) + 0.0007;
  },
};
