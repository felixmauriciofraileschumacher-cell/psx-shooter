// The map of the game: the house in the middle, with courtyard, terrace and street on all four sides. View it in map.html. The first, smaller map is level.js.
// Metres. x = east, y = up, z = south. The house is x 0..12, z -10..0. Courtyard walls: x -5..17, z -15..7. The streets around it reach x -12..24, z -22..15. The north and south street run on past both corners (x -38..50), each closed by a roadblock from about metre 9.5 to 13. Behind the roadblocks a side street in the far west (x -38..-31) and far east (x 43..50) joins them, so there are three blocks: west block, house, east block. Nobody can get there; it is only there to be seen.
// The west and east block have an abandoned upper floor at 4 m, reached by stairs from the north and south street (looks: js/ruins.js).
const LEVEL = (() => {
  const boxes = [], doors = [];
  const box = (x0, x1, y0, y1, z0, z1, kind) => boxes.push({ x0, x1, y0, y1, z0, z1, kind });
  const T = 0.1;                       // half the wall thickness
  const BREAK_IN = 12;                 // how far away enemies hear a gate being broken open, in metres. Through walls 65% of that, as for all sounds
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

  // A wide sliding gate for cars. It is locked: the player breaks it open with F, which makes a loud noise, and it stays open.
  // It slides along the inside of the wall. to: 1 = towards larger x, -1 = towards smaller x, inside: which side of the wall is the courtyard
  const slide = (at, from, to, way, inside, name) => doors.push({ axis: 'x', at, from, to, y: 0, h: 2.4, name, open: false, swing: 0, dir: 1, slide: way, inside, noise: BREAK_IN });

  // --- ground ---
  box(-13, 25, -0.2, 0, -23, 16, 'ground');
  for (const [a, b] of [[-39, -13], [25, 51]]) { box(a, b, -0.2, 0, -23, -14, 'ground'); box(a, b, -0.2, 0, 6, 16, 'ground'); }
  box(-39, -30, -0.2, 0, -14, 6, 'ground'); box(42, 51, -0.2, 0, -14, 6, 'ground');

  // --- house, ground floor ---
  wall('x', 0, -T, 12 + T, 0, 2.8, [hole(8.5, 9.5), win(10.4, 11.4)]);
  wall('x', -10, -T, 12 + T, 0, 2.8, [win(2.5, 3.7), hole(4.5, 5.5)]);
  wall('z', 0, -10 + T, -T, 0, 2.8, [win(-3, -2), hole(-1.5, -0.5)]);
  wall('z', 12, -10 + T, -T, 0, 2.8, [win(-3.2, -2.2), hole(-4.6, -3.6)]);
  wall('z', 6, -10 + T, -T, 0, 2.8, [hole(-3.6, -1.8)]);
  wall('x', -5, T, 6 - T, 0, 2.8, [hole(4.2, 5.2)]);
  wall('x', -5, 6 + T, 12 - T, 0, 2.8, [hole(7, 8.4)]);
  door('x', 0, 8.5, 9.5, 0, 'front door');
  door('x', -5, 4.2, 5.2, 0, 'kitchen door');
  door('x', -10, 4.5, 5.5, 0, 'back door'); door('z', 0, -1.5, -0.5, 0, 'living room side door'); door('z', 12, -4.6, -3.6, 0, 'hall side door');

  // --- stairs: 14 steps, 3 m up, enclosed by a side wall ---
  const S0 = 7.1, RUN = 0.27, N = 14, S1 = S0 + RUN * N;
  for (let i = 0; i < N; i++) box(S0 + i * RUN, S1, i * UP / N, (i + 1) * UP / N, -9.9, -8.5, 'stair');
  box(S0, S1, 0, UP + 1, -8.5, -8.4, 'wall');
  box(S0 - 0.08, S0, UP, UP + 1, -9.9, -8.4, 'wall');

  // --- upper floor slab, with a gap above the stairs, plus the terrace around the house: 3 m deep in the south, 2 m on the other sides ---
  box(-T, 6, 2.8, UP, -10 - T, T, 'floor');
  box(6, 12 + T, 2.8, UP, -8.4, T, 'floor');
  box(6, S0, 2.8, UP, -10 - T, -8.4, 'floor');
  box(S1, 12 + T, 2.8, UP, -10 - T, -8.4, 'floor');
  // outside stairs from the south courtyard to the terrace: 14 steps along the house wall, 1.4 m wide, up towards the west through an opening in the terrace floor. A second way up, so nobody can camp at the inside stairs
  const O1 = 5.6, O0 = O1 - RUN * N, OZ = 1.5;
  for (let i = 0; i < N; i++) { box(O0, O1 - i * RUN, i * UP / N, (i + 1) * UP / N, T, OZ, 'stair'); boxes[boxes.length - 1].flight = 9; }
  box(-2 - T, O0, 2.8, UP, T, 3 + T, 'floor'); box(O1, 14 + T, 2.8, UP, T, 3 + T, 'floor'); box(O0, O1, 2.8, UP, OZ, 3 + T, 'floor'); box(-2 - T, 14 + T, 2.8, UP, -12 - T, -10 - T, 'floor');
  box(-2 - T, -T, 2.8, UP, -10 - T, T, 'floor'); box(12 + T, 14 + T, 2.8, UP, -10 - T, T, 'floor');
  for (const [x, z] of [[-1.95, 2.9], [6.8, 2.9], [13.95, 2.9], [-1.95, -5], [13.95, -5], [-1.95, -11.9], [6, -11.9], [13.95, -11.9]]) box(x - 0.15, x + 0.15, 0, 2.8, z - 0.15, z + 0.15, 'wall');

  // --- house, upper floor ---
  wall('x', 0, -T, 12 + T, UP, 2.8, [win(4.4, 5.4), win(8.4, 9.8)]);
  wall('x', -10, -T, 12 + T, UP, 2.8, [win(2.5, 3.7), win(8.4, 9.6)]);
  wall('z', 0, -10 + T, -T, UP, 2.8, [win(-3, -2), hole(-1.5, -0.5)]);
  wall('z', 12, -10 + T, -T, UP, 2.8, [win(-7.6, -6.6), hole(-3.5, -2.5)]);
  wall('z', 6, -10 + T, -T, UP, 2.8, [hole(-3, -2)]);
  wall('x', -5, T, 6 - T, UP, 2.8, [hole(4.2, 5.2)]);
  wall('x', -5, 6 + T, 12 - T, UP, 2.8, [hole(8.8, 10.2)]);
  door('z', 6, -3, -2, UP, 'bedroom door');
  door('x', -5, 4.2, 5.2, UP, 'back bedroom door');
  door('z', 0, -1.5, -0.5, UP, 'terrace door'); door('z', 12, -3.5, -2.5, UP, 'landing terrace door');
  box(-T, 12 + T, 5.8, 6, -10 - T, T, 'floor');
  wall('x', 3, -2 - T, 14 + T, UP, 1); wall('x', -12, -2 - T, 14 + T, UP, 1);
  wall('z', -2, -12 + T, 3 - T, UP, 1); wall('z', 14, -12 + T, 3 - T, UP, 1);

  // --- courtyard wall with a way in on each side: sliding gates in the south and north, ordinary gates in the west and east. The gates don't line up with the house doors, so you can't look straight in ---
  wall('x', 7, -5 - T, 17 + T, 0, 2.4, [[3.2, 6.8, 0, 2.4]]); wall('x', -15, -5 - T, 17 + T, 0, 2.4, [[6.2, 9.8, 0, 2.4]]);
  wall('z', -5, -15 + T, 7 - T, 0, 2.4, [[-6.6, -5.4, 0, DOOR]]); wall('z', 17, -15 + T, 7 - T, 0, 2.4, [[-8.6, -7.4, 0, DOOR]]);
  slide(7, 3.2, 6.8, 1, -1, 'south sliding gate'); slide(-15, 6.2, 9.8, -1, 1, 'north sliding gate'); door('z', -5, -6.6, -5.4, 0, 'west gate'); door('z', 17, -8.6, -7.4, 0, 'east gate');

  // --- the houses around the streets ---
  const house = (x0, x1, h, z0, z1) => box(x0, x1, 0, h, z0, z1, 'block');
  house(-12, 6, 5, 15, 20); house(6, 24, 6.5, 15, 20); house(-12, 2, 6, -27, -22); house(2, 13, 5, -27, -22); house(13, 24, 5.5, -27, -22);
  // the west and east block (hollow behind their fronts), and the houses across the north and south street
  house(-31, -20, 6.2, -15, -9); house(-31, -26, 5.4, -9, 1); house(-31, -20, 5.2, 1, 7);
  house(32, 43, 6.2, -15, -9); house(38, 43, 5.5, -9, 2); house(32, 43, 5.8, 2, 7);
  house(-28, -12, 5.4, -27, -22); house(-28, -12, 6.2, 15, 20); house(24, 40, 6, -27, -22); house(24, 40, 5.3, 15, 20);
  house(-38, -28, 6, -27, -22); house(-38, -28, 5.2, 15, 20); house(40, 50, 5.2, -27, -22); house(40, 50, 6.1, 15, 20);
  // across the far side streets: houses in the middle. Opposite the north and south street only a low yard wall with houses further back, so you look out over it
  house(-43, -38, 5.6, -11, 4); house(50, 55, 5.8, -11, 3);
  wall('z', -38, -22, -11, 0, 2.2); wall('z', -38, 4, 15, 0, 2.2); wall('z', 50, -22, -11, 0, 2.2); wall('z', 50, 3, 15, 0, 2.2);
  house(-54, -49, 4.6, -19.5, -11); house(-53, -48, 5.4, 9.5, 17); house(60, 63, 5.2, -24, -17.5); house(59, 62, 4.6, 4, 10.5);

  // --- the abandoned upper floors, 8 x 22 m each: x -20..-12 and 24..32. The east one is the west one turned around by 180 degrees, so everything here is written for the west side ---
  // Stairs run along the back wall from a doorway at each end. Three rooms on the street side; the middle one has lost part of its front wall and roof. The ground floor is solid.
  const HIGH = 4, TOP = 6.8, RISE = 19;
  for (const turn of [false, true]) {
    const put = (x0, x1, y0, y1, z0, z1, kind, more) => { box(...(turn ? [12 - x1, 12 - x0] : [x0, x1]), y0, y1, ...(turn ? [-8 - z1, -8 - z0] : [z0, z1]), kind); Object.assign(boxes[boxes.length - 1], { ruin: true, base: y0 >= HIGH - 0.01 ? HIGH : 0 }, more); };
    const run = (axis, at, from, to, y, h, holes = []) => { const bit = (a, b, lo, hi) => { if (b - a > 0.001 && hi - lo > 0.001) axis === 'x' ? put(a, b, y + lo, y + hi, at - T, at + T, 'wall') : put(at - T, at + T, y + lo, y + hi, a, b, 'wall'); }; let p = from; for (const [a, b, lo, hi] of holes) { bit(p, a, 0, h); bit(a, b, 0, lo); bit(a, b, hi, h); p = b; } bit(p, to, 0, h); };
    put(-18.3, -12, 0, 3.8, -15, 7, 'block'); put(-19.9, -18.3, 0, 3.8, -8.57, 0.57, 'block');
    run('z', -20, -15, 7, 0, 7);      // back wall
    for (const north of [true, false]) {      // stairwells
      const Z = (a, b) => north ? [a, b] : [-8 - b, -8 - a];
      run('x', north ? -14.9 : 6.9, -19.9, -18.3, 0, 3.8, [[-19.7, -18.6, 0, DOOR]]); put(-19.9, -18.3, -0.2, 0, ...Z(-14.8, -13.7), 'ground');
      for (let i = 0; i < RISE; i++) put(-19.9, -18.3, i * HIGH / RISE, (i + 1) * HIGH / RISE, ...Z(-13.7 + i * 0.27, -8.57), 'stair', { flight: (turn ? 3 : 1) + (north ? 0 : 1) });
      put(-19.9, -18.3, 3.8, HIGH, ...Z(-15, -13.7), 'floor');
      run('x', north ? -14.9 : 6.9, -19.9, -12, HIGH, 2.8);
      run('x', north ? -7.5 : -0.5, -19.9, -12.2, HIGH, 2.8, north ? [[-16.6, -15.4, 0, DOOR]] : [[-14.9, -13.7, 0, DOOR]]);
      put(-20.1, -12, TOP, 7, ...Z(-15, -7.4), 'floor');
    }
    put(-18.3, -12, 3.8, HIGH, -15, 7, 'floor'); put(-19.9, -18.3, 3.8, HIGH, -8.57, 0.57, 'floor'); put(-20.1, -17, TOP, 7, -7.4, -0.6, 'floor');
    // the front: two windows in each outer room, and the hole in the middle with a stepped edge, everywhere too high to step over
    const gone = [[-6.7, 2.1], [-6.3, 1.4], [-5.8, 0.85], [-5.1, 0.55], [-3.9, 0.7], [-3.2, 0.5], [-2.5, 0.95], [-2, 1.7], [-1.6, 2.4]];
    run('z', -12.1, -14.8, 6.8, HIGH, 2.8, [[-13.4, -12, 1, DOOR], [-10.4, -9, 1, DOOR], ...gone.slice(0, -1).map(([z, h], i) => [z, gone[i + 1][0], h, 2.8]), [-1.6, -1.2, 2.4, 2.8], [1, 2.4, 1, DOOR], [4.2, 5.6, 1, DOOR]]);
    // rubble and leftovers you can't walk through
    for (const [x0, x1, h, z0, z1] of [[-19.9, -18, 1.1, -6.2, -1.6], [-13.6, -12.2, 0.5, -8.7, -7.6], [-18.2, -16.6, 0.8, 5.6, 6.8], [-13.5, -12.7, 0.6, -11.7, -10.9], [-17.6, -16.4, 0.75, -14.7, -14]]) put(x0, x1, HIGH, HIGH + h, z0, z1, 'prop');
  }

  // --- props: cover and scale ---
  const prop = (x0, x1, h, z0, z1, y = 0) => box(x0, x1, y, y + h, z0, z1, 'prop');
  prop(8, 12.2, 0.9, 9.6, 11.4); prop(9.2, 11.4, 0.55, 9.75, 11.25, 0.9);      // south street: car
  prop(1, 3, 0.9, 10, 10.5); prop(-4, -2.8, 1.2, 8.2, 9.4); prop(18.3, 18.9, 0.9, 13.4, 14);      // barrier, crate, burning drum
  prop(-11.4, -9.6, 0.9, -8.4, -4.2); prop(-11.25, -9.75, 0.55, -7.2, -5, 0.9);      // west street: car
  prop(-9.6, -7.6, 2.3, -15.8, -11.2);      // parked van, hides start 2 from the terrace
  prop(-9.2, -8.7, 0.9, 1, 3); prop(-6.4, -5.2, 1.2, -12, -10.8);      // barrier, crate
  prop(11.5, 15.7, 0.9, -21, -19.2); prop(12.7, 14.9, 0.55, -20.85, -19.35, 0.9);      // north street: car
  prop(3, 5, 0.9, -18.8, -18.3); prop(-1.6, -0.4, 1.2, -16.4, -15.2);      // barrier, crate
  prop(22, 23.8, 1, -5, -2); prop(19.8, 20.3, 0.9, -13, -11); prop(17.3, 18.5, 1.2, 1.6, 2.8);      // east street: market stall, barrier, crate
  // the roadblocks (looks: js/roadblocks.js). Each fills its street from wall to wall, without gaps, and is too high to step over
  prop(-25.6, -21.3, 1, -22, -15); prop(-24.8, -22.2, 1, -22, -19.2, 1);                  // north-west: collapsed house
  prop(34.2, 36.8, 1.1, -22, -15); prop(34.4, 36.6, 0.45, -21.6, -17.1, 1.1); prop(34.4, 36.6, 1.05, -17.1, -15.5, 1.1);      // north-east: burnt-out truck
  prop(-25.2, -21.9, 0.9, 7, 15); prop(-24.3, -22.6, 0.5, 7.9, 10.1, 0.9); prop(-24.5, -22.8, 0.5, 12, 14.2, 0.9); prop(-26.8, -26.3, 0.9, 7, 15);      // south-west: crashed cars, barriers
  prop(33.4, 37.3, 1, 7, 15); prop(34.4, 36.4, 0.5, 9.2, 12.6, 1);                        // south-east: rubble and tyres
  prop(-37.5, -35.7, 0.9, -14.7, -10.5); prop(47.8, 49.6, 0.9, 2.1, 6.3);                   // parked cars in the far side streets
  prop(-17.8, -17.3, 0.9, -19.6, -17.6); prop(-15.8, -14.6, 1.2, -16.6, -15.4); prop(29.6, 30.1, 0.9, -21, -19); prop(27.4, 28.6, 1.2, -16.8, -15.6);      // cover in front of them: barriers and crates
  prop(-17.6, -17.1, 0.9, 8.4, 10.4); prop(-20.4, -19.2, 1.2, 13.4, 14.6); prop(30, 30.5, 0.9, 11.6, 13.6); prop(27, 28.2, 1.2, 7.4, 8.6);
  prop(1, 2.2, 1.1, 4.4, 5.6); prop(7.4, 9.4, 0.8, 5, 5.5);                    // south courtyard: crate, low wall
  prop(-4.6, -3.4, 1.1, -3.6, -2.4); prop(-4, -3.5, 0.8, -11, -9);             // west courtyard: crate, low wall
  prop(1, 3, 0.9, -14.6, -13.9); prop(11, 12.2, 1, -14.3, -13.3);              // north courtyard: wood pile, generator
  prop(15.2, 16.4, 1.1, -2.8, -1.6); prop(15.4, 15.9, 0.8, -12.4, -10.4);      // east courtyard: crate, low wall
  prop(0.3, 1.2, 0.8, -4.4, -2.2); prop(2.6, 3.8, 0.45, -3.4, -2.6);           // sofa, low table
  prop(10.9, 11.8, 1, -1.9, -0.9);                                             // hall cabinet
  prop(0.2, 3.9, 0.9, -9.8, -9.2); prop(2.2, 3.6, 0.75, -7.4, -6.6);           // kitchen counter, table
  prop(0.3, 2.3, 0.5, -9.7, -8.3, UP); prop(0.3, 1.1, 0.75, -7.1, -5.6, UP); prop(4.6, 5.8, 2, -9.8, -9.2, UP);      // back bedroom: bed, wardrobe
  prop(0.3, 1.7, 0.5, -4.7, -2.7, UP); prop(5, 5.8, 1, -0.9, -0.2, UP);        // front bedroom: bed, chest
  prop(11.3, 11.9, 0.55, -8.3, -7.2); prop(11.48, 11.9, 0.42, -7, -6.38);      // stair room: supply crate, ammo boxes
  prop(6.5, 7.8, 2, -0.6, -0.1, UP); prop(6.5, 6.53, 1.9, -1.24, -0.6, UP); prop(7.77, 7.8, 1.9, -1.24, -0.6, UP);      // landing: closet with rifles and its two open doors
  prop(7, 8.4, 0.7, 0.9, 1.7, UP);                                             // terrace table

  // the second line of the prompt at each door and gate
  const PLACES = {
    'front door': 'Front entrance', 'back door': 'Back entrance', 'living room side door': 'West entrance', 'hall side door': 'East entrance', 'kitchen door': 'Kitchen',
    'bedroom door': 'Front bedroom', 'back bedroom door': 'Back bedroom', 'terrace door': 'West terrace', 'landing terrace door': 'East terrace',
    'south sliding gate': 'South courtyard', 'north sliding gate': 'North courtyard', 'west gate': 'West courtyard', 'east gate': 'East courtyard',
  };
  for (const d of doors) d.place = PLACES[d.name];

  // where the player can start, and the point they look at: x, z, look x, look z
  const starts = [[-5.5, 13.2, 5, 7], [-10.9, -13.5, -5, -6], [-3, -20.6, 8, -15], [22.6, -15.5, 17, -8], [22.8, 9.5, 12, 7]].map(([x, z, a, b]) => ({ x, y: 0, z, yaw: Math.atan2(x - a, z - b) }));

  // where reinforcements can arrive once the documents are taken: x, z in the street (js/exit.js)
  const backup = [[-9.5, 11.5], [6.5, 13.3], [20.5, 11.5], [20.8, -8], [20, -18.5], [9, -18], [-8.6, -19.5], [-10.3, -1]];

  return {
    boxes, doors, backup,
    outside: [-1, UP, -1],         // on the terrace, just before the bedroom door: the first reinforcement comes up the outside stairs
    start: starts[0], starts,      // one is picked at random for each mission
    documents: { x: 0.72, y: UP + 0.75, z: -6.35 },          // on the desk in the back bedroom
    // One layout is picked at random for each mission. Eight enemies each. The last one guards the courtyard:
    // x, floor height, z, the point they face (x, z), and optionally a point they stroll to and back (x, z)
    layouts: [
      [ // 1: spread evenly
        [10.4, 0, 4, 5, 7, 4, 2], [1.7, 0, -1.6, 6, -2.6, 4.8, -4], [10.8, 0, -3.7, 9, 0, 8, -1.5], [1.6, 0, -8.2, 4.7, -5],
        [3.4, UP, -8.6, 4.7, -5], [2.6, UP, -1.6, 6, -2.5], [10, UP, 1.7, 5, 7, 7.4, 2.2],
        [3.6, 0, -12.8, 8, -15, 9.8, -12.8],
      ],
      [ // 2: stairs and landing guarded
        [2.8, 0, 2, 5, 7, 8, 3.6], [1.8, 0, -1, 6, -2.6], [9.6, 0, -7.6, 6.4, -9.4], [1.2, 0, -6, 4.7, -5],
        [10.5, UP, -2, 9.5, -5, 7.5, -1.9], [4.8, UP, -7.4, 4.7, -5], [9.6, UP, -11.1, 8, -15, 3, -11.1],
        [-3.4, 0, -4.6, -5, -6, -3.2, 1.5],
      ],
      [ // 3: most of them upstairs
        [7.4, 0, 1.5, 5, 7], [8, 0, -2, 9, 0, 10.5, -3.5], [3, 0, -8.4, 4.7, -5], [11.3, UP, -6, 9.5, -5],
        [7.5, UP, -3.5, 9.5, -5], [2.8, UP, -7.4, 4.7, -5, 5, -8.4], [4, UP, -3.6, 6, -2.5],
        [14.8, 0, -5.4, 17, -8, 15, 0.5],
      ],
      [ // 4: most of them downstairs
        [3.4, 0, 3, 5, 7, 6, 1.6], [11, 0, 6, 5, 7], [5.2, 0, -4.2, 6, -2.6], [2, 0, -1, 6, -2.6],
        [11, 0, -6.5, 7.7, -5, 7.5, -7.5], [9.5, UP, -6.2, 11.4, -9], [3.5, UP, -6.2, 4.7, -5],
        [-2.8, 0, 3.6, -5, -6, -1, -8.4],
      ],
      [ // 5: waiting in corners
        [10.8, 0, 1.2, 5, 7], [10.5, 0, -2.9, 7, -2.6, 7.6, -4], [5, 0, -7.5, 4.7, -5, 2, -5.9], [7.5, 0, -6.5, 7.7, -5],
        [10.8, UP, -3.6, 9.5, -5], [3, UP, -1.2, 6, -2.5, 3, -4], [-1.1, UP, -7.5, -5, -6, -1.1, -1],
        [15.6, 0, -9.4, 17, -8, 15, 1],
      ],
    ],
    lamps: [[3, 2.3, -2.5], [3, 2.3, -7.5], [9.6, 2.3, -2.5], [9, 5.2, -6.6], [3, 5.2, -2.6], [6.6, 2.4, 1.5], [3, 2.4, -11], [13, 2.4, -6],
      [-5, 2.75, -6, 'gate'], [17, 2.75, -8, 'gate']],      // above the two quiet gates, so you are easy to see there
    rooms: [
      ['South street', -38, 50, 0, 7, 15], ['North street', -38, 50, 0, -22, -15], ['Far west street', -38, -31, 0, -15, 7], ['Far east street', 43, 50, 0, -15, 7], ['West street', -12, -5, 0, -15, 7], ['East street', 17, 24, 0, -15, 7],
      ['West block, north stairs', -20, -18.3, 0, -15, -8.5], ['West block, south stairs', -20, -18.3, 0, 0.5, 7], ['East block, north stairs', 30.3, 32, 0, -15, -8.5], ['East block, south stairs', 30.3, 32, 0, 0.5, 7],
      ['West block, north room', -20, -12, UP, -15, -7.5], ['West block, open room', -20, -12, UP, -7.5, -0.5], ['West block, south room', -20, -12, UP, -0.5, 7],      // their floor is at 4 m; 3 puts them on the map's upper floor
      ['East block, north room', 24, 32, UP, -15, -7.5], ['East block, open room', 24, 32, UP, -7.5, -0.5], ['East block, south room', 24, 32, UP, -0.5, 7],
      ['South courtyard', -5, 17, 0, 0, 7], ['North courtyard', -5, 17, 0, -15, -10], ['West courtyard', -5, 0, 0, -10, 0], ['East courtyard', 12, 17, 0, -10, 0],
      ['South terrace', -2, 14, UP, 0, 3], ['North terrace', -2, 14, UP, -12, -10], ['West terrace', -2, 0, UP, -10, 0], ['East terrace', 12, 14, UP, -10, 0],
      ['Living room', 0, 6, 0, -5, 0], ['Hall', 6, 12, 0, -5, 0], ['Kitchen', 0, 6, 0, -10, -5], ['Stairs', 6, 12, 0, -10, -5],
      ['Front bedroom', 0, 6, UP, -5, 0], ['Landing', 6, 12, UP, -5, 0], ['Back bedroom', 0, 6, UP, -10, -5], ['Top of stairs', 6, 12, UP, -10, -5],
    ],
  };
})();
if (typeof module !== 'undefined') module.exports = LEVEL;
