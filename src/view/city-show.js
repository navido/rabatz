// What moves at the five arenas in the city: lifts, gates, fire, the eye of Kanal X. Each arena has a scene of its own for the
// flight. "always" is also on the map, "near" only while the helicopter flies to this arena.
import * as THREE from 'three';
import { ARENA_IDS, TINT } from '../shared/arenas.js';
import { LIFT } from './city-tower.js';
import { createRoof } from './city-roof.js';
import { PLACES } from './city-plan.js';
import { CLOUDS, puffs, sparks } from './effects.js';
import { Builder, canvasTexture, glow, linear, smooth } from './geo.js';
import { sign } from './tools.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const LOCAL = 'varying vec2 u; varying vec3 v; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.); v = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
export const GATES = { kuehl: [4, 5.2], schmelze: [4.3, 5.5], kanal: [4.4, 5.9] }; // seconds of the flight in which a gate opens
export const openAt = (id, t) => (t === null ? 0 : smooth(...GATES[id], t));

// mats: the material of every building, it becomes grey while the arena is closed
export function createShows(scene, shade, OUT, mats) {
  const tone = (hex) => { const c = linear(hex); return { value: new THREE.Vector3(c.r, c.g, c.b) }; };
  const signsOn = Object.fromEntries(ARENA_IDS.map((id) => [id, []])); let building = ''; // what becomes dark while an arena is closed
  // like shade(), but it follows the light of its arena
  const lit = (vertex, fragment, uniforms = {}, more = {}) => { const m = shade(vertex, `uniform float on; ${fragment.slice(0, fragment.lastIndexOf('}'))} gl_FragColor.rgb *= on; }`, { ...uniforms, on: { value: 1 } }, more); signsOn[building].push((v) => { m.uniforms.on.value = v; }); return m; };
  const put = (to, geometry, material, at = [0, 0, 0], order = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(...at); m.renderOrder = order; to.add(m); return m; };
  const many = (to, geometry, material, n) => { const m = new THREE.InstancedMesh(geometry, material, n); m.frustumCulled = false; to.add(m); return m; };
  const plate = (to, w, h, map, at, turn = 0) => { const m = put(to, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, fog: false }), at); m.rotation.y = turn; signsOn[building].push((v) => m.material.color.setScalar(v)); return m; };
  // a band of light with running text around a building
  const ticker = (to, words, hex, r, h, y, speed) => {
    const art = canvasTexture(2048, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#fff'; g.font = '900 92px "Arial Black",Impact,sans-serif'; g.textBaseline = 'middle'; g.fillText(words, 20, 68, 2000); }); art.wrapS = THREE.RepeatWrapping;
    const m = put(to, new THREE.CylinderGeometry(r, r, h, 48, 1, true), lit(LOCAL, `uniform sampler2D art; uniform vec3 tone; varying vec2 u; varying vec3 v; void main() {
      if (!gl_FrontFacing) { gl_FragColor = vec4(tone * .05, 1.); return; } float ink = texture2D(art, vec2(u.x * ${(Math.max(1, Math.round(r * 2 * Math.PI / h / 16))).toFixed(1)} + time * ${speed.toFixed(3)}, u.y)).r, rim = step(.93, abs(u.y - .5) * 2.), row = .75 + .25 * step(.3, fract(u.y * 18.));
      gl_FragColor = vec4(tone * (.09 + ink * 1.1 * row + rim * .9), 1.); }`, { art: { value: art }, tone: tone(hex) }, ADD), [0, y, 0], 4); return m;
  };
  const MOLTEN = `uniform sampler2D clouds; varying vec2 u; varying vec3 v; vec3 molten(vec2 p) { float n = texture2D(clouds, p).r * .6 + texture2D(clouds, p * 2.7 + .3).g * .5; return mix(vec3(.5, .03, .0), mix(vec3(1.1, .22, .02), vec3(1.5, .85, .25), smoothstep(.55, .8, n)), smoothstep(.3, .55, n)); }`;

  const make = {
    dach(always, near, mat) {
      const roof = createRoof(shade, OUT, mat); always.add(roof.root);
      const tall = canvasTexture(128, 768, (g) => { g.fillStyle = '#0b0716'; g.fillRect(0, 0, 128, 768); g.strokeStyle = '#ff2e7e'; g.lineWidth = 8; g.strokeRect(8, 8, 112, 752); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 100px "Arial Black",Impact,sans-serif'; [...'DACH44'].forEach((c, i) => { g.fillStyle = i > 3 ? '#c6ff2e' : '#ff8fbc'; g.shadowColor = i > 3 ? '#c6ff2e' : '#ff2e7e'; g.shadowBlur = 18; g.fillText(c, 64, 78 + i * 122); }); });
      for (const turn of [-0.7, Math.PI - 0.7]) plate(always, 0.5, 3, tall, [-1.86 + Math.sin(turn) * 0.02, 2.75, 1.42 + Math.cos(turn) * 0.02], turn);
      const cabin = new Builder(); cabin.box(0.24, 0.26, 0.24, { color: glow('#ffe6b0', 0.9) }); for (const y of [-0.14, 0.14]) cabin.box(0.26, 0.03, 0.26, { color: '#39405c', at: [0, y, 0] }); for (const x of [-0.05, 0.05]) cabin.box(0.05, 0.17, 0.25, { color: '#1c1420', at: [x, -0.03, 0] });
      const lifts = many(always, cabin.build(), mat, 2);
      // a ring of light with the news of the night, and steam from the windows
      const ring = ticker(near, 'HEUTE NACHT: RABATZ  +++  KEIN RICHTER  +++  KEINE REGELN  +++ ', '#ff2e7e', 2.05, 0.3, 3.56, 0.03);
      const steam = puffs(near, 16, (i, r) => ({ at: [[-1.7, 0.9, 1.6, -2.2][i % 4], [2.2, 0.5, 3.6, 0.3][i % 4], [0.9, 1.6, -0.4, 2][i % 4]], go: [0.1, 0.35 + r() * 0.2, 0.05], life: 2.5 + r() * 2, from: 0.12, to: 0.75, color: '#b9a4e8', alpha: 0.28 }));
      return (t, f, s) => { roof.update(t, f !== null, s); steam.time = t; ring.rotation.y = t * 0.05; for (const i of [0, 1]) lifts.setMatrixAt(i, M.makeTranslation(LIFT[0], 0.4 + 2.15 * (1 - Math.cos(t * 0.55 + i * 2.6)), LIFT[1])); lifts.instanceMatrix.needsUpdate = true; };
    },
    kuehl(always, near, mat) {
      // the gate: two heavy wings slide apart, and the cold rolls out
      const wing = new Builder(); wing.box(0.75, 1.25, 0.06, { color: '#7b93a1' }); for (const y of [-0.4, 0, 0.4]) wing.box(0.7, 0.06, 0.09, { color: '#4f6675', at: [0, y, 0] }); for (let i = 0; i < 5; i++) wing.box(0.1, 0.16, 0.075, { color: i % 2 ? '#1b2a33' : '#ffc65c', at: [-0.28 + i * 0.14, -0.53, 0] }); const wings = many(always, wing.build(), mat, 2);
      const meat = new Builder(); meat.box(0.012, 0.12, 0.012, { color: '#dfe9ef', at: [0, -0.06, 0] }); meat.tube([[-0.1, 0.02, 0.02], [-0.15, 0.07, 0.05], [-0.35, 0.09, 0.06], [-0.5, 0.05, 0.04], [-0.55, 0.01, 0.01]], { color: '#c0606c', seg: 7 }); const goods = many(near, meat.build(), mat, 12);
      plate(always, 1.2, 0.45, sign('-24 GRAD', '#dff6ff', 'UND ES FÄLLT'), [1.3, 2.08, 1.72]);
      plate(always, 1, 0.375, sign('HALLE 9', '#8fe2ff', 'HIER FRIERT DEIN MUT'), [0, 0.68, -1.03]);
      const fan = new Builder(); for (let i = 0; i < 5; i++) fan.box(0.8, 0.02, 0.13, { color: '#dbe7ee', at: [0, 0, 0], rot: [0.35, i * Math.PI / 5, 0] }); const fans = many(always, fan.build(), mat, 2);
      const cold = puffs(near, 34, (i, r) => ({ at: [(r() - 0.5) * 1.1, 0.12 + r() * 0.3, 1.5 - r() * 0.8], go: [(r() - 0.5) * 0.35, 0.03, 0.45 + r() * 0.5], life: 2 + r() * 1.5, from: 0.3, to: 1.3, color: '#7fb4ca', alpha: 0.13 }));
      return (t, f) => {
        const k = f === null ? 0 : openAt('kuehl', f), w = k * 0.64; for (const s of [-1, 1]) wings.setMatrixAt(s < 0 ? 0 : 1, M.makeTranslation(s * (0.375 + w), 0.625, 1.765)); wings.instanceMatrix.needsUpdate = true;
        [[1.3, -0.7], [2, 0.6]].forEach(([x, z], i) => fans.setMatrixAt(i, M.compose(P.set(x, 3.5, z), Q.setFromEuler(E.set(0, t * (i ? 3 : -3.4), 0)), S))); fans.instanceMatrix.needsUpdate = true;
        if (f === null) return; cold.time = t; cold.power[0] = k; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = ((i >> 1) * 0.42 + t * 0.22) % 2.52 - 0.95; goods.setMatrixAt(i, M.compose(P.set(s * 0.45, 1.16, z), Q.setFromEuler(E.set(Math.sin(t * 2 + i) * 0.1, i, 0)), S)); } goods.instanceMatrix.needsUpdate = true;
      };
    },
    linie(always, near, mat) {
      plate(always, 1.7, 0.42, sign('ENDSTATION', '#ffc53a'), [2.42, 2.72, 0], Math.PI / 2);
      // light of the lamps in the dust of the tunnel, and steam that the train pushes out
      put(near, new THREE.CylinderGeometry(1.6, 1.6, 4.4, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), shade(LOCAL, 'varying vec2 u; varying vec3 v; void main() { float a = pow(abs(sin(u.y * 18.85)), 6.); gl_FragColor = vec4(vec3(1., .74, .3) * (.05 + a * .12), 1.); }', {}, { ...ADD }), [0, 0.7, 0], 3);
      const dust = puffs(near, 20, (i, r) => ({ at: [2.3, 0.7 + r() * 0.4, (r() - 0.5) * 1.6], go: [0.8 + r() * 0.8, 0.2, (r() - 0.5) * 0.7], life: 1.6 + r(), from: 0.25, to: 1.1, color: '#c9b27a', alpha: 0.3 }));
      return (t, f) => { if (f === null) return; dust.time = t; dust.power[0] = smooth(2.6, 3.4, f) * (1 - smooth(4.6, 5.6, f)); };
    },
    schmelze(always, near, mat) {
      // liquid metal: out of the pot, over the ground, and the fire in the furnace
      const clouds = CLOUDS(), flow = lit(LOCAL, `${MOLTEN} void main() { vec3 c = molten(vec2(u.x * .35, u.y * .9 - time * .11)) * smoothstep(0., .18, min(u.x, 1. - u.x)); c = fogged(c, v); ${OUT} }`, { clouds }, { side: THREE.DoubleSide });
      const strip = (pts, w, up) => { const p = [], uv = [], ix = []; let far = 0; pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; if (i) far += Math.hypot(...q.map((n, k) => n - pts[i - 1][k])); for (const s of [-1, 1]) { p.push(q[0] - dz / l * w * s, q[1] + up, q[2] + dx / l * w * s); uv.push(s < 0 ? 0 : 1, far); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g; };
      const fall = Array.from({ length: 12 }, (_, i) => { const k = i / 11; return [-2.12 + k * 0.6, 2.62 - k * k * 2.6, 1.2 + k * 0.62]; });
      for (const g of [strip(fall, 0.1, 0), strip([[-1.5, 0, 1.8], [-1.45, 0, 2.35], [-0.6, 0, 2.45], [0.1, 0, 2.3], [0.2, 0, 1.75]], 0.13, 0.035), strip([[-0.6, 0, 2.45], [0.6, 0, 2.95], [1.6, 0, 2.8], [2.3, 0, 2.1], [2.35, 0, 1.2]], 0.1, 0.03), strip([[-1.45, 0, 2.35], [-2.3, 0, 2.6], [-3, 0, 1.6]], 0.08, 0.03)]) put(always, g, flow);
      put(always, new THREE.PlaneGeometry(1.4, 1.05), lit(LOCAL, `${MOLTEN} void main() { float tip = texture2D(clouds, vec2(u.x * .8, u.y * .5 - time * .5)).r; vec3 c = molten(vec2(u.x * .5, u.y * .35 - time * .3)) * (1.25 - u.y * .7) * smoothstep(1.15, .35, u.y - tip * .55 + .3); ${OUT} }`, { clouds }), [0.2, 0.525, -0.18]);
      const gate = new Builder(); gate.box(1.4, 1.02, 0.07, { color: '#3b241c' }); for (const x of [-0.6, -0.2, 0.2, 0.6]) gate.box(0.07, 1.02, 0.1, { color: '#6a4030', at: [x, 0, 0] }); for (const x of [-0.4, 0, 0.4]) for (const y of [-0.25, 0.1]) gate.box(0.2, 0.05, 0.08, { color: glow('#ff6a1a', 1.2), at: [x, y, 0] }); const door = put(always, gate.build(), mat);
      const PIPES = [[-2.3, 5.45, -1.4], [-1.4, 4.55, -1.9], [2.5, 4.95, -1.3]], fire = puffs(near, 30, (i, r) => ({ at: PIPES[i % 3], go: [0.15 + r() * 0.2, 0.9 + r() * 0.5, 0], life: 0.7 + r() * 0.5, from: 0.5, to: 0.12, color: i % 2 ? '#ff7a1f' : '#ffc04a', alpha: 0.6, add: 1 }));
      const drops = sparks(near, 110, (i, r) => ({ at: i < 70 ? [-1.5, 0.05, 1.82] : [0.2 + (r() - 0.5), 0.1, 1.6], go: [(r() - 0.5) * 1.5, 0.8 + r() * 1.5, (i < 70 ? -0.2 : 0.4) + r() * 1.1], life: 0.7 + r() * 0.7, color: ['#ffd27a', '#ff8a2a', '#fff0c0'][i % 3] }), { fall: 2.6, tail: 0.05, width: 0.012 });
      return (t, f) => { door.position.set(0.2, 0.52 + openAt('schmelze', f) * 1, 1.63); fire.time = drops.time = t; };
    },
    kanal(always, near, mat) {
      // the eye: an iris of steel in front of the studio
      const eye = put(always, new THREE.CircleGeometry(0.56, 40), lit(LOCAL, `uniform float gap; uniform vec3 tone; varying vec2 u; varying vec3 v; void main() {
        vec2 p = (u - .5) * 2.; float r = length(p), a = atan(p.y, p.x), d = 0., k = 0.; for (int i = 0; i < 8; i++) { float w = float(i) * .7854 + gap * 1.3, q = dot(p, vec2(cos(w), sin(w))); if (q > d) { k = float(i); d = q; } }
        float far = d - gap * 1.05, ray = step(.5, fract(a * 1.2732 + time * .06)); vec3 studio = mix(vec3(.45, .015, .04), vec3(.7, .33, .28), ray) * (.35 + .5 * r) + vec3(1., .75, .6) * .5 * exp(-r * r * 14.);
        float w = k * .7854 + gap * 1.3, side = dot(p, vec2(-sin(w), cos(w))); vec3 blade = vec3(.05, .045, .075) * (1. + .5 * sin(k * 2.4)) + vec3(.16) * smoothstep(.0, .5, side) * (1. - r) + tone * 1.3 * smoothstep(.05, .0, far) + tone * .12 * smoothstep(.97, .9, r) * step(.86, r);
        vec3 c = far < 0. ? studio : blade; c = fogged(c, v); ${OUT} }`, { gap: { value: 0 }, tone: tone(TINT.kanal) }), [0, 5, 1.07]);
      ticker(always, 'LIVE  +++  KANAL X  +++  QUOTE GEHT VOR  +++  BLEIB DRAN  +++  LIVE  +++ ', '#ff4060', 1.18, 0.2, 4.36, 0.035); ticker(near, 'ALLE WOLLEN BLUT  +++  WIR HABEN KAMERAS  +++ ', '#ffcf5a', 2.35, 0.26, 1.75, -0.03);
      // cameras that fly around the tower
      const d = new Builder(); d.box(0.13, 0.08, 0.17, { color: '#6f6c82' }); d.ball(0.05, { color: '#15121c', at: [0, -0.01, 0.1] }, 8, 6); d.box(0.03, 0.03, 0.02, { color: glow('#ff2030', 2.4), at: [0.04, 0.05, 0.08] }); for (const x of [-1, 1]) for (const z of [-1, 1]) { d.box(0.1, 0.015, 0.015, { color: '#8d8898', at: [x * 0.1, 0.03, z * 0.08], rot: [0, -x * z * 0.6, 0] }); d.add(new THREE.CylinderGeometry(0.065, 0.065, 0.008, 10), { color: glow('#ff8fa0', 0.35), at: [x * 0.15, 0.05, z * 0.12] }); } const drones = many(near, d.build(), mat, 7);
      return (t, f) => { eye.material.uniforms.gap.value = 0.16 + 0.05 * Math.sin(t * 1.3) + openAt('kanal', f) * 0.85; if (f === null) return; for (let i = 0; i < 7; i++) { const a = t * (0.35 + i * 0.04) * (i % 2 ? 1 : -1) + i * 1.9, r = 1.75 + (i % 3) * 0.35, y = 3 + i * 0.55 + Math.sin(t * 1.1 + i) * 0.15; drones.setMatrixAt(i, M.compose(P.set(Math.sin(a) * r, y, Math.cos(a) * r), Q.setFromEuler(E.set(0, a + Math.PI, Math.sin(t * 2 + i) * 0.15)), S)); } drones.instanceMatrix.needsUpdate = true; };
    },
  };
  const list = ARENA_IDS.map((id, i) => { building = id; const [x, z] = PLACES[id], always = new THREE.Group(), near = new THREE.Group(); for (const g of [always, near]) { g.position.set(x, 0, z); scene.add(g); } return { id, near, run: make[id](always, near, mats[i]) }; });
  // t: clock of the city. to: the arena of the flight or null, f: seconds of this flight, s: state of the match
  return {
    open(list) { ARENA_IDS.forEach((id, i) => { for (const set of signsOn[id]) set(list[i] ? 1 : 0.2); }); }, // list: which arenas are open
    update(t, to, f, s) { for (const q of list) { const here = q.id === to; q.near.visible = here; q.run(t, here ? f : null, s); } },
  };
}
