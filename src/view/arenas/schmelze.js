// Schmelze: a steelworks with an orange glow, sparks and black smoke.
import * as THREE from 'three';
import { FIELD } from '../../shared/constants.js';
import { Builder, glow } from '../geo.js';
import { CLOUDS, LAYER, behindBoth, flakes, haze, puffs, shader, signs, sparks } from '../effects.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
const RING = [FIELD.x + 2.35, FIELD.z + 1.55], OVEN = [FIELD.x + 8.6, 6.2], LADLE = [FIELD.x + 6.6, 11.4];

// iron plates with rivets, tinted by heat
function surface(g, { W, H, PX, r }) {
  const a = PX * 3, b = PX * 2, blot = (x, y, s, c, o) => { const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); };
  for (let i = -1; i * a < W; i++) for (let k = 0; k * b < H; k++) {
    const x = i * a + (k % 2 ? a / 2 : 0), y = k * b, tone = 30 + r() * 13; g.fillStyle = `rgb(${tone + 7},${tone + 3},${tone + 3})`; g.fillRect(x, y, a, b);
    g.fillStyle = 'rgba(255,214,180,.07)'; g.fillRect(x + 4, y + 4, a - 8, 3); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x, y, a, 3); g.fillRect(x, y, 3, b);
    if (r() < 0.4) { g.strokeStyle = 'rgba(255,220,190,.055)'; g.lineWidth = 4; g.beginPath(); for (let u = 14; u < a - 10; u += 20) for (let v = 14; v < b - 10; v += 20) { const e = (u + v) / 20 % 2 < 1 ? 5 : -5; g.moveTo(x + u - 5, y + v - e); g.lineTo(x + u + 5, y + v + e); } g.stroke(); } // tread
    for (const [u, v] of [[12, 12], [a - 12, 12], [12, b - 12], [a - 12, b - 12], [a / 2, 12], [a / 2, b - 12]]) { g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(x + u + 1, y + v + 2, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(190,160,140,.4)'; g.beginPath(); g.arc(x + u, y + v, 3.4, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 46; i++) blot(r() * W, r() * H, 70 + r() * 170, '8,4,3', 0.36);
  for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * H, s = 60 + r() * 90; blot(x, y, s * 1.5, '64,70,140', 0.16); blot(x, y, s, '170,86,34', 0.2); } // colours of hot steel
  for (let i = 0; i < 150; i++) { const x = r() * W, y = r() < 0.5 ? r() * r() * 300 : H - r() * r() * 300, s = 2 + r() * 7; g.fillStyle = r() < 0.5 ? 'rgba(10,7,7,.8)' : 'rgba(120,98,88,.5)'; g.beginPath(); g.ellipse(x, y, s * 1.6, s, r() * 3, 0, 7); g.fill(); } // cold drops of slag
  g.lineWidth = 2; g.strokeStyle = 'rgba(200,170,150,.13)'; for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H, t = r() * 6, l = 30 + r() * 150; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
}
// the light of the hot metal on the rim of the field, and embers in the joints
function shine(g, { W, H, r }) {
  for (const [x, y, x2, y2, w, h] of [[0, 0, 0, 150, W, 150], [0, H, 0, H - 150, W, 150], [0, 0, 190, 0, 190, H], [W, 0, W - 190, 0, 190, H]]) { const q = g.createLinearGradient(x, y, x2, y2); q.addColorStop(0, 'rgba(255,98,20,.42)'); q.addColorStop(0.4, 'rgba(220,60,10,.14)'); q.addColorStop(1, 'rgba(180,40,0,0)'); g.fillStyle = q; g.fillRect(Math.min(x, x2), Math.min(y, y2), w, h); }
  g.lineWidth = 2.5; for (let i = 0; i < 70; i++) { let x = r() * W, y = r() < 0.5 ? r() * 90 : H - r() * 90; g.strokeStyle = `rgba(255,${90 + r() * 90},30,${0.3 + r() * 0.5})`; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 34; g.lineTo(x, y); } g.stroke(); }
}

// Molten metal: a channel around the field, two streams from the ovens into it. All drawn by distance to these lines.
function metal(root) {
  const p = [], index = [], quad = (x1, z1, x2, z2) => { const k = p.length / 3; p.push(x1, 0.07, z1, x2, 0.07, z1, x2, 0.07, z2, x1, 0.07, z2); index.push(k, k + 2, k + 1, k, k + 3, k + 2); };
  const X = FIELD.x + 0.4, Z = FIELD.z + 0.4, X2 = RING[0] + 2, Z2 = RING[1] + 1.9;
  for (const s of [-1, 1]) { quad(-X2, s * (Z + Z2) / 2 - (Z2 - Z) / 2, X2, s * (Z + Z2) / 2 + (Z2 - Z) / 2); quad(s * (X + X2) / 2 - (X2 - X) / 2, -Z, s * (X + X2) / 2 + (X2 - X) / 2, Z); for (const e of [-1, 1]) quad(Math.min(s * X2, s * (OVEN[0] - 1)), e * OVEN[1] - 1.8, Math.max(s * X2, s * (OVEN[0] - 1)), e * OVEN[1] + 1.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index);
  const m = new THREE.Mesh(g, shader('varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform sampler2D clouds; uniform float time; varying vec2 v; const vec2 RING = vec2(${RING[0].toFixed(2)}, ${RING[1].toFixed(2)});
    void main() {
      vec2 a = abs(v), q = a - RING; float ring = abs(length(max(q + .8, 0.)) + min(max(q.x, q.y) + .8, 0.) - .8), into = max(abs(a.y - ${OVEN[1].toFixed(2)}), RING.x - a.x), d = min(ring, into);
      vec2 way = into < ring ? vec2(-sign(v.x), 0.) : (q.x > q.y ? vec2(0., sign(v.x)) : vec2(-sign(v.y), 0.)); // where it flows
      vec2 u = v * .22 - way * time * .13; float n = texture2D(clouds, u).r * .6 + texture2D(clouds, u * 2.3 + .4 - way * time * .05).g * .6, crust = smoothstep(.52, .40, n) * .8;
      float hot = smoothstep(.46, .40, d + (n - .5) * .08), lip = smoothstep(.66, .62, d) * (1. - hot), air = exp(-max(d - .4, 0.) * 2.1) * (1. - smoothstep(1.2, 1.8, d));
      vec3 c = mix(vec3(1., .33, .04), vec3(1., .80, .34), smoothstep(.42, .72, n) * smoothstep(.45, .1, d)); c = mix(c, vec3(.34, .06, .02), crust);
      gl_FragColor = vec4(c * hot + vec3(.13, .08, .07) * lip + vec3(1., .34, .06) * air * .42 * (1. - hot), max(hot, lip));
    }`, { clouds: CLOUDS() }, { ...LAYER, side: THREE.DoubleSide })); m.renderOrder = 1; root.add(m); return m;
}

function works(root, solid) {
  const b = new Builder(), [X, Z] = OVEN, iron = '#3a2c28', dark = '#241a18', rust = '#6a3a26';
  b.box(0.6, 9, FIELD.z * 2 + 14, { color: '#1d1412', at: [X + 3.4, 2.5, 0] }); for (let i = -9; i <= 9; i++) b.box(0.4, 9, 0.35, { color: '#33231e', at: [X + 3, 2.5, i * 2.5] });
  for (const e of [-1, 1]) {
    const z = e * Z, turn = [0, 0, 1.05]; // the axis of the oven points up and to the field
    b.add(new THREE.CylinderGeometry(1.75, 2.35, 3.4, 16), { color: iron, at: [X + 0.6, 2.3, z], rot: turn }); b.add(new THREE.SphereGeometry(2.35, 16, 8), { color: dark, at: [X + 2, 1.5, z] });
    for (const [q, w] of [[-0.95, 0.17], [-0.1, 0.13], [0.7, 0.13]]) b.add(new THREE.TorusGeometry(1.86 + (q + 0.95) * 0.17, w, 6, 20), { color: q < -0.9 ? '#8a5638' : rust, at: [X + 0.6 + Math.sin(1.05) * q * 1.75, 2.3 - Math.cos(1.05) * q * 1.75, z], rot: [Math.PI / 2, -1.05, 0] });
    b.add(new THREE.CircleGeometry(1.52, 20), { color: glow('#ff9a30', 1.7), at: [X + 0.6 - Math.sin(1.05) * 1.74, 2.3 + Math.cos(1.05) * 1.74, z], rot: [-Math.PI / 2, -1.05, 0] }); b.add(new THREE.CircleGeometry(0.95, 18), { color: glow('#ffe2a0', 2), at: [X + 0.6 - Math.sin(1.05) * 1.77, 2.3 + Math.cos(1.05) * 1.77, z], rot: [-Math.PI / 2, -1.05, 0] });
    b.box(0.5, 1.5, 0.75, { color: glow('#ff9a30', 1.7), at: [X - 1.15, 1, z], rot: [0, 0, 0.35] }); // it runs over
    for (const s of [-1, 1]) { b.box(0.5, 4.4, 0.5, { color: rust, at: [X + 1.2, 1.4, z + s * 2.6] }); b.box(0.12, 0.7, 0.12, { color: glow('#ffb02e', 1.4), at: [X + 0.9, 3.4, z + s * 2.6] }); }
    // rails along the stream
    for (const s of [-1, 1]) b.box(4.2, 0.35, 0.22, { color: '#4a332a', at: [X - 3.2, 0.1, z + s * 0.78] });
  }
  b.box(0.5, 0.6, FIELD.z * 2 + 14, { color: rust, at: [LADLE[0], 7.6, 0] }); // the crane rail
  for (const z of [-19, 19]) b.add(new THREE.CylinderGeometry(1.4, 1.8, 9, 12), { color: iron, at: [X + 0.5, 3, z] });
  behindBoth(root, b.build(), solid());
}

function ladles(root, solid) {
  const b = new Builder(); // hangs from y = 0
  b.tube([[-4.1, 1.22, 1.22], [-4.25, 1.32, 1.32], [-4.4, 1.2, 1.2], [-6.1, 0.95, 0.95], [-6.3, 0.6, 0.6]], { color: '#4b3a34', seg: 14 }); b.add(new THREE.TorusGeometry(1.2, 0.1, 6, 18), { color: '#7a5140', at: [0, -5, 0], rot: [Math.PI / 2, 0, 0] });
  b.add(new THREE.CircleGeometry(1.16, 18), { color: glow('#ff8a24', 1.6), at: [0, -4.16, 0], rot: [-Math.PI / 2, 0, 0] }); b.add(new THREE.CircleGeometry(0.7, 9), { color: glow('#ffdf9a', 1.9), at: [0.1, -4.14, 0.1], rot: [-Math.PI / 2, 0, 0] });
  b.box(0.2, 0.2, 3, { color: '#8a5638', at: [0, -2.9, 0] }); for (const e of [-1, 1]) { b.box(0.16, 2.2, 0.16, { color: '#8a5638', at: [0, -3.95, e * 1.42] }); for (let i = 0; i < 9; i++) b.add(new THREE.TorusGeometry(0.15, 0.045, 5, 8), { color: '#6d6460', at: [0, -0.15 - i * 0.32, e * 0.5], rot: [0, i % 2 * Math.PI / 2, 0], scale: [0.8, 1.25, 1] }); }
  const m = new THREE.InstancedMesh(b.build(), solid(), 4); m.frustumCulled = false; root.add(m); return m;
}

const stencil = (big, small, ink) => (g, w, h) => {
  g.fillStyle = '#1c1310'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, 26); g.rect(0, h - 26, w, 26); g.clip(); g.fillStyle = '#ffb02e'; for (let x = -40; x < w; x += 56) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 28, h); g.lineTo(x + 28 + h, 0); g.lineTo(x + h, 0); g.fill(); } g.restore();
  g.fillStyle = ink; g.shadowColor = ink; g.shadowBlur = 16; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 78px "Arial Black",Impact,sans-serif'; g.fillText(big, w / 2, 82, w - 50); g.shadowBlur = 0; g.font = '700 30px "Courier New",monospace'; g.fillText(small, w / 2, 138, w - 50);
};

export default {
  theme: {
    back: '#120805', fog: ['#2a120a', 44, 96], hemi: ['#ffd2b0', '#6a2a18', 0.95], sun: ['#ffe6cc', 1.2],
    base: '#2b2624', gloss: 0x241c1a, surface, shine, paint: 'rgba(255,190,120,.15)', word: 'SCHMELZE', grid: '#3d1f14', wall: '#b98cff', post: '#ffb02e', lamp: '#ffd9a8', ground: '#1b1311', stand: '#271c18', visors: ['#ffb02e', '#ff7a3c', '#b98cff'],
  },
  build({ root, solid, spots }) {
    for (let i = spots.length - 1; i >= 0; i--) if (Math.abs(spots[i][0]) > FIELD.x + 2 && Math.abs(Math.abs(spots[i][2]) - OVEN[1]) < 1.35) spots.splice(i, 1); // nobody stands in the metal
    works(root, solid);
    signs(root, [['SCHMELZE', 'HELM AUF, HERZ AUS', '#ff9a3c', 0], ['HEISS!', 'NICHT ANFASSEN. DOCH.', '#ffd24a', 12.4], ['SCHICHT 3', 'UNFALLFREI SEIT: 0 TAGEN', '#ff6a3c', -12.4]].map(([a, c, ink, z]) => ({ draw: stencil(a, c, ink), at: [OVEN[0] + (z ? 1.6 : -0.6), z ? 4.4 : 3, z], size: [6.4, 2.4] })));
    const hot = metal(root), pots = ladles(root, solid);
    const soot = haze(root, { color: '#0b0605', alpha: 0.62, reach: 0.4, y: 0.5, scale: 0.05, speed: 0.02 });
    const smoke = puffs(root, 44, (i, r) => { const s = i % 2 ? 1 : -1, e = i % 4 < 2 ? 1 : -1; return i < 28 ? { at: [s * (OVEN[0] + r() * 1.5), 2.6, e * (OVEN[1] + (r() - 0.5) * 3)], go: [s * 0.4, 1.5 + r(), 0.3], life: 3 + r() * 1.5, from: 0.9, to: 4, color: '#120a09', alpha: 0.6 } : { at: [(r() - 0.5) * 54, 0.6, s * (FIELD.z + 4.5 + r() * 2)], go: [0.4, 1.1, s * 0.3], life: 4 + r() * 2, from: 1.4, to: 4.4, color: '#140b0a', alpha: 0.6 }; });
    const embers = flakes(root, 70, { color: '#ff9a3c', size: 0.085, speed: -1.1, alpha: 0.95, add: 1 });
    const fly = sparks(root, 150, (i, r) => { const s = i % 2 ? 1 : -1, e = i % 4 < 2 ? 1 : -1, oven = i < 96; return { at: oven ? [s * (OVEN[0] - 1), 2.9, e * OVEN[1] + (r() - 0.5) * 2] : [s * LADLE[0], 3.4, e * LADLE[1] + (r() - 0.5)], go: oven ? [-s * (1 + r() * 3.2), 2 + r() * 5, (r() - 0.5) * 5] : [(r() - 0.5) * 3, 3 + r() * 3.5, (r() - 0.5) * 3], life: 1 + r() * 0.5, phase: Math.floor(r() * 5) / 5 + r() * 0.12, color: r() < 0.5 ? '#ffc04a' : '#ff7a24' }; });
    return {
      update(dt, { clock, calm, low }) {
        const t = calm ? clock * 0.3 : clock; hot.material.uniforms.time.value = soot.time = smoke.time = t; embers.time = fly.time = clock;
        embers.mesh.visible = fly.mesh.visible = !calm; embers.mesh.geometry.instanceCount = low ? 30 : 70; fly.mesh.geometry.instanceCount = low ? 70 : 150; soot.mesh.visible = !low;
        for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, e = i < 2 ? 1 : -1, w = calm ? 0 : clock; pots.setMatrixAt(i, M.compose(P.set(s * LADLE[0], 7.4, e * (LADLE[1] - 0.6 + Math.sin(w * 0.16 + i) * 1)), Q.setFromEuler(E.set(Math.sin(w * 0.9 + i * 2) * 0.035, 0, Math.sin(w * 0.7 + i) * 0.03)), S)); } pots.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
