// The neon city: the map of the tour, and what lies around an arena in the flight before a match.
// It has a scene of its own and few draw calls. The markers and texts belong to the ui, spots says where they stand.
import * as THREE from 'three';
import { ARENAS, ARENA_IDS, TINT } from '../shared/arenas.js';
import { clamp, linear } from './geo.js';
import { CELL, PLACES, RAIL, RIVER, SITE, boards, hop, houses } from './city-plan.js';
import { buildBlades, buildHeli, buildLandmark, buildWagon } from './city-props.js';
import { CLOUDS, puffs, rain } from './effects.js';
import { outside } from './flight.js';
import { adverts, traffic } from './city-life.js';
import { createShows } from './city-show.js';
import { sign } from './tools.js';

const HAZE = '#25134a', CARS = 7, HOP = 1.5, TRAIN_OUT = 3.2; // colour of the distance, wagons, seconds of a flight on the map, second of the flight when the train leaves Linie 0
const HOVER = { dach: 7.1, kuehl: 4.6, linie: 4.4, schmelze: 6.3, kanal: 9.2 }, MARK = 2.6, AIR = 1.12, SIGN = { side: 34, up: 28, down: 44 }; // height of the helicopter above an arena. The marker stands in front of it
const v3 = (hex) => { const c = linear(hex); return new THREE.Vector3(c.r, c.g, c.b); }, f = (n) => n.toFixed(4), col = (hex) => { const c = linear(hex); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; };

const LIGHT = `uniform vec2 uFog; uniform vec3 uAt[5], uTint[5]; uniform float time, mist;
  // light that hangs in the damp air: how much of the glow of every arena lies between the eye and this point
  vec3 halo(vec3 p) { vec3 d = p - cameraPosition, sum = vec3(0.); float L = length(d); d /= L; for (int i = 0; i < 5; i++) { vec3 q = cameraPosition - vec3(uAt[i].x, 1.6, uAt[i].y); float b = dot(d, q), s = 1. / sqrt(dot(q, q) - b * b + 1.6); sum += uTint[i] * uAt[i].z * s * (atan((L + b) * s) - atan(b * s)); } return sum; }
  vec3 fogged(vec3 c, vec3 p) {
    float d = distance(p, cameraPosition), low = exp(-max(p.y, 0.) * .3); vec3 haze = ${col(HAZE)} * (1. + mist * (low * 1.1 - .25)) + ${col('#ff2e7e')} * mist * low * .05;
    c = mix(c, haze, max(.94 * smoothstep(uFog.x, uFog.y, d), mist * low * .5 * smoothstep(5., 38., d))); return mist > 0. ? c + halo(p) * mist * .055 : c;
  }
  vec3 district(vec3 p) { vec3 l = vec3(0.); for (int i = 0; i < 5; i++) { vec2 d = p.xz - uAt[i].xy; l += uTint[i] * uAt[i].z * exp(-dot(d, d) * .045); } return l * exp(-max(p.y, 0.) * .55) * (1. - .45 * mist); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;
const OUT = 'gl_FragColor = vec4(max(c, 0.), 1.);\n#include <encodings_fragment>';
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

export function createCity(calm) {
  const scene = new THREE.Scene(), common = { time: { value: 0 }, mist: { value: 0 }, uFog: { value: new THREE.Vector2(30, 80) }, uAt: { value: ARENA_IDS.map((id) => new THREE.Vector3(...PLACES[id], 1)) }, uTint: { value: ARENA_IDS.map((id) => v3(TINT[id])) } };
  const shade = (vertexShader, fragmentShader, uniforms = {}, more = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: LIGHT + fragmentShader, uniforms: { ...common, ...uniforms }, extensions: { derivatives: true }, ...more });
  const add = (geometry, material, order = 0, root = scene) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), path = [], next = [];

  const sky = add(new THREE.SphereGeometry(118, 32, 20), shade('varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `uniform sampler2D clouds; varying vec3 v; void main() { vec3 d = normalize(v); float h = d.y; vec3 c = mix(${col(HAZE)}, ${col('#07061a')}, smoothstep(0., .5, h)); c += ${col('#ff2e7e')} * .16 * exp(-abs(h) * 16.) + ${col('#ff8a4a')} * .06 * exp(-abs(h) * 5.);
      vec3 m = normalize(vec3(-.52, .27, .76)); float moon = dot(d, m), disc = smoothstep(.9925, .9932, moon); vec2 q = d.xz / (max(h, 0.) + .16);
      float w = texture2D(clouds, q * .11 + time * .0012).r * .65 + texture2D(clouds, q * .31 - time * .002).g * .35, cloud = smoothstep(.42, .72, w) * smoothstep(.0, .12, h);
      c += disc * vec3(.13, .15, .22) * (.1 + 1.5 * texture2D(clouds, d.xy * 3.).r) * (1. - cloud * .85) + vec3(.07, .09, .2) * pow(max(moon, 0.), 60.);
      c = mix(c, ${col('#2a1548')} * (.55 + .6 * exp(-h * 5.)) + vec3(.3, .34, .55) * pow(max(moon, 0.), 26.) * (1. - w), cloud * .72); ${OUT} }`, { clouds: CLOUDS() }, { side: THREE.BackSide, depthWrite: false }), -9);

  // streets with traffic and the river, the same line as riverX()
  const mirror = { glass: { value: null }, view: { value: new THREE.Matrix4() }, wet: { value: 0 }, clouds: CLOUDS() }, ground = add(new THREE.PlaneGeometry(190, 190).rotateX(-Math.PI / 2).translate(0, 0, -15), shade('varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform sampler2D glass, clouds; uniform mat4 view; uniform float wet; varying vec3 v;
    float lane(float d, float w) { float px = fwidth(d); return smoothstep(w + px, w - px, abs(d)); }
    vec3 cars(float side, float along, float line) { // white ones come, red ones go
      float s = side > 0. ? 1. : -1., x = along * .55 + s * time * .28 + hash(vec2(line, s)) * 9., k = floor(x), on = step(.45, hash(vec2(k, line * 3. + s)));
      return (s > 0. ? vec3(1., .85, .6) : vec3(1., .05, .08)) * on * smoothstep(.1, .0, abs(fract(x) - .5)) * lane(abs(side) - .1, .045);
    }
    void main() {
      vec2 p = v.xz, g = (fract(p / ${f(CELL)} + .5) - .5) * ${f(CELL)}, id = floor(p / ${f(CELL)} + .5); float far = 1.; for (int i = 0; i < 5; i++) far = min(far, smoothstep(${f(SITE - 0.5)}, ${f(SITE)}, distance(p, uAt[i].xy)));
      vec3 c = vec3(.006, .006, .016); c += ${col('#6a4cff')} * .1 * max(lane(g.x, .17), lane(g.y, .17)) * far;
      vec2 big = step(vec2(3.5), mod(id + 40., 4.) + .5); // every fourth street is a wide one
      c += far * (big.x * (cars(g.x, p.y, id.x) + ${col('#ffab2e')} * .12 * lane(g.x, .24)) + big.y * (cars(g.y, p.x, id.y + 50.) + ${col('#ffab2e')} * .12 * lane(g.y, .24)));
      float r = p.x - 4. * cos((p.y - 14.) * .4274), slope = 1. / sqrt(1. + pow(1.71 * sin((p.y - 14.) * .4274), 2.)), d = abs(r * slope);
      float w = sin(p.x * 5. + time * .5 + sin(p.y * 3.)) * .5 + .5, wet = step(d, ${f(RIVER)}); vec3 water = vec3(.004, .008, .03) + ${col('#8b5cff')} * .16 * pow(w, 3.) * (sin(p.y * 9. - time * .8 + sin(p.x * 4.) * 2.) * .5 + .5);
      c = mix(c, water, wet); c += ${col('#2ff5d8')} * (lane(d - ${f(RIVER)}, .035) + .12 * exp(-abs(d - ${f(RIVER)}) * 9.));
      float site = 0.; vec3 tone = vec3(0.); for (int i = 0; i < 5; i++) { float q = distance(p, uAt[i].xy); tone += uTint[i] * (.15 + .85 * uAt[i].z) * (lane(q - ${f(SITE - 0.35)}, .05) + .35 * lane(q - ${f(SITE - 0.6)}, .02)); }
      c += tone * .8 + district(vec3(p.x, 0., p.y)) * .13;
      if (wet > 0.) { // rain on the streets: the city stands in them upside down, drawn out into streaks
        vec3 eye = normalize(cameraPosition - v); vec4 at = view * vec4(v, 1.); vec2 uv = at.xy / at.w; float n = texture2D(clouds, p * .13).r, fine = texture2D(clouds, p * .9 + time * .02).g - .5, water = step(d, ${f(RIVER)}), pool = max(smoothstep(.38, .62, n), water);
        uv.x += fine * mix(.02, .006, pool); vec3 sum = vec3(0.); float all = 0.; for (int i = 0; i < 7; i++) { float k = float(i) / 6., g = 1. - k * .75; sum += pow(texture2D(glass, uv + vec2(0., (k - .25) * mix(.085, .018, pool))).rgb, vec3(2.2)) * g; all += g; }
        c = c * mix(1., .6, pool) + sum / all * wet * mix(.3, .85, pool) * (.35 + .65 * pow(1. - max(eye.y, 0.), 2.));
      }
      c = fogged(c, v); ${OUT}
    }`, mirror));

  // houses: the shader draws the windows, so all of them are one draw call
  const plan = houses(), box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); box.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(plan.map((h) => h[5])), 1));
  const town = new THREE.InstancedMesh(box, shade(`attribute float seed; varying vec3 v, n, l, s; varying float q; void main() { q = seed; l = position; n = normal; s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vec4 p = instanceMatrix * vec4(position, 1.); v = p.xyz; gl_Position = projectionMatrix * modelViewMatrix * p; }`, `varying vec3 v, n, l, s; varying float q;
    vec3 tint(float h) { return h < .4 ? ${col('#ffc46a')} : h < .62 ? ${col('#6fd2ff')} : h < .8 ? ${col('#ff5fae')} : ${col('#9a7bff')}; }
    void main() {
      vec3 eye = normalize(v - cameraPosition), c = vec3(.018, .017, .045) * (1. + .8 * max(n.z, 0.) + .4 * abs(n.x)), glare = tint(fract(q * 7.7)); vec2 e = (.5 - abs(l.xz)) * s.xz;
      if (n.y > .5) { c = vec3(.012, .012, .03); float px = fwidth(e.x) + fwidth(e.y), edge = min(e.x, e.y); c += glare * step(.86, q) * smoothstep(.035 + px, .035, edge) * .9; }
      else {
        vec2 w = vec2(abs(n.x) > .5 ? v.z : v.x, v.y), cell = vec2(.15, .19), id = floor(w / cell), at = fract(w / cell), px = fwidth(w / cell); float side = floor(q * 91.) + n.x * 3. + n.z * 7.;
        float h = hash(id + side), lit = step(.62 + q * .2, h), pane = smoothstep(.18, .26, at.x) * smoothstep(.86, .78, at.x) * smoothstep(.25, .33, at.y) * smoothstep(.8, .72, at.y);
        float soft = smoothstep(.3, .9, max(px.x, px.y)); c += mix(tint(hash(id * 1.7 + side)) * lit * pane * (.35 + h * .4), glare * .055, soft) * step(.12, v.y);
        float mid = abs(n.x) > .5 ? l.z : l.x; c += glare * step(q, .16) * smoothstep(.06, .04, abs(mid)) * step(.25, l.y) * 1.1; // a tube of light
        // dark glass: the sky and the light of the moon lie in it, most of all at a flat angle
        vec3 r = reflect(eye, n); float rim = pow(1. - abs(dot(eye, n)), 4.); c += (mix(${col(HAZE)} * 1.5, vec3(.02, .025, .07), smoothstep(-.1, .6, r.y)) * (.12 + rim * .8) + vec3(.4, .5, .85) * pow(max(dot(r, normalize(vec3(-.52, .27, .76))), 0.), 14.) * .55) * (.6 + .4 * hash(id + 7.)) * (.3 + mist * .7);
        c *= mix(1., mix(.4, 1., smoothstep(0., .7, v.y)), mist); // little light reaches the narrow streets
      }
      c += district(v) * (.05 + .12 * max(n.y, 0.)) + ${col('#ff2e7e')} * .03 * exp(-v.y * 2.); c = fogged(c, v); ${OUT}
    }`), plan.length); town.frustumCulled = false; scene.add(town);
  plan.forEach(([x, z, w, h, d, , foot], i) => town.setMatrixAt(i, M.compose(P.set(x, foot, z), Q.identity(), S.set(w, h, d))));

  // everything with colours of its own. on: 0 = closed, grey and dark
  const SOLID = [`attribute vec3 color; varying vec3 v, n, k; void main() { vec4 p = vec4(position, 1.); vec3 m = normal;
      #ifdef USE_INSTANCING
      p = instanceMatrix * p; m = mat3(instanceMatrix) * m;
      #endif
      p = modelMatrix * p; k = color; v = p.xyz; n = normalize(mat3(modelMatrix) * m); gl_Position = projectionMatrix * viewMatrix * p; }`, `uniform float on; varying vec3 v, n, k; void main() {
      bool lamp = k.r > 1. && k.g > 1. && k.b > 1.; vec3 m = normalize(n) * (gl_FrontFacing ? 1. : -1.), c;
      if (lamp) c = (k - 1.) * (.1 + .9 * on); else { c = mix(vec3(dot(k, vec3(.3, .55, .15))) * .5, k, .3 + .7 * on) * (vec3(.42, .4, .75) * (.55 + .45 * m.y) + vec3(.9, .85, 1.) * max(dot(m, vec3(-.45, .6, .66)), 0.)); c += k * district(v) * .22; }
      c = fogged(c, v); ${OUT} }`];
  const solid = (on = 1) => shade(...SOLID, { on: { value: on } }, { side: THREE.DoubleSide });
  const marks = ARENA_IDS.map((id) => { const m = add(buildLandmark(id, TINT[id]), solid()); m.position.set(PLACES[id][0], 0, PLACES[id][1]); return m; });
  const plates = [['dach', 'DACH 44', 0, 4.25, 1.31, 1.9], ['kuehl', 'KÜHL 9', -1, 2.25, 0.86, 1.9], ['linie', 'LINIE 0', 0, 1.55, 2.72, 1.5], ['schmelze', 'SCHMELZE', 0.2, 1.42, 1.72, 1.7], ['kanal', 'KANAL X', 0, 1.22, 1.13, 1.7]].map(([id, text, x, y, z, w]) => {
    const g = new THREE.PlaneGeometry(w, w * 0.375), m = add(g, new THREE.MeshBasicMaterial({ map: sign(text, TINT[id]), fog: false })); m.position.set(PLACES[id][0] + x, y, PLACES[id][1] + z); return m;
  });

  const shows = createShows(scene, shade, OUT, marks.map((m) => m.material));
  const ads = adverts(boards(), shade, OUT), sky2 = traffic(shade, OUT); scene.add(ads, sky2);
  const drops = rain(scene, 460, { high: 13, speed: 15, long: 0.42, alpha: 0.2, color: '#b9b4ff' });

  // the line and its train
  const rail = solid(), track = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: linear('#15172a') }), 34); track.frustumCulled = false; scene.add(track);
  for (let i = 0; i < 33; i++) track.setMatrixAt(i, M.compose(P.set(-32 + i * 2, 0.27, RAIL), Q.identity(), S.set(0.22, 0.54, 0.4))); track.setMatrixAt(33, M.compose(P.set(0, 0.57, RAIL), Q.identity(), S.set(70, 0.08, 0.62)));
  const wagon = buildWagon(), wagons = new THREE.InstancedMesh(wagon, rail, CARS); wagons.frustumCulled = false; scene.add(wagons);

  // the route from arena to arena: a band of light in the air
  const legs = ARENA_IDS.slice(1).map((id, i) => {
    const pts = Array.from({ length: 21 }, (_, k) => { hop(PLACES[ARENA_IDS[i]], PLACES[id], k / 20, path); return new THREE.Vector3(path[0], 0.6 + path[1] * 1.6, path[2]); });
    const m = shade('varying vec2 u; varying vec3 v; void main() { u = uv; v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform float state; varying vec2 u; varying vec3 v; void main() {
      float dash = smoothstep(.0, .06, fract(u.x * 13. - time * .5 * step(.5, state))) * smoothstep(.66, .6, fract(u.x * 13. - time * .5 * step(.5, state))); if (dash < .5) discard;
      vec3 c = state > .5 ? ${col('#c6ff2e')} * 1.1 : vec3(.2, .16, .42); c = fogged(c, v); ${OUT} }`, { state: { value: 0 } });
    return add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.085, 6), m);
  });

  // the chosen arena: a ring on the ground and a pillar of light
  const beamOf = (value) => ({ tone: { value }, power: { value: 1 } });
  const pick = beamOf(new THREE.Vector3(1, 1, 1)), pillar = add(new THREE.CylinderGeometry(SITE - 0.35, SITE - 0.35, 7, 40, 1, true).translate(0, 3.5, 0), shade('varying float h; void main() { h = position.y / 7.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 tone; uniform float power; varying float h; void main() { gl_FragColor = vec4(tone * power * pow(1. - h, 3.) * .5, 1.); }', pick, ADD), 4);
  const hoop = add(new THREE.RingGeometry(SITE - 0.62, SITE - 0.3, 48).rotateX(-Math.PI / 2).translate(0, 0.05, 0), shade('varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 tone; uniform float power; varying vec3 v; void main() { float a = fract(atan(v.z, v.x) / 6.2832 * 18. + time * .25); gl_FragColor = vec4(tone * power * 1.4 * step(.3, a), 1.); }', pick, ADD), 4);

  // smoke of the smelter, cold mist, and lamps of the studio that search the sky
  const fumes = puffs(scene, 34, (i, r) => { const [sx, sz] = PLACES.schmelze, [kx, kz] = PLACES.kuehl, pipe = [[-2.3, 5.4, -1.4], [-1.4, 4.5, -1.9], [2.5, 4.9, -1.3]][i % 3]; return i < 22 ? { at: [sx + pipe[0], pipe[1], sz + pipe[2]], go: [0.35, 0.5 + r() * 0.3, -0.1], life: 4 + r() * 2, from: 0.35, to: 1.7, color: i % 4 ? '#3a2436' : '#8a3a20', alpha: 0.42 } : { at: [kx + (i % 2 ? 1.3 : 2), 3.6, kz + (i % 2 ? -0.7 : 0.6)], go: [0.2, 0.35, 0.1], life: 3 + r() * 2, from: 0.4, to: 1.4, color: '#a9d4ea', alpha: 0.3 }; });
  const RED = v3('#ff8a9c'), cone = new THREE.CylinderGeometry(0.75, 0.05, 11, 14, 1, true).translate(0, 5.5, 0), search = [0, 1, 2].map(() => { const m = add(cone, shade('varying float h; void main() { h = position.y / 11.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 tone; uniform float power; varying float h; void main() { gl_FragColor = vec4(tone * power * (1. - h) * .16, 1.); }', beamOf(RED.clone()), ADD), 5); m.position.set(PLACES.kanal[0], 0.9, PLACES.kanal[1]); return m; });

  const twin = new THREE.PerspectiveCamera(), EYE = new THREE.Vector3(), AIM = new THREE.Vector3(), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); let pool = null;
  let heli = null, blades = [], paint = ''; const lamp = add(new THREE.CylinderGeometry(0.06, 0.9, 1, 14, 1, true).translate(0, -0.5, 0), shade('varying float h; void main() { h = -position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'uniform vec3 tone; uniform float power; varying float h; void main() { gl_FragColor = vec4(tone * power * (1. - h * .8) * .22, 1.); }', beamOf(v3('#dff2ff')), ADD), 5);
  let clock = 0, W = 390, H = 844, box2 = { top: 150, bottom: 500, left: 0, right: 390 }, chosen = 0, open = [1, 0, 0, 0, 0], age = 9, from = null, to = PLACES.dach, up = [HOVER.dach, HOVER.dach], turn = Math.PI, fits = '', pitch = 0.82; // pitch: angle of the camera above the map
  const rest = { x: 0, z: 0, d: 40 }, spots = ARENA_IDS.map((id) => ({ id, x: 0, y: 0 }));
  const here = () => { const t = from ? clamp(age / HOP, 0, 1) : 1; hop(from || to, to, t, path); path[1] += up[0] + (up[1] - up[0]) * t * t * (3 - 2 * t); return path; };
  function look(cam, x, z, d) { cam.position.set(x, Math.sin(pitch) * d, z + Math.cos(pitch) * d); cam.rotation.set(-pitch, 0, 0); cam.updateMatrixWorld(); }
  const pixel = (cam, x, y, z) => { P.set(x, y, z).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H]; };
  // Shows all five arenas and their markers in the free part of the screen, with some air around them when there is room. SIGN: size of a marker
  // around its place in CSS pixels, from the large sign of the chosen arena down to the stars.
  function fit(cam) {
    const { left, right, top, bottom } = box2, key = [W, H, left, right, top, bottom].join(); if (key === fits) return; fits = key; pitch = clamp(0.3 + (bottom - top) / (right - left) * 0.55, 0.5, 0.85); // flatter when there is little height
    let found = false;
    for (rest.d = 24; rest.d < 120; rest.d += 1) {
      const last = found; let ok = false;
      for (let n = 0; n < 6; n++) {
        look(cam, rest.x, rest.z, rest.d); let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
        for (const id of ARENA_IDS) { const [x, z] = PLACES[id]; for (const [dx, y, dz] of [[-2.4, 0, 0], [2.4, 0, 0], [0, id === 'kanal' ? 7 : 4, 0]]) { const [px, py] = pixel(cam, x + dx, y, z + dz); l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
          const [mx, my] = pixel(cam, x, 0, z + MARK); l = Math.min(l, mx - SIGN.side); r = Math.max(r, mx + SIGN.side); t = Math.min(t, my - SIGN.up); b = Math.max(b, my + SIGN.down); }
        ok = r - l <= right - left && b - t <= bottom - top; const unit = 2 * Math.tan(cam.fov * Math.PI / 360) * rest.d / H;
        rest.x += ((l + r) / 2 - (left + right) / 2) * unit; rest.z += ((t + b) / 2 - (top + bottom) / 2) * unit / Math.sin(pitch);
      }
      if (last) return; if (ok) { found = true; rest.d *= clamp((bottom - top) / 300, 1, AIR); } // one more round puts the wider picture into the middle
    }
  }

  return {
    scene, spots,
    resize(w, h) { W = w; H = h; pool?.setSize(Math.round(w), Math.round(h)); },
    // Draws the city as the wet streets see it. Only for the flight, and only when the phone is fast enough
    reflect(renderer, cam, on) {
      mirror.wet.value = on ? 1 : 0; if (!on) { pool?.dispose(); pool = null; mirror.glass.value = null; return; }
      if (!pool) { pool = new THREE.WebGLRenderTarget(Math.round(W), Math.round(H), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); pool.texture.encoding = THREE.sRGBEncoding; }
      cam.updateMatrixWorld(); EYE.set(0, 1, 0).applyQuaternion(cam.quaternion); twin.up.set(EYE.x, -EYE.y, EYE.z); cam.getWorldDirection(AIM); twin.position.set(cam.position.x, -cam.position.y, cam.position.z);
      twin.lookAt(twin.position.x + AIM.x, twin.position.y - AIM.y, twin.position.z + AIM.z); twin.projectionMatrix.copy(cam.projectionMatrix); twin.projectionMatrixInverse.copy(cam.projectionMatrixInverse); twin.updateMatrixWorld(); twin.matrixWorldInverse.copy(twin.matrixWorld).invert();
      mirror.view.value.copy(BIAS).multiply(twin.projectionMatrix).multiply(twin.matrixWorldInverse); mirror.glass.value = null; const old = renderer.getRenderTarget();
      ground.visible = drops.mesh.visible = false; renderer.setRenderTarget(pool); renderer.render(scene, twin); renderer.setRenderTarget(old); ground.visible = true; drops.mesh.visible = !calm; mirror.glass.value = pool.texture;
    },
    // tour: { open: [bool x 5], won: [bool x 5] }, chosen: arena, color: of the own crew, box: the free part of the screen in CSS pixels
    set({ open: list, won, chosen: id, color, box: free, jump = false }) {
      chosen = Math.max(0, ARENA_IDS.indexOf(id)); open = list.map(Number); if (free && free.bottom - free.top > 60) box2 = free;
      marks.forEach((m, i) => { m.material.uniforms.on.value = open[i]; plates[i].material.color.setScalar(open[i] ? 1 : 0.22); common.uAt.value[i].z = open[i]; });
      shows.open(open); legs.forEach((m, i) => { m.material.uniforms.state.value = won[i] ? 1 : 0; }); pick.tone.value.copy(v3(TINT[ARENA_IDS[chosen]])); pick.power.value = open[chosen] ? 1 : 0.35;
      for (const m of [pillar, hoop]) m.position.set(PLACES[ARENA_IDS[chosen]][0], 0, PLACES[ARENA_IDS[chosen]][1]);
      if (paint !== color) {
        paint = color; if (heli) { scene.remove(heli); heli.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); }
        heli = new THREE.Group(); heli.rotation.order = 'YXZ'; scene.add(heli); add(buildHeli(color), solid(), 0, heli); const g = buildBlades(); blades = [-1, 1].map((s) => { const m = add(g, solid(), 0, heli); m.position.set(s * 0.8, 0.2, 0); return m; }); heli.scale.setScalar(1.25);
      }
      // the helicopter flies to the chosen arena, but only to an open one
      if (open[chosen] && to !== PLACES[ARENA_IDS[chosen]]) { const p = here(); from = calm || jump ? null : [p[0], p[2]]; up = [p[1], HOVER[ARENA_IDS[chosen]]]; to = PLACES[ARENA_IDS[chosen]]; age = 0; }
    },
    // flight: seconds of the flight before a match, or null for the map. state: the match that waits, for the clones on the roof
    update(dt, cam, flight = null, state = null) {
      clock += dt; age += dt; const t = calm ? 0 : clock; common.time.value = fumes.time = drops.time = t;
      const speed = 5, way = 74, run = flight !== null && ARENA_IDS[chosen] === 'linie' ? (flight - TRAIN_OUT) * speed + way / 2 - 32.1 : t * speed; for (let i = 0; i < CARS; i++) { const x = ((run + 30 - i * 1.78) % way + way) % way - way / 2; wagons.setMatrixAt(i, M.compose(P.set(x, 0.6, RAIL), Q.identity(), S.set(1, 1, 1))); } wagons.instanceMatrix.needsUpdate = true;
      search.forEach((m, i) => m.rotation.set(0.35 * Math.sin(t * 0.31 + i * 2.1) - 0.2, 0, 0.45 * Math.sin(t * 0.23 + i * 1.3) + (i - 1) * 0.35));
      const map = flight === null; shows.update(t, map ? null : ARENA_IDS[chosen], flight, state); heli.visible = lamp.visible = pillar.visible = hoop.visible = map; for (const m of legs) m.visible = map; common.mist.value = map ? 0 : 1; drops.mesh.visible = !map && !calm;
      const at = map ? 'kanal' : ARENA_IDS[chosen], foot = { dach: 5.35, kuehl: 2.7, linie: 2.5, schmelze: 1.6, kanal: 0.9 }[at]; search.forEach((m, i) => { m.visible = !map || !!open[4]; const roof = at === 'dach'; m.position.set(PLACES[at][0] + (roof ? -2.25 : 0), foot, PLACES[at][1] + (roof ? (i - 1) * 1.35 : 0)); // on Dach 44 they stand at the edge, so the field stays free
        m.material.uniforms.tone.value.copy(map ? RED : common.uTint.value[ARENA_IDS.indexOf(at)]); m.material.uniforms.power.value = map ? 1 : 0.75; });
      if (map) {
        fit(cam); look(cam, rest.x, rest.z, rest.d); common.uFog.value.set(rest.d * 1.25, rest.d * 2.3);
        const [x, y, z] = here(), going = from && age < HOP; if (going) { const k = age / HOP; hop(from, to, Math.min(1, k + 0.02), next); const want = Math.atan2(next[0] - x, next[2] - z); turn += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * (1 - Math.exp(-dt * 7)); }
        const lean = going ? Math.sin(age / HOP * Math.PI) * 0.35 : 0, bob = calm ? 0 : Math.sin(clock * 1.7) * 0.12; heli.position.set(x, y + bob, z); heli.rotation.set(lean, turn, calm ? 0 : Math.sin(clock * 1.1) * 0.05);
        blades.forEach((m, i) => { m.rotation.y = calm ? 0.4 : clock * (i ? 21 : -21); }); lamp.position.set(x, y + bob - 0.3, z); lamp.scale.set(1, y, 1);
        ARENAS.forEach((a, i) => { const [px, pz] = PLACES[a.id]; [spots[i].x, spots[i].y] = pixel(cam, px, 0, pz + MARK); });
      } else { outside(ARENA_IDS[chosen], flight, path); cam.position.set(path[0], path[1], path[2]); cam.lookAt(path[3], path[4], path[5]); if (!calm) { outside(ARENA_IDS[chosen], flight + 0.05, next); const side = (next[0] - path[0]) * (path[5] - path[2]) - (next[2] - path[2]) * (path[3] - path[0]); cam.rotateZ(clamp(side * 0.035, -0.13, 0.13) + Math.sin(clock * 0.9) * 0.012); } common.uFog.value.set(24, 82); }
      sky.position.set(cam.position.x, 0, cam.position.z);
    },
  };
}
