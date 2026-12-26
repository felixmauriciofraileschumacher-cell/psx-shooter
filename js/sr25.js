// The SR-25, a 7.62 sniper rifle. It is the KS rifle's bigger brother and shares its receiver, stock, pistol grip and hands (gear.js, receiver.js).
// Its own parts are here: folded bipod, 20-round magazine and the scope with a small red dot on top.
// longer: how much more room the receiver has for the longer 7.62 magazine. hold: where the left hand sits, behind the front of the handguard. suppressor: its length compared with the one on the KS rifles. bipod: length of its legs in metres.
const SR = { longer: 0.015, hold: 0.17, suppressor: 1.25, bipod: 0.125 };
// The scope. end: its back edge. glass: radius of the lens you look into. eye: metres between your eye and the middle of the rifle's sight line (further = smaller lens). dotEye: the same for the red dot on top. dot: height of the red dot above the middle of the scope.
// power: how much the lens magnifies compared with what you see around it. pixels: size of the picture in the lens; fewer = coarser. dark: how dark the screen around the scope gets, 0 to 1 [near the middle, at the edges].
const SCOPE = { end: 0.075, glass: 0.0192, eye: 0.13, dotEye: 0.158, dot: 0.044, power: 6, pixels: 467, dark: [0.5, 0.86], shade: 0 };      // dark: how dark the screen around the scope gets, middle and edge, at a shade of 1. shade: how much of that; 0 is none, the user's choice
// moves the parts of the KS receiver in front of the trigger forward, so the space for the magazine gets longer
const srStretch = z => { const a = RIFLE.front + 0.012, b = RIFLE.front + 0.071; return z - SR.longer * Math.max(0, Math.min(1, (b - z) / (b - a))); };
const circle2 = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28319) * r, y + Math.sin(i / n * 6.28319) * r]);

function makeSrBipod({ box, plate, limb }, disc) {      // Harris type, folded forward along the barrel, after the photos sr-25_tripod
  const B = RIFLE.bore, K = 'gunBlack', D = 'gunDark', L = SR.bipod, y = B - 0.0205, z = RIFLE.guard + 0.06, h = y - 0.0185;      // z, h: the hinge of the legs
  // clamp on the handguard, the block under it and the big nut
  plate(K, [[-0.0125, y + 0.001], [0.0125, y + 0.001], [0.0125, y - 0.004], [0.0095, y - 0.007], [-0.0095, y - 0.007], [-0.0125, y - 0.004]], [], z - 0.02, z + 0.026, 'z', 1.05); box(K, -0.0115, 0.0115, y - 0.024, y - 0.006, z - 0.01, z + 0.016, { shade: 0.9 });
  disc(D, 'y', 0, y - 0.024, z + 0.004, 0.0085, -0.0045, 1.2, 12, { top: 1 }); box(K, -0.0165, 0.0165, y - 0.022, y - 0.009, z + 0.016, z + 0.0185, { shade: 1.1 }); disc(D, 'x', 0.0125, y - 0.002, z + 0.012, 0.0036, 0.003, 1.5, 9);
  for (const s of [-1, 1]) {
    const x = s * 0.0178, tube = (m, l, n, o) => limb(m, l.map(([d, r, c = 1]) => [x, h, z - d, r, r, c]), n, [1, 0, 0], o), a = Math.min(x - s * 0.0068, x + s * 0.0068), b = Math.max(x - s * 0.0068, x + s * 0.0068);
    plate(K, [[z + 0.017, h + 0.0105], [z - 0.006, h + 0.0105], [z - 0.017, h + 0.0055], [z - 0.017, h - 0.0035], [z - 0.004, h - 0.0085], [z + 0.007, h - 0.0085], [z + 0.017, h - 0.001]], [], a, b, 'x', 1.08);      // bent metal bracket
    disc(D, 'x', s > 0 ? b : a, h, z, 0.0036, s * 0.0012, 1.6, 9); box(K, a, b, h + 0.0062, h + 0.0092, z + 0.017, z + 0.021, { shade: 1.2 });
    // leg: a thick and a thin tube, a clamp with a thumbscrew and a rubber foot
    tube(K, [[0.012, 0.0054], [L * 0.56, 0.0054, 1.05]], 8, { cap1: true }); tube(D, [[L * 0.52, 0.0062, 1.3], [L * 0.58, 0.0062, 1.4]], 8, { cap0: true, cap1: true }); tube(D, [[L * 0.56, 0.0042, 1.5], [L * 0.86, 0.0042, 1.5]], 7);
    tube(K, [[L * 0.71, 0.0064, 1.1], [L * 0.82, 0.0064, 1.1]], 8, { cap0: true, cap1: true }); disc(D, 'y', x, h + 0.0055, z - L * 0.765, 0.0022, 0.0035, 1.3, 7); disc(D, 'y', x, h + 0.009, z - L * 0.765, 0.0046, 0.003, 1.5, 9, { top: 1 });
    tube(D, [[L * 0.82, 0.0056, 0.6], [L * 0.89, 0.0062, 0.65], [L * 0.94, 0.0084, 0.7], [L * 0.985, 0.0084, 0.7], [L, 0.0068, 0.8]], 9, { cap0: true, cap1: true });
    limb(D, Array.from({ length: 19 }, (_, i) => { const r = i % 2 ? 0.0024 : 0.0015; return [x + s * 0.002, h + 0.0088 - i * 0.00005, z - 0.012 - i * 0.0026, r, r, i % 2 ? 1.7 : 0.6]; }), 4, [1, 0, 0]); box(D, x + s * 0.002 - 0.001, x + s * 0.002 + 0.001, h + 0.004, h + 0.0095, z - 0.0605, z - 0.0588, { shade: 1.3 });      // spring and its hook
  }
}

function makeSrMagazine({ plate, box }) {      // 20 rounds of 7.62: deeper and straighter than the 5.56 one
  const B = RIFLE.bore, K = 'gunBlack', D = 'gunDark', both = (m, pts, half, shade) => plate(m, pts.map(([z, y]) => [z / 1000, B + y / 1000]), [], -half, half, 'x', shade), lean = y => (y + 62) * 0.075;      // [millimetres along the barrel, above the bore]
  const at = (z, y) => [z + lean(y), y]; both(K, [at(-70.5, -46), at(-1, -46), at(-1, -172), at(-70.5, -161)], 0.0107, 0.88);
  for (const [a, b] of [[-66, -51], [-47.5, -25], [-21.5, -5]]) both(K, [at(a, -80), at(b, -80), at(b, -160 - (b + 70) * 0.158), at(a, -160 - (a + 70) * 0.158)], 0.0117, 1.05);      // raised panels
  for (let i = 0; i < 5; i++) { const y = -88 - i * 15; both(K, [at(-72.4, y), at(-68, y), at(-68, y - 8), at(-72.4, y - 8)], 0.0078, 1.15); both(K, [at(-2.5, y), at(0.8, y), at(0.8, y - 8), at(-2.5, y - 8)], 0.0078, 1.15); }
  both(K, [at(-74, -160.5), at(1.5, -172.5), at(2, -181), at(-1, -183), at(-73.5, -171.5), at(-75, -169)], 0.0128, 1); both(D, [at(-73.8, -163), at(1.6, -175), at(1.6, -175.9), at(-73.8, -163.9)], 0.01295, 0.45);      // floor plate
  both(K, [at(-46, -82), at(-27, -82), at(-27, -161), at(-46, -158)], 0.0119, 0.8); both(D, [at(-44.5, -84), at(-28.5, -84), at(-28.5, -159), at(-44.5, -156)], 0.0121, 0.25);      // window with the rounds behind it, like the other magazine
  const mid = y => { const [z, v] = at(-36.5, y); return [z / 1000, B + v / 1000]; }; return magRounds(10, mid(-85), mid(-156.5), 0.0123, 0.0142, [-0.006, B - 0.0435, 0.0056]);
}

// The scope. Its lens is a separate mesh: the game shows the magnified picture on it (see makeLens).
function makeScope(root, material) {      // measured from the user's photos sr-25_scope: a straight tube, big ribbed turrets, a one-piece mount and a box-shaped red dot
  const b = makeBuilder(material), { box, plate, limb, hollow, finish, V } = b, K = 'gunBlack', D = 'gunDark', E = SCOPE.end, r = SCOPE.glass, tube = (m, l, n, o) => limb(m, l.map(([z, q, s = 1]) => [0, 0, z, q, q, s]), n, [1, 0, 0], o);
  const knob = (m, axis, x, y, z, q, d, shade = 1, n = 12) => limb(m, [[x, y, z, q, q, shade], [x + (axis === 'x' ? d : 0), y + (axis === 'y' ? d : 0), z + (axis === 'z' ? d : 0), q, q, shade * 1.05]], n, axis === 'x' ? [0, 1, 0] : [1, 0, 0], { cap1: true }), ribbed = (q, n, x = 0, y = 0, deep = 0.95) => Array.from({ length: n * 2 }, (_, i) => { const a = i / n * 3.14159, k = i % 2 ? q : q * deep; return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
  // eyepiece: a plain, slightly tapered tube with a rounded edge
  tube(K, [[E, 0.021, 1.15], [E - 0.0015, 0.0216, 1.1], [E - 0.03, 0.0222], [E - 0.0555, 0.0216]], 15); plate(K, circle2(0.0212, 28), [circle2(r + 0.0002, 28)], E - 0.012, E, 'z', 1.15); plate(D, circle2(r + 0.001, 28), [circle2(r - 0.0006, 28)], E - 0.0085, E - 0.007, 'z', 1.3);
  // zoom ring: a narrow ribbed band, a black ring with the numbers, then the wide ribbed ring with its fin
  plate(K, ribbed(0.0212, 26), [], E - 0.0603, E - 0.0545, 'z', 1.1); tube(D, [[E - 0.0595, 0.0206, 0.45], [E - 0.0635, 0.0206, 0.45]], 14); plate(K, ribbed(0.0222, 24, 0, 0, 0.93), [], E - 0.08, E - 0.063, 'z', 1.08); tube(K, [[E - 0.0795, 0.0214], [E - 0.0835, 0.0195, 0.95], [E - 0.0845, 0.0165, 0.8]], 14);
  plate(K, [[0.0135, 0.0195], [0.0072, 0.0325], [0.002, 0.0325], [-0.0035, 0.0195]], [], -0.0038, 0.0038, 'x', 1.15);
  // the tube, as thick in front as in the middle
  tube(K, [[E - 0.08, 0.0167], [-0.1355, 0.0167], [-0.1357, 0.0164, 0.7], [-0.1363, 0.0164, 0.7], [-0.1365, 0.0168], [-0.147, 0.0168], [-0.148, 0.0162, 1.1]], 14); hollow(K, 0, [[0.0162, -0.148, 1.15], [0.0146, -0.148, 1.1], [0.0142, -0.139, 0.5]], 14); hollow(D, 0, [[0.0142, -0.139, 0.4], [0, -0.1392, 0.3]], 14);
  // turrets: a block that swells out of the tube, a knob on top and one on each side
  limb(K, [[0, 0, -0.0375, 0.0168, 0.0168, 0.95], [0, 0, -0.0435, 0.0226, 0.0226, 1.05], [0, 0, -0.0825, 0.0226, 0.0226, 1.05], [0, 0, -0.0885, 0.0168, 0.0168, 0.95]], 4.6, [1, 0, 0], { turn: 0.3927 });
  const tz = -0.063, yPlate = (m, pts, y0, y1, shade) => plate(m, pts, [], 0, y1 - y0, v => V(v.x, y0 + v.z, tz - v.y), shade);
  knob(K, 'y', 0, 0.018, tz, 0.0192, 0.0092, 1, 14); yPlate(K, ribbed(0.02, 24), 0.0268, 0.0338, 1.1); knob(D, 'y', 0, 0.0336, tz, 0.0168, 0.0004, 1.35, 13);
  for (const s of [-1, 1]) { const a = s * 0.0268, c = s * 0.0325; knob(K, 'x', s * 0.0185, 0, tz, 0.0176, s * 0.0085, 1, 13); plate(K, ribbed(0.0186, 24, tz, 0), [], Math.min(a, c), Math.max(a, c), 'x', 1.1); knob(D, 'x', s * 0.0322, 0, tz, 0.0156, s * 0.0005, 1.3, 13); }
  for (const s of [-1, 1]) plate(D, Array.from({ length: 9 }, (_, i) => { const a = 0.32 + i / 8 * 2.5; return [tz + Math.cos(a) * 0.0135, s * Math.sin(a) * 0.0135]; }), [], -0.0331, -0.0328, 'x', 0.75);      // left knob: two hollows with a bar to grip in between
  // one-piece mount: two angular rings on a long foot, clamped to the rail
  const ring = [[0.0125, 0.0205], [0.0212, 0.0118], [0.0212, -0.0115], [0.0148, -0.0215], [0.0125, -0.0285]];
  for (const [a, c] of [[-0.029, -0.0095], [-0.122, -0.098]]) { const m = (a + c) / 2; plate(K, [...ring, ...ring.map(([x, y]) => [-x, y]).reverse()], [circle2(0.0166, 24)], a, c, 'z', 1.05);
    for (const s of [-1, 1]) { box(D, Math.min(s * 0.021, s * 0.02135), Math.max(s * 0.021, s * 0.02135), -0.0017, -0.0011, a + 0.0002, c - 0.0002, { shade: 0.4 }); for (const y of [0.0068, -0.0072]) for (const z of [m - 0.0055, m + 0.0055]) knob(D, 'x', s * 0.0211, y, z, 0.0024, s * 0.0004, 0.55, 6); for (const z of [m - 0.0032, m + 0.0032]) knob(D, 'x', s * 0.0124, -0.0298, z, 0.0019, s * 0.0004, 0.4, 6); } }
  plate(K, [[0.0148, -0.0382], [0.0148, -0.0345], [-0.004, -0.0268], [-0.0095, -0.0215], [-0.029, -0.0215], [-0.0315, -0.0262], [-0.036, -0.0285], [-0.091, -0.0285], [-0.0955, -0.0262], [-0.098, -0.0215], [-0.122, -0.0215], [-0.122, -0.0315], [-0.1175, -0.0355], [-0.085, -0.0366], [-0.078, -0.0382]], [], -0.0125, 0.0125, 'x', 1);
  for (const s of [-1, 1]) for (const [a, c] of [[-0.0166, 0.0148], [-0.0775, -0.0515]]) { plate(s > 0 ? D : K, [[s * 0.0122, -0.0325], [s * 0.0112, -0.0465], [s * 0.0145, -0.0465], [s * 0.0168, -0.0435], [s * 0.0168, -0.035], [s * 0.0148, -0.0325]], [], a, c, 'z', 1); knob(D, 'x', s * 0.0167, -0.0395, (a + c) / 2, 0.0042, s * 0.0014, 1.4, 8); knob(D, 'x', s * 0.018, -0.0395, (a + c) / 2, 0.0022, s * 0.0003, 0.4, 5); }
  // the small red dot: a closed box on an arm that reaches forward from the front ring
  const y = SCOPE.dot, frame = (w, h, c, t = c) => [[-w + c, y - h], [w - c, y - h], [w, y - h + c], [w, y + h - t], [w - t, y + h], [-w + t, y + h], [-w, y + h - t], [-w, y - h + c]], z0 = -0.149, z1 = -0.099;
  plate(K, [[z1, 0.0165], [z1, y - 0.015], [z0 + 0.0005, y - 0.015], [z0 + 0.0005, 0.0245], [z0 + 0.012, 0.0235], [-0.122, 0.0178], [-0.122, 0.0165]], [], -0.0122, 0.0122, 'x', 0.98);
  plate(K, frame(0.0152, 0.0152, 0.0015, 0.0042), [frame(0.0116, 0.0097, 0.0018, 0.003)], z0, z1, 'z', 1.04); for (const z of [z0 - 0.0005, z1 - 0.0007]) plate(D, frame(0.0127, 0.0109, 0.002, 0.0034), [frame(0.0114, 0.0095, 0.0018, 0.003)], z, z + 0.0012, 'z', 0.7);
  plate(K, [[z1 - 0.0045, y + 0.0145], [z1 - 0.0075, y + 0.0162], [z1 - 0.019, y + 0.0162], [z1 - 0.0215, y + 0.0145]], [], -0.0088, 0.0088, 'x', 1.08);
  knob(K, 'x', -0.015, y - 0.0005, -0.1195, 0.0131, -0.0016, 1.4, 13); box(D, -0.01655, -0.0163, y - 0.0014, y + 0.0004, -0.1275, -0.1115, { rx: 0.42, shade: 0.4 });      // left: battery cap with a slot, and the two buttons
  box(D, -0.0156, -0.015, y - 0.0115, y + 0.0105, -0.1435, -0.1335, { shade: 0.45 }); for (const h of [0.0055, -0.0065]) knob(D, 'x', -0.0155, y + h, -0.1385, 0.0032, -0.0005, 1.3, 8);
  knob('gunSteel', 'x', 0.0151, y + 0.001, -0.1075, 0.0036, 0.0004, 0.45, 9); knob(D, 'x', 0.0151, y - 0.0105, -0.1125, 0.0032, 0.0008, 0.8, 8);      // right: adjustment screw and clamp screw
  finish(root); for (const z of [z0 + 0.003, z1 - 0.003]) { const g = sightGlass(new THREE.PlaneGeometry(0.0232, 0.0194), z); g.position.y = y; root.add(g); }
  root.add(sightGlass(new THREE.CircleGeometry(0.0144, 28), -0.1425, 0x161c2c));
  const dark = new THREE.MeshBasicMaterial({ color: 0x0b0d10 }); dark.defines = { NO_SNAP: '' }; const lens = new THREE.Mesh(new THREE.CircleGeometry(r, 40), dark); lens.position.z = E - 0.0078; lens.userData.glass = true; root.add(lens);
  return { lens, triangles: b.triangles };
}

// The picture in the scope: the level is drawn a second time with a narrow view, only while you look through it.
function makeLens() {
  const N = SCOPE.pixels, target = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), eye = new THREE.PerspectiveCamera(8, 1, 0.15, 120), way = new THREE.Vector3();
  // the crosshair: thin lines with small marks and thick, pointed ends
  const pic = document.createElement('canvas'); pic.width = pic.height = N; { const g = pic.getContext('2d'), c = N >> 1, u = N / 321, ink = (d, col) => { g.fillStyle = col; const bar = (x, y, w, h) => { for (const [X, Y, W, H] of [[x, y, w, h], [-x - w, y, w, h], [y, x, h, w], [y, -x - w, h, w]]) g.fillRect(Math.round(c + 0.5 + X + d - 0.01), Math.round(c + 0.5 + Y + d - 0.01), W, H); };
    bar(5 * u, -0.5, 92 * u, 1); for (let i = 1; i <= 4; i++) bar(i * 19 * u - 0.5, i % 2 ? -3.5 : -5.5, 1, i % 2 ? 7 : 11); for (let i = 0; i < 4; i++) bar(97 * u + i, -0.5 - i, 1, 1 + i * 2); bar(97 * u + 4, -4.5, 30 * u, 9); g.fillRect(c + d, c + d, 1, 1); };
    ink(1, 'rgba(0,0,0,0.6)'); ink(0, '#ffffff'); }
  const mark = new THREE.CanvasTexture(pic); mark.magFilter = mark.minFilter = THREE.NearestFilter; mark.generateMipmaps = false;
  const uniforms = { pic: { value: target.texture }, mark: { value: mark }, on: { value: 0 }, lit: { value: 1 }, ink: { value: 0.92 }, shift: { value: new THREE.Vector2() } };
  const glass = new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
    uniform sampler2D pic, mark; uniform float on, ink, lit; uniform vec2 shift; varying vec2 at;
    void main() {
      vec2 p = (floor(at * ${N}.0) + 0.5) / ${N}.0, q = p * 2.0 - 1.0; float r = length(q), view = 1.0 - smoothstep(0.8, 0.88, length(q - shift));
      vec3 c = texture2D(pic, p).rgb * (1.0 - 0.35 * smoothstep(0.45, 0.85, r)); vec4 m = texture2D(mark, p); c = mix(c, m.rgb * ink, m.a);
      vec3 wall = vec3(0.105, 0.098, 0.088) * (0.25 + 0.75 * smoothstep(0.84, 0.95, r)) * (1.0 - 0.45 * q.y) * lit;      // the inside of the tube
      gl_FragColor = vec4(mix(vec3(0.04, 0.048, 0.058) * lit, mix(wall, c, view * step(r, 0.9)), on), 1.0);
    }` });
  const shade = { value: 0 }, wide = { value: 1 }, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { shade, wide }, vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform float shade, wide; varying vec2 at; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, shade * mix(${SCOPE.dark[0].toFixed(3)}, ${SCOPE.dark[1].toFixed(3)}, smoothstep(0.45, 1.5, length(at * vec2(wide, 1.0))))); }` })); quad.frustumCulled = false;
  const dim = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); dim.add(quad);
  return {
    glass, eye, prepare(renderer) { renderer.compile(dim, flat); },
    // on: 0 to 1, how far you look through it. main: the camera of the whole screen. gunFov: that of the camera that shows the rifle
    draw(renderer, world, main, gunFov, on, sway, lit) {      // lit: how bright the gun is where you stand
      uniforms.lit.value = lit; uniforms.on.value = on; shade.value = on * SCOPE.shade; if (on < 0.01) return; uniforms.ink.value = night.shown ? 0.3 : 0.92; uniforms.shift.value.set(sway[0], sway[1]); wide.value = main.aspect;
      const share = SCOPE.glass / ((SCOPE.eye - SCOPE.end + 0.0078) * Math.tan(gunFov * Math.PI / 360)); eye.fov = Math.atan(share * Math.tan(main.fov * Math.PI / 360) / SCOPE.power) * 360 / Math.PI; eye.updateProjectionMatrix();
      // exactly along the bullet's path, so the crosshair is always right
      eye.position.set(head.x, head.y, head.z); eye.lookAt(way.set(...aimWay(0, 0)).add(eye.position)); eye.rotateZ(-0.2 * player.lean); eye.updateMatrixWorld();
      const was = PSX.dots.value, shadows = renderer.shadowMap.autoUpdate; PSX.dots.value = 1; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.clear(); renderer.render(world, eye); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = shadows; PSX.dots.value = was;
    },
    dim(renderer) { if (shade.value > 0.01) renderer.render(dim, flat); },      // darkens the screen around the scope
  };
}
