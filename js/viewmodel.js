// The weapon on screen, plus bullet marks, brass and placeholder sounds.
// The rifle and hands themselves are modelled in gear.js, the pistol in pistol.js.
// how much things move. The gun trails behind your turns, swings a little past, then settles.
// Strafing: `left` and `right` are separate poses. shift: metres sideways, cant: tilt, swing: where the muzzle points, drop: metres down.
const MOTION = { turn: 0.017, maxTurn: 0.11, weight: 0.013, breathe: 0.005, bob: 0.029, runBob: 0.055, roll: 0.0075, gunBob: 0.009, gunRock: 0.016,
  left: { shift: 0.032, cant: 0.2, swing: -0.1, drop: 0.004 }, right: { shift: -0.024, cant: -0.13, swing: 0.07, drop: 0.012 } };
// Weight in the steps. Only looks: nothing here moves your bullets, and it all fades out while aiming, so the sight stays steady.
// land: how hard the gun drops as a foot lands [walking, running, crouched], tip: how much the muzzle nods with it, tilt: and rolls to that side, uneven: how much one step differs from the next.
// arms: the swing of the arms while running: side and up in metres, push: towards you and away, swing and roll in radians. low: crouched, the gun moves more from side to side and less up and down [side, up].
// start: how much the muzzle lifts when you set off and dips when you stop. climb: how far the gun trails behind on stairs, metres for every m/s, most: at most. steep: how much harder steps on stairs are.
// drop: landing after a fall, for every m/s: the gun drops, the muzzle dips, and the view (view: metres, nod: radians) a little. from: only falls faster than this, top: harder than this makes no difference.
const WEIGHT = { land: [0.2, 0.3, 0.08], tip: 1.9, tilt: 1.1, uneven: 0.25, arms: { side: 0.02, up: 0.014, push: 0.014, swing: 0.075, roll: 0.06 }, low: [1.6, 0.5], start: 0.8, climb: 0.011, most: 0.022, steep: 1.35, drop: { gun: 0.16, tip: 0.5, view: 0.13, nod: 0.09, from: 1.5, top: 7 } };
// The gun while aiming, normal and canted, on top of the little that is left of the hip movement. Only looks: bullets, the red dot and the laser dot stay where they are, the gun moves around them. Metres and radians.
// walk: with every pair of steps: from side to side, up and down, towards you, muzzle sideways, muzzle up and down, tilt. land: share of WEIGHT.land as each foot lands: down, nod, tilt.
// look: how far the gun trails behind when you look around (when: SWING): muzzle, metres sideways and up, tilt into the turn. strafe: sliding, tilting and pointing, a little behind you. start: setting off and stopping: towards you, nod. idle: never quite still: metres, radians.
// canted, pistol (without laser, so the iron sights stay readable), scope (through the SR-25's), small (the red dot above it): how much of all that. crouch: the same when crouched. camera: how much of the camera's movement while walking is left: position, tilt, nod, tilt when strafing. The scope keeps the calmer SHAKE.walk.aimed.
const AIMED = { walk: { side: 0.005, up: 0.0052, push: 0.004, turn: 0.013, nod: 0.01, roll: 0.028 }, land: [0.5, 0.6, 0.6], look: { turn: 0.32, side: 0.05, up: 0.035, roll: 0.55 }, strafe: { side: 0.0035, roll: 0.05, turn: 0.012 }, start: { push: 0.45, nod: 0.5 }, idle: [0.0008, 0.0032],
  canted: 1.9, pistol: 0.65, scope: 0.3, small: 1, crouch: 0.65, camera: { sway: 0.55, roll: 0.9, nod: 0.4, tilt: 0.8 } };
// The gun has its own weight: when you look around it keeps pointing where it was, then catches up, swings a little past and settles. On top of MOTION.turn. Only looks, the laser dot stays where it was.
// share: how much of your turn it misses at first. pull, calm: the arms bringing it back: lower pull = later, lower calm = swings further past. most: never further behind than this, in radians.
// turn, nod: muzzle sideways, up and down. side, up: metres for every radian, roll: tilt into the turn. aimed: the same delay while aiming, share of it for AIMED.look. dip, lift: less of the nod when looking up, and of the rise when looking down, or the end of the stock comes into view. busy: share left while reloading or looking at the magazine.
const SWING = { share: 0.55, pull: 58, calm: 8.6, most: 0.12, turn: 0.75, nod: 0.6, side: 0.2, up: 0.2, roll: 0.6, aimed: 0.3, dip: 0.45, lift: 0.1, busy: 0.35 };
// Raising the gun to aim, crouching and leaning. Only looks, and gone as soon as you aim: the sight ends up exactly in the same place, at the same moment.
// arc: halfway up the gun is this far off the straight line: x, y, z in metres, nose: muzzle up, roll: tilted, in radians. back: share of that on the way down. seat: the small push as the stock meets the shoulder: z towards you, roll. ready: the same after a sprint, downwards.
// crouch: how the gun sits when crouched, closer to you: x, y, z, roll. duck: how far it lags behind on the way down and up: metres, nose in radians. lean: how much it tilts along with you, and slides to that side in metres.
const RAISE = { arc: { x: 0.008, y: -0.009, z: 0.014, nose: 0.04, roll: 0.085 }, back: 0.45, seat: { z: 0.13, roll: 0.3 }, ready: 0.2, crouch: { x: -0.008, y: 0.004, z: 0.022, roll: 0.05 }, duck: { y: 0.034, nose: 0.11 }, lean: { roll: -0.1, x: 0.012 } };
// Breathing. rate: breaths [calm, out of breath], in radians per second. deep: how much deeper when out of breath (from the hip only). uneven: how much one breath differs from the next. tire, rest: seconds of sprinting until out of breath, and to recover
const BREATH = { rate: [1.45, 3.5], deep: 2.2, uneven: 0.35, tire: 9, rest: 12 };
// Camera shake. shot: a sharp jolt for every bullet (roll: tilt, jolt: up, down and sideways). walk: a slow sway with every step, in radians. aimed: how much of the jolt or sway is left while aiming (the tilt stays, it doesn't move your aim).
const SHAKE = { shot: { roll: 0.58, jolt: 1.25, aimed: 0.6 }, walk: { roll: 0.0065, nod: 0.0065, aimed: 0.2, run: 1.6 } };
// The green laser, from the right lens of the module (H key). beam: strength at the lens and at the dot, fading in between. dot: radius of the glow in retro pixels, close by and far away. dotLight: brightness of the whole dot, 1 = full. sway: how much the dot follows the movement of the gun.
const LASER = { colour: [0.16, 1, 0.3], beam: [0.6, 0.0], dot: [5, 2], dotLight: 0.6, sway: 0.35, kick: 0.35, canted: 0.3, slide: 1.4 };      // canted, slide: while aiming canted with the laser: share of the muzzle's turning that is left, and how much more the whole gun moves sideways, up and down instead
// Suppressor smoke. amount: how thick, aimed: share of that while aiming, so it doesn't hide the target.
const SMOKE = { amount: 0.3, aimed: 0.4, puffs: 3, life: 0.9, wisp: 2.2 };
// Switching fire mode: the front hand stays put and the back of the rifle bobs up a little as the thumb moves the selector.
const FLIP = { hold: 0.1, up: 0.03, cant: -0.025, aimed: 0.35 };
// Switching the laser or the infrared flashlight: a light press on a soft button. The back of the rifle stays put and the front dips a little under the thumb. hold: seconds, down: tilt in radians, back: where it turns, metres behind the sight, aimed: share left while aiming.
const PRESS = { hold: 0.07, down: 0.034, back: 0.2, aimed: 0.35 };
// How far the gun travels with each shot, [aimed, extra from the hip]. back: metres towards you, rise: metres up, tip: muzzle up in radians, cant: extra tip when aiming canted. twist and swing: random roll and sideways turn. calm: how fast it returns, higher is quicker.
const RECOIL = { back: [0.042, 0.036], rise: [0.002, 0.013], tip: [0.014, 0.116], pistolTip: [0.11, 0.13], cant: 0.04, twist: 2.4, swing: 3.8, calm: 11 };
// where each weapon sits: from the hip and while aiming. kick: how hard it jumps on screen
// The left hand during a rifle reload. Each line: moment (0 to 1), where the middle of the grip is, how the arm is turned (radians), what the fingers do. null = on the handguard.
const GRIPS = { guard: { fingers: [0, 0, 0], thumb: [0, 0, 0] }, open: { fingers: [-38, -22, -12], thumb: [-14, -26, -14] }, mag: { fingers: [33, -14, 9], thumb: [-14, -6, -1] }, flat: { fingers: [-52, -36, -18], thumb: [-8, -14, -8] }, pinch: { fingers: [38, 2, 20], thumb: [-6, 2, 6] }, hold: { fingers: [-34, -34, -22], thumb: [-10, -8, -4] } };      // pinch: around the pistol's small magazine, hold: flat under the documents
const RELOAD = [
  [0, null, null, 'guard'], [0.08, [-0.012, 0, 0.004], [0, 0, 0], 'open'], [0.21, [-0.032, -0.198, -0.049], [1.265, 0.202, 0.148], 'open'], [0.26, [0.013, -0.198, -0.061], [1.265, 0.202, 0.148], 'mag'], [0.29, [0.013, -0.198, -0.061], [1.265, 0.202, 0.148], 'mag'],
  [0.42, [-0.036, -0.448, -0.007], [1.265, 0.202, 0.148], 'mag'], [0.47, [-0.036, -0.448, -0.007], [1.265, 0.202, 0.148], 'mag'], [0.61, [0.013, -0.198, -0.061], [1.265, 0.202, 0.148], 'mag'], [0.65, [0.013, -0.198, -0.061], [1.265, 0.202, 0.148], 'mag'],
  [0.7, [-0.032, -0.198, -0.049], [1.265, 0.202, 0.148], 'open'], [0.76, [-0.056, -0.1, 0.06], [0.7, 0, 0], 'flat'], [0.78, [-0.049, -0.1, 0.06], [0.7, 0, 0], 'flat'], [0.89, [-0.012, 0, 0.004], [0, 0, 0], 'open'], [1, null, null, 'guard']];
// The same with rounds left: the bolt is still closed, so no slap on the bolt release. A short tug to check that the magazine holds, then back to the handguard. It takes just as long.
const RELOAD_KEPT = [...RELOAD.slice(0, 9), [0.7, [0.012, -0.203, -0.061], [1.265, 0.202, 0.148], 'mag'], [0.75, [0.013, -0.198, -0.061], [1.265, 0.202, 0.148], 'mag'], [0.8, [-0.032, -0.198, -0.049], [1.265, 0.202, 0.148], 'open'], [0.93, [-0.012, 0, 0.004], [0, 0, 0], 'open'], [1, null, null, 'guard']];
// Switching weapons. low: where a gun goes when it is put away and where the other one comes from: [x, y, z] in metres and [nose, turn, roll] in radians. The rifle hangs down across your chest, the pistol goes to the holster on your right hip. late: under 1 = the muzzle follows later than the gun when drawing, and leads when putting away.
// hand: the left hand leaves the handguard and takes hold of it again (a moment in RELOAD). settle: the small push at the end of drawing
const DRAW = { rifle: { low: [-0.07, -0.25, 0.02], turn: [-0.6, 0.7, 0.6] }, pistol: { low: [0.07, -0.22, 0.13], turn: [-0.9, -0.2, -0.3] }, late: 0.7, hand: 0.15, settle: 0.22 };
// The trigger finger, first finger of the right hand, in degrees like GRIPS. ready: touching the trigger, pull: a shot, off: straight along the gun, whenever you can't shoot: running, reloading, looking at the magazine, switching. raise: and that much upwards. hold: seconds a pull takes
const TRIGGER = { ready: [0, -6, -5], pull: [1, 4, 3], off: { rifle: [-3, -50, -33], pistol: [-3, -24, -22] }, raise: { rifle: 4, pistol: 17 }, hold: 0.07 };
// Opening a door: the gun pushes it open with its tip. time: seconds, there and back: shares of that time: reaching the door, starting to pull back. move: x, y, z in metres, turn: [nose up, muzzle to the left, roll]; the rifle moves less, or you would see the end of its stock. touch: the small bump as it meets the door. Not while aiming, reloading or switching. Closing has no movement (user's choice, like the hand that is not used here).
// bop: breaking in at a gate, the gun bops down with every bang and comes back: metres per second, a bit more with the last one. Never forward (user's choice)
const PUSH = { time: 0.6, there: 0.27, back: 0.5, rifle: { move: [-0.026, -0.004, -0.055], turn: [0.05, 0.015, 0.09] }, pistol: { move: [-0.03, 0.012, -0.085], turn: [0.035, 0.13, 0.07] }, touch: 0.35, bop: 0.4 };
// Getting hit: the view and the gun jerk away from the shot, then your grip is unsteady for a moment. Only looks: your bullets go exactly where they would have gone.
// view: [nod back when hit from the front, turn, tilt when hit from the side] in radians. gun: back, side: metres; nose, turn, roll: radians. aimed: how much is left while aiming, scope: the same through the magnified scope. legs: a leg hit jerks less, but you sag: metres per second.
// behind: the gun moves less when you are hit from behind, or you would see the end of the stock. shake: how far the gun trembles in radians, settle: seconds until your grip is firm again. most: the limit when several shots land together
const HIT = { view: [0.03, 0.016, 0.05], gun: { back: 0.03, side: 0.024, nose: 0.085, turn: 0.07, roll: 0.1 }, aimed: 0.3, scope: 0.12, legs: 0.6, sag: 0.55, behind: 0.4, shake: 0.016, settle: 1.3, most: 1.4 };
// The left hand in the world: it takes the documents (not used for doors, gates or the night vision goggles, user's choice). Only looks: it never waits for anything and nothing waits for it. As soon as you shoot, aim, reload or switch, it goes back to the gun; while your hands are busy it stays there.
// ways: how the hand is turned: [where the fingers point, where the palm faces], x to the right, y up, z towards you. time: seconds. keys: [share of the time, middle of the palm in metres from your eye, way, fingers as in GRIPS]; it starts and ends at the gun.
// rest: where the hand comes from with the pistol, below the screen. back: seconds to let go when interrupted. tilt: how the rifle tips while one hand holds it: [nose, roll]. paper: the folder in your hand: [place next to the palm], [turned], from and to: share of the time
const REACH = { ways: { grab: [[0.35, 0.02, -0.94], [0.45, 0.85, 0]] }, rest: [-0.2, -0.36, -0.2], back: 0.12, tilt: [-0.05, 0.07],
  docs: { time: 0.95, keys: [[0.24, [-0.08, -0.125, -0.42], 'grab', 'open'], [0.36, [-0.065, -0.115, -0.44], 'grab', 'hold'], [0.66, [-0.13, -0.34, -0.26], 'grab', 'hold']], paper: { at: [0.048, 0.03, -0.05], turn: [0.3, 0.3, 0.1], from: 0.27, to: 0.66 } } };
const LIFT = { nose: 0.22, roll: 0.4, x: 0, y: -0.025, z: 0 };      // how the rifle tips while reloading. The magazine swap stays below the screen, by choice
// Bumps during a rifle reload, each at its moment (0 to 1), in time with the sounds. last: only when the gun was empty, up: the gun moves up (or down), tip: muzzle up, roll: twist, view: how much the camera nods along.
const BUMPS = [
  { at: 0.29, up: -0.35, tip: -1.1, roll: 0.9, view: -0.12 },      // the old magazine is pulled out
  { at: 0.605, up: 0.95, tip: 2.6, roll: -1.5, view: 0.5 },        // the new one is pushed in
  { at: 0.77, up: 0.2, tip: 0.8, roll: 1.8, view: 0.15, last: true },          // the hand hits the bolt release
];
const HANDLING = 0.011;      // the constant wobble while both hands are busy, in radians
// The pistol reload. down: how far it sinks in metres, so the magazine swap stays below the screen but the gun stays in view. nose: muzzle up, roll: sideways tilt, turn: muzzle inwards, in radians.
// side and back: metres towards the middle and towards you. brace: how far it sinks to meet the new magazine. wobble: constant hand movement in radians. bumps: as in BUMPS, in time with the sounds.
const DIP = { down: 0.055, nose: 0.3, roll: 0.35, turn: 0.09, side: 0.01, back: 0.018, brace: 0.006, wobble: 0.013, bumps: [
  { at: 0.085, up: -0.12, tip: 0.5, roll: -0.7, view: 0 },         // the thumb presses the magazine release
  { at: 0.585, up: 0.5, tip: 1.8, roll: -0.8, view: 0.25 },        // the new magazine is pushed in
  { at: 0.835, up: -0.12, tip: -0.9, roll: 0.6, view: 0.08, last: true },      // the slide snaps forward
] };
// Looking at the magazine (hold R). gun: how the rifle rises [x, y, z] and turns, at: where the middle of the magazine is in front of your eye, turn: how it is turned, slide: how far the hand moves down along it, so the window stays free, out: metres straight down before it leaves the rifle.
// Pistol: it sinks as in a reload (DIP) and the left hand brings its magazine up. at, turn: as above, lean: how much more the magazine leans than a rifle's, hand: where the hand sits on it compared with a rifle's magazine
const LOOK_AT = { gun: [0, 0.015, 0], tip: [0.22, 0, -0.4], at: [-0.068, -0.098, -0.34], turn: [0.35, 1.25, 0.12], slide: [0, -0.03, -0.012], out: 0.09, middle: [-0.11, 0.045],
  pistol: { at: [-0.06, -0.085, -0.27], turn: [0.35, 1.25, 0.12], lean: 0.43, hand: [0, -0.045, 0.012], out: 0.09 } };
const RIPPLE = 0.22;      // fingers move one after another: how much later each next finger starts (0 = all together)
// How the gun and hands follow the light where you stand. dark: brightness without any direct light, inside and outside. full: how much direct light counts as fully lit. speed: how quickly it changes.
const GUNLIGHT = { dark: [0.09, 0.15], full: 0.95, speed: 5 };
// Canted aiming: the rifle rolls to the left and sits lower, so you look over it and follow the laser.
const CANT = { roll: 0.72, x: 0.03, y: -0.085, z: -0.04 };
const PISTOL_CANT = { roll: 0.38, x: 0.048, y: -0.054, z: -0.055 };      // the same for the Glock, with less tilt and a bit more than halfway to where it is at the hip (HOLD.pistol)
const OVER = 0.0055;      // aiming the pistol with its laser on: metres it sits lower, so the front sight doesn't hide the dot
const SCOPED = { kick: 0.4 };      // the SR-25 with its scope: how far it jumps back towards your eye, compared with the other rifles
const HOLD = { rifle: { hip: [0.082, -0.068, -0.29], aim: -0.17, kick: 1, bore: RIFLE.bore, tip: RIFLE.muzzle, port: -0.01 }, pistol: { hip: [0.085, -0.092, -0.4], aim: -0.3, kick: 1.5, bore: PISTOL.bore, tip: PISTOL.muzzle, port: PISTOL.port } };
const EYE = { distance: -HOLD.rifle.aim };      // metres between your eye and the rifle's sight while aiming: further away looks smaller. Set in the menu (Dev); HOLD.rifle.aim is the standard. The pistol moves in the same proportion
const DEATH = { fall: 0.4, end: 2 };      // seconds to hit the ground, and until the end screen
function makeViewmodel(world, onHurt, blood, tex) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.01, 5), root = new THREE.Group(), rigs = { rifle: new THREE.Group(), pistol: new THREE.Group() }; scene.add(root); root.add(rigs.rifle, rigs.pistol); rigs.pistol.visible = false;
  const sky = new THREE.HemisphereLight(0xc8c6c4, 0x4a4038, 1.15), sun = new THREE.DirectionalLight(0xffc090, 0.85); sun.position.set(-2, 3, 1.5); scene.add(sky, sun);
  const still = m => { m.defines = { NO_SNAP: '' }; return m; }, M = c => still(new THREE.MeshLambertMaterial({ color: c, flatShading: true }));      // the gun does not wobble, so the sight stays clear
  const brass = M(0xc89a48);
  let hold = HOLD.rifle; const skins = {}, skin = n => skins[n] ??= still(new THREE.MeshLambertMaterial({ map: tex[n], vertexColors: true, color: n === 'camoSleeve' ? 0xb4b0a8 : 0xffffff })), rifles = {}, pistol = makePistol(rigs.pistol, skin), pistolLens = makePistolLaser(rigs.pistol, skin).group.userData.beam; let rifle, selector, mag, left; const lensPic = makeLens();
  // the KS-1, KS-3 or MCX: each is built the first time it is chosen, then kept
  let lent = null; const lend = on => { if (on && !lent) { lent = left.parent; root.add(left); } else if (!on && lent) { lent.add(left); lent = null; } };      // the rifle's left hand also holds the pistol's magazine
  function setRifle(kind) {
    lend(false);
    rifleLength(kind); Object.assign(HOLD.rifle, { tip: RIFLE.muzzle, bore: RIFLE.bore, port: RIFLE.port }); const r = rifles[kind] ??= (() => { const g = new THREE.Group(); rigs.rifle.add(g); const made = makeRifle(g, skin); if (made.scope) made.scope.lens.material = lensPic.glass; return { g, made, lens: RIFLE.lens }; })();
    for (const k in rifles) rifles[k].g.visible = k === kind; RIFLE.lens = r.lens; const turned = selector ? selector.rotation.x : 0; rifle = r.made; ({ selector, mag, left } = rifle); selector.rotation.x = turned; rifle.setSight(GEAR.sight);
  }
  { let first = 'KS-3'; try { const saved = localStorage.getItem('barrel'); if (Object.hasOwn(BARRELS, saved || '')) first = saved; } catch { /* storage off */ } setRifle(first); }      // the rifle chosen in the menu, so no other one is built while loading
  let sight = null;      // where the red dot is, sideways from the middle, as a share of the picture height. null = not aiming. hud.js draws it
  const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.011), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.45 })); flash.visible = false; root.add(flash);

  // --- smoke: flat, chunky puffs that drift up from the suppressor and the ejection port ---
  const smoke = [], puffGeo = new THREE.CircleGeometry(1, 7), at = new THREE.Vector3(), puffMat = new THREE.MeshBasicMaterial({ color: 0x9a9994, transparent: true, opacity: 0, depthWrite: false }); let heat = 0, wispT = 0;
  { const o = new THREE.Mesh(puffGeo, puffMat); o.visible = false; scene.add(o); }      // prepared while loading
  function puff(x, y, z, v, size, thick, life) {
    const o = new THREE.Mesh(puffGeo, puffMat.clone());
    root.updateMatrixWorld(); root.localToWorld(at.set(x, y, z)); o.position.copy(at); o.rotation.z = Math.random() * 6; scene.add(o); smoke.push({ o, v, size, thick, life, t: 0, spin: (Math.random() - 0.5) * 2 });
  }
  const r2 = n => (Math.random() - 0.5) * n;
  function shotSmoke() {
    for (let i = 0; i < SMOKE.puffs; i++) puff(r2(0.01), hold.bore + r2(0.01), hold.tip - 0.01 - i * 0.015, [r2(0.5), r2(0.2) + 0.08, -0.6 + i * 0.2], 0.022 + Math.random() * 0.025, 1 - 0.72 * Math.min(1, heat * 1.6), SMOKE.life * (0.6 + Math.random() * 0.6));
    puff(0.018, hold.bore + 0.006, hold.port, [0.16 + Math.random() * 0.1, 0.12, 0.02], 0.014, 0.7, 0.35); heat = Math.min(1, heat + 0.14);
  }
  function moveSmoke(dt, turned, tilted, aim) {
    heat = Math.max(0, heat - dt / SMOKE.wisp); wispT -= dt;
    if (heat > 0.2 && wispT <= 0) { wispT = 0.07; puff(r2(0.006), hold.bore + 0.01, hold.tip, [r2(0.03), 0.09 + Math.random() * 0.04, -0.02], 0.012, 0.45 * heat, 0.8); }     // a thin trail once the barrel is warm
    for (let i = smoke.length; i--;) {
      const s = smoke[i], p = s.o.position; s.t += dt; const k = s.t / s.life; if (k >= 1) { scene.remove(s.o); s.o.material.dispose(); smoke.splice(i, 1); continue; }
      const slow = Math.exp(-3.5 * dt); s.v[0] *= slow; s.v[2] *= slow; p.x += s.v[0] * dt - turned * p.z; p.y += s.v[1] * dt + tilted * p.z; p.z += s.v[2] * dt; s.o.rotation.z += s.spin * dt;      // stays behind when you turn
      s.o.scale.setScalar(s.size * (0.5 + 1.8 * Math.sqrt(k))); s.o.material.opacity = SMOKE.amount * s.thick * (1 - k) * Math.min(1, k * 12) * (1 - (1 - SMOKE.aimed) * aim);
    }
  }

  // --- left hand: moves between the lines of RELOAD, and the magazine follows it while held ---
  let moves = RELOAD, kept = false, lifted = 0, broken = 0, looked = 0; const lp = new THREE.Vector3(), handAt = (k, i) => { const [, p, r] = moves[k], g = rifle.grip; return i ? r || [0, 0, 0] : !p ? [g.x, g.y, g.z] : p[1] === 0 ? [g.x + p[0], g.y + p[1], g.z + p[2]] : p.map((v, n) => v + rifle.magAt[n]); };
  const bent = (name, f) => { const l = f < 4 ? GRIPS[name].fingers : GRIPS[name].thumb, d = rifle.turned; return d && name !== 'guard' ? l.map((v, k) => v + d[f][k]) : l; };      // the MCX hand starts from a wider grip, so it needs other angles to reach the same shape
  function moveLeft(t) {
    const RELOAD = moves; let k = 0; while (k < RELOAD.length - 2 && t > RELOAD[k + 1][0]) k++; const A = RELOAD[k], B = RELOAD[k + 1]; const smooth = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, raw = (t - A[0]) / (B[0] - A[0]), s = smooth(raw), mid = (a, b, s) => a.map((v, i) => v + (b[i] - v) * s);
    const p = mid(handAt(k, 0), handAt(k + 1, 0), s); left.rotation.set(...mid(handAt(k, 1), handAt(k + 1, 1), s)); left.position.set(...p).sub(lp.copy(rifle.grip).applyEuler(left.rotation));      // turns around the middle of the grip
    rifle.pose({ fingers: [0, 1, 2, 3].map(i => mid(bent(A[3], i), bent(B[3], i), smooth(raw * (1 + RIPPLE * 3) - RIPPLE * i))), thumb: mid(bent(A[3], 4), bent(B[3], 4), s) });
    mag.rotation.set(0, 0, 0); const held = handAt(3, 0); if (t > RELOAD[4][0] && t < RELOAD[7][0]) mag.position.set(p[0] - held[0], p[1] - held[1], p[2] - held[2]); else mag.position.set(0, 0, 0);
  }

  // Looking at the magazine, t from 0 to 1: the hand grips it as in a reload, pulls it down and brings it in front of you, then all of that backwards
  const lookP = [new THREE.Vector3(), new THREE.Vector3()], lookM = new THREE.Matrix4(), lookH = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), from = new THREE.Vector3(), to = new THREE.Vector3(), turned = new THREE.Quaternion(), none = new THREE.Quaternion();
  const part = (t, a, b, c, d) => { const e = (x, y) => { const v = Math.max(0, Math.min(1, (t - x) / (y - x))); return v * v * (3 - 2 * v); }; return e(a, b) - e(c, d); };
  function lookLeft(t) {
    moveLeft(0.275 * (Math.min(1, t / 0.17) - Math.max(0, (t - 0.88) / 0.12))); const down = part(t, 0.17, 0.27, 0.78, 0.87), s = part(t, 0.22, CHECK.from, CHECK.to, 0.82); if (!down && !s) return;
    const L = LOOK_AT, m = rifle.magAt, [y, z] = L.middle; from.set(m[0], KS_BORE + y + m[1], RIFLE.front + z + m[2]);
    // where it goes is fixed to the rifle in its raised position, so it sways along
    lookM.compose(to.set(...HOLD.rifle.hip).add(lp.set(...L.gun)), turned.setFromEuler(new THREE.Euler(L.tip[0], 0.05 + L.tip[1], L.tip[2])), one).invert(); to.set(...L.at).applyMatrix4(lookM); turned.invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...L.turn)));
    left.updateMatrix(); lookH.copy(left.matrix); const home = from.clone(); from.y -= down * L.out * (1 - s); from.lerp(to, s); none.identity().slerp(turned, s);
    lookM.compose(from, none, one).multiply(new THREE.Matrix4().makeTranslation(-home.x, -home.y, -home.z)); lookM.decompose(mag.position, mag.quaternion, lp);
    lookH.premultiply(new THREE.Matrix4().makeTranslation(...L.slide.map(v => v * s))).premultiply(lookM).decompose(left.position, left.quaternion, lp);
  }

  // The left hand reaches out into the world, see REACH. Worked out as seen from your eye, then turned into the space of the gun, so the hand stays put while the gun sways
  const folder = new THREE.Group(); { const add = (c, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); folder.add(m); }; add(0x8a6a30, 0.15, 0.014, 0.21, 0, 0, 0); add(0xa09c90, 0.13, 0.004, 0.18, 0.006, 0.009, 0.003); add(0x949084, 0.105, 0.003, 0.15, 0.03, 0.0125, 0.03); } folder.visible = false; root.add(folder);
  // the open hand in the rifle's own space: fingers, palm, and the third direction
  const frame = (d, n) => { const D = new THREE.Vector3(...d).normalize(), N = new THREE.Vector3(...n); N.addScaledVector(D, -N.dot(D)).normalize(); return new THREE.Matrix4().makeBasis(D, N, D.clone().cross(N)); }, handBack = frame([0.724, -0.152, -0.673], [0.154, 0.987, -0.057]).transpose();
  const waysTo = Object.fromEntries(Object.entries(REACH.ways).map(([k, [d, n]]) => [k, new THREE.Quaternion().setFromRotationMatrix(frame(d, n).multiply(handBack))]));
  let reach = null; const palm = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: null }, gunP = new THREE.Vector3(), gunQ = new THREE.Quaternion(), rootInv = new THREE.Matrix4(), handM = new THREE.Matrix4(), unit = new THREE.Vector3(1, 1, 1);
  const angles = name => [0, 1, 2, 3, 4].map(i => bent(name, i)), blend = (a, b, s) => a.map((l, i) => l.map((v, k) => v + (b[i][k] - v) * s));
  const busy = () => gun.reloading || gun.checking || gun.next || gun.low > 0.3 || life.over === 'lost' || gun.aim > 0.3;
  function reachOut(kind) { if (busy()) return; reach = { ...REACH[kind], kind, t: 0, hold: 1, cut: false, from: reach && palm.f ? { p: palm.p.clone(), q: palm.q.clone(), f: palm.f } : null }; }
  function reaching(dt, small) {
    folder.visible = false; if (!reach) return 0; const R = reach; R.t += dt / R.time; if (busy() || pullT > 0) R.cut = true; if (R.cut) R.hold -= dt / REACH.back; if (R.t >= 1 || R.hold <= 0) { reach = null; if (small) lend(false); else if (!gun.reloading && !gun.checking && !gun.next) moveLeft(0); return 0; }
    const ease = v => v * v * (3 - 2 * v); root.updateMatrix(); rootInv.copy(root.matrix).invert();
    // where the hand would be without all this: at the gun, or below the screen with the pistol
    if (small) { gunP.set(...REACH.rest); gunQ.copy(waysTo[R.keys[0][2]]); lend(true); } else { left.updateMatrix(); handM.multiplyMatrices(root.matrix, left.matrix); gunQ.setFromRotationMatrix(handM); gunP.copy(rifle.grip).applyMatrix4(handM); }
    const home = { p: gunP, q: gunQ, f: angles('guard') }, at = i => i < 0 ? R.from || home : i >= R.keys.length ? home : { p: lookP[i % 2].set(...R.keys[i][1]), q: waysTo[R.keys[i][2]], f: angles(R.keys[i][3]) }, when = i => i < 0 ? 0 : i >= R.keys.length ? 1 : R.keys[i][0];
    let i = -1; while (i < R.keys.length - 1 && R.t >= when(i + 1)) i++; const A = at(i), B = at(i + 1), e = ease(Math.min(1, (R.t - when(i)) / (when(i + 1) - when(i)))), h = ease(Math.max(0, R.hold));
    palm.p.copy(A.p).lerp(B.p, e); palm.q.copy(A.q).slerp(B.q, e); palm.f = blend(A.f, B.f, e); if (R.cut) { palm.p.lerp(gunP, 1 - h); palm.q.slerp(gunQ, 1 - h); }
    handM.compose(palm.p, palm.q, unit).premultiply(rootInv).decompose(left.position, left.quaternion, lp); left.position.sub(lp.copy(rifle.grip).applyQuaternion(left.quaternion)); if (!R.cut || !gun.reloading) rifle.pose({ fingers: palm.f.slice(0, 4), thumb: palm.f[4] });
    if (R.paper && R.t > R.paper.from && R.t < R.paper.to && !R.cut) { folder.visible = true; handM.compose(lp.set(...R.paper.at).add(palm.p), gunQ.setFromEuler(new THREE.Euler(...R.paper.turn)), unit).premultiply(rootInv).decompose(folder.position, folder.quaternion, lp); }
    return h * Math.min(1, R.t / 0.15, (1 - R.t) / 0.25);
  }

  // The same for the pistol: the magazine drops out of the grip below the screen, where the left hand takes it
  const PMAG = { middle: P(757, 590), top: P(705, 420) }, placed = new THREE.Matrix4(), shift = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  function lookPistol(t) {
    const L = LOOK_AT.pistol, m = rifle.magAt, down = part(t, 0.14, 0.24, 0.8, 0.9), s = part(t, 0.22, CHECK.from, CHECK.to, 0.82), [z, y] = PMAG.middle, hip = HOLD.pistol.hip, hold = s > 0.01; lend(hold); if (!down && !s) return;
    lookM.compose(to.set(hip[0] - DIP.side, hip[1] - DIP.down, hip[2] + DIP.back), turned.setFromEuler(new THREE.Euler(DIP.nose * 0.88, 0.05 + DIP.turn, -DIP.roll)), one).invert(); to.set(...L.at).applyMatrix4(lookM); turned.invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...L.turn))); const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(L.lean, 0, 0));
    from.set(0, y - down * L.out * 0.95 * (1 - s) - Math.sin(Math.PI * s) * 0.05, z + down * L.out * 0.31 * (1 - s)); from.x = to.x * s; from.y += (to.y - y) * s; from.z += (to.z - z) * s; none.copy(lean).invert().slerp(turned, s);      // none: how an upright magazine would be turned
    placed.compose(from, none, one); lookM.copy(placed).multiply(lookH.makeRotationFromQuaternion(lean)).multiply(shift(0, -y, -z)).decompose(pistol.mag.position, pistol.mag.quaternion, lp);
    if (hold) { moveLeft(0.275); rifle.pose({ fingers: [0, 1, 2, 3].map(i => bent('pinch', i)), thumb: bent('pinch', 4) }); left.updateMatrix(); lookH.copy(left.matrix).premultiply(shift(L.hand[0] - m[0], L.hand[1] - KS_BORE - LOOK_AT.middle[0] - m[1], L.hand[2] - RIFLE.front - LOOK_AT.middle[1] - m[2])).premultiply(placed).decompose(left.position, left.quaternion, lp); }
  }
  // the top of the magazine on the screen, 0 to 1 from the left and from the top, while you hold it up
  const topOf = new THREE.Vector3(); let magSpot = null;
  function findSpot(small) {
    if (!looked || !gun.checking || part(looked, 0.22, CHECK.from, CHECK.to, 0.82) < 0.9) { magSpot = null; return; }
    const o = small ? pistol.mag : mag, m = rifle.magAt; if (small) topOf.set(0, PMAG.top[1], PMAG.top[0]); else topOf.set(m[0], KS_BORE - 0.042 + m[1], RIFLE.front + 0.034 + m[2]);
    o.updateMatrix(); root.updateMatrix(); topOf.applyMatrix4(o.matrix).applyMatrix4(root.matrix).project(cam); magSpot = [topOf.x / 2 + 0.5, 0.5 - topOf.y / 2];
  }

  // --- laser. The dot lies where the gun points in the level; the beam is drawn from the lens to that spot on the screen ---
  let laserX = 0, laserY = 0;
  const laser = (() => {
    const make = (vertex, fragment) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { colour: { value: new THREE.Vector3(...LASER.colour) }, time: { value: 0 }, size: { value: 5 }, show: { value: 1 } }, vertexShader: vertex, fragmentShader: fragment });
    const line = new THREE.BufferGeometry(), spot = new THREE.BufferGeometry(); line.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); line.setAttribute('far', new THREE.BufferAttribute(new Float32Array([0, 1]), 1)); spot.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    const beam = new THREE.Line(line, make(`attribute float far; varying vec2 along; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); along = vec2(far * gl_Position.w, gl_Position.w); }`,
      `uniform vec3 colour; uniform float time; varying vec2 along; void main() { float dust = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23)) + floor(time * 14.0)) * 43758.5); gl_FragColor = vec4(colour, mix(${LASER.beam[0].toFixed(3)}, ${LASER.beam[1].toFixed(3)}, pow(clamp(along.x / along.y, 0.0, 1.0), 0.65)) * (0.6 + 0.4 * dust)); }`));
    const dot = new THREE.Points(spot, make(`uniform float size; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * 2.0 + 1.0; }`,
      `uniform vec3 colour; uniform float size, show; void main() { float r = length((gl_PointCoord - 0.5) * (size * 2.0 + 1.0)); if (r > size + 0.3) discard; gl_FragColor = r < max(1.1, size * 0.24) ? vec4(mix(colour, vec3(1.0), 0.45), show) : vec4(colour, show * 0.6 * pow(1.0 - r / (size + 1.0), 1.4)); }`));
    for (const o of [beam, dot]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); } return { beam, dot };
  })();
  // --- infrared flashlight (G key), seen through night vision only (IR in js/night.js) ---
  const torch = new THREE.SpotLight(0xffffff, 0, IR.reach, IR.angle * Math.PI / 180, IR.soft, 1); world.add(torch, torch.target);
  // where the gun points in the level. The gun is drawn with a narrower lens than the level, so the same spot on the screen is a wider angle in the level
  function gunWay(eye) {
    const k = Math.tan(cam.fov * Math.PI / 360) / Math.tan(eye.fov * Math.PI / 360), lx = laserX, ly = laserY, c = Math.cos(ly), dir = new THREE.Vector3(-Math.sin(lx) * c, Math.sin(ly), -Math.cos(lx) * c), flat = Math.max(0.1, -dir.z);
    return { dir, flat, way: new THREE.Vector3(dir.x / k, dir.y / k, -flat).normalize().applyQuaternion(eye.quaternion) };
  }
  let over = 0; const moduleOn = what => !life.over && (gun.which === 'pistol' ? gun.small[what] : gun[what] && rifle.module);      // each gun has its own switches
  function aimTorch(eye) {
    if (!moduleOn('torch') || !night.shown) { torch.intensity = 0; return; }
    const { way } = gunWay(eye), side = new THREE.Vector3(gun.which === 'pistol' ? 0 : RIFLE.lens[0] > 0.03 ? 0.06 : -0.06, gun.which === 'pistol' ? -0.12 : -0.08, 0).applyQuaternion(eye.quaternion); torch.position.copy(eye.position).add(side); torch.target.position.copy(eye.position).addScaledVector(way, 10); torch.target.updateMatrixWorld();
    const far = shootRay(eye.position.toArray(), way.toArray()).t, want = (IR.power[0] + (IR.power[1] - IR.power[0]) * Math.min(1, far / 14)) * (1 - gun.low); torch.intensity += (want - torch.intensity) * 0.2;      // adapts softly when you look from near to far
  }
  function aimLaser(eye) {      // eye: the camera that shows the level
    const small = gun.which === 'pistol', on = moduleOn('laser'); laser.beam.visible = laser.dot.visible = on; gun.point = null; if (!on) return;
    const { dir, flat, way } = gunWay(eye), hit = shootRay(eye.position.toArray(), way.toArray()); gun.point = viewWay(hit.p.map((q, i) => q - [head.x, head.y, head.z][i]));      // the shots go to the dot, see fireOnce
    const end = [dir.x / flat * 4.5, dir.y / flat * 4.5, -4.5];
    root.updateWorldMatrix(true, true); const from = rigs[gun.which].localToWorld(new THREE.Vector3(...(small ? pistolLens : RIFLE.lens))), P = laser.beam.geometry.attributes.position; P.setXYZ(0, from.x, from.y, from.z); P.setXYZ(1, ...end); P.needsUpdate = true;
    const Q = laser.dot.geometry.attributes.position; Q.setXYZ(0, ...end); Q.needsUpdate = true; const gone = Math.min(1, gun.run * 1.15), show = 1 - gone * gone * (3 - 2 * gone); laser.dot.material.uniforms.show.value = show * LASER.dotLight; laser.dot.visible = show > 0 && hit.kind !== 'miss';      // the dot fades out as the gun swings into a sprint, and back in after
    laser.dot.material.uniforms.size.value = (Math.round((Math.round(LASER.dot[1] + (LASER.dot[0] - LASER.dot[1]) * Math.max(0, Math.min(1, 1.25 - hit.t / 8))) * 2 + 1) * PSX.fine) - 1) / 2;      // the same size on screen at any resolution
    laser.beam.material.uniforms.time.value = clock % 100;
  }

  // --- marks, dust and brass ---
  const marks = [], bits = []; let nextMark = 0;
  const markGeo = new THREE.CircleGeometry(0.022, 6), markMat = new THREE.MeshBasicMaterial({ color: 0x1c1a18, polygonOffset: true, polygonOffsetFactor: -4 });
  const cube = new THREE.BoxGeometry(1, 1, 1), dust = M(0xb8ac98);
  const bit = (parent, m, size, p, v, life) => { const o = new THREE.Mesh(cube, m); o.scale.set(...size); o.position.set(...p); parent.add(o); bits.push({ o, v, life, parent }); };
  // doors: a splintered hole that hangs on the door, so it moves along. The back, where the bullet comes out, is torn open further
  const doorMarks = [], tear = (seed, big) => { const q = [], N = 14; let r = seed; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const a = i / N * 6.283, k = (i % 2 ? 0.5 : 1) * (0.7 + rnd() * 0.5) * big; q.push(new THREE.Vector2(Math.cos(a) * 0.022 * k, Math.sin(a) * 0.046 * k)); } return new THREE.ShapeGeometry(new THREE.Shape(q)); };      // longer up and down, along the grain
  const tears = [[tear(11, 0.8), tear(27, 0.9), tear(53, 0.75)], [tear(71, 1.45), tear(97, 1.7), tear(131, 1.3)]], rawWood = new THREE.MeshLambertMaterial({ color: 0xa8845a, polygonOffset: true, polygonOffsetFactor: -3 }), holeMat = new THREE.MeshBasicMaterial({ color: 0x14100c, polygonOffset: true, polygonOffsetFactor: -5 }), splinter = M(0x9a7850), spark = new THREE.MeshBasicMaterial({ color: 0xffd070 }); rawWood.defines = { NO_SLIDE: '' };
  // draw one of each once, too small to see, behind the loading screen. Otherwise the first shot stutters
  for (const [parent, g, m, shade] of [[scene, tears[0][0], rawWood, true], [scene, tears[0][0], holeMat], [world, cube, dust], [root, cube, dust], [world, cube, spark]]) { const o = new THREE.Mesh(g, m); o.receiveShadow = !!shade; o.scale.setScalar(1e-5); o.frustumCulled = false; o.onAfterRender = () => { o.visible = false; }; parent.add(o); }
  function doorHole(d, p, n, out, wood) {
    const g = d.mesh; if (!g) return; if (!d.slide) g.rotation.y = doorAngle(d); g.updateWorldMatrix(true, false); const q = g.worldToLocal(new THREE.Vector3(...p)), side = Math.sign(q.z) || 1, u = q.x / (d.to - d.from), v = q.y / d.h;
    const panel = wood && [0.1, 0.55].some(x => u > x + 0.02 && u < x + 0.34) && [[0.07, 0.42], [0.5, 0.94]].some(([a, b]) => v > a + 0.01 && v < b - 0.01), z = side * (d.slide ? 0.046 : panel ? 0.0435 : 0.0315), hole = new THREE.Group(); hole.position.set(q.x, q.y, z); if (side < 0) hole.rotation.y = Math.PI;
    if (wood) { const m = new THREE.Mesh(tears[+out][Math.floor(Math.random() * 3)], rawWood); m.receiveShadow = true; if (Math.random() < 0.5) m.rotation.z = Math.PI; hole.add(m); } const c = new THREE.Mesh(markGeo, holeMat); c.scale.setScalar(wood ? (out ? 0.6 : 0.42) : 0.5); c.position.z = 0.001; hole.add(c); g.add(hole); doorMarks.push(hole); if (doorMarks.length > 80) doorMarks.shift().removeFromParent();
  }
  function doorHit({ door, p, n, through }) {
    const wood = wooden(door), dx = p[0] - head.x, dz = p[2] - head.z, dist = Math.hypot(dx, dz), pan = dist > 0.5 ? Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)) : 0, v = 1 / (1 + dist * 0.12); doorHole(door, p, n, false, wood);
    if (!wood) { for (let i = 0; i < 7; i++) bit(world, spark, [0.008, 0.008, 0.022], p, n.map(q => q * (1 + Math.random() * 2) + (Math.random() - 0.5) * 3), 0.12 + Math.random() * 0.12); noise(0.03, 5200, 0.5 * v, 0, pan); clang(0.22 * v, 2.3 + Math.random() * 0.5); return; }
    noise(0.05, 1700, 0.8 * v, 0, pan); noise(0.09, 480, 0.9 * v, 0, pan); const chips = (at, way, count, speed) => { for (let i = 0; i < count; i++) bit(world, splinter, [0.007, 0.008 + Math.random() * 0.03, 0.006], at, way.map(q => q * speed * (0.5 + Math.random()) + (Math.random() - 0.5) * 1.4), 0.4); }; chips(p, n, 3, 1.3);
    if (!through) return; doorHole(door, through.p, through.n, true, wood); chips(through.p, through.dir, 7, 2.6); const next = through.next; if (next.kind !== 'player') impact(next, through.dir);
  }
  function impact(hit, dir, mine) {      // sounds: js/hits.js
    if (hit.kind === 'door' && hit.n) return doorHit(hit); const { p, n, kind, target, part } = hit;
    if (kind === 'target') { blood.hit(p, target.hurt.dir, part === 'head'); if (part === 'head') { noise(0.07, 1400, 0.45); noise(0.12, 420, 0.5, 0.02); } else if (bangs) bangs.body(p); return; }
    if (!n) return;
    if (kind === 'wall') {
      if (bangs) bangs.impact(hit, dir, mine);
      const m = marks[nextMark] || (marks[nextMark] = new THREE.Mesh(markGeo, markMat)); nextMark = (nextMark + 1) % 80; world.add(m);
      m.position.set(...p.map((v, i) => v + n[i] * 0.004)); m.lookAt(...p.map((v, i) => v + n[i]));
    }
    for (let i = 0; i < 5; i++) { const s = 0.015 + Math.random() * 0.02; bit(world, dust, [s, s, s], p, n.map(v => v * 1.5 + (Math.random() - 0.5) * 1.6), 0.35); }
  }

  // --- placeholder sound, made from noise ---
  let ac = null, out = null, amb = null, chopper = null, bangs = null, ambVolume = 1, muted = false, endSuccess = null;      // every sound goes through `out`
  function noise(len, freq, vol, delay = 0, pan = 0) {
    if (!ac) return; const t = ac.currentTime + delay, n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g); if (pan && ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(out); } else g.connect(out); s.start(t);
  }
  // ringing steel: a few tones that don't fit together and fade at different speeds
  function clang(vol, pitch = 1, delay = 0) {
    if (!ac) return; const t = ac.currentTime + delay;
    for (const [f, v, len] of [[118, 0.5, 0.5], [187, 0.4, 0.42], [311, 0.28, 0.34], [523, 0.16, 0.24], [871, 0.09, 0.16], [1430, 0.05, 0.1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * pitch * (0.98 + Math.random() * 0.04); g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); }
  }
  const indoors = () => !outdoors();
  const sounds = {
    shot() { if (ac && playShot(ac, out, { MCX: 'mcx', 'SR-25': 'sr' }[GEAR.rifle] || 'rifle', indoors())) return; noise(0.16, 1100, 0.7); noise(0.03, 5000, 0.25); noise(0.03, 3500, 0.12, 0.05); },
    pistol() { const inside = indoors(); if (ac && playShot(ac, out, 'pistol', inside)) return; noise(0.05, 8500, 0.9); noise(0.2, 3400, 1.3); noise(0.24, 240, 1.5); noise(inside ? 0.7 : 1.1, inside ? 1300 : 750, inside ? 0.4 : 0.24, 0.05); noise(0.02, 4200, 0.2, 0.07); },      // no suppressor: a crack, a thump and an echo
    swap() { noise(0.14, 1500, 0.16); noise(0.03, 2200, 0.3, 0.26); noise(0.02, 4200, 0.2, 0.31); },
    docs() { noise(0.12, 5200, 0.35); noise(0.1, 3800, 0.3, 0.14); noise(0.08, 1500, 0.3, 0.3); },
    // breaking a car gate open: `force` runs from 0 to 1 while F is held
    bang({ d }) { const v = 0.55 + d.force * 0.5; noise(0.07, 2600, 0.8 * v); noise(0.2, 260, 1.7 * v); clang(0.5 * v, 0.94 + Math.random() * 0.12); for (let i = 1; i < 5; i++) noise(0.03, 1900, 0.3 * v / i, 0.05 + i * 0.045); },
    broken() { noise(0.05, 6000, 0.9); noise(0.3, 220, 2.2); clang(0.7, 0.8); noise(0.04, 3800, 0.6, 0.09); clang(0.2, 1.5, 0.1); for (let i = 0; i < 9; i++) noise(0.16, 500 + Math.random() * 300, 0.55 * (1 - i / 12), 0.16 + i * BREAK.slide / 10); noise(0.2, 240, 1.4, 0.1 + BREAK.slide); clang(0.35, 1.05, 0.1 + BREAK.slide); },
    door() { noise(0.05, 900, 0.5); noise(0.25, 420, 0.25, 0.06); },
    mode() { noise(0.015, 5000, 0.3, 0.09); noise(0.02, 2600, 0.2, 0.11); },
    empty() { noise(0.02, 4000, 0.25); },
    check() { noise(0.03, 2500, 0.24, 0.32); }, checked() { noise(0.045, 1800, 0.36); },      // the magazine comes out, and clicks in again
    // menu: a hard little switch for buttons, a light tick for each step of a slider
    click(wait) { noise(0.014, 5200, 0.3, wait); noise(0.035, 1100, 0.4, wait + 0.006); noise(0.012, 3600, 0.16, wait + 0.045); },
    tick() { noise(0.012, 3200, 0.22); },
    reload() { const last = !gun.ammo; if (gun.which === 'pistol') { noise(0.03, 2600, 0.3, 0.15); noise(0.05, 1900, 0.4, 1.05); if (last) noise(0.04, 3400, 0.45, 1.5); return; } noise(0.04, 2500, 0.3, 0.66); noise(0.05, 1800, 0.45, 1.4); if (last) noise(0.05, 3200, 0.4, 1.77); else noise(0.03, 1500, 0.14, 1.6); }      // the last sound is the bolt or slide closing, only when the gun was empty,
  };

  // --- enemy gunfire: flash, tracer and a loud crack from the right direction ---
  const akFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xffd080 })), akLight = new THREE.PointLight(0xffb060, 0, 7, 1.5); akFlash.visible = false; world.add(akFlash, akLight);
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.55 }), tracers = []; let akT = 0;
  function enemyShot({ from, dir, hit }) {
    const m = [from.x + dir[0] * 0.95, from.y + 1.42 + dir[1] * 0.95, from.z + dir[2] * 0.95], dx = m[0] - head.x, dz = m[2] - head.z, dist = Math.hypot(dx, dz);
    akFlash.position.set(...m); akLight.position.set(...m); akFlash.rotation.z = Math.random() * 3; akT = 0.04;
    const len = Math.max(0.1, hit.t - 1.1), tr = new THREE.Mesh(cube, tracerMat); tr.scale.set(0.012, 0.012, len); tr.position.set(...m.map((v, i) => v + dir[i] * len / 2)); tr.lookAt(...m.map((v, i) => v + dir[i] * 50)); world.add(tr); tracers.push({ tr, life: 0.05 });
    if (hit.through) { const { p, dir: d, next } = hit.through, L = Math.max(0.05, next.t - 0.1), k = new THREE.Mesh(cube, tracerMat); k.scale.set(0.012, 0.012, L); k.position.set(...p.map((v, i) => v + d[i] * L / 2)); k.lookAt(...p.map((v, i) => v + d[i] * 50)); world.add(k); tracers.push({ tr: k, life: 0.05 }); }      // the part behind a door
    if (hit.kind !== 'player') impact(hit, dir);
    if (bangs && (hit.through ? hit.through.next : hit).kind !== 'player') { bangs.pass(m, dir, hit.t - 0.95); if (hit.through) bangs.pass(hit.through.p, hit.through.dir, hit.through.next.t); }
    const pan = dist > 0.5 ? Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)) : 0;
    const open = clearLine([head.x, head.y, head.z], eyeOf(from)), v = (open ? 1 : 0.6) / (1 + dist * 0.09);
    if (!ac || !playAk(ac, out, dist, open, pan)) { noise(0.28, open ? 2600 : 700, 1.1 * v, 0, pan); noise(0.05, open ? 7000 : 1500, 0.6 * v, 0, pan); }
    if ((hit.through ? hit.through.next : hit).kind === 'player') { noise(0.12, 320, 1.2); noise(0.05, 1600, 0.4); }
  }

  function playerDies() { if (ac) playerCry(ac, out); }
  function enemyDies({ from, head: inHead }) {
    if (ac) hushVoice(ac, from);
    if (!ac) return; const dx = from.x - head.x, dz = from.z - head.z, dist = Math.hypot(dx, dz), open = clearLine([head.x, head.y, head.z], eyeOf(from));
    enemyCry(ac, out, { head: inHead, vol: 0.95 * (open ? 1 : 0.6) / (1 + dist * 0.12), muffled: !open, pan: dist > 0.5 ? Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)) : 0 });
  }
  // spotting you, searching, giving up: recordings from sounds/enemy-spot, enemy-search and enemy-lost. There are three voices (v1 to v3 in the file names), and every enemy keeps the same one
  function enemyCalls(from, what) {
    if (!ac) return; hushVoice(ac, from); const dx = from.x - head.x, dz = from.z - head.z, dist = Math.hypot(dx, dz, (from.y + 1.6 - head.y) * 1.5), open = clearLine([head.x, head.y, head.z], eyeOf(from));
    return playVoice(ac, out, 'enemy-' + what, { start: 'v' + (1 + Math.max(0, targets.indexOf(from)) % 3), who: from, vol: VOICE.call * (open ? 1 : 0.55) / (1 + dist * 0.1), muffled: !open, pan: dist > 0.5 ? Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)) : 0 });
  }
  // glass: a hard snap, and when it shatters a bright crash followed by pieces tinkling on the floor
  function tink(freq, vol, len, delay, pan) {
    const t = ac.currentTime + delay, g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + len);
    for (const [k, v] of [[1, 1], [1.62, 0.5]]) { const o = ac.createOscillator(), q = ac.createGain(); o.frequency.value = freq * k; q.gain.value = v; o.connect(q).connect(g); o.start(t); o.stop(t + len); }
    if (ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(out); } else g.connect(out);
  }
  function glassNoise({ at: [x, y, z], broken }) {
    if (!ac) return; const dx = x - head.x, dz = z - head.z, dist = Math.hypot(dx, dz, y - head.y), pan = dist > 0.5 ? Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)) : 0, open = clearLine([head.x, head.y, head.z], [x, y, z]), v = (open ? 1 : 0.5) / (1 + dist * 0.16), top = open ? 1 : 0.3, r = (a, b) => a + Math.random() * (b - a);
    noise(0.03, 11000 * top, 1.1 * v, 0.02, pan); noise(0.05, 5200 * top, 0.5 * v, 0.03, pan); for (let i = 0; i < 3; i++) tink(r(3200, 6400), 0.05 * v * top, r(0.03, 0.09), 0.02 + i * 0.018, pan);
    if (!broken) return;
    noise(0.34, 9500 * top, 1.2 * v, 0.03, pan); noise(0.22, 3600 * top, 0.7 * v, 0.06, pan); for (let i = 0; i < 26; i++) { const t = 0.05 + Math.random() ** 1.5 * 0.95; tink(r(2400, 7800), r(0.02, 0.075) * v * top, r(0.03, 0.14), t, pan); if (i % 2) noise(0.02, 10000 * top, r(0.15, 0.45) * v, t, pan); }
  }
  // reinforcements: a car rolls up in the street and stops, then its doors slam
  function carNoise({ at: [x, y, z] }) {
    if (!ac) return; const dx = x - head.x, dz = z - head.z, dist = Math.hypot(dx, dz), pan = Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)), v = 1 / (1 + dist * 0.045), t = ac.currentTime;
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), shake = ac.createOscillator(), depth = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(34, t + 1.5); f.type = 'lowpass'; f.frequency.value = 260; shake.frequency.value = 17; depth.gain.value = 0.12 * v; shake.connect(depth).connect(g.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42 * v, t + 0.9); g.gain.setValueAtTime(0.34 * v, t + 1.6); g.gain.linearRampToValueAtTime(0.0001, t + 1.9); o.connect(f).connect(g); if (ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(out); } else g.connect(out); for (const s of [o, shake]) { s.start(t); s.stop(t + 1.9); }
    noise(1.5, 700, 0.5 * v, 0.1, pan); noise(0.5, 1500, 0.5 * v, 1.05, pan);      // tyres on dirt
    for (const [late, k] of [[2.1, 1], [2.32, 0.8], [2.75, 0.9]]) { noise(0.14, 260, 2 * v * k, late, pan); noise(0.05, 1300, 0.7 * v * k, late, pan); }
  }
  function enemyNoise({ type, from, speed }) {
    if (type === 'foeReload') { if (bangs) bangs.reload(from); return; }
    if (type === 'call') return enemyCalls(from, arguments[0].what);
    const dx = from.x - head.x, dz = from.z - head.z, dist = Math.hypot(dx, dz, (from.y + 1.6 - head.y) * 1.5); if (dist > 14) return;
    const pan = dist > 0.5 ? Math.max(-0.8, Math.min(0.8, (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / dist)) : 0, open = clearLine([head.x, head.y, head.z], eyeOf(from)), v = (open ? 1 : 0.55) / (1 + dist * 0.25);
    if (type === 'door') { noise(0.05, open ? 900 : 400, 0.8 * v, 0, pan); noise(0.25, 420, 0.4 * v, 0.06, pan); }
    else if (type === 'thud') { noise(0.2, 170, 2.2 * v, 0, pan); noise(0.09, open ? 900 : 400, 0.6 * v, 0.02, pan); }
    else if (type === 'clatter') { const q = arguments[0].soft ? 0.4 : 1; noise(0.05, open ? 3200 : 800, 1.1 * v * q, 0, pan); noise(0.07, open ? 1500 : 500, 0.8 * v * q, 0.035, pan); }
    else { const k = Math.min(1, speed / 2.2); noise(0.09, 230, 1.2 * v * k, 0, pan); noise(0.05, open ? 1700 : 500, 0.25 * v * k, 0, pan); }
  }

  // a footstep: a low thump plus a scuff. Outside is gritty, inside is harder and duller.
  function footstep(speed, outside) {
    const v = Math.min(1.7, speed / TUNE.walk) ** 1.5 * (player.crouched ? 0.6 : 1), r = 0.85 + Math.random() * 0.3;
    noise(0.09, 190 * r, 1.1 * v);
    if (outside) { noise(0.11, 2300 * r, 0.1 * v, 0.012); noise(0.07, 3800 * r, 0.05 * v, 0.05); }
    else noise(0.035, 1300 * r, 0.22 * v);
  }

  // a damped spring, in small steps so it behaves the same at any frame rate
  const spring = (k, c) => ({ x: 0, v: 0, to(target, dt) { const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((target - this.x) * k - this.v * c) * h; this.x += this.v * h; } return this.x; } });
  const turnX = spring(85, 10.5), turnY = spring(95, 12), pushX = spring(75, 9.5), pushZ = spring(80, 11), strafe = spring(52, 8.5), twist = spring(260, 22), jerk = spring(260, 22), stride = spring(120, 21), flip = spring(210, 19), press = spring(190, 20), bumpY = spring(330, 15), bumpX = spring(330, 15), bumpZ = spring(280, 14), dipY = spring(95, 14), dipX = spring(75, 12), dipZ = spring(60, 10), dipTurn = spring(50, 9.5), landY = spring(230, 21), landX = spring(170, 17), landZ = spring(130, 15), trail = spring(90, 15), swingX = spring(SWING.pull, SWING.calm), swingY = spring(SWING.pull * 1.2, SWING.calm * 1.2), hitF = spring(260, 20), hitS = spring(260, 20), gunF = spring(150, 14), gunS = spring(150, 14), seatZ = spring(300, 21), seatR = spring(260, 19), duckS = spring(85, 11), leanS = spring(80, 10), sinkY = spring(150, 19), sinkX = spring(150, 19), joltX = spring(1300, 36), joltY = spring(1300, 36), view = { x: 0, y: 0, roll: 0, shake: 0, pitch: 0, yaw: 0 }; let clock = 0, avX = 0, avZ = 0;
  let lightAt = null, lightT = 0, bright = 1, warmth = 1, day = 1, inSun = false; const daySun = new THREE.Color(); const warmSun = new THREE.Color(0xffc090), coolSun = new THREE.Color(0xc4c8d4);
  let stepRoll = 0, wasT = 0, lensOn = 0; const lensAt = new THREE.Vector3();
  let hitT = 9, doorT = 9, pushed = 0, doorRoll = 0, reachW = 0, lowRoll = 0, lowWas = 0, off = 0, pullT = 0, aimWas = 0, runWas = 0, rising = 1, tired = 0, lung = 0, deep = 1, deepNow = 1, floorY = player.y, climb = 0, falling = 0; const outOf = (list, small) => list[player.crouched ? 2 : player.sprinting ? 1 : 0] * (small || 1);
  function gotHit({ from, part }) {
    const a = Math.atan2(from.x - player.x, -(from.z - player.z)) + player.yaw, k = part === 'legs' ? HIT.legs : 1; hitT = 0; if (part === 'legs') { sinkY.v -= HIT.sag; landY.v -= HIT.sag * 0.4; }
    for (const [f, s, speed] of [[hitF, hitS, 33], [gunF, gunS, 25]]) { f.v += Math.cos(a) * speed * k; s.v += Math.sin(a) * speed * k; const m = Math.hypot(f.v, s.v) / speed / HIT.most; if (m > 1) { f.v /= m; s.v /= m; } }      // a speed of about twice the stiffness gives a jerk of 1
  }
  let bumpT = 0, swungX = 0, swungY = 0, aimRoll = 0, aimTurn = 0, aimNod = 0, flipT = 0, pressT = 0, kick = 0, bob = 0, swayX = 0, swayY = 0, py = player.yaw, pp = player.pitch, flashT = 0, steps = 0, dead = 0, slideT = 9, ownT = 0;
  return {
    wake() { if (endSuccess) { endSuccess(); endSuccess = null; } try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (!out) { out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(limiter(ac)); } amb = amb || makeAmbience(ac, out); chopper = chopper || makeHawkSound(ac, out); bangs = bangs || makeHits(ac, out); loadVoices(ac); } catch { /* no sound */ } },
    update(dt) {
      for (const e of gun.events.splice(0)) {
        sounds[e.type === 'shot' && gun.which === 'pistol' ? 'pistol' : e.type](e); if (e.type === 'mode') flipT = FLIP.hold; if (e.type === 'door' && e.d.open && !busy()) doorT = 0; if (e.type === 'docs') reachOut('docs'); if (e.type === 'bang' || e.type === 'broken') { const k = e.type === 'broken' ? 1.2 : 1; landY.v -= PUSH.bop * k; } if (e.type === 'checked') { bumpY.v += 0.3; bumpX.v += 1.1; bumpZ.v -= 0.6; joltX.v += 0.2; } if (e.type === 'bang' || e.type === 'broken') { const k = e.type === 'broken' ? 1.6 : 1; joltX.v += BREAK.jolt * k; joltY.v += BREAK.jolt * k * (Math.random() < 0.5 ? -0.6 : 0.6); bumpZ.v += BREAK.shove * k; bumpX.v += BREAK.shove * 0.6 * k * (Math.random() - 0.5); } if (e.type !== 'shot') continue;
        kick = 1; pullT = TRIGGER.hold; off = 0; const hard = SHAKE.shot.jolt * (1 - (1 - SHAKE.shot.aimed) * gun.aim); joltX.v += hard * (0.7 + Math.random() * 0.5); joltY.v += hard * (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.4); twist.v += (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random()) * RECOIL.twist; jerk.v += (Math.random() - 0.5) * RECOIL.swing; shotSmoke(); flashT = 0.03; flash.rotation.z = Math.random() * 3; impact(e.hit, e.dir, true); if (bangs) bangs.brass(gun.which === 'pistol');
        if (gun.which === 'pistol') { slideT = 0; ownT = 0.045; if (akT <= 0) akLight.position.set(head.x - Math.sin(player.yaw) * 0.8, head.y - 0.05, head.z - Math.cos(player.yaw) * 0.8); }
        bit(root, brass, [0.005, 0.005, 0.018], [0.018, hold.bore + 0.004, hold.port], [0.9 + Math.random() * 0.4, 0.5 + Math.random() * 0.3, 0.25], 0.4);
      }
      for (let i = bits.length; i--;) { const b = bits[i]; b.life -= dt; b.v[1] -= (b.parent === root ? 3 : 7) * dt; b.o.position.x += b.v[0] * dt; b.o.position.y += b.v[1] * dt; b.o.position.z += b.v[2] * dt; b.o.rotation.x += 14 * dt; if (b.life <= 0) { b.parent.remove(b.o); bits.splice(i, 1); } }
      for (const e of life.events.splice(0)) { if (e.type === 'ak') enemyShot(e); else if (e.type === 'hurt') { onHurt(e.from); gotHit(e); } else if (e.type === 'die') enemyDies(e); else if (e.type === 'dead') playerDies(); else if (e.type === 'glass') glassNoise(e); else if (e.type === 'arrive') carNoise(e); else enemyNoise(e); }
      akT -= dt; akFlash.visible = akT > 0; ownT -= dt; akLight.intensity = akT > 0 ? 1.6 : ownT > 0 ? 1.2 : 0;
      for (let i = tracers.length; i--;) if ((tracers[i].life -= dt) <= 0) { world.remove(tracers[i].tr); tracers.splice(i, 1); }
      kick *= Math.exp(-RECOIL.calm * dt); flashT -= dt; flash.visible = flashT > 0;
      const a = gun.aim * gun.aim * (3 - 2 * gun.aim), hip = 1 - a, speed = Math.hypot(player.vx, player.vz), stepWas = Math.floor(bob / Math.PI);
      const outside = outdoors();
      if (speed < 0.15) bob = (stepWas + 0.6) * Math.PI;      // standing still: the next step lands soon after setting off
      else { bob += speed * dt * (player.crouched ? 3.3 : player.sprinting ? 2.05 : 2.5); if (Math.floor(bob / Math.PI) !== stepWas) { steps++; footstep(speed, outside); const h = outOf(WEIGHT.land, Math.min(1.2, speed / (player.crouched ? TUNE.crouchWalk : player.sprinting ? TUNE.sprint : TUNE.walk))) * (1 - WEIGHT.uneven / 2 + Math.random() * WEIGHT.uneven) * (Math.abs(climb) > 0.4 ? WEIGHT.steep : 1); landY.v -= h; landX.v -= h * WEIGHT.tip; landZ.v += h * WEIGHT.tilt * (steps % 2 ? 1 : -1); } }
      // stairs: the gun trails behind the way up or down. Landing after a fall: the arms and the view give way
      { const was = floorY; if (Math.abs(player.y - floorY) > 1) { floorY = player.y; climb = 0; } else { floorY += (player.y - floorY) * (1 - Math.exp(-14 * dt)); climb += ((floorY - was) / Math.max(dt, 0.001) - climb) * (1 - Math.exp(-9 * dt)); }
        if (player.vy < 0) falling = Math.min(falling, player.vy); else { const f = Math.min(WEIGHT.drop.top, -falling); if (f > WEIGHT.drop.from && !life.over) { const D = WEIGHT.drop; landY.v -= f * D.gun; landX.v -= f * D.tip; landZ.v += f * D.tip * 0.25; sinkY.v -= f * D.view; sinkX.v -= f * D.nod; footstep(TUNE.walk * Math.min(1.5, f / 3), outside); } falling = 0; } }
      const lag = 1 - Math.exp(-10 * dt); moveSmoke(dt, player.yaw - py, player.pitch - pp, gun.aim); const limit = v => Math.max(-MOTION.maxTurn, Math.min(MOTION.maxTurn, v)), per = Math.max(dt, 0.001); swayX = turnX.to(-limit((player.yaw - py) / per * MOTION.turn), dt); swayY = turnY.to(-limit((player.pitch - pp) / per * MOTION.turn), dt); { const Q = SWING, far = v => Math.max(-0.45, Math.min(0.45, v)), soft = v => Q.most * Math.tanh(v / Q.most); swingX.x = far(swingX.x - (player.yaw - py) * Q.share); swingY.x = far(swingY.x - (player.pitch - pp) * Q.share); swungX = soft(swingX.to(0, dt)); swungY = soft(swingY.to(0, dt)); }      // see SWING
      py = player.yaw; pp = player.pitch;
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw), side = player.vx * cos - player.vz * sin, ahead = -player.vx * sin - player.vz * cos; clock += dt;
      avX += (side - avX) * lag * 0.6; avZ += (ahead - avZ) * lag * 0.6; const px = pushX.to(-(side - avX) * MOTION.weight, dt), pz = pushZ.to((ahead - avZ) * MOTION.weight, dt), lay = strafe.to(side / TUNE.walk, dt), way = lay < 0 ? MOTION.left : MOTION.right, lean = Math.abs(lay);
      const move = Math.max(0, stride.to(Math.min(1.8, speed / TUNE.walk), dt)), amt = (0.15 + 0.85 * hip) * move, damp = 0.12 + 0.88 * hip;
      hold = HOLD[gun.which]; const small = gun.which === 'pistol', scoped = !small && !!rifle.scope; rigs.rifle.visible = !small; rigs.pistol.visible = small; flash.position.set(0, hold.bore, hold.tip - (small ? 0.03 : 0.013)); flash.scale.set(small ? 2.2 : 1, small ? 2.2 : 1, small ? 3.4 : 1); flash.material.opacity = small ? 0.9 : 0.45;
      root.position.set(hold.hip[0] * hip + Math.cos(bob) * MOTION.gunBob * amt, hold.hip[1] * hip + Math.abs(Math.sin(bob)) * MOTION.gunBob * 0.8 * amt, hold.aim + (hold.hip[2] - hold.aim) * hip + kick * (RECOIL.back[0] * (scoped ? SCOPED.kick : 1) + RECOIL.back[1] * hip)); root.position.y += kick * (RECOIL.rise[0] + RECOIL.rise[1] * hip) * hold.kick; const cant = a * gun.cant * gun.cant * (3 - 2 * gun.cant); if (scoped) { root.position.y -= SCOPE.dot * cant; root.position.z -= (SCOPE.eye + (SCOPE.dotEye - SCOPE.eye) * Math.min(1, cant) + hold.aim) * a; }      // through the scope, or a little lower to look over it through the small red dot
      const held = moduleOn('laser') ? cant : 0;      // aiming canted with the laser: see LASER.canted
      const C = small ? PISTOL_CANT : CANT; if (!scoped) { root.position.x += C.x * cant; root.position.y += C.y * cant - (small ? 0 : SIGHTS[GEAR.sight].lift * (a - cant)); root.position.z += C.z * cant + (small ? 0 : SIGHTS[GEAR.sight].ahead * (a - cant)) + hold.aim * (EYE.distance / -HOLD.rifle.aim - 1) * (small ? a : a - cant); }
      over += ((small && gun.small.laser ? 1 : 0) - over) * (1 - Math.exp(-14 * dt)); root.position.y -= OVER * over * a;
      const tipUp = small ? RECOIL.pistolTip : RECOIL.tip; root.rotation.set(kick * (tipUp[0] + tipUp[1] * hip + (scoped || small ? 0 : RECOIL.cant * cant)) + swayY * damp, 0.05 * hip + swayX * damp, 0);
      // the arc to the shoulder, crouching and leaning: see RAISE
      const A = RAISE.arc, up = gun.aim > aimWas ? 1 : gun.aim < aimWas ? RAISE.back : rising; rising += (up - rising) * (1 - Math.exp(-14 * dt)); const arc = 4 * a * hip * rising;
      if (gun.aim >= 0.98 && aimWas < 0.98) { seatZ.v += RAISE.seat.z; seatR.v += RAISE.seat.roll; } if (gun.run < 0.08 && runWas >= 0.08) { landY.v -= RAISE.ready; landX.v -= RAISE.ready * 1.5; } aimWas = gun.aim; runWas = gun.run;
      const duck = player.duck * player.duck * (3 - 2 * player.duck), late = duck - duckS.to(duck, dt), tilt2 = leanS.to(player.lean, dt), K = RAISE.crouch;
      root.position.x += A.x * arc + (K.x * duck + RAISE.lean.x * tilt2) * hip; root.position.y += A.y * arc + (K.y * duck + RAISE.duck.y * late) * hip; root.position.z += A.z * arc + K.z * duck * hip + seatZ.to(0, dt); root.rotation.x += A.nose * arc + RAISE.duck.nose * late * hip;
      if (!(gun.which === 'pistol')) root.rotation.x += REACH.tilt[0] * reachW * hip; const poseRoll = REACH.tilt[1] * reachW * hip * (gun.which === 'pistol' ? 0 : 1) + A.roll * arc + (K.roll * duck + RAISE.lean.roll * tilt2) * hip + seatR.to(0, dt);
      // breathing in is quicker than breathing out, and no two breaths are the same
      tired = Math.max(0, Math.min(1, tired + (player.sprinting ? dt / BREATH.tire : -dt / BREATH.rest))); const lungs = Math.floor(lung / (Math.PI * 2)); lung += dt * (BREATH.rate[0] + (BREATH.rate[1] - BREATH.rate[0]) * tired) * (1.12 - 0.25 * (deep - 0.7)); if (Math.floor(lung / (Math.PI * 2)) !== lungs) deep = 1 - Math.random() * BREATH.uneven; deepNow += (deep - deepNow) * (1 - Math.exp(-3 * dt));
      const breath = Math.sin(lung + 0.35 * Math.sin(lung)) * deepNow * MOTION.breathe * (0.15 + 0.85 * hip) * (1 + BREATH.deep * tired * hip), firm = 0.15 + 0.85 * hip;
      root.position.x += px * firm; root.position.z += pz * firm; root.position.y += breath * 0.35 * hip; root.rotation.x += breath; root.rotation.y += jerk.to(0, dt) * firm; root.position.x += way.shift * lean * firm; root.position.y -= way.drop * lean * hip; root.rotation.y += way.swing * lean * (0.12 + 0.88 * hip) + Math.cos(bob) * MOTION.gunRock * 0.6 * amt; const roll = way.cant * lean * (0.3 + 0.7 * hip) + swayX * 0.7 * hip + Math.cos(bob) * MOTION.gunRock * amt + stepRoll + aimRoll + poseRoll + doorRoll + twist.to(0, dt) * (0.35 + 0.65 * hip) + (scoped ? 0 : C.roll * cant);
      const free = scoped ? cant : a, cam3 = AIMED.camera, left3 = (few, more) => 1 - (1 - few) * a + (more - few) * free;      // how much of the camera's movement is left: few as before (through the scope), more otherwise
      const amp = (player.sprinting ? MOTION.runBob : MOTION.bob) * Math.min(1, move) * (player.crouched ? 0.6 : 1) * left3(0.2, cam3.sway), ease2 = 1 - Math.exp(-18 * dt);
      view.x += (Math.cos(bob) * amp * 0.31 - view.x) * ease2; view.y += ((Math.abs(Math.sin(bob)) - 0.6) * amp + sinkY.x - view.y) * ease2; view.roll += (-side * MOTION.roll * left3(0.4, cam3.tilt) - view.roll) * lag;
      flipT -= dt; const f = flip.to(flipT > 0 ? 1 : 0, dt) * (1 - (1 - FLIP.aimed) * a); root.rotation.x -= f * FLIP.up; root.position.y -= f * FLIP.up * RIFLE.guard;      // turns around the front of the handguard
      pressT -= dt; { const p = press.to(pressT > 0 ? 1 : 0, dt) * (1 - (1 - PRESS.aimed) * a) * -PRESS.down; root.rotation.x += p; root.position.y += p * (small ? 0.02 : PRESS.back); }      // turns around the back of the rifle, or the grip of the pistol
      { const to = gun.auto ? -Math.PI / 2 : 0; selector.rotation.x += (to - selector.rotation.x) * (1 - Math.exp(-(flipT < FLIP.hold - 0.08 ? 40 : 0) * dt)); }
      const step = Math.min(1, move) * (player.sprinting ? SHAKE.walk.run : player.crouched ? 0.6 : 1);
      view.shake = twist.x * SHAKE.shot.roll + Math.cos(bob) * SHAKE.walk.roll * step * left3(SHAKE.walk.aimed, cam3.roll); view.pitch = joltX.to(0, dt) + sinkX.x - Math.cos(2 * bob) * SHAKE.walk.nod * step * left3(SHAKE.walk.aimed, cam3.nod); view.yaw = joltY.to(0, dt);
      const run = gun.run * gun.run * (3 - 2 * gun.run); root.rotation.y += run * 0.65; root.rotation.x -= run * 0.28; root.position.x -= run * 0.035; root.position.y -= run * 0.045;
      { const D = DRAW[small ? 'pistol' : 'rifle'], e = v => v * v * (3 - 2 * v), l = e(gun.low) ** 1.4, q = e(gun.low ** DRAW.late); root.position.x += D.low[0] * q; root.position.y += D.low[1] * l; root.position.z += D.low[2] * q; root.rotation.x += D.turn[0] * q; root.rotation.y += D.turn[1] * q; lowRoll = D.turn[2] * q; if (!gun.low && lowWas) { landY.v -= DRAW.settle; landX.v += DRAW.settle * 1.4; } lowWas = gun.low; }      // switching weapons, see DRAW
      // pushing a door open with the tip of the gun: see PUSH
      { const P = PUSH, { move, turn } = P[small ? 'pistol' : 'rifle'], was = doorT; doorT = Math.min(9, doorT + dt / P.time); if (busy()) doorT = Math.max(doorT, P.back); if (was < P.there && doorT >= P.there) { bumpX.v += P.touch; bumpZ.v -= P.touch; }
        pushed += (part(doorT, 0, P.there, P.back, 1) - pushed) * (1 - Math.exp(-30 * dt)); const w = pushed * hip; root.position.x += move[0] * w; root.position.y += move[1] * w; root.position.z += move[2] * w; root.rotation.x += turn[0] * w; root.rotation.y += turn[1] * w; doorRoll = turn[2] * w; }
      // getting hit, see HIT
      { const H = HIT, G = H.gun, w = 1 - (1 - (scoped ? H.scope : H.aimed)) * a, f = hitF.to(0, dt) * w, s = hitS.to(0, dt) * w, gf = gunF.to(0, dt) * w * (gunF.x < 0 ? H.behind : 1), gs = gunS.to(0, dt) * w; hitT += dt; const left = Math.max(0, 1 - hitT / H.settle), t = left * left * H.shake * w, c = clock;
        view.pitch += f * H.view[0]; view.yaw += s * H.view[1]; view.shake += s * H.view[2];
        root.position.z += gf * G.back; root.position.x -= gs * G.side; root.rotation.x += gf * G.nose + (Math.sin(c * 31) + Math.sin(c * 47 + 1) * 0.6) * t; root.rotation.y += gs * G.turn + (Math.sin(c * 27 + 2) + Math.sin(c * 41) * 0.6) * t; doorRoll += gs * G.roll + Math.sin(c * 23 + 4) * t; }
      // the weight of the steps: see WEIGHT. In the hip position everything counts, while aiming nothing
      { const W = WEIGHT, A = W.arms, c = Math.cos(bob), up = Math.abs(Math.sin(bob)), r = run * Math.min(1, move) * hip, q = player.duck * hip * Math.min(1, move) * MOTION.gunBob, pump = Math.sin(bob), y = landY.to(0, dt), x = landX.to(0, dt), z = landZ.to(0, dt), t = trail.to(Math.max(-W.most, Math.min(W.most, -climb * W.climb)), dt); sinkY.to(0, dt); sinkX.to(0, dt);
        root.position.x += c * (A.side * r + q * (W.low[0] - 1)); root.position.y += (up - 0.6) * A.up * r + up * q * 0.8 * (W.low[1] - 1) + (y + t) * hip; root.position.z += pump * A.push * r;
        root.rotation.x += (x - t * 1.4 + pz * W.start) * hip; root.rotation.y += c * A.swing * r; stepRoll = (z + pump * A.roll * r) * hip;
        // the same while aiming: see AIMED
        const lookX = swungX * SWING.aimed, lookY = swungY * SWING.aimed, M = AIMED, L = M.look, V = M.strafe, kind = (scoped ? M.scope + (M.small - M.scope) * cant / Math.max(a, 0.001) : small ? M.pistol + (M.canted - M.pistol) * cant / Math.max(a, 0.001) : 1 + (M.canted - 1) * cant / Math.max(a, 0.001)) * a, stepK = kind * Math.min(1.2, move) * (player.crouched ? M.crouch : 1) * (1 + 0.18 * Math.sin(clock * 1.7) + 0.1 * Math.sin(clock * 2.9 + 1)), k = clock;
        const wide = 1 + (LASER.slide - 1) * held; root.position.x += (c * M.walk.side) * stepK * wide + (-lookX * L.side - lay * V.side + Math.sin(k * 0.9) * M.idle[0]) * kind; root.position.y += (up - 0.6) * M.walk.up * stepK * wide + (y * M.land[0] + t * 0.4 + lookY * L.up + Math.sin(k * 1.27 + 2) * M.idle[0]) * kind; root.position.z += (pump * M.walk.push) * stepK + pz * M.start.push * kind;
        aimNod = -Math.cos(2 * bob - 0.7) * M.walk.nod * stepK + (x * M.land[1] + lookY * L.turn + pz * M.start.nod + (Math.sin(k * 1.13) + 0.5 * Math.sin(k * 2.71 + 1)) * M.idle[1] * 0.7) * kind; aimTurn = Math.cos(bob - 0.6) * M.walk.turn * stepK + (lookX * L.turn + lay * V.turn + (Math.sin(k * 0.83 + 3) + 0.5 * Math.sin(k * 1.97)) * M.idle[1] * 0.7) * kind;
        // looking around from the hip: see SWING
        const Q = SWING, h = hip * (gun.reloading || gun.checking ? Q.busy : 1), sx = swungX * h, sy = swungY * h; root.position.x -= sx * Q.side; root.position.y += sy * Q.up * (sy > 0 ? Q.lift : 1); aimTurn += sx * Q.turn; aimNod += sy * Q.nod * (sy < 0 ? Q.dip : 1);
        root.rotation.x += aimNod; root.rotation.y += aimTurn; aimRoll = sx * Q.roll + Math.cos(bob - 0.35) * M.walk.roll * stepK + (z * M.land[2] + lookX * L.roll - lay * V.roll) * kind; }
      // reload: tip the gun, swap the magazine, hit the bolt release
      const t = gun.reloading ? 1 - gun.reloading / GUN.reload : 0, ease = (x0, x1) => { const v = Math.max(0, Math.min(1, (t - x0) / (x1 - x0))); return v * v * (3 - 2 * v); };
      if (t && !wasT) { kept = gun.ammo > 0; if (!small) moves = kept ? RELOAD_KEPT : RELOAD; } wasT = t;
      { const T = TRIGGER, away = gun.run > 0.3 || gun.reloading || gun.checking || gun.next || gun.low > 0.25 || life.over ? 1 : 0; off += (away - off) * (1 - Math.exp(-(away ? 11 : 20) * dt)); pullT -= dt; const on = pullT > 0 ? T.pull : T.ready, to = T.off[small ? 'pistol' : 'rifle'], N = [0, 0, 0]; (small ? pistol : rifle).finger({ fingers: [on.map((v, i) => v + (to[i] - v) * off), N, N, N], thumb: N, raise: T.raise[small ? 'pistol' : 'rifle'] * off }); }
      if (gun.checking) looked = checked(); else if (!gun.next) looked = 0;      // switching weapons halfway: the hands stay where they were
      if (!small || !looked) lend(false);
      (small ? pistol : rifle).rounds.show((t > 0.45 ? Math.min(GUN.mag, gun.ammo + gun.spare) : gun.ammo) / GUN.mag);
      if (small) {      // one hand: drop the magazine, dip out of view for a new one, then the slide closes
        const tilt = t ? ease(0, 0.14) - ease(0.66, 0.9) : part(looked, 0, 0.12, 0.84, 0.98), dip = t ? ease(0.14, 0.36) - ease(0.585, 0.82) : part(looked, 0.06, 0.2, 0.82, 0.96), brace = t ? ease(0.46, 0.56) - ease(0.58, 0.64) : 0;
        // every direction follows with its own soft spring, so they don't start and stop together
        const down = dipY.to(dip + brace * DIP.brace / DIP.down, dt), nose = dipX.to(tilt - dip * 0.12, dt), rolled = dipZ.to(tilt * 0.75 + dip * 0.25, dt), turned = dipTurn.to(tilt * 0.4 + dip * 0.6, dt), w = Math.min(1, Math.abs(turned)) * DIP.wobble, c = clock;
        root.position.y -= down * DIP.down; root.position.x -= turned * DIP.side; root.position.z += turned * DIP.back;
        root.rotation.x += nose * DIP.nose + (Math.sin(c * 6.7) + Math.sin(c * 11.9 + 1) * 0.5) * w; root.rotation.y += turned * DIP.turn + Math.sin(c * 5.1 + 4) * w; root.rotation.z = roll + lowRoll - rolled * DIP.roll + (Math.sin(c * 5.7 + 2) + Math.sin(c * 10.3) * 0.5) * w * 1.4;
        pistol.mag.rotation.set(0, 0, 0); if (looked) lookPistol(looked); else pistol.mag.position.set(0, t < 0.5 ? -(ease(0.05, 0.3) ** 2) * 0.35 : 0, t < 0.5 ? ease(0.05, 0.3) ** 2 * -0.13 : 0); slideT += dt;
        pistol.slide.position.z = !gun.ammo && t < 0.84 ? Math.min(1, slideT / 0.02) * 0.034 : slideT < 0.02 ? slideT / 0.02 * 0.038 : Math.max(0, 1 - (slideT - 0.02) / 0.05) * 0.038;
      }
      const lift = small ? 0 : ease(0, 0.15) - ease(0.85, 1), tip = lifted = small ? 0 : lifted + Math.max(-dt * 7, Math.min(dt * 7, lift - lifted)); if (t && !small) broken = t; else if (small || !gun.next) broken = 0;      // switching weapons halfway: the rifle sinks, the hand stays where it was
      root.rotation.x += tip * LIFT.nose; if (!small) root.rotation.z = roll + lowRoll - tip * LIFT.roll + f * FLIP.cant; root.position.x += tip * LIFT.x; root.position.y += tip * LIFT.y; root.position.z += tip * LIFT.z; const seen = small ? 0 : part(looked, 0, 0.3, 0.72, 0.95);
      if (!small) { if (looked) { const L = LOOK_AT; lookLeft(looked); root.position.x += L.gun[0] * seen; root.position.y += L.gun[1] * seen; root.position.z += L.gun[2] * seen; root.rotation.x += L.tip[0] * seen; root.rotation.y += L.tip[1] * seen; root.rotation.z += L.tip[2] * seen; } else moveLeft(t || broken || DRAW.hand * gun.low * (2 - gun.low)); }
      { const now = t; for (const b of small ? DIP.bumps : BUMPS) if (now && !(kept && b.last) && bumpT < b.at && now >= b.at) { bumpY.v += b.up * 0.6; bumpX.v += b.tip; bumpZ.v += b.roll; joltX.v += b.view; } bumpT = now;
        const w = tip * HANDLING * (1 - Math.max(0, now - 0.8) * 5), c = clock; root.position.y += bumpY.to(0, dt) + Math.sin(c * 9.1) * w * 0.12; root.rotation.x += bumpX.to(0, dt) + (Math.sin(c * 7.3) + Math.sin(c * 12.7 + 1) * 0.6) * w; root.rotation.z += bumpZ.to(0, dt) + (Math.sin(c * 6.1 + 2) + Math.sin(c * 11.3) * 0.6) * w * 1.4; root.rotation.y += Math.sin(c * 5.3 + 4) * w * 0.8; }
      // canted with the laser: the gun sways around the line of its barrel, so the muzzle keeps pointing at the middle. Only LASER.canted of the turning is left; the recoil stays
      const barrelAt = () => { const b = new THREE.Vector3(0, 0, -1).applyEuler(root.rotation); return [Math.atan2(-b.x, -b.z), Math.asin(b.y)]; }, kickX = jerk.x * firm, kickY = kick * (tipUp[0] + tipUp[1] * hip + (scoped || small ? 0 : RECOIL.cant * cant));
      if (held) { const [x, y] = barrelAt(), k = (1 - LASER.canted) * held; root.rotation.y -= (x - 0.05 * hip - kickX) * k; root.rotation.x -= (y - kickY) * k; }
      { const [fx, fy] = barrelAt(), bx = fx - aimTurn, by = fy - aimNod, loose = Math.max(run, gun.low, small ? Math.max(0, Math.min(1, dipX.x * 1.5)) : Math.max(tip, seen)), mix = (a, b) => a + (b - a) * loose; laserX = mix((bx - 0.05 * hip) * LASER.sway, bx); laserY = mix(by * LASER.sway, by);      // ready: steady near your aim. Running, reloading or switching: exactly along the barrel
        // the laser is always along the barrel, from the hip and canted. Only LASER.kick of the recoil you see counts, or full auto would shoot over everybody's head
        { const less = 1 - LASER.kick, w = Math.min(1, hip + held); laserX += (fx - 0.05 * hip - kickX * less - laserX) * w; laserY += (fy - kickY * less - laserY) * w; } }
      if (life.over === 'lost') {     // the gun slips away, you hit the ground, then the gun clatters
        const was = dead; dead += dt; const g = Math.min(1, dead / DEATH.fall) ** 2; root.position.y -= g * 0.5; root.rotation.x -= g * 0.7; root.rotation.z += g * 0.9;
        if (was < DEATH.fall + 0.12 && dead >= DEATH.fall + 0.12) { noise(0.05, 2400, 0.4); noise(0.08, 900, 0.4, 0.03); }
        if (was < DEATH.fall && dead >= DEATH.fall) { noise(0.25, 150, 1.6); noise(0.1, 700, 0.5); }
      }
      reachW = reaching(dt, small);
      findSpot(small);
      lensOn = scoped && !life.over ? Math.max(0, Math.min(1, (gun.aim - 0.45) / 0.45)) * (1 - Math.min(1, cant * 2.5)) : 0; sight = !small && gun.aim > 0.85 && (scoped ? gun.cant > 0.85 : gun.cant < 0.15) && !life.over ? swayX * 0.0429 : null;
      if (lightAt && (lightT -= dt) <= 0) { lightT = 0.08; const L = lightAt(head.x, head.y - 0.1, head.z), low = GUNLIGHT.dark[outside ? 1 : 0]; bright = low + (1 - low) * Math.min(1, L.level / GUNLIGHT.full); warmth = L.warm; day = L.gun; if (L.sun) daySun.set(L.sun); inSun = !!L.sun; }
      const soft = 1 - Math.exp(-GUNLIGHT.speed * dt), lit = outside ? 0.88 : 1; sky.intensity += (0.7 * lit * bright * day - sky.intensity) * soft; sun.intensity += (0.54 * lit * lit * bright ** 1.4 * day - sun.intensity) * soft; sun.color.lerp(inSun ? daySun : warmth > 0.5 ? warmSun : coolSun, soft);
    },
    get sight() { return sight; },
    ambience(dt, playing) { if (amb) { amb.setVolume(ambVolume); amb.update(dt, playing, !outdoors()); } },
    rotor(place, playing) { if (chopper) chopper.update(place, playing, !outdoors()); },      // the Black Hawk
    setMute(on) { muted = on; if (out) out.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, 0.02); },
    sleep(on) { if (ac) on ? ac.suspend() : ac.resume(); },      // all sound stops while the game's tab is in the background
    get volume() { return out && out.gain.value; },
    menuSound(name) { const wait = muted ? 0.06 : 0; this.wake(); if (ac) sounds[name](wait); },      // the wait lets the click that turns sound back on be heard
    setAmbience(v) { ambVolume = v; },
    clear() { for (const m of marks) world.remove(m); marks.length = nextMark = 0; for (const m of doorMarks) m.removeFromParent(); doorMarks.length = 0; blood.clear(); for (const s of smoke) scene.remove(s.o); smoke.length = heat = 0; dead = 0; reach = null; reachW = 0; doorT = hitT = 9; for (const k of [hitF, hitS, gunF, gunS]) k.x = k.v = 0; folder.visible = false; },
    view,
    prepare(renderer) { renderer.compile(scene, cam); lensPic.prepare(renderer); },
    get magSpot() { return magSpot; },
    get scoped() { return !!rifle.scope; },
    // the magnified picture for the scope, drawn before everything else. sway: the lens slips away from your eye when you turn, which leaves a dark edge
    drawLens(renderer, eye) { let s = [0, 0]; if (lensOn > 0.01) { rifle.scope.lens.getWorldPosition(lensAt); const k = 0.5 / SCOPE.glass; s = [Math.max(-0.4, Math.min(0.4, lensAt.x * k)), Math.max(-0.4, Math.min(0.4, lensAt.y * k))]; } lensPic.draw(renderer, world, eye, cam.fov, lensOn, s, sky.intensity / 0.7); },
    get steps() { return steps; }, get stride() { return bob; }, rifle, pistol, root, rigs, get audio() { return ac; },
    setLight(fn) { lightAt = fn; },
    get bright() { return bright; },
    toggleLaser() { this.pressModule('laser'); }, toggleTorch() { this.pressModule('torch'); },
    pressModule(what) { if (gun.next || life.over) return; const small = gun.which === 'pistol', to = small ? gun.small : gun; if (!small && !rifle.module) { if (what === 'laser') gun.laser = !gun.laser; return; }      // SR-25: H switches between the scope and the red dot above it
      to[what] = !to[what]; pressT = PRESS.hold; if (ac) { noise(0.012, 3800, 0.35); noise(0.01, 2200, 0.25, 0.03); } },
    get laser() { return moduleOn('laser'); }, get bangs() { return bangs; },
    aimTorch, torch,
    setRifle,
    setSight(name) { GEAR.sight = name; rifle.setSight(name); },
    success() { if (ac) endSuccess = playSuccess(ac, out); },      // the sound of the success screen (js/success.js). wake() ends it when you play again
    nightSound(on) {      // the goggles click into place, then the tube starts with a thin rising tone
      if (!ac) return; noise(0.03, 1500, 0.35); noise(0.02, 3200, 0.3, 0.11); if (!on) return;
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + 0.12; o.type = 'sine'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(9500, t + 0.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.75); o.connect(g).connect(out); o.start(t); o.stop(t + 0.8);
    },
    draw(renderer, aspect, eye) { if (cam.aspect !== aspect) { cam.aspect = aspect; cam.updateProjectionMatrix(); } aimLaser(eye); renderer.autoClear = false; lensPic.dim(renderer); renderer.clearDepth(); renderer.render(scene, cam); renderer.autoClear = true; },
  };
}
