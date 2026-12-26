// Night vision (N key). The game is first drawn to a hidden picture. A second step brightens it, turns it green and adds noise.
// gain: how strongly dark areas are lifted; bright areas are held back, so lit rooms don't burn out. white: the light level that shows as full brightness, lower = brighter picture. green: colours from dark to bright. noise: grain strength. sparkle: single bright specks. glow: halo around bright lights. edge: the dark rim of the goggles. a circle, bigger than the screen. size: 1 = it just reaches the corners, smaller = more rim. blur: softness of its edge, 0 = razor sharp, dark: 1 = black.
// fog: haze colour while it is on. swap: seconds for the goggles to slide over the picture. warm: seconds until the tube settles after switching on.
const NIGHT = { gain: 160, white: 0.6, green: [[0.012, 0.04, 0.018], [0.06, 0.42, 0.13], [0.62, 1, 0.56]], noise: 0.17, sparkle: 0.35, glow: 1.1, edge: { size: 0.82, blur: 0.12, dark: 0.96 }, fog: 0x070706, swap: 0.26, warm: 0.7 };
// The infrared flashlight in the laser module of the rifle and of the pistol. G switches it on or off, but you only see it through night vision.
// power: brightness on [near, far] surfaces, so walls close by don't burn out. reach: metres, angle: half the width of the cone in degrees, soft: how soft the edge is (0 to 1).
const IR = { power: [0.14, 1.6], reach: 26, angle: 24, soft: 0.85 };
const night = { on: false, shown: false, t: 9, level: { value: 0 } };      // on: wanted, shown: what the picture shows now (it changes behind the goggles), t: seconds since the key press
function toggleNight(want = !night.on) { if (want === night.on) return; night.on = want; night.t = 0; }
function resetNight() { night.on = night.shown = false; night.t = 9; night.level.value = 0; }

function makeNight(renderer, scene) {
  const f = v => v.toFixed(3), v3 = a => `vec3(${a.map(f)})`, dayFog = scene.fog.color.clone(), darkFog = new THREE.Color(NIGHT.fog);
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), size = new THREE.Vector2(), four = new THREE.Vector4();      // the size of the game picture, which can be smaller than the canvas (js/crt.js)
 
  const uniforms = { pic: { value: target.texture }, res: { value: new THREE.Vector2(4, 4) }, night: night.level, time: { value: 0 }, boost: { value: 1 }, cover: { value: 0 }, fine: { value: 1 }, dots: PSX.dots };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `
    uniform sampler2D pic; uniform vec2 res; uniform float night, time, boost, cover, fine, dots;
    float light(vec2 p) { return dot(max(texture2D(pic, p / res).rgb, 0.0), vec3(0.36, 0.5, 0.14)); }
    float dice(vec2 p, float t) { vec3 q = fract(vec3(p.xyx) * 0.1031 + t * 0.137); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec2 p = gl_FragCoord.xy, c = (p / res - 0.5) * vec2(res.x / res.y, 1.0); vec3 q = texture2D(pic, p / res).rgb;
      if (night > 0.5) {
        float halo = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, r = (1.0 + float(i)) * res.y / 230.0; halo += max(0.0, light(clamp(p + vec2(cos(a), sin(a)) * r, vec2(0.5), res - 0.5)) - 0.5) * (1.0 - float(i) / 18.0); }
        float l = log(1.0 + (light(p) + halo / 8.0 * ${f(NIGHT.glow)}) * ${f(NIGHT.gain)} * boost) / log(1.0 + ${f(NIGHT.gain * NIGHT.white)}) * (0.75 + 0.25 * boost), tick = floor(time * 24.0); vec2 g = floor(p / fine);
        float grain = dice(g, tick) + dice(g + 71.3, tick + 0.5) - 1.0; l += grain * ${f(NIGHT.noise)} * (1.0 - 0.6 * l) + ${f(NIGHT.sparkle)} * step(0.9985, dice(g + 19.7, tick + 0.25));      // dark areas are noisier. The grains keep their size at any resolution
        l = clamp(l, 0.0, 1.0);
        q = l < 0.55 ? mix(${v3(NIGHT.green[0])}, ${v3(NIGHT.green[1])}, l / 0.55) : mix(${v3(NIGHT.green[1])}, ${v3(NIGHT.green[2])}, (l - 0.55) / 0.45);
        q *= 1.0 - ${f(NIGHT.edge.dark)} * smoothstep(1.0 - ${f(NIGHT.edge.blur)}, 1.0 + ${f(NIGHT.edge.blur)}, length(p - res * 0.5) / (length(res) * 0.5 * ${f(NIGHT.edge.size)}));      // the rim of the goggles
        vec2 d = mod(floor(p / dots), 4.0), lo = mod(d, 2.0), hi = floor(d / 2.0); float b = (mod(lo.x + lo.y, 2.0) * 2.0 + lo.y) * 4.0 + mod(hi.x + hi.y, 2.0) * 2.0 + hi.y;
        q = floor(q * ${f(PSX.levels)} + (b + 0.5) / 16.0) / ${f(PSX.levels)};      // the same dither pattern as the normal picture
      }
      float y = p.y / res.y + 0.06 * c.x * c.x; q *= 1.0 - smoothstep(-0.12, 0.0, y - 1.12 + cover * 1.3);      // the goggles slide down from the top, and up again
      gl_FragColor = vec4(q, 1.0);
    }` })); quad.frustumCulled = false;
  const post = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); post.add(quad);
  return {
    update(dt) {
      night.t += dt; const half = NIGHT.swap / 2; if (night.shown !== night.on && night.t >= half) night.shown = night.on;
      uniforms.cover.value = night.t < half ? night.t / half : Math.max(0, 2 - night.t / half); const warm = Math.max(0, 1 - (night.t - half) / NIGHT.warm); uniforms.boost.value = 1 + 1.6 * warm * warm;      // too bright at first, like a tube starting up
      night.level.value = night.shown ? 1 : 0; uniforms.time.value = (uniforms.time.value + dt) % 60; scene.fog.color.copy(night.shown ? darkFog : dayFog); scene.background.copy(scene.fog.color);
    },
    draw(paint) {      // paint draws the level and the gun
      if (!night.shown && night.t > NIGHT.swap) return paint();
      uniforms.fine.value = PSX.fine; renderer.getCurrentViewport(four); size.set(four.z, four.w); if (target.width !== size.x || target.height !== size.y) { target.setSize(size.x, size.y); uniforms.res.value.copy(size); }
      renderer.setRenderTarget(target); renderer.clear(); paint(); renderer.setRenderTarget(null); renderer.render(post, flat);
    },
    setHaze(colour) { dayFog.copy(colour); },      // the haze without goggles, after changing the time of day
    prepare() { renderer.compile(post, flat); },
  };
}
