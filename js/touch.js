// Touch controls for phones. Only there on touch screens, or with ?touch behind the address to try them with a mouse.
// Layout from the user's Figma file "PSX Shooter", frame "Touch layout- General", 844 x 390.
const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches || /[?&]touch\b/.test(location.search);
// Phones and tablets are a bit easier, because aiming with your thumbs is slower: enemies notice you later, wait longer before the first shot, aim a bit worse and hurt you less (3 body hits instead of 2). A computer keeps the values in js/enemies.js
if (TOUCH) Object.assign(FOE, { noticeBase: 0.25, noticePerMetre: 0.056, react: [0.6, 0.85], reactAgain: [0.35, 0.5], spread: [0.055, 0.16], firstSpread: [0.11, 0.29], damage: { legs: 25, body: 45, head: 100 }, nearMiss: 1 }), GLASS.bulb.hit = 0.1;
// look: degrees the view turns per pixel of your thumb, at sensitivity 7. glue: seconds the gun stays up after letting go of aim-and-shoot. cancel: seconds of holding until the cancel buttons show, so they don't flash on a quick tap. wait: seconds a quick tap on it waits for the gun to be up. pull: holding aim-and-shoot on semi pulls the trigger again and again: at least this many seconds apart, or this many times the gun's shortest time between shots, and each time up to this share sooner or later. dead: part of the stick without effect. push: how far the knob moves, in pixels
// lean: how far to drag sideways on the lean button before you lean, in pixels of the design
const THUMB = { lean: 14, look: 0.3, glue: 0.5, wait: 1.2, cancel: 0.15, pull: [0.27, 1.9, 0.14], dead: 0.14, push: 46 };
// left or right: distance to that side, top: in the frame of 390 high, size, icon and its size, all in pixels of the design. The names are those of the layers
const PADS = [
  { id: 'walking-pad', left: 54, top: 212, size: 124 },
  { id: 'run-lock', left: 92, top: 84, size: 48, icon: 'running-solid', of: 24 },      // 80 pixels above the walking pad: only while you drag forward past the edge of the pad, and while running is locked
  { id: 'fire', left: 24, top: 140, size: 64, icon: 'bullet-solid', of: 24 },
  { id: 'lean', left: 24, top: 76, size: 48, icon: 'lean-solid', of: 24 },      // above the fire button, as far away as the laser is from aim: drag sideways to lean and stay there, a tap stands you up again
  { id: 'aim', right: 24, top: 120, size: 64, icon: 'reticle', on: 'reticle-solid', of: 24 },
  { id: 'ads-switch', right: 24, top: 56, size: 48, icon: 'laser', on: 'laser-solid', of: 24 },
  { id: 'night', right: 84, top: 56, size: 48, icon: 'moon', on: 'moon-solid', of: 24 },      // not in the design: only at night, with the moon of the menu for now
  { id: 'ir-light', right: 144, top: 56, size: 48, icon: 'ir-light', on: 'ir-light-solid', of: 24 },      // infrared flashlight, next to night vision: only while that is on, and not with the SR-25, which has none
  { id: 'aim-and-fire', right: 125, top: 216, size: 94, icon: 'aim-fire-solid', of: 48 },
  { id: 'act', right: 204, top: 167, size: 64, icon: 'door-open-solid', of: 24 },      // only near a door or the documents, diagonally up and to the left of aim-and-fire, 12 pixels away from it
  { id: 'run', right: 24, top: 243, size: 48, icon: 'running-solid', of: 24 },
  { id: 'crouch', right: 96, top: 318, size: 48, icon: 'crouching-solid', of: 24 },
  { id: 'reload-inspect', right: 200, top: 318, size: 48, icon: 'reload-solid', of: 24 },
];
const WIDE = new Set(['reload-solid', 'aim-fire-solid', 'scope-change', 'scope-change-solid']);      // icons of 19 pixels, the others have 15

// game: { mouse, turn(x, y) in pixels, lean(-1 left, 0 upright, 1 right), key(type, code), pause(), swap() }
function makeTouch(game) {
  const root = document.createElement('div'); root.id = 'touch'; root.hidden = true;
  const style = document.createElement('style'); style.textContent = `
#touch{position:fixed;inset:0;z-index:1;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;color:#fff}
#touch .pad{position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:2px solid #fff3;background:#0003;border-radius:999px}
#touch .pad.on{background:#0006;border-color:#fffc}#touch .pad.down{background:#fff4}
#touch img{display:block;pointer-events:none;filter:brightness(1.24)}#touch #walking-pad{border-color:#fff3;background:#0003}
#knob{width:calc(48px*var(--u));height:calc(48px*var(--u));border-radius:999px;background:#d9d9d9;pointer-events:none}
#touch-menu{position:absolute;transform:translateX(-50%);display:flex;gap:4px}#touch .pad.box{position:static;border-radius:0;height:calc(44px*var(--u));min-width:calc(44px*var(--u))}
#weapon-switch{font:var(--label)/1 'Shooter Pixel',ui-monospace,Menlo,Consolas,monospace;font-synthesis:none;-webkit-font-smoothing:antialiased;white-space:nowrap}#touch #weapon-switch{padding:0 calc(12px*var(--u))}
#touch #act.hold{background:linear-gradient(0deg,#fff6 var(--held,0%),#0000 0) border-box no-repeat,#0003}
#touch #act.take{border-color:#4cd07d;background:#4cd07d30}#touch #act.take.down{background:#4cd07d70}#touch #act.take img{filter:none}
#hold-text{position:absolute;left:0;right:0;bottom:calc(100% + 6px*var(--u));text-align:center;pointer-events:none;font:var(--label)/1 'Shooter Pixel',ui-monospace,Menlo,Consolas,monospace;font-synthesis:none;-webkit-font-smoothing:antialiased;text-shadow:0 1px 2px #000c}
#touch .fixed img{opacity:.35}#touch .fixed.down{background:#0003}#touch [hidden]{display:none!important}#turn{display:none}
.touch #menu{touch-action:manipulation}.touch #scroll{padding-left:max(24px,env(safe-area-inset-left));padding-right:max(24px,env(safe-area-inset-right))}.touch #folds details:last-child{display:none}
.touch #gunpic{right:auto!important;left:var(--gunx);transform:translateX(-50%);bottom:var(--guny)!important}.touch.bar-high #gunpic{top:var(--guny);bottom:auto!important}
@media (orientation:portrait){.touch #turn svg{width:76px;height:76px}.touch #turn{display:grid;place-content:center;justify-items:center;gap:24px;position:fixed;inset:0;z-index:4;padding:24px;text-align:center;background:#121212;color:#d0d0d0;font:var(--text,20px)/1.4 'Shooter Pixel',ui-monospace,Menlo,Consolas,monospace}}`;
  document.head.append(style); document.documentElement.classList.add('touch');
  const make = (id, cls, to = root) => { const e = document.createElement('div'); e.id = id; e.className = cls; to.append(e); return e; }, el = {}, img = {};
  for (const p of PADS) { const e = el[p.id] = make(p.id, 'pad'); e.setAttribute('role', 'button'); e.setAttribute('aria-label', p.id.replace(/-/g, ' ')); if (p.icon) { const i = img[p.id] = new Image(); i.alt = ''; i.draggable = false; e.append(i); } }
  root.addEventListener('error', e => { const i = e.target, n = +(i.dataset.again || 0); if (n < 3) { i.dataset.again = n + 1; setTimeout(() => { i.src = i.src.split('?')[0] + '?' + (n + 1); }, 400 * (n + 1)); } }, true);      // an icon that got lost on the way is fetched again
  const holdText = document.createElement('span'); holdText.id = 'hold-text'; holdText.textContent = 'HOLD'; holdText.hidden = true; el.act.append(holdText);
  const knob = document.createElement('div'); knob.id = 'knob'; el['walking-pad'].append(knob);
  const bar = make('touch-menu', ''), pause = el.pause = make('pause-menu', 'pad box', bar), name = el.swap = make('weapon-switch', 'pad box', bar), mode = el.mode = make('fire-mode', 'pad box', bar), act = el.act, turn = document.createElement('div');
  img.pause = new Image(); img.pause.alt = ''; pause.append(img.pause); img.mode = new Image(); img.mode.alt = ''; mode.append(img.mode); turn.id = 'turn'; turn.innerHTML = '<svg viewBox="0 0 19 19" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 1h8v1h-8zM1 2h1v1h-1zM8 2h1v1h-1zM11 2h3v1h-3zM1 3h1v1h-1zM8 3h1v1h-1zM14 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM15 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM14 6h3v1h-3zM1 7h1v1h-1zM8 7h1v1h-1zM15 7h1v1h-1zM1 8h1v1h-1zM1 9h1v1h-1zM5 9h13v1h-13zM1 10h1v1h-1zM5 10h13v1h-13zM1 11h1v1h-1zM5 11h13v1h-13zM1 12h1v1h-1zM5 12h11v1h-11zM17 12h1v1h-1zM1 13h1v1h-1zM5 13h13v1h-13zM1 14h1v1h-1zM5 14h13v1h-13zM1 15h3v1h-3zM5 15h13v1h-13zM5 16h13v1h-13z"/></svg>Turn your device sideways';      // icons/turn-device-solid.svg, written out here so it is there at once
  document.body.append(root, turn);

  // icons: every pixel of the drawing covers a whole number of screen pixels, as close as possible to the size in the design
  let u = 1; const shown = {};
  const sniper = () => GUN.name === 'SR-25';      // aim-and-shoot works the other way round with it: holding only aims, letting go shoots
  // While the SR-25 waits for you to let go, the fire and aim buttons turn into a red cross. Tapping one, or sliding the holding thumb onto it and letting go there, calls the shot off
  const holder = () => { if (both && sniper()) for (const q of fingers.values()) if (q.what === 'aim-and-fire' && q.sniper) return q; return null; }, canCancel = () => held > THUMB.cancel && !!holder();
  const overCancel = e => ['fire', 'aim'].find(k => { const b = el[k].getBoundingClientRect(); return Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < b.width / 2; });
  const callOff = () => { const q = holder(); if (q) { q.sniper = false; q.what = 'look'; el['aim-and-fire'].classList.remove('down'); } both = false; want = glue = held = 0; };      // the thumb that held it can still look around
  const nextPull = () => { const [least, times, uneven] = THUMB.pull; return Math.max(least, 60 / GUN.rpm * times) * (1 + (Math.random() * 2 - 1) * uneven); };      // uneven, like a real finger
  let own = loadTouchLayout(); const grown = id => TOUCH_SIZES[(own[id] || { s: TOUCH_NORMAL }).s];      // what the player changed, see js/touch-edit.js
  const icon = (id, file, of) => { of *= grown(id === 'pause' || id === 'mode' ? 'touch-menu' : id); const n = WIDE.has(file) ? 19 : 15, d = devicePixelRatio || 1, s = Math.max(1, Math.round(of * u * d / n)) * n / d; if (shown[id] === file + s) return; shown[id] = file + s; img[id].src = `icons/${file}.svg`; img[id].style.width = img[id].style.height = s + 'px'; };
  function size() {
    u = Math.max(0.75, Math.min(1.3, innerHeight / 390)); const d = devicePixelRatio || 1; document.documentElement.style.setProperty('--u', u); const label = k => Math.max(1, Math.round(12 * u * k * d / 10)) * 10 / d + 'px'; document.documentElement.style.setProperty('--label', label(1));
    const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)'; document.body.append(probe); const c = getComputedStyle(probe); const L = parseFloat(c.paddingLeft) || 0, R = parseFloat(c.paddingRight) || 0; me.side = Math.max(L, R); probe.remove();
    // base: the middle of a control as in the design, then moved by what the player chose, and always completely on the screen
    const W = innerWidth, H = innerHeight, bump = q => [(q ? q.x : 0) * u, (q ? q.y : 0) * u], [padX, padY] = bump(own['walking-pad']);
    for (const p of PADS) {
      const s = p.size * u * grown(p.id), [x, y] = bump(own[p.id]), along = p.id === 'run-lock', baseX = (p.left !== undefined ? (p.left + p.size / 2) * u + Math.max(0, L - 14) : W - (p.right + p.size / 2) * u - Math.max(0, R - 14)) + (along ? padX : 0), baseY = H - (390 - p.top - p.size / 2) * u + (along ? padY : 0);      // the run lock goes along with the walking pad
      spot[p.id] = { baseX, baseY, w: s, h: s }; const [X, Y] = fit(p.id, baseX + x, baseY + y), q = el[p.id].style; Object.assign(spot[p.id], { x: X, y: Y });
      q.width = q.height = s + 'px'; q.bottom = H - Y - s / 2 + 'px'; if (p.left !== undefined) q.left = X - s / 2 + 'px'; else q.right = W - X - s / 2 + 'px'; if (p.icon) icon(p.id, p.icon, p.of);
    }
    // the three buttons at the bottom move and grow together, and the picture of the gun you switch to stays next to them
    const k = grown('touch-menu'), [x, y] = bump(own['touch-menu']); bar.style.setProperty('--u', u * k); bar.style.setProperty('--label', label(k)); icon('pause', 'menu', 24); icon('mode', 'semi-solid', 24);
    const h = 44 * u * k, w = Math.max(bar.offsetWidth, 170 * u * k), baseY = H - 46 * u; spot['touch-menu'] = { baseX: W / 2, baseY, w, h }; const [X, Y] = fit('touch-menu', W / 2 + x, baseY + y), high = Y < H / 2, page = document.documentElement; Object.assign(spot['touch-menu'], { x: X, y: Y }); bar.style.left = X + 'px'; bar.style.bottom = H - Y - h / 2 + 'px';
    page.style.setProperty('--gunx', Math.max(100 * u, Math.min(W - 100 * u, X)) + 'px'); page.style.setProperty('--guny', (high ? Y : H - Y) + h / 2 + 10 * u + 'px'); page.classList.toggle('bar-high', high);
  }
  const spot = {};      // where each control is on the screen: its middle x and y, w, h
  function fit(id, x, y) {      // the closest place on the screen, and while editing not under the buttons of the editor
    const { w, h } = spot[id], in1 = (v, half, all) => Math.max(half + 2, Math.min(all - half - 2, v)), X = in1(x, w / 2, innerWidth); let Y = in1(y, h / 2, innerHeight); const t = editor.top();
    if (t && Math.abs(X - t.left - t.width / 2) < (w + t.width) / 2 && Y - h / 2 < t.bottom + 4) Y = in1(t.bottom + 4 + h / 2, h / 2, innerHeight); return [X, Y];
  }

  // fingers: what each one does, until it is lifted
  const fingers = new Map(); let aim = false, run = false, shoot = false, both = false, want = 0, glue = 0, pull = 0, held = 0, locked = false, reach = false;      // locked: you keep running without a thumb on the pad. reach: the thumb is past the front edge of the pad
  const LOOKS = new Set(['look', 'fire', 'aim', 'aim-and-fire']);      // dragging on these turns the view too
  const KEY = { 'ads-switch': 'KeyH', night: 'KeyN', 'ir-light': 'KeyG', crouch: 'KeyC', 'reload-inspect': 'KeyR', act: 'KeyF', mode: 'KeyZ' };
  function stick(e) {
    const b = el['walking-pad'].getBoundingClientRect(), most = THUMB.push * u; let x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; const far = Math.hypot(x, y), k = far > most ? most / far : 1; x *= k; y *= k;
    knob.style.transform = `translate(${x}px,${y}px)`; const r = Math.min(1, far / most), g = r < THUMB.dead ? 0 : (r - THUMB.dead) / (1 - THUMB.dead) / Math.max(r, 1e-6) / most; me.s = x * g; me.f = -y * g;
    // dragging forward past the edge shows the run button above the pad; reaching it locks running, coming back onto the pad ends that
    const lock = spot['run-lock'], dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2, lx = lock.x - spot['walking-pad'].x, ly = lock.y - spot['walking-pad'].y, way = Math.hypot(lx, ly) || 1, along = (dx * lx + dy * ly) / way;      // along: how far towards that button, wherever the player put it
    reach = far > b.width / 2 && (-dy > Math.abs(dx) || along > far * 0.7);
    if (far < b.width / 2) { if (locked) locked = run = false; } else if (!locked && reach && (Math.hypot(dx - lx, dy - ly) < lock.w * 0.7 || (along > way && Math.abs(dx * ly - dy * lx) / way < lock.w))) { locked = run = true; aim = false; }
    if (locked) { me.f = 1; me.s = 0; }
  }
  const stopRun = () => { locked = run = reach = false; if (![...fingers.values()].some(q => q.what === 'walking-pad')) { me.f = me.s = 0; knob.style.transform = ''; } };
  function down(e) {
    if (editor.on) return editor.down(e); e.preventDefault(); if (e.button > 0 || fingers.has(e.pointerId)) return; const hit = e.target.closest('.pad'), what = !hit ? 'look' : Object.keys(el).find(k => el[k] === hit);
    if (what === 'walking-pad' && [...fingers.values()].some(q => q.what === what)) return;
    if ((what === 'fire' || what === 'aim') && canCancel()) { callOff(); fingers.set(e.pointerId, { what: 'cancel', pad: what }); hit.classList.add('down'); try { root.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } return; }
    fingers.set(e.pointerId, { what, x: e.clientX, y: e.clientY }); try { root.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } if (hit) hit.classList.add('down');
    if (what === 'walking-pad') { if (locked) stopRun(); stick(e); }
    if (what === 'lean') fingers.get(e.pointerId).from = e.clientX;
    if (what === 'fire') { shoot = true; game.mouse.pressed = true; }
    if (what === 'aim') { aim = !aim; if (aim && !locked) run = false; }
    if (what === 'aim-and-fire') { both = true; const s = fingers.get(e.pointerId).sniper = sniper(); want = s ? want : THUMB.wait; if (!locked) run = false; }      // while running is locked, aiming only slows you down to a walk
    if (what === 'run-lock' || (what === 'run' && locked)) stopRun(); else if (what === 'run') { run = !run; if (run) aim = false; }
    if (KEY[what]) game.key('keydown', KEY[what]);
  }
  function move(e) {
    if (editor.on) return editor.move(e); const q = fingers.get(e.pointerId); if (!q) return; e.preventDefault(); if (q.what === 'walking-pad') return stick(e);
    if (q.what === 'lean') {      // from the furthest point: dragging back the other way in the same go changes sides
      const most = THUMB.lean * u, way = e.clientX - q.from; if (Math.abs(way) >= most) { q.leaned = Math.sign(way); game.lean(q.leaned); q.from = e.clientX - q.leaned * most; } return;
    }
    if (q.sniper) { const over = canCancel() ? overCancel(e) : undefined; if (over !== q.over) { if (q.over) el[q.over].classList.remove('down'); if (over) el[over].classList.add('down'); q.over = over; } }
    if (LOOKS.has(q.what)) game.turn(e.clientX - q.x, e.clientY - q.y); q.x = e.clientX; q.y = e.clientY;
  }
  function up(e) {
    if (editor.on) return editor.up(e); const q = fingers.get(e.pointerId); if (!q) return; const off = q.over && canCancel(); fingers.delete(e.pointerId); for (const k of [q.what, q.pad, q.over]) if (el[k]) el[k].classList.remove('down');
    if (q.what === 'walking-pad') { reach = false; if (locked && e.type === 'pointerup') knob.style.transform = `translate(0,${-THUMB.push * u}px)`; else stopRun(); }
    if (q.what === 'lean' && !q.leaned && e.type === 'pointerup') game.lean(0);
    if (q.what === 'fire') shoot = false; if (q.what === 'aim-and-fire') { both = false; if (off) want = glue = 0; else if (q.sniper && sniper() && e.type === 'pointerup') want = THUMB.wait; }      // not when the phone itself ends the touch, such as for a call
    if (KEY[q.what]) game.key('keyup', KEY[q.what]);
    if (e.type === 'pointerup' && q.what === 'pause') game.pause(); if (e.type === 'pointerup' && q.what === 'swap') game.swap();
  }
  root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, up);
  for (const t of ['touchstart', 'touchmove', 'contextmenu']) root.addEventListener(t, e => e.preventDefault(), { passive: false });      // no scrolling, zooming or long-press menu

  let closed = null; const editor = makeTouchEditor({ root, el: { ...el, 'touch-menu': bar }, spot, fit, unit: () => u, get: () => own, set(o) { own = o; size(); }, close() { if (closed) closed(); },
    show() { for (const p of PADS) { el[p.id].hidden = false; el[p.id].classList.remove('on', 'down', 'hold', 'take'); if (p.icon) icon(p.id, p.icon, p.of); } img.lean.style.transform = ''; bar.hidden = false; holdText.hidden = true; mode.classList.remove('fixed'); knob.style.transform = ''; name.textContent = GUN.name; } });
  const me = {
    edit(after) { me.reset(false); closed = after; editor.start(); }, editing: () => editor.on,
    f: 0, s: 0, side: 0, get run() { return run && me.f > 0.2; }, size,
    reset(on) { if (editor.on) { if (!on) return; editor.stop(); } for (const q of fingers.values()) for (const k of [q.what, q.pad, q.over]) if (el[k]) el[k].classList.remove('down'); fingers.clear(); me.f = me.s = want = glue = pull = held = 0; aim = run = shoot = both = locked = reach = false; knob.style.transform = ''; root.hidden = !on; },
    // each frame. Aim-and-shoot raises the gun and fires once it is fully up; a quick tap gives one aimed shot, holding it keeps shooting: on auto like the fire button, on semi with one trigger pull after another. With the SR-25 the shot comes when you let go, or as soon as the scope is up after a quick tap
    frame(dt) {
      held = holder() ? held + dt : 0; want = Math.max(0, want - dt); pull = Math.max(0, pull - dt); glue = both ? THUMB.glue : Math.max(0, glue - dt); const raise = both || want > 0 || glue > 0, ready = raise && gun.aim > 0.97;
      if (ready && (want > 0 || (both && !pull && !sniper() && !(gun.auto && GUN.auto)))) { game.mouse.pressed = true; want = 0; glue = THUMB.glue; pull = nextPull(); }
      game.mouse.fire = shoot || (both && ready); game.mouse.aim = aim || raise;
    },
    // what the buttons show. v: { dead, atNight, prompt: as for the display in js/hud.js or null, lean: -1, 0 or 1, scope: SR-25 in hand }
    show(v) {
      if (editor.on) return;
      const set = (id, on) => el[id].classList.toggle('on', !!on), laser = gun.which === 'pistol' ? gun.small.laser : gun.laser, torch = gun.which === 'pistol' ? gun.small.torch : gun.torch; root.classList.toggle('dead', v.dead); for (const p of PADS) el[p.id].hidden = v.dead || (p.id === 'night' && !v.atNight) || (p.id === 'ir-light' && (!night.on || v.scope)) || (p.id === 'run-lock' && !locked && !reach); bar.hidden = v.dead;
      const no = !v.dead && canCancel(); set('aim', aim && !no); set('run', run); set('lean', v.lean); img.lean.style.transform = v.lean < 0 ? 'scaleX(-1)' : ''; set('run-lock', locked); set('crouch', player.crouched); set('ads-switch', laser); set('night', night.on); set('ir-light', torch);
      icon('fire', no ? 'cancel-solid' : 'bullet-solid', 24); icon('aim', no ? 'cancel-solid' : aim ? 'reticle-solid' : 'reticle', 24); for (const k of ['fire', 'aim']) { const t = no ? 'cancel the shot' : k; if (el[k].getAttribute('aria-label') !== t) el[k].setAttribute('aria-label', t); } icon('ads-switch', (v.scope ? 'scope-change' : 'laser') + (laser ? '-solid' : ''), 24); icon('night', night.on ? 'moon-solid' : 'moon', 24); icon('ir-light', torch ? 'ir-light-solid' : 'ir-light', 24);
      if (name.textContent !== GUN.name) name.textContent = GUN.name;
      const auto = gun.auto && GUN.auto; icon('mode', auto ? 'auto-solid' : 'semi-solid', 24); mode.classList.toggle('fixed', !GUN.auto); mode.setAttribute('aria-label', auto ? 'automatic' : GUN.auto ? 'semi' : 'semi only');      // the mode you are in; dimmed on guns that only have semi
      // doors, breaking in and documents: only an icon, of what a tap does. The documents are the goal, so that button is lit up in green. Breaking in fills the button from bottom to top
      const p = v.prompt; act.hidden = v.dead || !p;
      if (p) { const hold = p[2] != null, what = /documents/.test(p[1]) ? 'hand' : hold ? 'break-in' : /^Close/.test(p[1]) ? 'door-close' : 'door-open'; icon('act', what + '-solid', 24); act.classList.toggle('hold', hold); act.classList.toggle('take', what === 'hand'); holdText.hidden = !hold; act.style.setProperty('--held', (p[2] || 0) * 100 + '%'); if (act.dataset.t !== p[1]) act.setAttribute('aria-label', act.dataset.t = p[1]); }
    },
  };
  size(); return me;
}
