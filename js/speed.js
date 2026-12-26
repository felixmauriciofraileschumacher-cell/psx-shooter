// Makes the game run faster. The first part is for every device and doesn't change the look; LIGHT is only for phones and tablets.
// LIGHT: sun: size of the sun's shadow picture (2560 on a computer), lamp: the same for each lamp (512), every: the moving sun shadows are redrawn every so many frames (3), far: from this many metres on, people are drawn with fewer triangles, blend: how large the details are that disappear then, in metres.
const LIGHT = TOUCH ? { sun: 1536, lamp: 256, every: 5, far: 7, blend: 0.024 } : null;

// --- lamps: skip a lamp for every spot it can't reach, before looking up its shadow. And work out where a spot is seen from each lamp only when needed, instead of passing 12 positions along with every corner ---
if (window.THREE) {
  const C = THREE.ShaderChunk, swap = (chunk, a, b) => { if (!C[chunk].includes(a)) console.error('Speed: could not patch ' + chunk); C[chunk] = C[chunk].replace(a, b); };
  const part = (chunk, from, to, b) => { const i = C[chunk].indexOf(from), j = C[chunk].indexOf(to, i); if (i < 0 || j < 0) return console.error('Speed: could not patch ' + chunk); C[chunk] = C[chunk].slice(0, i) + b + C[chunk].slice(j); };
  swap('shadowmap_pars_vertex', 'varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];', 'varying vec3 vShadowSpot, vShadowTurn;');
  swap('shadowmap_pars_fragment', 'varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];', 'uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ]; varying vec3 vShadowSpot, vShadowTurn;');
  { const at = C.shadowmap_vertex.indexOf('#if NUM_POINT_LIGHT_SHADOWS > 0\n'), end = C.shadowmap_vertex.indexOf('#pragma unroll_loop_end', at); if (at < 0 || end < 0) console.error('Speed: could not patch shadowmap_vertex'); else C.shadowmap_vertex = C.shadowmap_vertex.slice(0, at) + '#if NUM_POINT_LIGHT_SHADOWS > 0\n vShadowSpot = worldPosition.xyz; vShadowTurn = shadowWorldNormal;' + C.shadowmap_vertex.slice(end + '#pragma unroll_loop_end'.length); }
  swap('lights_fragment_begin', 'getPointLightInfo( pointLight, geometry, directLight );', 'getPointLightInfo( pointLight, geometry, directLight );\n if ( directLight.visible ) {');
  swap('lights_fragment_begin', '( directLight.visible && receiveShadow ) ? getPointShadow(', 'receiveShadow ? getPointShadow(');
  swap('lights_fragment_begin', 'vPointShadowCoord[ i ]', 'pointShadowMatrix[ i ] * vec4( vShadowSpot + vShadowTurn * pointLightShadow.shadowNormalBias, 1.0 )');
  swap('lights_fragment_begin', 'RE_Direct( directLight, geometry, material, reflectedLight );', 'RE_Direct( directLight, geometry, material, reflectedLight ); }');
  if (LIGHT) {      // first a quick look whether the lamp is on (js/unseen.js switches off the ones you can't see) and close enough, then the real work
    swap('lights_fragment_begin', 'pointLight = pointLights[ i ];', 'pointLight = pointLights[ i ]; lampWay = pointLight.position - geometry.position;\n if ( pointLight.color != vec3( 0.0 ) && dot( lampWay, lampWay ) < pointLight.distance * pointLight.distance ) {');
    swap('lights_fragment_begin', 'RE_Direct( directLight, geometry, material, reflectedLight ); }', 'RE_Direct( directLight, geometry, material, reflectedLight ); } }'); swap('lights_fragment_begin', 'PointLight pointLight;', 'PointLight pointLight; vec3 lampWay;');
  }
  if (LIGHT) {      // softer edges of shadows from 4 samples instead of 16 (sun) and 9 (lamps)
    part('shadowmap_pars_fragment', 'shadow = (\n\t\t\t\ttexture2DCompare( shadowMap, uv, shadowCoord.z ) +', '#elif defined( SHADOWMAP_TYPE_VSM )\n\t\t\tshadow', 'shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ), f.y );\n\t\t');
    part('shadowmap_pars_fragment', 'return (\n\t\t\t\ttexture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy', '#else\n\t\t\treturn texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );', 'return ( texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) + texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) + texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) + texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) ) * 0.25;\n\t\t');
  }
}

// --- shadows: things that throw a shadow are drawn for it without their pictures, so many of them fit in one drawing step. These stand-ins only exist while shadows are drawn ---
const SHADOWS = { fixed: [], moving: [], hidden: [], material: null };      // hidden: doors that js/unseen.js leaves out of the picture. Their shadow may still be in view
function shadowOnly(mesh, fixed = false) { mesh.visible = false; mesh.castShadow = true; mesh.receiveShadow = false; SHADOWS[fixed ? 'fixed' : 'moving'].push(mesh); return mesh; }
const shadowMaterial = () => SHADOWS.material ??= new THREE.MeshBasicMaterial({ shadowSide: THREE.DoubleSide });
// one shape out of several. parts: [{ geometry }]. Only what shadows need: corners, and the bones they hang on
function joinShapes(parts, skinned = false) {
  const g = new THREE.BufferGeometry(), index = []; let total = 0; for (const p of parts) { const n = p.geometry.attributes.position.count, own = p.geometry.index; for (let i = 0; i < own.count; i++) index.push(own.getX(i) + total); total += n; }
  for (const [k, n, T] of [['position', 3, Float32Array], ...(skinned ? [['skinWeight', 4, Float32Array], ['skinIndex', 4, Uint16Array]] : [])]) { const all = new T(total * n); let at = 0; for (const p of parts) { all.set(p.geometry.attributes[k].array, at); at += p.geometry.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(all, n)); }
  g.setIndex(index); return g;
}
// The same shape with fewer triangles, for people far away: corners closer together than `size` become one. Front and back sides and different bones stay apart
function coarser(geometry, size) {
  const P = geometry.attributes.position, N = geometry.attributes.normal, B = geometry.attributes.skinIndex, own = geometry.index, first = new Map(), to = new Uint32Array(P.count), index = [];
  for (let i = 0; i < P.count; i++) { const key = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v / size)).join() + (N ? ',' + (N.getX(i) > 0) + (N.getY(i) > 0) + (N.getZ(i) > 0) : '') + (B ? ',' + B.getX(i) : ''); if (!first.has(key)) first.set(key, i); to[i] = first.get(key); }
  for (let i = 0; i < own.count; i += 3) { const a = to[own.getX(i)], b = to[own.getX(i + 1)], c = to[own.getX(i + 2)]; if (a !== b && b !== c && c !== a) index.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.setIndex(index); g.boundingSphere = geometry.boundingSphere; return g;
}
const farShape = geometry => geometry.userData.far ??= coarser(geometry, LIGHT.blend);

// The sun and the buildings never move, so their shadow is drawn once and kept. After that only people, doors and the helicopter are drawn on top of a copy of it.
function makeShadows(renderer, scene, sun) {
  const all = renderer.shadowMap, draw = all.render, size = sun.shadow.mapSize, pic = { value: null }; let kept = null, fresh = true;
  const copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ shadowSide: THREE.DoubleSide })); copy.frustumCulled = false; copy.visible = false; copy.castShadow = true;
  copy.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: { pic }, side: THREE.DoubleSide, vertexShader: 'varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: '#include <packing>\nuniform sampler2D pic; varying vec2 at; void main() { vec4 t = texture2D(pic, at); gl_FragColor = t; gl_FragDepth = min(unpackRGBAToDepth(t), 1.0); }' });
  scene.children.unshift(copy); copy.parent = scene;      // first, so everything else lands on top of it
  const show = (list, on) => { for (const m of list) m.visible = on; };
  all.render = function (lights, s, cam) {
    if (s !== scene) return draw.call(all, lights, s, cam);
    for (const o of SHADOWS.hidden) o.layers.mask = 1; shadows(lights, s, cam); for (const o of SHADOWS.hidden) o.layers.mask = 0;
  };
  function shadows(lights, s, cam) {
    const due = lights.includes(sun) && (sun.shadow.autoUpdate || sun.shadow.needsUpdate), rest = lights.filter(l => l !== sun && (l.shadow.autoUpdate || l.shadow.needsUpdate)); if (!due && !rest.length) return;
    if (rest.length) { show(SHADOWS.fixed, true); show(SHADOWS.moving, true); draw.call(all, rest, s, cam); show(SHADOWS.fixed, false); show(SHADOWS.moving, false); }
    if (!due) return;
    if (fresh) {      // only the buildings
      const others = scene.children.filter(o => o.visible && !o.isLight); show(others, false); show(SHADOWS.fixed, true); const live = sun.shadow.map; kept?.dispose(); sun.shadow.map = null; draw.call(all, [sun], s, cam); kept = sun.shadow.map; sun.shadow.map = live; pic.value = kept.texture; show(SHADOWS.fixed, false); show(others, true); fresh = false; sun.shadow.needsUpdate = true;
    }
    copy.visible = true; show(SHADOWS.moving, true); draw.call(all, [sun], s, cam); copy.visible = false; show(SHADOWS.moving, false);
  }
  if (size.x !== size.y) console.error('Speed: the sun shadow has to be square');
  return { again() { fresh = true; sun.shadow.needsUpdate = true; } };      // after the sun has moved
}

// people far away: fewer triangles. Zooming in counts as coming closer
function farPeople(people, camera, power = 1) {      // power: how much the scope magnifies
  if (!LIGHT) return; const near = LIGHT.far * power * Math.tan(35 * Math.PI / 180) / Math.tan(camera.fov * Math.PI / 360);
  for (const t of people) { const far = Math.hypot(t.x - camera.position.x, t.y + 1 - camera.position.y, t.z - camera.position.z) > near; if (t.body.far === far) continue; t.body.far = far; for (const m of t.body.shapes) m.geometry = far ? farShape(m.userData.full) : m.userData.full; }
}
