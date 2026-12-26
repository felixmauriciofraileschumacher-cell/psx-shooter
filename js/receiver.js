// The KS-1's receiver, charging handle and Magpul CTR stock, measured from the photos in references (4-player-gear/ks-1.1.png and 3-weapon/magpull-stock-attached.webp).
// Points are pixels in an enlarged cut-out of the photo; R (receiver) and S (stock) turn them into metres: [z, y].
const GRIP_AT = [0, -0.0035, -0.006];      // the pistol grip, trigger and right hand move together by this much from where the hand was posed
function makeReceiver({ box, plate, limb, solid, loft, V }, disc, decal) {
  const B = RIFLE.bore, F = RIFLE.front, T = 'gunBlack', D = 'gunDark';
  const R = ([x, y]) => [F + (1400 - x) * 0.000142, B - (y - 232) * 0.000122], S = ([x, y]) => [0.3253 - (x - 50) * 0.000142, B - (y - 260) * 0.000142];
  const both = (m, at, pts, half, shade, holes = []) => plate(m, pts.map(at), holes.map(h => h.map(at)), -half, half, 'x', shade);      // one piece, through the middle
  const sides = (m, at, pts, x0, x1, shade, holes = []) => { for (const s of [-1, 1]) plate(m, pts.map(at), holes.map(h => h.map(at)), Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), 'x', shade, s > 0 ? 'd0' : 'd1'); };      // the same piece on the left and the right
  const studs = (m, at, x, list, r, d, shade, n = 10) => { for (const p of list) { const [z, y] = at(p); for (const s of [-1, 1]) disc(m, 'x', s * x, y, z, r, s * d, shade, n); } };      // pins and screws on both sides
  const flat = (m, pts, y0, y1, shade) => plate(m, pts, [], y0, y1, v => V(v.x, y0 + v.z, v.y), shade);      // seen from above: points are [x, z]
  const oval = (x0, x1, y0, y1) => { const r = (y1 - y0) / 2, c = r * 0.4; return [[x0, y0 + c + r * 0.3], [x0 + c, y0 + c * 0.5], [x0 + r, y0], [x1 - r, y0], [x1 - c, y0 + c * 0.5], [x1, y0 + c + r * 0.3], [x1, y1 - c - r * 0.3], [x1 - c, y1 - c * 0.5], [x1 - r, y1], [x0 + r, y1], [x0 + c, y1 - c * 0.5], [x0, y1 - c - r * 0.3]]; };

  // The receiver itself is measured from references/3-weapon/KAC KS-3.jpg. P: [millimetres behind the handguard, millimetres above the bore]
  const P = ([z, y]) => [F + z / 1000, B + y / 1000], ell = (z, y, a, b, n = 14) => Array.from({ length: n }, (_, i) => [z + Math.cos(i / n * 6.2832) * a, y + Math.sin(i / n * 6.2832) * b]), right = (m, pts, x0, x1, shade, holes = []) => plate(m, pts.map(P), holes.map(h => h.map(P)), x0, x1, 'x', shade, 'd0');
  // --- upper receiver. It reaches a little over the lower one, so there is no gap between them ---
  // seen from behind: a round tube (radius TUBE), a narrow neck up to the rail and a narrow skirt down to the lower receiver. The right side is flat around the ejection port
  { const TUBE = 0.0158, half = flat => [[0.0112, -0.017], ...Array.from({ length: 10 }, (_, i) => { const a = (-44.8 + i * 10.75) * 0.0174533; return [Math.min(flat, Math.cos(a) * TUBE), Math.sin(a) * TUBE]; }), [0.0097, 0.0165], [0.0095, 0.021]].map(([x, y]) => [x, B + y]), body = (flat, z0, z1) => plate(T, [...half(flat), ...half(1).map(([x, y]) => [-x, y]).reverse()], [], z0, z1, 'z', 1);
    body(0.0148, F, F + 0.088); body(1, F + 0.088, 0.1025); }
  plate(T, [[45, 4], [45, 13], [43, 16], [31, 16], [29, 13], [29, 4]].map(P), [], -0.0156, -0.009, 'x', 1.08);      // left: the raised block above the tube
  { const cover = [[79.5, -7], [79.5, 3.5], [76.5, 6.6], [17, 6.6], [14.2, 3.5], [14.2, -7]];
    right(T, [[84.5, -8], [83.5, 3.5], [81, 7.4], [77, 9], [17, 9], [13, 7.4], [11.5, 4], [11.5, -8]], 0.01, 0.0163, 1.05, [cover]); right(D, cover, 0.0142, 0.0151, 1.5);      // ejection port, closed by a dust cover in two panels with a latch
    right(T, [[78, -5.6], [78, 2.8], [75.5, 5.2], [55.6, 5.2], [54.6, -5.6]], 0.0148, 0.0158, 1.14); right(T, [[40.2, 5.2], [18.4, 5.2], [15.8, 2.8], [15.8, -5.6], [41.2, -5.6]], 0.0148, 0.0158, 1.14); right(T, [[53, 6], [42.4, 6], [42, -3.6], [53.4, -3.6]], 0.0148, 0.0168, 1.2); right(D, [[52, 1.4], [43.4, 1.4], [43.4, 0.6], [52, 0.6]], 0.0166, 0.017, 0.6);
    right(T, [[11.5, -3.6], [6, -3.6], [4.6, -5], [4.6, -13], [9, -14], [11.5, -12]], 0.009, 0.0162, 1.12); right(T, [[88, -6.6], [84, -6.6], [84, -12], [88, -12]], 0.009, 0.0162, 1.08);      // lugs that hold the hinge
    const rod = (z0, z1, r, m, k) => limb(m, [[0.0153, B - 0.009, F + z0 / 1000, r, r, k], [0.0153, B - 0.009, F + z1 / 1000, r, r, k]], 5, [1, 0, 0], { cap0: true, cap1: true }); rod(1.5, 86.5, 0.0013, D, 2.2); rod(40, 55.5, 0.0019, D, 1.7); }      // hinge with its spring
  // deflector for the empty cases: a long ramp that rises from the ejection port to a blunt edge, then drops steeply
  { const Q = (x, z, y) => [x, B + y / 1000, F + z / 1000], f0 = Q(0.0099, 82, 16), fm = Q(0.0163, 82, 8.6), f1 = Q(0.0163, 82, -4.8), p0 = Q(0.0245, 93.5, 12.4), p1 = Q(0.0255, 93.5, -1.6), q0 = Q(0.024, 96.5, 12.4), q1 = Q(0.025, 96.5, -1.6), r0 = Q(0.009, 103, 16.6), r1 = Q(0.0138, 102, -6.4), b0 = Q(0.009, 82, 16.6), b1 = Q(0.0136, 82, -6.4);
    solid(T, Q(0.0145, 92, 4), [[[f0, p0, fm], 1.24], [[fm, p0, p1, f1], 1.2], [[p0, q0, q1, p1], 1.4], [[q0, r0, r1, q1], 0.8], [[f0, p0, q0, r0, b0], 1.12], [[f1, p1, q1, r1, b1], 0.72]]); }
  // forward assist: a round housing that leaves the receiver at an angle, with a thinner shaft and a ribbed knob
  { const at = d => [0.0085 + d * 0.309, B - 0.002, 0.043 + d * 0.951], ring = (d, r, s) => [...at(d), r, r, s];
    limb(T, [ring(0, 0.0068, 1), ring(0.006, 0.0074, 1.05), ring(0.0405, 0.0076, 1.08), ring(0.042, 0.007, 1.2)], 9, [1, 0, 0], { cap1: true });
    limb(D, [ring(0.04, 0.0053, 1.1), ring(0.0535, 0.0053, 1.3)], 8); limb(T, [ring(0.0525, 0.0056, 1), ring(0.055, 0.0068, 1.15), ring(0.0585, 0.0068, 1.25), ring(0.0592, 0.0062, 1.4)], 9, [1, 0, 0], { cap1: true });
    for (const [k, r, c] of [[1, 0.0052, 0.45], [2, 0.0041, 1.3], [3, 0.0029, 0.45], [4, 0.0017, 1.3]]) limb(T, [ring(0.0591, r, c), ring(0.0592 + k * 0.0002, r, c)], 7, [1, 0, 0], { cap1: true }); }
  for (const s of [-1, 1]) box(D, s * 0.0094 - 0.0007, s * 0.0094 + 0.0007, B + 0.0156, B + 0.0162, F + 0.002, 0.1, { shade: 0.9 });      // seam under the rail

  // --- lower receiver ---
  both(T, P, [[8, -16.2], [2, -17.4], [-0.4, -21.7], [2, -26], [8, -28], [11.5, -32], [12, -47.6], [81.6, -47.6], [81.6, -46], [153, -46], [153, -43.4], [157, -38], [163, -34.4], [170, -32.8], [173, -32.5], [173, -16.2]], 0.0108, 0.94);
  for (const s of [-1, 1]) box(D, s * 0.0111 - 0.0006, s * 0.0111 + 0.0006, B - 0.0174, B - 0.0168, F + 0.008, F + 0.147, { shade: 0.5 });      // the line where the two halves meet
  { const wide = at => { const y = Math.max(-0.0172, Math.min(0.0102, at)); return y > -0.009 ? Math.sqrt(0.0168 ** 2 - y * y) : 0.0142 + (y + 0.009) * 0.37; };      // the back widens upwards and curves around the tube
    for (const s of [-1, 1]) plate(T, [[173, 10], [173, 5], [173, 0], [173, -5], [173, -9], [173, -17.2], [146, -17.2], [149.5, -15.8], [156, -11.4], [160.5, -5], [162.4, 2], [162.8, 10]].map(P), [], 0, 1, v => V(s * v.z * wide(v.y - B), v.y, v.x), 1); }
  sides(T, P, ell(4.6, -21.7, 5, 4.9), 0.0095, 0.0125, 1); studs(T, P, 0.0123, [[4.6, -21.7]], 0.004, 0.0012, 1.2, 12); studs(T, P, 0.0106, [[148, -22]], 0.0046, 0.0014, 1.18, 12); studs('gunSteel', P, 0.0106, [[130, -19.6], [105, -37.6], [86.5, -30.6]], 0.0015, 0.0005, 0.6, 7);      // pins
  sides(T, P, [[8, -17.2], [8, -26.4], [11.4, -31], [12, -60.5], [71, -71.5], [71, -47], [66, -46], [63, -41], [63, -27], [67, -20], [67, -17.2]], 0.0095, 0.0125, 0.98); both(D, P, [[14, -45], [14, -62], [70, -72.4], [70, -45]], 0.0099, 0.7); both(T, P, [[12, -31], [12, -61], [15, -61.5], [15, -31]], 0.0106, 0.98); both(T, P, [[69.5, -45], [72.6, -45], [72.6, -73.5], [69.5, -73.5]], 0.0103, 0.95);      // magazine well
  sides(T, P, [[9, -59.4], [8.2, -61.4], [8.6, -63.6], [10.4, -64.6], [70.6, -75.8], [72.2, -74], [71.6, -71]], 0.0095, 0.0137, 1.12); both(T, P, [[9, -59.4], [8.2, -61.4], [8.6, -63.6], [10.4, -64.6], [13.2, -65.1], [13.2, -59.4]], 0.0135, 1.1);      // its flared lip
  sides(T, P, [[91.4, -17.8], [70, -17.8], [66.6, -20], [9, -20], [9, -25.4], [59.6, -25.4], [62, -27.6], [62, -41.6], [63.6, -45.6], [67.6, -47.6], [81.6, -47.6], [81.6, -26.4], [91.4, -26.4]], 0.0095, 0.0136, 1.08, [[[79.8, -28.2], [68.8, -28.2], [67, -30], [67, -41.6], [69.6, -44.6], [79.8, -44.6]]]);      // raised band that runs back and down around the magazine release
  sides(D, P, [[9, -26.2], [59.2, -26.2], [61.2, -28], [61.2, -41.8], [62.9, -46.1], [67.3, -48.4], [67.6, -47], [64, -45], [62.5, -41], [62.5, -27], [59.8, -25], [9, -25]], 0.0115, 0.0128, 0.45); sides(D, P, [[12, -58.9], [71, -70.1], [71, -71.4], [12, -60.2]], 0.0115, 0.0128, 0.45); right(D, [[85.3, -8], [84.2, 3.8], [81.4, 8.1], [77.1, 9.8], [16.9, 9.8], [12.6, 8.1], [10.8, 4.2], [10.8, -3], [12, -3], [14, 6], [18, 8], [76, 8], [80, 6], [83, 3], [84, -8]], 0.01, 0.0151, 0.5);      // shadow lines along the raised parts
  sides(D, P, ell(74.4, -35.6, 3.5, 5.7), 0.0105, 0.0141, 2.1); sides(T, P, ell(74.4, -35.6, 2, 3.4, 10), 0.0139, 0.0146, 0.8);
  sides(T, P, [[101, -17.6], [101, -27.4], [98.6, -32], [94, -32], [91.6, -27.4], [91.6, -17.6]], 0.0095, 0.0115, 0.8);
  sides(D, P, [[100, -9], [98.4, -7.2], [93.4, -7.2], [91.8, -9], [91.8, -15], [94, -19], [94.3, -28.8], [95.4, -30.2], [97.4, -30.2], [98.5, -28.8], [98.8, -19], [100, -15]], 0.01, 0.0154, 2.1); for (const y of [-9.4, -11.9, -14.4]) sides(D, P, [[99.4, y], [92.4, y], [92.4, y - 1], [99.4, y - 1]], 0.0152, 0.0161, 2.6);      // bolt release with ridges
  both(T, P, [[122, -44], [122, -72.6], [119.6, -74], [110, -74.8], [100, -78], [84, -75.8], [71, -74.4], [69, -72], [69, -44]], 0.0058, 0.95, [[[104, -46.2], [112, -49.4], [116, -54.6], [117, -60], [115.4, -65.2], [110.6, -69.6], [100, -73.8], [86, -71.4], [78, -68.8], [74, -64], [72.8, -58], [74.4, -52], [79, -47.6], [85, -46.2]]]); studs('gunSteel', P, 0.0057, [[119, -70.6]], 0.0014, 0.0004, 0.6, 7);      // trigger guard
  both(D, p => { const [z, y] = R(p); return [z + GRIP_AT[2], y + GRIP_AT[1]]; }, [[655, 575], [625, 622], [612, 675], [624, 722], [655, 750], [664, 740], [642, 702], [638, 655], [660, 615], [684, 575]], 0.0032, 2.4);
  { const mark = (left, right, z0, z1, y0, y1, x) => { decal(left, [-x, y0, z0], [-x, y0, z1], [-x, y1, z1], [-x, y1, z0]); decal(right, [x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]); };
    const own = GEAR.rifle === 'SR-25' ? 'sr' : 'ks'; mark(own + 'Maker', own + 'Maker', F + 0.0215, F + 0.0555, B - 0.0565, B - 0.0325, 0.0127); mark(own + 'FireL', own + 'FireR', 0.0335, 0.0825, B - 0.0463, B - 0.0273, 0.011); }

  // --- charging handle, after the photos: a thick bar with round ends that curves into a narrow neck. Its small levers are left out ---
  { const h0 = B + 0.0166, h1 = B + 0.0288, half = 0.0325, r = 0.0086, zc = 0.1096, arc = (from, to, n, k) => Array.from({ length: n }, (_, i) => { const a = (from + (to - from) * i / (n - 1)) * 0.0174533; return [half - r + Math.cos(a) * k, zc + Math.sin(a) * k]; });
    const shape = d => { const q = [...arc(90, -75, 9, r - d), [0.0222 - d * 0.4, 0.1006 + d], [0.0188 - d * 0.7, 0.0988 + d], [0.0158 - d, 0.096 + d * 0.5], [0.0138 - d, 0.0925], [0.0128 - d, 0.088]]; return [...q, ...q.map(([x, z]) => [-x, z]).reverse()]; };
    flat(T, shape(0), h0 + 0.0008, h1 - 0.0009, 1.02); flat(T, shape(0.0009), h1 - 0.0009, h1, 1.16); flat(T, shape(0.0009), h0, h0 + 0.0008, 0.85);      // bevelled edges above and below
    for (const s of [-1, 1]) { flat(D, [...arc(62, -62, 6, r + 0.00025), [half - r, zc]].map(([x, z]) => [s * x, z]), h0 + 0.0042, h0 + 0.0074, 0.45); disc(D, 'y', s * 0.0128, h1 - 0.0001, 0.1048, 0.0019, 0.0003, 0.45, 8); } }      // slot in each round end, and two pins

  // --- sling plate, notched nut and stock tube ---
  plate(T, [[-0.0106, B - 0.0335], [0.0106, B - 0.0335], [0.0131, B - 0.03], [0.0152, B - 0.012], [0.0165, B], [0.0125, B + 0.0115], [0.005, B + 0.0163], [-0.005, B + 0.0163], [-0.0125, B + 0.0115], [-0.0165, B], [-0.0152, B - 0.012], [-0.0131, B - 0.03]], [], 0.1018, 0.1078, 'z', 0.9);
  for (const s of [-1, 1]) { disc(T, 'x', s * 0.0128, B - 0.0235, 0.1108, 0.0066, s * 0.0016, 1.15, 12, { top: 1 }); disc(D, 'x', s * 0.0143, B - 0.0235, 0.1108, 0.0044, s * 0.0003, 0.4, 10); } box(T, -0.0128, 0.0128, B - 0.0305, B - 0.0165, 0.1043, 0.1173, { shade: 0.9 });
  limb(D, [[0, B, 0.1075, 0.0158, 0.0158, 1.4], [0, B, 0.1188, 0.0158, 0.0158, 1.4]], 12, [1, 0, 0], { cap1: true }); for (let k = 0; k < 6; k++) { const a = k * 1.0472 + 0.5; box(D, Math.sin(a) * 0.0155 - 0.0021, Math.sin(a) * 0.0155 + 0.0021, B + Math.cos(a) * 0.0155 - 0.0009, B + Math.cos(a) * 0.0155 + 0.0009, 0.1138, 0.1191, { rz: -a, shade: 0.5 }); }
  limb(T, [[0, B, 0.1183, 0.0136, 0.0136], [0, B, 0.1903, 0.0136, 0.0136]], 9); for (let i = 0; i < 3; i++) { const z = 0.1211 + i * 0.0042; limb(D, [[0, B, z, 0.0141, 0.0141, 1.5], [0, B, z + 0.0017, 0.0141, 0.0141, 1.5]], 9, [1, 0, 0], { cap0: true, cap1: true }); } box(T, -0.0045, 0.0045, B - 0.0195, B - 0.012, 0.1183, 0.1903, { shade: 0.85 });

  // --- Magpul CTR stock ---
  { const z0 = S([1230, 0])[0], z1 = S([95, 0])[0], half = [[0.0038, 0.0153], [0.0088, 0.0136], [0.0128, 0.0102], [0.0156, 0.005], [0.0164, -0.002], [0.016, -0.0155]], ring = k => [...half.map(([x, y]) => [x * k, B + y * k]), ...half.map(([x, y]) => [-x * k, B + y * k]).reverse()];
    plate(T, ring(1), [], z0 + 0.005, z1, 'z', 1); plate(T, ring(0.94), [], z0, z0 + 0.0052, 'z', 0.9); plate(D, ring(0.86), [], z0 - 0.0003, z0 + 0.001, 'z', 0.5);      // the round top, with a stepped front edge
    const slots = [oval(258, 446, 311, 346), oval(848, 1038, 311, 346)]; sides(T, S, [[150, 298], [1160, 298], [1205, 318], [1205, 360], [1185, 368], [150, 368]], 0.0155, 0.0186, 1.06, [...slots, [[178, 310], [202, 310], [202, 348], [178, 348]]]); sides(D, S, [[165, 305], [1050, 305], [1050, 352], [165, 352]], 0.0155, 0.0166, 0.45);      // ledge with open slots
    sides(T, S, oval(478, 812, 321, 347), 0.0184, 0.019, 1.25); sides(D, S, oval(488, 802, 326, 342), 0.0189, 0.0192, 1.3);
    // the frame below: a triangle you can see through
    both(T, S, [[160, 360], [1000, 360], [860, 640], [810, 640], [385, 935], [340, 1003], [205, 1003]], 0.0088, 0.86, [[[330, 548], [352, 525], [372, 470], [440, 432], [752, 432], [782, 480], [778, 512], [750, 535], [392, 810], [358, 802], [345, 780]]]);
    sides(T, S, [[205, 1003], [340, 1003], [385, 935], [812, 640], [812, 606], [376, 897], [326, 950], [240, 950]], 0.0085, 0.0122, 1.05); sides(T, S, [[362, 838], [398, 838], [800, 548], [800, 512], [772, 512], [748, 532], [392, 808], [362, 802]], 0.0085, 0.0114, 1.12);      // rims along the slanted bar
    for (const [x, y] of [[448, 822], [632, 690]]) sides(T, S, [[x - 12, y - 20], [x + 6, y - 32], [x + 30, y + 16], [x + 12, y + 28]], 0.0085, 0.0118, 1.1); sides(D, S, [[466, 806], [622, 702], [632, 722], [476, 826]], 0.0085, 0.0091, 0.5);      // ribs and the opening between them
    sides(T, S, [[285, 520], [330, 548], [345, 780], [358, 830], [320, 815], [300, 780]], 0.0085, 0.0112, 1.08); sides(D, S, [[230, 516], [255, 516], [286, 722], [262, 722]], 0.0085, 0.0091, 0.45); sides(D, S, oval(272, 312, 928, 954), 0.012, 0.0125, 0.4);
    sides(T, S, [[205, 368], [760, 368], [600, 402], [372, 440], [215, 425]], 0.0085, 0.0128, 0.95); { const [z, y] = S([315, 480]); for (const s of [-1, 1]) { disc(T, 'x', s * 0.0085, y, z, 0.0074, s * 0.0046, 1.15, 14, { top: 1 }); disc(D, 'x', s * 0.0129, y, z, 0.005, s * 0.0004, 0.4, 12); } }      // round sling socket
    // the block around the tube, and the lever that lets the stock slide
    both(T, S, [[930, 366], [1200, 366], [1205, 487], [1066, 487], [872, 625], [850, 636], [818, 628], [806, 600], [810, 455]], 0.0138, 1.04); sides(T, S, [[930, 392], [1010, 385], [1010, 470], [870, 578], [835, 590], [835, 470]], 0.0136, 0.0146, 1.18); studs(D, S, 0.0136, [[1175, 445]], 0.002, 0.0005, 0.5, 8);
    for (let i = 0; i < 4; i++) { const x = 892 + i * 34, y = 598 - i * 25; sides(D, S, [[x, y - 26], [x + 12, y - 32], [x + 12, y - 7], [x, y + 2]], 0.0136, 0.0143, 0.8); }
    both(T, S, [[440, 487], [458, 470], [640, 388], [700, 374], [832, 374], [856, 396], [850, 432], [768, 456], [655, 470], [486, 522], [456, 516]], 0.0142, 1.22); studs(T, S, 0.014, [[696, 416]], 0.0032, 0.0012, 1.35, 12); studs('gunSteel', S, 0.0138, [[832, 428]], 0.0024, 0.0016, 0.6, 9);
    for (let i = 0; i < 4; i++) { const x = 470 + i * 27, y = 512 - i * 9; both(D, S, [[x, y - 26], [x + 7, y - 28], [x + 11, y + 2], [x + 4, y + 5]], 0.0145, 0.9); }
    // the end against your shoulder: flange, toothed edge and rubber pad. Seen from behind it has a round top, gets a little narrower downwards and has round corners at the bottom.
    // PAD: half width at the top and at the bottom, radius of the lower corners, softness of the back edge. The three lines are [height, how far back] in photo pixels
    const PAD = { top: 0.0179, low: 0.0152, corner: 0.0112, soft: 0.0052 }, yc = B + 0.0163 - PAD.top, yb = B - 0.1082, yr = yb + PAD.corner;
    const front = [[140, 185], [300, 190], [420, 205], [960, 262], [1025, 262]], seam = [[140, 126], [175, 112], [250, 100], [350, 103], [620, 160], [900, 203], [1025, 218]], back = [[140, 84], [170, 66], [210, 54], [262, 50], [360, 58], [590, 92], [820, 128], [960, 151], [1000, 162], [1025, 176]];
    const line = (l, y) => { const q = 260 - (y - B) / 0.000142; let i = 0; while (i < l.length - 2 && q > l[i + 1][0]) i++; const [a, c] = [l[i], l[i + 1]], k = Math.max(0, Math.min(1, (q - a[0]) / (c[0] - a[0]))); return S([a[1] + (c[1] - a[1]) * k, 0])[0]; };
    const wide = y => y > yc ? Math.sqrt(Math.max(0, PAD.top ** 2 - (y - yc) ** 2)) : PAD.top + (PAD.low - PAD.top) * Math.min(1, (yc - y) / (yc - yr));
    const outline = (d, l, dz = 0) => { const r = []; for (let i = 0; i <= 7; i++) { const a = (90 - i * 90 / 7) * 0.0174533; r.push([Math.cos(a) * (PAD.top - d), yc + Math.sin(a) * (PAD.top - d)]); } for (let i = 1; i < 6; i++) { const y = yc + (yr - yc) * i / 6; r.push([wide(y) - d, y]); } for (let i = 0; i <= 5; i++) { const a = -i * 18 * 0.0174533; r.push([PAD.low - PAD.corner + Math.cos(a) * (PAD.corner - d), yr + Math.sin(a) * (PAD.corner - d)]); } return [...r, ...r.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, line(l, y) + dz]); };
    loft(T, [outline(0.0006, front), outline(0, front, 0.0008), outline(0, seam)], 1.02, { cap0: true, cap1: true });
    loft(D, [outline(0.0007, seam, -0.0004), outline(0.0004, seam, 0.0012), outline(0.0004, back, -PAD.soft), outline(0.0004 + PAD.soft * 0.1, back, -PAD.soft * 0.56), outline(0.0004 + PAD.soft * 0.42, back, -PAD.soft * 0.16), outline(0.0004 + PAD.soft, back)], [1.35, 1.4, 1.4, 1.5, 1.55, 1.5], { cap1: true });
    for (let i = 0; i < 13; i++) { const y = yc - 0.006 - i * 0.0068, z = line(seam, y), x = wide(y); for (const s of [-1, 1]) box(D, s * x - 0.0004, s * x + 0.0004, y - 0.0017, y + 0.0017, z - 0.0012, z + 0.0006, { shade: 0.5 }); }
    for (const y of [270, 530, 880]) { const h = S([0, y])[1], z = line(back, h); disc(T, 'z', 0, h, z - 0.001, 0.0042, 0.0022, 1.2, 10); disc(D, 'z', 0, h, z + 0.0011, 0.0024, 0.0003, 0.5, 6); } }      // screws in the back
}

// Pistol grip and 30-round polymer magazine, measured from the same poster. The magazine is its own moving part (`finish(mag)` in gear.js).
// The grip's flat top ends inside the lower receiver, so there is no gap between them.
function makeGrip({ limb, plate }) {
  const B = RIFLE.bore, T = 'gunBlack', D = 'gunDark', R = ([x, y]) => [RIFLE.front + (1400 - x) * 0.000142 + GRIP_AT[2], B - (y - 232) * 0.000126 + GRIP_AT[1]], both = (m, pts, half, shade) => plate(m, pts.map(R), [], -half, half, 'x', shade);
  limb(T, [[405, 545, 0.0158, 0.0118], [350, 710, 0.0172, 0.0124], [295, 820, 0.0176, 0.0128], [240, 935, 0.0182, 0.0132], [190, 1060, 0.0188, 0.0134], [150, 1172, 0.0194, 0.0136]].map(([x, y, deep, wide], i) => { const [z, h] = R([x, y]); return i ? [0, h, z, wide, deep, 0.92] : [0, h, z, wide, deep, 0.98, [1, 0, 0], [0, 0, 1]]; }), 9, [1, 0, 0], { cap1: true, square: 0.72 });
  // the curve from the trigger guard into the front of the grip: [height, front, back, half width], lying one below the other
  limb(T, [[560, 510, 380, 0.0098], [700, 509, 375, 0.0102], [752, 507, 365, 0.0105], [770, 499, 360, 0.0106], [786, 482, 354, 0.0108], [806, 465, 346, 0.011], [832, 448, 336, 0.0112], [864, 430, 324, 0.0113], [905, 402, 310, 0.0113]].map(([y, f, b, wide]) => { const [z, h] = R([(f + b) / 2, y]); return [0, h, z, wide, (f - b) / 2 * 0.000142, 0.98, [1, 0, 0], [0, 0, 1]]; }), 7);
  both(T, [[318, 640], [440, 640], [452, 690], [420, 780], [268, 1130], [72, 1062], [90, 1020], [262, 700]], 0.0139, 1.1); both(D, [[325, 655], [430, 655], [437, 692], [408, 772], [260, 1112], [92, 1052], [104, 1024], [274, 706]], 0.0142, 1.55);      // rough side panels
  for (let i = 0; i < 7; i++) { const k = i / 6, x = 414 - k * 158, y = 800 + k * 330; both(D, [[x, y], [x + 26, y + 10], [x + 20, y + 24], [x - 6, y + 14]], 0.0082, 1.5); }      // ridges at the front
  for (let i = 0; i < 7; i++) { const k = i / 6, x = 224 - k * 172, y = 730 + k * 330; both(D, [[x, y], [x + 26, y + 10], [x + 20, y + 24], [x - 6, y + 14]], 0.0085, 1.5); }      // and at the back
  both(T, [[14, 1088], [6, 1130], [30, 1146], [286, 1250], [316, 1218], [302, 1186]], 0.0142, 1.02); both(D, [[104, 1150], [208, 1192], [205, 1200], [101, 1158]], 0.0144, 0.5);      // foot with the lid of the storage space
}
function makeMagazine({ plate, box }, disc) {
  const B = RIFLE.bore, T = 'gunBlack', D = 'gunDark', M = ([x, y]) => [RIFLE.front + (1400 - x) * 0.000142, B - 0.062 - (y - 760) * 0.000165], SLIM = 0.9, both = (m, pts, half, shade) => plate(m, pts.map(M), [], -half * SLIM, half * SLIM, 'x', shade);      // a little longer than the photo, so the hand can hold it
  const back = [[888, 660], [890, 800], [905, 900], [935, 1100], [968, 1270], [1010, 1440]], front = [[1420, 1330], [1392, 1200], [1362, 1050], [1338, 900], [1322, 780], [1318, 660]];
  both(T, [...back, ...front], 0.0106, 0.86);
  for (const q of [[[1078, 805], [1270, 780], [1288, 925], [1094, 947]], [[1099, 975], [1290, 955], [1312, 1082], [1120, 1106]], [[1126, 1135], [1316, 1112], [1338, 1240], [1150, 1272]], [[1290, 778], [1318, 774], [1338, 905], [1306, 922]], [[1310, 952], [1342, 940], [1364, 1060], [1332, 1078]], [[1336, 1108], [1368, 1096], [1394, 1222], [1358, 1236]], [[900, 830], [985, 820], [1002, 957], [920, 968]], [[925, 1000], [1006, 992], [1030, 1130], [948, 1142]], [[953, 1172], [1036, 1162], [1060, 1290], [980, 1335]]]) both(T, q, 0.0118, 1.06);      // raised squares for grip
  both(D, [[984, 806], [1088, 806], [1150, 1274], [1048, 1274]], 0.0119, 0.8); both(D, [[994, 816], [1080, 816], [1140, 1264], [1056, 1264]], 0.0121, 0.25);      // window; the rounds behind it are a mesh of their own (makeRounds)
  both(T, [[985, 1352], [1408, 1262], [1424, 1330], [1012, 1436]], 0.0114, 1.02); for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const x = 1066 + i * 48 + r * 8, y = 1352 - i * 10.4 + r * 34; both(D, [[x, y], [x + 18, y - 4], [x + 21, y + 13], [x + 3, y + 17]], 0.0116, 0.6); }      // dots
  for (let i = 0; i < 8; i++) { const y = 802 + i * 70, e = (l, y) => { for (let k = 1; k < l.length; k++) if (y <= l[k][1]) return l[k - 1][0] + (l[k][0] - l[k - 1][0]) * (y - l[k - 1][1]) / (l[k][1] - l[k - 1][1]); return l[l.length - 1][0]; }, x = e(back, y), f = e([...front].reverse(), y);
    both(T, [[x - 7, y], [x + 8, y - 2], [x + 14, y + 36], [x - 1, y + 38]], 0.0085, 1.15); both(T, [[f - 8, y], [f + 7, y - 2], [f + 14, y + 34], [f - 1, y + 36]], 0.0085, 1.15); }      // ridges at the front and back
  both(T, [[1000, 1436], [1428, 1326], [1438, 1384], [1424, 1402], [1026, 1508], [1010, 1482]], 0.0129, 1); both(D, [[1003, 1440], [1340, 1352], [1350, 1376], [1430, 1354], [1431, 1360], [1346, 1384], [1336, 1359], [1004, 1447]], 0.0131, 0.45);      // floor plate and its seam
  return magRounds(12, M([1038, 822]), M([1097, 1258]), 0.0111, 0.0112, [M([1200, 700])[0] + 0.026, B - 0.0445, 0.0044]);
}

// The rounds you see in a magazine: n of them in the windows on both sides, from the first middle to the last ([z, y]), x metres out and `long` metres wide, and two on top ([back, height, radius], or null).
// The spring pushes them up, so the lowest ones go first. They are listed from top to bottom.
function magRounds(n, a, b, x, long, top) {
  const at = i => a.map((v, k) => v + (b[k] - v) * (i + 0.5) / n), r = Math.hypot(b[0] - a[0], b[1] - a[1]) / n * 0.47;
  return Array.from({ length: n }, (_, i) => { const [z, y] = at(i), l = [-1, 1].map(s => ({ x: s * x, y, z, r, long, flat: 0.45 })); if (!i && top) for (const s of [-1, 1]) l.push({ x: s * 0.0022, y: top[1] - (s > 0 ? 0.004 : 0), z: top[0] - 0.0205, r: top[2], long: 0.041, flat: 1, tip: true }); return l; });
}
// One mesh for all of them. mesh.show(share): 0 = empty, 1 = full
function makeRounds(list, like) {
  const pos = [], normal = [], colour = [], ends = [0], brass = [0.8, 0.58, 0.26], copper = [0.62, 0.34, 0.17];
  for (const group of list) { for (const q of group) for (let i = 0; i < 8; i++) {
    const [p, u] = [i, i + 1].map(k => [Math.cos(k * Math.PI / 4 + 0.39), Math.sin(k * Math.PI / 4 + 0.39)]), m = [p[0] + u[0], p[1] + u[1]], ln = Math.hypot(...m), z1 = q.z + q.long / 2, z0 = q.z - q.long / 2, neck = q.tip ? z0 + q.long * 0.3 : z0, V = (c, z, k = 1) => [q.x + c[0] * q.r * q.flat * k, q.y + c[1] * q.r * k, z];
    const add = (c, n, ...v) => { for (const w of v) { pos.push(...w); normal.push(...n); colour.push(...c); } }, side = [m[0] / ln, m[1] / ln, 0];
    add(brass, side, V(p, z1), V(u, z1), V(u, neck)); add(brass, side, V(p, z1), V(u, neck), V(p, neck)); add(brass, [0, 0, 1], [q.x, q.y, z1], V(p, z1), V(u, z1));
    if (q.tip) add(copper, side, V(p, neck, 0.8), V(u, neck, 0.8), [q.x, q.y, z0]); else add(brass, [0, 0, -1], [q.x, q.y, z0], V(u, z0), V(p, z0)); }
    ends.push(pos.length / 3); }
  const g = new THREE.BufferGeometry(); for (const [k, l] of [['position', pos], ['normal', normal], ['color', colour]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.defines = like.defines; m.name = 'rounds'; const mesh = new THREE.Mesh(g, m); mesh.show = share => g.setDrawRange(0, ends[Math.max(0, Math.min(list.length, Math.ceil(share * list.length - 1e-6)))]); return mesh;
}
