// The level as plain data. Metres. x = east, y = up, z = south (towards the street).
// The house is x 0..12, z -10..0. The courtyard is z 0..7. The street is z 7..15.
const LEVEL = (() => {
  const boxes = [], doors = [];
  const box = (x0, x1, y0, y1, z0, z1, kind) => boxes.push({ x0, x1, y0, y1, z0, z1, kind });
  const T = 0.1;                       // half the wall thickness
  const DOOR = 2.1, UP = 3;            // door height, upper floor level

  // A wall along x or z with holes cut in it. hole = [from, to, bottom, top], heights above the floor.
  function wall(axis, at, from, to, y, h, holes = [], kind = 'wall') {
    const put = (a, b, lo, hi) => {
      if (b - a < 0.001 || hi - lo < 0.001) return;
      if (axis === 'x') box(a, b, y + lo, y + hi, at - T, at + T, kind);
      else box(at - T, at + T, y + lo, y + hi, a, b, kind);
    };
    let p = from;
    for (const [a, b, lo, hi] of [...holes].sort((m, n) => m[0] - n[0])) {
      put(p, a, 0, h); put(a, b, 0, lo); put(a, b, hi, h); p = b;
    }
    put(p, to, 0, h);
  }
  const hole = (a, b) => [a, b, 0, DOOR];
  const win = (a, b) => [a, b, 1, DOOR];
  // A hinged door filling a hole. The hinge is at `from`.
  const door = (axis, at, from, to, y, name) => doors.push({ axis, at, from, to, y, h: DOOR, name, open: false, swing: 0, dir: 1 });

  // --- ground ---
  box(-14, 26, -0.2, 0, -14, 22, 'ground');

  // --- house, ground floor ---
  wall('x', 0, -T, 12 + T, 0, 2.8, [win(1.5, 2.9), hole(8.5, 9.5), win(10.4, 11.4)]);
  wall('x', -10, -T, 12 + T, 0, 2.8, [win(2.5, 3.7)]);
  wall('z', 0, -10 + T, -T, 0, 2.8, [win(-3, -2)]);
  wall('z', 12, -10 + T, -T, 0, 2.8, [win(-3.2, -2.2)]);
  wall('z', 6, -10 + T, -T, 0, 2.8, [hole(-3.6, -1.8)]);
  wall('x', -5, T, 6 - T, 0, 2.8, [hole(4.2, 5.2)]);
  wall('x', -5, 6 + T, 12 - T, 0, 2.8, [hole(7, 8.4)]);
  door('x', 0, 8.5, 9.5, 0, 'front door');
  door('x', -5, 4.2, 5.2, 0, 'kitchen door');

  // --- stairs: 14 steps, 3 m up, enclosed by a side wall ---
  const S0 = 7.1, RUN = 0.27, N = 14, S1 = S0 + RUN * N;
  for (let i = 0; i < N; i++) box(S0 + i * RUN, S1, i * UP / N, (i + 1) * UP / N, -9.9, -8.5, 'stair');
  box(S0, S1, 0, UP + 1, -8.5, -8.4, 'wall');
  box(S0 - 0.08, S0, UP, UP + 1, -9.9, -8.4, 'wall');

  // --- upper floor slab, with a gap above the stairs, plus the terrace over the porch ---
  box(-T, 6, 2.8, UP, -10 - T, T, 'floor');
  box(6, 12 + T, 2.8, UP, -8.4, T, 'floor');
  box(6, S0, 2.8, UP, -10 - T, -8.4, 'floor');
  box(S1, 12 + T, 2.8, UP, -10 - T, -8.4, 'floor');
  box(-T, 12 + T, 2.8, UP, T, 3 + T, 'floor');
  for (const x of [0.15, 6.8, 11.85]) box(x - 0.15, x + 0.15, 0, 2.8, 2.75, 3.05, 'wall');

  // --- house, upper floor ---
  wall('x', 0, -T, 12 + T, UP, 2.8, [hole(2.5, 3.5), win(4.4, 5.4), win(8.4, 9.8)]);
  wall('x', -10, -T, 12 + T, UP, 2.8, [win(2.5, 3.7), win(8.4, 9.6)]);
  wall('z', 0, -10 + T, -T, UP, 2.8, [win(-3, -2)]);
  wall('z', 12, -10 + T, -T, UP, 2.8, [win(-7.6, -6.6)]);
  wall('z', 6, -10 + T, -T, UP, 2.8, [hole(-3, -2)]);
  wall('x', -5, T, 6 - T, UP, 2.8, [hole(4.2, 5.2)]);
  wall('x', -5, 6 + T, 12 - T, UP, 2.8, [hole(8.8, 10.2)]);
  door('z', 6, -3, -2, UP, 'bedroom door');
  door('x', -5, 4.2, 5.2, UP, 'back bedroom door');
  door('x', 0, 2.5, 3.5, UP, 'terrace door');
  box(-T, 12 + T, 5.8, 6, -10 - T, T, 'floor');
  wall('x', 3, -T, 12 + T, UP, 1);
  wall('z', 0, T, 3 - T, UP, 1);
  wall('z', 12, T, 3 - T, UP, 1);

  // --- courtyard and street ---
  wall('z', 0, T, 7 - T, 0, 2.4);
  wall('z', 12, T, 7 - T, 0, 2.4);
  wall('x', 7, -T, 12 + T, 0, 2.4, [[4.4, 5.6, 0, DOOR]]);
  door('x', 7, 4.4, 5.6, 0, 'gate');
  box(-8, -1.6, 0, 4.5, -11, 7, 'block'); box(-1.6, -T, 0, 2.6, 6.8, 7, 'block');
  box(13.6, 20, 0, 5.2, -11, 7, 'block'); box(12 + T, 13.6, 0, 2.6, 6.8, 7, 'block');
  box(-8, 6, 0, 5, 15, 19, 'block'); box(6, 20, 0, 6.5, 15, 19, 'block');
  box(-8.4, -8, 0, 3, 7, 15, 'block'); box(20, 20.4, 0, 3, 7, 15, 'block');

  // --- props: cover and scale ---
  const prop = (x0, x1, h, z0, z1, y = 0) => box(x0, x1, y, y + h, z0, z1, 'prop');
  prop(8, 12.2, 0.9, 9.6, 11.4); prop(9.2, 11.4, 0.55, 9.75, 11.25, 0.9);      // car
  prop(1, 3, 0.9, 10, 10.5); prop(-4, -2.8, 1.2, 8.2, 9.4);  prop(18.3, 18.9, 0.9, 13.4, 14);      // barrier, crate, burning drum
  prop(1, 2.2, 1.1, 4.4, 5.6); prop(7.4, 9.4, 0.8, 5, 5.5);                    // courtyard crate, low wall
  prop(0.3, 1.2, 0.8, -4.4, -2.2); prop(2.6, 3.8, 0.45, -3.4, -2.6);           // sofa, low table
  prop(10.9, 11.8, 1, -1.9, -0.9);                                             // hall cabinet
  prop(0.2, 3.9, 0.9, -9.8, -9.2); prop(2.2, 3.6, 0.75, -7.4, -6.6);           // kitchen counter, table
  prop(0.3, 2.3, 0.5, -9.7, -8.3, UP); prop(0.3, 1.1, 0.75, -7.1, -5.6, UP); prop(4.6, 5.8, 2, -9.8, -9.2, UP);      // back bedroom: bed, wardrobe
  prop(0.3, 1.7, 0.5, -4.7, -2.7, UP); prop(5, 5.8, 1, -0.9, -0.2, UP);        // front bedroom: bed, chest
  prop(7, 8.4, 0.7, 0.9, 1.7, UP);                                             // terrace table

  return {
    boxes, doors,
    start: { x: -5.5, y: 0, z: 13.2, yaw: -1.1 },   // out of sight of the terrace guard
    documents: { x: 0.72, y: UP + 0.75, z: -6.35 },          // on the desk in the back bedroom
    // One layout is picked at random for each mission. Seven enemies each:
    // x, floor height, z, the point they face (x, z), and optionally a point they stroll to and back (x, z)
    layouts: [
      [ // 1: spread evenly
        [10.4, 0, 4, 5, 7, 4, 2], [1.7, 0, -1.6, 6, -2.6, 4.8, -4], [10.8, 0, -3.7, 9, 0, 8, -1.5], [1.6, 0, -8.2, 4.7, -5],
        [3.4, UP, -8.6, 4.7, -5], [2.6, UP, -1.6, 6, -2.5], [10, UP, 1.7, 5, 7, 7.4, 2.2],
      ],
      [ // 2: stairs and landing guarded
        [2.8, 0, 2, 5, 7, 8, 3.6], [1.8, 0, -1, 6, -2.6], [9.6, 0, -7.6, 6.4, -9.4], [1.2, 0, -6, 4.7, -5],
        [10.5, UP, -2, 9.5, -5, 7.5, -1.5], [4.8, UP, -7.4, 4.7, -5], [9.2, UP, 2.2, 5, 7, 11, 1.6],
      ],
      [ // 3: most of them upstairs
        [7.4, 0, 1.5, 5, 7], [8, 0, -2, 9, 0, 10.5, -3.5], [3, 0, -8.4, 4.7, -5], [11.3, UP, -6, 9.5, -5],
        [7.5, UP, -3.5, 9.5, -5], [2.8, UP, -7.4, 4.7, -5, 5, -8.4], [4, UP, -3.6, 6, -2.5],
      ],
      [ // 4: most of them downstairs
        [3.4, 0, 3, 5, 7, 6, 1.6], [11, 0, 6, 5, 7], [5.2, 0, -4.2, 6, -2.6], [2, 0, -1, 6, -2.6],
        [11, 0, -6.5, 7.7, -5, 7.5, -7.5], [9.5, UP, -6.2, 11.4, -9], [3.5, UP, -6.2, 4.7, -5],
      ],
      [ // 5: waiting in corners
        [10.8, 0, 1.2, 5, 7], [10.5, 0, -2.9, 7, -2.6, 7.6, -4], [5, 0, -7.5, 4.7, -5, 2, -5.9], [7.5, 0, -6.5, 7.7, -5],
        [10.8, UP, -3.6, 9.5, -5], [3, UP, -1.2, 6, -2.5, 3, -4], [11.2, UP, 0.9, 5, 7],
      ],
    ],
    lamps: [[3, 2.3, -2.5], [3, 2.3, -7.5], [9.6, 2.3, -2.5], [9, 5.2, -6.6], [3, 5.2, -2.6], [5.5, 2.4, 1.5]],
    rooms: [
      ['Street', -8, 20, 0, 7, 15], ['Terrace', 0, 12, UP, 0, 3], ['Courtyard', 0, 12, 0, 0, 7],
      ['Living room', 0, 6, 0, -5, 0], ['Hall', 6, 12, 0, -5, 0], ['Kitchen', 0, 6, 0, -10, -5], ['Stairs', 6, 12, 0, -10, -5],
      ['Front bedroom', 0, 6, UP, -5, 0], ['Landing', 6, 12, UP, -5, 0], ['Back bedroom', 0, 6, UP, -10, -5], ['Top of stairs', 6, 12, UP, -10, -5],
    ],
  };
})();
if (typeof module !== 'undefined') module.exports = LEVEL;
