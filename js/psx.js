// The look of the game: PlayStation 2 models with some PlayStation 1 roughness, by choice: wobble, blocky textures and a dither pattern.
// lines: picture height with the Retro resolution, the same as most PS2 games. text: about how many lines the display (texts and dots) has, at any resolution. fine: how many times finer the picture is than the display, set in main.js. dots: size of the dither dots in picture pixels, so the pattern stays about as large in both resolutions. grid: how coarsely corners snap, lower = more wobble. warp: texture warping, 0 = correct, 1 = as strong as on the PS1. levels: brightness steps per colour, fewer = a stronger dither pattern. wobble, bend: 1 or 0, the Dev settings Wobble and Texture warp switch both off without rebuilding anything.
const PSX = { lines: 448, text: 560, fine: 1, dots: { value: 1 }, grid: [267, 150], warp: 0.55, levels: 22, wobble: { value: 1 }, bend: { value: 1 }, bleak: { value: 0 } };
// The colour treatment of the whole picture. contrast: 0 = flat, 1 = harsh. colour: how much colour is left (red: the same for reds). tint: the cast everything leans towards. haze: the colour of the deepest shadows, 0 to 1.
const GRADE = { contrast: 0.22, colour: 0.68, red: 0.66, tint: [1.03, 0.99, 0.95], haze: [0.012, 0.013, 0.019] };
// The Test look (Dev setting, off by default), after the game Beta Decay: nearly no colour, only red things and fire keep theirs. bleak in PSX: 1 = on. levels, dots: fewer steps and larger dots than usual. keep: how much of their colour the red things and flames have. Its light and fog are BLEAK in js/art.js.
const BLEAK_GRADE = { colour: 0.1, tint: [1.0, 1.0, 0.975], contrast: 0.45, haze: [0.008, 0.008, 0.009], levels: 15, dots: 2, keep: 0.85 };
// The PSX look, built into every material: corners snap to a coarse grid, textures warp a little, colours are cut to a few steps with a dither pattern.
if (window.THREE) {
  const C = THREE.ShaderChunk, f = v => v.toFixed(3), swap = (chunk, a, b) => { if (!C[chunk].includes(a)) console.error('PSX: could not patch ' + chunk); C[chunk] = C[chunk].replace(a, b); };
  const grid = PSX.grid;
  C.project_vertex += `
#if ! defined( NO_SNAP )
  if (wobble > 0.5 && projectionMatrix[3][3] == 0.0 && gl_Position.w > 0.05) {
    gl_Position.xy = floor(gl_Position.xy / gl_Position.w * vec2(${f(grid[0])}, ${f(grid[1])}) + 0.5) / vec2(${f(grid[0])}, ${f(grid[1])}) * gl_Position.w;
#if defined( LAMBERT ) && ! defined( NO_SLIDE )
    // the corner moved on screen, so slide it along its own surface: its depth stays right and nearby surfaces can't swap order
    vec3 ray = vec3(gl_Position.x / gl_Position.w / projectionMatrix[0][0], gl_Position.y / gl_Position.w / projectionMatrix[1][1], -1.0);
    float facing = dot(transformedNormal, ray), far = abs(facing) > 1e-4 ? dot(transformedNormal, mvPosition.xyz) / facing : gl_Position.w;
    far = clamp(far, gl_Position.w * 0.9, gl_Position.w * 1.1);
    gl_Position = vec4(gl_Position.xy / gl_Position.w * far, projectionMatrix[2][2] * -far + projectionMatrix[3][2], far);
#endif
  }
#endif
#if defined( USE_UV ) && ! defined( UVS_VERTEX_ONLY )
  vWarp = vec3(vUv * gl_Position.w, gl_Position.w);
#endif`;
  C.uv_pars_vertex += '\n#if defined( USE_UV ) && ! defined( UVS_VERTEX_ONLY )\nvarying vec3 vWarp;\n#endif';
  C.uv_pars_fragment += '\n#if defined( USE_UV ) && ! defined( UVS_VERTEX_ONLY )\nvarying vec3 vWarp;\nuniform float bend;\n#endif';
  for (const s of Object.values(THREE.ShaderLib)) if (s.vertexShader.includes('#include <project_vertex>')) s.vertexShader = 'uniform float wobble;\n' + s.vertexShader;
  swap('map_fragment', 'texture2D( map, vUv )', `texture2D( map,
#ifdef NO_SNAP
 vUv
#else
 mix( vUv, vWarp.xy / vWarp.z, ${f(PSX.warp)} * bend )
#endif
 )`);
  C.dithering_pars_fragment += '\nuniform float night, dots, bleak;';
  THREE.Material.prototype.onBeforeCompile = function (shader) { shader.uniforms.night = night.level; shader.uniforms.dots = PSX.dots; shader.uniforms.wobble = PSX.wobble; shader.uniforms.bend = PSX.bend; shader.uniforms.bleak = PSX.bleak; };      // shared by all materials, see js/night.js
  C.dithering_fragment = `
  if (night < 0.5) {      // with night vision on, js/night.js does the colours
    vec3 q = gl_FragColor.rgb; float grey = dot(q, vec3(0.3, 0.59, 0.11));
    float red = smoothstep(0.06, 0.2, q.r - max(q.g, q.b) - 1.3 * max(0.0, q.g - q.b));       // blood, berets and rugs stay red
    float steps = ${f(PSX.levels)};
    if (bleak > 0.5) {
      float fire = smoothstep(0.35, 0.6, q.r - q.b) * smoothstep(0.75, 0.95, q.r); steps = ${f(BLEAK_GRADE.levels)};
      q = mix(vec3(grey) * vec3(${BLEAK_GRADE.tint.map(f)}), q, mix(${f(BLEAK_GRADE.colour)}, ${f(BLEAK_GRADE.keep)}, max(red, fire)));
      q = clamp(q, 0.0, 1.0); q = mix(q, q * q * (3.0 - 2.0 * q), ${f(BLEAK_GRADE.contrast)}); q = vec3(${BLEAK_GRADE.haze.map(f)}) + q * (1.0 - vec3(${BLEAK_GRADE.haze.map(f)}));
    } else {
    q = mix(vec3(grey) * vec3(${GRADE.tint.map(f)}), q, mix(${f(GRADE.colour)}, ${f(GRADE.red)}, red));
    q = clamp(q, 0.0, 1.0); q = mix(q, q * q * (3.0 - 2.0 * q), ${f(GRADE.contrast)}); q = vec3(${GRADE.haze.map(f)}) + q * (1.0 - vec3(${GRADE.haze.map(f)}));
    }           // darker shadows, brighter lights
    vec2 d = mod(floor(gl_FragCoord.xy / dots), 4.0); float b;
    vec2 lo = mod(d, 2.0), hi = floor(d / 2.0); b = (mod(lo.x + lo.y, 2.0) * 2.0 + lo.y) * 4.0 + mod(hi.x + hi.y, 2.0) * 2.0 + hi.y;
    gl_FragColor.rgb = floor(clamp(q, 0.0, 1.0) * steps + (b + 0.5) / 16.0) / steps;
  }`;
}
