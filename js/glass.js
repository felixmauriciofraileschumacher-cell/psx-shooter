// Glass in the windows of the house, and the light bulbs (at the bottom of the rules).
// Windows: The first bullet cracks a pane, the second one shatters it. Bullets always go straight through, and nobody's view is blocked.
// hear: how far away enemies hear it, in metres [crack, shatter] (through walls 65% of that). bulb: how close to its middle a bullet has to pass in metres (it is 0.05 thick), how far away enemies hear it burst, its pieces, and the seconds it flashes before it is dark. clear: how much the dusty glass hides [middle, corners], 0 = nothing. shards: pieces that fall out of a pane of one square metre.
const GLASS = { hear: [3, 6], clear: [0.13, 0.5], shards: 46, bulb: { hit: 0.07, hear: 4, shards: 16, flash: 0.07 } };
// [axis, position of the wall, from, to, height of the sill, at the start]. All are 1.1 metres high. js/art.js puts the frames around them
const WINDOWS = [
  ['x', 0, 10.4, 11.4, 1, 'whole'], ['x', 0, 4.4, 5.4, 4, 'broken'], ['x', 0, 8.4, 9.8, 4, 'whole'],
  ['x', -10, 2.5, 3.7, 1, 'whole'], ['x', -10, 2.5, 3.7, 4, 'whole'], ['x', -10, 8.4, 9.6, 4, 'empty'],
  ['z', 0, -3, -2, 1, 'whole'], ['z', 12, -3.2, -2.2, 1, 'broken'], ['z', 0, -3, -2, 4, 'empty'], ['z', 12, -7.6, -6.6, 4, 'whole']];
const panes = WINDOWS.map(([axis, at, from, to, y, start]) => ({ axis, at, from, to, y, h: 1.1, start, state: start, hit: null, dir: null }));      // state: whole, cracked, broken or empty. hit: [along, up] of the last bullet, dir: its direction
const resetGlass = () => { for (const p of panes) { p.state = p.start; p.hit = p.dir = null; } for (const b of bulbs) { b.broken = false; b.dir = null; } };
// The light bulbs: in the house they hang on a wire below the ceiling, at the quiet gates (gate) on a bracket on the street side. One bullet breaks a bulb and its light is gone until the next mission. js/art.js makes them and adds show(strength). Other lights (street windows, burning drum) can't be shot
const bulbs = LEVEL.lamps.map(([x, y, z, gate]) => ({ at: gate ? [x + (x < 6 ? -0.38 : 0.38), y, z] : [x, (y > 3 ? 5.8 : 2.8) - 0.42, z], gate: !!gate, broken: false, dir: null, shown: false, flash: 0, show: null }));
function shootBulbs(o, d, far, from) {
  for (const b of bulbs) {
    if (b.broken) continue; const t = b.at.reduce((s, v, i) => s + (v - o[i]) * d[i], 0); if (t < 0 || t > far || Math.hypot(...b.at.map((v, i) => o[i] + d[i] * t - v)) > GLASS.bulb.hit) continue;
    b.broken = true; b.dir = d; life.events.push({ type: 'bulb', at: b.at }); makeNoise(b.at[0], b.at[1] > 3 ? 3 : 0, b.at[2], GLASS.bulb.hear, from);
  }
}
// where the noise of a window comes from: on the floor just inside it, `u` metres along the pane. Also used by map.html
const glassSpot = (p, u) => { const n = p.axis === 'x' ? 2 : 0, s = [0, p.y - 1, 0]; s[2 - n] = p.from + u; s[n] = p.at + (p.at < -5 || p.at === 0 && p.axis === 'z' ? 0.7 : -0.7); return s; };
// call this for every bullet, before its own noise: o = where it starts, d = its direction, far = where it stops
function shootGlass(o, d, far, from) {
  shootBulbs(o, d, far, from);
  for (const p of panes) {
    if (p.state !== 'whole' && p.state !== 'cracked') continue;
    const n = p.axis === 'x' ? 2 : 0, a = 2 - n, t = (p.at - o[n]) / d[n]; if (!(t > 0 && t < far)) continue;
    const u = o[a] + d[a] * t - p.from, v = o[1] + d[1] * t - p.y; if (u < 0 || v < 0 || u > p.to - p.from || v > p.h) continue;
    const broken = p.state === 'cracked', at = [0, p.y + v, 0]; at[a] = p.from + u; at[n] = p.at;
    p.state = broken ? 'broken' : 'cracked'; p.hit = [u, v]; p.dir = d;
    life.events.push({ type: 'glass', broken, at });
    makeNoise(...glassSpot(p, u), GLASS.hear[+broken], from);      // enemies come and look just inside the window
  }
}

function makeGlass(scene) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rand = (a, b) => a + rnd() * (b - a), DOT = 110;      // DOT: picture dots per metre
  const material = (map, extra) => new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });
  // Glass also catches light from the other side, so it counts as facing up, seen from both sides: a lamp behind it lights the cracks too
  const through = g => { const n = g.attributes.position.count, i = g.index ? [...g.index.array] : [...Array(n).keys()], back = []; for (let k = 0; k < i.length; k += 3) back.push(i[k], i[k + 2], i[k + 1]); g.setIndex([...i, ...back]); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(n).fill([0, 1, 0]).flat(), 3)); return g; }, clear = m => { m.side = THREE.FrontSide; m.defines = { ...m.defines, NO_SLIDE: '' }; return m; };
  // --- the pane: dust, dirt in the corners, faint streaks of reflected light, and the cracks ---
  function paint(q) {
    const { ctx: g, w, h, p } = q, img = g.createImageData(w, h), W = w / DOT, H = h / DOT; seed = 100 + q.i * 37; const slant = rand(0.2, 0.7) * W, grain = [...Array(w * h)].map(rnd);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / DOT, v = y / DOT, edge = Math.min(u, W - u, v * 1.4, (H - v) * 0.8), dirt = Math.max(0, 1 - edge / 0.24) ** 2, k = y * w + x, run = grain[x] > 0.86 ? 0.07 * (v / H) : 0, s = u + v * 0.55 - slant, shine = s > 0 && s < 0.13 || s > 0.19 && s < 0.23 ? 0.09 : 0;
      const a = GLASS.clear[0] + (GLASS.clear[1] - GLASS.clear[0]) * dirt * (0.6 + 0.6 * grain[k]) + run + shine + (grain[(k * 7) % grain.length] > 0.985 ? 0.12 : 0), l = shine ? 215 : 150 - 45 * dirt;
      img.data.set([l, l * 0.98, l * (shine ? 0.98 : 0.8), Math.min(1, a) * 255], k * 4);
    }
    g.putImageData(img, 0, 0);
    if (p.hit && p.state === 'cracked') {
      const X = p.hit[0] * DOT, Y = (H - p.hit[1]) * DOT, n = 13, rays = []; seed = 1 + Math.floor(X * 31 + Y * 977);
      for (let i = 0; i < n; i++) { let a = (i + rand(-0.35, 0.35)) / n * 6.283, x = X, y = Y; const pts = [[x, y]], long = (i % 3 ? rand(0.1, 0.4) : 2) * DOT; for (let r = 0; r < long; ) { const step = rand(5, 13); r += step; a += rand(-0.2, 0.2); x += Math.cos(a) * step; y += Math.sin(a) * step; pts.push([x, y]); if (x < 0 || y < 0 || x > w || y > h) break; } rays.push(pts); }
      const line = (pts, colour, wide) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
      const haze = g.createRadialGradient(X, Y, 2, X, Y, 26); haze.addColorStop(0, 'rgba(225,228,224,.62)'); haze.addColorStop(1, 'rgba(225,228,224,0)'); g.fillStyle = haze; g.fillRect(0, 0, w, h);
      const rings = [1, 2, 4].map(k => rays.map(r => r[Math.min(k, r.length - 1)])); for (const r of rings) for (let i = 0; i < n; i++) if (rnd() < 0.7) line([r[i], r[(i + 1) % n]], 'rgba(228,232,228,.7)', 1);
      for (const r of rays) { line(r.map(([x, y]) => [x + 1, y + 1]), 'rgba(30,34,32,.5)', 1); line(r, 'rgba(236,240,236,.88)', 1.2); }
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(X, Y, 2.4, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';      // the bullet hole
    }
    q.map.needsUpdate = true;
  }
  const edgeMat = clear(material(null, { color: 0xb4bcae, opacity: 0.5 })), views = panes.map((p, i) => {
    const W = p.to - p.from, H = p.h, c = document.createElement('canvas'), group = new THREE.Group(); c.width = Math.round(W * DOT); c.height = Math.round(H * DOT); const map = new THREE.CanvasTexture(c); map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
    if (p.axis === 'x') group.position.set(p.from, p.y, p.at); else { group.position.set(p.at, p.y, p.from); group.rotation.y = -Math.PI / 2; }
    const sheet = new THREE.PlaneGeometry(W, H, 3, 3); sheet.translate(W / 2, H / 2, 0); const whole = new THREE.Mesh(through(sheet), clear(material(map))); whole.receiveShadow = true;
    // sharp pieces that stay in the frame
    seed = 900 + i * 71; const pos = [], spike = (ax, ay, bx, by, nx, ny, low) => { const deep = rnd() < 0.24 ? 0 : (rnd() < 0.25 ? rand(0.14, 0.26) : rand(0.03, 0.11)) * low, k = rand(-0.3, 1.3); if (deep) pos.push(ax, ay, 0, bx, by, 0, ax + (bx - ax) * k + nx * deep, ay + (by - ay) * k + ny * deep, 0); };
    for (const [x0, y0, x1, y1, nx, ny, low] of [[0, 0, W, 0, 0, 1, 1], [0, H, W, H, 0, -1, 0.7], [0, 0, 0, H, 1, 0, 0.9], [W, 0, W, H, -1, 0, 0.9]]) { const long = Math.hypot(x1 - x0, y1 - y0); for (let d = 0; d < long; ) { const e = Math.min(long, d + rand(0.06, 0.2)); spike(x0 + (x1 - x0) * d / long, y0 + (y1 - y0) * d / long, x0 + (x1 - x0) * e / long, y0 + (y1 - y0) * e / long, nx, ny, low); d = e; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); through(g); const left = new THREE.Mesh(g, edgeMat); left.receiveShadow = true;
    group.add(whole, left); scene.add(group); return { i, p, ctx: c.getContext('2d'), w: c.width, h: c.height, map, whole, left, group, shown: null };
  });

  // --- falling pieces: one mesh with many copies. They stay on the ground ---
  const MOST = 700, piece = new THREE.BufferGeometry(); piece.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.4, 0.55, 0, -0.25, -0.05, 0, 0.6], 3)); piece.computeVertexNormals();
  const heap = new THREE.InstancedMesh(piece, material(null, { color: 0xccd4c8, opacity: 0.62 }), MOST), free = new THREE.Object3D(); heap.count = 0; heap.frustumCulled = false; heap.receiveShadow = true; scene.add(heap);
  const falling = []; let next = 0;
  function drop(at, v, size) {
    const s = { slot: next, at, v, size: [size, 1, size * (0.6 + Math.random() * 0.7)], turn: [0, 1, 2].map(() => Math.random() * 6), spin: [0, 1, 2].map(() => (Math.random() - 0.5) * 16), time: 0 }; const old = falling.findIndex(f => f.slot === next); if (old >= 0) falling.splice(old, 1);
    next = (next + 1) % MOST; heap.count = Math.max(heap.count, s.slot + 1); falling.push(s); place(s);
  }
  const place = s => { free.position.set(...s.at); free.rotation.set(...s.turn); free.scale.set(...s.size); free.updateMatrix(); heap.setMatrixAt(s.slot, free.matrix); heap.instanceMatrix.needsUpdate = true; };
  function burst(q, all) {
    const { p } = q, W = p.to - p.from, r = n => (Math.random() - 0.5) * n, number = all ? Math.round(GLASS.shards * W * p.h) : 6;
    for (let i = 0; i < number; i++) {
      const u = all ? Math.random() * W : p.hit[0] + r(0.06), v = all ? Math.random() * p.h : p.hit[1] + r(0.06), near = all ? Math.max(0, 1 - Math.hypot(u - p.hit[0], v - p.hit[1]) / 0.6) : 0.5, push = r(0.9) + near * (Math.random() < 0.8 ? 2.6 : -1.2), at = [0, p.y + v, 0], n = p.axis === 'x' ? 2 : 0; at[2 - n] = p.from + u; at[n] = p.at;
      const vel = p.dir.map(d => d * push); vel[1] += Math.random() * 0.7 * near; vel[0] += r(0.5); vel[2] += r(0.5); drop(at, vel, all ? 0.03 + Math.random() ** 2 * 0.13 : 0.012 + Math.random() * 0.02);
    }
  }
  function pop(b) {      // thin glass: small pieces in all directions, most of them along with the bullet
    const r = n => (Math.random() - 0.5) * n; for (let i = 0; i < GLASS.bulb.shards; i++) { const way = [r(2), r(2), r(2)], push = Math.random() * 1.6; drop(b.at.map((v, k) => v + way[k] * 0.03), way.map((v, k) => v * 0.9 + b.dir[k] * push), 0.012 + Math.random() * 0.022); }
  }
  function show(q) {
    const { p, shown } = q, now = p.state; q.shown = now; q.whole.visible = now === 'whole' || now === 'cracked'; q.left.visible = now === 'broken';
    if (q.whole.visible) paint(q); if (p.hit && (now === 'cracked' || now === 'broken') && shown) burst(q, now === 'broken');
  }
  function update(dt) {
    if (views.some(q => q.shown !== q.p.state && !q.p.hit) || bulbs.some(b => b.shown && !b.broken)) { falling.length = 0; heap.count = next = 0; }      // a new mission: sweep up
    for (const q of views) if (q.shown !== q.p.state) show(q);
    for (const b of bulbs) {
      if (b.shown !== b.broken) { b.shown = b.broken; b.flash = b.broken ? GLASS.bulb.flash : 0; b.show(b.broken ? 1.7 : 1); if (b.broken) pop(b); }
      else if (b.flash > 0 && (b.flash -= dt) <= 0) b.show(0);
    }
    for (let i = falling.length; i--;) {
      const s = falling[i], sp = Math.hypot(...s.v) || 1; s.time += dt; s.v[1] -= 9.8 * dt; const dir = s.v.map(v => v / sp), h = shootRay(s.at, dir, true);
      if (h.t <= sp * dt + 0.012 && h.n) {
        if (h.n[1] > 0.5 || s.time > 4) { s.at = h.p.map((v, k) => v + h.n[k] * (0.004 + s.slot % 9 * 0.0004)); s.turn = [0, s.turn[1], 0]; place(s); falling.splice(i, 1); continue; }
        for (let k = 0; k < 3; k++) if (h.n[k]) s.v[k] *= -0.2;      // bounces off a wall
      } else for (let k = 0; k < 3; k++) { s.at[k] += s.v[k] * dt; s.turn[k] += s.spin[k] * dt; }
      if (s.time > 6) falling.splice(i, 1); else place(s);
    }
  }
  update(0);
  return { update, views, heap, falling };
}
