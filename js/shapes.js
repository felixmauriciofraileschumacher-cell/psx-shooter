// Round and curved shapes for the props in stall.js and machines.js. Points go through world(), directions through way(), so props can be placed and turned.
function makeShapes({ face, world = p => p, way = d => d }) {
  const less = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, mul = (c, k) => c.map(v => v * k), lerp = (a, b, k) => a + (b - a) * k, FULL = 6.28319;
  // a curved surface: at(i, j) gives the points, out(p) roughly which way it faces, uv(i, j, p), shade(p, i, j)
  function sheet(name, nu, nv, at, out, uv, shade) {
    const P = [], N = []; for (let i = 0; i <= nu; i++) { P.push([]); N.push([]); for (let j = 0; j <= nv; j++) { P[i].push(at(i, j)); N[i].push([0, 0, 0]); } }
    const tiles = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], [a, b, c, d] = q.map(([x, y]) => P[x][y]), o = out(a.map((v, k) => (v + b[k] + c[k] + d[k]) / 4)); let n = cross(less(c, a), less(d, b)); if (dot(n, o) < 0) n = n.map(v => -v); for (const [x, y] of q) N[x][y] = N[x][y].map((v, k) => v + n[k]); tiles.push([q, n]); }
    for (const [q, n] of tiles) face(name, q.map(([x, y]) => world(P[x][y])), q.map(([x, y]) => uv(x, y, P[x][y])), q.map(([x, y]) => shade(P[x][y], x, y)), way(n), q.map(([x, y]) => way(unit(N[x][y]))));
  }
  // round things. rings: [radius, distance along the axis]; axis: 0 x, 1 y, 2 z; tint: a number, a colour or tint(ring, step). o.inside: seen from within, like a bowl; o.bump(angle, ring) changes the radius
  function turned(name, c, rings, n, tint, uv, inside, axis = 1, bump) {
    const [u, v] = [[1, 2], [0, 2], [0, 1]][axis], end = rings[rings.length - 1][1] < rings[0][1] ? -0.01 : 0.01;
    sheet(name, n, rings.length - 1, (i, j) => { const a = (i % n) / n * FULL, r = rings[j][0] * (bump ? 1 + bump(a, j) : 1), p = [...c]; p[u] += Math.cos(a) * r; p[v] += Math.sin(a) * r; p[axis] += rings[j][1]; return p; }, p => { const d = less(p, c); if (inside) { d[u] *= -1; d[v] *= -1; d[axis] = 0.3; } else d[axis] = end; return d; }, uv || ((i, j) => [i / n * 6.28 * rings[0][0], rings[j][1]]), (p, i, j) => typeof tint === 'function' ? tint(j, i) : tint);
  }
  function ball(name, c, r, tint, n = 7, k = 4, tall = 1, turn = 0) {
    const C = Math.cos(turn), Z = Math.sin(turn); sheet(name, n, k, (i, j) => { const a = i / n * FULL, b = lerp(-0.9, 1.5708, j / k), q = [Math.cos(b) * Math.cos(a) * r * tall, Math.sin(b) * r, Math.cos(b) * Math.sin(a) * r]; return [c[0] + q[0] * C - q[2] * Z, c[1] + q[1], c[2] + q[0] * Z + q[2] * C]; }, p => less(p, c), (i, j) => [i / n, j / k], (p, i, j) => mul(tint, 0.55 + 0.45 * j / k)); }
  function pole(name, a, b, r, n = 7, tint = 0.85) {      // a round stick between two points
    const d = unit(less(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), L = Math.hypot(...less(b, a)), mid = p => { const t = dot(less(p, a), d); return less(p, a.map((q, k) => q + d[k] * t)); };
    sheet(name, n, 1, (i, j) => { const q = i / n * FULL; return (j ? b : a).map((w, k) => w + (u[k] * Math.cos(q) + v[k] * Math.sin(q)) * r * (j ? 0.94 : 1)); }, mid, (i, j) => [j * L, i / n * r * 6.28], () => tint);
    for (const [e, s] of [[a, -1], [b, 1]]) face(name, Array.from({ length: n }, (_, i) => { const q = i / n * FULL, R = r * (s > 0 ? 0.94 : 1); return world(e.map((w, k) => w + (u[k] * Math.cos(q) + v[k] * Math.sin(q)) * R)); }), Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28) * r, Math.sin(i / n * 6.28) * r]), tint * 0.9, way(d.map(w => w * s))); }
  // a bent pipe or cable through points; soft rounds its corners
  const soft = (pts, r) => pts.flatMap((p, i) => { if (!i || i === pts.length - 1) return [p]; const a = pts[i - 1], b = pts[i + 1], la = Math.hypot(...less(a, p)), lb = Math.hypot(...less(b, p)), A = p.map((v, k) => lerp(v, a[k], Math.min(0.5, r / la))), B = p.map((v, k) => lerp(v, b[k], Math.min(0.5, r / lb))); return [0, 0.33, 0.67, 1].map(t => p.map((v, k) => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * v + t * t * B[k])); });
  function pipe(name, pts, r, n = 6, tint = 1) {
    let u = null, run = 0; const F = pts.map((p, i) => { const d = unit(less(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); u = u ? unit(less(u, mul(d, dot(u, d)))) : unit(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])); if (i) run += Math.hypot(...less(p, pts[i - 1])); return { u, v: cross(d, u), run }; });
    const from = p => { let best = 1e9, o = null; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], d = less(pts[i + 1], a), t = Math.max(0, Math.min(1, dot(less(p, a), d) / (dot(d, d) || 1))), q = less(p, a.map((v, k) => v + d[k] * t)), l = dot(q, q); if (l < best) { best = l; o = q; } } return o; };
    sheet(name, n, pts.length - 1, (i, j) => { const a = (i % n) / n * FULL, f = F[j]; return pts[j].map((v, k) => v + (f.u[k] * Math.cos(a) + f.v[k] * Math.sin(a)) * r); }, from, (i, j) => [F[j].run, i / n * r * 6.28], () => tint);
  }
  // a plain box pushed through map, for tilted things
  const slab = (name, x0, x1, y0, y1, z0, z1, map = p => p, tint = 1) => { const o = map([0, 0, 0]); for (let f = 0; f < 3; f++) for (const s of [0, 1]) { const lo = [x0, y0, z0], hi = [x1, y1, z1], u = (f + 1) % 3, v = (f + 2) % 3, p = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const q = [0, 0, 0]; q[f] = (s ? hi : lo)[f]; q[u] = (a ? hi : lo)[u]; q[v] = (b ? hi : lo)[v]; return q; }), n = [0, 0, 0]; n[f] = s ? 1 : -1; face(name, p.map(q => world(map(q))), p.map(q => f === 0 ? [q[2], q[1]] : f === 1 ? [q[2], q[0]] : [q[0], q[1]]), tint * (f === 1 ? (s ? 1.05 : 0.55) : 0.9), way(less(map(n), o))); } };
  // a picture on a flat spot facing +z
  const card = (name, x0, x1, y0, y1, z, tint = 1) => face(name, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]].map(world), [[0, 0], [1, 0], [1, 1], [0, 1]], tint, way([0, 0, 1]));
  return { less, cross, dot, unit, mul, lerp, sheet, turned, ball, pole, soft, pipe, slab, card };
}
