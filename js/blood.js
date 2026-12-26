// Blood: spray, droplets that leave marks, splatter on the wall behind, and a pool under the body.
const BLOOD = {
  body: { drops: 28, speed: 3.3, mist: 8, reach: 2.8, marks: 16, size: 0.07 },
  head: { drops: 46, speed: 4.6, mist: 16, reach: 3.5, marks: 28, size: 0.1 },
  pool: 0.42, headPool: 0.6, poolTime: 5, most: 260,        // pool sizes in metres, seconds to spread, most marks kept
};
function makeBlood(scene) {
  const lit = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
  const wet = lit(0x6c0808, { emissive: 0x180101 }), flat = { polygonOffset: true, polygonOffsetFactor: -6, depthWrite: false };
  const stains = [lit(0x6e0c0c, flat), lit(0x560808, flat), lit(0x820f0f, flat)], cube = new THREE.BoxGeometry(1, 1, 1);
  const blob = n => { n *= 2; const g = new THREE.CircleGeometry(1, n), p = g.attributes.position; for (let i = 1; i < p.count - 1; i++) { const r = 0.7 + Math.random() * 0.45; p.setXY(i, p.getX(i) * r, p.getY(i) * r); } p.setXY(p.count - 1, p.getX(1), p.getY(1)); return g; };
  const blobs = [blob(6), blob(7), blob(9)], pools = [blob(11), blob(13)];
  const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const mistMat = lit(0x700c0c, { emissive: 0x1c0202, transparent: true, opacity: 0.75, depthWrite: false });
  // hidden samples, so the graphics card prepares these materials while loading and not at the first hit
  for (const m of [mistMat, wet, ...stains]) { const o = new THREE.Mesh(cube, m); o.visible = false; o.receiveShadow = true; scene.add(o); }
  const drops = [], mists = [], marks = [], growing = []; let layer = 0;

  function mark(p, n, w, h, spin, geo = pick(blobs)) {
    const m = new THREE.Mesh(geo, pick(stains)); layer = (layer + 1) % 40; const off = 0.004 + layer * 0.0001;
    m.position.set(p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off); m.lookAt(m.position.x + n[0], m.position.y + n[1], m.position.z + n[2]); m.rotateZ(spin); m.scale.set(w, h, 1); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
    marks.push(m); if (marks.length > BLOOD.most) scene.remove(marks.shift()); return m;
  }
  // true if there is still wall or floor behind this point, so marks never hang in the air
  const backed = (p, n) => { const h = shootRay(p.map((v, i) => v + n[i] * 0.05), n.map(v => -v), true); return h.kind === 'wall' && Math.abs(h.t - 0.05) < 0.01; };

  function splatter(at, dir, set) {
    const hit = shootRay(at, dir, true); if (hit.kind !== 'wall' || !hit.n || hit.t > set.reach) return;
    const n = hit.n, up = Math.abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], across = [n[1] * up[2] - n[2] * up[1], n[2] * up[0] - n[0] * up[2], n[0] * up[1] - n[1] * up[0]], wide = 0.12 + hit.t * 0.16;
    for (let i = 0; i < set.marks; i++) {
      const a = rand(0, 6.283), r = i < 3 ? rand(0, 0.06) : wide * Math.sqrt(Math.random()) * 1.5, u = Math.cos(a) * r, v = Math.sin(a) * r, p = hit.p.map((q, k) => q + across[k] * u + up[k] * v); if (!backed(p, n)) continue;
      const s = set.size * (i < 3 ? rand(0.9, 1.6) : rand(0.2, 0.7)); mark(p, n, s * rand(1, 1.8), s, a);
      if (Math.abs(n[1]) < 0.5 && i < (set === BLOOD.head ? 8 : 4)) {      // runs down the wall
        const m = mark(p, n, s * 0.16, 0.001, 0), len = rand(0.08, 0.34); growing.push({ m, t: 0, time: rand(1.5, 4), step(k) { m.scale.y = len * k + 0.001; m.position.y = p[1] - len * k; } });
      }
    }
  }
  return {
    // p: where the bullet struck, dir: its direction
    hit(p, dir, head) {
      const set = head ? BLOOD.head : BLOOD.body;
      for (let i = 0; i < set.drops; i++) {
        const back = i % 4 === 0 ? -0.45 : 1, s = rand(0.01, head ? 0.042 : 0.028), wide = head ? 0.55 : 0.4, v = dir.map((d, k) => (d * back * rand(0.25, 1) + rand(-wide, wide) + (k === 1 ? rand(0.05, head ? 0.6 : 0.35) : 0)) * set.speed);
        const o = new THREE.Mesh(cube, wet); o.scale.set(s, s, s * rand(1, 2.6)); o.position.set(...p); scene.add(o); drops.push({ o, v, s, life: 2 });
      }
      for (let i = 0; i < set.mist; i++) {
        const o = new THREE.Mesh(cube, mistMat.clone()); o.position.set(...p); o.rotation.set(rand(0, 3), rand(0, 3), 0); scene.add(o);
        mists.push({ o, v: dir.map(d => d * rand(0.4, head ? 2.4 : 1.4) + rand(-0.5, 0.5)), size: rand(0.05, head ? 0.24 : 0.15), t: 0, time: rand(0.2, head ? 0.5 : 0.32) });
      }
      splatter(p, dir, set);
    },
    // a pool that spreads under the body once it has landed
    pool(t) {
      const head = t.hurt.part === 'head', at = (head ? t.body.head : t.body.torso).getWorldPosition(new THREE.Vector3()); if (!head) at.lerp(t.body.head.getWorldPosition(new THREE.Vector3()), 0.5);
      const down = shootRay([at.x, at.y + 0.3, at.z], [0, -1, 0], true); if (down.kind !== 'wall') return;
      let r = (head ? BLOOD.headPool : BLOOD.pool) * rand(0.85, 1.15); const n = [0, 1, 0];
      for (let a = 0; a < 6.2; a += 0.785) while (r > 0.12) { const q = [down.p[0] + Math.cos(a) * r * 1.1, down.p[1], down.p[2] + Math.sin(a) * r * 1.1]; if (backed(q, n) && clearLine([down.p[0], down.p[1] + 0.06, down.p[2]], [q[0], q[1] + 0.06, q[2]])) break; r *= 0.85; }   // stay on the floor
      const m = mark(down.p, n, 0.02, 0.02, rand(0, 6), pick(pools)), w = r * rand(0.8, 1); growing.push({ m, t: 0, time: BLOOD.poolTime, step(k) { const e = 1 - (1 - k) ** 2.4; m.scale.set(0.02 + w * e, 0.02 + r * e, 1); } });
    },
    update(dt) {
      for (let i = drops.length; i--;) {
        const d = drops[i], p = d.o.position; d.v[1] -= 9.8 * dt; d.life -= dt; const sp = Math.hypot(...d.v) || 1, dir = d.v.map(v => v / sp), h = shootRay([p.x, p.y, p.z], dir, true);
        if (h.t <= sp * dt + 0.01 || d.life <= 0) {
          if (h.kind === 'wall' && h.n && d.life > 0 && backed(h.p, h.n)) { const s = d.s * rand(0.9, 1.7); mark(h.p, h.n, s * rand(1, 1.7), s, rand(0, 6)); }
          scene.remove(d.o); drops.splice(i, 1); continue;
        }
        p.x += d.v[0] * dt; p.y += d.v[1] * dt; p.z += d.v[2] * dt; d.o.lookAt(p.x + dir[0], p.y + dir[1], p.z + dir[2]);
      }
      for (let i = mists.length; i--;) { const m = mists[i]; m.t += dt; const k = m.t / m.time; if (k >= 1) { scene.remove(m.o); m.o.material.dispose(); mists.splice(i, 1); continue; } m.o.position.x += m.v[0] * dt; m.o.position.y += m.v[1] * dt; m.o.position.z += m.v[2] * dt; m.o.scale.setScalar(m.size * (0.3 + 1.2 * Math.sqrt(k))); m.o.material.opacity = 0.75 * (1 - k); }
      for (let i = growing.length; i--;) { const g = growing[i]; g.t += dt; g.step(Math.min(1, g.t / g.time)); if (g.t >= g.time) growing.splice(i, 1); }
    },
    clear() { for (const m of marks) scene.remove(m); for (const d of drops) scene.remove(d.o); for (const m of mists) scene.remove(m.o); marks.length = drops.length = mists.length = growing.length = 0; },
    get count() { return { marks: marks.length, drops: drops.length, mists: mists.length }; },
  };
}
