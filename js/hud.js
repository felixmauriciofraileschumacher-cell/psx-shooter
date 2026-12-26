// The in-game display, drawn pixel by pixel at the same resolution as the game: crosshair, red dot of the sight, texts (all one size) and the arrow that shows where a hit came from.
// The letters come from js/letters.js.
const hudScale = h => innerHeight / h * 9 >= 13 ? 1 : 2;      // game pixels per letter pixel, h: picture height
// The list on the left while you play: [key, what it does]. The menu has a longer version in start-game.html.
const KEYBINDS = { title: 'Keybinds. [K] to Hide', row: 15, list: [['W A S D', 'Move'], ['Shift', 'Sprint'], ['C', 'Crouch'], ['Q E', 'Lean'], ['Left click', 'Fire'], ['Right click', 'Aim'], ['R', 'Reload'], ['Hold R', 'Check ammo'], ['1 2', 'Rifle, pistol'], ['Z', 'Semi, auto'], ['H or MMB', 'Laser'], ['N', 'Night vision'], ['G', 'IR flashlight'], ['F', 'Interact'], ['L', 'Restart'], ['Esc', 'Pause']] };
// half: half the width of the compass in letter pixels
const COMPASS = { half: 135, perDegree: 1.5, green: '#4cd07d' };
// The noise icon (icons/noise-a-outline.svg): this action is loud and enemies hear it. # is a pixel
const NOISE = [
  '................#',
  '........#......#.',
  '......###...#.#..',
  '....##..#..#.#...',
  '####....#.#......',
  '#..#....#........',
  '#..#....#...#...#',
  '#..#....#..#.#.#.',
  '#..#....#.#...#..',
  '#..#....#........',
  '####....#.#......',
  '....##..#..#.#...',
  '......###...#.#..',
  '........#......#.',
  '................#',
];
function makeHud() {
  const cv = document.createElement('canvas'); let g = cv.getContext('2d'); cv.id = 'hudpic'; let was = '';
  const width = (t, s) => [...t].reduce((n, c) => n + ((LETTERS[c] || LETTERS['?']).length + 1) * s, -s);
  function text(t, x, y, color, s = 1, shadow = '#000000b0') {      // a one pixel shadow keeps it readable on bright walls
    for (const [d, col] of [[s, shadow], [0, color]]) { g.fillStyle = col; let X = x + d; for (const c of t) { const l = LETTERS[c] || LETTERS['?']; l.forEach((b, i) => { for (let r = 0; r < 11; r++) if (b >> r & 1) g.fillRect(X + i * s, y + d + r * s, s, s); }); X += (l.length + 1) * s; } }
  }
  // the list never changes, so it is drawn once per text size and then copied
  const square = (x, top, box, s, color) => { for (const [d, col] of [[s, '#000000b0'], [0, color]]) { g.fillStyle = col; for (const [a, b, c, e] of [[0, 0, box, s], [0, 22 * s, box, s], [0, s, s, 21 * s], [box - s, s, s, 21 * s]]) g.fillRect(x + a + d, top + b + d, c, e); } };      // the outline of a key, 23 letter pixels high
  const lists = {};
  function keyList(s, kind) {      // kind: 'all', or 'scope' for the SR-25, which has no laser, IR flashlight or full auto
    const id = s + kind; if (lists[id]) return lists[id]; const rows = kind === 'scope' ? KEYBINDS.list.filter(q => q[0] !== 'G' && q[0] !== 'Z').map(q => q[1] === 'Laser' ? [q[0], 'Scope, red dot'] : q) : KEYBINDS.list, c = lists[id] = document.createElement('canvas'), keys = Math.max(...rows.map(q => width(q[0], s))) + 12 * s, back = g;
    c.width = Math.max(width(KEYBINDS.title, s), keys + Math.max(...rows.map(q => width(q[1], s)))) + s; c.height = (KEYBINDS.row * rows.length + 18) * s; g = c.getContext('2d');
    text(KEYBINDS.title, 0, 0, '#e8e8e8', s); rows.forEach(([key, what], i) => { const y = (21 + i * KEYBINDS.row) * s; text(key, 0, y, '#e8e8e8', s); text(what, keys, y, '#e8e8e8', s); }); g = back; return c;
  }
  // The compass at the top: small marks with the directions (no line below them, user's choice), a green dot towards the exit and the distance below it. The dot stops at the end of the compass when the exit is further to the side.
  function compass({ look, exit, far }, cx, top, s) {
    const { half, perDegree, green } = COMPASS, turn = a => Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI, y = top + 14 * s, dot = (x, y, a, b, col) => { for (const [d, c] of [[s, '#000000b0'], [0, col]]) { g.fillStyle = c; g.fillRect(x + d, y + d, a, b); } };
    for (let a = 0; a < 360; a += 15) { const x = Math.round(turn(a * Math.PI / 180 - look) * perDegree); if (Math.abs(x) > half - 2) continue; const name = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[a]; if (name) { if (Math.abs(x) < half - 5) text(name, cx + x * s - Math.floor(width(name, 1) / 2) * s, top, '#e8e8e8', s); } else dot(cx + x * s, y - (a % 45 ? 3 : 6) * s, s, (a % 45 ? 3 : 6) * s, '#e8e8e8'); }
    const x = cx + Math.max(-half, Math.min(half, Math.round(turn(exit - look) * perDegree))) * s, t = Math.round(far) + ' m'; g.fillStyle = '#000000b0'; g.fillRect(x - 3 * s, y - 2 * s, 7 * s, 5 * s); g.fillRect(x - 2 * s, y - 3 * s, 5 * s, 7 * s);
    g.fillStyle = green; g.fillRect(x - 2 * s, y - s, 5 * s, 3 * s); g.fillRect(x - s, y - 2 * s, 3 * s, 5 * s); text(t, x - Math.round(width(t, 1) / 2) * s, y + 8 * s, green, s);
  }
  // the EOTech's ring with a short line on each of its four sides, in whole pixels
  function holo(x, y, r, color) {
    r = Math.max(6, Math.round(r)); const thick = Math.max(1, Math.round(r / 11)), line = Math.max(2, Math.round(r * 0.2)) + 1, out = r + 0.5, inner = out - thick; g.fillStyle = color;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = Math.hypot(a, b); if (q <= out && q > inner) g.fillRect(x + a, y + b, 1, 1); }
    const w = thick | 1, s = w >> 1; for (const [a, b, c, d] of [[-r - line, -s, line, w], [r + 1, -s, line, w], [-s, -r - line, w, line], [-s, r + 1, w, line]]) g.fillRect(x + a, y + b, c, d);
  }
  // With the TV look the sight's dot and ring aren't drawn here but on a small picture of their own, which js/crt.js puts behind the glass of the TV. crisp: as usual, mark: with a glow around it. x, y: its middle on the display
  const MARK = 129, sheet = () => { const c = document.createElement('canvas'); c.width = c.height = MARK; return c; }, crisp = sheet(), mark = { canvas: sheet(), x: 0, y: 0, key: '', shown: false };
  function drawMark(key, color, ring, paint) {
    if (mark.key === key) return; mark.key = key; const back = g; g = crisp.getContext('2d'); g.clearRect(0, 0, MARK, MARK); paint(MARK >> 1); g = back;
    const m = mark.canvas.getContext('2d'); m.clearRect(0, 0, MARK, MARK); m.save(); m.shadowColor = `rgb(${color})`; m.shadowOffsetX = 500; for (const blur of ring ? [12, 12, 5] : [6, 6, 6, 6, 12, 12]) { m.shadowBlur = blur; m.drawImage(crisp, -500, 0); } m.restore(); m.drawImage(crisp, 0, 0);
  }
  // Text uses one game pixel per letter pixel. It only doubles when capitals would be under 13 points high on the screen (small, non-Retina windows).
  return {
    canvas: cv, mark, drawn: 0,      // drawn: goes up whenever the picture changes
    // v: { side: extra distance to the left and right edge in game pixels, ring: radius of the EOTech ring as a share of the picture height, 0 = only the dot, keys: which list of keybinds to show ('all', 'scope') or false, health, hurtBad, count, mode, ammo, prompt: [key, action, and for keys you hold: progress 0 to 1 or null, second line, true: show the noise icon] or null, warn: red text on the right { text, up: top of the gun's picture in pixels from the bottom, or 0 } or null, look: while you look at the magazine [bullets in it, bullets in total, x, y: its top on the picture, 0 to 1] or null, dot: 0 to 1, sight: extra sideways offset or null, night: night vision on (the sight's dot turns green), tv: the sight's dot and ring go to mark instead, way: compass to the exit { look, exit: angles clockwise from north, far: metres } or null, from: angle, hurt: 0 to 1 }
    draw(v) {
      const now = JSON.stringify(v) + cv.width + cv.height; if (now === was) return; was = now; this.drawn++;
      const w = cv.width, h = cv.height, m = Math.round(h / 45) + 1, big = hudScale(h), white = '#e8e8e8', in1 = m + (v.side || 0); g.clearRect(0, 0, w, h);      // in1: distance to the left and right edge, more on phones with rounded corners
      const low = h - m - 9 * big; text(v.health, in1, low, v.hurtBad ? '#ff3b30' : white, big); if (v.count) text(v.count, in1 + width('Health 100', big) + 12 * big, low, white, big);
      const aw = width(v.ammo, big); text(v.ammo, w - in1 - aw, low, white, big); text(v.mode, w - in1 - (v.ammo ? aw + 8 * big : 0) - width(v.mode, big), low, white, big);
      if (v.warn) text(v.warn.text, w - in1 - width(v.warn.text, big), v.warn.up ? h - v.warn.up - 17 * big : low - 16 * big, '#ff3b30', big);      // above the ammo, or above the picture of the gun
      if (v.look) { const [one, two, x, y] = v.look, top = Math.round(y * h) - 38 * big, mid = t => Math.max(m, Math.min(w - m - width(t, big), Math.round(x * w - width(t, big) / 2))); text(one, mid(one), top, white, big); text(two, mid(two), top + 14 * big, '#e8e8e8c0', big, '#0000008a'); }      // the bullets in the magazine and in total, above it
      if (v.keys) { let list = keyList(big, v.keys); if (list.height > h - 6 * m - 18 * big) list = keyList(1, v.keys); g.drawImage(list, m, Math.round((h - list.height) / 2)); }
      if (v.way) compass(v.way, w >> 1, m, big);
      if (v.prompt) {      // the key to press, inside a square like a key on a keyboard, then what it does
        const [key, what, held, place, loud] = v.prompt, icon = loud ? (NOISE[0].length + 8) * big : 0, long = icon + Math.max(width(what, big), place ? width(place, big) : 0), ring = held == null ? 0 : 3 * big, kw = width(key, big), side = Math.max(23 * big, kw + 14 * big), box = side + (side - kw) % (2 * big), gap = 10 * big, x = Math.round((w - box - ring * 2 - gap - long) / 2) + ring, y = Math.round(h * 0.6), top = y - 7 * big;
        square(x, top, box, big, white);
        text(key, x + Math.round((box - kw) / 2 / big) * big, y, white, big); const from = x + box + ring + gap + icon; text(what, from, place ? top : y, white, big); if (place) text(place, from, top + 14 * big, '#e8e8e899', big, '#0000006a');      // two lines, exactly as high as the key
        if (loud) for (const [d, col] of [[big, '#000000b0'], [0, white]]) { g.fillStyle = col; NOISE.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') g.fillRect(from - icon + i * big + d, top + (4 + j) * big + d, big, big); }); }      // before the text, halfway up the key
        if (ring) {      // hold: a second, thicker square around the key. It starts half transparent and fills up clockwise from the top
          const W = Math.round((box + ring * 2) / big), H = 23 + ring * 2 / big, X = x - ring, Y = top - ring, edge = [];
          for (let k = 0; k < 2; k++) { for (let i = k; i < W - k; i++) edge.push([i, k], [i, H - 1 - k]); for (let i = k + 1; i < H - 1 - k; i++) edge.push([k, i], [W - 1 - k, i]); }      // two pixels thick, one empty pixel away from the key
          const full = ([a, b]) => { const q = Math.atan2(a - (W - 1) / 2, (H - 1) / 2 - b) / (Math.PI * 2); return (q < 0 ? q + 1 : q) < held; };
          for (const [d, dark] of [[big, 1], [0, 0]]) for (const q of edge) { const on = full(q); g.fillStyle = dark ? (on ? '#000000b0' : '#00000058') : on ? white : '#e8e8e880'; g.fillRect(X + q[0] * big + d, Y + q[1] * big + d, big, big); }
        }
      }
      if (v.hint) {      // a tip at the bottom in the middle: text, a key inside a square, text
        const [before, key, after, seen] = v.hint, kw = width(key, big), side = Math.max(23 * big, kw + 14 * big), box = side + (side - kw) % (2 * big), gap = 10 * big, bw = width(before, big), x = Math.round((w - bw - box - width(after, big) - gap * 2) / 2), top = h - m - 23 * big, y = top + 7 * big; g.globalAlpha = seen;
        text(before, x, y, white, big); square(x + bw + gap, top, box, big, white); text(key, x + bw + gap + Math.round((box - kw) / 2 / big) * big, y, white, big); text(after, x + bw + gap * 2 + box, y, white, big); g.globalAlpha = 1;
      }
      const cx = w >> 1, cy = h >> 1, sx = cx, sy = cy;      // the picture always has a middle pixel
      // one round dot for the crosshair and the rifle's sight; both are three game pixels wide
      const spot = (x0, color, strength, y0 = sy) => { const px = (x, y, a) => { g.fillStyle = `rgba(${color},${(a * strength).toFixed(2)})`; g.fillRect(x0 + x, y0 + y, 1, 1); }; px(0, 0, 1); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x, y, 0.95); for (const x of [-1, 1]) for (const y of [-1, 1]) px(x, y, 0.3); };
      if (v.dot > 0) spot(sx, '255,255,255', v.dot); mark.shown = v.tv && v.sight !== null;
      if (v.sight !== null) {
        const color = v.night || v.green ? '0,255,30' : '255,42,24', x = sx + Math.round(v.sight * h), paint = (x, y) => { spot(x, color, 1, y); if (v.ring) holo(x, y, v.ring * h, `rgba(${color},0.5)`); };
        if (v.tv) { mark.x = x; mark.y = sy; drawMark(`${color} ${v.ring * h}`, color, v.ring, c => paint(c, c)); } else paint(x, sy);
      }
      if (v.hurt > 0) { const R = h * 0.145, W = h * 0.038, H = h * 0.013; g.save(); g.translate(cx + 0.5, cy + 0.5); g.rotate(v.from); g.fillStyle = `rgba(232,232,232,${v.hurt.toFixed(2)})`; g.beginPath(); g.moveTo(0, -R); g.lineTo(W, -R + H); g.lineTo(0, -R + H * 0.6); g.lineTo(-W, -R + H); g.fill(); g.restore(); }
    },
  };
}
