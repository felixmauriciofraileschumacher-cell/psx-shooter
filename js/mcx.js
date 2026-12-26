// The MCX in .300 Blackout, with its suppressor inside the handguard. Measured from references/3-weapon/mcx-side.jpg (receiver, light folding stock)
// and sig-mcx-sur300.jpg (handguard). The scale comes from the teeth of the top rail, which stand exactly 10 mm apart.
// Like the KS rifles it has no maker's name or logo. Its laser module is in mawl.js.
const MCX = {
  drop: 0.014,      // the pistol grip, trigger, fire selector and right hand sit this much lower than on the KS rifles
  mag: [0, -0.014, -0.011],      // the magazine too, and a little further forward
  bore: -0.0754, port: -0.03,
  back: -0.0867, long: 0.2275, tip: 0.093,      // where the handguard starts, how long it is, and how far the suppressor sticks out of it. The handguard is one M-LOK slot (40.5 mm) shorter than in the photos, the suppressor sticks out 1 cm more (user's choice)
  // half of the handguard seen from the front, in metres from the middle of the barrel [right, up], from the rail down: a tall oval with flat sides
  oval: [[0.0105, 0.029], [0.019, 0.0225], [0.0245, 0.0075], [0.0245, -0.0105], [0.0185, -0.0215], [0.009, -0.029]],
  rail: 0.0374,      // top of the rail above the bore
  hold: 0.157,      // where the left hand holds it, behind the front of the handguard: the thumb rests right behind the laser module
};
// how far a point is outside the handguard and rail (negative = inside). The left hand is shaped around this
MCX.gun = (() => {
  const l = [...MCX.oval, [-0.009, -0.029]], edges = l.slice(1).map((q, i) => { const p = l[i], n = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / n, ny = (q[0] - p[0]) / n; return [nx, ny, nx * p[0] + ny * p[1]]; }); edges.push([0, 1, 0.029]);
  return (x, y) => { x = Math.abs(x); let d = -1; for (const [a, b, c] of edges) d = Math.max(d, a * x + b * y - c); return Math.min(d, Math.max(x - 0.0105, y - MCX.rail, -y)) + 0.0007; };
})();

// The left hand on this handguard: the same natural grip as on the KS rifles, fitted to the taller oval within the same joint limits. The thumb rests along the upper left side.
MCX.hand = { ...HAND, gun: MCX.gun,
  grip: {
    fingers: [
      [[-0.0631, -0.0311, 0.0173], [-0.0157, -0.0398, -0.0308], [0.0156, -0.0374, -0.0552], [0.0289, -0.0195, -0.0544], [0.0324, -0.0083, -0.0528]],
      [[-0.0659, -0.0367, 0.0304], [-0.0183, -0.0467, -0.0121], [0.0193, -0.0419, -0.0356], [0.0316, -0.0187, -0.0346], [0.0327, -0.0056, -0.0336]],
      [[-0.0609, -0.037, 0.0407], [-0.0145, -0.0464, 0.0072], [0.0208, -0.0421, -0.014], [0.0318, -0.0189, -0.0142], [0.0324, -0.0055, -0.014]],
      [[-0.0531, -0.0294, 0.0509], [-0.0072, -0.0368, 0.0238], [0.0171, -0.0398, 0.0022], [0.0258, -0.0259, -0.0054], [0.0297, -0.0143, -0.0093]]],
    thumb: [[-0.0533, -0.0189, 0.0159], [-0.0454, 0.0158, -0.0137], [-0.0262, 0.0343, -0.0317], [-0.0182, 0.033, -0.0441]],
  },
  from: [-0.118, -0.082, -0.1], size: [0.186, 0.155, 0.2], wrist: [-0.0723, -0.0367, 0.0485],
  turned: [[-0.1, -0.3, 16.5], [-0.1, -1.7, 13.8], [1.8, -4.6, 12.6], [7.7, -1.6, 15.7], [-2.3, 2.4, 31.9]],      // degrees between this grip and the KS one, so the fingers still close properly around the magazine
};

function makeMcx({ box, plate, limb, hollow, solid, V }, disc, decal) {
  const B = MCX.bore, F = MCX.back, G = F - MCX.long, T = 'gunBlack', D = 'gunDark', ST = 'gunSteel', GREY = 1.3;      // the handguard is a shade lighter than the receiver, as in the photos
  const P = ([x, y]) => [0.032 + (428 - x) * 0.000935, -0.038 - (y - 255) * 0.000935];      // photo pixels -> [z, y]
  const both = (m, pts, half, shade, holes = []) => plate(m, pts.map(P), holes.map(h => h.map(P)), -half, half, 'x', shade);
  const on = (s, m, pts, x0, x1, shade, holes = []) => plate(m, pts.map(P), holes.map(h => h.map(P)), Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 'x', shade, s > 0 ? 'd0' : 'd1'), sides = (...a) => { on(1, ...a); on(-1, ...a); };
  const stud = (s, m, x, p, r, d, shade, n = 12) => { const [z, y] = P(p); disc(m, 'x', s * x, y, z, r, s * d, shade, n); }, ring = (x, y, r, n = 12) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r]);

  // --- handguard: every flat of the oval is its own plate with real openings. Along the plate: 0 = at the receiver ---
  { const mm = l => l.map(([a, b]) => [a / 1000, b]), slot = (a, c, w = 0.0037) => { const e = 0.0021; return mm([[a, -w + e], [a + 2.1, -w], [c - 2.1, -w], [c, -w + e], [c, w - e], [c - 2.1, w], [a + 2.1, w], [a, w - e]]); };
    // a slanted opening: leans forward towards the bottom. a, c: its length at the top; lean: shift at the bottom, in millimetres
    const slant = (a, c, lean, w) => mm([[a + 1.2, w], [c - 1, w], [c + lean * 0.18, w * 0.68], [c + lean - 0.6, -w * 0.72], [c + lean - 1.8, -w], [a + lean + 1, -w], [a + lean * 0.82, -w * 0.68], [a + 0.2, w * 0.72]]);
    const straight = [69, 109.5, 150, 190.5].map(a => slot(a, a + 32.5)), low = Array.from({ length: 8 }, (_, i) => slant(66 + i * 19.6, 77 + i * 19.6, 9, 0.0045)), high = [...[69, 89.5, 110].map(a => slant(a, a + 13, 4, 0.0042)), slant(137.5, 163.5, 3, 0.0052), slant(171.5, 178.5, 5, 0.0048), slant(189.5, 213.5, 3, 0.0052)], top = [[92, 104], [131.5, 139.5], [143.5, 162.5], [191.5, 212.5]].map(([a, c]) => slant(a, c, 3, 0.0028));
    const long = MCX.long, O = MCX.oval, holes = [top, high, straight, low, []], shades = [1.06, 1.05, 1, 0.88, 0.8], wall = 0.0024;
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
      const [x0, y0] = O[k], [x1, y1] = O[k + 1], w = Math.hypot(x1 - x0, y1 - y0) / 2, up = V((x0 - x1) / w / 2, (y0 - y1) / w / 2, 0), n = V(up.y, -up.x, 0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cut = k === 0 ? 0.03 : k === 1 ? 0.012 : 0;      // the upper back corner is cut off at a slant
      const edge = [[k < 2 ? cut - (k ? 0.012 : 0.018) : 0, -w], [long, -w], [long, w], [cut, w]];
      const round = k === 2 ? [ring(0.048, 0, 0.0052, 12)] : [];
      plate(T, edge, [...holes[k], ...round], 0, wall, v => V(s * (cx + up.x * v.y + n.x * (v.z - wall)), B + cy + up.y * v.y + n.y * (v.z - wall), F - v.x), shades[k] * GREY);
      if (k === 2) { disc(D, 'x', s * 0.0205, B + cy, F - 0.048, 0.0054, s * 0.0026, 0.5, 12, { top: 1 }); }
    }
    const bottom = [[0, -0.009], [long, -0.009], [long, 0.009], [0, 0.009]]; plate(T, bottom, straight, 0, wall, v => V(v.y, B - 0.029 + v.z, F - v.x), 0.76 * GREY);
    const h = MCX.oval.map(([x, y]) => [x - 0.0003, B + y]); plate(T, [...h, ...h.map(([x, y]) => [-x, y]).reverse()], [], F - 0.0012, F + 0.002, 'z', 0.9 * GREY);      // closes the back end
    // markings: the gas setting for quiet (subsonic) and normal ammunition
    const word = (m, s) => { const [x0, y0] = O[1], [x1, y1] = O[2], at = (k, z) => [s * (x0 + (x1 - x0) * k + 0.0003), B + y0 + (y1 - y0) * k + 0.0001, z], a = F - 0.0235, c = F - 0.0475; s > 0 ? decal(m, at(0.72, a), at(0.72, c), at(0.3, c), at(0.3, a)) : decal(m, at(0.72, c), at(0.72, a), at(0.3, a), at(0.3, c)); }; word('mcxSub', 1); word('mcxSuper', -1);
    for (const s of [-1, 1]) { disc(D, 'x', s * 0.0238, B + 0.0008, F - 0.012, 0.003, s * 0.0011, 1.5, 9); }      // screws that hold the handguard
  }
  // --- inside it: a short barrel, the gas block, and the suppressor that starts halfway ---
  const inside = F - 0.135, S = G - MCX.tip, R = 0.0202;
  limb(D, [[0, B, F, 0.0135, 0.0135, 0.8], [0, B, inside + 0.004, 0.0135, 0.0135, 0.8]], 7); limb(ST, [[0, B, inside + 0.006, 0.0105, 0.0105, 0.35], [0, B, inside - 0.002, 0.0105, 0.0105, 0.35]], 7);
  box(D, -0.0085, 0.0085, B + 0.009, B + 0.026, F - 0.206, F - 0.18, { shade: 1.5 }); box(D, -0.0065, 0.0065, B + 0.017, B + 0.0255, F - 0.18, F, { shade: 0.9 });      // gas block and piston
  limb(T, [[0, B, inside, 0.0185, 0.0185, 0.7], [0, B, inside - 0.003, R, R, 0.8], [0, B, G, R, R, 0.8], [0, B, G - 0.004, R, R, 1.05], [0, B, S + 0.0022, R, R, 1.05], [0, B, S, R - 0.0006, R - 0.0006, 1.2]], 14, [1, 0, 0], { cap0: true });
  for (const z of [MCX.tip - 0.007, 0.0125]) limb(D, [[0, B, S + z, R + 0.0002, R + 0.0002, 0.9], [0, B, S + z - 0.0012, R + 0.0002, R + 0.0002, 0.9]], 14, [1, 0, 0], { cap0: true, cap1: true });      // fine grooves
  hollow(T, B, [[R - 0.0006, S, 1.15], [0.0172, S, 1.15], [0.0168, S + 0.0006, 0.8], [0.0168, S + 0.0042, 0.45]], 14); hollow(D, B, [[0.0168, S + 0.0042, 1.3], [0.0098, S + 0.0042, 1.6], [0.0086, S + 0.0012, 2.3], [0.005, S + 0.0012, 2.3], [0.0048, S + 0.013, 0.4], [0, S + 0.013, 0.2]], 14);      // rim, end plate and the hole for the bullet
  for (let k = 0; k < 6; k++) { const a = k * 1.0472; box(D, Math.sin(a) * 0.0192 - 0.0021, Math.sin(a) * 0.0192 + 0.0021, B + Math.cos(a) * 0.0192 - 0.0011, B + Math.cos(a) * 0.0192 + 0.0011, S - 0.0002, S + 0.0048, { rz: -a, shade: 0.45 }); }      // notches for the tool

  // --- top rail: one piece from the charging handle to the front of the handguard ---
  const top = B + MCX.rail, end = P([387, 0])[0];
  box(T, -0.0095, 0.0095, top - 0.0095, top - 0.004, G, end + 0.004, { shade: 0.85 }); for (let i = 0; G + 0.0005 + i * 0.01 + 0.0052 < end; i++) { const z = G + 0.0005 + i * 0.01; plate(T, [[-0.0085, top - 0.0042], [0.0085, top - 0.0042], [0.0107, top - 0.0022], [0.0085, top], [-0.0085, top], [-0.0107, top - 0.0022]], [], z, z + 0.0052, 'z', 1.08); }

  // --- folded iron sights, one at each end of the rail. Lying flat they stay below the view through the red dot ---
  // z0: the hinge, dir: which way the sight lies (-1 = towards the muzzle). u runs along the sight from the hinge, h is the height above the rail
  const ironSight = (z0, dir, front) => {
    const Z = u => z0 + dir * u, flat = (m, pts, holes, h0, h1, shade) => plate(m, pts, holes, 0, h1 - h0, v => V(v.x, top + h0 + v.z, Z(v.y)), shade), mirror = l => [...l, ...l.map(([x, u]) => [-x, u]).reverse()], span = (a, c) => [Math.min(Z(a), Z(c)), Math.max(Z(a), Z(c))];
    plate(T, mirror([[0.0126, -0.0012], [0.0126, -0.0048], [0.0102, -0.0074], [0.0102, -0.0046], [0.0112, -0.0024], [0.0092, 0.0001]]).map(([x, y]) => [x, top + y]), [], ...span(-0.0075, 0.0145), 'z', 0.95);      // clamp around the rail
    flat(T, mirror([[0.0104, -0.0075], [0.0126, -0.0055], [0.0126, 0.0125], [0.0104, 0.0145]]), [], -0.0014, 0.0016, 1.05);
    for (const s of [-1, 1]) { plate(T, [[-0.0066, 0.001], [-0.0056, 0.0058], [-0.0026, 0.0084], [0.0026, 0.0084], [0.0056, 0.0058], [0.0085, 0.001]].map(([u, h]) => [Z(u), top + h]), [], Math.min(s * 0.0064, s * 0.0092), Math.max(s * 0.0064, s * 0.0092), 'x', 1.08); disc(D, 'x', s * 0.0092, top + 0.0046, Z(0), 0.0022, s * 0.0009, 1.7, 9); }      // ears with the hinge pin
    limb(D, [[-0.0064, top + 0.0046, Z(0), 0.0034, 0.0034, 1.3], [0.0064, top + 0.0046, Z(0), 0.0034, 0.0034, 1.3]], 6, [0, 1, 0]);
    disc(D, 'x', 0.0124, top - 0.0032, Z(0.0035), 0.0036, 0.0022, 1.6, 9); box(D, 0.0143, 0.0149, top - 0.0036, top - 0.0028, ...span(0.0008, 0.0062), { shade: 0.5 });      // clamp screw with its slot
    if (front) {      // two wings protect the thin post between them
      flat(T, mirror([[0.0058, 0.001], [0.0058, 0.0155]]), [], 0.0018, 0.0062, 1);
      for (const s of [-1, 1]) flat(T, [[s * 0.0058, 0.0155], [s * 0.0085, 0.0205], [s * 0.0085, 0.031], [s * 0.0062, 0.0335], [s * 0.0056, 0.031], [s * 0.0056, 0.022], [s * 0.0024, 0.0155]], [], 0.0018, 0.0062, 1.06);
      limb(D, [[0, top + 0.004, Z(0.015), 0.0022, 0.0022, 1.5], [0, top + 0.004, Z(0.0205), 0.0022, 0.0022, 1.5]], 5, [1, 0, 0], { cap0: true, cap1: true }); limb(D, [[0, top + 0.004, Z(0.0205), 0.001, 0.001, 1.8], [0, top + 0.004, Z(0.0305), 0.001, 0.001, 1.8]], 4, [1, 0, 0], { cap1: true });
    } else {      // the round peep hole you would look through
      const r = (x, k) => Array.from({ length: k }, (_, i) => [Math.cos(i / k * 6.2832) * x, 0.0258 + Math.sin(i / k * 6.2832) * x]); flat(T, mirror([[0.0058, 0.001], [0.0058, 0.0145], [0.0044, 0.0185], [0.0072, 0.0222], [0.0078, 0.0262], [0.0062, 0.0306], [0.003, 0.033]]), [r(0.0036, 12)], 0.0018, 0.0056, 1.03);
      flat(D, r(0.0052, 12), [r(0.0026, 10)], 0.0056, 0.0066, 1.7);
      disc(D, 'x', 0.0056, top + 0.0038, Z(0.0125), 0.003, 0.0052, 1.6, 9);      // wheel for the side-to-side setting
    }
  };
  ironSight(0.0605, -1, false); ironSight(G + 0.009, 1, true);

  // --- upper receiver: wide and flat-sided, as thick as the rest of the rifle ---
  const U = 0.0186, L = 0.0152;
  both(T, [[572, 270], [572, 316], [374, 316], [364, 312], [357, 305], [354, 296], [353, 270]], U, 1);
  { const y = p => P([0, p])[1]; plate(T, [[-U, y(270)], [U, y(270)], [U - 0.0016, y(267)], [0.0105, y(261.5)], [-0.0105, y(261.5)], [-U + 0.0016, y(267)]], [], F - 0.002, P([353, 0])[0], 'z', 1.08); }
  sides(D, [[571, 284], [569, 279.5], [552, 279.5], [549, 284], [552, 289], [569, 289]], U - 0.001, U + 0.0003, 0.55);      // oval recess in front
  sides(D, [[437, 279.5], [357, 279.5], [357, 282.5], [437, 285.5]], U - 0.001, U + 0.0003, 1.05); sides(T, [[437, 286.5], [357, 283.5], [357, 287], [437, 289]], U - 0.001, U + 0.0007, 1.14);      // long groove along the back
  // right: ejection port with its cover, hinge and the block that throws the empty cases forward
  on(1, T, [[544, 309], [544, 283], [538, 277.5], [456, 277.5], [451, 283], [451, 309]], U - 0.001, U + 0.0016, 1.06, [[[537, 304], [537, 285], [534, 282], [458, 282], [455, 285], [455, 304]]]); on(1, D, [[537, 304], [537, 283], [455, 283], [455, 304]], U - 0.002, U + 0.0003, 1.5);
  on(1, T, [[534, 302], [534, 287], [504, 287], [504, 302]], U, U + 0.0009, 1.12); on(1, T, [[486, 302], [486, 287], [458, 287], [458, 302]], U, U + 0.0009, 1.12); on(1, ST, [[500.5, 297.5], [500.5, 287], [488.5, 287], [488.5, 297.5]], U, U + 0.0014, 0.42); on(1, D, [[503, 302.5], [503, 300.5], [485, 300.5], [485, 302.5]], U, U + 0.0016, 0.5);
  { const [z0, y] = P([541, 306.5]), z1 = P([453, 0])[0]; limb(D, [[U + 0.0014, y, z0, 0.0015, 0.0015, 2], [U + 0.0014, y, z1, 0.0015, 0.0015, 2]], 5, [1, 0, 0], { cap0: true, cap1: true }); }
  { const Q = (x, px, py) => { const [z, y] = P([px, py]); return [x, y, z]; }, i = U - 0.002, o = U + 0.0082, a = Q(i, 451, 278), b = Q(o, 446, 279), c = Q(o, 438, 279), d = Q(i, 436, 278), a1 = Q(i, 451, 305), b1 = Q(o, 446, 303), c1 = Q(o, 438, 303), d1 = Q(i, 436, 305), e = Q(i, 395, 291), f = Q(i, 395, 303), e1 = Q(U + 0.0015, 397, 292), f1 = Q(U + 0.0015, 397, 302), g = Q(U + 0.0066, 438, 290);
    solid(T, Q(U, 443, 292), [[[a, b, b1, a1], 1.25], [[b, c, c1, b1], 1.2], [[c, d, d1, c1], 0.85], [[a, b, c, d], 1.15], [[a1, b1, c1, d1], 0.72]]);
    solid(T, Q(i, 420, 297), [[[g, Q(U + 0.0066, 438, 303), f1, e1], 1.12], [[g, e1, e, Q(i, 438, 290)], 1.25], [[Q(U + 0.0066, 438, 303), f1, f, Q(i, 438, 303)], 0.72], [[e1, f1, f, e], 0.9]]); }
  // left: a plain cover plate with two screws, and a slanted step below it
  on(-1, T, [[526, 291], [530, 287], [530, 280], [526, 276.5], [468, 276.5], [462, 280], [462, 287], [466, 291]], U - 0.001, U + 0.0011, 0.9); on(-1, D, [[517, 289], [517, 278.5], [474, 278.5], [474, 289]], U, U + 0.0014, 1.35); for (const x of [523, 468]) { stud(-1, D, U + 0.0009, [x, 283.5], 0.0036, 0.0009, 1.7); stud(-1, ST, U + 0.0018, [x, 283.5], 0.0016, 0.0002, 0.45, 6); }
  on(-1, T, [[536, 311], [536, 302], [525, 293], [360, 293], [361, 304], [368, 311]], U - 0.001, U + 0.0006, 1.05);
  sides(D, [[541, 315], [374, 315], [364, 311], [357.5, 304], [355, 296], [354.2, 296], [356, 306], [363, 313], [373, 317], [541, 317]], U - 0.002, U + 0.0002, 0.45);      // the line where the two halves meet

  // --- lower receiver: rises behind the upper one, up to the hinge of the stock ---
  both(T, [[354, 270.5], [323, 270.5], [318, 274], [314, 280], [314, 316], [321, 316], [343, 334], [352, 344], [360, 351], [466, 351], [466, 316], [374, 316], [364, 312], [357, 305], [354, 296]], U - 0.0014, 0.95, [ring(344, 317, 3.6, 10)]);
  sides(T, ring(344, 317, 7.4, 16), U - 0.002, U + 0.0009, 1.12, [ring(344, 317, 3.7, 10)]); sides(D, [[352, 277], [320, 278], [320, 281.5], [352, 284]], U - 0.002, U - 0.0011, 1.05);
  both(T, [[554, 317], [555, 323], [551, 327], [541, 327.5], [541, 350], [466, 350], [466, 316], [545, 316]], L, 0.95); for (const s of [-1, 1]) { stud(s, T, L - 0.0002, [546.5, 320.5], 0.0046, 0.0022, 1.25, 14); stud(s, T, U - 0.0016, [371, 322], 0.0046, 0.0018, 1.25, 14); for (const p of [[425, 340.5], [398, 323]]) stud(s, ST, U - 0.0015, p, 0.0013, 0.0004, 0.6, 7); }
  // magazine well, flared at the bottom
  sides(T, [[540, 318], [540, 365], [467, 380], [467, 352], [472, 346], [473, 322], [470, 318]], L - 0.001, L + 0.0008, 1); both(D, [[538, 340], [538, 370], [467, 385], [467, 340]], L - 0.0022, 0.7); both(T, [[541, 326], [541, 366], [537, 367], [537, 326]], L - 0.0008, 0.98); both(T, [[470, 349], [470, 380], [464, 381], [464, 349]], L - 0.0008, 0.95);
  sides(T, [[542, 363.5], [544, 367], [543, 370], [540, 371.5], [466, 386], [464, 384], [464.5, 379]], L - 0.001, L + 0.0026, 1.16); both(T, [[542, 363.5], [544, 367], [543, 370], [538, 371.8], [537, 364.5]], L + 0.0022, 1.1); sides(D, [[539, 361], [468, 376], [468, 377.4], [540, 362.6]], L, L + 0.0011, 0.45);
  // right: magazine button behind a raised fence. Left: the long release lever, and the bolt catch above it
  on(1, T, [[475, 318], [475, 344], [464, 355], [462, 352], [469, 343], [469, 329], [466, 326], [453, 326], [453, 318]], U - 0.003, U + 0.0014, 1.14); on(1, T, [[468, 330], [468, 345], [463, 351], [455, 351], [455, 330]], U - 0.003, U + 0.0002, 0.9); on(1, D, [[466, 333], [466, 344], [462, 348.5], [458, 348.5], [458, 333]], U - 0.002, U + 0.0021, 2.1);
  on(-1, T, [[475, 316], [475, 351], [451, 351], [451, 324], [455, 316]], U - 0.003, U - 0.0002, 1.05); on(-1, D, [[474, 333.5], [474, 344.5], [463, 344.5], [459, 347.5], [454, 345], [453, 333.5]], U - 0.001, U + 0.0021, 1.9); on(-1, D, [[496, 334.5], [496, 340.5], [474, 340.5], [474, 334.5]], L, L + 0.0026, 1.5);
  on(-1, D, [[468, 326], [467, 314], [469, 308], [468, 303], [463, 301], [458, 303], [457, 308], [459, 314], [458, 326]], U - 0.002, U + 0.0028, 2.1); on(-1, T, [[473, 324], [473, 315.5], [467, 315.5], [467, 324]], U - 0.002, U + 0.0022, 1.3); on(-1, T, [[459, 324], [459, 315.5], [453, 315.5], [453, 324]], U - 0.002, U + 0.0022, 1.3); for (const y of [305, 308, 311]) on(-1, D, [[466, y], [460, y], [460, y + 1.2], [466, y + 1.2]], U + 0.0027, U + 0.0034, 2.7);
  // trigger guard and trigger
  both(T, [[468, 349], [468, 384], [452, 389], [447, 390.5], [430, 390.5], [421, 387.5], [414, 385], [402, 385], [400, 349]], 0.0068, 0.95, [[[461, 357], [464, 366], [461, 376], [451, 385], [446, 387], [431, 387], [424, 384], [413, 377], [409.5, 366], [413, 356], [420, 351.5], [451, 351.5]]]);
  both(D, [[433, 349], [430.5, 354], [428.5, 362], [429, 369], [431.3, 376], [429, 377], [425.8, 370], [425, 362], [426, 354], [424, 349]], 0.0033, 2.4);

  // --- charging handle: a flat bar with a latch on both sides ---
  { const bar = (m, pts, y0, y1, shade) => plate(m, pts.map(([x, px]) => [x, P([px, 0])[0]]), [], P([0, y1])[1], P([0, y0])[1], v => V(v.x, P([0, y1])[1] + v.z, v.y), shade), half = [[0.011, 386], [0.0115, 372], [0.0165, 366], [0.0275, 365], [0.0305, 361], [0.0305, 354], [0.0275, 350], [0.013, 349]], all = [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
    bar(T, all, 257, 267.5, 1.02); bar(T, all.map(([x, z]) => [x * 0.965, 363 + (z - 363) * 0.94]), 256, 257.2, 1.18); bar(D, [[-0.0075, 383], [0.0075, 383], [0.0075, 368], [-0.0075, 368]], 255.4, 256.2, 0.7);
    for (const s of [-1, 1]) for (const p of [353.4, 356, 358.6, 361.2]) { const z = P([p, 0])[0]; box(D, s * 0.0304 - 0.0005, s * 0.0304 + 0.0005, P([0, 266])[1], P([0, 258.5])[1], z - 0.0006, z + 0.0006, { shade: 1.8 }); } }

  // --- the light folding stock: hinge, a flat metal frame with openings, and a rubber pad ---
  both(T, [[322, 273], [303, 279], [303, 301], [322, 306]], 0.0128, 1.06); for (const s of [-1, 1]) { stud(s, D, 0.0126, [311, 290], 0.0044, 0.0012, 1.6); stud(s, ST, 0.0137, [311, 290], 0.002, 0.0002, 0.45, 6); }
  { const [z, y0] = P([311, 281]), y1 = P([0, 325])[1]; limb(T, [[-0.0105, y0, z, 0.0066, 0.0066, 1], [-0.0105, y1 + 0.0015, z, 0.0066, 0.0066, 1], [-0.0105, y1, z, 0.0054, 0.0054, 1.1]], 9, [1, 0, 0], { cap1: true }); for (const p of [302, 309]) { const y = P([0, p])[1]; limb(D, [[-0.0105, y, z, 0.0068, 0.0068, 0.6], [-0.0105, y - 0.0012, z, 0.0068, 0.0068, 0.6]], 9, [1, 0, 0], { cap0: true, cap1: true }); } }
  { const frame = [[305, 279], [271, 279], [265, 276], [262, 273.6], [258, 272.5], [107, 273.4], [102, 275.5], [95, 279.8], [84, 280.4], [93, 399], [110, 398], [117, 394.5], [121, 387], [131, 345], [138, 323], [148, 309.5], [161, 302.5], [175, 300.4], [305, 300.4]];
    const holes = [[[109, 283], [119, 283], [124, 287], [138, 302], [138.5, 308], [131, 317], [126, 318.5], [104, 318.5], [96.5, 310], [95, 299], [97, 295]], [[140, 279.6], [216, 279.6], [220, 281.5], [219.5, 285], [212, 293], [207, 294.6], [173, 294.6], [160, 296.5], [152, 299], [148, 298.5], [137, 287.5], [136, 283]], [[236, 279.6], [256, 279.6], [260, 281], [265, 284.6], [276, 285.4], [279, 289], [277.5, 294], [275, 294.6], [229, 294.6], [226, 292], [227, 289]], [[106, 331], [119, 331], [124, 334], [125, 339], [119, 361], [114, 368], [110, 370], [105, 368], [101, 362], [98.5, 342], [101, 334]], ring(98, 325, 5.2, 12), ring(108.5, 380, 3, 9)];
    both(T, frame, 0.0062, 1.02, holes);
    sides(T, [[123, 384], [133, 345], [140, 323], [150, 310.5], [162, 303.6], [175, 301.4], [303, 301.4], [303, 298], [174, 298], [161, 299.5], [147, 306.5], [136, 321], [129, 344], [118, 386]], 0.006, 0.0078, 1.14); sides(T, [[300, 280], [271, 280], [262, 274.8], [258, 273.6], [107, 274.4], [107, 277], [257, 276.4], [261, 277.6], [270, 282.4], [300, 282.4]], 0.006, 0.0078, 1.14);      // raised edges, so the frame is not a flat sheet
    const pad = [[66, 280.5], [85, 280.5], [94.5, 399], [82, 401], [79, 397], [76, 370], [70, 325], [64.5, 288]]; both(D, pad, 0.0146, 1.6); both(D, pad.map(([x, y]) => [x + (84 - x) * 0.16, 340 + (y - 340) * 0.975]), 0.0162, 1.4); both(T, [[84, 281], [88.5, 281], [98, 398.4], [93.5, 399]], 0.0128, 1.05); for (let i = 0; i < 9; i++) { const y = 291 + i * 12, x = 65.6 + (y - 288) * 0.128; both(D, [[x - 0.7, y], [x + 1.5, y], [x + 2, y + 4], [x - 0.2, y + 4]], 0.0135, 0.6); } }      // ribs on the pad
}
