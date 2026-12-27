// The editor for the touch controls (Settings, Controls): tap a control, it turns yellow, drag it, and choose one of four sizes. js/touch.js places the controls, this file only changes `own`.
// own: { name of a control: { x, y: pixels of the design it is moved by, s: which of TOUCH_SIZES } }, only for controls that were changed. Saved in localStorage under touchLayout
const TOUCH_SIZES = [0.8, 1, 1.25, 1.5], TOUCH_SIZE_NAMES = ['Small', 'Normal', 'Large', 'Extra large'], TOUCH_NORMAL = 1;
const TOUCH_NAMES = { 'walking-pad': 'D-pad', 'run-lock': 'Run lock', lean: 'Lean', fire: 'Fire', aim: 'Aim', 'ads-switch': 'Laser', night: 'Night vision', 'ir-light': 'IR flashlight', 'aim-and-fire': 'Aim and shoot', act: 'Doors and documents', run: 'Run', crouch: 'Crouch', 'reload-inspect': 'Reload', 'touch-menu': 'Menu and weapon' };
const TOUCH_FIXED = new Set(['walking-pad']);      // can be moved, but always keeps its size
function loadTouchLayout() {      // whatever is saved, only what makes sense is used
  const own = {}; try {
    const saved = JSON.parse(localStorage.getItem('touchLayout') || '{}');
    for (const id in TOUCH_NAMES) { const q = saved && saved[id]; if (q && Number.isFinite(q.x) && Number.isFinite(q.y)) own[id] = { x: q.x, y: q.y, s: !TOUCH_FIXED.has(id) && TOUCH_SIZES[q.s] ? q.s : TOUCH_NORMAL }; }
  } catch { /* storage off, or not readable */ } return own;
}

// t: { root, el: the controls by name, spot: where they are now, get(), set(own): places them, unit(): screen pixels per design pixel, show(): makes all of them visible, close() }
function makeTouchEditor(t) {
  const style = document.createElement('style'); style.textContent = `
.customizing #menu{display:none}#touch.editing{background:#0008}#touch.editing .pad{border-color:#fff7}
#touch.editing .chosen,#touch.editing .chosen .pad{border-color:#ffd60a;background:#ffd60a30;color:#ffd60a}#touch.editing #touch-menu.chosen{background:none}#touch.editing .chosen img{filter:brightness(0) invert(82%) sepia(65%) saturate(1400%) hue-rotate(359deg) brightness(1.05)}#touch.editing .chosen #knob{background:#ffd60a}
#touch-edit{position:fixed;z-index:3;top:max(calc(8px*var(--u)),env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:grid;justify-items:center;gap:calc(4px*var(--u));color:#fff;font:var(--label)/1 'Shooter Pixel',ui-monospace,Menlo,Consolas,monospace;font-synthesis:none;-webkit-font-smoothing:antialiased;white-space:nowrap;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:opacity .15s}
#touch-edit.away{opacity:.25;pointer-events:none}#touch-edit div{display:flex;align-items:center;gap:4px}
#touch-edit button{box-sizing:border-box;height:calc(44px*var(--u));min-width:calc(72px*var(--u));padding:0 calc(12px*var(--u));border:2px solid #fff3;background:#0003;color:#fff}#touch-edit button:active{background:#fff4}
#touch-edit #touch-size{gap:calc(12px*var(--u))}#touch-size.off{opacity:.35;pointer-events:none}#touch-size span{width:calc(76px*var(--u))}#touch-size span:first-child{text-align:right}
#touch-size input{--l:linear-gradient(#fff,#fff);grid-column:auto;width:calc(150px*var(--u));height:calc(36px*var(--u));margin:0;background:var(--l) 0 50%/100% 1px no-repeat,var(--l) 12px 50%/1px 16px no-repeat,var(--l) calc(12px + (100% - 24px)/3) 50%/1px 16px no-repeat,var(--l) calc(12px + (100% - 24px)*2/3) 50%/1px 16px no-repeat,var(--l) calc(100% - 12px) 50%/1px 16px no-repeat}
#touch-size input::-webkit-slider-thumb{width:24px;height:24px;background:#ffd60a}#touch-size input::-moz-range-thumb{width:24px;height:24px;background:#ffd60a}`;
  document.head.append(style);
  const bar = document.createElement('div'); bar.id = 'touch-edit'; bar.hidden = true;
  bar.innerHTML = `<div><button type="button">Reset</button><button type="button">Save</button><button type="button">Exit</button></div><div id="touch-size"><span>Size</span><input type="range" min="0" max="3" step="1" aria-label="Size"><span></span></div><p role="status"></p>`;
  document.body.append(bar);
  const [reset, save, exit] = bar.querySelectorAll('button'), row = bar.querySelector('#touch-size'), slider = row.querySelector('input'), sizeName = row.lastElementChild, note = bar.querySelector('p');
  let on = false, chosen = null, drag = null, saved = '', sure = false;
  const copy = () => JSON.parse(JSON.stringify(t.get())), sizeOf = id => (t.get()[id] || { s: TOUCH_NORMAL }).s;
  const tell = text => { note.textContent = text || (!chosen ? 'Tap a control to move or resize it' : TOUCH_FIXED.has(chosen) ? `${TOUCH_NAMES[chosen]}: drag to move` : `${TOUCH_NAMES[chosen]}: drag to move, slide to resize`); };
  function choose(id, text) {
    chosen = id; sure = false; for (const k in TOUCH_NAMES) t.el[k].classList.toggle('chosen', k === id); const fixed = !id || TOUCH_FIXED.has(id);
    row.classList.toggle('off', fixed); slider.disabled = fixed; slider.value = id ? sizeOf(id) : TOUCH_NORMAL; sizeName.textContent = id ? TOUCH_SIZE_NAMES[sizeOf(id)] : ''; tell(text);
  }
  // puts the middle of a control at x, y on the screen, or as close as it fits
  function put(id, x, y, s = sizeOf(id)) {
    const own = copy(), u = t.unit(), was = own[id] || { x: 0, y: 0 }; own[id] = { ...was, s }; t.set(own); const from = t.spot[id], [X, Y] = t.fit(id, x, y);
    own[id] = { x: Math.round((X - from.baseX) / u * 100) / 100, y: Math.round((Y - from.baseY) / u * 100) / 100, s }; t.set(own);
  }
  slider.oninput = () => { if (!chosen) return; const { x, y } = t.spot[chosen]; put(chosen, x, y, +slider.value); sizeName.textContent = TOUCH_SIZE_NAMES[slider.value]; sure = false; tell(); };
  reset.onclick = () => { t.set({}); choose(null, 'Back to the original layout. Tap Save to keep it'); };
  save.onclick = () => {
    const now = JSON.stringify(t.get()); let ok = true; try { if (now === '{}') localStorage.removeItem('touchLayout'); else localStorage.setItem('touchLayout', now); } catch { ok = false; }
    saved = now; choose(null, ok ? 'Saved' : 'Your browser does not allow saving. It stays until you close the game');
  };
  exit.onclick = () => { if (JSON.stringify(t.get()) !== saved && !sure) { choose(null, 'Not saved. Tap Exit again to leave without saving'); sure = true; return; } me.stop(); };
  const me = {
    get on() { return on; }, top: () => (on ? bar.getBoundingClientRect() : null),
    start() { on = true; saved = JSON.stringify(t.get()); document.documentElement.classList.add('customizing'); t.root.classList.add('editing'); t.root.hidden = bar.hidden = false; t.show(); choose(null); t.set(copy()); },
    stop() { if (!on) return; on = false; drag = null; choose(null); document.documentElement.classList.remove('customizing'); t.root.classList.remove('editing'); bar.classList.remove('away'); t.root.hidden = bar.hidden = true; t.set(JSON.parse(saved)); t.close(); },
    down(e) {
      e.preventDefault(); if (drag || e.button > 0) return; const hit = e.target.closest('.pad'), id = hit && (hit.closest('#touch-menu') || hit).id; choose(id || null); if (!id) return;
      const { x, y } = t.spot[id]; drag = { finger: e.pointerId, id, x: x - e.clientX, y: y - e.clientY, fromX: e.clientX, fromY: e.clientY, moving: false }; try { t.root.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    },
    move(e) {
      if (!drag || drag.finger !== e.pointerId) return; e.preventDefault(); if (!drag.moving && Math.hypot(e.clientX - drag.fromX, e.clientY - drag.fromY) < 5) return;      // a tap only chooses it
      drag.moving = true; bar.classList.add('away'); put(drag.id, e.clientX + drag.x, e.clientY + drag.y);
    },
    up(e) { if (drag && drag.finger === e.pointerId) { drag = null; bar.classList.remove('away'); } },
  };
  return me;
}
