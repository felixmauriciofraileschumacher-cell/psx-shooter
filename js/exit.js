// The way out: after taking the documents the player returns to the point where they started, while three more enemies arrive in the street. Also used by map.html.
// size: width of the exit in metres. tall: height of its green light. title: seconds the text stays on screen. away, near: how far from the exit and from the player the reinforcements must arrive, in metres. ready: seconds before they set off. wait: seconds they look around in each room
const EXTRACT = { size: 1, tall: 2.2, title: 5, away: 14, near: 12, ready: 2.4, wait: [1.5, 3] };
// Just inside the four doors of the house, and the rooms they search: [x, floor height, z]
const WAYS_IN = [[9, 0, -1.2], [5, 0, -8.6], [1.3, 0, -1], [10.8, 0, -4.1]];
const SEARCH = { desk: [2.2, 3, -6.4], front: [3.4, 3, -2.4], landing: [9.4, 3, -2.6], kitchen: [4.6, 0, -7.2], living: [4.6, 0, -2.4], hall: [8.6, 0, -2.9] };

// What the three do when they arrive at `spot` [x, z] and the player has to reach `exit` {x, z}:
// the first goes to the desk, the second searches downstairs and then the landing, each a different way: the first over the outside stairs if the map has them. The third waits in the courtyard on the player's way out.
function backupPlan(spot, exit) {
  const from = [spot[0], 0, spot[1]], long = p => p ? p.reduce((s, n, i) => i ? s + Math.hypot(n.x - p[i - 1].x, n.z - p[i - 1].z) : 0, 0) : 999;
  const doors = WAYS_IN.map(w => [long(NAV.route(from, w)), w]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  const out = NAV.route(SEARCH.desk, [exit.x, 0, exit.z]) || [], yard = out.filter(n => n.y < 0.5 && n.x > -4.6 && n.x < 16.6 && n.z > -14.6 && n.z < 6.6 && !(n.x > -0.5 && n.x < 12.5 && n.z > -10.5 && n.z < 0.5));
  const post = yard[Math.floor(yard.length * 0.65)], door = yard[0], last = door && WAYS_IN.reduce((a, b) => Math.hypot(a[0] - door.x, a[2] - door.z) < Math.hypot(b[0] - door.x, b[2] - door.z) ? a : b);
  const S = SEARCH, up = LEVEL.outside, orders = [[up || doors[0], S.desk, S.front, S.landing], [doors[up ? 0 : 1], S.kitchen, S.living, S.hall, S.landing]]; if (last) orders[0].push(last); orders[1].push(S.hall);      // they end up guarding the door the player probably uses, and the hall
  return [...orders, post ? [[post.x, post.y, post.z]] : [S.hall]].map((list, i) => ({ at: [[0, 0], [0.9, 0.3], [-0.5, 0.9]][i].map((v, k) => spot[k] + v), orders: list.map((at, k) => ({ at, fast: i === 2 || k === 0, wait: i === 2 || k === 0 ? 0 : between(EXTRACT.wait) })), face: i === 2 && door ? [door.x, door.z] : null }));
}
const backupSpots = exit => LEVEL.backup.filter(([x, z]) => Math.hypot(x - exit.x, z - exit.z) >= EXTRACT.away);

// Three extra enemies. They are not in the level (`absent`) until the documents are taken.
const backup = [0, 1, 2].map(() => ({ backup: true }));
if (LEVEL.backup) targets.push(...backup);
const enemyTotal = () => targets.filter(t => !t.absent).length;
function resetExit() {
  life.docs = false; life.docsAt = 0;
  for (const t of backup) { t.home = [0, -60, 0]; t.base = 0; t.trip = null; resetFoe(t); t.absent = t.down = true; t.orders = null; }
}
resetExit();
const exitPoint = () => (LEVEL.starts || [LEVEL.start])[life.start];
function takeDocuments() {
  life.docs = true; life.docsAt = life.time; gun.events.push({ type: 'docs' }); if (!LEVEL.backup) return;
  const exit = exitPoint(), eye = [head.x, head.y, head.z], far = ([x, z]) => Math.hypot(x - head.x, z - head.z);
  const hidden = ([x, z]) => far([x, z]) >= EXTRACT.near && ![[0, 0], [0.9, 0.3], [-0.5, 0.9]].some(([a, b]) => [0.4, 1.7].some(h => clearLine(eye, [x + a, h, z + b])));
  const all = backupSpots(exit), good = all.filter(hidden), spot = good.length ? good[Math.floor(Math.random() * good.length)] : all.sort((a, b) => far(b) - far(a))[0];
  backupPlan(spot, exit).forEach((p, i) => {
    const t = backup[i]; t.home = [p.at[0], 0, p.at[1]]; t.base = Math.atan2(6 - spot[0], -4 - spot[1]); resetFoe(t);
    Object.assign(t, { absent: false, orders: p.orders, face: p.face, state: 'order', wary: true, hold: EXTRACT.ready + i * 0.5, arrived: false, search: t.base });
  });
  life.spot = spot; life.events.push({ type: 'arrive', at: [spot[0], 1, spot[1]] });
}
// walk from order to order. Called by updateFoes for the state 'order'
function followOrders(t, dt) {
  if (t.hold > 0) { if ((t.hold -= dt) <= 0 && t.arrived) { t.arrived = false; t.orders.shift(); t.path = t.goal = null; } return; }
  const o = t.orders[0];
  if (!o) { t.state = 'guard'; t.home = [t.x, t.y, t.z]; t.base = t.face ? Math.atan2(t.face[0] - t.x, t.face[1] - t.z) : t.rot; t.pause = 0; return; }
  if (walkTo(t, o.at, o.fast ? FOE.rush : FOE.hunt, dt)) { t.arrived = true; t.hold = o.wait || 0.05; t.phase = 0; t.search = t.rot; }
}
// has the player reached the exit with the documents?
function checkExit() {
  if (!life.docs || life.over) return; const e = exitPoint(), r = EXTRACT.size / 2 + 0.1;
  if (Math.abs(player.x - e.x) < r && Math.abs(player.z - e.z) < r && player.y < 0.6) life.over = 'won';
}
// for the compass: where you look, where the exit is (0 = north, clockwise) and how far away
const exitWay = () => { const e = exitPoint(), dx = e.x - player.x, dz = e.z - player.z; return { look: -player.yaw, exit: Math.atan2(dx, -dz), far: Math.hypot(dx, dz) }; };

// the green light at the exit: four walls that fade upwards and a square on the ground
function makeExitLight(scene) {
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { dots: PSX.dots },
    vertexShader: 'varying float up; void main() { up = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float dots; varying float up; void main() {
      vec2 d = mod(floor(gl_FragCoord.xy / dots), 4.0), lo = mod(d, 2.0), hi = floor(d / 2.0); float b = (mod(lo.x + lo.y, 2.0) * 2.0 + lo.y) * 4.0 + mod(hi.x + hi.y, 2.0) * 2.0 + hi.y;
      float a = pow(1.0 - up, 1.5) * 0.9; gl_FragColor = vec4(0.0, 1.0, 0.0, floor(a * 14.0 + (b + 0.5) / 16.0) / 14.0); }` });      // fades in small dithered steps, like the rest of the picture
  const g = new THREE.Group(), s = EXTRACT.size; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, EXTRACT.tall).translate(0, EXTRACT.tall / 2, s / 2), material); m.rotation.y = i * Math.PI / 2; g.add(m); }
  const floor = new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2).translate(0, 0.02, 0), uv = floor.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 0.3); g.add(new THREE.Mesh(floor, material));
  g.visible = false; scene.add(g);
  return { group: g, update() { g.visible = life.docs; if (life.docs) { const e = exitPoint(); g.position.set(e.x, 0, e.z); } } };
}
