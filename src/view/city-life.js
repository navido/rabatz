// What moves above the streets: screens with adverts on the roofs, and flying cars. One draw call each.
import * as THREE from 'three';
import { canvasTexture } from './geo.js';
import { dice } from './tools.js';

const ADS = [['KLONFIX', 'NEU IN 6 SEKUNDEN', '#ff2e7e'], ['NUDEL+', 'HEISS. BILLIG.', '#ffab2e'], ['RABATZ', 'HEUTE NACHT', '#c6ff2e'], ['SCHROTT24', 'WIR NEHMEN DICH', '#7fe0ff'], ['ERSATZARM', 'ZWEI ZUM PREIS VON DREI', '#ff7a33'], ['OZON', 'JETZT MIT LUFT', '#a07bff']];
const instanced = (base, name, list, size) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const [k, a] of Object.entries(base.attributes)) g.setAttribute(k, a); g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); g.instanceCount = list.length / size; return g; };

// list: boards() of city-plan.js. shade: makes a material with the light of the city
export function adverts(list, shade, OUT) {
  const art = canvasTexture(1024, 768, (g) => ADS.forEach(([word, small, c], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 256; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.translate(x, y); const k = g.createLinearGradient(0, 0, 512, 256); k.addColorStop(0, '#0b0918'); k.addColorStop(1, c); g.fillStyle = k; g.fillRect(0, 0, 512, 256);
    g.globalAlpha = 0.25; g.fillStyle = c; for (let q = 0; q < 7; q++) { g.beginPath(); g.moveTo(q * 90 - 60, 256); g.lineTo(q * 90 - 25, 256); g.lineTo(q * 90 + 65, 0); g.lineTo(q * 90 + 30, 0); g.fill(); } g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '900 88px "Arial Black",Impact,sans-serif'; g.fillText(word, 256, 108, 460); g.fillStyle = c; g.fillRect(26, 180, 460, 48); g.fillStyle = '#0b0918'; g.font = '700 30px "Courier New",monospace'; g.fillText(small, 256, 205, 440); g.restore();
  }));
  const g = instanced(new THREE.PlaneGeometry(1, 1), 'at', list.flatMap(([x, y, z, turn]) => [x, y, z, turn]), 4); g.setAttribute('form', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([, , , , w, h, n]) => [w, h, n])), 3));
  const m = new THREE.Mesh(g, shade(`attribute vec4 at; attribute vec3 form; varying vec2 u; varying vec3 v; varying float n; void main() { u = uv; n = form.z; float c = cos(at.w), s = sin(at.w), x = position.x * form.x; v = at.xyz + vec3(x * c, position.y * form.y, -x * s); gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.); }`, `
    uniform sampler2D art; varying vec2 u; varying vec3 v; varying float n; void main() {
      if (!gl_FrontFacing) { vec3 c = fogged(vec3(.012, .012, .03), v); ${OUT} return; }
      float k = floor(n + .5); vec2 e = min(u, 1. - u), q = vec2(mod(k, 2.), 2. - floor(k * .5)); q = (q + u) / vec2(2., 3.); vec3 c = pow(texture2D(art, q).rgb, vec3(2.2)) * 1.25;
      c *= .82 + .18 * step(.35, fract(u.y * 42.)); c += c * .7 * smoothstep(.12, 0., abs(fract(u.x * .5 - time * .12 + n * .3) - .5 + (u.y - .5) * .1)); c = mix(vec3(.02), c, step(.02, min(e.x, e.y * .5))); c = fogged(c, v); ${OUT}
    }`, { art: { value: art } }, { side: THREE.DoubleSide }));
  m.frustumCulled = false; return m;
}

// Cars on fixed ways in the air: white light in front, a red trail behind. They become small when they come near the camera.
export function traffic(shade, OUT) {
  const r = dice(97), list = [], WAYS = [[0, 10.4], [0, 3.1], [0, -4.4], [0, -12.4], [0, -22], [1, -10.4], [1, 10.6], [1, 0.2], [1, -15.5], [1, 16]];
  for (let i = 0; i < 90; i++) { const [axis, at] = WAYS[i % WAYS.length], s = i % 20 < 10 ? 1 : -1; list.push(axis, at + s * 0.22 + (r() - 0.5) * 0.12, 3.3 + (i % 3) * 0.8 + axis * 0.4 + r() * 0.12, s * (0.75 + r() * 0.5) + r() * 0.001); }
  const m = new THREE.Mesh(instanced(new THREE.BoxGeometry(1, 1, 1), 'lane', list, 4), shade(`attribute vec4 lane; uniform float time; varying vec3 v; varying float a, w; void main() {
      float s = sign(lane.w), seed = fract(lane.w * 917.3 + lane.y * 31.7), along = mod(seed * 80. + time * lane.w * 3.4, 80.) - 40.; vec3 c = lane.x < .5 ? vec3(along, lane.z, lane.y) : vec3(lane.y, lane.z, along - 2.);
      float near = smoothstep(1.6, 4.5, distance(c, cameraPosition)); a = position.x * s; w = max(abs(position.y), abs(position.z)); float back = position.x * s < 0. ? 1. : .22; vec3 p = vec3(position.x * back * 1.5, position.y * .07, position.z * .13) * near; v = c + (lane.x < .5 ? p : p.zyx); gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.); }`, `
    varying vec3 v; varying float a, w; void main() { vec3 c = a > 0. ? vec3(1., .93, .75) * 1.6 : vec3(1., .06, .1) * 1.4 * pow(clamp(1. + a * 2., 0., 1.), 2.) + vec3(.02, .02, .05); c = fogged(c, v); ${OUT} }`));
  m.frustumCulled = false; return m;
}
