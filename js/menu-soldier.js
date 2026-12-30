// The soldier next to the start screen: your own full body (js/operator.js) with the rifle and sight chosen under Loadout, turning slowly, drawn as dots in two greys on black. Only on windows wider than 1280 px; thrown away when the mission starts, because the start screen does not come back.
// turn: seconds for one full turn. down: how far the camera looks down, in degrees. foot: lowest height you see, in metres (0.5 = knee), head: highest (the helmet ends at 1.84; more moves the soldier down). wide: metres that must fit sideways
// greys: the two shades of the dots, dark and light (0.94 = #f0f0f0, lighter than the menu's #d0d0d0, because single dots look darker than a solid button). full: from this brightness on every dot is a light one. light: brightness of the lamps; lower means more black and fewer light dots. contrast: 1 = as lit, higher = darker shadows and lighter highlights; the brightness `keep` stays as it is. glow: strength of the soft light around bright parts, like the glow of the menu text
// middle: the point they turn around lies this far from the body towards the muzzle, or the rifle would not fit
const MODEL = { turn: 144, down: 12, foot: 0.72, head: 2.12, wide: 1.4, middle: 0.32, fps: 30, greys: [0.26, 0.94], full: 0.82, light: 0.55, contrast: 4, keep: 0.28, glow: 0.2 };
// how light each texture is drawn, and how much of its pattern stays visible. The black parts are lighter than in the game, or they would vanish on a black background
const TONES = { ownCamo: [0.44, 0.3], carrier: [0.3, 0.3], glove: [0.5, 0.2], gloveDark: [0.3, 0.2], bootTan: [0.4, 0.2], balaclava: [0.13, 0.1], gunBlack: [0.4, 0.1], gunDark: [0.34, 0.1], gunSteel: [0.5, 0.2], nvLens: [1, 0.6], ownFace: [0.6, 0.8] };

function makeMenuSoldier(canvas, textures) {
  const wideEnough = matchMedia('(min-width:1281px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = false, running = false, made3d = null, last = 0, angle = 0.1;      // starts where the rifle lies across the chest, so you see what you chose
  function build() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
  renderer.debug.checkShaderErrors = false; renderer.setPixelRatio(1); renderer.outputEncoding = THREE.LinearEncoding; renderer.setClearColor(0, 1);
  const tex = ownCamo({ ...textures, ownFace: textures.foeFace2 }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 0.5, 20), made = {};
  // average brightness of a texture, so every texture can be set to the tone in TONES
  const mean = t => { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 16; g.drawImage(t.image, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return Math.max(0.02, s / 256 / 255); };
  // light from the upper left, a weak one from the front, and one from behind that draws the edges
  const material = name => made[name] ??= (() => { const map = tex[name], [tone, pattern] = TONES[name] || [0.4, 0.2], m = new THREE.ShaderMaterial({ vertexColors: true, uniforms: { map: { value: map }, move: { value: map ? map.matrix : new THREE.Matrix3() }, tone: { value: tone }, pattern: { value: map ? pattern : 0 }, mean: { value: map ? mean(map) : 1 } },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      uniform mat3 move; varying vec2 at; varying vec3 n, eye; varying float shade;
      void main() { at = (move * vec3(uv, 1.0)).xy; shade = color.r;
        #include <skinbase_vertex>
        vec3 objectNormal = normal;
        #ifdef USE_SKINNING
          mat4 sm = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix; objectNormal = (sm * vec4(normal, 0.0)).xyz;
        #endif
        vec3 transformed = position;
        #include <skinning_vertex>
        vec4 p = modelViewMatrix * vec4(transformed, 1.0); eye = p.xyz; n = normalMatrix * objectNormal; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D map; uniform float tone, pattern, mean; varying vec2 at; varying vec3 n, eye; varying float shade;
      void main() { vec3 N = normalize(n), E = normalize(-eye); if (!gl_FrontFacing) N = -N;
        float t = dot(texture2D(map, at).rgb, vec3(0.3, 0.59, 0.11)) / mean, key = max(0.0, dot(N, normalize(vec3(-0.55, 0.75, 0.5)))), front = max(0.0, N.z), back = pow(1.0 - max(0.0, dot(N, E)), 3.0) * smoothstep(-0.3, 0.7, dot(N, normalize(vec3(0.8, 0.45, -0.3))));
        float gloss = pow(max(0.0, dot(N, normalize(normalize(vec3(-0.55, 0.75, 0.5)) + E))), 24.0);
        gl_FragColor = vec4(vec3(tone * mix(1.0, t, pattern) * mix(1.0, shade, 0.7) * (0.05 + 1.95 * key * key + 0.35 * key + 0.2 * front) + 0.55 * back + 0.12 * gloss), 1.0); }` }); if (map) map.updateMatrix(); m.name = name; return m; })();
  const turn = new THREE.Group(), body = new THREE.Group(); scene.add(turn); turn.add(body); body.rotation.y = Math.PI;
  const soldier = makeWholeSoldier(body, material), guns = {}; let worn = ''; soldier.fold(1);      // goggles folded up
  { const way = new THREE.Vector3(-0.416, 0, 0.712).normalize(); body.position.addScaledVector(way, -MODEL.middle); }      // way: where the muzzle points
  const plain = o => { if (!o.isMesh || o.material.isShaderMaterial) return; if (o.userData.glass || o.material.transparent) { o.visible = false; return; } const c = o.material.color; o.material = o.geometry.attributes.color ? material(o.material.name) : new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(c ? 0.1 + 0.8 * (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) : 0.2) }); };
  // the rifle and sight chosen under Loadout. Each rifle is built the first time it is chosen, then kept. makeRifle writes down sizes that the rifle in your hands uses too, so they are put back afterwards
  function arm() {
    const want = GEAR.rifle + ' ' + GEAR.sight; if (want === worn) return; worn = want;
    const g = guns[GEAR.rifle] ??= (() => { const sizes = { ...RIFLE }, held = new THREE.Group(); try { return { held, rifle: makeRifle(held, material) }; } finally { Object.assign(RIFLE, sizes); } })();
    g.rifle.setSight(GEAR.sight); soldier.give(g.rifle, g.held); soldier.pose('Rifle ready'); body.traverse(plain);
  }
  // second pass: one brightness per cell of the grid, compared with a fixed pattern
  const small = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), flat = new THREE.Scene(), eye2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), dots = new THREE.ShaderMaterial({ depthTest: false, uniforms: { pic: { value: small.texture }, cell: { value: new THREE.Vector2() }, size: { value: new THREE.Vector2() }, greys: { value: new THREE.Vector2(...MODEL.greys) }, glow: { value: MODEL.glow }, light: { value: MODEL.light }, contrast: { value: MODEL.contrast }, keep: { value: MODEL.keep }, full: { value: MODEL.full } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D pic; uniform vec2 cell, size; uniform vec2 greys; uniform float glow, light, contrast, keep, full;
      float two(vec2 p) { p = mod(floor(p), 2.0); return p.x * 2.0 + p.y * 3.0 - p.x * p.y * 4.0; }      // 0 2 / 3 1
      float four(vec2 p) { return (two(p) * 4.0 + two(p / 2.0) + 0.5) / 16.0; }
      void main() { vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), id = floor(px / cell); float v = texture2D(pic, vec2((id.x + 0.5) * cell.x / size.x, 1.0 - (id.y + 0.5) * cell.y / size.y)).r, on;
        v = clamp(keep * pow(max(v, 0.0) * light / keep, contrast), 0.0, 1.0);
        // between two neighbouring shades the pattern decides which one a dot gets
        float t = four(id); on = v < greys.x ? greys.x * step(t, v / greys.x * 1.02 - 0.03) : mix(greys.x, greys.y, step(t, (v - greys.x) / (full - greys.x)));
        float soft = 0.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec2 w = vec2(cos(a), sin(a)) * cell / size, o = vec2(cos(a + 0.39), sin(a + 0.39)) * cell / size, m = gl_FragCoord.xy / size; soft += min(1.0, texture2D(pic, m + w * 2.0).r) * 0.08 + min(1.0, texture2D(pic, m + o * 4.5).r) * 0.045; }
        gl_FragColor = vec4(vec3(on + soft * glow * (1.0 - on)), 1.0); }` }); flat.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dots));
  // a dot is as high as a line of the TV effect (tvMenu in start-game.html), so the two patterns fit together
  function size() {
    const sharp = devicePixelRatio || 1, W = Math.round(innerWidth * 0.55 * sharp), H = Math.round(innerHeight * sharp), line = Math.max(3, Math.round(innerHeight * sharp / 448));
    renderer.setSize(W, H, false); dots.uniforms.size.value.set(W, H); dots.uniforms.cell.value.set(line, line); small.setSize(Math.round(W / line * 2), Math.round(H / line * 2));
    const tall = Math.max(MODEL.head - MODEL.foot, MODEL.wide * H / W), far = 5, a = MODEL.down * Math.PI / 180; camera.aspect = W / H; camera.fov = 2 * Math.atan(tall / 2 / far) * 180 / Math.PI; const y = MODEL.head - tall / 2; camera.position.set(0, y + Math.sin(a) * far, Math.cos(a) * far); camera.lookAt(0, y, 0); camera.updateProjectionMatrix();
  }
  function draw() { arm(); turn.rotation.y = angle; renderer.setRenderTarget(small); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(flat, eye2); }
  return { size, draw, free() { renderer.dispose(); renderer.forceContextLoss(); } };
  }
  function loop(t) {
    if (!shown || !wideEnough.matches || !made3d) { running = false; return; } requestAnimationFrame(loop); if (t - last < 1000 / MODEL.fps - 4) return;
    if (!calm.matches) angle += Math.max(0, Math.min(0.1, (t - last) / 1000)) * 2 * Math.PI / MODEL.turn; last = t; made3d.draw();
  }
  function start() {
    if (!shown || !wideEnough.matches || made3d === false) return;
    if (!made3d) { try { made3d = build(); } catch (e) { made3d = false; canvas.hidden = true; $('menu').classList.remove('side'); console.warn('The soldier next to the menu could not be drawn', e); return; } }
    made3d.size(); made3d.draw(); canvas.classList.add('ready'); if (!running) { running = true; requestAnimationFrame(loop); }
  }
  addEventListener('resize', start);
  // the eyes come from a picture that has to be loaded first
  const eyes = textures.foeFace2.image;
  return {
    show() { shown = true; (eyes.decode ? eyes.decode() : Promise.resolve()).catch(() => { /* drawn without it */ }).then(start); },
    end() { if (!shown) return; shown = false; if (made3d) made3d.free(); made3d = false; },
    get angle() { return angle; }, set angle(v) { angle = v; },
  };
}
