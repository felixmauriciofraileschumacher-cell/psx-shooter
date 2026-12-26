// The abandoned upper floors of the west and east block: rubble, broken edges, window frames and what people left behind.
// The walls, floors and what you bump into are in level-around.js ("the abandoned upper floors"). Everything is written for the west block; the east one is the same, turned around, with its own scatter.
// art.js passes its tools: face, boxy, pillow, world, way, place and free, frame, and the rubble tools of roadblocks.js.
function makeRuins({ face, boxy, pillow, world, way, place, free, debris }) {
  const { lerp, sheet, pole, pipe, slab, turned } = makeShapes({ face, world, way }), { tilt, heap, chunks, rebar } = debris;
  let seed = 1871; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, vary = k => 1 - k / 2 + rnd() * k, mix = (a, b) => lerp(a, b, rnd());
  const FACE = -12.1, CEIL = 2.8;      // the front wall and the ceiling, heights above the floor
  const lying = (name, x, z, w, d, turn, tint, y = 0.006) => { const c = Math.cos(turn), s = Math.sin(turn); face(name, [[-w, d], [w, d], [w, -d], [-w, -d]].map(([a, b]) => world([x + (a * c + b * s) / 2, y, z + (b * c - a * s) / 2])), name === 'newspaper' || name === 'photo' ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [w, 0], [w, d], [0, d]], tint, [0, 1, 0]); };
  const flatH = () => 0;

  for (const east of [false, true]) {
    const home = () => east ? place(12, 4, -8, Math.PI) : place(0, 4, 0, 0); home();

    // --- the open room: broken bricks along the hole in the front wall, and the torn roof ---
    const steps = [[-6.7, 2.1], [-6.3, 1.4], [-5.8, 0.85], [-5.1, 0.55], [-3.9, 0.7], [-3.2, 0.5], [-2.5, 0.95], [-2, 1.7], [-1.6, 2.4], [-1.2, 2.8]];
    for (let i = 0; i < steps.length - 1; i++) {
      const [z, h] = steps[i], q = steps[i + 1][0], next = steps[i + 1][1], before = i ? steps[i - 1][1] : CEIL;
      for (let k = 0, n = Math.round((q - z) / 0.17); k < n; k++) slab(rnd() < 0.7 ? 'cinder' : 'plasterGrey0', -mix(0.07, 0.11), mix(0.07, 0.11), -0.09, mix(0.02, 0.08), -0.1, 0.1, tilt([FACE, h + 0.03, z + (k + 0.5) * (q - z) / n], (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.3), vary(0.35));
      for (const [at, lo, hi] of [[z, h, before], [q, h, next]]) for (let y = lo + 0.12; y < hi - 0.04; y += 0.2) slab('cinder', -0.095, 0.095, -0.09, 0.09, -mix(0.05, 0.13), mix(0.05, 0.13), tilt([FACE, y, at], (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.35, 0), vary(0.35));
    }
    for (let z = -7.2; z < -0.7; z += 0.42) {      // the edge of the roof, with steel rods
      const at = tilt([-17 + mix(-0.02, 0.1), 2.9, z], (rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.25); slab('concrete', -0.2, mix(0.1, 0.5), -0.1, 0.095, -mix(0.16, 0.26), mix(0.16, 0.26), at, vary(0.25));
      if (rnd() < 0.6) rebar(at, [[0.1, 0, 0, mix(0.4, 1), -mix(0.1, 0.7)]]);
    }
    for (const [z, k] of [[-7.36, 1], [-0.64, -1]]) for (let x = -16.6; x < -12.2; x += 0.5) { const at = tilt([x, 2.9, z], (rnd() - 0.5) * 0.6, 0, 0); slab('concrete', -0.24, 0.24, -0.1, 0.095, -0.12, 0.12 + rnd() * 0.12, tilt([x, 2.9, z + k * 0.04], k < 0 ? Math.PI : 0, 0, (rnd() - 0.5) * 0.2), vary(0.25)); if (rnd() < 0.3) rebar(at, [[0, 0, 0, 0.25, -0.35]]); }
    // a slab of roof that hangs down on its steel, over the heap at the back
    const hang = tilt([-17.35, 1.72, -3.1], 0.08, 0.05, 1.02); slab('concrete', -1.15, 1.05, -0.09, 0.09, -1, 0.85, hang, 0.85); slab('concrete', 1.03, 1.25, -0.09, 0.09, -0.6, 0.3, hang, 0.8); rebar(hang, [[1.2, 0, -0.4, 0.3, -0.15], [1.2, 0, 0, 0.35, 0.1], [1, 0, 0.6, 0.3, -0.1]]);
    const H = heap(-21.4, -17.4, -6.7, -1.1, (x, z) => 1.15 * Math.max(0, 1 - Math.max(0, x + 19.3) / 1.9) * Math.max(0, 1 - Math.abs((z + 3.9) / 2.8) ** 3), 0.9);
    chunks(46, -19.7, -17.6, -6.4, -1.4, H, 1); chunks(34, -17.8, -12.5, -7, -1, flatH, 0.55); chunks(14, -12.9, -12.35, -6.2, -1.8, flatH, 0.9);
    for (const [x, y, z, w, d, a, b, c] of [[-18.7, 1.05, -4.9, 0.7, 0.55, 0.4, 0.35, -0.4], [-19.1, 1.15, -2.6, 0.6, 0.6, 1.3, -0.3, 0.3], [-14.2, 0.1, -5.6, 0.5, 0.38, 0.7, 0.06, 0.1]]) { const at = tilt([x, y, z], a, b, c); slab('concrete', -w, w, -0.08, 0.08, -d, d, at, vary(0.2)); rebar(at, [[w, 0, 0.1, 0.35, 0.12], [w, 0, -0.2, 0.3, -0.05]]); }
    pole('wood', [-17.9, 0.7, -6.2], [-14.6, 0.07, -4.6], 0.055, 7, 0.75); pole('wood', [-18.4, 1.1, -1.9], [-15.7, 0.06, -2.5], 0.05, 7, 0.7);

    // --- window frames, most of them missing a piece, with nothing across the opening (user's choice), glass splinters below, crates to rest on ---
    [[-13.4, -12], [-10.4, -9], [1, 2.4], [4.2, 5.6]].forEach(([a, b], i) => {
      const w = 0.05, d = 0.12, gone = (i + (east ? 1 : 0)) % 4;
      [[a, a + w, 1, 2.1], [b - w, b, 1, 2.1], [a, b, 2.05, 2.1], [a, b, 1, 1.04]].forEach(([p, q, l, h], k) => { if (k === gone && k < 3) return; boxy('wood', FACE - d, FACE + d, l, h, p, q, { s0: 0.7, turnGrain: h - l > q - p }); });
      for (let k = 0; k < 9; k++) { const x = mix(-13, -12.35), z = mix(a, b), s = mix(0.03, 0.08); face('glass', [[x, 0.008, z], [x + s, 0.008, z + s * rnd()], [x + s * rnd(), 0.008, z + s * 1.4]].map(world), [[0, 0], [1, 0], [0, 1]], 1.3, [0, 1, 0]); }
    });
    // --- north room: mattress, blanket, cans, a crate by the window, papers ---
    const crate = (x0, x1, h, z0, z1, y = 0) => { boxy('wood', x0 + 0.02, x1 - 0.02, y + 0.02, y + h - 0.02, z0 + 0.02, z1 - 0.02, { tint: 0.6 }); for (const y0 of [0, h / 3, h * 2 / 3]) { const a = y + y0 + 0.012, b = y + y0 + h / 3 - 0.012; boxy('wood', x0, x1, a, b, z0, z0 + 0.03, { tint: vary(0.2) }); boxy('wood', x0, x1, a, b, z1 - 0.03, z1, { tint: vary(0.2) }); boxy('wood', x0, x0 + 0.03, a, b, z0, z1, { tint: vary(0.2) }); boxy('wood', x1 - 0.03, x1, a, b, z0, z1, { tint: vary(0.2) }); } for (let i = 0; i < 4; i++) boxy('wood', x0 + (x1 - x0) * i / 4 + 0.01, x0 + (x1 - x0) * (i + 1) / 4 - 0.01, y + h - 0.02, y + h, z0, z1, { tint: vary(0.2), turnGrain: true }); };
    const can = (x, z, y = 0, name = 'metal') => turned(name, [x, y, z], [[0.001, 0], [0.036, 0], [0.036, 0.1], [0.031, 0.1], [0.03, 0.03], [0.001, 0.03]], 10, vary(0.3));
    crate(-13.5, -12.7, 0.6, -11.7, -10.9); can(-13.2, -11.4, 0.6); can(-13.05, -11.2, 0.6, 'paint');
    boxy('mattress', -17.9, -16.2, 0, 0.17, -10.9, -10, { tint: 0.75 }); boxy('blanket', -17.15, -16.3, 0.165, 0.195, -10.93, -9.97, { tint: 0.65 });
    for (const [x, z] of [[-15.8, -10.6], [-15.65, -10.2], [-15.9, -9.9], [-12.6, -11.95], [-14.2, -12.3]]) can(x, z);
    { const s = [-17.6, -16.4, 0.75, -14.7, -14]; for (const x of [s[0] + 0.03, s[1] - 0.08]) for (const z of [s[3], s[4] - 0.05]) boxy('wood', x, x + 0.05, 0, 0.7, z, z + 0.05, { turnGrain: true, tint: 0.7 }); boxy('wood', s[0], s[1], 0.7, 0.75, s[3], s[4], { tint: 0.75 }); for (let i = 0; i < 9; i++) slab(rnd() < 0.5 ? 'cinder' : 'plasterGrey0', -0.08, 0.08, -0.04, 0.04, -0.05, 0.05, tilt([mix(s[0], s[1]), 0.79, mix(s[3] + 0.05, s[4] - 0.05)], rnd() * 6, rnd() * 0.5, 0), vary(0.3)); }      // table
    const N = heap(-14.7, -11.2, -9.1, -7.2, (x, z) => 0.62 * Math.max(0, 1 - Math.max(0, -12.9 - x) / 1.2) * Math.min(1, Math.max(0, (z + 9) / 1)), 0.9); chunks(20, -14, -12.3, -8.7, -7.7, N, 0.8);
    // --- south room: heap under a hole in the plaster, a chair on its side, a door off its hinges, a tyre-iron of a shelf ---
    const Q = heap(-19.4, -15.6, 5, 7.2, (x, z) => 0.95 * Math.max(0, 1 - Math.abs(x + 17.4) / 1.5) * Math.min(1, Math.max(0, (z - 5.1) / 0.9)), 0.9); chunks(26, -18.6, -16.2, 5.4, 6.7, Q, 0.9);
    { const at = tilt([-14.6, 0.24, 3.1], 0.7, 0, 1.5708); slab('wood', -0.2, 0.2, -0.015, 0.015, -0.2, 0.2, at, 0.8); for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18]]) slab('wood', a - 0.018, a + 0.018, -0.42, 0, b - 0.018, b + 0.018, at, 0.7); for (const b of [-0.18, 0.18]) slab('wood', -0.2, -0.165, 0, 0.42, b - 0.018, b + 0.018, at, 0.75); for (const y of [0.2, 0.36]) slab('wood', -0.195, -0.17, y, y + 0.06, -0.18, 0.18, at, 0.8); }      // chair
    slab('wood', -0.5, 0.5, -0.02, 0.02, -1, 1, tilt([-16, 0.06, 1.5], 0.5, 0.02, 0.03), 0.6); slab('wood', -0.38, 0.38, 0.02, 0.03, -0.8, -0.1, tilt([-16, 0.06, 1.5], 0.5, 0.02, 0.03), 0.5);
    for (const [x, z] of [[-13, 3.2], [-12.7, 3.5], [-12.6, 0.4]]) can(x, z);
    { const c = tilt([-12.5, 0.02, 1.6], 0.3, 0, 0); for (let i = 0; i < 14; i++) { const [x, , z] = [mix(-13.4, -12.4), 0, mix(1, 5.6)], a = rnd() * 3; pole('ammo', [x, 0.012, z], [x + Math.cos(a) * 0.04, 0.012, z + Math.sin(a) * 0.04], 0.006, 5, 1.1); } }      // empty cartridges
    // dust, paper and small stones everywhere, thicker along the walls
    for (const [z0, z1] of [[-14.6, -7.8], [-7.2, -0.8], [-0.2, 6.6]]) { chunks(30, -18, -12.4, z0, z1, flatH, 0.35); for (let i = 0; i < 9; i++) lying(i % 3 ? 'newspaper' : 'sack', mix(-17.8, -12.8), mix(z0 + 0.3, z1 - 0.3), mix(0.16, 0.3), mix(0.2, 0.36), rnd() * 6, vary(0.5) * 0.7, 0.005 + i * 0.0006); }
    // on the stairs, and at the foot of them
    for (const k of [0, 1]) for (let i = 0; i < 16; i++) { const n = Math.floor(rnd() * 19), z = -13.7 + (n + 0.5) * 0.27, s = mix(0.03, 0.09); slab(rnd() < 0.5 ? 'cinder' : 'concrete', -s, s, -s * 0.5, s * 0.5, -s * 0.7, s * 0.7, tilt([rnd() < 0.7 ? mix(-19.85, -19.6) : mix(-18.5, -18.35), -4 + (n + 1) * 4 / 19 + s * 0.4, k ? -8 - z : z], rnd() * 6, 0.1, 0.1), vary(0.4)); }
    // doorways to the street: a worn wooden frame
    for (const [z, x0, x1] of [[-14.9, -19.7, -18.6], [6.9, -19.7, -18.6]]) for (const [p, q, l, h] of [[x0, x0 + 0.06, 0, 2.1], [x1 - 0.06, x1, 0, 2.1], [x0, x1, 2.04, 2.1]]) boxy('wood', p, q, l - 4, h - 4, z - 0.125, z + 0.125, { s0: 0.6, turnGrain: h - l > q - p, tint: 0.75 });
    // bullet holes and a water stain or two
    const holes = (x, y, z, axis, k, s) => { const w = s / 2, p = axis ? [[x, y - w, z - w], [x, y - w, z + w], [x, y + w, z + w], [x, y + w, z - w]] : [[x - w, y - w, z], [x + w, y - w, z], [x + w, y + w, z], [x - w, y + w, z]]; face('holes', p.map(world), [[0, 0], [1, 0], [1, 1], [0, 1]], 0.95, way(axis ? [k, 0, 0] : [0, 0, k])); };
    for (const l of [[-11.995, 1.5, -11.2, 1, 1, 1.1], [-11.995, 1.3, 3.3, 1, 1, 1.2], [-11.995, 0.6, -8.3, 1, 1, 1], [-11.995, 2.3, 0.2, 1, 1, 0.9], [-19.895, 1.6, -7, 1, 1, 1], [-14.4, 1.5, -7.605, 0, -1, 1.1], [-16.2, 1.4, -0.395, 0, 1, 1.2], [-17.2, 1.7, -7.395, 0, 1, 1], [-15.6, 1.6, 6.795, 0, -1, 1]]) holes(...l);
    free();
  }
}
