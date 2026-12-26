// A laser module for the Glock, made from the front half of the MCX's MAWL-C1+ (js/mawl.js), a little slimmer. Holds the green laser (H) and the infrared flashlight (G), see js/viewmodel.js.
// Laid out like real pistol modules (Steiner DBAL-PL, SureFire XVL2): a clamp around the rail under the barrel, the body below it, lenses in front, switches at the back in reach of the finger. No maker's name on it.
// back: where it ends, just in front of the trigger guard. long: length. y: height of the middle of the tube. slim: thickness compared with the MAWL
const PISTOL_LASER = { back: -0.1085, long: 0.0735, y: -0.0558, slim: 0.84 };
function makePistolLaser(root, material) {
  const b = makeBuilder(material), { box, plate, limb, finish, V } = b, g = new THREE.Group(), q = PISTOL_LASER.slim, Y = PISTOL_LASER.y, Z = u => PISTOL_LASER.back - PISTOL_LASER.long + u, K = 'gunBlack', D = 'gunDark'; root.add(g);      // u: metres behind the tip
  const circle = (r, n, x = 0, y = 0, turn = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28319 + turn) * r, y + Math.sin(i / n * 6.28319 + turn) * r]), R8 = Math.cos(Math.PI / 8), oct = a => circle(a / R8, 8, 0, 0, Math.PI / 8), ribbed = (r, n) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * 3.14159, k = i % 2 ? r : r * 0.93; return [Math.cos(a) * k, Math.sin(a) * k]; });
  const slab = (m, pts, holes, u0, u1, shade) => { const at = ([x, y]) => [x * q, Y + y * q]; plate(m, pts.map(at), holes.map(h => h.map(at)), Z(u0), Z(u1), 'z', shade); }, tube = (m, rings, n, o) => limb(m, rings.map(([u, r, s]) => [0, Y, Z(u), r * q, r * q, s]), n, [1, 0, 0], o);
  const facing = (m, x, y, u, r, shade, n) => limb(m, [[x * q, Y + y * q, Z(u), r * q, r * q, shade], [x * q, Y + y * q, Z(u - 0.0003), r * q * 0.94, r * q * 0.94, shade]], n, [1, 0, 0], { cap1: true });
  // a = direction seen from behind (0 = right, a quarter turn = up), r = distance from the middle of the tube
  const patch = (m, a, r, pts, h, shade) => plate(m, pts, [], 0, h, v => V(Math.cos(a) * (r * q + v.z) + Math.sin(a) * v.x, Y + Math.sin(a) * (r * q + v.z) - Math.cos(a) * v.x, Z(v.y)), shade), sides = f => { for (const s of [-1, 1]) f(s, s > 0 ? 0 : Math.PI); };

  // --- front: the dial with the openings for the lasers and the infrared light, inside the eight-sided hood ---
  const eyes = [[-0.0058, 0.0046, 0.0036], [0.0052, 0.0006, 0.0052], [-0.0048, -0.0058, 0.0027], [0.0012, -0.0092, 0.002]];
  slab(D, circle(0.0136, 20), eyes.map(([x, y, r]) => circle(r, 10, x, y)), 0, 0.0045, 1.7); slab(D, ribbed(0.0138, 18), [], 0.0045, 0.014, 1.25); eyes.slice(0, 3).forEach(([x, y, r]) => facing('gunLens', x, y, 0.0044, r * 0.9, 1, 10));
  slab(K, oct(0.0168), [circle(0.0146, 18)], 0.0065, 0.033, 1.06); limb(K, [[0, Y, Z(0.033), 0.0168 / R8 * q, 0.0168 / R8 * q, 1], [0, Y, Z(0.0375), 0.0154 * q, 0.0154 * q, 0.9]], 4.6, [1, 0, 0], { turn: Math.PI / 8 });
  sides((s, a) => { patch(K, a, 0.0167, [[0, 0.011], [0.0042, 0.019], [-0.0042, 0.019]], 0.0008, 1.35); patch(D, a, 0.0167, circle(0.0034, 10, 0, 0.0255), 0.0006, 1.5); patch(D, a, 0.0167 + 0.0006 / q, [[-0.0026, 0.025], [0.0026, 0.025], [0.0026, 0.026], [-0.0026, 0.026]], 0.0003, 0.4); });      // arrow, and the screw to line up the laser

  // --- neck with its windows, and the big rounded switch on the left, for the thumb ---
  tube(K, [[0.036, 0.0147, 1], [0.061, 0.0147, 1]], 12); sides((s, a) => patch(D, a, 0.0143, [[-0.0031, 0.0395], [0.0031, 0.0395], [0.0031, 0.0475], [-0.0031, 0.0475]], 0.0008, 0.6));
  limb(D, [[-0.011 * q, Y, Z(0.0555), 0.0062, 0.0068, 1.2], [-0.0165 * q, Y, Z(0.0555), 0.0061, 0.0067, 1.5], [-0.0186 * q, Y, Z(0.0555), 0.0048, 0.0054, 2], [-0.0194 * q, Y, Z(0.0555), 0.0028, 0.0034, 2.3]], 9, [0, 1, 0], { cap1: true }); patch(D, Math.PI, 0.0182, [[-0.0052, 0.0545], [0.0052, 0.0545], [0.0052, 0.0565], [-0.0052, 0.0565]], 0.0016, 1.8);

  // --- back: battery cap with a coin slot, and a paddle on each side that reaches towards the trigger guard ---
  slab(K, oct(0.0158), [], 0.0608, 0.0688, 1.02); slab(D, ribbed(0.0132, 14), [], 0.0688, 0.0722, 1.35); tube(D, [[0.0722, 0.0118, 1.4], [0.0735, 0.0104, 1.6]], 12, { cap1: true }); box(D, -0.0062, 0.0062, Y - 0.0008, Y + 0.0008, Z(0.0734), Z(0.0737), { shade: 0.4 });
  sides(s => { const x = (a, c) => s > 0 ? [a, c] : [-c, -a], top = Y + 0.0072; plate(D, [[Z(0.0632), top - 0.0052], [Z(0.0718), top - 0.0068], [Z(0.0762), top - 0.0056], [Z(0.0762), top - 0.0012], [Z(0.0718), top + 0.0002], [Z(0.0632), top]], [], ...x(0.0128, 0.0149), 'x', 1.4); for (let i = 0; i < 3; i++) box(D, ...x(0.0147, 0.0153), top - 0.0055, top - 0.0013, Z(0.0716 + i * 0.0016), Z(0.0723 + i * 0.0016), { shade: 2 }); });

  // --- the clamp: from the top of the tube up both sides of the rail, with its jaws in the grooves ---
  const half = d => [[0.0084, -0.0482], [0.0127 - d, -0.0442], [0.0138 - d, -0.0412], [0.0138 - d, -0.0342 - d], [0.0131 - d, -0.0335 - d], [0.0098, -0.0335 - d], [0.0098, -0.035], [0.011, -0.0355], [0.011, -0.0403]], shape = d => [...half(d), ...half(d).map(([x, y]) => [-x, y]).reverse()];
  plate(K, shape(0), [], Z(0.0366), Z(0.0578), 'z', 1.08); for (const [u0, u1] of [[0.0356, 0.0366], [0.0578, 0.0588]]) plate(K, shape(0.0008), [], Z(u0), Z(u1), 'z', 1);
  sides(s => { for (const u of s > 0 ? [0.0472] : [0.0412, 0.0532]) { const x = s * 0.0136, r = s > 0 ? 0.0034 : 0.002; limb(D, [[x, -0.0385, Z(u), r, r, 1.4], [x + s * (s > 0 ? 0.0022 : 0.0008), -0.0385, Z(u), r * 0.92, r * 0.92, 1.6]], s > 0 ? 10 : 7, [0, 1, 0], { cap1: true }); } }); box(D, 0.0157, 0.016, -0.039, -0.038, Z(0.0444), Z(0.05), { shade: 0.4 });      // the clamp's screw on the right with a coin slot, two pins on the left
  finish(g); g.userData.beam = [eyes[0][0] * q, Y + eyes[0][1] * q, Z(-0.0005)]; return { group: g, triangles: b.triangles };
}
