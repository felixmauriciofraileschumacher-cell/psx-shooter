// The parked cars and the delivery van. Bodies are curved sheets with real wheel arches, recessed windows and panel gaps.
// art.js places them and passes its tools: face (draws one surface), world (moves a point to its place), way (turns a direction), boxy.
function makeVehicles({ face, world, way, boxy }) {
  const lerp = (a, b, k) => a + (b - a) * k, line = (list, v) => { let i = 0; while (i < list.length - 2 && v > list[i + 1][0]) i++; const [a, b] = [list[i], list[i + 1]]; return lerp(a[1], b[1], Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])))); };
  const less = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let top = 1.45; const dust = y => { const k = 0.5 + 0.5 * Math.min(1, Math.max(0, y / top)) ** 0.7; return [k, k * (0.95 + 0.05 * k), k * (0.86 + 0.14 * k)]; };      // darker and browner towards the ground
  // one flat surface. fit: the picture fills it exactly
  const flat = (name, p, out, fit, shade) => { const a = p[0], u = unit(less(p[1], a)), n = cross(u, less(p[p.length - 1], a)), v = unit(cross(n, u)); face(name, p.map(world), fit ? [[0, 0], [1, 0], [1, 1], [0, 1]] : p.map(q => [dot(less(q, a), u), dot(less(q, a), v)]), p.map(q => shade ?? dust(q[1])), way(out)); };
  // a curved sheet: at(i, j) gives the points, out(p) roughly which way it faces, name can differ per tile
  function sheet(name, nu, nv, at, out, shade) {
    const P = [], N = []; for (let i = 0; i <= nu; i++) { P.push([]); N.push([]); for (let j = 0; j <= nv; j++) { P[i].push(at(i, j)); N[i].push([0, 0, 0]); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], [a, b, c, d] = q.map(([x, y]) => P[x][y]); let n = cross(less(c, a), less(d, b)); if (dot(n, out(a)) < 0) n = n.map(v => -v); for (const [x, y] of q) N[x][y] = N[x][y].map((v, k) => v + n[k]); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p = q.map(([x, y]) => P[x][y]); if (Math.hypot(...less(p[0], p[2])) < 1e-4) continue; const o = out(p[0]), side = Math.abs(o[2]) > 0.5; face(typeof name === 'function' ? name(i, j) : name, p.map(world), p.map(([x, y, z]) => side ? [x, y] : Math.abs(o[0]) > 0.5 ? [z, y] : [x, z]), p.map(w => shade ?? dust(w[1])), way(o), q.map(([x, y]) => way(unit(N[x][y])))); }
  }
  // a round shape around the axle: ring = [radius, how far out], k = which side of the car
  const turned = (name, [x, y, z], rings, k, n = 20, shade = 1) => sheet(name, n, rings.length - 1, (i, j) => { const a = i / n * 6.28319, [r, d] = rings[j]; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + k * d]; }, () => [0, 0, k], shade);
  // a thin line that follows a surface: points, the direction of its width, half its width, how far it lies above the surface
  const seam = (name, pts, w, half, off, out, shade = 0.55) => { for (let i = 0; i < pts.length - 1; i++) { const m = (p, s) => p.map((v, k) => v + w[k] * half * s + out[k] * off); flat(name, [m(pts[i], -1), m(pts[i + 1], -1), m(pts[i + 1], 1), m(pts[i], 1)], out, false, shade); } };
  // a window: glass lying a little deeper than the metal around it, with a rubber edge
  function pane(p, out, deep = 0.014) {
    const q = p.map(v => v.map((w, k) => w - out[k] * deep)), c = p.reduce((a, v) => a.map((w, k) => w + v[k] / 4), [0, 0, 0]); p.forEach((a, i) => { const j = (i + 1) % 4, m = a.map((v, k) => (v + p[j][k]) / 2); flat('rubber', [a, p[j], q[j], q[i]], less(c, m), false, 0.7); }); flat('glass', q, out, true, 1);
    const lip = p.map(v => v.map((w, k) => w + out[k] * 0.003)), wide = lip.map(v => v.map((w, k) => { const d = w - c[k]; return w + Math.sign(d) * Math.min(0.012, Math.abs(d)) * (Math.abs(out[k]) > 0.6 ? 0 : 1); })); lip.forEach((a, i) => { const j = (i + 1) % 4; flat('rubber', [a, lip[j], wide[j], wide[i]], out, false, 0.8); });
  }
  const around = (outer, inner, name, out) => outer.forEach((a, i) => { const j = (i + 1) % 4; flat(name, [a, outer[j], inner[j], inner[i]], out); });      // the metal frame between two four-cornered outlines
  function wheel(x, y, z, k, R) {
    const s = R / 0.3; turned('rubber', [x, y, z], [[0.2, -0.004], [0.225, 0.01], [0.27, 0.012], [0.29, 0], [0.3, -0.022], [0.3, -0.16], [0.285, -0.18], [0.12, -0.18]].map(([r, d]) => [r * s, d * s]), k, 20, 0.95);
    turned('metal', [x, y, z], [[0.2, -0.004], [0.192, -0.004], [0.182, -0.03], [0.12, -0.036], [0.075, -0.016], [0.06, -0.012], [0.052, 0.006], [0, 0.01]].map(([r, d]) => [r * s, d * s]), k, 20, 1.25);
    for (let i = 0; i < 10; i++) { const a = i * 0.62832, at = (r, b, d) => [x + Math.cos(a + b) * r * s, y + Math.sin(a + b) * r * s, z + k * d * s]; flat('gun', [at(0.135, -0.13, -0.029), at(0.135, 0.13, -0.029), at(0.17, 0.12, -0.026), at(0.17, -0.12, -0.026)], [0, 0, k], false, 0.3); if (i % 2) flat('gun', [at(0.085, -0.09, -0.012), at(0.085, 0.09, -0.012), at(0.1, 0.08, -0.018), at(0.1, -0.08, -0.018)], [0, 0, k], false, 1.3); }      // cooling holes and nuts
  }
  // side panel with wheel arches. B: { xs, wheels: [x], wheelY, arch, sill, belt, half }. z = half(x, y) from the middle line zc
  function flank(B, name, k) {
    const inArch = x => B.wheels.find(w => Math.abs(x - w) < B.arch - 1e-6), low = x => { const w = inArch(x); return w === undefined ? line(B.sill, x) : Math.max(line(B.sill, x), B.wheelY + Math.sqrt(B.arch ** 2 - (x - w) ** 2)); };
    const xs = [...new Set([...B.xs, ...B.wheels.flatMap(w => Array.from({ length: 13 }, (_, i) => +(w - Math.cos(i / 12 * Math.PI) * B.arch).toFixed(4)))])].sort((a, b) => a - b), rows = [0, 0.1, 0.25, 0.42, 0.58, 0.72, 0.86, 1], P = (x, y) => [x, y, B.zc + k * B.half(x, y)];
    sheet((i) => name((xs[i] + xs[i + 1]) / 2), xs.length - 1, rows.length - 1, (i, j) => { const x = xs[i], a = low(x); return P(x, lerp(a, line(B.belt, x), rows[j])); }, () => [0, 0, k]);
    for (const w of B.wheels) {      // the lip of the arch, the dark tunnel behind it and its back wall
      const arc = xs.filter(x => Math.abs(x - w) <= B.arch + 1e-6).map(x => [x, low(x)]), deep = B.half(w, 0.5) - 0.3;
      for (let i = 0; i < arc.length - 1; i++) { const [a, b] = [arc[i], arc[i + 1]], o = [w - (a[0] + b[0]) / 2, B.wheelY - (a[1] + b[1]) / 2, 0], g = q => { const l = Math.hypot(q[0] - w, q[1] - B.wheelY); return [w + (q[0] - w) * (l + 0.022) / l, B.wheelY + (q[1] - B.wheelY) * (l + 0.022) / l]; }, e = q => { const p = P(...q); return [p[0], p[1], p[2] + k * 0.01]; };
        flat('rubber', [P(...a), P(...b), [b[0], b[1], B.zc + k * deep], [a[0], a[1], B.zc + k * deep]], o, false, 0.45); flat('gun', [e(a), e(b), e(g(b)), e(g(a))], [0, 0, k], false, 0.9); flat('rubber', [[w, B.wheelY, B.zc + k * deep], [a[0], a[1], B.zc + k * deep], [b[0], b[1], B.zc + k * deep]], [0, 0, k], false, 0.35); }
      wheel(w, B.wheelY, B.zc + k * (B.half(w, 0.45) - 0.035), k, B.wheelY);
    }
    return P;
  }
  const mirror = (x, y, z, k, h) => { boxy('gun', x, x + 0.05, y, y + h, Math.min(z, z + k * 0.15), Math.max(z, z + k * 0.15)); flat('glass', [[x + 0.053, y + 0.015, z + k * 0.02], [x + 0.053, y + 0.015, z + k * 0.135], [x + 0.053, y + h - 0.015, z + k * 0.135], [x + 0.053, y + h - 0.015, z + k * 0.02]], [1, 0, 0], true, 1.5); };
  const plate = (x, y, z, k) => { boxy('gun', Math.min(x, x + k * 0.012), Math.max(x, x + k * 0.012), y, y + 0.12, z - 0.24, z + 0.24, { tint: 0.8 }); const X = x + k * 0.015; flat('plate', [[X, y + 0.01, z + k * -0.225], [X, y + 0.01, z + k * 0.225], [X, y + 0.11, z + k * 0.225], [X, y + 0.11, z + k * -0.225]].map((p, i, l) => k > 0 ? l[[1, 0, 3, 2][i]] : l[[1, 0, 3, 2][i]]), [k, 0, 0], true, 1); };
  const picture = (name, x, k, y0, y1, z0, z1) => { flat(name, [[x, y0, k > 0 ? z1 : z0], [x, y0, k > 0 ? z0 : z1], [x, y1, k > 0 ? z0 : z1], [x, y1, k > 0 ? z1 : z0]], [k, 0, 0], true, 1.1); };

  // --- a saloon from the eighties: front at x 8, back at 12.2, middle line z 10.5. ends: colour of the wings, bonnet and boot, doors: the rest ---
  function car({ ends, doors, taxi }) {
    top = 1.45; const zc = 10.5, corner = x => x < 8.28 ? 0.075 * ((8.28 - x) / 0.28) ** 2 : x > 11.9 ? 0.07 * ((x - 11.9) / 0.3) ** 2 : 0, shape = [[0.26, -0.055], [0.4, -0.018], [0.52, -0.004], [0.63, 0], [0.655, -0.012], [0.76, -0.022], [0.86, -0.036], [0.93, -0.056]];
    const belt = [[8, 0.73], [8.05, 0.765], [8.14, 0.79], [8.6, 0.845], [9.2, 0.895], [11.42, 0.92], [11.8, 0.905], [12.1, 0.875], [12.17, 0.85], [12.2, 0.81]];
    const B = { zc, wheels: [8.84, 11.36], wheelY: 0.3, arch: 0.365, sill: [[8, 0.4], [8.3, 0.3], [8.6, 0.27], [11.7, 0.27], [11.95, 0.32], [12.2, 0.42]], belt, half: (x, y) => 0.9 - corner(x) + line(shape, y), xs: [8, 8.03, 8.08, 8.16, 8.28, 9.38, 9.7, 10.02, 10.26, 10.6, 11.9, 12.02, 12.1, 12.16, 12.2] }, edge = x => B.half(x, line(belt, x));
    const colour = x => x < 9.38 || x > 10.98 ? ends : doors;
    for (const k of [-1, 1]) {
      const P = flank(B, colour, k), ys = [0.3, 0.42, 0.52, 0.63, 0.655, 0.76, 0.88], o = [0, 0, k];
      for (const [x, y0] of [[9.38, 0.32], [10.26, 0.32], [10.99, 0.52]]) seam('rubber', ys.filter(y => y >= y0).map(y => P(x, y)), [1, 0, 0], 0.004, 0.002, o); seam('rubber', [9.38, 9.8, 10.26, 10.6, 10.98].map(x => P(x, 0.32)), [0, 1, 0], 0.004, 0.003, o);
      seam('rubber', [9.4, 9.8, 10.24].map(x => P(x, 0.52)), [0, 1, 0], 0.016, 0.009, o, 0.9); seam('rubber', [10.28, 10.6, 10.9].map(x => P(x, 0.52)), [0, 1, 0], 0.016, 0.009, o, 0.9);      // rubbing strips
      for (const x of [10.06, 10.8]) { const z = P(x, 0.78)[2]; boxy('metal', x, x + 0.15, 0.765, 0.79, Math.min(z, z + k * 0.024), Math.max(z, z + k * 0.024), { tint: 1.4 }); flat('gun', [[x + 0.02, 0.74, z + k * 0.004], [x + 0.13, 0.74, z + k * 0.004], [x + 0.13, 0.765, z + k * 0.004], [x + 0.02, 0.765, z + k * 0.004]], o, false, 0.5); }
      if (k > 0) { const z = P(11.82, 0.72)[2] + 0.002; for (const [a, b] of [[[11.76, 0.67], [11.88, 0.67]], [[11.88, 0.67], [11.88, 0.79]], [[11.88, 0.79], [11.76, 0.79]], [[11.76, 0.79], [11.76, 0.67]]]) seam('rubber', [[...a, z], [...b, z]], a[0] === b[0] ? [1, 0, 0] : [0, 1, 0], 0.003, 0.004, o); }      // fuel flap
      // cabin side: four pieces of metal around two windows
      const S = (x, y) => [x, y, zc + k * (0.8 - (y - 0.9) * 0.28)], O = unit([0, 0.28, k]); sheet(doors, 6, 1, (i, j) => { const x = lerp(9.2, 11.42, i / 6), y = line(belt, x); return j ? S(x, y + 0.012) : [x, y, zc + k * edge(x)]; }, () => [0, 1, 0]);
      const f = [[9.35, 0.955], [10.21, 0.955], [10.21, 1.355], [9.91, 1.355]], r = [[10.31, 0.955], [11.2, 0.955], [10.87, 1.36], [10.31, 1.355]], put = (l, name = doors) => flat(name, l.map(q => S(...q)), O);
      put([[9.2, 0.907], f[0], f[3], [9.9, 1.4]]); put([[9.2, 0.907], [10.26, 0.919], f[1], f[0]]); put([[10.26, 0.919], [11.42, 0.932], r[1], r[0]]); put([[9.9, 1.4], [10.41, 1.41], f[2], f[3]]); put([[10.41, 1.41], [10.92, 1.42], r[2], r[3]]); put([[11.42, 0.932], r[1], r[2], [10.92, 1.42]]); put([[10.26, 0.919], r[0], f[1]]); put([f[1], r[0], r[3], f[2]], 'gun'); put([f[2], r[3], [10.41, 1.41]]);
      pane(f.map(q => S(...q)), O); pane(r.map(q => S(...q)), O); seam('gun', [[9.46, 0.957], [9.46, 1.03]].map(q => S(...q)), [1, 0, 0], 0.006, 0.004, O); mirror(9.4, 0.94, zc + k * 0.8, k, 0.1);
      seam('metal', [[9.88, 1.402], [10.41, 1.412], [10.94, 1.422]].map(q => S(...q)), [0, 1, 0], 0.008, 0.012, O, 1.2);      // rain gutter
      // hub of the bumper around the corner
      boxy('metal', 7.98, 8.34, 0.385, 0.475, zc + k * 0.868 - 0.03, zc + k * 0.868 + 0.03, { tint: 1.1 }); boxy('metal', 11.86, 12.22, 0.385, 0.475, zc + k * 0.868 - 0.03, zc + k * 0.868 + 0.03, { tint: 1.1 }); boxy('paintOrange', 8.14, 8.24, 0.6, 0.65, zc + k * 0.875 - 0.012, zc + k * 0.875 + 0.012, { tint: 1.2 });
    }
    // bonnet and boot lid, slightly domed, with a gap along each side
    const ts = [-1, -0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88, 1], lid = (list, dome) => { const Y = (x, t) => line(belt, x) + dome * (1 - t ** 4) * Math.min(1, Math.min(x - 8, 12.2 - x) / 0.15) + (dome > 0.02 && Math.abs(Math.abs(t) - 0.6) < 0.01 ? 0.006 : 0), P = (x, t) => [x, Y(x, t), zc + t * edge(x)];
      sheet(ends, list.length - 1, ts.length - 1, (i, j) => P(list[i], ts[j]), () => [0, 1, 0]); return P; };
    const hood = lid([8, 8.03, 8.08, 8.16, 8.4, 8.7, 8.95, 9.2], 0.028), boot = lid([11.42, 11.6, 11.8, 11.95, 12.1, 12.17, 12.2], 0.018), up = [0, 1, 0];
    for (const t of [-0.88, 0.88]) { seam('rubber', [8.08, 8.16, 8.4, 8.7, 8.95, 9.14].map(x => hood(x, t)), [0, 0, 1], 0.004, 0.003, up); seam('rubber', [11.5, 11.6, 11.8, 11.95, 12.1].map(x => boot(x, t)), [0, 0, 1], 0.004, 0.003, up); }
    seam('rubber', [-0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88].map(t => hood(8.08, t)), [1, 0, 0], 0.004, 0.003, up); seam('rubber', [-0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88].map(t => boot(11.5, t)), [1, 0, 0], 0.004, 0.003, up);
    seam('gun', [-0.7, -0.3, 0.3, 0.7].map(t => hood(9.13, t)), [1, 0, 0], 0.025, 0.004, up, 0.6);      // air intake below the windscreen
    // windscreen, rear window and roof
    for (const [x0, y0, h0, x1, y1, h1, k] of [[9.2, 0.907, 0.798, 9.9, 1.4, 0.66, -1], [11.42, 0.932, 0.791, 10.92, 1.42, 0.654, 1]]) {
      const G = (s, t) => [lerp(x0, x1, t), lerp(y0, y1, t), zc + s * lerp(h0, h1, t)], O = unit([k * (y1 - y0), Math.abs(x1 - x0), 0]), outer = [G(-1, 0), G(1, 0), G(1, 1), G(-1, 1)], inner = [G(-0.92, 0.07), G(0.92, 0.07), G(0.91, 0.92), G(-0.91, 0.92)]; around(outer, inner, doors, O); pane(inner, O);
      if (k < 0) for (const s of [-0.62, 0.12]) { const a = G(s, 0.05), b = G(s + 0.5, 0.17), w = unit(cross(O, less(b, a))); seam('gun', [a, b], w, 0.007, 0.012, O, 0.7); seam('gun', [G(s - 0.05, 0.02), G(s + 0.18, 0.09)], w, 0.011, 0.01, O, 0.9); } else for (let i = 1; i < 6; i++) seam('gun', [G(-0.84, 0.07 + i * 0.13), G(0.84, 0.07 + i * 0.13)], unit([x1 - x0, y1 - y0, 0]), 0.002, -0.011, O, 1.4);      // wipers, heating wires
    }
    sheet(doors, 6, 8, (i, j) => { const u = i / 6, t = ts[j]; return [lerp(9.9, 10.92, u), lerp(1.4, 1.42, u) + 0.045 * (1 - t ** 4) * (1 - (2 * u - 1) ** 4), zc + t * lerp(0.66, 0.654, u)]; }, () => up);
    if (taxi) { boxy('gun', 10.2, 10.38, 1.45, 1.475, zc - 0.24, zc + 0.24); boxy('gun', 10.23, 10.35, 1.475, 1.6, zc - 0.2, zc + 0.2); for (const [x, k] of [[10.227, -1], [10.353, 1]]) picture('taxiSign', x, k, 1.48, 1.595, zc - 0.195, zc + 0.195); }
    // front: grille, headlights, indicators, bumper, number plate
    for (const [x, k, h] of [[8, -1, 0.73], [12.2, 1, 0.81]]) sheet(ends, 4, 3, (i, j) => { const y = lerp(k < 0 ? 0.4 : 0.42, h, j / 3); return [x, y, zc + (i / 2 - 1) * B.half(x, y)]; }, () => [k, 0, 0]);
    boxy('gun', 7.984, 8.004, 0.53, 0.7, zc - 0.5, zc + 0.5, { tint: 0.7 }); picture('carGrille', 7.982, -1, 0.54, 0.69, zc - 0.48, zc + 0.48); for (const y of [0.525, 0.695]) boxy('metal', 7.974, 8, y, y + 0.012, zc - 0.5, zc + 0.5, { tint: 1.5 }); boxy('metal', 7.968, 7.985, 0.59, 0.64, zc - 0.05, zc + 0.05, { tint: 1.6 });
    for (const k of [-1, 1]) { const a = zc + k * 0.515, b = zc + k * 0.8, lo = Math.min(a, b), hi = Math.max(a, b); boxy('metal', 7.97, 8.004, 0.525, 0.705, lo, hi, { tint: 1.3 }); picture('carLamp', 7.967, -1, 0.54, 0.69, lo + 0.015, hi - 0.015); boxy('paintOrange', 7.955, 7.99, 0.395, 0.445, lo + 0.05, hi - 0.05, { tint: 1.25 });
      boxy('metal', 12.196, 12.226, 0.555, 0.735, lo - 0.05, hi, { tint: 1.1 }); picture('tailLamp', 12.229, 1, 0.565, 0.725, lo - 0.04, hi - 0.01); for (const x of [7.935, 12.225]) boxy('rubber', x, x + 0.04, 0.37, 0.5, zc + k * 0.42 - 0.03, zc + k * 0.42 + 0.03); }
    for (const [a, b] of [[7.95, 8.04], [12.16, 12.25]]) { boxy('metal', a, b, 0.385, 0.475, zc - 0.87, zc + 0.87, { tint: 1.1 }); boxy('rubber', a - 0.006, b + 0.006, 0.418, 0.442, zc - 0.86, zc + 0.86); } plate(7.944, 0.37, zc, -1); plate(12.2, 0.6, zc, 1); boxy('metal', 12.198, 12.215, 0.75, 0.775, zc - 0.03, zc + 0.03, { tint: 1.4 });
    flat('rubber', [[8, 0.29, 9.68], [12.2, 0.29, 9.68], [12.2, 0.29, 11.32], [8, 0.29, 11.32]], [0, -1, 0], false, 0.4); boxy('metal', 11.9, 12.24, 0.27, 0.31, zc + 0.5, zc + 0.54, { tint: 0.6 }); boxy('gun', 9.12, 9.126, 0.9, 1.45, zc - 0.7, zc - 0.694);      // floor, exhaust, aerial
  }

  // --- the delivery van: front at x -2.3, back at 2.3, middle line z 0 ---
  function van() {
    top = 2.3; const X0 = -2.28, X1 = 2.28, corner = x => x < -2.05 ? 0.07 * ((-2.05 - x) / 0.23) ** 2 : x > 2.12 ? 0.05 * ((x - 2.12) / 0.16) ** 2 : 0, shape = [[0.34, -0.04], [0.5, -0.008], [0.75, 0], [0.8, -0.012], [1.35, -0.018]], belt = [[X0, 1.03], [-2.24, 1.07], [-2.1, 1.14], [-1.65, 1.35], [X1, 1.35]], up = [0, 1, 0];
    const B = { zc: 0, wheels: [-1.5, 1.45], wheelY: 0.34, arch: 0.415, sill: [[X0, 0.44], [-2, 0.36], [2, 0.36], [X1, 0.44]], belt, half: (x, y) => 0.985 - corner(x) + line(shape, y), xs: [X0, -2.26, -2.2, -2.12, -2.05, -1.65, -0.85, -0.42, 0, 0.4, 0.75, 2.12, 2.18, 2.24, X1] }, wall = (x, y) => B.half(x, 1.35) - (y - 1.35) * 0.11, roofY = 2.2;
    for (const k of [-1, 1]) {
      const P = flank(B, () => 'paint', k), o = [0, 0, k], S = (x, y) => [x, y, k * wall(x, y)], O = unit([0, 0.11, k]), put = l => flat('paint', l.map(q => S(...q)), O), f = [[-1.45, 1.42], [-0.52, 1.42], [-0.52, 2.02], [-1.02, 2.02]], tall = [[-1.65, 1.35], [-0.42, 1.35], [-0.42, roofY], [-1, roofY]];
      around(tall.map(q => S(...q)), f.map(q => S(...q)), 'paint', O); pane(f.map(q => S(...q)), O); seam('gun', [[-1.2, 1.42], [-1.2, 1.8]].map(q => S(...q)), [1, 0, 0], 0.008, 0.004, O);
      const xs = [-0.42, 0, 0.4, 0.75, 1.2, 1.7, 2.12, 2.18, 2.24, X1], ys = [1.35, 1.6, 1.9, roofY]; sheet('paint', xs.length - 1, 3, (i, j) => S(xs[i], ys[j]), () => o);
      const low = [0.42, 0.5, 0.75, 0.8, 1.1, 1.35], down = (x, y0 = 0.42) => seam('rubber', [...low.filter(y => y >= y0).map(y => P(x, y)), S(x, 1.75), S(x, 2.15)], [1, 0, 0], 0.005, 0.003, o); down(-0.42); down(0.78); seam('rubber', [-1.07, -0.75, -0.42].map(x => P(x, 0.42)), [0, 1, 0], 0.005, 0.003, o);
      seam('metal', [-0.4, 0, 0.75, 1.2, 2.12].map(x => P(x, 1.3)), [0, 1, 0], 0.018, 0.012, o, 1); seam('paintOrange', [-2.05, -1.65, -0.85, -0.42, 0, 0.4, 0.75, 2.12].map(x => P(x, 1)), [0, 1, 0], 0.055, 0.004, o, 0.85);      // rail of the sliding door, a painted stripe
      const rib = (a, b) => { for (const y of [1.48, 2.06]) seam('paint', [S(a, y), S(b, y)], up, 0.012, 0.008, O, 1.1); for (const x of [a, b]) seam('paint', [S(x, 1.48), S(x, 2.06)], [1, 0, 0], 0.012, 0.008, O, 1.05); for (const y of [1.46, 2.04]) seam('rubber', [S(a, y), S(b, y)], up, 0.005, 0.006, O, 1.2); }; rib(-0.28, 0.64); rib(0.92, 2.04);      // pressed panels
      for (const x of [-0.66, -0.36]) { const z = P(x, 1.15)[2]; boxy('metal', x, x + 0.15, 1.14, 1.17, Math.min(z, z + k * 0.03), Math.max(z, z + k * 0.03), { tint: 1.3 }); } mirror(-1.42, 1.42, k * 0.99, k, 0.24);
      for (const x of [-1.02, 1.93]) boxy('rubber', x, x + 0.015, 0.12, 0.42, k * 0.86 - 0.12, k * 0.86 + 0.12); boxy('rubber', -1.0, 0.95, 0.33, 0.39, k * 0.95 - 0.02, k * 0.95 + 0.02);      // mud flaps, sill
      seam('metal', [-1, 0, 1, X1].map(x => S(x, 2.19)), up, 0.012, 0.014, O, 1.1);
    }
    const ts = [-1, -0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9, 1], hx = [X0, -2.26, -2.2, -2.12, -2.05, -1.85, -1.65], hood = (x, t) => [x, line(belt, x) + 0.03 * (1 - t ** 4) * Math.min(1, (x - X0) / 0.15) * Math.min(1, (-1.65 - x) / 0.1 + 0.2), t * B.half(x, line(belt, x))]; sheet('paint', hx.length - 1, 8, (i, j) => hood(hx[i], ts[j]), () => [-0.4, 1, 0]);
    for (const t of [-0.9, 0.9]) seam('rubber', [-2.2, -2.12, -2.05, -1.85, -1.72].map(x => hood(x, t)), [0, 0, 1], 0.005, 0.004, up); seam('gun', [-0.7, 0, 0.7].map(t => hood(-1.74, t)), [1, 0.4, 0], 0.03, 0.006, unit([-0.4, 1, 0]), 0.6);
    { const h0 = wall(-1.65, 1.35), h1 = wall(-1, roofY), G = (s, t) => [lerp(-1.65, -1, t), lerp(1.35, roofY, t), s * lerp(h0, h1, t)], O = unit([-0.85, 0.65, 0]), outer = [G(-1, 0), G(1, 0), G(1, 1), G(-1, 1)], inner = [G(-0.92, 0.07), G(0.92, 0.07), G(0.91, 0.84), G(-0.91, 0.84)]; around(outer, inner, 'paint', O); pane(inner, O, 0.018); for (const s of [-0.7, 0.05]) { const a = G(s, 0.05), b = G(s + 0.55, 0.16); seam('gun', [a, b], unit(cross(O, less(b, a))), 0.009, 0.014, O, 0.7); } }
    sheet('paint', 7, 8, (i, j) => { const x = lerp(-1, X1, i / 7), t = ts[j]; return [x, roofY + 0.075 * (1 - t ** 4) * (i === 0 ? 0 : i === 7 ? 0.6 : 1), t * wall(x, roofY)]; }, () => up);
    // front
    sheet('paint', 4, 3, (i, j) => { const y = lerp(0.44, 1.03, j / 3); return [X0, y, (i / 2 - 1) * B.half(X0, y)]; }, () => [-1, 0, 0]); boxy('gun', -2.296, -2.276, 0.66, 0.9, -0.5, 0.5, { tint: 0.7 }); picture('carGrille', -2.299, -1, 0.67, 0.89, -0.48, 0.48); boxy('metal', -2.31, -2.29, 0.74, 0.82, -0.07, 0.07, { tint: 1.5 });
    const disc = (name, x, y, z, rings, k) => sheet(name, 18, rings.length - 1, (i, j) => { const a = i / 18 * 6.28319, [r, d] = rings[j]; return [x + k * d, y + Math.sin(a) * r, z + Math.cos(a) * r]; }, () => [k, 0, 0], 1.3);
    for (const k of [-1, 1]) { disc('metal', X0, 0.78, k * 0.68, [[0.125, 0], [0.12, 0.022], [0.1, 0.026], [0.095, 0.012]], -1); picture('carLamp', X0 - 0.013, -1, 0.7, 0.86, k * 0.68 - 0.08, k * 0.68 + 0.08); boxy('paintOrange', X0 - 0.02, X0 + 0.01, 0.57, 0.63, k * 0.68 - 0.09, k * 0.68 + 0.09, { tint: 1.25 }); boxy('metal', -2.36, -1.95, 0.4, 0.53, k * 0.95 - 0.035, k * 0.95 + 0.035, { tint: 1 }); }
    boxy('metal', -2.38, -2.27, 0.4, 0.53, -0.95, 0.95); plate(-2.385, 0.4, 0, -1);
    // back: two doors with windows, hinges, a handle, lights and a step
    const R = (s, y) => [X1, y, s * (y > 1.35 ? wall(X1, y) : B.half(X1, y))], back = [1, 0, 0]; sheet('paint', 4, 3, (i, j) => R(i / 2 - 1, [0.44, 0.7, 1.05, 1.35][j]), () => back);
    for (const k of [-1, 1]) { const outer = [R(0, 1.35), R(k, 1.35), R(k, roofY), R(0, roofY)], inner = [[X1, 1.47, k * 0.13], [X1, 1.47, k * 0.76], [X1, 1.98, k * 0.74], [X1, 1.98, k * 0.13]]; around(outer, inner, 'paint', back); pane(inner, back);
      for (const y of [0.62, 1.2, 1.9]) boxy('metal', 2.275, 2.3, y, y + 0.09, k * 0.85 - 0.03, k * 0.85 + 0.03, { tint: 0.9 }); seam('rubber', [[X1, 0.5, k * 0.88], [X1, 1.35, k * 0.88], [X1, 2.15, k * 0.84]], [0, 0, 1], 0.005, 0.003, back); boxy('metal', 2.27, 2.3, 0.78, 1.1, k * 0.9 - 0.045, k * 0.9 + 0.045, { tint: 1.1 }); picture('tailLamp', 2.303, 1, 0.8, 1.08, k * 0.9 - 0.035, k * 0.9 + 0.035); }
    flat('paint', [R(-1, roofY), R(1, roofY), [X1, roofY + 0.045, 0.5], [X1, roofY + 0.045, -0.5]], back); seam('rubber', [[X1, 0.5, 0], [X1, 2.18, 0]], [0, 0, 1], 0.007, 0.003, back); boxy('metal', 2.28, 2.32, 1.12, 1.15, -0.02, 0.2, { tint: 1.4 }); boxy('metal', 2.26, 2.38, 0.38, 0.48, -0.97, 0.97); boxy('rubber', 2.27, 2.375, 0.478, 0.488, -0.6, 0.6); plate(2.285, 0.62, -0.42, 1);
    flat('rubber', [[X0, 0.38, -0.92], [X1, 0.38, -0.92], [X1, 0.38, 0.92], [X0, 0.38, 0.92]], [0, -1, 0], false, 0.4); boxy('metal', 1.7, 2.3, 0.28, 0.33, 0.4, 0.45, { tint: 0.6 });
    // roof rack
    for (const z of [-0.74, 0.74]) { boxy('metal', -0.7, 2.05, 2.37, 2.395, z - 0.013, z + 0.013); for (const x of [-0.65, 0.65, 1.95]) boxy('metal', x, x + 0.026, 2.22, 2.375, z - 0.013, z + 0.013); } for (const x of [-0.65, 0, 0.65, 1.3, 1.95]) boxy('metal', x, x + 0.026, 2.345, 2.37, -0.74, 0.74, { tint: 0.9 });
  }
  return { car, van };
}
