// The left hand's grip as joint angles, for the hand editor (hand.html). Turns angles into bones and today's bones into angles.
// Fingers and thumb: [knuckle, middle, tip, spread, twist] in degrees. knuckle, middle and tip: plus = more closed. spread: plus = towards the thumb side.
// move: millimetres [right, up, back], turn: degrees around those three lines, cup: the palm, plus = flatter, minus = more hollow, arm: the forearm, degrees [sideways, up].
const JOINTS = {
  finger: [[-30, 90], [0, 110], [-5, 80], [-20, 20], [-25, 25]], thumb: [[-30, 70], [-10, 60], [-20, 80], [-20, 80], [-60, 130]],
  wrist: 60,      // more bend than this between hand and forearm looks unnatural
};
const handPoser = (() => {
  const V = (...a) => new THREE.Vector3(...a), D = Math.PI / 180, Q = () => new THREE.Quaternion(), about = (axis, deg) => Q().setFromAxisAngle(axis, deg * D), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const base = handBones(), chains = [...base.fingers.map(f => f.j), base.thumb], lengths = chains.map(j => [1, 2, 3].map(k => j[k].distanceTo(j[k - 1])));
  const palmLine = f => f.j[0].clone().sub(f.back).normalize(), across = base.fingers[0].j[0].clone().sub(base.fingers[3].j[0]).normalize(), CUP = [-0.6, 0, 0.6, 1.2], pivot = base.fingers[1].j[0].clone().lerp(base.wrist, 0.45), hollow = palmLine(base.fingers[1]);
  // the resting direction of a finger: straight on from the bone behind its knuckle. X is the hinge, Z points along the finger
  const rest = chains.map((j, i) => { const d = palmLine(base.fingers[i === 4 ? 0 : i]), h = across.clone().addScaledVector(d, -across.dot(d)).normalize(), to = V(-j[0].x, -j[0].y, 0), side = Math.sign(h.clone().cross(d).dot(to)) || 1; h.multiplyScalar(side); return { q: Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(h, d.clone().cross(h), d)), side }; });
  // read the angles of the grip in js/hand.js
  const drift = [], limbs = chains.map((j, i) => {
    const dir = k => j[k + 1].clone().sub(j[k]).normalize(), local = (v, q) => v.clone().applyQuaternion(q.clone().invert()), a = local(dir(0), rest[i].q), spread = Math.asin(a.x), knuckle = Math.atan2(-a.y, a.z);
    const q = rest[i].q.clone().multiply(about(X, knuckle / D)).multiply(about(Y, spread / D)), n = local(dir(0).cross(dir(1)).normalize(), q), twist = Math.atan2(n.y, n.x); q.multiply(about(Z, twist / D));
    const b = local(dir(1), q), middle = Math.atan2(-b.y, b.z); q.multiply(about(X, middle / D)); const c = local(dir(2), q), tip = Math.atan2(-c.y, c.z); drift[i] = Math.asin(c.x) / D;
    return [knuckle, middle, tip, spread * rest[i].side, twist].map(v => v / D);
  });
  const start = { move: [0, 0, 0], turn: [0, 0, 0], cup: 0, arm: [0, 0], fingers: limbs.slice(0, 4), thumb: limbs[4] };
  // angles -> joint positions, in the metres of js/hand.js
  function bones(p) {
    const whole = about(X, p.turn[0]).multiply(about(Y, p.turn[1])).multiply(about(Z, p.turn[2])), shift = V(...p.move).multiplyScalar(0.001), put = v => v.clone().sub(pivot).applyQuaternion(whole).add(pivot).add(shift);
    const chain = (i, angles, from, cup) => { const q = whole.clone().multiply(cup).multiply(rest[i].q), [a, b, c, s, t] = angles, j = [from], add = k => j.push(j[k].clone().add(V(0, 0, lengths[i][k]).applyQuaternion(q)));
      q.multiply(about(X, a)).multiply(about(Y, s * rest[i].side)).multiply(about(Z, t)); add(0); q.multiply(about(X, b)); add(1); q.multiply(about(X, c)).multiply(about(Y, drift[i])); add(2); return j; };
    const fingers = base.fingers.map((f, i) => { const cup = about(hollow, p.cup * CUP[i]), c = base.fingers[1].j[0], bend = v => put(v.clone().sub(c).applyQuaternion(cup).add(c)); return { back: bend(f.back), j: chain(i, p.fingers[i], bend(f.j[0]), cup) }; });
    return { fingers, thumb: chain(4, p.thumb, put(base.thumb[0]), Q()), wrist: put(base.wrist) };
  }
  // from the wrist to the elbow
  function arm(p) { const e = V(...HAND.elbow), flat = V(-e.z, 0, e.x).normalize(); return e.applyQuaternion(about(flat, p.arm[1])).applyQuaternion(about(Y, p.arm[0])); }
  const wristBend = p => { const b = bones(p); return b.fingers[1].j[0].clone().sub(b.wrist).angleTo(arm(p).negate()) / D; };
  // everything js/hand.js needs to wrap a skin around this pose
  function shape(p, cell = HAND.cell) {
    const b = bones(p), e = arm(p), box = new THREE.Box3().setFromPoints([...b.fingers.flatMap(f => [...f.j, f.back]), ...b.thumb, b.wrist, b.wrist.clone().add(e.clone().setLength(0.02))]).expandByScalar(0.03);
    return { ...HAND, cell, bones: () => b, elbow: e.toArray(), from: box.min.toArray(), size: box.getSize(V()).toArray() };
  }
  return { start, bones, arm, wristBend, shape };
})();
