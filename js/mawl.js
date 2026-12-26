// The MAWL-C1+ laser module of the MCX: a tube beside the top rail, held by a clamp on the rail that also carries the two fire buttons.
// Shaped after the user's photo of one on a rail and references/3-weapon/ACW-laser-module.webp (same module). Real size: 140 mm long, 71 mm wide, 51 mm high. No maker's name on it.
const MAWL = { side: 0.0375, up: 0.0315, ahead: 0.012 };      // middle of the tube: metres to the right of the barrel, above it, and how far the tip sticks out past the handguard
function makeMawl({ box, plate, limb, V }, disc, decal) {
  const B = MCX.bore, X = MAWL.side, Y = B + MAWL.up, tip = MCX.back - MCX.long - MAWL.ahead, Z = u => tip + u, K = 'gunBlack', D = 'gunDark';      // u: metres behind the tip
  const circle = (r, n, x = 0, y = 0, turn = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28319 + turn) * r, y + Math.sin(i / n * 6.28319 + turn) * r]), R8 = Math.cos(Math.PI / 8), oct = a => circle(a / R8, 8, 0, 0, Math.PI / 8), ribbed = (r, n) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * 3.14159, q = i % 2 ? r : r * 0.93; return [Math.cos(a) * q, Math.sin(a) * q]; });
  const slab = (m, pts, holes, u0, u1, shade) => plate(m, pts.map(([x, y]) => [X + x, Y + y]), holes.map(h => h.map(([x, y]) => [X + x, Y + y])), Z(u0), Z(u1), 'z', shade), tube = (m, rings, n, o) => limb(m, rings.map(([u, r, s]) => [X, Y, Z(u), r, r, s]), n, [1, 0, 0], o);

  // --- front: a dial with the openings for the laser and the infrared light, inside an eight-sided hood ---
  const eyes = [[-0.0058, 0.0046, 0.0036], [0.0052, 0.0006, 0.0052], [-0.0048, -0.0058, 0.0027], [0.0012, -0.0092, 0.002]];
  slab(D, circle(0.0136, 20), eyes.map(([x, y, r]) => circle(r, 10, x, y)), 0, 0.0045, 1.7); slab(D, ribbed(0.0138, 18), [], 0.0045, 0.014, 1.25);
  eyes.slice(0, 3).forEach(([x, y, r]) => disc('gunLens', 'z', X + x, Y + y, Z(0.0044), r * 0.9, -0.0002, 1, 10)); disc('gunSteel', 'z', X - 0.0008, Y - 0.0008, Z(0), 0.0014, -0.0003, 0.6, 6);
  for (const s of [-1, 1]) box(D, X + s * 0.0028 - 0.0013, X + s * 0.0028 + 0.0013, Y + 0.0128, Y + 0.0162, Z(-0.0008), Z(0.0065), { shade: 1.5 });      // tab to turn the dial
  slab(K, oct(0.0168), [circle(0.0146, 18)], 0.0065, 0.033, 1.06); limb(K, [[X, Y, Z(0.033), 0.0168 / R8, 0.0168 / R8, 1], [X, Y, Z(0.0375), 0.0154, 0.0154, 0.9]], 4.6, [1, 0, 0], { turn: Math.PI / 8 });
  // on the tube: a = direction seen from behind (0 = right, a quarter turn = up), r = distance from its middle. The controls face up and a little towards the rail
  const A = 2.27, out = (a, r, u) => [X + Math.cos(a) * r, Y + Math.sin(a) * r, Z(u)], patch = (m, a, r, pts, h, shade) => plate(m, pts, [], 0, h, v => V(X + Math.cos(a) * (r + v.z) + Math.sin(a) * v.x, Y + Math.sin(a) * (r + v.z) - Math.cos(a) * v.x, Z(v.y)), shade);
  patch(K, Math.PI * 0.75, 0.0167, [[0, 0.011], [0.005, 0.0205], [-0.005, 0.0205]], 0.0009, 1.3);      // arrow on the hood
  disc(D, 'x', X + 0.0168, Y, Z(0.0225), 0.0052, 0.0006, 1.5, 12); box(D, X + 0.0172, X + 0.0177, Y - 0.0042, Y + 0.0042, Z(0.0218), Z(0.0232), { shade: 0.4 });      // screw to line up the laser

  // --- neck with its window, and the big rounded switch ---
  tube(K, [[0.036, 0.0147], [0.066, 0.0147]], 12); patch(D, A - 0.2, 0.014, [[-0.0036, 0.0395], [0.0036, 0.0395], [0.0036, 0.0495], [-0.0036, 0.0495]], 0.0011, 0.6); for (const s of [-1, 1]) patch(D, A - 0.2 + s * 0.47, 0.0145, circle(0.0015, 7, 0, 0.0445), 0.0003, 0.4);
  { const c = [-Math.sin(A), Math.cos(A), 0]; limb(D, [[...out(A, 0.011, 0.0602), 0.0086, 0.0096, 1.2], [...out(A, 0.0175, 0.0602), 0.0085, 0.0095, 1.5], [...out(A, 0.0202, 0.0602), 0.0066, 0.0076, 2], [...out(A, 0.0212, 0.0602), 0.004, 0.005, 2.3]], 9, c, { cap1: true });
    patch(D, A, 0.0195, [[-0.0076, 0.0588], [0.0076, 0.0588], [0.0076, 0.0616], [-0.0076, 0.0616]], 0.0028, 1.8); }
  for (const [y, u, m] of [[0.0052, 0.0655, 'gunBlue'], [-0.0052, 0.0655, D]]) disc(m, 'x', X + 0.0136, Y + y, Z(u - 0.0045), 0.0019, 0.0012, 0.9, 7);

  // --- body and battery compartment ---
  slab(K, oct(0.0158), [], 0.0655, 0.1142, 1.02); { const x = X + 0.016; decal('mawlWarn', [x, Y - 0.0062, Z(0.105)], [x, Y - 0.0062, Z(0.0805)], [x, Y + 0.0062, Z(0.0805)], [x, Y + 0.0062, Z(0.105)]); }
  slab(D, oct(0.0152), [], 0.114, 0.1152, 0.8); slab(K, oct(0.0165), [], 0.115, 0.1282, 0.96); for (const u of [0.1178, 0.1214, 0.125]) patch(K, Math.PI / 4, 0.0163, [[-0.0055, u - 0.0009], [0.0055, u - 0.0009], [0.0055, u + 0.0009], [-0.0055, u + 0.0009]], 0.0011, 1.2);
  slab(D, ribbed(0.0128, 14), [], 0.128, 0.1385, 1.4); tube(D, [[0.1385, 0.0119, 1.4], [0.1398, 0.0102, 1.7]], 12, { cap1: true });
  limb(D, [[0.026, 0.0445, 0.1225], [0.0205, 0.0475, 0.1245], [0.014, 0.0462, 0.1295], [0.0125, 0.0445, 0.1345], [0.0165, 0.0435, 0.1375], [0.0245, 0.0415, 0.1365], [0.0288, 0.0405, 0.1345]].map(([x, y, u]) => [x, B + y, Z(u), 0.0006, 0.0006, 1.8]), 3, [0, 1, 0]);      // thin wire that keeps the cap from getting lost

  // --- the clamp: from the top of the tube over the rail, with its jaws around both edges ---
  const slope = 0.0036 / 0.0475, up = x => B + 0.044 + (x + 0.0115) * slope, flat = [Math.cos(slope), Math.sin(slope), 0], over = (x, h, u) => [x - flat[1] * h, up(x) + flat[0] * h, Z(u)];      // h: height above its sloping top
  const jaws = [[-0.0158, 0.0345], [-0.0142, 0.0312], [-0.0098, 0.0318], [-0.0098, 0.0332], [-0.0112, 0.0352], [-0.0112, 0.0376], [0.0112, 0.0376], [0.0112, 0.0352], [0.0098, 0.0332], [0.0098, 0.0318], [0.0165, 0.0305], [0.025, 0.0235], [0.0415, 0.03]].map(([x, y]) => [x, B + y]);
  const shape = l => [[0.0415, up(0.0365) - l], [0.036, up(0.036) - l], [-0.0115 + l, up(-0.0115) - l], [-0.0146 + l, B + 0.0427 - l], [-0.0158 + l, B + 0.0405], ...jaws]; plate(K, shape(0), [], Z(0.0708), Z(0.1132), 'z', 1.08); for (const [a, c] of [[0.0698, 0.0708], [0.1132, 0.1142]]) plate(K, shape(0.0009), [], Z(a), Z(c), 'z', 1);
  box(D, -0.0163, -0.0152, B + 0.034, B + 0.0415, Z(0.0908), Z(0.0932), { shade: 0.5 }); for (const u of [0.0775, 0.1065]) disc(D, 'x', -0.0158, B + 0.0372, Z(u), 0.0026, -0.0007, 1.6, 7);      // notch and clamp screws on the left
  const knob = (m, x, u, rows, n) => limb(m, rows.map(([r, h, s]) => [...over(x, h, u), r, r, s]), n, flat, { cap1: true }), line = (m, x0, x1, u0, u1, h, shade) => plate(m, [[x0, u0], [x1, u0], [x1, u1], [x0, u1]], [], 0, 0.0003, v => V(...over(v.x, h + v.z, v.y)), shade);
  for (const u of [0.0818, 0.1022]) {      // two large domed buttons, 20 mm apart
    knob(K, -0.0032, u, [[0.0094, -0.0004, 0.7], [0.0093, 0.0006, 0.75]], 14); knob(D, -0.0032, u, [[0.0084, 0.0004, 1.3], [0.0078, 0.0014, 1.5], [0.0058, 0.0024, 1.8], [0.003, 0.003, 2.1]], 12);
    decal('mawlFire', over(0.0128, 0.0002, u - 0.0046), over(0.0128, 0.0002, u + 0.0034), over(0.0168, 0.0002, u + 0.0034), over(0.0168, 0.0002, u - 0.0046)); line('gunMark', 0.0068, 0.0122, u - 0.0007, u - 0.0003, 0, 0.8);
  }
  knob(D, 0.0084, 0.092, [[0.0055, -0.0003, 1.3], [0.0054, 0.0011, 1.6]], 12); for (const d of [-0.0018, 0.0018]) line(D, 0.0084 - 0.0048, 0.0084 + 0.0048, 0.092 + d - 0.0006, 0.092 + d + 0.0006, 0.0011, 0.4);      // dial between them
  for (const [x, u] of [[0.0215, 0.0745], [0.0215, 0.1098]]) knob('gunSteel', x, u, [[0.0009, -0.0002, 0.9], [0.0009, 0.0002, 1.2]], 5);
  RIFLE.lens = [X + eyes[0][0], Y + eyes[0][1], Z(-0.0005)];      // the green beam starts here
}
