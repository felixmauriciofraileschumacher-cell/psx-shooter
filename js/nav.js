// A walkable map of the level, worked out from the boxes, and routes across it.
const NAV = (() => {
  const C = 0.3, R = 0.25, nodes = new Map();
  const inside = (b, x, z, r) => x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1;
  function floorAt(x, z, y, r = R) { let f = -50; for (const b of LEVEL.boxes) if (b.y1 <= y + 0.36 && b.y1 > f && inside(b, x, z, r)) f = b.y1; return f; }
  const clear = (x, z, y) => !LEVEL.boxes.some(b => inside(b, x, z, R) && y + 1.7 > b.y0 && y + 0.36 < b.y1);
  const key = (i, k, y) => i + ',' + k + ',' + Math.round(y * 4);
  function add(i, k, near) {
    const x = i * C, z = k * C, y = floorAt(x, z, near); if (y - near > 0.36 || near - y > 0.5 || !clear(x, z, y)) return null;   // steps down can be a little bigger
    const id = key(i, k, y); let n = nodes.get(id); if (!n) { n = { i, k, x, y, z, links: [], side: [] }; nodes.set(id, n); todo.push(n); } return n;
  }
  // flood out from the player's start, then allow diagonals where both sides are open
  const todo = [], DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  add(Math.round(LEVEL.start.x / C), Math.round(LEVEL.start.z / C), 0);
  while (todo.length) { const n = todo.pop(); n.side = DIR.map(([a, b]) => add(n.i + a, n.k + b, n.y)); }
  for (const n of nodes.values()) for (let d = 0; d < 4; d++) {
    const a = n.side[d], e = (d + 1) % 4, b = n.side[e]; if (a) n.links.push([a, C]);
    if (a && b && a.side[e] && a.side[e] === b.side[d]) n.links.push([a.side[e], C * 1.414]);
  }
  // the squares under each sliding gate: nobody can pass while it is closed
  const gates = LEVEL.doors.filter(d => d.slide), shut = n => n.gate && !n.gate.open;
  for (const n of nodes.values()) for (const d of gates) if (n.y < d.y + 1 && n.x > d.from - 0.4 && n.x < d.to + 0.4 && Math.abs(n.z - d.at) < 0.45) n.gate = d;
  // crosses(x0, z0, x1, z1, y), optional: true if something that moves, such as an open door, is between two points
  function nearest(x, y, z, crosses) { let best = null, bd = Infinity; for (const n of nodes.values()) { if (shut(n)) continue; const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3; if (d < bd && !(crosses && d < 3 && crosses(x, z, n.x, n.z, n.y))) { bd = d; best = n; } } return best; }

  // A* with a small binary heap
  function route(from, to, crosses) {
    const a = nearest(...from, crosses), b = nearest(...to, crosses), cost = new Map([[a, 0]]), prev = new Map(), heap = [[0, a]], done = new Set();
    const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
    while (heap.length) {
      const n = pop()[1]; if (n === b) break; if (done.has(n)) continue; done.add(n);
      for (const [m, w] of n.links) { if (shut(m)) continue; const c = cost.get(n) + w; if (c < (cost.get(m) ?? Infinity) && !(crosses && crosses(n.x, n.z, m.x, m.z, n.y))) { cost.set(m, c); prev.set(m, n); push([c + Math.hypot(m.x - b.x, m.z - b.z), m]); } }
    }
    if (a !== b && !prev.has(b)) return null;
    const out = [b]; while (out[0] !== a) out.unshift(prev.get(out[0])); return out;
  }
  // can you walk straight from a point to a node?
  function straight(x, z, y, n) {
    const d = Math.hypot(n.x - x, n.z - z), s = Math.ceil(d / 0.12); let h = y;
    for (let i = 1; i <= s; i++) { const px = x + (n.x - x) * i / s, pz = z + (n.z - z) * i / s, f = floorAt(px, pz, h); if (Math.abs(f - h) > 0.36 || f - floorAt(px, pz, f, 0.16) > 0.5 || !clear(px, pz, f)) return false; h = f; }      // the second one: not right along an edge you could fall from, such as the opening above the outside stairs
    return Math.abs(h - n.y) < 0.05;      // not a spot right above or below it
  }
  return { nodes, route, straight, floorAt, clear, nearest };
})();
