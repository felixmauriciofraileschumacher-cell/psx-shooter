// The old TV look of the Retro resolution. The game draws its small picture into the corner of the canvas as usual; draw() copies it and paints it over the whole canvas like a tube TV would show it. The in-game display (js/hud.js) is put in here in the last step, with the sights' dot and ring, the dark corners and the red of a hit, which are page elements in Default.
// soft: sideways blur of the brightness, in game pixels. bleed: the same for the colour, which spreads wider, like through a TV cable. glow: light around bright areas. mask: strength of the red, green and blue stripes, each one screen pixel wide. lines: darkness of the gaps between the horizontal lines, a third weaker in bright areas. The lines are a whole number of screen pixels high (at least 3), so they stay even on every screen. corners: darkening towards the corners. lift: brings the overall brightness back to that without the TV look
const CRT = { soft: 0.85, bleed: 3.2, glow: 0.34, mask: 0.24, lines: 0.45, corners: 0.2, lift: 0.94 };

function makeCrt(renderer) {
  const f = v => v.toFixed(3), linear = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, target = () => new THREE.WebGLRenderTarget(4, 4, linear), wide = target(), glowA = target(), glowB = target(), corner = new THREE.Vector2(0, 0);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), src = { value: new THREE.Vector2() }, res = { value: new THREE.Vector2() }, small = { value: new THREE.Vector2() }, high = { value: 3 }, mark = { value: null }, spot = { value: new THREE.Vector4(0, 0, 1, 0) }, text = { value: null }, area = { value: new THREE.Vector4(0, 0, 1, 1) }, half = { value: new THREE.Vector2(4, 4) }, red = { value: new THREE.Vector2() }, size1 = { value: 1 }, shineA = target(), shineB = target(), pic = { value: null }, mid = target(), sideRes = { value: new THREE.Vector2() }, midRes = { value: new THREE.Vector2(4, 4) }, cell = { value: new THREE.Vector2(1, 3) }; let on = false, place = [0, 0, 1], shown = '', drawn = -1, W = 0, H = 0, OW = 0, OH = 0;
  const step = (uniforms, code) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D a, b, c; uniform vec2 src, res, way; uniform float first;\n' + code })), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); return s; };
  // 1: sideways. As wide as the canvas (half of that on touch devices: it is soft sideways anyway), as high as the game picture
  const side = step({ a: pic, src, res: sideRes }, `void main() {
    float x = gl_FragCoord.x * src.x / res.x, y = gl_FragCoord.y / src.y, m = floor(x) + 0.5, wl = 0.0, wk = 0.0; vec3 l = vec3(0.0), k = vec3(0.0);
    for (int i = -6; i <= 6; i++) { float q = m + float(i), d = q - x, w = exp(-d * d / ${f(2 * CRT.soft ** 2)}), v = exp(-d * d / ${f(2 * CRT.bleed ** 2)}); vec3 t = texture2D(a, vec2(q / src.x, y)).rgb; t *= t; l += t * w; wl += w; k += t * v; wk += v; }
    l /= wl; k /= wk; gl_FragColor = vec4(sqrt(max(k + dot(l - k, vec3(0.299, 0.587, 0.114)), 0.0)), 1.0); }`);
  // 2: a small, very soft copy for the glow, first sideways, then up and down
  const soften = (a, way, first, res = small) => step({ a, res, way: { value: new THREE.Vector2(...way) }, first: { value: first } }, `void main() {
    vec2 p = gl_FragCoord.xy / res; vec3 s = vec3(0.0); float n = 0.0;
    for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.0); vec3 t = texture2D(a, p + way * float(i) / res).rgb; if (first > 0.5) t *= t; s += t * w; n += w; }
    gl_FragColor = vec4(s / n, 1.0); }`), blurA = soften(pic, [1, 0], 1), blurB = soften({ value: glowA.texture }, [0, 1], 0), textA = soften(text, [1, 0], 1, half), textB = soften({ value: shineA.texture }, [0, 1], 0, half);      // text: the same for the display, only when it changes
  // 3: the screen: picture lines, glow, colour stripes, corners. beam: everything that hardly changes within one horizontal line. front: what has to stay sharp
  const uniforms = { a: { value: mid.texture }, b: { value: wide.texture }, c: { value: glowB.texture }, src, res, high, mark, spot, text, shine: { value: shineB.texture }, area, red, soft1: size1, cell, midRes };
  const head = 'uniform float high; uniform sampler2D mark, text, shine; uniform vec4 spot, area; uniform vec2 red, cell, midRes; uniform float soft1; void main() {\n';
  const beam = `float y = p.y * src.y - 0.5, m = floor(y); vec3 s = vec3(0.0), n = vec3(0.0);
    for (int i = 0; i < 2; i++) { float q = m + float(i), d = y - q; vec3 t = texture2D(b, vec2(p.x, (q + 0.5) / src.y)).rgb; t *= t; vec3 r = 0.42 + 0.18 * sqrt(t), w = exp(-d * d / (2.0 * r * r)); s += t * w; n += w; }      // bright lines are thicker
    vec3 q = s / n + texture2D(c, p).rgb * ${f(CRT.glow)};
    // the dark corners and the red of a hit or of dying: the same gradients as #vig and #blood in start-game.html, under the texts
    float far = length(p - 0.5) * 1.41421; q = sqrt(max(q, 0.0)); q = mix(q, vec3(0.031, 0.024, 0.039), 0.6 * clamp((far - 0.55) / 0.6, 0.0, 1.0));
    if (red.y > 0.5) { vec4 d = mix(vec4(0.69, 0.0, 0.0, 0.25), vec4(0.627, 0.0, 0.0, 0.69), clamp(far / 0.45, 0.0, 1.0)); d = mix(d, vec4(0.353, 0.0, 0.0, 0.95), clamp((far - 0.45) / 0.35, 0.0, 1.0)); d = mix(d, vec4(0.165, 0.0, 0.0, 1.0), clamp((far - 0.8) / 0.3, 0.0, 1.0)); q = mix(q, d.rgb, d.a); }
    else q = mix(q, vec3(0.549, 0.063, 0.063), red.x * 0.8 * clamp((far - 0.45) / 0.65, 0.0, 1.0));
    q *= q;`;
  const front = `    { vec2 o = (vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - area.xy) / area.zw, d = vec2(soft1 / area.z, 0.0);      // the texts: a little soft sideways, red to the left and blue to the right, with a glow. area: left, top, width, height of the display
      vec4 l = texture2D(text, o + d), m = texture2D(text, o), r = texture2D(text, o - d), t = m * 0.5 + (l + r) * 0.25; vec3 col = vec3(mix(m.r, l.r, 0.6), m.g, mix(m.b, r.b, 0.6)); col = mix(t.rgb, col, 0.5);
      col = min(col / max(t.a, 0.001), 1.0); q = q * (1.0 - t.a) * (1.0 - t.a) + col * col * 1.45 * t.a + texture2D(shine, o).rgb * 0.7; }
    if (spot.w > 0.0) { vec2 o = (vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) - spot.xy) / (spot.z * spot.w);      // the sight's dot and ring, a little soft sideways. spot: left, top, size of a display pixel, size of the picture
      if (o.x > 0.0 && o.y > 0.0 && o.x < 1.0 && o.y < 1.0) { vec2 d = vec2(0.7 / spot.w, 0.0); vec4 t = texture2D(mark, o) * 0.5 + (texture2D(mark, o + d) + texture2D(mark, o - d)) * 0.25; vec3 col = t.rgb / max(t.a, 0.001); q = mix(q, col * col * 1.4, min(1.0, t.a * t.a * 1.7)); } }
    float gap = 0.5 + 0.5 * cos(6.28319 * mod(floor(gl_FragCoord.y), high) / high); q *= 1.0 - ${f(CRT.lines)} * gap * (1.0 - 0.33 * min(1.0, max(q.r, max(q.g, q.b))));
    float k = mod(floor(gl_FragCoord.x), 3.0); q *= mix(vec3(1.0), vec3(k < 0.5, k > 0.5 && k < 1.5, k > 1.5) * 1.6 + 0.47, ${f(CRT.mask)});
    vec2 e = p - 0.5; q *= ${f(CRT.lift)} * (1.0 - ${f(CRT.corners)} * smoothstep(0.18, 0.5, dot(e, e))); gl_FragColor = vec4(sqrt(clamp(q, 0.0, 1.0)), 1.0); }`;
  // On touch devices beam is worked out once for each horizontal line and every second pixel sideways and then only stretched. 0.86: leaves room for what is brighter than white
  const light = typeof LIGHT !== 'undefined' && LIGHT, lines = light && step(uniforms, head + `vec2 at = gl_FragCoord.xy * cell, p = at / res; ${beam}
    gl_FragColor = vec4(sqrt(q) * 0.86, 1.0); }`);
  const screen = step(uniforms, head + (light ? `vec2 p = gl_FragCoord.xy / res; vec3 q = texture2D(a, gl_FragCoord.xy / cell / midRes).rgb / 0.86; q *= q;\n` : `vec2 p = gl_FragCoord.xy / res; ${beam}\n`) + front);
  return {
    // w, h: the game picture. outW, outH: the canvas. want: false = the canvas is the game picture itself
    // at: left, top and pixel size of the display (js/hud.js) on the canvas
    size(want, w, h, outW, outH, at) {
      on = want; place = at; if (text.value) { text.value.dispose(); text.value = null; } if (pic.value) { pic.value.dispose(); pic.value = null; } if (!on) { for (const t of [wide, glowA, glowB, mid]) t.setSize(4, 4); return; }
      W = w; H = h; OW = outW; OH = outH; src.value.set(W, H); res.value.set(OW, OH); small.value.set(W >> 2, H >> 2); high.value = Math.max(3, Math.round(OH / H)); const half1 = light && OW >= W * 2 ? Math.ceil(OW / 2) : OW; sideRes.value.set(half1, H); wide.setSize(half1, H); if (light) { midRes.value.set(half1, Math.ceil(OH / high.value)); cell.value.set(OW / half1, high.value); mid.setSize(midRes.value.x, midRes.value.y); } glowA.setSize(W >> 2, H >> 2); glowB.setSize(W >> 2, H >> 2);
      const t = pic.value = new THREE.FramebufferTexture(W, H, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; renderer.setViewport(0, 0, W, H);
    },
    // m: the dot and ring of the sight, see mark in js/hud.js
    // hud: js/hud.js. hurt: how red the edges are, 0 to 1. dead: the red of dying
    draw(hud, hurt, dead) {
      if (!on) return; const m = hud.mark, cv = hud.canvas, smooth = c => Object.assign(new THREE.CanvasTexture(c), { flipY: false, premultiplyAlpha: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); red.value.set(hurt, dead ? 1 : 0); const n = m.canvas.width, k = place[2]; spot.value.set(place[0] + (m.x - (n >> 1)) * k, place[1] + (m.y - (n >> 1)) * k, k, m.shown ? n : 0);
      if (!mark.value) { mark.value = smooth(m.canvas); } if (shown !== m.key) { shown = m.key; mark.value.needsUpdate = true; }
      if (!text.value) { text.value = smooth(cv); half.value.set(cv.width >> 1, cv.height >> 1); shineA.setSize(cv.width >> 1, cv.height >> 1); shineB.setSize(cv.width >> 1, cv.height >> 1); area.value.set(place[0], place[1], cv.width * k, cv.height * k); size1.value = 0.6 * k; drawn = -1; } const fresh = drawn !== hud.drawn; if (fresh) { drawn = hud.drawn; text.value.needsUpdate = true; }
      renderer.copyFramebufferToTexture(corner, pic.value);
      const pass = (scene, to) => { renderer.setRenderTarget(to); renderer.render(scene, cam); }; pass(side, wide); pass(blurA, glowA); pass(blurB, glowB); if (fresh) { pass(textA, shineA); pass(textB, shineB); } if (lines) pass(lines, mid);
      renderer.setRenderTarget(null); renderer.setViewport(0, 0, OW, OH); renderer.render(screen, cam); renderer.setViewport(0, 0, W, H);
    },
    prepare() { for (const s of [side, blurA, blurB, textA, textB, lines, screen]) if (s) renderer.compile(s, cam); },
  };
}
