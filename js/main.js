// Drawing, input and the game loop.
const $ = id => document.getElementById(id), KEY_F = TOUCH ? '' : '[F] ';      // phones have no F key
if (!window.THREE) $('msg').textContent = 'Three.js did not load. Check that lib/three.min.js is in the game folder.';
else {
  const renderer = new THREE.WebGLRenderer({ antialias: false }); renderer.debug.checkShaderErrors = false;      // asking for errors makes the browser wait for the graphics chip after every shader
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; document.body.prepend(renderer.domElement); renderer.domElement.style.imageRendering = 'pixelated';
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.05, 120); camera.rotation.order = 'YXZ';
  const art = makeArt(scene), { mats, addBox } = art;
  art.keepShadows(renderer); const unseen = makeUnseen(art.pieces, art.points); const glass = makeGlass(scene), blood = makeBlood(scene), bodies = makeBodies(scene, art, blood);

  // the documents: a folder with loose papers
  const docs = new THREE.Group(); docs.position.set(LEVEL.documents.x, LEVEL.documents.y, LEVEL.documents.z); docs.rotation.y = 0.25; scene.add(docs);
  mats.folder = new THREE.MeshLambertMaterial({ color: 0xd8a848, emissive: 0x5a4010 }); mats.paper = new THREE.MeshLambertMaterial({ color: 0xf2eee0, emissive: 0x55524a });
  addBox({ x0: -0.13, x1: 0.13, y0: 0.002, y1: 0.03, z0: -0.18, z1: 0.18 }, 'folder', docs); addBox({ x0: -0.1, x1: 0.12, y0: 0.03, y1: 0.037, z0: -0.15, z1: 0.16 }, 'paper', docs);
  addBox({ x0: 0.0, x1: 0.2, y0: 0.037, y1: 0.041, z0: -0.05, z1: 0.23 }, 'paper', docs);

  const hud = makeHud(); renderer.domElement.after(hud.canvas); let fromAngle = 0, prompt = null;
  const arms = makeViewmodel(scene, from => {       // show where the shot came from
    const a = Math.atan2(from.x - player.x, -(from.z - player.z)) + player.yaw;
    fromAngle = a; hurtT = 1; fallSide = Math.sin(a) > 0 ? 1 : -1;
  }, blood, art.tex), soldier = makeSoldier(scene, n => art.mat(n, true, true));
  const hawk = makeHawk(scene, art), exitLight = makeExitLight(scene), goggles = makeNight(renderer, scene), crt = makeCrt(renderer); let hurtT = 0, fallSide = 1;

  // --- mouse sensitivity, the way most shooters do it: no free aim, and twice the number is twice as fast. SMOOTH, below, makes slow movements finer ---
  // Defaults for new players: the value after `||` or `??` in each setting, and the third value in each choice(). start-game.html has the same ones, for when storage is off.
  // MOUSE.step: degrees the view turns per mouse step at sensitivity 1. MOUSE.plain: the same, compared, in browsers that only give the mouse movement with the computer's own acceleration.
  const slider = $('sens'), MOUSE = { step: 0.258, plain: 0.57 };
  slider.value = TOUCH ? 18 : 8.5;      // defaults for new players: thumb, mouse
  try { const old = +localStorage.getItem('sensitivity2'); slider.value = localStorage.getItem('sensitivity3') || (old ? 3.42 * (old > 5 ? 6 ** ((old - 5) / 5) : old / 5) : slider.value); } catch { /* storage off */ }      // sensitivity2: the old scale, turned into the same speed
  const showSens = () => $('sensval').textContent = (+slider.value).toFixed(1); showSens();
  slider.oninput = () => { showSens(); try { localStorage.setItem('sensitivity3', slider.value); } catch { /* storage off */ } };
  // --- ADS sensitivity: while aiming, the speed already follows the zoom (lookSpeed). This multiplies it: 1 = things move across the screen as fast as without aiming ---
  const adsBar = $('ads'); try { adsBar.value = localStorage.getItem('adsSensitivity2') || 1; } catch { /* storage off */ }
  const showAds = () => { $('adsval').textContent = (+adsBar.value).toFixed(1) + 'x'; }; showAds();
  adsBar.oninput = () => { showAds(); try { localStorage.setItem('adsSensitivity2', adsBar.value); } catch { /* storage off */ } };
  // --- sight distance: centimetres between your eye and the rifle's sight while aiming (EYE in viewmodel.js) ---
  const eyeBar = $('eye'); eyeBar.value = TOUCH ? 18 : 24; try { eyeBar.value = localStorage.getItem('sightDistance') ?? eyeBar.value; } catch { /* storage off */ }
  const setEye = () => { EYE.distance = eyeBar.value / 100; $('eyeval').textContent = eyeBar.value + ' cm'; }; setEye();
  eyeBar.oninput = () => { setEye(); try { localStorage.setItem('sightDistance', eyeBar.value); } catch { /* storage off */ } };
  // --- ambience volume: 5 is the standard mix, 10 is twice as loud ---
  const amb = $('amb'); try { amb.value = localStorage.getItem('ambience') ?? 4; } catch { /* storage off */ }
  const setAmb = () => { $('ambval').textContent = amb.value; arms.setAmbience(amb.value / 5); }; setAmb();
  amb.oninput = () => { setAmb(); try { localStorage.setItem('ambience', amb.value); } catch { /* storage off */ } };
  // --- field of view (up and down, in degrees) and mute ---
  const fovBar = $('fov'); try { fovBar.value = localStorage.getItem('fov') || 90; } catch { /* storage off */ }
  const showFov = () => $('fovval').textContent = fovBar.value; showFov();
  fovBar.oninput = () => { showFov(); try { localStorage.setItem('fov', fovBar.value); } catch { /* storage off */ } };
  const mute = $('mute'); try { mute.checked = localStorage.getItem('mute') === '1'; } catch { /* storage off */ }
  arms.setMute(mute.checked); mute.onchange = () => { arms.setMute(mute.checked); try { localStorage.setItem('mute', mute.checked ? '1' : '0'); } catch { /* storage off */ } };
  document.addEventListener('visibilitychange', () => arms.sleep(document.hidden));
  addEventListener('storage', e => { if (e.key === 'mute') { mute.checked = e.newValue === '1'; arms.setMute(mute.checked); } });      // mute also reaches the game in other windows
  const cross = $('cross'); try { cross.checked = localStorage.getItem('crosshair') === '1'; } catch { /* storage off */ }
  cross.onchange = () => { try { localStorage.setItem('crosshair', cross.checked ? '1' : '0'); } catch { /* storage off */ } };
  const foes = $('foes'); try { foes.checked = localStorage.getItem('enemyCount') !== '0'; } catch { /* storage off */ }
  foes.onchange = () => { try { localStorage.setItem('enemyCount', foes.checked ? '1' : '0'); } catch { /* storage off */ } };
  // --- frame rate: pictures per second, counted over half a second, and how long the slowest one took. A switch under Dev ---
  const fps = $('fps'), rate = { n: 0, t: 0, slow: 0 }; try { fps.checked = localStorage.getItem('frameRate') === '1'; } catch { /* storage off */ }
  fps.onchange = () => { try { localStorage.setItem('frameRate', fps.checked ? '1' : '0'); } catch { /* storage off */ } };
  function countFrame(ms) { const off = !fps.checked || !playing; if ($('rate').hidden !== off) { $('rate').hidden = off; $('rate').textContent = ''; rate.n = rate.t = rate.slow = 0; } if (off) return; rate.n++; rate.t += ms; rate.slow = Math.max(rate.slow, ms); if (rate.t >= 500) { $('rate').textContent = `${Math.round(1000 * rate.n / rate.t)} FPS, slowest ${Math.round(rate.slow)} ms`; rate.n = rate.t = rate.slow = 0; } }
  // --- ammo: hidden, you look at the magazine instead (hold R). The switch under Dev brings the number back ---
  const rounds = $('rounds'); try { rounds.checked = localStorage.getItem('ammoCount') === '1'; } catch { /* storage off */ }
  rounds.onchange = () => { try { localStorage.setItem('ammoCount', rounds.checked ? '1' : '0'); } catch { /* storage off */ } };
  const magRoundsText = () => [`${gun.ammo} in the magazine`, `${gun.ammo + gun.spare} in total`];      // total: with the one in the gun
  const ammoText = () => gun.reloading ? 'Reloading' : rounds.checked ? `${gun.ammo} / ${gun.spare}` : '';
  let holdR = null;      // seconds R has been down, null = not waiting for a tap or hold
  for (const [id, key] of [['wobble', 'wobble'], ['bend', 'textureWarp']]) { const box = $(id), use = () => { PSX[id].value = +box.checked; }; try { box.checked = localStorage.getItem(key) !== '0'; } catch { /* storage off */ } use(); box.addEventListener('change', () => { use(); try { localStorage.setItem(key, box.checked ? '1' : '0'); } catch { /* storage off */ } }); }      // the two PS1 effects, see js/psx.js
  const still = $('still'); try { still.checked = localStorage.getItem('enemiesOff') === '1'; } catch { /* storage off */ } foesOff = still.checked;
  still.onchange = () => { foesOff = still.checked; try { localStorage.setItem('enemiesOff', still.checked ? '1' : '0'); } catch { /* storage off */ } };
  let showKeys = true; try { showKeys = localStorage.getItem('keybinds') !== '0'; } catch { /* storage off */ }      // the list on the left, K key
  // --- loadout: barrel and sight change at once ---
  const choice = (name, key, first, list, use) => { let v = first; try { v = localStorage.getItem(key) || v; } catch { /* storage off */ } if (!list[v]) v = first; use(v);
    for (const b of document.querySelectorAll(`input[name=${name}]`)) { b.checked = b.value === v; b.onchange = () => { use(b.value); try { localStorage.setItem(key, b.value); } catch { /* storage off */ } }; } };
  // the tip about night vision: shown for the first seconds of a mission at night, then it fades out. Pressing N hides it at once
  const NIGHT_HINT = { show: 6, fade: 0.8 }; let atNight = false, usedNight = false;
  const setTime = v => { atNight = v === 'night'; art.setTime(v); hawk.setTime(v); goggles.setHaze(scene.fog.color); };
  // the Test look under Dev: dimmer, less colour, see BLEAK_GRADE in js/psx.js and BLEAK in js/art.js
  const natural = $('natural'); try { natural.checked = localStorage.getItem('naturalLaser') === '1'; } catch { /* storage off */ } gun.natural = natural.checked;
  natural.onchange = () => { gun.natural = natural.checked; try { localStorage.setItem('naturalLaser', natural.checked ? '1' : '0'); } catch { /* storage off */ } };      // from the hip and canted the laser follows the barrel, and the shots follow the laser
  const bleak = $('bleak'); try { bleak.checked = localStorage.getItem('testLook') === '1'; } catch { /* storage off */ } PSX.bleak.value = +bleak.checked;
  bleak.onchange = () => { PSX.bleak.value = +bleak.checked; setTime(atNight ? 'night' : 'day'); try { localStorage.setItem('testLook', bleak.checked ? '1' : '0'); } catch { /* storage off */ } };
  choice('time', 'time', 'day', TIMES, setTime);
  // the same choice below the Play button, on the start screen only. Both switches always show the same
  for (const b of document.querySelectorAll('input[name=start-time]')) { const dev = document.querySelector(`input[name=time][value=${b.value}]`); b.checked = dev.checked; b.onchange = () => dev.click(); dev.addEventListener('change', () => { b.checked = dev.checked; }); }
  // --- what you see in the XPS: classic = the EOTech's ring, dot and side lines, dot = only the dot. XPS_RING: radius of the ring as a share of the picture height, with the eye 24 cm away; it keeps its size compared with the glass ---
  const XPS_RING = 0.018; let xpsRing = true; choice('xpsSight', 'xpsSight', 'classic', { classic: 1, dot: 1 }, v => { xpsRing = v === 'classic'; });
  let sightGreen = false; choice('sightColor', 'sightColor', 'red', { red: 1, green: 1 }, v => { sightGreen = v === 'green'; });      // colour of the dot and ring of all sights; with night vision they are always green
  choice('sight', 'sight', GEAR.sight, SIGHTS, v => arms.setSight(v)); choice('barrel', 'barrel', 'KS-3', BARRELS, v => { arms.setRifle(v); setBarrel(v); $('sights').disabled = arms.scoped; });      // the SR-25 has its own scope
  // --- reset: forget every saved setting and load the game again, as on a first visit. Add new settings to this list too ---
  $('reset').onclick = () => { try { for (const k of ['resolution', 'fov', 'sensitivity2', 'sensitivity3', 'adsSensitivity', 'adsSensitivity2', 'crosshair', 'mute', 'barrel', 'sight', 'xpsSight', 'sightColor', 'aiming', 'time', 'sightDistance', 'ambience', 'enemyCount', 'ammoCount', 'frameRate', 'testLook', 'wobble', 'textureWarp', 'naturalLaser', 'enemiesOff', 'keybinds', 'touchLayout']) localStorage.removeItem(k); } catch { /* storage off */ } location.reload(); };
  // --- menu sounds ---
  let clickAt = 0, tickAt = 0;
  $('menu').addEventListener('click', e => { if (!e.target.closest('button, summary, input:not([type=range])')) return; const now = performance.now(); if (now - clickAt > 60) { clickAt = now; arms.menuSound('click'); } });
  $('menu').addEventListener('input', e => { if (e.target.type !== 'range') return; const now = performance.now(); if (now - tickAt > 28) { tickAt = now; arms.menuSound('tick'); } });
  // radians per mouse step. Aiming slows it down by exactly as much as the picture is enlarged: by the zoom of the whole view, and on the SR-25 also by its scope
  const stepOf = () => MOUSE.step * slider.value * (direct ? 1 : MOUSE.plain);      // degrees per mouse step without aiming
  const lookSpeed = () => {
    const tan = deg => Math.tan(deg * Math.PI / 360), zoom = tan(camera.fov) / tan(+fovBar.value), scope = arms.scoped && gun.which === 'rifle' ? 1 + (SCOPE.power - 1) * gun.aim * (1 - gun.cant) : 1;
    return stepOf() * Math.PI / 180 * zoom / scope * (1 + (adsBar.value - 1) * gun.aim);
  };

  // --- input ---
  const pending = { x: 0, y: 0 };      // mouse movement that the view still has to make, in radians
  // Slow hand movements turn the view in much finer steps, fast ones by the full angle of stepOf, and each step is spread over a few frames.
  // step: degrees per mouse step while moving slowly (never more than stepOf). slow, fast: hand speed in degrees per second at full steps; up to slow the steps are finest, from fast on they are full. pace: seconds over which the hand speed is measured. glide: seconds a step takes to play out, about
  const SMOOTH = { step: 0.1, slow: 40, fast: 260, pace: 0.05, glide: 0.022 }; let moved = 0, pace = 0; const rest = { x: 0, y: 0 };
  const stopLook = () => { pending.x = pending.y = rest.x = rest.y = moved = pace = 0; };
  function look(dt) {
    pace += (moved * stepOf() / Math.max(dt, 0.001) - pace) * (1 - Math.exp(-dt / SMOOTH.pace)); moved = 0;
    const fine = Math.min(1, SMOOTH.step / stepOf()), k = fine + (1 - fine) * Math.max(0, Math.min(1, (pace - SMOOTH.slow) / (SMOOTH.fast - SMOOTH.slow))), part = 1 - Math.exp(-dt / SMOOTH.glide);
    rest.x += pending.x * k; rest.y += pending.y * k; pending.x = pending.y = 0; if (!rest.x && !rest.y) return;
    const all = Math.abs(rest.x) + Math.abs(rest.y) < 1e-5, x = all ? rest.x : rest.x * part, y = all ? rest.y : rest.y * part; turnView(x, y); rest.x -= x; rest.y -= y;
  }
  let direct = false, noDirect = false, promised = false;      // direct: the browser gives the mouse's direct movement. noDirect: it can't
  const keys = {}, view = renderer.domElement; let playing = false, dragLook = false, captured = false;
  const mouse = { fire: false, pressed: false, aim: false }; let touch = null;      // touch: the buttons on phones (js/touch.js)
  let lean = 0, early = false;      // early: the result is already shown over the game, the menu background and button follow later
  // the closed menu sits in the middle of the screen. Opening a section moves it up only as far as needed to fit; `keep` (switching tabs) never moves it down.
  // right after you die (early) only the title and results show, so those two are centred on their own
  function placeMenu(keep) {
    const open = [...document.querySelectorAll('#folds details[open]')].filter(d => d.offsetHeight).reduce((h, d) => h + d.offsetHeight - d.firstElementChild.offsetHeight - 1, 0), css = $('scroll').style;
    const tall = $(early ? 'msg' : 'folds').getBoundingClientRect().bottom - $('title').getBoundingClientRect().top, top = Math.max(32, Math.min(Math.round((innerHeight - tall + open) / 2), Math.floor(innerHeight - tall - 32)));
    css.setProperty('--top', (keep ? Math.min(top, parseFloat(css.getPropertyValue('--top')) || top) : top) + 'px');
  }
  for (const s of document.querySelectorAll('#folds summary')) s.addEventListener('click', () => requestAnimationFrame(() => placeMenu()));
  const tabs = [...$('tabs').children], showTab = t => { for (const b of tabs) { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; } placeMenu(true); };
  tabs.forEach((b, i) => { b.onclick = () => showTab(b); b.onkeydown = e => { const step = { ArrowRight: 1, ArrowLeft: tabs.length - 1 }[e.key]; if (step) { const t = tabs[(i + step) % tabs.length]; t.focus(); t.click(); } }; });
  const tasks = [$('objective').lastElementChild.textContent, $('notice').lastElementChild.textContent];      // the objective before and after taking the documents
  // the options appear after you die: the title and results glide up from the middle to make room, then the options fade in
  function makeRoom(from) {
    const by = from - $('title').getBoundingClientRect().top, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (calm) return;
    for (const id of ['title', 'msg']) $(id).animate([{ transform: `translateY(${by}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.7,.2,1)' });
    for (const id of ['buttons', 'folds']) $(id).animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 500 });
  }
  const setPlaying = on => { const from = early && !on ? $('title').getBoundingClientRect().top : null; playing = on; $('start-time').hidden = !life.over; if ($('loadout-fold').hidden) { $('loadout-fold').hidden = false; $('loadout-fold').append($('loadout')); } stopLook(); $('objective').lastElementChild.textContent = tasks[+life.docs]; early = false; $('menu').classList.remove('early'); $('menu').hidden = on; mouse.fire = mouse.pressed = mouse.aim = false; for (const k in keys) keys[k] = false; if (touch) touch.reset(on); if (!on) { $('title').className = ''; $('title').textContent = 'Paused'; $('msg').textContent = ''; $('play').textContent = KEY_F + 'Play'; } $('restart').hidden = $('objective').hidden = !!life.over; $('menu').classList.toggle('end', !!life.over); if (!on) $('scroll').scrollTop = 0; if (life.over) showEnd(); placeMenu(); if (from !== null) makeRoom(from); };
  function showEnd() {
    const won = life.over === 'won', s = Math.round(life.time); $('start-time').hidden = false; $('loadout-fold').open = false;
    $('title').className = won ? 'won' : 'lost'; $('title').textContent = won ? 'Extraction successful' : 'You were killed';
    $('msg').textContent = `Time ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}\nEnemies killed: ${enemyTotal() - targetsLeft()}`; $('play').textContent = KEY_F + 'Play again';
  }
  function announce(on) {      // the result appears the moment you die, in the middle of the screen
    early = on; $('menu').hidden = !on; $('menu').classList.toggle('early', on); if (!on) return;
    $('menu').classList.add('end'); $('restart').hidden = $('objective').hidden = true; $('scroll').scrollTop = 0; showEnd(); placeMenu();
  }
  function restart() { stopLook(); if (early) announce(false); usedNight = false; resetNight(); restartMission(); arms.clear(); lean = 0; hurtT = 0; endT = 0; }
  let endT = 0;
  const fallback = () => { if (playing) return; dragLook = true; setPlaying(true); };
  // Browsers refuse to recapture the mouse for about a second after Esc, so try again before giving up.
  const refused = () => { if (captured && !playing) { $('play').textContent = 'One moment'; setTimeout(() => capture(true), 1300); } else fallback(); };
  const capture = again => { const no = again ? () => $('play').textContent = life.over ? KEY_F + 'Play again' : KEY_F + 'Play' : refused; try { const ask = !noDirect, r = view.requestPointerLock(ask ? { unadjustedMovement: true } : undefined); promised = !!(r && r.then); direct = false; if (promised) r.then(() => { direct = ask; }, e => { if (ask && e.name === 'NotSupportedError') { noDirect = true; capture(again); } else no(); }); } catch { no(); } };
  $('restart').onclick = () => { restart(); $('play').click(); };
  $('play').onclick = () => { if (life.over) restart(); arms.wake(); if (TOUCH) startTouch(); else capture(false); };
  // phones: no mouse to capture. Android goes full screen; on an iPhone that needs "Add to Home Screen"
  function startTouch() {
    setPlaying(true); const page = document.documentElement; if (!/[?&]touch\b/.test(location.search) && page.requestFullscreen && !document.fullscreenElement) page.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => { /* not possible here */ });
  }
  if (TOUCH) {
    const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code.slice(3).toLowerCase() }));
    touch = makeTouch({ mouse, key: send, pause: () => setPlaying(false), swap: () => selectGun(otherGun()), lean: v => { lean = v; }, turn(x, y) { if (!playing || life.over) return; const k = lookSpeed() / stepOf() * THUMB.look * slider.value / 7; rest.x -= x * k; rest.y -= y * k; } });
    const custom = $('controls').querySelector('button'); $('controls').hidden = false; custom.onclick = () => { const y = $('scroll').scrollTop; touch.edit(() => { placeMenu(true); $('scroll').scrollTop = y; custom.focus({ preventScroll: true }); }); };      // moving and resizing the buttons, js/touch-edit.js. The menu is really gone meanwhile, as in the game: only making it invisible left the iPad with an empty screen
    $('play').textContent = 'Play'; $('sens').parentElement.firstChild.textContent = 'Look sensitivity '; document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !life.over) setPlaying(false); });
  }
  document.addEventListener('pointerlockchange', () => { dragLook = false; const on = document.pointerLockElement === view; captured = captured || on; setPlaying(on); });
  document.addEventListener('pointerlockerror', () => { if (!captured && !promised) fallback(); });   // no mouse capture here: hold the button to look
  document.addEventListener('mousemove', e => {
    if (TOUCH || !playing || life.over || (dragLook && !e.buttons)) return;
    const most = direct ? 2000 : 300; if (Math.abs(e.movementX) > most || Math.abs(e.movementY) > most) return;   // some browsers report rare jumps
    const k = lookSpeed(); pending.x -= e.movementX * k; pending.y -= e.movementY * k; moved += Math.hypot(e.movementX, e.movementY);
  });
  view.addEventListener('mousedown', e => { if (!playing) return; e.preventDefault(); if (e.button === 0) mouse.fire = mouse.pressed = true; if (e.button === 2) mouse.aim = true; if (e.button === 1) { arms.toggleLaser(); wheelAt = performance.now() + 150; } });      // middle button: the same as H. The wheel may turn a little while you press it, that must not switch guns
  addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.aim = false; });
  let wheelAt = 0;      // one switch per flick, also on a trackpad
  addEventListener('wheel', e => { if (!playing) return; e.preventDefault(); if (!e.deltaY || e.ctrlKey) return; const now = performance.now(), fresh = now - wheelAt > 220; wheelAt = now; if (fresh) selectGun(otherGun()); }, { passive: false });
  addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
  addEventListener('keydown', e => {
    if (!playing) { if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && $('play').textContent.startsWith('[F]')) { e.preventDefault(); $('play').click(); } return; }      // F presses the menu's main button
    if (e.code === 'Escape') return setPlaying(false);
    if (/^(Key[WASDCRLFQEZK]|Shift.*|Arrow.*)$/.test(e.code) && !e.metaKey && !e.ctrlKey) e.preventDefault();
    if (e.repeat) return; keys[e.code] = true;
    if (e.code === 'KeyF') interact(); if (e.code === 'KeyZ' || e.key.toLowerCase() === 'z') { switchMode(); if (GUN.name === 'SR-25') semiT = PICTURE.semi; } if (e.code === 'KeyC') toggleCrouch();
    if (e.code === 'Digit1') selectGun('rifle'); if (e.code === 'Digit2') selectGun('pistol');
    if (e.code === 'KeyH') arms.toggleLaser(); if (e.code === 'KeyG') arms.toggleTorch(); if (e.code === 'KeyN' && !life.over) { usedNight = true; toggleNight(); arms.nightSound(night.on); }
    if (e.code === 'KeyK') { showKeys = !showKeys; try { localStorage.setItem('keybinds', showKeys ? '1' : '0'); } catch { /* storage off */ } }
    if (e.code === 'KeyT' && !e.metaKey && !e.ctrlKey && !e.altKey) { bleak.checked = !bleak.checked; bleak.onchange(); }      // Test look on and off, to compare while playing
    if (e.code === 'KeyR') { if (!gun.ammo && gun.spare) startReload(); else holdR = 0; } if (e.code === 'KeyL') restart();
    if (e.code === 'KeyQ') lean = lean === -1 ? 0 : -1; if (e.code === 'KeyE') lean = lean === 1 ? 0 : 1;
  });
  addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyR' && holdR !== null) { holdR = null; if (playing) startReload(); } });      // a short tap reloads, holding looks at the magazine
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.fire = mouse.aim = false; });

  // --- loop ---
  const STEP = 1 / 120; let touchSide = 0, drawDt = 0, last = performance.now(), bank = 0, started = false;
  function tick(dt, input) { movePlayer(dt, input); breakIn(dt, !!input.use && !input.fire); moveDoors(dt); updateGun(dt, input); updateFoes(dt); checkExit(); }
  function draw() {
    const v = arms.view;      // small head movement and shake; it never changes where the bullets go
    camera.position.set(head.x + Math.cos(player.yaw) * v.x, head.y + v.y, head.z - Math.sin(player.yaw) * v.x); camera.rotation.set(player.pitch + v.pitch, player.yaw + v.yaw, -0.2 * player.lean + v.roll + v.shake);
    if (life.over === 'lost') {     // fall sideways, away from the shot, with a small bounce
      const k = Math.min(1, endT / DEATH.fall), drop = k * k, after = Math.max(0, endT - DEATH.fall), bounce = Math.abs(Math.sin(after * 11)) * 0.05 * Math.exp(-after * 7);
      camera.position.y += (player.y + 0.2 - head.y) * drop + bounce;
      camera.rotation.x += (0.08 - player.pitch) * drop; camera.rotation.z += (fallSide * 1.3 - camera.rotation.z) * drop - fallSide * bounce;
    }
    for (const d of LEVEL.doors) { if (d.slide) { const k = d.rattle || 0; d.mesh.position.x = d.from + slid(d) + Math.sin(k * 24) * k * 0.022; d.mesh.position.z = d.at + d.inside * (SLIDE_IN + Math.abs(Math.sin(k * 17)) * k * 0.015); } else d.mesh.rotation.y = doorAngle(d); }
    soldier.update(drawDt, arms.stride, player.pitch < -0.25 && life.over !== 'lost'); drawDt = 0;      // your own legs, only when you look down
    $('blood').className = life.over === 'lost' ? 'dead' : ''; const red = life.over === 'lost' ? 1 : Math.min(1, hurtT * 0.8 + (100 - life.health) / 250); $('blood').style.opacity = red;
    const fov = fovBar.value * (1 - aimed('zoom') * gun.aim);     // aiming zooms in by the same share at any setting
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const kills = enemyTotal() - targetsLeft();
    const d = playing && !life.over && doorInReach(); docs.visible = !life.docs; exitLight.update();
    const way = life.docs && !life.over ? exitWay() : null, told = !!way && playing && life.time - life.docsAt < EXTRACT.title; if ($('notice').hidden === told) $('notice').hidden = !told;
    prompt = playing && !life.over && docsInReach() ? ['F', 'Take the documents'] : d && d.slide ? ['F', 'Break in (Hold)', Math.round((d.force || 0) * 100) / 100, d.place, true] : d ? ['F', `${d.open ? 'Close' : 'Open'} ${/gate/.test(d.name) ? 'gate' : 'door'}`, null, d.place] : null;
    if (touch) touch.show({ dead: !!life.over, atNight, prompt, lean, scope: arms.scoped && gun.which === 'rifle' });
    hud.draw({ side: touch ? touchSide : 0, hint: !touch && playing && atNight && !usedNight && !life.over && life.time < NIGHT_HINT.show + NIGHT_HINT.fade ? ['Tap', 'N', 'to toggle night vision', Math.min(1, Math.round((NIGHT_HINT.show + NIGHT_HINT.fade - life.time) / NIGHT_HINT.fade * 20) / 20)] : null, keys: !touch && showKeys && !life.over && (arms.scoped && gun.which === 'rifle' ? 'scope' : 'all'), health: `Health ${life.health}`, hurtBad: life.health <= 30, count: kills && foes.checked ? `[${kills} ${kills === 1 ? 'Kill' : 'Kills'}]` : '', mode: touch ? '' : GUN.name === 'SR-25' ? GUN.name : `${GUN.name}  ${gun.auto && GUN.auto ? 'AUTO' : 'SEMI'}`, warn: !touch && semiT && GUN.name === 'SR-25' && !life.over ? { text: 'SEMI ONLY', up: gunpic.hidden ? 0 : picTop() } : null, ammo: ammoText(), look: arms.magSpot && !life.over ? [...magRoundsText(), ...arms.magSpot.map(q => Math.round(q * 500) / 500)] : null, prompt: touch ? null : prompt, way, sight: arms.sight, ring: xpsRing && GEAR.sight === 'xps' && !arms.scoped ? XPS_RING * 0.24 / EYE.distance : 0, night: night.shown, green: sightGreen, tv: resolution === 'retro', dot: life.over || !cross.checked ? 0 : Math.round(10 * (1 - gun.aim)) / 10, from: fromAngle, hurt: Math.round(hurtT * 20) / 20 });
    camera.updateMatrixWorld(); arms.aimTorch(camera); unseen.before(camera, targets, arms.scoped && gun.which === 'rifle' && gun.aim > 0); arms.drawLens(renderer, camera); goggles.draw(() => { renderer.render(scene, camera); arms.draw(renderer, camera.aspect, camera); }); unseen.after(); crt.draw(hud, red, life.over === 'lost');
  }
  // --- the picture of the gun you just switched to. show: seconds it stays. semi: seconds the red SEMI ONLY stays after pressing Z with the SR-25. The rifles' pictures are those of the menu, all at the same scale; the pistol is drawn larger or it would be tiny ---
  const PICTURE = { show: 2, semi: 1.5, rifle: 0.01, pistol: 0.018 }, gunpic = $('gunpic'), pictures = { 'Glock 17': gunpic.firstElementChild }; let pictured = null, pictureT = 0, semiT = 0;      // rifle, pistol: size in letter heights
  for (const b of document.querySelectorAll('#weapons input')) { const c = pictures[b.value] = b.parentElement.querySelector('svg').cloneNode(true); c.dataset.gun = b.value; gunpic.append(c); }
  for (const name in pictures) { const c = pictures[name], [, , w, h] = c.getAttribute('viewBox').split(' '), k = name === 'Glock 17' ? PICTURE.pistol : PICTURE.rifle; c.style.cssText = `width:${w * k}em;height:${h * k}em`; }
  const picTop = () => { const c = hud.canvas, q = c.getBoundingClientRect(); return Math.round((q.bottom - gunpic.getBoundingClientRect().top) / q.height * c.height); };      // top of the picture, in game pixels from the bottom
  function showGun(dt) {
    if (playing && !life.over) { semiT = Math.max(0, semiT - dt); pictureT = Math.max(0, pictureT - dt); if (pictured !== GUN.name) { if (pictured) pictureT = PICTURE.show; pictured = GUN.name; for (const name in pictures) pictures[name].style.display = name === pictured ? '' : 'none'; } }
    const off = !playing || !!life.over || !pictureT; if (gunpic.hidden !== off) gunpic.hidden = off;
  }
  function loop(now) {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); bank += dt;      // never negative: after the long build the first frame can carry an earlier time, which froze the start and turned the screen red
    countFrame(now - last); last = now; if (playing && !life.over) { if (touch) touch.frame(dt); look(dt); }
    if (!keys.KeyR || !playing || life.over) holdR = null; else if (holdR !== null && (holdR += dt) >= CHECK.hold) { holdR = null; startCheck(); }
    while (bank >= STEP) { bank -= STEP; if (playing && !life.over) tick(STEP, { f: (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + (touch ? touch.run ? 1 : touch.f : 0), s: (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + (touch ? touch.s : 0), lean, sprint: keys.ShiftLeft || keys.ShiftRight || (touch && touch.run), use: keys.KeyF, check: keys.KeyR, ...mouse }); mouse.pressed = false; }
    if (playing || !started) { bodies.update(dt); blood.update(dt); glass.update(dt); started = true; }
    if (playing) arms.update(dt); goggles.update(dt);
    hawk.update(playing ? dt : 0); arms.ambience(dt, playing); arms.rotor(hawk.place || (playing ? leavingHawk() : null), playing); art.update(now / 1000); farPeople(targets, camera, arms.scoped && gun.aim ? SCOPE.power : 1);
    drawDt = dt; hurtT = Math.max(0, hurtT - dt * 1.2);
    if (playing && life.over === 'won') { setPlaying(false); arms.success(); if (document.pointerLockElement) document.exitPointerLock(); }      // extracted: the black end screen and its sound at once
    if (playing && life.over && !early) announce(true);
    if (playing && life.over && (endT += dt) > DEATH.end) { if (document.pointerLockElement) document.exitPointerLock(); else setPlaying(false); }
    showGun(dt); draw(); requestAnimationFrame(loop);
  }
  // Draw a small picture and enlarge it in whole steps, so every pixel is the same size. RESOLUTIONS: how many real screen pixels one game pixel covers.
  // retro: PSX.lines lines like a PS2, shown like on an old tube TV (js/crt.js), which fills the whole canvas. viewport: as many lines as the window is high. The display (texts and dots) always keeps the retro size and lies centred on top.
  const RESOLUTIONS = { retro: sharp => { const q = Math.max(1, innerHeight * sharp / PSX.lines), whole = Math.round(q); return Math.abs(q / whole - 1) < 0.04 ? whole : q; }, viewport: sharp => Math.max(1, Math.round(sharp)) }; let resolution = 'retro';
  const size = () => {      // sizes are always odd, so the crosshair has an exact middle pixel
    const sharp = devicePixelRatio || 1, k = Math.max(1, Math.round(innerHeight * sharp / PSX.text)), n = RESOLUTIONS[resolution](sharp), fit = q => [Math.ceil(innerWidth * sharp / q) | 1, Math.ceil(innerHeight * sharp / q) | 1], [w, h] = fit(k), [W, H] = fit(n), px = q => q / sharp + 'px'; PSX.fine = k / n; PSX.dots.value = Math.max(1, Math.round(k / n)) ;
    const tv = resolution === 'retro', OW = tv ? Math.round(W * n) : W, OH = tv ? Math.round(H * n) : H; renderer.setPixelRatio(1); renderer.setSize(OW, OH, false); crt.size(tv, W, H, OW, OH, [Math.round((W * n - w * k) / 2), Math.round((H * n - h * k) / 2), k]); tvMenu(); document.documentElement.classList.toggle('retro', tv); Object.assign(renderer.domElement.style, { width: px(tv ? OW : W * n), height: px(tv ? OH : H * n), imageRendering: 'pixelated' }); if (hud.canvas.width !== w) hud.canvas.width = w; if (hud.canvas.height !== h) hud.canvas.height = h; Object.assign(hud.canvas.style, { width: px(w * k), height: px(h * k), left: px(Math.round((W * n - w * k) / 2)), top: px(Math.round((H * n - h * k) / 2)) }); camera.aspect = W / H; camera.updateProjectionMatrix();
    document.documentElement.style.setProperty('--text', 10 * k / sharp * hudScale(h) + 'px'); placeMenu();
    if (touch) { touch.size(); touchSide = Math.round(touch.side * sharp / k); }
    const u = k / sharp, edge = Math.round(h / 45) + 1, box = hud.canvas.getBoundingClientRect(); $('gunpic').style.right = innerWidth - box.right + edge * u + 'px'; $('gunpic').style.bottom = innerHeight - box.bottom + (edge + 21 * hudScale(h)) * u + 'px'; };      // the menu text is as large as the in-game text (a letter pixel is a tenth of the font size)
  addEventListener('resize', size); choice('resolution', 'resolution', 'viewport', RESOLUTIONS, v => { resolution = v; size(); }); renderer.compile(scene, camera); arms.prepare(renderer); goggles.prepare(); crt.prepare(); requestAnimationFrame(loop);
  arms.setLight(art.lightAt); exposure.measure = art.lightAt;
  for (let k = 0; k < 240; k++) arms.update(STEP);      // the rifle is already in place behind the menu
  window.game = { touch, goggles, tick, draw, STEP, arms, bodies, blood, glass, hawk, art, camera, scene, renderer, soldier, hud, unseen };   // used for testing
}
