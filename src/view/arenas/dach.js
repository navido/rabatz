// Dach 44: a roof at night, a city in the rain.
import * as THREE from 'three';
import { FIELD } from '../../shared/constants.js';
import { Builder, canvasTexture, glow } from '../geo.js';
import { dice } from '../tools.js';
import { CLOUDS, neonSign, puffs, rain, shader, signs, splashes, vec } from '../effects.js';

const AMBER = '#ffab2e', CARS = 14;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const facade = () => canvasTexture(256, 512, (g) => {
  const r = dice(5); g.fillStyle = '#05060d'; g.fillRect(0, 0, 256, 512);
  for (let y = 6; y < 512; y += 14) for (let x = 6; x < 256; x += 12) if (r() < 0.32) { g.fillStyle = ['#ffcf7a', '#7fd6ff', '#ff6fb0', '#8f7dff', '#fff1c9'][Math.floor(r() * 5)]; g.globalAlpha = 0.25 + r() * 0.75; g.fillRect(x, y, 7, 7); }
  g.globalAlpha = 1;
});

// Flat water. The neon of the city lies in it as long streaks that glide when the camera moves.
const POOLS = [[-20, 6.5, 2.6, 1.7], [-17.5, -8.5, 2.1, 1.5], [-9, 1.5, 2.3, 1.4], [-5.5, -9.5, 2.6, 1.5], [-3.5, 8.8, 2.2, 1.6], [6, -4.6, 2.5, 1.5], [9.5, 8.5, 2.7, 1.7], [15.5, -9.2, 2.2, 1.5], [16.2, 3.4, 2, 1.3], [23.5, 9.4, 2.4, 1.6], [-23.8, -10.2, 2.2, 1.4], [30, -6, 1.5, 3], [30, 7, 1.4, 2.6], [-30, 6, 1.5, 3], [-30, -7, 1.4, 2.6]];
export function puddles(root, teams, r) {
  const p = [], wet = [], index = [];
  for (const [x, z, rx, rz] of POOLS) {
    const k = p.length / 3, a = r() * 9, n = 26; p.push(x, 0.006, z); wet.push(1);
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, q = 1 + Math.sin(t * 2 + a) * 0.2 + Math.sin(t * 3 + a * 2) * 0.16 + Math.sin(t * 5 + a * 3) * 0.07; p.push(x + Math.cos(t) * rx * q, 0.006, z + Math.sin(t) * rz * q); wet.push(0); index.push(k, k + 1 + (i + 1) % n, k + 1 + i); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('wet', new THREE.Float32BufferAttribute(wet, 1)); g.setIndex(index);
  const m = new THREE.Mesh(g, shader('attribute float wet; varying float w; varying vec2 v; void main() { w = wet; v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform sampler2D clouds; uniform vec3 a, b, c; uniform float time; varying float w; varying vec2 v;
    float ring(vec2 p, float t) { vec2 i = floor(p), f = fract(p) - .5; float h = fract(sin(dot(i, vec2(12.9, 78.2))) * 437.5), k = fract(t + h); f += (vec2(h, fract(h * 7.)) - .5) * .5; return sin(clamp((length(f) - k * .4) * 34., -3.14, 3.14)) * (1. - k) * step(length(f), .5); }
    float tube(float x) { x = sin(x); x *= x; return exp(-x * 90.) + .4 * exp(-x * 12.); }
    void main() {
      float n = texture2D(clouds, v * .09).r, edge = smoothstep(.06, .13, w * .8 + (n - .5) * .22), rip = ring(v * 1.1, time * 1.3) + ring(v * 1.3 + 5., time * 1.1);
      vec2 q = v + (v - cameraPosition.xz) * .22; q += rip * .07 + (texture2D(clouds, v * .12 + time * .015).r - .5) * .5;
      float s = q.y * .36, bend = texture2D(clouds, vec2(q.x * .05, q.y * .2)).r;
      vec3 light = b * tube(s * 2.6) + c * tube(s * 1.9 + 1.) * .8 + vec3(.45, .35, 1.) * tube(s * 2.2 + 2.) + a * tube(s * 1.1 + .4) * .7;
      light *= (.45 + bend * .7); float rim = smoothstep(.0, .5, edge) * smoothstep(1., .5, edge);
      gl_FragColor = vec4((vec3(.045, .05, .125) + light * .4 + vec3(.5, .6, 1.) * (rim * .3 + max(rip, 0.) * .1)) * edge, edge * .62);
    }`, { clouds: CLOUDS(), a: { value: vec(teams[0].color) }, b: { value: vec(teams[1].color) }, c: { value: vec(AMBER) } }));
  m.renderOrder = 1; root.add(m); return m;
}

// Also used for the small copy of this roof in the city (city-roof.js)
export function roofSigns(root, teams) {
  // the signs stand behind both goals, so both teams see them upright
  signs(root, [['KLONFIX', 'NEU IN 6 SEKUNDEN', teams[1].color, -9], ['RABATZ', 'DACH 44 / JEDE NACHT', AMBER, 0], ['NUDEL+', 'HEISS. BILLIG. FRAG NICHT.', teams[0].color, 9]].map(([text, small, color, z]) => ({ draw: neonSign(text, small, color), at: [FIELD.x + 6.6, 2.6, z], size: [7.4, 2.8] })));
}
export function roofThings(b) {
  // things of a roof: chimneys with steam, boxes with fans, cables, a mast
  const pipes = [];
  for (const s of [-1, 1]) {
    const X = (x) => s * (FIELD.x + x), Z = (z) => s * z;
    for (const z of [-4.5, 4.5]) { b.add(new THREE.CylinderGeometry(0.42, 0.5, 1.9, 10), { color: '#4a5270', at: [X(6.3), 0.9, Z(z)] }); b.add(new THREE.TorusGeometry(0.46, 0.09, 6, 14), { color: glow(z < 0 ? '#ff2e7e' : AMBER, 0.8), at: [X(6.3), 1.85, Z(z)], rot: [Math.PI / 2, 0, 0] }); pipes.push([X(6.3), 1.9, Z(z)]); }
    for (const z of [-14.6, 14.2]) {
      b.box(2.6, 1.3, 2.2, { color: '#39405c', at: [X(5.6), 0.65, Z(z)] }); b.add(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 16), { color: '#10121c', at: [X(5.6), 1.34, Z(z)] });
      for (let i = 0; i < 4; i++) b.box(1.5, 0.05, 0.16, { color: '#66708f', at: [X(5.6), 1.42, Z(z)], rot: [0, i * 0.785, 0] }); b.box(0.06, 0.1, 1.9, { color: glow('#7fd6ff', 0.9), at: [X(4.28), 1.1, Z(z)] });
    }
    for (const z of [-3, 0, 3]) b.box(0.24, 1.6, 0.24, { color: '#2f3550', at: [X(6.9), 0.8, Z(z * 3)] });
    for (const [y, c] of [[0.1, '#20253a'], [0.22, '#333a58']]) b.box(0.2, 0.2, FIELD.z * 2 - 5, { color: c, at: [X(2.0 + y), y, 0] });
  }
  // a gutter with a line of light along both long sides
  for (const s of [-1, 1]) { b.box(FIELD.x * 2, 0.16, 0.5, { color: '#20253a', at: [0, 0, s * (FIELD.z + 1.3)] }); for (let i = 0; i < FIELD.x / 3; i++) b.box(2.4, 0.06, 0.1, { color: glow(i % 2 ? '#8b5cff' : '#ff2e7e', 0.7), at: [3 - FIELD.x + i * 6, 0.1, s * (FIELD.z + 1.3)] }); }
  return pipes;
}

// The same evening sky as in the flight through the city, with a line of towers and their windows. One draw call, it moves with the camera
function night(root) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), shader('varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }', `
    uniform sampler2D clouds; uniform float time; varying vec3 v; float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec4 town(float a, float h, float n, float high, float seed) { float x = a * n, k = floor(x), t = high * (.25 + .75 * pow(hash(vec2(k, seed)), 2.)), w = .1 + .12 * hash(vec2(k, seed + 3.)), f = fract(x); if (h > t * (f > .3 && f < .7 ? 1. : .8) || f < w || f > 1. - w * .5) return vec4(0.);
      vec2 q = vec2(f * 13., h * 210.), c = floor(q), p = fract(q); float lit = step(.66, hash(c + k * 7. + seed)) * step(.25, p.x) * step(p.x, .8) * step(.3, p.y) * step(p.y, .8), z = hash(c * 1.7 + k); vec3 tone = z < .5 ? vec3(1., .77, .42) : z < .8 ? vec3(.44, .8, 1.) : vec3(1., .4, .7);
      return vec4(mix(vec3(.13, .08, .24), vec3(.3, .1, .3), exp(-max(h, 0.) * 14.)) + tone * lit * .42, 1.); }
    void main() {
      vec3 d = normalize(v); float h = d.y, a = atan(d.z, d.x) / 6.28318 + .5; vec3 c = mix(vec3(.33, .13, .4), vec3(.05, .04, .13), smoothstep(0., .5, h)) + vec3(.4, .08, .2) * exp(-abs(h) * 11.);
      float w = texture2D(clouds, d.xz / (max(h, 0.) + .16) * .11 + time * .0012).r; c = mix(c, vec3(.2, .13, .3), smoothstep(.45, .75, w) * smoothstep(.02, .2, h) * .6);
      vec4 far = town(a, h, 64., .24, 1.); c = mix(c, far.rgb * .8 + vec3(.07, .03, .1), far.a); vec4 near = town(a + .003, h, 38., .17, 9.); c = mix(c, near.rgb, near.a); gl_FragColor = vec4(c * .78, 1.); }`, { clouds: CLOUDS() }, { side: THREE.BackSide, depthWrite: false, fog: false }));
  m.renderOrder = -9; m.frustumCulled = false; root.add(m); return m;
}

export default {
  theme: {
    back: '#0a0816', fog: ['#1a1038', 40, 95], hemi: ['#b4c0ff', '#6a3a78', 1.05], sun: ['#e6ecff', 1.25],
    base: '#262a3b', paint: 'rgba(255,255,255,.13)', word: 'RABATZ', grid: '#3a2c9c', wall: '#8b5cff', post: AMBER, lamp: '#bfe9ff', ground: '#141623', stand: '#1b1e2d', visors: [AMBER, '#bfe9ff', '#8b5cff'],
  },
  build({ root, teams, solid, r }) {
    const sky = night(root);
    // the city far below and around
    const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: facade() }), 44); city.frustumCulled = false;
    for (let i = 0; i < 44; i++) { const a = i * 0.1428 * Math.PI * 1.01, far = 46 + (i % 4) * 9 + r() * 5, w = 5 + r() * 6, h = 24 + r() * 26; city.setMatrixAt(i, M.compose(P.set(Math.cos(a) * far * 1.15, -20 + r() * 12 - (Math.abs(Math.sin(a)) < 0.4 ? 0 : 6), Math.sin(a) * far), Q.identity(), S.set(w, h, w))); }
    root.add(city);
    roofSigns(root, teams);

    const b = new Builder(), pipes = roofThings(b);
    root.add(new THREE.Mesh(b.build(), solid()));

    // traffic between the houses: white in front, red behind
    const c = new Builder(); c.box(0.8, 0.45, 2, { color: '#3b4468' }); c.box(0.6, 0.3, 0.9, { color: glow('#7fd6ff', 0.5), at: [0, 0.3, 0.1] }); c.box(0.9, 0.14, 0.2, { color: glow('#fff6d8', 2), at: [0, 0, 1.05] }); c.box(0.9, 0.12, 0.2, { color: glow('#ff2030', 1.6), at: [0, 0, -1.05] }); c.box(0.7, 0.05, 1.6, { color: glow('#ff9a3c', 0.8), at: [0, -0.25, 0] });
    const cars = new THREE.InstancedMesh(c.build(), solid(), CARS); cars.frustumCulled = false; root.add(cars);
    const lanes = Array.from({ length: CARS }, (_, i) => ({ s: i % 2 ? 1 : -1, x: 37 + (i % 4) * 2.6 + r(), y: -3 + (i % 3) * 2.6 + r(), v: (6 + r() * 7) * (i % 4 < 2 ? 1 : -1), at: r() * 80 }));

    const water = puddles(root, teams, r), steam = puffs(root, 28, (i, q) => { const [x, y, z] = pipes[i % pipes.length]; return { at: [x + (q() - 0.5) * 0.3, y, z + (q() - 0.5) * 0.3], go: [0.2, 1.5 + q() * 0.6, 0.5], life: 2.6 + q(), from: 0.5, to: 2.8, color: '#a9a4d8', alpha: 0.3 }; });
    const drops = rain(root, 420), rings = splashes(root, 110, { alpha: 0.3 });
    return {
      update(dt, { clock, calm, low }) {
        drops.time = steam.time = clock; sky.material.uniforms.time.value = calm ? 0 : clock; rings.time = clock; rings.mesh.visible = !calm; water.material.uniforms.time.value = calm ? 0 : clock;
        drops.mesh.geometry.instanceCount = low ? 220 : 420; rings.mesh.geometry.instanceCount = low ? 50 : 110;
        lanes.forEach((q, i) => { const z = ((q.at + clock * q.v) % 80 + 80) % 80 - 40; cars.setMatrixAt(i, M.compose(P.set(q.s * q.x, q.y + (calm ? 0 : Math.sin(clock + i) * 0.15), z), Q.setFromAxisAngle(UP, q.v > 0 ? 0 : Math.PI), S.set(1, 1, 1))); }); cars.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
