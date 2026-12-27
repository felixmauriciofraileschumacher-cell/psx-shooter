// The sights you can put on the rifle (chosen in the menu). lift: how much higher the middle of the sight sits than an XPS straight on the rail, in metres (for the XPS that is the height of its quick-detach mount). The rifle drops by that much while aiming, so the red dot stays in the middle of the screen.
// ahead: how much further forward on the rail it sits than the place where the XPS stood at first, in metres. While aiming, the rifle comes closer by the same amount, so the opening stays as large.
const SIGHTS = { xps: { name: 'EOTECH XPS', lift: 0.01, ahead: 0.03 }, vortex: { name: 'Tube RD', lift: -0.002, ahead: 0.03 } };

const VORTEX_SIZE = 0.81;      // size of the Vortex compared to the real one: 1 = real
const VORTEX_LOWER = 0.009;      // metres shorter legs than the real one: the middle of the tube sits 36 mm above the rail instead of 45 (20% lower, user's choice). Goes together with `lift` above

// Glass for a sight. From behind (your side) almost clear, `front` is the colour of the coating that others see.
function sightGlass(shape, z, front) {
  const g = new THREE.Group(), pane = (color, opacity) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }); m.defines = { NO_SNAP: '' }; const k = new THREE.Mesh(shape, m); k.position.set(0, 0.0004, z); k.userData.glass = true; g.add(k); return k; };
  pane(0x90b8d0, 0.05); if (front) pane(front, 0.85).rotation.y = Math.PI; return g;
}

// Vortex red dot, measured from photos: a round tube on a riser with open sides. The origin is the middle of the tube, the front points along -z, the rail lies 0.045 below (before VORTEX_LOWER).
function makeVortex(root, material) {
  const g = new THREE.Group(), b = makeBuilder(material), { box, plate, limb, finish, V } = b, K = 'gunBlack', D = 'gunDark', S = 'gunSteel'; root.add(g); g.position.set(0, SIGHTS.vortex.lift, -SIGHTS.vortex.ahead);
  const both = f => { for (const s of [-1, 1]) f(s); }, circle = (r, n = 32) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28319) * r, Math.sin(i / n * 6.28319) * r]);
  const knob = (m, axis, x, y, z, r0, r1, d, shade = 1, n = 14) => limb(m, [[x, y, z, r0, r0, shade], [x + (axis === 'x' ? d : 0), y + (axis === 'y' ? d : 0), z + (axis === 'z' ? d : 0), r1, r1, shade]], Math.min(n, r0 < 0.003 ? 4.6 : r0 < 0.0055 ? 6.3 : r0 < 0.009 ? 9 : 13), axis === 'x' ? [0, 1, 0] : [1, 0, 0], { cap1: true });
  // a picture on a curved or flat surface: at(u, v) gives the point, out(u, v) the direction it faces, uv the place in the picture
  function picture(m, nu, at, out, uv = (u, v) => [u, v]) {
    const p = [], n = [], t = [], put = (u, v) => { p.push(...at(u, v)); n.push(...out(u, v)); t.push(...uv(u, v)); }, geo = new THREE.BufferGeometry();
    for (let i = 0; i < nu; i++) { const a = i / nu, c = (i + 1) / nu, q = [[a, 0], [c, 0], [c, 1], [a, 0], [c, 1], [a, 1]], P = q.slice(3).map(([u, v]) => V(...at(u, v))), f = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])); if (f.dot(V(...out(a, 0.5))) < 0) q.reverse(); q.forEach(([u, v]) => put(u, v)); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(p.map(() => 1), 3)); g.add(new THREE.Mesh(geo, material(m)));
  }

  // --- body: one skin around the bore, like the moulded body of the real one. For every direction around the tube it follows the outermost of these shapes, and flows from one into the next ---
  const F = -0.0335, E = 0.0305, hole = 0.013, TOP = 0.0118, SIDE = 0.015, WHEEL = -0.0045;      // front, end, opening; where the top adjuster, side adjuster and brightness dial sit (z)
  {
    // a shape is a list of flat sides: [direction it faces, a point on it]
    const side = (n, p) => { const l = Math.hypot(...n), q = n.map(v => v / l); return [...q, q[0] * p[0] + q[1] * p[1] + q[2] * p[2]]; }, ring = (n, f) => Array.from({ length: n }, (_, i) => f(Math.cos((i + 0.5) / n * 6.28319), Math.sin((i + 0.5) / n * 6.28319))), mirror = l => l.concat(l.map(([a, b, c, d]) => [-a, b, c, d]));
    const boss = (n, x, z, r, flare) => [side([1, 0, 0], [x, 0, 0]), side([-0.9, 1, 0], [0, 0.0008, 0]), side([-0.9, -1, 0], [0, -0.0008, 0]), ...ring(n, (c, q) => side([flare, c, q], [x, -0.001 + c * r, z + q * r]))];
    const up = side([0, -1, 0], [0, -0.002, 0]), shapes = [
      [up, side([0, 1, 0], [0, 0.0204, 0]), side([0, 0.75, 1], [0, 0.0204, TOP + 0.0093]), side([0, 1, -0.8], [0, 0.0204, TOP - 0.0093]), ...mirror([side([1, 0.36, 0], [0.0093, 0.0204, TOP]), side([1, 0.75, 1], [0.0066, 0.0204, TOP + 0.0066]), side([1, 0.75, -1], [0.0066, 0.0204, TOP - 0.0066])])],      // block under the top adjuster
      [up, side([0, 1, -0.1], [0, 0.0196, 0.003]), side([0, 0.3, -1], [0, 0.0168, -0.0206]), side([0, 0, 1], [0, 0, TOP]), ...mirror([side([1, 0.35, 0], [0.0084, 0.0185, 0])])],      // ridge that slopes down to the front
      boss(12, 0.0172, WHEEL, 0.0121, 0.8), boss(8, 0.0199, SIDE, 0.0086, 0.75),      // raised bases of the brightness dial and the side adjuster
      [side([0, -1, 0], [0, -0.0209, 0]), side([0, 0, -1], [0, 0, -0.0224]), side([0, 0, 1], [0, 0, 0.0224]), ...mirror([side([1, -0.24, 0], [0.0112, -0.0205, 0]), side([0.4, 1, 0], [0.0157, -0.0038, 0])])]];      // foot: flat sides down to the riser
    const pipe = z => 0.016 + 0.0011 * Math.max(0, Math.min(1, (-0.0185 - z) / 0.009)) ** 1.5 + 0.0006 * Math.max(0, Math.min(1, (z - 0.019) / 0.005)), K2 = 0.0006 ** 2;      // the tube itself, a little wider at both ends
    const reach = (c, q, z) => { let r = pipe(z); for (const l of shapes) { let m = 1; for (const [x, y, w, d] of l) { const n = x * c + y * q, e = d - w * z; if (e <= 0) { m = 0; break; } if (n > 1e-6) m = Math.min(m, e / n); } if (m > 0 && m < 1) r = (r + m + Math.sqrt((r - m) ** 2 + K2)) / 2; } return r; };
    const groove = (a, z, r) => Math.abs(a - 90) < 13 && z > -0.0192 && z < 0.0021 ? Math.min(r, (0.0176 + (z - 0.002) * 0.07) / Math.sin(a / 57.29578)) : r;
    // the edges of the skin lie only where the shape changes
    const zs = [-0.0275, -0.0229, -0.0221, -0.0208, -0.0195, -0.0189, -0.0145, -0.0095, -0.0035, 0.0018, 0.0024, 0.0075, 0.0145, 0.0184, 0.0211, 0.0221, 0.0229, 0.0243], as = [-90, -61.5, -42, -26, -11, 7, 23, 35, 47, 57, 65.5, 76.6, 77.4, 102.6, 103.4, 114.5, 123, 133, 152, 173, 193, 222, 241.5, 270];
    const P = zs.map(z => as.map(a => { const c = Math.cos(a / 57.29578), q = Math.sin(a / 57.29578), r = groove(a, z, reach(c, q, z)); return V(c * r, q * r, z); })), F3 = [];
    for (const [z, end] of [[zs[0], 0], [zs[zs.length - 1], 1]]) { const row = as.map(a => V(Math.cos(a / 57.29578) * 0.0155, Math.sin(a / 57.29578) * 0.0155, z)); end ? (P.push(row), zs.push(z)) : (P.unshift(row), zs.unshift(z)); }      // closes both ends against the rings
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < as.length - 1; j++) { const a = [i, j], b = [i, j + 1], c = [i + 1, j + 1], d = [i + 1, j], at = ([u, v]) => P[u][v]; F3.push(...(at(a).distanceTo(at(c)) <= at(b).distanceTo(at(d)) ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]])); }
    // soft where the surface bends a little, a clear edge where it bends more than about 40 degrees
    const near = {}, wrap = ([i, j]) => i * 100 + j % (as.length - 1), flat = F3.map(t => { const [a, b, c] = t.map(([i, j]) => P[i][j]), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.dot(V(a.x + b.x + c.x, a.y + b.y + c.y, Math.min(...t.map(k => k[0])) === 0 ? -9 : Math.max(...t.map(k => k[0])) === zs.length - 1 ? 9 : 0)) < 0) n.negate(); for (const k of t) (near[wrap(k)] ??= []).push(n); return n; }), p = [], n = [], u = [], col = [];
    // light and dark: hollows darker, flat tops a little lighter, so the shape stays readable on the speckled metal
    const dent = {}; P.forEach((row, i) => row.forEach((v, j) => { const w = [i, j], a = near[wrap(w)] || [], m = V(); for (const o of a) m.add(o); m.normalize(); const l = [P[i - 1]?.[j], P[i + 1]?.[j], row[j - 1] || row[as.length - 2], row[j + 1] || row[1]].filter(Boolean); let h = 0; for (const o of l) h += o.clone().sub(v).normalize().dot(m) / l.length; dent[wrap(w)] = Math.max(0.6, Math.min(1.15, 1 - h * 0.9 - 0.06)); }));
    F3.forEach((t, i) => { const f = flat[i].clone().normalize(), low = t.every(([a, b]) => as[b] > 77 && as[b] < 103 && zs[a] > -0.0192 && zs[a] < 0.0021), q = t.map(([a, b]) => P[a][b]), e = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])), order = e.dot(f) < 0 ? [0, 2, 1] : [0, 1, 2]; for (const k of order) { const m = V(); for (const o of near[wrap(t[k])]) if (o.clone().normalize().dot(f) > 0.77) m.add(o); m.normalize(); p.push(q[k].x, q[k].y, q[k].z); n.push(m.x, m.y, m.z); u.push(as[t[k][1]] / 57.29578 * 0.0165, q[k].z); const tone = (dent[wrap(t[k])] ?? 1) * (f.y > 0.9 && !low ? 1.16 : low ? 0.72 : 1); col.push(tone, tone, tone); } });
    const geo = new THREE.BufferGeometry(); for (const [name, l, size] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', col, 3]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(l, size)); g.add(new THREE.Mesh(geo, material(K)));
    picture(D, 2, (t, v) => { const a = (154 + t * 38) / 57.29578, z = -0.0085 + v * 0.0155; return [Math.cos(a) * 0.0165, Math.sin(a) * 0.0165, z]; }, t => [Math.cos((154 + t * 38) / 57.29578), Math.sin((154 + t * 38) / 57.29578), 0], (t, v) => [t * 0.012, v * 0.0155]);      // left: the flat panel, without a logo
  }
  // the ring at each end, and the bore
  limb(K, [[F, 0.0169, 0.9], [F + 0.0006, 0.0174, 1.1], [F + 0.0042, 0.0174, 1], [F + 0.0045, 0.0165, 0.6], [F + 0.0061, 0.0165, 0.7]].map(([z, r, s]) => [0, 0, z, r, r, s]), 14); limb(K, [[E - 0.0064, 0.0162, 0.7], [E - 0.0047, 0.0162, 0.6], [E - 0.0044, 0.0173, 1], [E - 0.0006, 0.0173, 1.1], [E, 0.0168, 0.9]].map(([z, r, s]) => [0, 0, z, r, r, s]), 14);
  b.hollow(K, 0, [[0.0169, F, 0.95], [hole, F, 0.95], [hole, E, 0.8], [0.0168, E, 0.95]], 14);
  for (const [z, d] of [[F, -0.0002], [E, 0.0002]]) for (const a of [1.2, 1.2 + Math.PI]) knob(D, 'z', Math.cos(a) * 0.015, Math.sin(a) * 0.015, z, 0.0008, 0.0008, d, 0.5, 6);      // the two pin holes in each ring
  g.add(sightGlass(new THREE.CircleGeometry(hole + 0.0002, 24), F + 0.005, 0xff5a10));

  // --- top adjuster ---
  const face = (m, r, c, U, W, out) => picture(m, 16, (u, v) => { const a = u * 6.28319, k = r * v; return c.map((q, i) => q + (U[i] * Math.cos(a) + W[i] * Math.sin(a)) * k); }, () => out, (u, v) => [0.5 + Math.cos(u * 6.28319) * v / 2, 0.5 + Math.sin(u * 6.28319) * v / 2]);
  knob(D, 'y', 0, 0.0203, TOP, 0.0086, 0.0084, 0.0009, 1.2, 16); face('vtxDial', 0.0082, [0, 0.0214, TOP], [1, 0, 0], [0, 0, -1], [0, 1, 0]); box(K, -0.0052, 0.0052, 0.0213, 0.0221, TOP - 0.0008, TOP + 0.0008, { ry: 0.5, shade: 1.3 });

  // --- right side: the large brightness dial with its battery cap, and the smaller side adjuster behind it ---
  // DIAL: size of the brightness dial compared to the real one, [diameter, how far it sticks out of the tube]. 1 = real
  { const DIAL = [0.75, 0.5], y = -0.001, z = WHEEL, q = DIAL[0], X = x => 0.0169 + (x - 0.0169) * DIAL[1], r = 0.0151 * q, part = (m, x0, x1, r0, r1, shade, n = 18) => knob(m, 'x', X(x0), y, z, r0 * q, r1 * q, X(x1) - X(x0), shade, n);
    part(K, 0.0171, 0.0242, 0.0151, 0.0151, 0.9);
    picture('vtxNumbers', 20, (u, v) => [X(0.0178 + v * 0.0062), y + Math.cos(u * 6.28319) * (r + 0.0003), z + Math.sin(u * 6.28319) * (r + 0.0003)], u => [0, Math.cos(u * 6.28319), Math.sin(u * 6.28319)]);
    part(D, 0.0242, 0.0312, 0.0148, 0.0148, 1);
    const rows = 2, n = 13; for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const a = (i + (k % 2) / 2) / n * 6.28319, w = 0.0066 / rows, x = 0.0243 + k * w, cy = y + Math.cos(a) * r, cz = z + Math.sin(a) * r; box(K, X(x + w * 0.08), X(x + w * 0.92), cy - 0.0008 * q, cy + 0.0008 * q, cz - 0.0013 * q, cz + 0.0013 * q, { rx: a, shade: 1.12 }); }      // knurling
    limb(K, [[X(0.031), y, z, 0.0154 * q, 0.0154 * q, 0.9], [X(0.0322), y, z, 0.0154 * q, 0.0154 * q, 1], [X(0.0328), y, z, 0.0148 * q, 0.0148 * q, 1.1]], 13, [0, 1, 0], { cap1: true }); part(K, 0.0327, 0.0331, 0.0098, 0.0097, 1.12, 16); box(D, X(0.0329), X(0.0334), y - 0.0052 * q, y + 0.0052 * q, z - 0.0011 * q, z + 0.0011 * q, { rx: 0.35, shade: 0.6 });
    const zw = SIDE; knob(D, 'x', 0.0197, y, zw, 0.0076, 0.0075, 0.0009, 1.2, 14); face('vtxDial', 0.0073, [0.0208, y, zw], [0, 0, -1], [0, 1, 0], [1, 0, 0]); box(K, 0.0206, 0.0215, y - 0.0008, y + 0.0008, zw - 0.0046, zw + 0.0046, { shade: 1.3 }); }

  // --- the neck under the tube. No maker's name or logos on this sight (trademark) ---
  const NECK = 0.0105, LEG = 0.0036;      // half the width of the neck and the legs under the tube, and how thick the legs are. Clearly narrower than the tube (0.0169), like the real one; only the clamp is wide
  plate(K, [[-NECK, -0.0185], [-NECK, -0.0205], [-NECK + 0.0008, -0.0213], [NECK - 0.0008, -0.0213], [NECK, -0.0205], [NECK, -0.0185]], [], -0.0225, 0.0225, 'z', 1);

  // --- riser: a top plate, four legs with open windows between them, and a clamp around the rail ---
  box(K, -NECK - 0.0004, NECK + 0.0004, -0.0239, -0.0211, -0.0222, 0.0222, { shade: 0.92 });
  const window = (w, y0, y1, c0, c1) => [[-w + c0, y0], [w - c0, y0], [w, y0 + c0], [w, y1 - c1], [w - c1, y1], [-w + c1, y1], [-w, y1 - c1], [-w, y0 + c0]];
  both(s => plate(K, [[-0.0202, -0.0236], [0.0202, -0.0236], [0.0196, -0.034], [0.0222, -0.0388], [-0.0222, -0.0388], [-0.0196, -0.034]], [window(0.0136, -0.0375, -0.0256, 0.0034, 0.003)], ...(s > 0 ? [NECK - LEG, NECK] : [-NECK, LEG - NECK]), 'x', 1));
  both(s => plate(K, [[-NECK + 0.0002, -0.0388], [NECK - 0.0002, -0.0388], [NECK - 0.0002, -0.0236], [-NECK + 0.0002, -0.0236]], [window(NECK - LEG, -0.0382, -0.0249, 0.001, 0.003)], ...(s > 0 ? [0.0146, 0.0194] : [-0.0194, -0.0146]), 'z', 0.95));
  plate(K, [[-NECK, -0.0385], [NECK, -0.0385], [0.0152, -0.0412], [0.0165, -0.043], [0.0165, -0.0496], [0.0142, -0.0518], [0.0109, -0.0518], [0.0109, -0.0452], [-0.0109, -0.0452], [-0.0109, -0.0518], [-0.0142, -0.0518], [-0.0165, -0.0496], [-0.0165, -0.043], [-0.0152, -0.0412]], [], -0.0236, 0.0236, 'z', 1);
  box(D, -0.008, 0.008, -0.0386, -0.0383, -0.0236, 0.0236, { shade: 1.1 });
  plate(K, [[-0.0095, -0.0494], [0.0095, -0.0494], [0.0095, -0.0432], [0.007, -0.0412], [-0.007, -0.0414], [-0.0095, -0.0432]], [], -0.0191, -0.016, 'x', 1.1); knob(S, 'x', -0.019, -0.0462, 0.001, 0.0023, 0.002, -0.0028, 0.75, 9);      // left: the clamp and its bolt
  knob(D, 'x', 0.0163, -0.0462, 0.001, 0.0034, 0.0033, 0.0005, 1.3, 12); knob(S, 'x', 0.0167, -0.0462, 0.001, 0.0017, 0.0016, 0.0003, 0.5, 6);      // right: screw
  finish(g);

  // Overall size (VORTEX_SIZE). The middle of the tube stays where it is, so aiming doesn't change. The legs reach from the smaller tube to the clamp, which moves up by VORTEX_LOWER and keeps its width because it has to fit the rail.
  const k = VORTEX_SIZE, neck = -0.0213, clamp = -0.0388, foot = clamp + VORTEX_LOWER;
  for (const o of g.children) { if (!o.isMesh) { o.scale.setScalar(k); continue; } const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setZ(i, P.getZ(i) * k); if (y > clamp - 0.0001) P.setX(i, P.getX(i) * k); P.setY(i, y >= neck ? y * k : y > clamp ? foot + (y - clamp) / (neck - clamp) * (neck * k - foot) : y + VORTEX_LOWER); } }
  return g;
}
