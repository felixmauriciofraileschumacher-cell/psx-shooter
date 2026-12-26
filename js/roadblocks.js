// The four roadblocks that close the ends of the north and south street. Their collision boxes are in level-around.js ("the roadblocks").
// art.js passes its tools: face, boxy, world, way, place and free, cable, and the street's own car, barrier and crate.
function makeRoadblocks({ face, boxy, world, way, place, free, cable, car, barrier, crate }) {
  const { lerp, sheet, turned, pole, pipe, slab } = makeShapes({ face, world, way });
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, vary = k => 1 - k / 2 + rnd() * k, soft = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // tilt: moves and turns a loose piece. at = place, then turned around y, x and z
  const tilt = ([X, Y, Z], ry, rx, rz) => { const [cy, sy, cx, sx, cz, sz] = [ry, ry, rx, rx, rz, rz].map((a, i) => i % 2 ? Math.sin(a) : Math.cos(a)); return ([x, y, z]) => { [x, y] = [x * cz - y * sz, x * sz + y * cz]; [y, z] = [y * cx - z * sx, y * sx + z * cx]; return [X + x * cy + z * sy, Y + y, Z - x * sy + z * cy]; }; };
  const quad = (name, x, z, w, d, turn, tint, y) => { place(x, y, z, turn); face(name, [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]].map(world), [[0, 0], [w, 0], [w, d], [0, d]], tint, [0, 1, 0]); free(); };

  // a heap of earth and broken stone. high(x, z) gives its height; it runs out flat at x0 and x1
  function heap(x0, x1, z0, z1, high, tint = 0.9) {
    const nx = Math.round((x1 - x0) / 0.3), nz = Math.round((z1 - z0) / 0.32), bump = (x, z) => 0.1 * Math.sin(x * 5.1 + z * 2.3) + 0.08 * Math.sin(z * 6.7 - x * 3.1) + 0.05 * Math.sin(x * 11 + z * 9), H = (x, z) => { const e = Math.min(soft((x - x0) / 1.5), soft((x1 - x) / 1.5)); return e * Math.max(0, high(x, z) + bump(x, z)) - 0.03; };
    const run = Array.from({ length: nz + 1 }, (_, j) => { let l = 0, y = H(x0, lerp(z0, z1, j / nz)); return Array.from({ length: nx + 1 }, (_, i) => { const q = H(lerp(x0, x1, i / nx), lerp(z0, z1, j / nz)); if (i) l += Math.hypot((x1 - x0) / nx, q - y); y = q; return l; }); });      // length along the slope, so the texture doesn't stretch
    sheet('dirt', nx, nz, (i, j) => { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); return [x, H(x, z), z]; }, () => [0, 1, 0], (i, j, p) => [run[j][i], p[2]], (p, i, j) => tint * (0.72 + 0.28 * Math.sin(i * 2.4 + j * 1.7) ** 2));
    return H;
  }
  const chunks = (n, x0, x1, z0, z1, H, big) => { for (let i = 0; i < n; i++) { const x = lerp(x0, x1, rnd()), z = lerp(z0, z1, rnd()), s = (0.07 + rnd() ** 2 * 0.22) * big; slab(rnd() < 0.45 ? 'cinder' : rnd() < 0.5 ? 'concrete' : 'plasterGrey0', -s, s, -s * 0.55, s * 0.55, -s * 0.75, s * 0.75, tilt([x, H(x, z) + s * 0.25, z], rnd() * 6, (rnd() - 0.5) * 1.1, (rnd() - 0.5) * 1.1), vary(0.35)); } };
  const rebar = (at, list) => { for (const [x, y, z, a, b] of list) pipe('burnt', [at([x, y, z]), at([x + a * 0.5, y + b * 0.2, z]), at([x + a, y + b, z + 0.05])], 0.011, 5, 0.8); };      // steel rods sticking out of broken concrete
  function tyre(at, r = 0.33, tint = 0.95) {
    const ring = (name, rings, inside) => sheet(name, 18, rings.length - 1, (i, j) => { const a = i / 18 * 6.28319, [q, h] = rings[j]; return at([Math.cos(a) * q * r, h * r, Math.sin(a) * q * r]); }, p => { const c = at([0, 0, 0]), d = p.map((v, k) => (v - c[k]) * (inside ? -1 : 1)); return d; }, (i, j) => [i / 3, j / 3], (p, i, j) => tint * (inside ? 0.5 : i % 2 && (j === 2 || j === 3) ? 0.7 : 1));
    ring('rubber', [[0.6, -0.3], [0.9, -0.32], [1, -0.2], [1, 0.2], [0.9, 0.32], [0.6, 0.3]]); ring('rubber', [[0.6, -0.3], [0.68, 0], [0.6, 0.3]], true);
  }

  // --- north-west: the front of a house has come down across the street ---
  {
    const wall = z => 0.75 * soft((-18.6 - z) / 1.6), H = heap(-26.2, -20.7, -22, -15, (x, z) => 1.12 + wall(z) * (1 - Math.min(1, Math.abs(x + 23.5) / 2.2) ** 2) + 0.1);
    // the hole it left: dark rooms behind a jagged edge, with the ends of two floors
    const edge = [[-25.7, 0], [-21.4, 0], [-21.6, 0.9], [-21.2, 1.7], [-21.7, 2.4], [-21.3, 3.1], [-22, 3.7], [-22.6, 3.6], [-22.9, 4.4], [-23.8, 4.6], [-24.3, 4.1], [-25, 4.2], [-25.3, 3.3], [-25.9, 2.7], [-25.5, 1.9], [-25.9, 1.1]], mid = [-23.6, 2];
    edge.forEach((a, i) => { const b = edge[(i + 1) % edge.length]; face('rubber', [[...mid, -21.985], [...a, -21.985], [...b, -21.985]], [mid, a, b], 0.32, [0, 0, 1]); if (i) for (let k = 0; k < 2; k++) { const t = (k + rnd()) / 2, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t); slab('cinder', -0.15, 0.15, -0.09, 0.09, -0.1, 0.1, tilt([x, y, -21.95], 0, 0, rnd() * 0.5 - 0.25), vary(0.3)); } });
    const floor = tilt([-23.6, 2.95, -21.75], 0, 0.12, 0); slab('concrete', -1.7, 1.5, -0.09, 0.09, -0.2, 0.42, floor, 0.8); rebar(floor, [[-1.2, 0, 0.4, 0.05, -0.3], [-0.4, 0, 0.4, 0.12, -0.42], [0.5, 0, 0.4, -0.06, -0.25], [1.2, 0, 0.4, 0.1, -0.36]]);
    // big pieces of floor and wall on the heap
    for (const [x, z, y, w, d, ry, rx, rz, name] of [[-23.7, -20.3, 1.95, 1.25, 0.95, 0.3, 0.62, 0.1, 'concrete'], [-22.5, -18.2, 1.12, 0.95, 0.8, 1.1, -0.2, 0.42, 'concrete'], [-24.2, -17.2, 1.1, 0.9, 1, 2.2, 0.35, -0.25, 'plasterGrey1'], [-22.6, -16, 1.05, 0.8, 0.7, 0.5, 0.2, 0.5, 'plasterGrey0'], [-24.4, -19, 1.45, 0.7, 0.8, 1.9, -0.4, 0.3, 'cinder']]) {
      const at = tilt([x, y, z], ry, rx, rz); slab(name, -w, w, -0.085, 0.085, -d, d, at, vary(0.2)); slab(name, w - 0.02, w + 0.2, -0.085, 0.085, -d * 0.7, d * 0.2, at, 0.85); slab(name, -w * 0.4, w * 0.5, -0.085, 0.085, d - 0.02, d + 0.17, at, 0.88);
      if (name === 'concrete') rebar(at, [[w + 0.18, 0, -d * 0.5, 0.35, 0.16], [w + 0.18, 0, -d * 0.1, 0.42, -0.1], [w, 0, d * 0.5, 0.3, 0.22]]);
    }
    for (const [a, b, r] of [[[-25.2, 0.7, -16.4], [-22.2, 1.9, -18.7], 0.075], [[-21.6, 0.25, -20.9], [-23.6, 2.2, -19.7], 0.07], [[-24.9, 1.3, -20.9], [-22.4, 1.25, -21.5], 0.065]]) pole('wood', a, b, r, 7, 0.6);      // roof beams
    const leaf = tilt([-22.1, 0.98, -17], 0.9, 0.55, 0.15); slab('door', -0.45, 0.45, -0.025, 0.025, -0.9, 0.9, leaf, 0.75); const shut = tilt([-21.9, 0.85, -19.6], -0.4, -0.7, 0.2); slab('shutter', -0.24, 0.24, -0.02, 0.02, -0.55, 0.55, shut, 0.85);
    chunks(190, -25.9, -20.9, -21.9, -15.1, H, 0.95); chunks(22, -21.4, -19.9, -21.8, -15.3, () => 0, 0.55);
  }

  // --- north-east: a burnt-out truck, standing across the street. Its front points to the courtyard side ---
  {
    for (let ring = 0; ring < 3; ring++) { const R = i => { const a = i / 22 * 6.28319, k = 1 - ring * 0.16 + 0.1 * Math.sin(a * 3 + ring) + 0.07 * Math.sin(a * 7 + ring * 2); return [35.2 + Math.cos(a) * 2.7 * k, 0.006 + ring * 0.002, -18.5 + Math.sin(a) * 3.35 * k]; }; for (let i = 0; i < 22; i++) { const p = [[35.2, 0.006 + ring * 0.002, -18.5], R(i), R(i + 1)]; face('dirt', p, p.map(q => [q[0], q[2]]), [0.72, 0.5, 0.32][ring], [0, 1, 0]); } }      // scorched ground, darker towards the middle
    const B = 'burnt'; place(35.5, 0, -18.5, Math.PI / 2 - 0.05);      // a: front -3 to back 3, b: up, c: -1.1 to 1.1
    for (const c of [-0.42, 0.34]) boxy(B, -2.9, 2.95, 0.5, 0.64, c, c + 0.08, { tint: 0.7 });
    for (const a of [-2.15, 1.15, 2.05]) { pole(B, [a, 0.3, -0.85], [a, 0.3, 0.85], 0.05, 7, 0.6); for (const s of [-1, 1]) for (const c of a > 0 ? [0.72, 0.98] : [0.94]) { turned(B, [a, 0.3, s * c], [[0.31, -0.11], [0.31, -0.09], [0.26, -0.08], [0.26, 0.08], [0.31, 0.09], [0.31, 0.11]].map(([r, d]) => [r, d * s]), 16, 0.75, null, false, 2); turned(B, [a, 0.3, s * (c + 0.02)], [[0.27, 0], [0.16, -0.03], [0.09, 0.03], [0, 0.04]].map(([r, d]) => [r, d * s]), 16, 0.95, null, false, 2); } }      // the tyres have burnt away, only the rims are left
    // cab: a shell with empty windows
    const post = (a, b, c = 0.045) => { for (const s of [-1, 1]) pole(B, [a[0], a[1], s * a[2]], [b[0], b[1], s * b[2]], c, 6, 0.95); };
    for (const s of [-1, 1]) { const c = s * 1.04, put = (a0, a1, y0, y1, t = 0.9) => boxy(B, a0, a1, y0, y1, Math.min(c, c - s * 0.05), Math.max(c, c - s * 0.05), { tint: t }); put(-3, -2.55, 0.68, 1.25); put(-1.75, -1.45, 0.45, 1.25); put(-2.55, -1.75, 0.95, 1.25, 0.75); if (s > 0) put(-2.53, -1.77, 0.5, 0.95, 0.85); boxy(B, -2.5, -1.8, 0.4, 0.46, Math.min(c, c - s * 0.25), Math.max(c, c - s * 0.25), { tint: 0.7 }); }
    { const c = Math.cos(0.9), s = Math.sin(0.9), hinge = ([x, y, z]) => [-2.55 + x * c + z * s, y, -1.04 - x * s + z * c]; slab(B, 0, 0.8, 0.5, 1.25, -0.025, 0.025, hinge, 0.95); for (const x of [0, 0.75]) slab(B, x, x + 0.05, 1.25, 1.95, -0.02, 0.02, hinge, 0.85); slab(B, 0, 0.8, 1.9, 1.95, -0.02, 0.02, hinge, 0.85); }      // one door hangs open
    post([-2.95, 1.25, 1], [-2.6, 2.1, 0.92]); post([-1.5, 1.2, 1.02], [-1.5, 2.12, 0.94]); post([-2.6, 2.1, 0.92], [-1.5, 2.12, 0.94], 0.035); post([-2.05, 1.25, 1.03], [-2.05, 2.1, 0.94], 0.03);
    sheet(B, 5, 6, (i, j) => { const a = lerp(-2.66, -1.45, i / 5), c = lerp(-0.96, 0.96, j / 6); return [a, 2.13 + 0.05 * (1 - (j / 3 - 1) ** 2) - 0.13 * Math.exp(-((a + 2.1) ** 2 + (c - 0.2) ** 2) * 5), c]; }, () => [0, 1, 0], (i, j, p) => [p[0], p[2]], () => 0.95); boxy(B, -2.64, -1.45, 2.07, 2.11, -0.94, 0.94, { tint: 0.4 });      // dented roof
    boxy(B, -3.03, -2.95, 0.62, 1.25, -1.03, 1.03, { tint: 0.85 }); for (let i = 0; i < 6; i++) boxy('gun', -3.045, -3.02, 0.72 + i * 0.065, 0.75 + i * 0.065, -0.5, 0.5, { tint: 0.5 }); for (const s of [-1, 1]) turned('rubber', [-3.03, 0.92, s * 0.76], [[0.13, 0], [0.12, -0.02], [0, 0.0]], 14, 0.45, null, false, 0); boxy(B, -3.14, -3.04, 0.42, 0.58, -1.08, 1.08, { tint: 0.7 });
    boxy(B, -1.5, -1.45, 0.62, 1.7, -1, 1, { tint: 0.6 }); boxy(B, -2.95, -1.5, 0.64, 0.7, -1, 1, { tint: 0.45 }); boxy(B, -2.95, -2.7, 0.9, 1.22, -0.98, 0.98, { tint: 0.5 });
    for (const c of [-0.5, 0.45]) { boxy(B, -2.1, -1.65, 0.78, 0.86, c - 0.25, c + 0.25, { tint: 0.5 }); for (const q of [-0.22, -0.07, 0.08, 0.2]) pole(B, [-1.7, 0.84, c + q], [-1.56, 1.45, c + q], 0.012, 5, 0.6); } pipe(B, Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.283; return [-2.45 + Math.sin(a) * 0.09, 1.3 + Math.sin(a) * 0.17, 0.45 + Math.cos(a) * 0.2]; }), 0.012, 5, 0.5);      // seat springs and steering wheel
    // load bed: side boards, bent hoops of the canvas cover, burnt load
    boxy(B, -1.35, 3, 0.8, 0.88, -1.1, 1.1, { tint: 0.55 }); for (let i = 0; i < 6; i++) boxy(B, -1.2 + i * 0.8, -1.12 + i * 0.8, 0.64, 0.8, -1.05, 1.05, { tint: 0.6 });
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) boxy(B, -1.35 + i * 0.855, -1.29 + i * 0.855, 0.85, 1.52, s * 1.08 - 0.03, s * 1.08 + 0.03, { tint: 0.9 }); for (const [y, a, b] of [[0.9, -1.35, 3], [1.12, -1.35, s > 0 ? 3 : 1.2], [1.34, s > 0 ? -0.45 : -1.35, 3]]) boxy(B, a, b, y, y + 0.17, s * 1.06 - 0.015, s * 1.06 + 0.015, { tint: vary(0.3) }); }
    boxy(B, -1.35, -1.3, 0.88, 1.75, -1.05, 1.05, { tint: 0.75 }); { const g = ([x, y, z]) => [3.02 + y * 0.35, 0.84 - y * 0.93, z + x * 0.04]; slab(B, -0.02, 0.02, 0, 0.6, -1.04, 1.04, g, 0.9); }
    for (const [a, lean, low] of [[-0.45, 0.05, 0], [0.85, 0.3, 0.12], [2.2, -0.12, 0]]) pipe(B, [[a, 1.45, -1.06], [a + lean * 0.4, 2.05, -1.03], [a + lean * 0.8, 2.42 - low, -0.7], [a + lean, 2.52 - low * 2.5, 0], [a + lean * 0.8, 2.42 - low, 0.7], [a + lean * 0.4, 2.05, 1.03], [a, 1.45, 1.06]], 0.022, 6, 0.85);
    for (const [x, z, s, t] of [[-0.7, -0.5, 0.5, 0.2], [0, 0.45, 0.56, 0.7], [1.3, -0.3, 0.46, 1.2], [2.2, 0.4, 0.5, 0.1]]) { const q = ([a, b, c]) => [x + a * Math.cos(t) + c * Math.sin(t), 0.88 + b, z - a * Math.sin(t) + c * Math.cos(t)]; slab('rubber', -s / 2, s / 2, 0, s * 0.7, -s / 2, s / 2, q, 1.15); for (const k of [-1, 1]) slab(B, -s / 2 - 0.02, s / 2 + 0.02, 0.05, 0.11, k * s / 2 - 0.02, k * s / 2 + 0.02, q, 0.7); }
    free();
    // rubble closes the gaps to both walls
    for (const [z0, z1] of [[-22, -21.1], [-15.9, -15]]) { const H = heap(33.7, 37.3, z0, z1, () => 0.85, 0.7); chunks(16, 34, 37, z0 + 0.1, z1 - 0.1, H, 1.15); } chunks(20, 32.6, 34.4, -21.6, -15.4, () => 0, 0.5);
  }

  // --- south-west: two cars that ran into each other, with concrete barriers behind them ---
  {
    car(-23.6, 9.35, Math.PI / 2 - 0.35, { ends: 'paintBlue', doors: 'paint', crash: true }); car(-23.4, 12.7, -Math.PI / 2 - 0.35, { ends: 'paint', doors: 'paintOrange', crash: true });
    for (const z of [8, 10, 12, 14]) barrier(-26.55, z, 0);
    const none = () => 0; for (const [z0, z1] of [[7, 7.7], [14.3, 15]]) { const H = heap(-25.4, -21.7, z0, z1, () => 0.62, 0.8); chunks(12, -25, -22, z0 + 0.1, z1 - 0.1, H, 1.1); } chunks(20, -22.2, -20.4, 8, 14.4, none, 0.42);
    quad('rubber', -23, 11.2, 2, 1.7, 0.5, 0.8, 0.008); for (const [x, z, t] of [[-21.4, 10.3, 0.4], [-21, 12.4, 1.6]]) slab('metal', -0.45, 0.45, 0, 0.05, -0.07, 0.07, tilt([x, 0.01, z], t, 0.05, 0.04), 1.1);      // oil, torn-off trim
    tyre(tilt([-20.9, 0.1, 9.1], 0, 0, 0)); 
  }

  // --- south-east: rubble, old tyres and a power pole that fell across the street ---
  {
    const H = heap(32.9, 38, 7, 15, (x, z) => 1.0 + 0.45 * soft(1 - Math.abs(z - 10.9) / 2.2));
    for (const [x, z, y, w, d, ry, rx, rz, name] of [[35.6, 8.4, 1.15, 0.9, 0.7, 0.4, 0.3, 0.2, 'concrete'], [34.9, 11.4, 1.55, 0.8, 0.7, 1.4, -0.35, 0.3, 'plasterGrey0'], [35.8, 13.6, 1.15, 0.85, 0.75, 2.4, 0.25, -0.3, 'concrete']]) { const at = tilt([x, y, z], ry, rx, rz); slab(name, -w, w, -0.08, 0.08, -d, d, at, vary(0.2)); slab(name, w - 0.02, w + 0.17, -0.08, 0.08, -d * 0.3, d * 0.6, at, 0.86); if (name === 'concrete') rebar(at, [[w + 0.15, 0, 0, 0.36, 0.15], [w, 0, -d * 0.6, 0.3, 0.24]]); }
    chunks(170, 33.1, 37.8, 7.1, 14.9, H, 0.9); chunks(18, 31.9, 33.5, 7.3, 14.7, () => 0, 0.5);
    // tyres: stacks in front, single ones on the heap
    for (const [x, z, n] of [[33.75, 9.2, 4], [33.65, 9.95, 3], [33.8, 12.9, 4], [33.6, 13.65, 2], [34.1, 7.6, 3]]) for (let k = 0; k < n; k++) tyre(tilt([x + (rnd() - 0.5) * 0.08, 0.11 + k * 0.215, z + (rnd() - 0.5) * 0.08], rnd() * 6, 0, 0), 0.33, vary(0.3)); for (const [x, z, a, b] of [[34.5, 10.8, 0.5, 0.3], [35.3, 9.6, -0.4, 0.5], [34.6, 14.2, 0.3, -0.5], [35.9, 12.2, 0.2, 0.4]]) tyre(tilt([x, H(x, z) + 0.13, z], 0, a, b), 0.35, vary(0.3)); tyre(tilt([33.25, 0.31, 11.7], 0.4, 0, 1.25), 0.33);
    // the pole: a splintered stump at the wall, the rest across the heap, its wires on the ground
    pole('wood', [36.3, 0, 14.6], [36.3, 1.5, 14.55], 0.1, 8, 0.7); for (let i = 0; i < 6; i++) { const a = i * 1.05; pole('wood', [36.3 + Math.cos(a) * 0.055, 1.4, 14.55 + Math.sin(a) * 0.055], [36.3 + Math.cos(a) * 0.07, 1.62 + rnd() * 0.22, 14.55 + Math.sin(a) * 0.07], 0.022, 5, 1); }
    const a = [36.2, 1.62, 14.1], b = [34.5, 1.72, 7.9]; pole('wood', a, b, 0.1, 9, 0.75); slab('wood', -0.75, 0.75, -0.05, 0.05, -0.05, 0.05, tilt([34.65, 1.8, 8.5], 0.25, 0, 0.25), 0.8); for (const k of [-0.6, 0, 0.6]) turned('paint', tilt([34.65, 1.86, 8.5], 0.25, 0, 0.25)([k, 0, 0]), [[0.035, 0], [0.045, 0.04], [0.025, 0.06], [0.035, 0.09], [0, 0.1]], 8, 1);
    for (const [x, z, X, Z] of [[34.1, 8.6, 31.6, 9.6], [34.7, 8.4, 32.2, 7.6]]) { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([lerp(x, X, t) + Math.sin(t * 9) * 0.12, Math.max(0.012, lerp(1.85, -1.6, t * 1.15)), lerp(z, Z, t) + Math.sin(t * 7 + x) * 0.16]); } pipe('rubber', p, 0.012, 5, 0.8); }
    cable([23.6, 6.2, 14.6], [27.4, 0.03, 14.2], 0.5);      // a torn wire from the last pole
  }

  // cover in front of the roadblocks
  barrier(-17.55, -18.6, 0); crate(-15.2, 0, -16, 1.18, 0); barrier(29.85, -20, 0); crate(28, 0, -16.2, 1.18, 0); barrier(-17.35, 9.4, 0); crate(-19.8, 0, 14, 1.18, 0); barrier(30.25, 12.6, 0); crate(27.6, 0, 8, 1.18, 0);
  return { tilt, heap, chunks, rebar };      // also used by js/ruins.js
}
