// The market stall in the east street. Customers stand on the low x side; the counter is x 22 to 23.8, z -5 to -2 (that is also its collision box).
// Colours of fruit and spices are tints on one pale texture. art.js passes its tools: face, boxy, pillow.
function makeStall({ face, boxy, pillow }) {
  const { mul, lerp, sheet, turned, pole, slab, ball: round } = makeShapes({ face });
  let seed = 91; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, vary = k => 1 - k / 2 + rnd() * k;      // its own dice, so nothing else in the street moves
  const ball = (name, c, r, tint, n = 7, k = 4, tall = 1, turn = rnd() * 6) => round(name, c, r, tint, n, k, tall, turn);
  const same = p => p, TOP = 0.94;

  // --- counter: loose planks on trestles, with a cloth over part of the front ---
  for (let i = 0; i < 6; i++) { const x = 22 + i * 0.301; slab('wood', x, x + 0.292, TOP - 0.045 - rnd() * 0.006, TOP - rnd() * 0.008, -5 + rnd() * 0.05, -2 - rnd() * 0.05, same, vary(0.3)); }
  for (const z of [-4.86, -3.5, -2.14]) { slab('wood', 22.05, 23.75, 0.82, 0.892, z - 0.035, z + 0.035, same, 0.7); for (const x of [22.1, 23.64]) boxy('wood', x, x + 0.07, 0, 0.83, z - 0.035, z + 0.035, { turnGrain: true, tint: 0.75 }); pole('wood', [22.16, 0.14, z + 0.045], [23.66, 0.76, z + 0.045], 0.018, 5, 0.65); }
  for (const x of [22.13, 23.67]) slab('wood', x - 0.02, x + 0.02, 0.2, 0.27, -4.86, -2.14, same, 0.65);
  { const drape = s => sheet('fabric', 26, 5, (i, j) => { const z = lerp(-5.02, -3.42, i / 26), k = j / 5, low = 0.13 + 0.03 * Math.sin(z * 5); return [21.975 - s * 0.004 - (0.008 + k * 0.028) * (1 + Math.sin(z * 21 + Math.sin(z * 4) * 1.5)), lerp(0.93, low, k), z]; }, () => [-s, 0, 0], (i, j) => [i / 26 * 1.6, (1 - j / 5) * 0.82], (p, i, j) => (s > 0 ? 0.92 : 0.5) * (1 - 0.35 * j / 5) * (0.86 + 0.14 * Math.sin(p[2] * 21 + Math.sin(p[2] * 4) * 1.5))); drape(1); drape(-1);
    sheet('fabric', 8, 1, (i, j) => [j ? 22.34 + 0.03 * Math.sin(i * 2.1) : 21.965, 0.944, lerp(-5.02, -3.42, i / 8)], () => [0, 1, 0], (i, j, p) => [p[2], p[0]], () => 0.95); }

  // --- frame and awning: striped cloth that sags between the poles ---
  const F = 22.06, B = 23.73, L = -4.94, R = -2.1, cloth = (x, z) => { const u = (x - F) / (B - F), v = (z - L) / (R - L); return 2.274 + (x - F) * 0.2042 - (x < F ? (F - x) * 0.18 : 0) - (u > 0 && u < 1 && v > 0 && v < 1 ? 0.15 * Math.sin(u * 3.1416) * Math.sin(v * 3.1416) : 0) - (v < 0 ? -v : v > 1 ? v - 1 : 0) * 0.35 + 0.006 * Math.sin(z * 9 + x * 5); };
  for (const z of [L, R]) { pole('wood', [F, TOP - 0.1, z], [F, 2.24, z], 0.034); pole('wood', [B, 0.1, z], [B, 2.58, z], 0.034); pole('wood', [F - 0.12, 2.205, z], [B + 0.08, 2.56, z], 0.024, 6, 0.75); pole('wood', [F, 1.88, z], [F + 0.36, 2.29, z], 0.015, 5, 0.7); for (const [x, y] of [[F, 2.2], [B, 2.54]]) for (let k = 0; k < 3; k++) turned('sack', [x, y - 0.05 + k * 0.022, z], [[0.037, 0], [0.042, 0.009], [0.037, 0.018]], 8, 0.8); }      // rope around the joints
  pole('wood', [F, 2.232, L - 0.16], [F, 2.232, R + 0.16], 0.028); pole('wood', [B, 2.578, L - 0.16], [B, 2.578, R + 0.16], 0.028);
  for (const s of [1, -1]) {
    sheet('awning', 24, 12, (i, j) => { const x = lerp(21.7, 23.86, j / 12), z = lerp(-5.2, -1.8, i / 24); return [x, cloth(x, z) - (s < 0 ? 0.008 : 0), z]; }, () => [0, s, 0], (i, j, p) => [p[2] / 1, p[0]], () => s > 0 ? 1 : 0.62);
    sheet('awning', 48, 3, (i, j) => { const z = lerp(-5.2, -1.8, i / 48), k = j / 3, long = 0.13 + 0.07 * Math.abs(Math.sin(z / 0.28 * 3.1416)); return [21.7 - s * 0.003 - k * 0.018 * Math.sin(z * 6.5), cloth(21.7, z) - 0.002 - long * k, z]; }, () => [-s, 0, 0], (i, j, p) => [p[2], p[1]], (p, i, j) => (s > 0 ? 0.98 : 0.6) * (1 - j * 0.06));
    for (const [x0, z0, w, d] of [[22.7, -3.1, 0.34, 0.42], [22.2, -4.6, 0.24, 0.26]]) sheet('sack', 3, 3, (i, j) => { const x = x0 + w * j / 3, z = z0 + d * i / 3 + j * 0.012; return [x, cloth(x, z) + (s > 0 ? 0.007 : -0.015), z]; }, () => [0, s, 0], (i, j, p) => [p[2], p[0]], () => s > 0 ? 0.85 : 0.5);      // sewn-on patches
  }

  // --- crates tilted towards the customer, filled with fruit ---
  const C = Math.cos(0.26), Z = Math.sin(0.26);
  function tray(z0, colours, r, name = 'fruit', tall = 1) {
    const W = 0.56, D = 0.44, map = ([x, y, z]) => [22.05 + x * C - y * Z, TOP + 0.008 + x * Z + y * C, z0 + z];
    slab('wood', 0, D, 0, 0.014, 0, W, map, 0.6); for (const [y, t] of [[0.012, 0.95], [0.085, 1.05]]) { for (const x of [0, D - 0.012]) slab('wood', x, x + 0.012, y, y + 0.06, 0, W, map, t * vary(0.2)); for (const z of [0, W - 0.012]) slab('wood', 0.012, D - 0.012, y, y + 0.06, z, z + 0.012, map, t * 0.92); } for (const x of [0.012, D - 0.036]) for (const z of [0.012, W - 0.036]) slab('wood', x, x + 0.024, 0.01, 0.15, z, z + 0.024, map, 0.85);
    slab('wood', D - 0.03, D, -0.115, 0, 0.03, W - 0.03, map, 0.5); slab('sack', 0.014, D - 0.014, 0.014, 0.085, 0.014, W - 0.014, map, 0.35);      // the block that props it up, dark filling
    const nx = Math.floor((D - 0.04) / (r * 2.02)), nz = Math.floor((W - 0.04) / (r * 2.02 * tall)), put = (x, y, z) => ball(name, map([x, y, z]), r * vary(0.12), mul(colours[Math.floor(rnd() * colours.length)], vary(0.2)), 7, 4, tall, rnd() * (tall > 1 ? 0.5 : 6) + (tall > 1 ? 1.35 : 0));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put(0.02 + (i + 0.5) * (D - 0.04) / nx, 0.112, 0.02 + (j + 0.5) * (W - 0.04) / nz); for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) if (rnd() < 0.62) put(0.02 + (i + 1) * (D - 0.04) / nx, 0.112 + r * 1.25, 0.02 + (j + 1) * (W - 0.04) / nz);
  }
  tray(-4.93, [[0.95, 0.47, 0.12], [0.9, 0.42, 0.1]], 0.04); tray(-4.33, [[0.72, 0.13, 0.08], [0.78, 0.2, 0.09], [0.66, 0.26, 0.09]], 0.036); tray(-3.73, [[0.26, 0.14, 0.27], [0.2, 0.11, 0.22]], 0.036, 'fruit', 1.75);
  const tag = (x, y, z) => { pole('wood', [x, y - 0.16, z], [x, y + 0.02, z], 0.005, 4); const p = [[x - 0.008, y, z - 0.075], [x - 0.008, y, z + 0.075], [x + 0.022, y + 0.1, z + 0.075], [x + 0.022, y + 0.1, z - 0.075]]; face('priceTag', p, [[0, 0], [1, 0], [1, 1], [0, 1]], 1, [-1, 0.3, 0]); face('sack', p.map(q => [q[0] + 0.004, q[1], q[2]]), [[0, 0], [0.15, 0], [0.15, 0.1], [0, 0.1]], 0.7, [1, -0.3, 0]); }; tag(22.42, 1.27, -4.64); tag(22.42, 1.27, -4.04); tag(22.42, 1.27, -3.44);

  // --- open sacks of spices behind the crates ---
  for (const [x, z, colour] of [[22.98, -4.62, [0.86, 0.55, 0.1]], [23.02, -4.1, [0.6, 0.18, 0.08]], [22.96, -3.58, [0.46, 0.42, 0.18]], [23.46, -4.36, [0.42, 0.28, 0.17]], [23.48, -3.82, [0.8, 0.72, 0.55]]]) { const k = vary(0.12); turned('sack', [x, TOP, z], [[0.17, 0], [0.205, 0.05], [0.2, 0.15], [0.185, 0.21], [0.205, 0.235], [0.2, 0.262], [0.175, 0.262], [0.17, 0.225]].map(([r, h]) => [r * k, h]), 14, j => 0.62 + Math.min(4, j) * 0.1); turned('fruit', [x, TOP, z], [[0.182, 0.215], [0.13, 0.25], [0.07, 0.292], [0, 0.325]].map(([r, h]) => [r * k, h]), 14, j => mul(colour, 0.8 + j * 0.07), (i, j) => [i / 7, j / 3]); }
  pole('metal', [23.0, 1.2, -4.12], [22.9, 1.33, -4.2], 0.008, 5, 1.3);      // scoop handle

  // --- right end: melons, flat bread, tins and a hanging scale ---
  for (const [x, y, z] of [[22.2, 0.115, -2.92], [22.24, 0.115, -2.65], [22.2, 0.115, -2.38], [22.46, 0.115, -2.79], [22.48, 0.115, -2.51], [22.31, 0.3, -2.72]]) ball('melon', [x, TOP + y, z], 0.13 * vary(0.08), [1, 1, 1], 12, 7, 1.12);
  for (let k = 0; k < 9; k++) turned('fruit', [23.02 + rnd() * 0.02, TOP + k * 0.02, -2.42 + rnd() * 0.02], [[0.12, 0.001], [0.142, 0.007], [0.138, 0.015], [0.09, 0.022], [0, 0.02]], 12, j => mul([0.82, 0.64, 0.4], 0.65 + j * 0.09), (i, j) => [i / 6, j / 4]);
  for (const [x, z, t] of [[23.3, -3.1, [1, 0.9, 0.6]], [23.46, -3.1, [0.9, 1, 0.8]], [23.38, -2.95, [1, 0.9, 0.6]], [23.55, -2.93, [1, 0.8, 0.7]]]) for (const lift of x === 23.46 ? [0, 0.17] : [0]) { turned('paint', [x, TOP + lift, z], [[0.07, 0], [0.074, 0.006], [0.07, 0.012], [0.07, 0.15], [0.074, 0.156], [0.07, 0.164]], 12, mul(t, 0.8)); turned('metal', [x, TOP + lift, z], [[0.07, 0.16], [0, 0.16]], 12, 1.2); }
  { const x = 22.12, z = -3.16, y = 1.42; pole('metal', [x, 2.21, z], [x, 2.05, z], 0.005, 4, 0.8); turned('metal', [x, 1.88, z], [[0, 0], [0.06, 0.004], [0.066, 0.02], [0.066, 0.15], [0.05, 0.17], [0, 0.175]], 12, 1.25); face('priceTag', [[x - 0.068, 1.9, z - 0.04], [x - 0.068, 1.9, z + 0.04], [x - 0.068, 2.02, z + 0.04], [x - 0.068, 2.02, z - 0.04]], [[0, 0], [1, 0], [1, 1], [0, 1]], 1, [-1, 0, 0]); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; pole('metal', [x, 1.88, z], [x + Math.cos(a) * 0.14, y + 0.045, z + Math.sin(a) * 0.14], 0.003, 4, 0.8); }
    turned('metal', [x, y, z], [[0, 0], [0.08, 0.006], [0.13, 0.026], [0.15, 0.05]], 14, 0.95, null); turned('metal', [x, y + 0.003, z], [[0.15, 0.047], [0.13, 0.026], [0.08, 0.008], [0, 0.003]], 14, 1.2, null, true); for (const [a, b] of [[0.04, 0.03], [-0.05, 0.02], [0, -0.05]]) ball('fruit', [x + a, y + 0.042, z + b], 0.036, [0.72, 0.16, 0.08]); }
  // strings of dried peppers and garlic from the front beam
  for (const [z, colour, r, tall] of [[-4.72, [0.5, 0.1, 0.07], 0.02, 2.1], [-4.56, [0.86, 0.8, 0.68], 0.028, 1], [-2.34, [0.5, 0.1, 0.07], 0.02, 2.1]]) { const y0 = 2.2; pole('sack', [F, y0, z], [F, 1.7, z], 0.004, 4, 0.7); for (let k = 0; k < 13; k++) { const a = k * 2.4, y = 2.1 - k * 0.032; ball('fruit', [F + Math.cos(a) * 0.028, y, z + Math.sin(a) * 0.028], r, mul(colour, vary(0.3)), 6, 3, tall, a); } }

  // --- below the counter, where the cloth ends: a basket of onions, an empty crate, full sacks ---
  { const x = 22.42, z = -3.02; turned('basket', [x, 0, z], [[0.18, 0], [0.225, 0.1], [0.25, 0.25], [0.262, 0.255], [0.262, 0.285], [0.24, 0.285], [0.235, 0.22]], 16, j => 0.6 + Math.min(j, 4) * 0.1, (i, j) => [i / 16 * 1.5, j * 0.1]); turned('sack', [x, 0, z], [[0.236, 0.225], [0, 0.23]], 12, 0.3); for (let k = 0; k < 15; k++) { const a = k * 2.4, d = 0.052 * Math.sqrt(k); ball('fruit', [x + Math.cos(a) * d, 0.29 - d * 0.18 + (k < 4 ? 0.02 : 0), z + Math.sin(a) * d], 0.045, mul([0.68, 0.4, 0.22], vary(0.3))); } }
  { const y = 0.004, at = ([a, b, c]) => [22.3 + a, y + b, -2.64 + c]; for (const b of [0.01, 0.12, 0.23]) { for (const a of [0, 0.36]) slab('wood', a, a + 0.014, b, b + 0.085, 0, 0.42, at, vary(0.3)); for (const c of [0, 0.406]) slab('wood', 0.014, 0.36, b, b + 0.085, c, c + 0.014, at, vary(0.3)); } slab('wood', 0, 0.37, 0, 0.012, 0, 0.42, at, 0.6); for (const a of [0.014, 0.33]) for (const c of [0.014, 0.376]) slab('wood', a, a + 0.03, 0, 0.315, c, c + 0.03, at, 0.75); }
  pillow('sack', 22.95, 23.5, 0, 0.36, -3.3, -2.75, 0.85); pillow('sack', 22.92, 23.45, 0, 0.32, -2.66, -2.24, 0.75);
}
