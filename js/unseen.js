// Phones and tablets only: skips what you can't see, without changing the picture. js/unseen-map.js says, for every place your eyes can be, which pieces of the level and which parts of the space can be seen from there.
// That file is made by tools/make-unseen.py. After any change to the map or its props, make it again: if it does not fit the level (`stamp`), everything is simply drawn as on a computer.
// eye: size of the places your eyes can be in, space: size of the parts of the space, both in metres
const UNSEEN = { eye: 1.5, space: 3, reach: 75 };
// 0.3137: no value lies right on the edge between two numbers, so every browser gets the same stamp
const unseenStamp = pieces => { let h = 7; const add = v => { h = (h * 31 + Math.round(v * 100 + 0.3137)) % 2147483647; }; for (const m of pieces) { const b = m.geometry.boundingBox; add(m.geometry.index.count); for (const p of [b.min, b.max]) { add(p.x); add(p.y); add(p.z); } } return pieces.length + '-' + h; };
const eyeKey = (x, y, z) => Math.floor(x / UNSEEN.eye) + ',' + Math.floor(y / UNSEEN.eye) + ',' + Math.floor(z / UNSEEN.eye);

// pieces: the solid parts of the level, points: its lamps
function makeUnseen(pieces, points) {
  let map = null, bits = null, here, row = -1; const lamps = [], off = [], eye = new THREE.Frustum(), both = new THREE.Matrix4(), box = new THREE.Box3();
  const bit = i => row < 0 || (bits[row + (i >> 3)] >> (i & 7) & 1) === 1;
  // part of the space at a spot, as a number, or -1 outside the map
  const part = (i, j, k) => { const [nx, ny, nz] = map.size; return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (j * nz + k) * nx + i; }, cell = (v, a) => Math.floor(v / UNSEEN.space) - map.from[a];
  function boxSeen(x0, y0, z0, x1, y1, z1) {
    if (row < 0) return true;
    for (let j = cell(y0, 1); j <= cell(y1, 1); j++) for (let k = cell(z0, 2); k <= cell(z1, 2); k++) for (let i = cell(x0, 0); i <= cell(x1, 0); i++) { const n = part(i, j, k); if (n < 0 || bit(pieces.length + n)) return true; }
    return false;
  }
  if (LIGHT) {
    const s = document.createElement('script'); s.src = 'js/unseen-map.js'; s.onload = () => {
      const m = window.UNSEEN_MAP; if (!m || m.stamp !== unseenStamp(pieces)) return console.warn('Unseen: js/unseen-map.js does not fit this level. Run tools/make-unseen.py');
      const raw = atob(m.rows); bits = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bits[i] = raw.charCodeAt(i); map = m; here = null;
      for (const l of points) lamps.push({ l, power: 0, spots: null });
    }; document.head.append(s);
  }
  // the parts of the space a lamp reaches
  function around({ position: p, distance: d }) {
    const out = [], S = UNSEEN.space, lo = [0, 1, 2].map(a => cell(p.getComponent(a) - d, a)), hi = [0, 1, 2].map(a => cell(p.getComponent(a) + d, a));
    for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (let i = lo[0]; i <= hi[0]; i++) { const b = new THREE.Box3(new THREE.Vector3(i + map.from[0], j + map.from[1], k + map.from[2]).multiplyScalar(S)); b.max.copy(b.min).addScalar(S); if (b.distanceToPoint(p) < d) out.push([part(i, j, k), b.expandByScalar(0.3)]); }
    return out;
  }
  return {
    get on() { return row >= 0; }, get ready() { return !!map; },
    // before drawing. people: the enemies, scoped: looking through the scope, which has a camera of its own
    before(camera, people, scoped) {
      if (!map) return; const p = camera.position, key = eyeKey(p.x, p.y, p.z);
      if (key !== here) { here = key; const n = map.eyes[key]; row = n === undefined ? -1 : n * map.wide; pieces.forEach((m, i) => { m.layers.mask = bit(i) ? 1 : 0; });
        SHADOWS.hidden.length = 0; for (const d of LEVEL.doors) { const w = d.to - d.from + 0.3, x = d.axis === 'x' ? d.from : d.at, z = d.axis === 'x' ? d.at : d.from, seen = boxSeen(x - w, d.y, z - w, x + w, d.y + d.h, z + w); d.mesh.traverse(o => { if (o.isMesh) { o.layers.mask = seen ? 1 : 0; if (!seen) SHADOWS.hidden.push(o); } }); }      // open or not, wherever it swings
      }
      for (const t of people) {      // their shadows are drawn by a stand-in, which stays
        const r = t.down ? 2.4 : 1.2, seen = t.absent || boxSeen(t.x - r, t.y - 0.3, t.z - r, t.x + r, t.y + 2.2, t.z + r) ? 1 : 0; if (t.body.unseen === !seen) continue; t.body.unseen = !seen; for (const m of t.body.shapes) m.layers.mask = seen;
      }
      eye.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()));
      for (const q of lamps) {      // a lamp counts if it lights any spot you can see. Its strength is put back after drawing
        const l = q.l; if (!l.intensity) continue; q.spots ??= around(l); let use = false;
        for (let i = 0; !use && i < q.spots.length; i++) { const [n, b] = q.spots[i]; use = (n < 0 || bit(pieces.length + n)) && (scoped || eye.intersectsBox(b)); }
        if (!use) { q.power = l.intensity; l.intensity = 0; off.push(q); }
      }
    },
    again() { here = null; },      // work it out afresh at the next picture
    after() { for (const q of off) q.l.intensity = q.power; off.length = 0; },
  };
}
