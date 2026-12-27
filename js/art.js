// Dresses the level: textured walls with baked corner shadows, props, sky and light. Collisions stay in level.js.
// LOOK: the same at any time of day. reach: metres. inside, corner: how dark interiors and corners get
const LOOK = { lampReach: 7.5, gateReach: 6.2, windowReach: 5.5, duskReach: 6.5, inside: 0.76, corner: 0.68 };
// The two times of day, chosen in the menu (Dev).
// fog: haze colour and distances. sky, bounce, ambient: soft light from above and below. sun: colour, strength and where it comes from. picture, skyLight, top: the painted sky, its brightness and the colour overhead.
// lamp: bulbs in the house. gate: the lamps above the west and east gates. window: glow in front of the lit street windows, pane: their colour. dusk: sky light that falls into the upstairs rooms without a lamp and the stair room. halo: glow around the bulbs [house, gates]. fire: the burning drum.
// base: general light that counts for the gun, the hands and how well enemies see you. gun, gunSun: brightness of the gun and the colour of the sun on it (null = as at night).
const TIMES = {
  night: {      // just after sunset
    fog: 0x0a0d15, fogNear: 7, fogFar: 44, sky: 0x90b8ff, bounce: 0x444c6c, ambient: 0.15, sun: 0x7488b8, sunPower: 0.16, sunFrom: [22, 11, 8], picture: 'sky', skyLight: 0.6, top: 0x0a0d18,
    lamp: 0xffb468, lampPower: 1.75, gatePower: 2.6, window: 0xffa850, windowPower: 1.9, pane: 0xffffff, dusk: 0x7c8cb4, duskPower: 0.2, halo: [1, 1], fire: 1, base: 0, gun: 1, gunSun: null,
  },
  day: {      // hazy, dusty afternoon
    fog: 0xb8ad98, fogNear: 8, fogFar: 75, sky: 0xc8d4e4, bounce: 0x9c8a6c, ambient: 0.76, sun: 0xffe2b4, sunPower: 1.15, sunFrom: [17, 19, 9], picture: 'skyDay', skyLight: 1, top: 0x7890a4,
    lamp: 0xffc890, lampPower: 0.7, gatePower: 0, window: 0xffa850, windowPower: 0, pane: 0x4c7aff, dusk: 0xdce4ec, duskPower: 0.9, halo: [0.35, 0], fire: 0.45, base: 0.6, gun: 1.35, gunSun: 0xffe8c8,
  },
};
// What the Test look (Dev setting) changes in both: thick grey fog, a dim sky that sinks into it, little light from everywhere. veil: how much of the painted sky is left. People still stand out at 16 m, as far as enemies see.
const BLEAK = {
  night: { fog: 0x343537, fogNear: 2, fogFar: 34, sky: 0xb4bcc8, bounce: 0x5c5e64, ambient: 0.34, sun: 0x9aa0aa, sunPower: 0.34, veil: 0.12, dusk: 0x8c9098 },
  day: { fog: 0x80807c, fogNear: 1, fogFar: 36, sky: 0xc4c8cc, bounce: 0x74726c, ambient: 0.4, sun: 0xe4e6e8, sunPower: 0.55, veil: 0.12, dusk: 0xdcdfe2, duskPower: 0.6, lampPower: 1.2, halo: [0.6, 0], fire: 0.9, gun: 0.8, gunSun: 0xe4e6e8 },
};
function makeArt(scene) {
  const tex = makeTextures(), cache = {}, mats = {};
  // one material per texture; `baked` ones multiply the shading stored in the level
  const made = (round, m) => { if (round) m.defines = { ...m.defines, NO_SLIDE: '' }; return m; };      // rounded bodies skip the depth correction in psx.js
  const mat = (name, baked = true, round = false) => cache[name + baked + round] ??= made(round, name === 'window' ? new THREE.MeshBasicMaterial({ map: tex.window }) : name === 'ember' ? new THREE.MeshBasicMaterial({ map: tex.ember, vertexColors: true }) : new THREE.MeshLambertMaterial({ map: tex[name], vertexColors: baked, shadowSide: THREE.DoubleSide, ...(name === 'leaf' ? { alphaTest: 0.5, side: THREE.DoubleSide } : name === 'holes' ? { alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -3 } : {}) }));
  for (const [k, t] of Object.entries({ enemy: 'jacket', cloth: 'trousers', skin: 'skin', wrap: 'wrap', rig: 'rubber', block: 'gun', wood: 'wood', metal: 'metal' })) mats[k] = mat(t, false);

  // a plain textured box, for things that move
  function addBox(b, kind, parent = scene) {
    const geo = new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, cz = (b.z0 + b.z1) / 2;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz; if (Math.abs(nor.getX(i)) > 0.5) uv.setXY(i, z, y); else if (Math.abs(nor.getY(i)) > 0.5) uv.setXY(i, x, z); else uv.setXY(i, x, y); }
    const m = new THREE.Mesh(geo, mats[kind]); m.position.set(cx, cy, cz); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  }

  // --- the mesh builder: collects four-cornered faces per texture, then makes one mesh for each ---
  const heap = {}, sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const PIECE = 0.75;      // PIECE: the longest edge a surface may have, in metres
  function face(name, p, uv, shade, out, round) {            // corners in order around the face; `out` points away from the surface
    const h = heap[name] ??= { p: [], n: [], u: [], c: [], i: [] }; let n = cross(sub(p[1], p[0]), sub(p[2], p[0])); const L = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / L, n[1] / L, n[2] / L]; const flip = out && dot(n, out) < 0; if (flip) n = [-n[0], -n[1], -n[2]];
    let small = true; const apart = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z > PIECE * PIECE; }; for (let i = 1; small && i < p.length; i++) if (apart(p[0], p[i]) || i > 1 && apart(p[i - 1], p[i])) small = false;
    if (small) {      // nearly every face: nothing to cut
      const k = h.p.length / 3; for (let i = 0; i < p.length; i++) { const q = p[i], m = round ? round[i] : n, t = uv[i], s = shade[i] ?? shade; h.p.push(q[0], q[1], q[2]); h.n.push(m[0], m[1], m[2]); h.u.push(t[0], t[1]); if (Array.isArray(s)) h.c.push(s[0], s[1], s[2]); else h.c.push(s, s, s); }
      for (let i = 1; i < p.length - 1; i++) flip ? h.i.push(k, k + i + 1, k + i) : h.i.push(k, k + i, k + i + 1); return;
    }
    const V = p.map((q, i) => { const s = shade[i] ?? shade; return [...q, ...(round ? round[i] : n), ...uv[i], ...(Array.isArray(s) ? s : [s, s, s])]; }), add = v => { h.p.push(v[0], v[1], v[2]); h.n.push(v[3], v[4], v[5]); h.u.push(v[6], v[7]); h.c.push(v[8], v[9], v[10]); }, long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const tris = []; for (let i = 1; i < p.length - 1; i++) tris.push(flip ? [V[0], V[i + 1], V[i]] : [V[0], V[i], V[i + 1]]);
    if (!tris.some(([a, b, c]) => Math.max(long(a, b), long(b, c), long(c, a)) > PIECE)) { const k = h.p.length / 3; V.forEach(add); for (let i = 1; i < p.length - 1; i++) flip ? h.i.push(k, k + i + 1, k + i) : h.i.push(k, k + i, k + i + 1); return; }
    // Too big: halve the longest edge until every piece is small. Otherwise the PSX texture warping makes the whole picture slide over the surface as you move.
    const at = new Map(), half = new Map(), put = v => { if (!at.has(v)) { at.set(v, h.p.length / 3); add(v); } return at.get(v); }, order = new Map(), num = v => { if (!order.has(v)) order.set(v, order.size); return order.get(v); };      // neighbouring pieces share their corners
    while (tris.length) { const t = tris.pop(), L = [0, 1, 2].map(e => long(t[e], t[(e + 1) % 3])), e = L.indexOf(Math.max(...L)); if (L[e] <= PIECE) { h.i.push(...t.map(put)); continue; } const a = t[e], b = t[(e + 1) % 3], c = t[(e + 2) % 3], x = num(a), y = num(b), id = x < y ? x + '-' + y : y + '-' + x; if (!half.has(id)) half.set(id, a.map((v, q) => (v + b[q]) / 2)); const m = half.get(id); tris.push([a, m, c], [m, b, c]); }
  }
  const solid = [];      // the solid parts of the level, for js/unseen.js
  function build() {
    // One mesh per texture and per area of 9 by 9 metres, upstairs and downstairs apart, so the game can skip everything a camera or lamp can't see. Areas with only a few triangles of a texture are put together: FEW triangles, first in areas of 27 metres, then everywhere
    const FEW = LIGHT ? 900 : 300, shadeP = [], shadeI = {}, OWN = /^(leaf|window|ember|holes)$/; let shadeN = 0;
    for (const name in heap) {
      const h = heap[name], areas = {}, P = new THREE.Float32BufferAttribute(h.p, 3), N = new THREE.Float32BufferAttribute(h.n, 3), U = new THREE.Float32BufferAttribute(h.u, 2), K = new THREE.Float32BufferAttribute(h.c, 3), mid = (t, k) => (h.p[h.i[t] * 3 + k] + h.p[h.i[t + 1] * 3 + k] + h.p[h.i[t + 2] * 3 + k]) / 3;
      for (let t = 0; t < h.i.length; t += 3) (areas[[Math.floor((mid(t, 0) + 3) / 9), mid(t, 1) > 2.9 ? 1 : 0, Math.floor((mid(t, 2) + 1) / 9)]] ??= []).push(h.i[t], h.i[t + 1], h.i[t + 2]);
      if (!OWN.test(name)) { for (let t = 0; t < h.i.length; t += 3) (shadeI[[Math.floor(mid(t, 0) / 4.5), mid(t, 1) > 2.9 ? 1 : 0, Math.floor(mid(t, 2) / 4.5)]] ??= []).push(h.i[t] + shadeN, h.i[t + 1] + shadeN, h.i[t + 2] + shadeN); for (const v of h.p) shadeP.push(v); shadeN += h.p.length / 3; }
      for (const wider of [k => { const [x, , z] = k.split(','); return 'w' + [Math.floor(x / 3), Math.floor(z / 3)]; }, () => 'all']) { const small = Object.keys(areas).filter(k => areas[k].length < FEW * 3); if (small.length > 1) for (const k of small) { const list = areas[k], to = wider(k.replace('w', '')); delete areas[k]; if (areas[to]) for (const q of list) areas[to].push(q); else areas[to] = list; } }
      for (const list of Object.values(areas)) {
        const g = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('uv', U); g.setAttribute('color', K); g.setIndex(list);
        for (const q of list) box.expandByPoint(v.fromBufferAttribute(P, q)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.2;
        const m = new THREE.Mesh(g, mat(name)); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); if (!OWN.test(name)) solid.push(m); if (OWN.test(name) && name !== 'holes') scene.add(shadowOnly(new THREE.Mesh(g, mat(name)), true));
      }
    }
    const P = new THREE.Float32BufferAttribute(shadeP, 3), v = new THREE.Vector3();      // the shadows of all other textures together, one shape per area of 4.5 metres
    for (const list of Object.values(shadeI)) { const g = new THREE.BufferGeometry(), box = new THREE.Box3(); g.setAttribute('position', P); g.setIndex(list); for (const q of list) box.expandByPoint(v.fromBufferAttribute(P, q)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = shadowOnly(new THREE.Mesh(g, shadowMaterial()), true); m.matrixAutoUpdate = false; scene.add(m); }
  }
  const inHouse = (x, y, z) => x > 0 && x < 12 && z > -10 && z < 0 && y > -0.1 && y < 5.9;

  const inRuin = (x, y, z) => (x > -20 && x < -12 || x > 24 && x < 32) && z > -15 && z < 7 && y > -0.1 && y < 6.9;      // the abandoned upper floors and their stairs

  // --- walls, floors and ceilings, straight from the level data ---
  const pick = (name, size, options, u, v) => { const h = Math.abs(Math.sin(Math.floor(u / size) * 12.9898 + Math.floor(v / size) * 78.233 + name.length) * 43758.5453) % 1; return name + options[Math.floor(h * options.length)]; };
  const skin = (b, n, x, y, z) => {
    const along = Math.abs(n[0]) > 0.5 ? z + (n[0] > 0 ? 50 : 0) : x + (n[2] > 0 ? 100 : 0);
    const inside = inHouse(x + n[0] * 0.12, y + n[1] * 0.12, z + n[2] * 0.12);
    if (b.ruin && b.kind !== 'ground') { if (b.kind === 'stair' || n[1] > 0) return 'concrete'; if (n[1] < 0) return 'ceiling'; return inRuin(x + n[0] * 0.12, y, z + n[2] * 0.12) ? pick('inner', 2, [1, 2, 0, 2], along, 0) : pick('plasterGrey', 3, [0, 1, 0, 2, 0], along, y); }
    if (b.kind === 'wall') return n[1] ? 'plaster0' : inside ? pick('inner', 2, [0, 1, 0, 2], along, y) : pick('plaster', 2.5, [0, 1, 0, 2, 0, 3, 0], along, y);
    if (b.kind === 'ground') return n[1] < 1 ? 'dirt' : inside || inHouse(x, 1, z) ? 'tiles' : x > -5 && x < 17 && z > -15 && z < 7 ? 'paving' : 'dirt';
    if (b.kind === 'floor') return n[1] < 0 ? 'ceiling' : n[1] > 0 ? (inside ? 'tiles' : 'concrete') : 'plaster0';
    if (b.kind === 'stair') return b.flight === 9 ? 'concrete' : 'terrazzo';      // the outside stairs are bare concrete
    return b.y1 < 3.1 ? 'cinder' : b.z0 > 14 && b.x0 > 0 || b.x0 === 2 || b.x0 === 24 && b.z0 === -27 ? 'cinder' : n[1] ? 'plasterGrey0' : pick('plasterGrey', 3, [0, 1, 0, 2, 0], along, y);
  };
  // cut a face on a regular grid, and also wherever a neighbour starts or ends, so corners always meet corners and no gaps open up
  const cuts = (a, b, s, more = []) => { const r = [a, b]; for (let v = Math.ceil((a + 0.001) / s) * s; v < b - 0.001; v += s) r.push(v); for (const v of more) if (v > a && v < b) r.push(v); return r.sort((m, n) => m - n).filter((v, i, l) => !i || v - l[i - 1] > 0.002); };
  const rays = n => { const t = Math.abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], s = cross(n, t), r = [n]; for (let k = 0; k < 7; k++) { const a = k * 0.8976, c = Math.cos(a) * 0.85, d = Math.sin(a) * 0.85; r.push(n.map((v, i) => v * 0.53 + t[i] * c + s[i] * d)); } return r; };
  // Runs hundreds of thousands of times while loading, so it is written for speed: `close` holds only the boxes within reach of this piece of wall.
  const REACH = 1.5, reachable = (near, p, n, grow) => near.filter(b => {
    const x = p[0], y = p[1], z = p[2], r = REACH * 1.01 + grow; if (b.x0 > x + r || b.x1 < x - r || b.y0 > y + r || b.y1 < y - r || b.z0 > z + r || b.z1 < z - r) return false;
    return n[0] ? (n[0] > 0 ? b.x1 > x : b.x0 < x) : n[1] ? (n[1] > 0 ? b.y1 > y : b.y0 < y) : n[2] > 0 ? b.z1 > z : b.z0 < z;      // nothing behind the wall can shade it
  });
  function shadeAt(p, dirs, close) {              // how open this spot is: 1 in the open, darker in corners
    const x = p[0], y = p[1], z = p[2], N = close.length; let shut = 0;
    for (let k = 0; k < N; k++) { const b = close[k]; if (b.kind === 'prop' && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1) return 0.35; }      // under furniture
    for (let q = 0; q < dirs.length; q++) {
      const d = dirs[q], dx = d[0], dy = d[1], dz = d[2], X = Math.abs(dx) >= 1e-9, Y = Math.abs(dy) >= 1e-9, Z = Math.abs(dz) >= 1e-9; let best = REACH;
      for (let k = 0; k < N; k++) {      // the same test as rayBox in weapon.js
        const b = close[k]; let from = 0, to = Infinity, a, c;
        if (X) { a = (b.x0 - x) / dx; c = (b.x1 - x) / dx; if (a > c) { const t = a; a = c; c = t; } if (a > from) from = a; if (c < to) to = c; if (from > to || from >= best) continue; } else if (x < b.x0 || x > b.x1) continue;
        if (Y) { a = (b.y0 - y) / dy; c = (b.y1 - y) / dy; if (a > c) { const t = a; a = c; c = t; } if (a > from) from = a; if (c < to) to = c; if (from > to || from >= best) continue; } else if (y < b.y0 || y > b.y1) continue;
        if (Z) { a = (b.z0 - z) / dz; c = (b.z1 - z) / dz; if (a > c) { const t = a; a = c; c = t; } if (a > from) from = a; if (c < to) to = c; if (from > to || from >= best) continue; } else if (z < b.z0 || z > b.z1) continue;
        if (from > 0) best = from;
      }
      shut += 1 - best / REACH;
    }
    return 1 - LOOK.corner * Math.pow(shut / dirs.length, 0.8);
  }
  // openings with a wooden or metal frame. The frame hides the wall's edge there, so that part of the wall is left out.
  const pieces = [];
  const DOORWAYS = [['x', 0, 8.5, 9.5, 0], ['x', -5, 4.2, 5.2, 0], ['z', 0, -1.5, -0.5, 3], ['x', -5, 4.2, 5.2, 3], ['z', 6, -3, -2, 3], ['x', -10, 4.5, 5.5, 0], ['z', 0, -1.5, -0.5, 0], ['z', 12, -4.6, -3.6, 0], ['z', 12, -3.5, -2.5, 3], ['z', -5, -6.6, -5.4, 0], ['z', 17, -8.6, -7.4, 0]];
  const inOpening = ([x, y, z], [axis, at, a, b, y0], tall) => { const [u, v] = axis === 'x' ? [x, z] : [z, x]; return u > a && u < b && Math.abs(v - at) < 0.11 && y > y0 && y < y0 + tall; }, framed = p => WINDOWS.some(w => inOpening(p, w, 1.1)) || DOORWAYS.some(w => inOpening(p, w, 2.1));
  for (const b of LEVEL.boxes) {
    if (b.kind === 'prop') continue;
    const lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1], near = LEVEL.boxes.filter(o => o !== b && o.x0 < b.x1 + 1.5 && o.x1 > b.x0 - 1.5 && o.y0 < b.y1 + 1.5 && o.y1 > b.y0 - 1.5 && o.z0 < b.z1 + 1.5 && o.z1 > b.z0 - 1.5), size = (b.kind === 'ground' || b.kind === 'block' || b.ruin ? 1 : 0.5) / 2, touch = LEVEL.boxes.filter(o => o !== b && o.kind !== 'prop' && o.x0 <= b.x1 + 0.01 && o.x1 >= b.x0 - 0.01 && o.y0 <= b.y1 + 0.01 && o.y1 >= b.y0 - 0.01 && o.z0 <= b.z1 + 0.01 && o.z1 >= b.z0 - 0.01), edges = k => touch.flatMap(o => [[o.x0, o.x1], [o.y0, o.y1], [o.z0, o.z1]][k]);
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const n = [0, 0, 0]; n[a] = s; if (b.kind === 'ground' && s < 0) continue; if (b.ruin && a === 1 && s > 0 && b.y1 === 7) continue; if (b.kind === 'block' && (a === 1 ? s < 0 || b.y1 > 5.9 || b.ruin : (s > 0 ? hi[a] > (a ? 15 : 49) : lo[a] < (a ? -22 : -37)))) continue;      // backs of the houses and high roofs are never seen
       const [u, v] = [[2, 1], [0, 2], [0, 1]][a], at = s > 0 ? hi[a] : lo[a], U = cuts(lo[u], hi[u], size, edges(u)), V = cuts(lo[v], hi[v], size, edges(v)), dirs = rays(n);
      for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) {
        const mid = [0, 0, 0]; mid[a] = at; mid[u] = (U[i] + U[i + 1]) / 2; mid[v] = (V[j] + V[j + 1]) / 2; const o = mid.map((q, k) => q + n[k] * 0.02);
        if (near.some(k => k.kind !== 'prop' && o[0] > k.x0 && o[0] < k.x1 && o[1] > k.y0 && o[1] < k.y1 && o[2] > k.z0 && o[2] < k.z1)) continue;      // covered by something else
        if (b.kind === 'wall' && framed(o)) continue;
        const name = skin(b, n, ...mid), indoors = inHouse(...mid.map((q, k) => q + n[k] * 0.12)) || b.ruin && inRuin(...mid.map((q, k) => q + n[k] * 0.12)), p = [], uv = [], shade = [], close = reachable(near, mid, n, size);
        for (const [x, y] of [[U[i], V[j]], [U[i + 1], V[j]], [U[i + 1], V[j + 1]], [U[i], V[j + 1]]]) {
          const q = [0, 0, 0]; q[a] = at; q[u] = x; q[v] = y; p.push(q); uv.push([x, b.ruin && indoors && a !== 1 && mid[1] > 3.9 ? y - 4 : y]); const eye = q.map((w, k) => w + n[k] * 0.03 + (mid[k] - w) * 0.12);
          let k = shadeAt(eye, dirs, close) * (indoors ? LOOK.inside : 1); const dirt = a !== 1 && !indoors ? Math.max(0, 1 - (q[1] % 3) / 0.7) * (q[1] < 1 ? 0.35 : 0.12) : 0; k *= 1 - dirt; shade.push([k, k * (1 - dirt * 0.1), k * (1 - dirt * 0.3)]);
        }
        pieces.push({ name, p, uv, shade, n });
      }
    }
  }
  // Sew the pieces together: where a neighbour's corner sits halfway along an edge, add a corner there too. Otherwise the wobble opens dotted gaps.
  {
    const lines = new Map(), id = v => Math.round(v * 1000), key = (q, a) => (a * 1048576 + id(q[a ? 0 : 1]) + 524288) * 1048576 + id(q[a === 2 ? 1 : 2]) + 524288;      // one number for each straight line along an axis
    for (const { p } of pieces) for (const q of p) for (let a = 0; a < 3; a++) { const k = key(q, a); let l = lines.get(k); if (!l) lines.set(k, l = new Map()); l.set(id(q[a]), q[a]); }
    for (const [k, l] of lines) lines.set(k, [...l.values()].sort((x, y) => x - y));
    const blend = (a, b, k) => a.length === 2 ? [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    for (const { name, p, uv, shade, n } of pieces) {
      const P = [], U = [], S = [];
      p.forEach((q, i) => { const j = (i + 1) % 4, e = p[j], a = [0, 1, 2].find(k => Math.abs(q[k] - e[k]) > 1e-6), lo = Math.min(q[a], e[a]) + 0.001, hi = Math.max(q[a], e[a]) - 0.001, mids = lines.get(key(q, a)).filter(v => v > lo && v < hi).map(v => (v - q[a]) / (e[a] - q[a])).sort((x, y) => x - y); for (const k of [0, ...mids]) { P.push(blend(q, e, k)); U.push(blend(uv[i], uv[j], k)); S.push(blend(shade[i], shade[j], k)); } });
      if (P.length === 4) { face(name, p, uv, shade, n); continue; }
      const mid = l => blend(blend(l[0], l[2], 0.5), blend(l[1], l[3], 0.5), 0.5), c = mid(p), cu = mid(uv), cs = mid(shade); P.forEach((q, i) => { const j = (i + 1) % P.length; face(name, [c, q, P[j]], [cu, U[i], U[j]], [cs, S[i], S[j]], n); });
    }
  }

  // a skirting board along every inside wall
  for (const { name, p, n } of pieces) { const y = Math.min(...p.map(q => q[1])), f = Math.abs(y) < 0.001 ? 0 : Math.abs(y - 3) < 0.001 ? 3 : -1; if (f < 0 || !name.startsWith('inner') || n[1]) continue; const lo = p.filter(q => Math.abs(q[1] - y) < 0.001); if (lo.length !== 2) continue; const at = (q, h, d) => [q[0] + n[0] * d, f + h, q[2] + n[2] * d], [a, b] = lo, L = Math.hypot(a[0] - b[0], a[2] - b[2]); face('wood', [at(a, 0, 0.016), at(b, 0, 0.016), at(b, 0.085, 0.016), at(a, 0.085, 0.016)], [[0, 0], [L, 0], [L, 0.085], [0, 0.085]], [0.4, 0.4, 0.62, 0.62], n); face('wood', [at(a, 0.085, 0.016), at(b, 0.085, 0.016), at(b, 0.1, 0), at(a, 0.1, 0)], [[0, 0], [L, 0], [L, 0.02], [0, 0.02]], 0.75, [n[0], 1, n[2]]); }
  // --- prop tools. Shading runs from `s0` at the bottom to `s1` at the top ---
  let M = null; const place = (x, y, z, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); M = ([a, b, d]) => [x + a * c + d * s, y + b, z - a * s + d * c]; }, free = () => { M = null; };
  const world = p => (M ? M(p) : p), S0 = 0.62;
  function boxy(name, x0, x1, y0, y1, z0, z1, o = {}) {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], wc = world(c), lo = o.s0 ?? S0, hi = o.s1 ?? 1, t = o.tint ?? 1, thin = Math.min(x1 - x0, y1 - y0, z1 - z0); if (thin > 0.024 && !o.fit) return rounded(name, [x0, y0, z0], [x1, y1, z1], c, Math.min(0.014, thin * 0.22), lo, hi, t, o);
    for (const [q, w, h] of [[[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], x1 - x0, y1 - y0], [[[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], x1 - x0, y1 - y0], [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], z1 - z0, y1 - y0], [[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], z1 - z0, y1 - y0], [[[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], x1 - x0, z1 - z0], [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], x1 - x0, z1 - z0]]) {
      const p = q.map(world), m = p.reduce((a, b) => a.map((v, i) => v + b[i] / 4), [0, 0, 0]), f = o.fit;
      face(name, p, f ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [w, 0], [w, h], [0, h]].map(([a, b]) => o.turnGrain ? [b, a] : [a + c[0] * 0.7, b + c[2] * 0.7]), q.map(([, y]) => (lo + (hi - lo) * (y - y0) / (y1 - y0 || 1)) * t), sub(m, wc));
    }
  }
  // a box with its edges cut off and shaded smoothly
  function rounded(name, a, b, c, cut, lo, hi, t, o) {
    const zero = M ? M([0, 0, 0]) : [0, 0, 0], at = (s, f) => { const q = [0, 1, 2].map(k => s[k] > 0 ? b[k] - (k === f ? 0 : cut) : a[k] + (k === f ? 0 : cut)), n = [0, 0, 0]; n[f] = s[f]; const [u, v] = [[2, 1], [0, 2], [0, 1]][f], g = [q[u] - a[u] + c[0] * 0.7, q[v] - a[v] + c[2] * 0.7]; return { p: world(q), n: M ? sub(M(n), zero) : n, uv: o.turnGrain ? [g[1], g[0]] : g, s: (lo + (hi - lo) * (q[1] - a[1]) / (b[1] - a[1])) * t }; };
    const put = l => { const m = l[0].n.map((_, k) => l.reduce((x, e) => x + e.n[k], 0)); face(name, l.map(e => e.p), l.map(e => e.uv), l.map(e => e.s), m, l.map(e => e.n)); }, S = (f, u, v, x, y, z) => { const s = [0, 0, 0]; s[f] = x; s[u] = y; s[v] = z; return s; };
    for (let f = 0; f < 3; f++) { const u = (f + 1) % 3, v = (f + 2) % 3; for (const x of [-1, 1]) { put([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => at(S(f, u, v, x, y, z), f))); for (const y of [-1, 1]) put([at(S(f, u, v, x, y, -1), f), at(S(f, u, v, x, y, 1), f), at(S(f, u, v, x, y, 1), u), at(S(f, u, v, x, y, -1), u)]); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) put([0, 1, 2].map(f => at([x, y, z], f)));
  }
  // a bulging sack or cushion
  function pillow(name, x0, x1, y0, y1, z0, z1, tint = 1) {
    const N = 14, K = 7, C = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], H = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], sg = (v, e) => Math.sign(v) * Math.abs(v) ** e, zero = M ? M([0, 0, 0]) : [0, 0, 0];
    const at = (i, j) => { const a = i / N * 6.28319, b = (j / K - 0.5) * 3.14159, q = [sg(Math.cos(b), 0.4) * sg(Math.cos(a), 0.45) * H[0], sg(Math.sin(b), 0.7) * H[1], sg(Math.cos(b), 0.4) * sg(Math.sin(a), 0.45) * H[2]], n = [q[0] / H[0] ** 2, q[1] / H[1] ** 2, q[2] / H[2] ** 2], L = Math.hypot(...n) || 1, m = n.map(v => v / L); return { p: world(q.map((v, k) => v + C[k])), n: M ? sub(M(m), zero) : m, uv: [i / N * (H[0] + H[2]) * 4, q[1] + H[1] + (Math.abs(q[1]) > H[1] * 0.9 ? Math.abs(q[2]) * 0.3 : 0)], s: tint * (0.5 + 0.5 * (j / K) ** 0.6) }; };
    for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const l = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], q = j === 0 ? [l[0], l[2], l[3]] : j === K - 1 ? [l[0], l[1], l[2]] : l; face(name, q.map(e => e.p), q.map(e => e.uv), q.map(e => e.s), q[0].n.map((_, k) => q.reduce((x, e) => x + e.n[k], 0)), q.map(e => e.n)); }
  }
  function tube(name, c, r, len, axis, n = 8, o = {}) {      // axis: 0 x, 1 y, 2 z
    const step = 0.3 * n; n = Math.max(16, n * 2); const U = step / n, zero = M ? M([0, 0, 0]) : [0, 0, 0], out = i => { const a = i / n * 6.2832, d = [0, 0, 0]; d[u] = Math.cos(a); d[v] = Math.sin(a); return M ? sub(M(d), zero) : d; };
    const [u, v] = [[1, 2], [0, 2], [0, 1]][axis], ring = (e, r) => Array.from({ length: n }, (_, i) => { const q = [...c], a = i / n * 6.2832; q[axis] += e; q[u] += Math.cos(a) * r; q[v] += Math.sin(a) * r; return q; }), A = ring(-len / 2, r), B = ring(len / 2, o.r2 ?? r), sh = o.shade ?? 1;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = [A[i], A[j], B[j], B[i]]; const m = p.reduce((a, b) => a.map((w, k) => w + b[k] / 4), [0, 0, 0]), d = sub(m, c); d[axis] = 0; face(name, p.map(world), [[i * U, 0], [i * U + U, 0], [i * U + U, len], [i * U, len]], sh, M ? sub(M(d), M([0, 0, 0])) : d, [out(i), out(i + 1), out(i + 1), out(i)]); }
    for (const [R, e] of [[A, -1], [B, 1]]) { const d = [0, 0, 0]; d[axis] = e; face(o.cap || name, R.map(world), R.map(q => [q[u], q[v]]), sh * 0.9, M ? sub(M(d), M([0, 0, 0])) : d); }
  }
  // a side profile stretched along z. Points are [x, y, inset], names is one texture or one for each edge
  function extrude(names, pts, z0, z1, side, shade = y => 0.6 + y * 0.4) {
    const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]), at = ([x, y, k = 0], e) => [x, y, e ? z1 - k : z0 + k];
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], name = Array.isArray(names) ? names[i] : names; if (!name) return; const L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1], 0], fit = name === 'glass'; face(name, [at(p, 0), at(p, 1), at(q, 1), at(q, 0)].map(world), fit ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [z1 - z0, 0], [z1 - z0, L], [0, L]], [p, p, q, q].map(w => shade(w[1])), M ? sub(M(d), M([0, 0, 0])) : d); });
    for (const e of [0, 1]) face(side, pts.map(p => at(p, e)).map(world), pts.map(p => [p[0], p[1]]), pts.map(p => shade(p[1])), sub(world([0, 0, e ? 1 : -1]), world([0, 0, 0])));
  }
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, vary = k => 1 - k / 2 + rnd() * k;
  const flat = (name, x, z, w, d, turn, tint = 1, y = 0.006) => { place(x, y, z, turn); face(name, [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]].map(world), name === 'rug' ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [w, 0], [w, d], [0, d]], tint, [0, 1, 0]); free(); };
  const cable = (a, b, sag, color = 0x1c1a1c) => { const p = [], N = 28; for (let i = 0; i <= N; i++) { const k = i / N; p.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k)); } scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), N, 0.011, 5), cache['w' + color] ??= new THREE.MeshLambertMaterial({ color }))); };

  // --- street: an old taxi, a concrete barrier, crates ---
  const street = {};
  {
    // cars are modelled around (10.1, 10.5) in vehicles.js and then moved to their place
    const vehicles = makeVehicles({ face, world, boxy, way: d => M ? sub(M(d), M([0, 0, 0])) : d }), car = (cx, cz, turn, look) => { place(cx, 0, cz, turn); const to = M; M = ([a, b, c]) => { if (look.crash && a > 7.5 && a < 9.3) { const k = Math.min(1, (9.3 - a) / 1.35), n = k * 0.05; a += k * k * 0.5; b += n * Math.sin(c * 9 + a * 5) * (b > 0.6 ? 1.6 : 0.4); c += n * Math.sin(b * 11 + a * 7); } return to([a - 10.1, b, c - 10.5]); }; vehicles.car(look); free(); };
    const TAXI = { ends: 'paintOrange', doors: 'paint', taxi: true }; car(10.1, 10.5, 0, TAXI); car(-10.5, -6.3, -Math.PI / 2, { ends: 'paintBlue', doors: 'paintBlue' }); car(13.6, -20.1, 0, TAXI);
    const barrier = (x, z, turn) => { place(x, 0, z, turn); extrude('concrete', [[-0.25, 0], [-0.25, 0.1], [-0.12, 0.36], [-0.09, 0.9], [0.09, 0.9], [0.12, 0.36], [0.25, 0.1], [0.25, 0]], -1, 1, 'concrete'); free(); };
    barrier(2, 10.25, Math.PI / 2); barrier(4, -18.55, Math.PI / 2); barrier(-8.95, 2, 0); barrier(20.05, -12, 0);
    // a delivery van
    place(-8.6, 0, -13.5, -Math.PI / 2); vehicles.van(); free();
    // a market stall with a worn awning
    makeStall({ face, boxy, pillow });
    const crate = (x, y, z, s, t) => { place(x, y, z, t); const h = s / 2; boxy('wood', -h + 0.02, h - 0.02, 0.02, s - 0.02, -h + 0.02, h - 0.02, { tint: 0.72 }); for (const a of [-h, h - 0.07]) for (const b of [0, s - 0.08]) { boxy('wood', -h, h, b, b + 0.08, a, a + 0.07); boxy('wood', a, a + 0.07, b, b + 0.08, -h + 0.07, h - 0.07); } for (const a of [-h, h - 0.07]) for (const b of [-h, h - 0.07]) { const g = 0.012, e = v => [v - (v < 0 ? g : 0), v + 0.07 + (v > 0 ? g : 0)]; boxy('wood', ...e(a), 0.01, s - 0.01, ...e(b), { turnGrain: true, tint: 0.92 }); } free(); };
    crate(-3.4, 0, 8.8, 1.18, 0); crate(-5.8, 0, -11.4, 1.18, 0); crate(-1, 0, -15.8, 1.18, 0); crate(17.9, 0, 2.2, 1.18, 0);
    Object.assign(street, { car, barrier, crate });
  }
  // --- courtyard: sandbags, a dry planter, jerrycans, a water drum, chairs of rubble ---
  for (const [bx, bz] of [[1, 4.4], [-4.6, -3.6], [15.2, -2.8]]) for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const y = k * 0.275, sw = k % 2; const [a, b] = sw ? [bx + j * 0.4, bz + i * 0.6] : [bx + i * 0.6, bz + j * 0.4], t = vary(0.22); sw ? pillow('sack', a, a + 0.4, y, y + 0.29, b, b + 0.6, t) : pillow('sack', a, a + 0.6, y, y + 0.29, b, b + 0.4, t); }
  const leaves = (x, y, z, n, len, lift, w) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd() * 0.5, l = len * vary(0.4), c = Math.cos(a), s = Math.sin(a), up = lift * vary(0.5), p = [[x - s * w, y, z + c * w], [x + s * w, y, z - c * w], [x + c * l * 0.55 + s * w, y + up, z + s * l * 0.55 - c * w], [x + c * l * 0.55 - s * w, y + up, z + s * l * 0.55 + c * w]], q = [p[3], p[2], [x + c * l + s * w * 0.6, y + up * 0.35, z + s * l - c * w * 0.6], [x + c * l - s * w * 0.6, y + up * 0.35, z + s * l + c * w * 0.6]]; face('leaf', p, [[0, 0], [1, 0], [1, 0.5], [0, 0.5]], 0.9, [0, 1, 0]); face('leaf', q, [[0, 0.5], [1, 0.5], [1, 1], [0, 1]], 1, [0, 1, 0]); } };
  for (const [px, pz, turn] of [[8.4, 5.25, 0], [-3.75, -10, Math.PI / 2], [15.65, -11.4, Math.PI / 2]]) {      // low planters
    place(px, 0, pz, turn); boxy('cinder', -1, 1, 0, 0.74, -0.25, 0.25); boxy('concrete', -1.02, 1.02, 0.72, 0.8, -0.27, 0.27, { tint: 0.95 }); const spots = [-0.7, -0.25, 0.35, 0.7].map(x => world([x, 0.78, (rnd() - 0.5) * 0.12])); flat('dirt', px, pz, 1.8, 0.32, turn, 0.7, 0.803); for (const q of spots) leaves(...q, 6, 0.24, 0.12, 0.085);
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j > 2 ? 1 : 0); i++) tube('wood', [2 + (rnd() - 0.5) * 0.1, 0.11 + j * 0.21, -14.5 + i * 0.165 + (j % 2) * 0.08], 0.09 + rnd() * 0.015, 1.85, 0, 7, { shade: vary(0.4) });      // wood pile
  // the generator
  const machines = makeMachines({ face, world, boxy, way: d => M ? sub(M(d), M([0, 0, 0])) : d }); machines.generator();
  // rubble and litter, low enough to walk over
  for (const [x, z, n, w] of [[-7, 7.6, 12, 0.8], [6.8, 14.5, 9, 0.7], [16.5, 7.7, 14, 1], [11.3, 0.7, 6, 0.4], [0.6, 6.4, 7, 0.45], [2.2, 14.6, 6, 0.5], [18.8, 14, 10, 0.9], [-11.2, -1, 12, 0.7], [-5.8, 4, 8, 0.4], [-10, -20.8, 14, 1], [6, -15.7, 9, 0.8], [20, -21.2, 10, 0.8], [23.3, 1.5, 10, 0.5], [17.8, -4.5, 8, 0.5], [-4.2, 6.2, 7, 0.5], [16.2, -14.3, 7, 0.5], [-1, -14.4, 6, 0.5]]) for (let i = 0; i < n * 2; i++) { const s = (0.05 + rnd() * 0.15) * (i < n ? 1 : 0.5); place(x + (rnd() - 0.5) * w * 2, -0.01, z + (rnd() - 0.5) * w, rnd() * 3); boxy(rnd() < 0.5 ? 'cinder' : 'concrete', -s, s, 0, s * 1.1, -s * 0.6, s * 0.6, { tint: vary(0.3) }); free(); }
  for (let i = 0; i < 80; i++) flat(rnd() < 0.5 ? 'paint' : 'sack', ...(i % 4 === 0 ? [-11 + rnd() * 34, 7.6 + rnd() * 7] : i % 4 === 1 ? [-11 + rnd() * 34, -21.5 + rnd() * 6] : [(i % 4 === 2 ? -11.6 : 17.5) + rnd() * 6, -15 + rnd() * 22]), 0.08 + rnd() * 0.16, 0.1 + rnd() * 0.14, rnd() * 3, vary(0.6), 0.005 + i * 0.00008);
  flat('concrete', 5, 8.1, 1.5, 0.9, 0, 0.85, 0.007);

  // --- front of the houses: shutters, frames, roller doors, air conditioners, cables ---
  // raised slats and frame on the shutters
  const slats = (x0, x1, y0, y1, z, k) => { const e = (x1 - x0) * 0.12, A = Math.min(z, z + k * 0.014), B = Math.max(z, z + k * 0.014); for (const [a, b, c, d] of [[x0, x0 + e, y0, y1], [x1 - e, x1, y0, y1], [x0 + e, x1 - e, y0, y0 + 0.05], [x0 + e, x1 - e, y1 - 0.05, y1]]) boxy('shutter', a, b, c, d, A, B, { s0: 0.85 }); for (let y = y0 + 0.07; y < y1 - 0.08; y += 0.0829) face('shutter', [[x0 + e, y, z + k * 0.013], [x1 - e, y, z + k * 0.013], [x1 - e, y + 0.06, z + k * 0.001], [x0 + e, y + 0.06, z + k * 0.001]].map(world), [[0.2, 0.4], [0.8, 0.4], [0.8, 0.44], [0.2, 0.44]], [1.1, 1.1, 0.8, 0.8], sub(world([0, 0.3, k]), world([0, 0, 0]))); };
  const frame = (axis, at, a, b, y0, y1) => { const w = 0.05, d = 0.125; for (const [p, q, l, h] of [[a - w, a, y0, y1 + w], [b, b + w, y0, y1 + w], [a, b, y1, y1 + w], [a - 0.06, b + 0.06, y0 - 0.07, y0]]) { const o = { s0: 0.8, turnGrain: h - l > q - p }; axis === 'x' ? boxy('wood', p, q, l, h, at - d, at + d, o) : boxy('wood', at - d, at + d, l, h, p, q, o); } };
  for (const [a, b, y] of [[10.4, 11.4, 1], [4.4, 5.4, 4], [8.4, 9.8, 4]]) { const w = (b - a) / 2; for (const x of [a - w - 0.06, b + 0.06]) { boxy('shutter', x, x + w, y - 0.03, y + 1.13, 0.1, 0.14, { fit: true, s0: 0.75 }); slats(x, x + w, y - 0.03, y + 1.13, 0.14, 1); } }
  for (const [axis, at, a, b, y] of WINDOWS) frame(axis, at, a, b, y, y + 1.1);
  for (const [axis, at, a, b, y] of DOORWAYS) for (const [p, q, l, h] of [[a - 0.07, a, 0, 2.17], [b, b + 0.07, 0, 2.17], [a, b, 2.1, 2.17]]) axis === 'x' ? boxy('wood', p, q, y + l, y + h, at - 0.125, at + 0.125, { s0: 0.7, turnGrain: h - l > q - p }) : boxy(at < 0 || at > 12 ? 'metal' : 'wood', at - 0.125, at + 0.125, y + l, y + h, p, q, { s0: 0.7, turnGrain: h - l > q - p });
  for (const [z, a, b] of [[7, 3.2, 6.8], [-15, 6.2, 9.8]]) { for (const [p, q] of [[-5.14, a], [b, 17.14]]) boxy('concrete', p, q, 2.4, 2.47, z - 0.14, z + 0.14, { s0: 0.9 }); for (const x of [a - 0.06, b - 0.04]) boxy('metal', x, x + 0.1, 0, 2.47, z - 0.13, z + 0.13, { s0: 0.7, turnGrain: true }); }      // coping, and steel posts beside the car gates
  for (const x of [-5, 17]) boxy('concrete', x - 0.14, x + 0.14, 2.4, 2.47, -14.86, 6.86, { s0: 0.9 });
  for (const z of [3, -12]) boxy('concrete', -2.14, 14.14, 4, 4.07, z - 0.14, z + 0.14, { s0: 0.9 }); for (const x of [-2, 14]) boxy('concrete', x - 0.14, x + 0.14, 4, 4.07, -11.86, 2.86, { s0: 0.9 });
  for (const d of LEVEL.doors) if (d.slide) { const z = d.at + d.inside * SLIDE_IN, w = d.to - d.from, a = Math.min(d.from, d.from + d.slide * w), b = Math.max(d.to, d.to + d.slide * w); boxy('metal', a, b, -0.02, 0.018, z - 0.03, z + 0.03, { tint: 0.7 }); }      // the rail they run on
  boxy('concrete', -0.2, 12.2, 5.98, 6.06, -10.2, 0.2, { s0: 0.8 });
  machines.ac(6.3, 4.9, 0.1);
  // The houses across each street. Positions run along the wall, 0 is its middle: shops [from, to], windows [x, y, lit] (lit 1 also shines into the street, 2 only glows), air conditioners [x, y]
  const windowLights = [], front = (x, z, turn, shops, windows, units) => {
    place(x, 0, z, turn);
    for (const [a, b] of shops) { boxy('roller', a, b, 0, 2.35, 0, 0.03, { s0: 0.6 }); boxy('metal', a - 0.08, b + 0.08, 2.35, 2.62, 0, 0.2, { s0: 0.8 }); boxy('metal', a - 0.08, a, 0, 2.35, 0, 0.07); boxy('metal', b, b + 0.08, 0, 2.35, 0, 0.07); }
    for (const [x, y, lit] of windows) { boxy(lit ? 'window' : 'glass', x, x + 0.9, y, y + 1.1, 0, 0.015, { fit: true, tint: 0.7 }); boxy('wood', x - 0.07, x + 0.97, y - 0.07, y, 0, 0.09); for (const a of [x - 0.48, x + 0.92]) { boxy('shutter', a, a + 0.46, y, y + 1.1, 0, 0.05, { fit: true }); slats(a, a + 0.46, y, y + 1.1, 0.05, 1); } if (lit === 1) windowLights.push(world([x + 0.45, y + 0.4, 0.6])); }
    for (const [x, y] of units) machines.ac(x, y, 0.01); free();
  };
  front(6, 15, Math.PI, [[-5.6, -2.8], [1.6, 4], [10, 12.6], [-14.5, -11.8]], [[-3, 3.4, 1], [-8.6, 1.3], [-12.6, 3.8], [1.2, 2.9], [7.3, 2.9], [14.6, 2.9]], [[8.8, 2.8], [-7.4, 3.2]]);
  front(6, -22, 0, [[-13.6, -11], [-3.2, -0.6], [8.2, 11]], [[2.6, 2.9, 1], [-7.4, 3.2], [-15.6, 2.9], [-2.4, 3.1], [9.2, 3.1], [14.5, 2.9]], [[-9.4, 2.9], [5.4, 2.8]]);
  front(-12, -3.5, Math.PI / 2, [[-9.8, -7.2], [3.4, 6]], [[-5.9, 1.5, 1], [0.6, 1.4], [8.4, 1.4]], [[-2.6, 2.8], [10.2, 2.9]]);
  front(24, -3.5, -Math.PI / 2, [[4.2, 6.8]], [[1.6, 1.5, 1], [-6.2, 1.4], [8, 1.4]], [[2.4, 2.9], [-8.6, 2.7]]);
  // the ends of the north and south street
  front(-20, -22, 0, [[0.6, 3.4]], [[1.6, 3, 2], [5.6, 1.2], [5.6, 3.1], [-7.2, 3]], [[4.1, 3]]); front(-20, -15, Math.PI, [[-5.6, -3]], [[-6.9, 4.9], [-3.2, 4.9], [2.6, 3.1, 2]], [[-3.4, 3]]);
  front(-20, 15, Math.PI, [[-6, -3.2]], [[-5, 3], [-0.8, 1.2], [-0.8, 3.1, 2], [4, 3]], [[1.6, 3]]); front(-20, 7, 0, [[2.4, 5]], [[5.9, 4.9], [2.4, 4.9], [-4, 3.1, 2]], [[2.6, 2.9]]);
  front(32, -22, 0, [[-5.4, -2.8]], [[-6.9, 1.3], [-4.4, 3], [-1, 3.1, 2], [3.6, 3.1]], [[-2.4, 3]]); front(32, -15, Math.PI, [[2.6, 5.2]], [[6, 4.9], [2.4, 4.9], [-3.8, 3, 2]], [[3.4, 2.9]]);
  front(32, 15, Math.PI, [[1, 3.8]], [[5.6, 1.3], [5.2, 3.2], [1.9, 3], [-3.6, 3.1, 2]], [[-0.6, 3]]); front(32, 7, 0, [[-4.4, -1.8]], [[-6.6, 1.3], [-6.6, 4.9], [-3, 4.9], [2, 3.1, 2], [5, 3.1]], [[-3.6, 2.9]]);
  // behind the roadblocks: the corners of the far side streets. Only what can be seen past the corner is dressed up
  front(-33, -22, 0, [[-1.6, 1]], [[-4, 3], [2.8, 3.1, 2]], [[1.4, 2.9]]); front(-33, 15, Math.PI, [[0.4, 3]], [[-3.4, 1.3], [-3.4, 3], [0.8, 3, 2]], []); front(45, -22, 0, [[-3.6, -1]], [[0.6, 1.2], [0.6, 3], [3, 3, 2]], []); front(45, 15, Math.PI, [[-1.2, 1.4]], [[2.6, 3.1, 2], [-3.8, 3]], [[-2.4, 3]]);
  front(-31, -11, -Math.PI / 2, [[-0.6, 2]], [[-2.8, 3], [0.4, 3.2]], []); front(-31, 3, -Math.PI / 2, [[-1.4, 1.2]], [[2.2, 3], [-0.6, 3]], []); front(43, -11, Math.PI / 2, [[-2, 0.6]], [[2.1, 3], [-1, 3.2]], []); front(43, 3, Math.PI / 2, [[-0.6, 2]], [[-2.8, 3], [0.2, 3.1]], []);
  front(-38, -3.5, Math.PI / 2, [[3, 5.6], [-6.2, -3.6]], [[6, 1.2], [6, 3.1], [2.6, 3.1, 2], [-5, 3.1], [-1.4, 3.1]], [[4.6, 3]]); front(50, -4, -Math.PI / 2, [[-5.8, -3.2], [2.6, 5.2]], [[-6.2, 3.2], [-3.4, 3.2, 2], [4.4, 3.2], [0.4, 3.2]], [[3, 3]]);
  // bullet holes, mostly around doors and windows
  for (const [x, y, z, k, s] of [[2.3, 1.5, 7.1, 1, 0.9], [7.6, 1.2, 7.1, 1, 1.1], [8.8, 1.7, 7.1, 1, 0.8], [1.2, 1, 7.1, 1, 0.9], [7.8, 1.5, 0.1, 1, 0.9], [3.6, 1.6, 0.1, 1, 0.8], [9.9, 1.9, 0.1, 1, 0.7], [3.9, 4.6, 0.1, 1, 0.8], [6.9, 4.4, 0.1, 1, 1], [10.5, 4.7, 0.1, 1, 0.9], [4, 3.5, 3.1, 1, 0.8], [8.6, 3.5, 3.1, 1, 0.8], [-1, 2, 15, -1, 1.2], [7.4, 2, 15, -1, 1.3], [12.6, 1.8, 15, -1, 1], [11.8, 1.7, 6.9, -1, 0.9], [5.2, 1.5, -15.1, -1, 0.9], [11, 1.3, -15.1, -1, 1], [6.4, 1.6, -10.1, -1, 0.9], [2.6, 1.4, 6.9, -1, 0.9], [7.6, 1.8, -0.1, -1, 0.7], [9, 1.7, -4.9, 1, 0.9]]) { const w = s / 2, Z = z + k * 0.004; face('holes', [[x - w, y - w, Z], [x + w, y - w, Z], [x + w, y + w, Z], [x - w, y + w, Z]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0.95, [0, 0, k]); }
  const pole = (x, z) => { tube('wood', [x, 3.4, z], 0.1, 6.8, 1, 6); boxy('wood', x - 0.7, x + 0.7, 6.2, 6.3, z - 0.05, z + 0.05); };
  const corners = [[-11.6, 14.6], [23.6, 14.6], [23.6, -21.6], [-11.6, -21.6]]; corners.forEach(([x, z], i) => { pole(x, z); const [a, b] = corners[(i + 1) % 4]; if (i % 2 === 0) for (const d of [-0.6, 0, 0.6]) cable([x + d, 6.3, z], [a + d, 6.3, b], 1.3 + d * 0.3);      /* none along the west and east street: they hung right in front of the windows upstairs */ cable([x, 6.2, z], [i === 0 || i === 3 ? 0 : 12, 5.7, i < 2 ? 0.1 : -10.1], 0.8); }); cable([4, 4.8, 15], [5, 5.4, 0.1], 1);
  // roofs and beyond: tanks, dishes, palms
  const tank = (x, y, z) => { for (const a of [-0.35, 0.35]) for (const b of [-0.35, 0.35]) boxy('metal', x + a - 0.03, x + a + 0.03, y, y + 0.6, z + b - 0.03, z + b + 0.03); tube('metal', [x, y + 1.15, z], 0.5, 1.1, 1, 9, { shade: 0.85 }); }, dish = (x, y, z) => { boxy('metal', x - 0.03, x + 0.03, y, y + 0.7, z - 0.03, z + 0.03); tube('paint', [x, y + 0.8, z + 0.08], 0.42, 0.1, 2, 9, { r2: 0.15, shade: 0.8 }); };
  tank(9.8, 6, -3); tank(-4, 5, 16.5); tank(-6, 6, -23.5); tank(-14, 7, 3); tank(25.8, 7, -11); dish(3, 6, -1.2); dish(4.6, 6, -1.6); dish(11, 6.5, 15.8); dish(8, 5, -22.7); dish(24.7, 7, 6);
  const palm = (x, z, h) => { tube('wood', [x, h / 2, z], 0.2, h, 1, 7, { r2: 0.13, shade: 0.7 }); leaves(x, h, z, 11, 2.4, 0.55, 0.3); leaves(x, h - 0.1, z, 7, 1.8, -0.5, 0.28); }; palm(-23.5, 0, 9.6); palm(35.4, -7.6, 9.8); palm(5, -28.5, 8.2); palm(20, 21.5, 8.8); palm(-24.5, -7.4, 8.8);
  // power lines along the new street ends, and the roadblocks
  for (const [x, z, from, end] of [[-19.8, 14.7, -11.6, -37.5], [31.8, -21.7, 23.6, 49.5], [-19.8, -21.7, -11.6, -37.5]]) { pole(x, z); const c = z > 0 ? 14.6 : -21.6; for (const d of [-0.6, 0, 0.6]) { cable([from + d, 6.3, c], [x + d, 6.3, z], 0.45 + d * 0.1); cable([x + d, 6.3, z], [end + d, 6.3, z], 1 + d * 0.2); } }
  for (const x of [-37.5, 49.5]) { for (const z of [-21.7, 14.7]) pole(x, z); for (const d of [-0.6, 0, 0.6]) cable([x + d, 6.3, -21.7], [x + d, 6.3, 14.7], 1.6 + d * 0.3); }
  // the yards you look into across the far side streets: coping, a gate, palms and a few roofs
  for (const [x, k, z0, z1, g] of [[-38, 1, -22, -11, -17.4], [-38, 1, 4, 15, 10], [50, -1, -22, -11, -19], [50, -1, 3, 15, 9.4]]) { boxy('concrete', x - 0.14, x + 0.14, 2.2, 2.27, z0, z1, { s0: 0.9 }); const a = x + k * 0.1, b = x + k * 0.15; boxy('gate', Math.min(a, b), Math.max(a, b), 0.03, 2.05, g, g + 1.2, { fit: true, s0: 0.8 }); for (const [p, q, l, h] of [[g - 0.08, g, 0, 2.12], [g + 1.2, g + 1.28, 0, 2.12], [g, g + 1.2, 2.05, 2.12]]) boxy('metal', Math.min(a, x + k * 0.19), Math.max(a, x + k * 0.19), l, h, p, q); }
  palm(-40.6, -19.6, 6.6); palm(-42.8, -15.6, 7.8); palm(-41, 7.2, 7.2); palm(-44, 12.6, 6.2); palm(53, -20.2, 7.4); palm(55.4, -15.4, 6.3); palm(52.8, 6.2, 6.4); palm(55.8, 12, 7.6);
  tank(-51.5, 4.6, -13.5); dish(-49.6, 4.6, -17.6); tank(-50.2, 5.4, 12.6); tank(61.2, 5.2, -20); dish(59.6, 4.6, 8.4); tank(-40, 5.6, -9.4); tank(52, 5.8, 1);
  street.car(-36.6, -12.6, Math.PI / 2, { ends: 'paint', doors: 'paint' }); street.car(48.7, 4.2, -Math.PI / 2, { ends: 'paintBlue', doors: 'paint' });
  const debris = makeRoadblocks({ face, boxy, world, way: d => M ? sub(M(d), M([0, 0, 0])) : d, place, free, cable, ...street });
  makeRuins({ face, boxy, pillow, world, way: d => M ? sub(M(d), M([0, 0, 0])) : d, place, free, frame, debris });

  // --- hall: rug, picture frames, wires, sandals ---
  flat('rug', 9.1, -2.5, 1.7, 2.6, 0.06, 0.8, 0.008);
  for (const [x, z, y, h, k] of [[11.9, -1.45, 1.55, 0.4, -1], [6.1, -4.3, 1.5, 0.5, 1]]) {      // pictures: k is the direction they face
    const pic = (name, a, b, inset, w, tint) => boxy(name, Math.min(x + k * a, x + k * b), Math.max(x + k * a, x + k * b), y + inset, y + h - inset, z - w, z + w, { tint }); pic('wood', 0, 0.03, 0, 0.28, 0.7); pic('paint', 0.028, 0.038, 0.05, 0.23, 0.75); pic('fabric', 0.034, 0.042, 0.12, 0.14, 0.7);
  }
  boxy('gun', 6.1, 6.13, 2.2, 2.225, -5, 0, { tint: 0.8 }); boxy('metal', 6.1, 6.2, 1.35, 1.75, -0.75, -0.4); boxy('gun', 6.13, 6.15, 1.75, 2.2, -0.6, -0.57);
  for (const [x, z, t] of [[8, -0.35, 0.2], [8.14, -0.33, -0.1], [7.5, -0.4, 1]]) { place(x, 0, z, t); boxy('rubber', -0.045, 0.045, 0, 0.03, -0.12, 0.12); boxy('fabric', -0.05, 0.05, 0.03, 0.06, 0.02, 0.05); free(); }

  // --- furniture in all rooms, and the rugs ---
  makeFurniture({ face, world, way: d => M ? sub(M(d), M([0, 0, 0])) : d, boxy, pillow, place, free });
  flat('rug', 3.1, -3, 2.2, 3, Math.PI / 2, 0.75, 0.008); flat('rug', 3.3, -7.3, 1.5, 2.2, 0.12, 0.6, 3.008); flat('rug', 3.1, -2.6, 1.4, 2.1, Math.PI / 2 - 0.08, 0.65, 3.008);
  machines.drum(18.6, 13.7); build(); for (const k in heap) delete heap[k];      // about 100 MB that nothing needs any more
  // a burning drum at the far end of the street
  const flames = [0, 1.57].map(a => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1), new THREE.MeshBasicMaterial({ map: tex.fire, alphaTest: 0.5, side: THREE.DoubleSide, fog: false })); m.position.set(18.6, 1.32, 13.7); m.rotation.y = a; scene.add(m); return m; }), fireLight = new THREE.PointLight(0xff8a3c, 1.4, 9, 1.4); fireLight.position.set(18.4, 1.7, 13.5); scene.add(fireLight);

  // --- light bulbs on wires ---
  const glow = new THREE.SpriteMaterial({ map: tex.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), bulb = new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), gateGlow = glow.clone(), gateBulb = bulb.clone(), lamps = [], gates = [], panes = [], openings = [];
  glow.defines = { NO_SNAP: '' }; gateGlow.defines = { NO_SNAP: '' };      // without this the texture warping in psx.js makes the glow invisible
  for (let [x, y, z, gate] of LEVEL.lamps) {
    if (gate) {      // on a bracket above a gate, hanging a little towards the street. It shines over the wall on both sides, so it needs no shadows
      const wx = x; x += x < 6 ? -0.38 : 0.38;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), gateBulb), s = new THREE.Sprite(gateGlow), l = new THREE.PointLight(0, 0, LOOK.gateReach, 1.4); gates.push(l); m.position.set(x, y, z); s.position.set(x, y, z); s.scale.setScalar(0.8); l.position.set(x, y, z); scene.add(m, s, l); addBox({ x0: wx - 0.025, x1: wx + 0.025, y0: 2.45, y1: y + 0.16, z0: z - 0.025, z1: z + 0.025 }, 'metal'); addBox({ x0: Math.min(wx, x), x1: Math.max(wx, x), y0: y + 0.12, y1: y + 0.16, z0: z - 0.02, z1: z + 0.02 }, 'metal'); addBox({ x0: x - 0.13, x1: x + 0.13, y0: y + 0.09, y1: y + 0.12, z0: z - 0.13, z1: z + 0.13 }, 'metal'); continue;
    }
    const top = y > 3 ? 5.8 : 2.8, by = top - 0.42, m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), bulb), s = new THREE.Sprite(glow); m.position.set(x, by, z); s.position.set(x, by, z); s.scale.setScalar(0.7); scene.add(m, s); cable([x, by + 0.04, z], [x, top, z], 0);
    const l = new THREE.PointLight(0, 0, LOOK.lampReach, 1.4); l.position.set(x, by - 0.1, z); scene.add(l); lamps.push(l); blocked(l);
  }
  function blocked(l) {      // walls, floors, doors and people stop the light
    l.castShadow = true; l.shadow.mapSize.setScalar(LIGHT ? LIGHT.lamp : 512); l.shadow.camera.near = 0.06; l.shadow.bias = LIGHT ? -0.003 : -0.0015; l.shadow.normalBias = LIGHT ? 0.03 : 0.01; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
  }
  for (const p of windowLights) { const l = new THREE.PointLight(0, 0, LOOK.windowReach, 1.4); l.position.set(...p); scene.add(l); panes.push(l); }
  const shaded = [...lamps]; for (const [x, y, z, k] of [[3.1, 4.7, -9.4, 1], [9.1, 4.7, -0.6, 1], [7.7, 2.2, -5.5, 0.6]]) {      // back bedroom window, landing window, and a little light from the hall into the stair room
    const l = new THREE.PointLight(0, 0, LOOK.duskReach, 1.2); openings.push([l, k]); l.position.set(x, y, z); scene.add(l); blocked(l); shaded.push(l); }
  // Lamp shadows are only redrawn when a door or a person near that lamp moves, one lamp per frame, to keep the game fast
  const seen = shaded.map(() => ({ key: '', until: 0 })); let turn = 0;
  function refreshLamps(time) {
    const doors = LEVEL.doors.map(d => d.swing.toFixed(2)).join();
    shaded.forEach((l, i) => { const p = l.position, key = doors + targets.filter(t => Math.hypot(t.x - p.x, t.y + 1 - p.y, t.z - p.z) < LOOK.lampReach + 0.5).map(t => `${t.x.toFixed(2)},${t.z.toFixed(2)},${(t.rot || 0).toFixed(1)},${!!t.down}`).join(); if (key !== seen[i].key) { seen[i].key = key; seen[i].until = time + 2.5; } });
    for (let k = 1; k <= shaded.length; k++) { const i = (turn + k) % shaded.length; if (time < seen[i].until) { shaded[i].shadow.needsUpdate = true; turn = i; break; } }
  }
  // --- sky, sun and haze ---
  scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0, 1, 2);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 52, 24, 1, true), new THREE.MeshBasicMaterial({ map: tex.sky, side: THREE.BackSide, fog: false, depthWrite: false })); dome.position.y = 24.5; dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
  const lid = new THREE.Mesh(new THREE.CircleGeometry(70, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); lid.rotation.x = -Math.PI / 2; lid.position.y = 50; lid.renderOrder = -1; scene.add(lid);
  const air = new THREE.HemisphereLight(); scene.add(air);
  const sun = new THREE.DirectionalLight(); sun.target.position.set(6, 0, -3.5); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(LIGHT ? LIGHT.sun : 2560); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -41, right: 41, top: 37, bottom: -37, near: 1, far: 115 });
  // --- time of day: only colours and strengths change, so switching is instant ---
  let T = TIMES.night, shadows = null; const toSun = [0, 1, 0];
  const veils = {};      // Test look: the painted sky with fog over it, made when first needed
  function veiled(t) {
    if (veils[t.picture]) return veils[t.picture]; const from = tex[t.picture], c = document.createElement('canvas'); c.width = from.image.width; c.height = from.image.height; const g = c.getContext('2d');
    g.drawImage(from.image, 0, 0); g.globalAlpha = 1 - t.veil; g.fillStyle = '#' + new THREE.Color(t.fog).getHexString(); g.fillRect(0, 0, c.width, c.height);
    const out = veils[t.picture] = from.clone(); out.source = new THREE.Source(c); out.needsUpdate = true; return out;
  }
  let foggy = false;      // is the fog over the sky now? Not through the night vision goggles, where a grey sky would glare
  function paintSky() {
    foggy = !!PSX.bleak.value && !night.level.value; dome.material.map = foggy ? veiled(T) : tex[T.picture]; dome.material.color.setScalar(foggy ? 1 : T.skyLight);
    lid.material.color.set(T.top); if (foggy) lid.material.color.lerp(new THREE.Color(T.fog), 1 - T.veil); else lid.material.color.multiplyScalar(T.skyLight);
  }
  function setTime(name) {
    const bleak = PSX.bleak.value; T = bleak ? { ...TIMES[name], ...BLEAK[name] } : TIMES[name]; const lit = (l, colour, power) => { l.color.set(colour); l.intensity = power; };
    scene.fog.color.set(T.fog); scene.fog.near = T.fogNear; scene.fog.far = T.fogFar; scene.background.set(T.fog); paintSky();
    air.color.set(T.sky); air.groundColor.set(T.bounce); air.intensity = T.ambient; lit(sun, T.sun, T.sunPower); sun.position.set(...T.sunFrom.map((v, i) => v * 2.1 + [6, 0, -3.5][i])); sun.shadow.needsUpdate = true; if (shadows) shadows.again(); new THREE.Vector3(...T.sunFrom).normalize().toArray(toSun);
    for (const l of lamps) lit(l, T.lamp, T.lampPower); for (const l of gates) lit(l, T.lamp, T.gatePower); for (const l of panes) lit(l, T.window, T.windowPower); for (const [l, k] of openings) lit(l, T.dusk, T.duskPower * k);
    mat('window').color.set(T.pane); glow.opacity = T.halo[0]; gateGlow.opacity = T.halo[1]; gateBulb.color.set(T.gatePower ? 0xffe2a8 : 0x8a8470);
  }
  setTime('night');

  // --- doors swing on a hinge, with their own panel picture ---
  function door(d) {
    if (d.slide) {      // two steel panels in a frame, hanging behind the wall
      const w = d.to - d.from, g = new THREE.Group(); g.position.set(d.from, d.y, d.at + d.inside * SLIDE_IN); const bar = (x0, x1, y0, y1, z = 0.045) => addBox({ x0, x1, y0, y1, z0: -z, z1: z }, 'metal', g);
      for (const i of [0, 1, 2]) { const p = (w + 0.2) / 3, m = new THREE.Mesh(new THREE.BoxGeometry(p, d.h - 0.06, 0.05, 2, 4, 1), mat('gate', false)); m.position.set(-0.1 + p * (i + 0.5), d.h / 2 + 0.02, 0); m.castShadow = m.receiveShadow = true; g.add(m); }
      for (const y of [0.05, 1.2, d.h - 0.08]) bar(-0.1, w + 0.1, y, y + 0.08); for (const x of [-0.1, w / 2 - 0.04, w + 0.02]) bar(x, x + 0.08, 0.05, d.h); const x = d.slide > 0 ? 0.12 : w - 0.34; bar(x, x + 0.22, 0.95, 1.3, 0.075);      // the lock
      d.mesh = g; scene.add(g); return;
    }
    const w = d.to - d.from, hinge = new THREE.Group(), name = /gate/.test(d.name) ? 'gate' : 'door'; if (d.axis === 'x') hinge.position.set(d.from, d.y, d.at); else { hinge.position.set(d.at, d.y, d.from); hinge.rotation.y = -Math.PI / 2; }
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, d.h - 0.02, 0.06, 2, 4, 1), mat(name, false)); leaf.position.set(w / 2, d.h / 2, 0); leaf.castShadow = leaf.receiveShadow = true; hinge.add(leaf);
    if (name === 'door') for (const s of [-1, 1]) for (const [y0, y1] of [[0.07, 0.42], [0.5, 0.94]]) for (const x0 of [0.1, 0.55]) {      // raised panels
      const X0 = x0 * w + 0.03, X1 = (x0 + 0.35) * w - 0.03, Y0 = y0 * d.h + 0.035, Y1 = y1 * d.h - 0.035, g = new THREE.BoxGeometry(X1 - X0, Y1 - Y0, 0.012), q = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < q.count; i++) { if (q.getZ(i) * s > 0) q.setXY(i, q.getX(i) - Math.sign(q.getX(i)) * 0.018, q.getY(i) - Math.sign(q.getY(i)) * 0.018); u.setXY(i, x0 + 0.06 + (q.getX(i) / (X1 - X0) + 0.5) * 0.23, y0 + 0.05 + (q.getY(i) / (Y1 - Y0) + 0.5) * (y1 - y0 - 0.1)); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(name, false)); m.position.set((X0 + X1) / 2, (Y0 + Y1) / 2, s * 0.036); m.castShadow = m.receiveShadow = true; hinge.add(m);
    }
    addBox({ x0: w - 0.16, x1: w - 0.08, y0: 1, y1: 1.06, z0: -0.08, z1: 0.08 }, 'metal', hinge); d.mesh = hinge; scene.add(hinge);
  }
  LEVEL.doors.forEach(door);
  let frames = 0; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;      // the faint sun shadows are redrawn every third frame, which saves a lot of time
  function update(time) { if (foggy !== (!!PSX.bleak.value && !night.level.value)) paintSky(); const f = Math.floor(time * 12), n = k => Math.abs(Math.sin(f * 12.9 + k * 4.1) * 437.5) % 1; flames.forEach((m, i) => { m.scale.set((n(i) < 0.5 ? -1 : 1) * (0.8 + n(i + 2) * 0.35), 0.8 + n(i + 4) * 0.4, 1); m.position.y = 0.85 + 0.5 * m.scale.y; }); fireLight.intensity = (1.1 + n(9) * 0.6) * T.fire; if (!LIGHT || frames % 3 === 1) refreshLamps(time); if (frames++ % (LIGHT ? LIGHT.every : 3) === 0) sun.shadow.needsUpdate = true; }
  update(0);
  // how much direct light reaches a spot, and how much of it is warm. Walls and closed doors block it. Used for the gun and hands
  const points = []; scene.traverse(o => { if (o.isPointLight) points.push(o); });
  function lightAt(x, y, z) {
    let level = T.base, warm = 0, sunny = false; const add = (v, w) => { level += v; warm += v * w; };
    for (const l of points) { const p = l.position, d = [p.x - x, p.y - y, p.z - z], r = Math.hypot(...d); if (l.intensity && r < l.distance && (r < 0.1 || shootRay([x, y, z], d.map(v => v / r), true).t > r - 0.05)) add(l.intensity * (1 - r / l.distance) ** l.decay, l.color.r > l.color.b * 1.3 ? 1 : 0); }
    if (shootRay([x, y, z], toSun, true).kind === 'miss') { add(T.sunPower, 0); sunny = true; }
    return { level, warm: level ? warm / level : 0, gun: T.gun, sun: sunny ? T.gunSun : null };
  }
  return { mat, update, setTime, keepShadows(renderer) { shadows = makeShadows(renderer, scene, sun); }, mats, addBox, sun, lamps, tex, lightAt, pieces: solid, points };
}
