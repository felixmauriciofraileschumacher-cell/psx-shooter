// The sidearm: a Glock 17, held in one hand. Its laser module is in pistol-laser.js.
// Traced from `references/3-weapon/glock-17 side.webp`: P(px, py) turns a pixel of that picture into [z, y] in metres.
// The origin is the top of the sights, the barrel points along -z.
// slim: width compared with the real pistol. longer: metres added in front of the trigger guard, so the grip still fits the hand.
const PISTOL = { bore: -0.0108, port: -0.079, slim: 0.87, longer: 0.012, stretchFrom: -0.1076, front: -0.1722 };
PISTOL.muzzle = -0.1745 - PISTOL.longer;
const P = (px, py) => [(px - 825) * 0.0002365, -(py - 200) * 0.0002365];
// grip: [middle px, py, half depth px] from top to bottom
const GRIP = [[726, 335, 118], [706, 400, 106], [708, 460, 99], [736, 560, 98], [777, 660, 99], [822, 748, 107]].map(([x, y, h]) => { const [z, v] = P(x, y); return { z, y: v, h: h * 0.0002365 }; });
const gripAt = y => { let i = 0; while (i < GRIP.length - 2 && y < GRIP[i + 1].y) i++; const a = GRIP[i], b = GRIP[i + 1], k = Math.max(0, Math.min(1, (a.y - y) / (a.y - b.y))); return { z: a.z + (b.z - a.z) * k, h: a.h + (b.h - a.h) * k }; };

// Right hand on the grip, in the same metres as the pistol. Same bone lengths as the left hand.
const PISTOL_HAND = {
  cell: 0.0042, from: [-0.06, -0.15, -0.112], size: [0.12, 0.14, 0.21], out: [0.004, 0, 0], thick: HAND.thick, thumb: { thick: [0.0185, 0.0152, 0.0118, 0.0102] }, elbow: [0.075, -0.13, 0.245], sleeve: -0.02, moves: true,
  bones() {
    const V = l => new THREE.Vector3(...l), chain = (...l) => l.map(V);
    const j = [chain([0.029, -0.0445, -0.019], [0.0265, -0.05, -0.058], [0.0175, -0.0505, -0.0785], [0.0035, -0.051, -0.0865]), chain([0.03, -0.0645, -0.0135], [0.021, -0.0795, -0.0545], [-0.005, -0.0815, -0.06], [-0.0205, -0.0795, -0.0515]), chain([0.0295, -0.084, -0.0075], [0.021, -0.0985, -0.0455], [-0.0045, -0.101, -0.0515], [-0.02, -0.099, -0.0435]), chain([0.0275, -0.103, -0.0075], [0.0205, -0.1165, -0.0365], [0.0035, -0.1185, -0.0415], [-0.0115, -0.1175, -0.0375])];
    const back = chain([0.01, -0.0615, 0.0443], [0.0145, -0.075, 0.048], [0.018, -0.087, 0.049], [0.0195, -0.101, 0.0455]);
    for (const p of [...j.flat(), ...back]) p.x -= Math.sign(p.x) * Math.min(Math.abs(p.x), 0.0155 * (1 - PISTOL.slim));      // follow the slimmer grip
    return { fingers: j.map((l, i) => ({ j: l, back: back[i] })), thumb: chain([-0.009, -0.062, 0.034], [-0.0245, -0.0425, -0.004], [-0.0275, -0.0395, -0.0355], [-0.0245, -0.0405, -0.055]), wrist: V([0.012, -0.086, 0.068]) };
  },
  gun(x, y, z) {      // grip, frame and slide, trigger guard
    x /= PISTOL.slim; const g = gripAt(y), r = Math.min(0.0155, g.h), a = (Math.abs(x / 0.0155) ** 2.5 + Math.abs((z - g.z) / g.h) ** 2.5) ** 0.4, box = (hx, y0, y1, z0, z1) => Math.max(Math.abs(x) - hx, y0 - y, y - y1, z0 - z, z - z1);
    return Math.min(Math.max((a - 1) * r, y + 0.031, -0.1305 - y), box(0.0138, -0.0385, 0, PISTOL.front - PISTOL.longer, 0.0125), box(0.006, -0.0702, -0.0655, -0.105, -0.05)) + 0.0007;
  },
};

function makePistol(root, material) {
  const b = makeBuilder(material), { box, plate, limb, finish, V } = b, K = 'gunBlack', D = 'gunDark', group = () => { const g = new THREE.Group(); root.add(g); return g; };
  const span = (m, x0, x1, px0, px1, py0, py1, o) => { const [z0, y1] = P(px0, py0), [z1, y0] = P(px1, py1); box(m, x0, x1, y0, y1, z0, z1, o); }, both = (f, ...a) => { for (const s of [-1, 1]) f(s, ...a); };

  const fit = g => { for (const { geometry: { attributes: { position: p } } } of g.children) for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = (PISTOL.stretchFrom - z) / (PISTOL.stretchFrom - PISTOL.front); p.setX(i, p.getX(i) * PISTOL.slim); if (k > 0) p.setZ(i, z - k * PISTOL.longer); } }, round = r => r / PISTOL.slim;

  const px = l => l.map(p => P(...p)), Z = x => P(x, 0)[0], Y = y => P(0, y)[1], pictures = [];
  const pad = (m, pts, x0, x1, shade, holes = []) => both(s => plate(m, px(pts), holes.map(px), s > 0 ? x0 : -x1, s > 0 ? x1 : -x0, 'x', shade, s > 0 ? 'd0' : 'd1'));      // the same flat piece on both sides
  const knob = (m, k, x, a, b, r, d, shade = 1, n = 6.3) => { const [z, y] = P(a, b); limb(m, [[k * x, y, z, r, r, shade], [k * (x + d), y, z, r * 0.9, r * 0.9, shade * 1.08]], n, [0, 1, 0], { cap1: true }); };
  const picture = (m, k, x, a0, a1, b0, b1) => { const z = k > 0 ? [Z(a1), Z(a0)] : [Z(a0), Z(a1)], y = [Y(b1), Y(b0)], g = new THREE.BufferGeometry(), q = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(([u, v]) => [k * x, y[v], z[u]]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.flatMap(() => [k, 0, 0]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.flat(), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.flatMap(() => [1, 1, 1]), 3)); return new THREE.Mesh(g, material(m)); };

  // --- slide with the sights. It moves on its own; the barrel stays with the frame ---
  const slide = group(), W = 0.0128, top = Y(217), low = Y(308), B = PISTOL.bore;
  const outline = (w, t, l) => { const half = [[w - 0.0007, l], [w, l + 0.0007], [w, t - 0.0036], [w - 0.0005, t - 0.0021], [w - 0.0017, t - 0.0008], [w - 0.0034, t]]; return [...half, ...half.map(([x, y]) => [-x, y]).reverse()]; };
  const body = (a, b, d = 0, shade = 1.06) => plate(K, outline(W - d, top - d, low + d * 0.6), [], Z(a), Z(b), 'z', shade);
  body(97, 100, 0.0014, 0.95); body(100, 104, 0.0007, 1.15); body(104, 437); body(553, 693); body(693, 842, 0.0008, 0.8); body(842, 872); body(872, 877, 0.0007, 1.15);
  for (let i = 0; i < 8; i++) { const a = 693 + i * 21.3 - (i ? 11 : 0), b = i < 7 ? 693 + i * 21.3 : 844; if (i) both(s => plate(K, [[Z(a), low + 0.0007], [Z(b), low + 0.0007], [Z(b), top - 0.0037], [Z(a), top - 0.0037]], [], s > 0 ? W - 0.0009 : -W, s > 0 ? W : -W + 0.0009, 'x', 1.12, s > 0 ? 'd0' : 'd1')); }      // ribs between the grooves
  // ejection port: the slide is open here at the top and on the right
  { const y = Y(264), l = outline(W, top, low).filter(([x]) => x < 0); plate(K, [[W - 0.0007, low], [W, low + 0.0007], [W, y], [-0.0068, y], [-0.0068, top], ...l], [], Z(437), Z(553), 'z', 1.06); plate(K, [[Z(553), Y(262)], [Z(603), Y(262)], [Z(606), Y(266)], [Z(603), Y(274)], [Z(553), Y(274)]], [], W - 0.0004, W + 0.0005, 'x', 1.3, 'd0'); }      // extractor behind it
  pad(K, [[104, 298], [437, 298], [693, 298], [693, 307], [104, 307]], W - 0.0002, W + 0.0003, 0.8); pad(D, [[418, 303], [479, 303], [479, 308], [410, 308]], W + 0.0002, W + 0.0004, 0.4);
  // back: a cover plate with a round top, and the end of the firing pin
  { const arch = d => [[-0.0083 + d, Y(300)], [0.0083 - d, Y(300)], [0.0083 - d, Y(245) - d], [0.0072 - d, Y(237) - d], [0.0052 - d, Y(233) - d], [-0.0052 + d, Y(233) - d], [-0.0072 + d, Y(237) - d], [-0.0083 + d, Y(245) - d]]; plate(D, arch(0), [], Z(877), Z(878.5), 'z', 0.5, 'd0'); plate(K, arch(0.0005), [], Z(878), Z(880), 'z', 1.35, 'd0'); box(K, -0.0076, 0.0076, Y(264), Y(248), Z(880), Z(881), { shade: 1.6 }); box(D, 0.002, 0.0052, Y(300), Y(290), Z(880), Z(881.5), { shade: 0.4 }); box(D, -0.0065, -0.0032, Y(300), Y(292), Z(880), Z(881.5), { shade: 0.5 }); }
  // sights: the notch and post are slightly wider than real ones so they stay readable at this resolution
  both(s => { plate(D, [[s * 0.0034, 0], [s * 0.0086, 0], [s * 0.0094, -0.0012], [s * 0.0104, top], [s * 0.0034, top]], [], Z(818), Z(843), 'z', 1.15); plate(D, [[s * 0.0034, -0.0014], [s * 0.0088, -0.0014], [s * 0.0102, top], [s * 0.0034, top]], [], Z(808), Z(818), 'z', 0.95); }); box(D, -0.0035, 0.0035, top, -0.0033, Z(808), Z(843), { shade: 0.9 });
  { const z = Z(843); both(s => box('gunMark', s > 0 ? 0.0045 : -0.0053, s > 0 ? 0.0053 : -0.0045, -0.0043, -0.0008, z, z + 0.0002, { shade: 0.62 })); box('gunMark', -0.0053, 0.0053, -0.005, -0.0043, z, z + 0.0002, { shade: 0.62 }); }
  plate(D, [[Z(113), top], [Z(127), 0], [Z(142), 0], [Z(144), -0.0028], [Z(149), top]], [], -0.0023, 0.0023, 'x', 1.1); plate(D, [[Z(110), top], [Z(152), top], [Z(152), top + 0.0006], [Z(110), top + 0.0006]], [], -0.0031, 0.0031, 'x', 0.8); { const z = Z(148); limb('gunMark', [[0, -0.0019, z - 0.0012, 0.0013, 0.0013, 1.3], [0, -0.0019, z + 0.0004, 0.0013, 0.0013, 1.3]], 8, [1, 0, 0], { cap1: true }); }
  finish(slide); slide.add(picture('glockMark', -1, W + 0.0003, 142, 462, 252, 292)); fit(slide);

  // --- frame: barrel, spring guide, front with its accessory rail, trigger, grip ---
  const frame = group(), tube = (m, rings, n, o) => limb(m, rings.map(([a, r, shade, y = B]) => [0, y, Z(a), round(r), r, shade]), n, [1, 0, 0], o);
  tube('gunSteel', [[600, 0.0066, 0.5], [92, 0.0066, 0.62], [89, 0.0062, 0.85], [88, 0.0052, 0.7]], 11); tube(D, [[88, 0.0052, 0.6], [100, 0.0045, 0.3]], 11, { cap1: true }); tube(D, [[330, 0.0036, 1, B - 0.0098], [98, 0.0036, 1.2, B - 0.0098], [95, 0.0028, 1.4, B - 0.0098]], 8, { cap1: true });
  plate('gunSteel', [[-0.0066, Y(262)], [0.0116, Y(262)], [0.0121, Y(236)], [0.0108, Y(224)], [0.0085, Y(218.5)], [-0.0066, Y(218.5)]], [], Z(440), Z(551), 'z', 0.52); box(D, 0.0001, 0.0118, Y(262), Y(222), Z(549), Z(552), { shade: 0.5 }); box(D, -0.009, 0.009, Y(308), Y(285), Z(320), Z(690), { shade: 0.6 });      // chamber, seen through the port, and the dark inside
  // front part: three layers, so the groove of the rail is real
  { const a = [[96, 311], [318, 311], [318, 341], [94, 341]], c = [[97, 341], [318, 341], [318, 350], [97, 350]]; plate(K, px(a), [], -0.0126, 0.0126, 'x', 0.88); plate(K, px(c), [], -0.0108, 0.0108, 'x', 0.6); plate(K, px([[97, 349], [318, 349], [318, 369], [196, 366.5], [196, 361], [183, 361], [183, 366], [120, 364], [104, 358]]), [], -0.0122, 0.0122, 'x', 0.9); pad(K, [[100, 313], [316, 313], [316, 318], [100, 318]], 0.0124, 0.0129, 1.1); }
  plate(K, px([[313, 308], [872, 308], [881, 313], [884, 324], [881, 336], [868, 342], [846, 348], [830, 357], [819, 370], [600, 378], [560, 372], [380, 371], [331, 370], [316, 364]]), [], -0.0128, 0.0128, 'x', 0.86); pad(K, [[319, 311], [870, 311], [878, 316], [880, 325], [876, 334], [842, 343], [824, 354], [812, 368], [610, 372], [560, 366], [380, 366], [334, 365], [321, 360]], 0.0126, 0.0133, 0.92);
  // trigger guard: a thinner hoop with a thicker core, hooked and ribbed at the front
  { const outer = [[331, 368], [372, 378], [385, 390], [389, 404], [386, 450], [377, 489], [381, 497], [529, 500], [556, 496], [582, 485], [606, 478], [640, 470], [640, 368]], hole = [[429, 379], [416, 386], [409, 400], [407, 422], [410, 450], [423, 471], [445, 479], [529, 479], [556, 470], [574, 452], [581, 426], [573, 406], [553, 390], [513, 380]]; plate(K, px(outer), [px(hole)], -0.0042, 0.0042, 'x', 0.95);
    const grow = (l, k) => { const cx = 495, cy = 432; return l.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); }; pad(K, grow(outer, 0.965).map(([x, y]) => [x, Math.max(y, 371)]), 0.004, 0.0056, 1.02, [grow(hole, 1.045)]); for (let i = 0; i < 8; i++) box(K, -0.0038, 0.0038, Y(412 + i * 9 + 4), Y(412 + i * 9), Z(384 - i * 0.9), Z(389 - i * 0.9), { shade: 1.2 }); }
  // trigger with its safety blade
  { const blade = [[512, 372], [553, 378], [566, 396], [549, 404], [543, 414], [531, 428], [518, 448], [502, 466], [492, 472], [488, 465], [479, 463], [496, 442], [508, 416], [513, 392]]; plate(D, px(blade), [], -0.0034, 0.0034, 'x', 1.35); plate(K, px([[509, 398], [516, 398], [512, 420], [500, 444], [487, 463], [482, 462], [497, 438], [507, 414]]), [], -0.0011, 0.0011, 'x', 1.7); both(k => { knob(D, k, 0.0033, 538, 402, 0.0011, 0.0003, 0.6, 5); }); }
  // grip: shallow dents for three fingers in front (they follow the hand), rough squares, a separate back strap
  const wave = y => y < 505 || y > 706 ? 0 : 5 * Math.cos((y - 586) / 78 * 6.28319) * Math.min(1, (y - 505) / 25, (706 - y) / 12), edge = py => { const y = Y(py), g = gripAt(y), f = wave(py) * 0.0002365; return { y, z: g.z - f / 2, h: g.h + f / 2 }; }, WG = 0.0155, across = u => WG * (1 - Math.abs(u) ** 2.5) ** 0.4;
  limb(K, [335, 366, 400, 432, 466, 500, 524, 547, 567, 586, 605, 625, 645, 664, 684, 703, 726, 748].map(py => { const g = edge(py); return [0, g.y, g.z, WG, g.h, 0.93 + wave(py) * 0.022, [1, 0, 0], [0, 0, 1]]; }), 14, [1, 0, 0], { square: 0.8, cap1: true });
  for (let r = 0; r < 14; r++) for (let c = 0; c < 9; c++) { const g = edge(494 + r * 17), u = -0.58 + c * 0.135 + (r % 2) * 0.065; if (r > 9 && r < 14 && c > 4) continue; const x = across(u), z = g.z + u * g.h; both(s => box(K, s * x - 0.0004, s * x + 0.0004, g.y - 0.0008, g.y + 0.0008, z - 0.0008, z + 0.0008, { shade: 1.08 })); }
  for (let r = 0; r < 14; r++) for (let c = -2; c < 3; c++) { const g = edge(452 + r * 19), x = c * 0.0036, z = g.z + g.h * (1 - Math.abs(x / WG) ** 2.5) ** 0.4; box(K, x - 0.0009, x + 0.0009, g.y - 0.0009, g.y + 0.0009, z - 0.0006, z + 0.0004, { shade: 1.1 }); }
  both(s => { limb(D, [385, 430, 480, 530, 580, 630, 680, 720, 746].map(py => { const g = edge(py), u = 0.8; return [s * (across(u) + 0.0001), g.y, g.z + u * g.h, 0.0005, 0.0005, 0.35]; }), 2.4); const g = edge(425), u = 0.83; limb(D, [[s * (across(u) - 0.0006), g.y, g.z + u * g.h, 0.0017, 0.0017, 0.5], [s * (across(u) + 0.0003), g.y, g.z + u * g.h, 0.0015, 0.0015, 0.9]], 5, [0, 1, 0], { cap1: true }); });      // seam of the strap and its pin
  { const g = edge(700), u = 0.36, q = 0.0052; both(s => { const x = across(u) + 0.0003, z = g.z + u * g.h; plate(D, [[z - q, g.y - q * 0.72], [z + q, g.y - q * 0.72], [z + q, g.y + q * 0.72], [z - q, g.y + q * 0.72]], [], s > 0 ? x - 0.001 : -x, s > 0 ? x : -x + 0.001, 'x', 0.75, s > 0 ? 'd0' : 'd1'); pictures.push([s, x + 0.0002, z, g.y, q]); }); }      // badge
  // controls: take-down lever in its hollow, slide stop on its shelf, pins, magazine release
  pad(D, [[419, 317], [470, 317], [479, 326], [487, 364], [436, 364], [426, 352]], 0.0132, 0.0134, 0.75); pad(D, [[441, 325], [453, 324], [458, 342], [447, 344]], 0.0133, 0.0144, 1.6); pad('gunSteel', [[447, 344], [458, 342], [462, 360], [451, 362]], 0.0133, 0.014, 0.75); for (const y of [328, 333, 338]) pad(D, [[442 + (y - 328) * 0.4, y], [453 + (y - 328) * 0.4, y], [454 + (y - 328) * 0.4, y + 2], [443 + (y - 328) * 0.4, y + 2]], 0.0143, 0.0147, 0.6);
  pad(K, [[603, 337], [617, 341], [668, 341], [681, 337], [680, 351], [674, 357], [611, 357], [604, 351]], 0.0132, 0.0145, 1.15); plate(D, px([[620, 311], [668, 311], [668, 334], [662, 340], [626, 340], [620, 334]]), [], -0.0146, -0.013, 'x', 1.5, 'd1'); for (const y of [317, 323, 329]) plate(D, px([[624, y], [664, y], [664, y + 2.5], [624, y + 2.5]]), [], -0.0149, -0.0145, 'x', 2, 'd1');
  both(s => { knob(D, s, 0.0132, 532, 325, 0.0015, 0.0002, 0.35, 6); knob('gunSteel', s, 0.0132, 524, 357, 0.0017, 0.0003, 0.8, 7); knob('gunSteel', s, 0.0132, 800, 338, 0.0012, 0.0002, 0.6, 5); });
  { const key = [[609, 446], [660, 429], [669, 463], [620, 481]]; plate(D, px(key), [], -0.0168, -0.013, 'x', 1.15, 'd1'); for (let i = 0; i < 7; i++) { const a = 612 + i * 7, y = 446.5 - i * 2.35; plate(D, px([[a, y], [a + 3, y - 1], [a + 13, y + 32], [a + 10, y + 33]]), [], -0.0172, -0.0167, 'x', 1.9, 'd1'); } plate(D, px(key), [], 0.013, 0.0153, 'x', 0.9, 'd0'); }
  finish(frame); for (const [s, x, z, y, q] of pictures.splice(0)) { const m = picture('glockLogo', s, x, 0, 1, 0, 1), p = m.geometry.attributes.position; for (let i = 0; i < 6; i++) { const u = [0, 1, 1, 0, 1, 0][i], v = [0, 0, 1, 0, 1, 1][i]; p.setXYZ(i, s * x, y + (v - 0.5) * q * 1.4, z + (s > 0 ? 0.5 - u : u - 0.5) * q * 1.9); } frame.add(m); } fit(frame);

  // --- magazine: body with round holes at the back, floor plate, and the top rounds ---
  const mag = group(); plate(D, px([[640, 420], [770, 420], [880, 752], [735, 752]]), [], -0.0098, 0.0098, 'x', 1.2); both(s => plate(D, px([[650, 440], [764, 440], [858, 730], [744, 730]]), [], s > 0 ? 0.0096 : -0.0104, s > 0 ? 0.0104 : -0.0096, 'x', 1.4, s > 0 ? 'd0' : 'd1'));
  for (let i = 0; i < 5; i++) { const [z, y] = P(796 + i * 17, 500 + i * 51); limb('ammo', [[0, y, z - 0.001, 0.0016, 0.0016, 0.8], [0, y, z + 0.0006, 0.0016, 0.0016, 0.9]], 5, [1, 0, 0], { cap1: true }); }
  { const [z, y] = P(700, 412); limb('ammo', [[0, y, z + 0.0125, 0.0047, 0.0047, 0.8], [0, y, z - 0.006, 0.0047, 0.0047, 1]], 7, [1, 0, 0], { cap0: true }); limb('ammo', [[0, y, z - 0.006, 0.0045, 0.0045, 0.7], [0, y, z - 0.011, 0.0036, 0.0036, 0.75], [0, y, z - 0.0145, 0.0014, 0.0014, 0.8]], 7, [1, 0, 0], { cap1: true }); }
  plate(K, px([[713, 752], [886, 752], [891, 758], [893, 783], [888, 788], [722, 788], [713, 776]]), [], -0.0128, 0.0128, 'x', 0.8); pad(K, [[717, 757], [884, 757], [889, 762], [889, 780], [885, 784], [724, 784], [717, 774]], 0.0126, 0.0135, 0.95); pad(D, [[719, 764], [888, 764], [888, 767], [719, 767]], 0.0133, 0.0137, 0.5); both(s => plate(D, px([[684, 462], [742, 462], [828, 722], [770, 722]]), [], s > 0 ? 0.0102 : -0.0108, s > 0 ? 0.0108 : -0.0102, 'x', 0.25)); finish(mag); fit(mag);
  const rounds = makeRounds(magRounds(8, P(714, 466), P(798, 718), 0.0108 * PISTOL.slim, 0.0112, null), material('ammo')); mag.add(rounds);      // the window on both sides, so you see how many are left

  // --- hand and sleeve ---
  const hand = group();
  const skin = handSkin([0, 0, 0], () => 1, PISTOL_HAND);
  const rig = handRig(skin, material, [0, 0, 0], PISTOL_HAND.bones()); hand.add(...rig.meshes, ...rig.bones);
  { const W = PISTOL_HAND.bones().wrist.toArray(), E = W.map((v, i) => v + PISTOL_HAND.elbow[i]), at = k => W.map((v, i) => v + (E[i] - v) * k), wide = [0.25, 0.9, 0.35];
    limb('gloveDark', [[...at(-0.05), 0.034, 0.0255, 0.85], [...at(-0.04), 0.0352, 0.0268, 1.1], [...at(0.03), 0.0346, 0.026, 1.05]], 12, wide, { cap0: true }); jacketSleeve(limb, at, wide, PISTOL_HAND.sleeve + 0.03); }
  finish(hand);
  return { slide, frame, mag, rounds, hand, finger: rig.pose, triangles: b.triangles + skin.triangles };
}
