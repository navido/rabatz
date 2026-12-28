// What stands in the neon city: one building of its own for every arena, the train and the helicopter. Built around 0, 0.
import * as THREE from 'three';
import { tower } from './city-tower.js';
import { Builder, glow } from './geo.js';

const pillar = (b, x, z, h, r, color, top = r, y = 0, n = 10) => b.add(new THREE.CylinderGeometry(top, r, h, n), { color, at: [x, y + h / 2, z] });
const block = (b, x, z, w, h, d, color, y = 0) => b.box(w, h, d, { color, at: [x, y + h / 2, z] });
const ring = (b, x, y, z, r, w, color, rot = [Math.PI / 2, 0, 0], n = 24) => b.add(new THREE.TorusGeometry(r, w, 6, n), { color, at: [x, y, z], rot });
// a frame of light around a box
const frame = (b, x, y, z, w, d, color, t = 0.06) => { for (const s of [-1, 1]) { b.box(w + t, t, t, { color, at: [x, y, z + s * d / 2] }); b.box(t, t, d + t, { color, at: [x + s * w / 2, y, z] }); } };

export const LANDMARKS = {
  // a tower full of people. The field on its roof is in city-roof.js
  dach: tower,
  // a cold store: white boxes, cooling towers, ice on every edge
  kuehl(b, c) {
    for (const s of [-1, 1]) block(b, s * 1.625, 0, 1.75, 1.8, 3.4, '#5c7584'); block(b, 0, 0, 1.5, 0.55, 3.4, '#5c7584', 1.25); block(b, 0, -1.4, 1.5, 1.25, 0.6, '#5c7584');
    // the cold hall behind the gate
    b.box(1.5, 0.02, 2.8, { color: '#56798a', at: [0, 0.02, 0.3] }); for (const s of [-1, 1]) { b.box(0.03, 1.25, 2.7, { color: '#3d6478', at: [s * 0.74, 0.62, 0.3] }); for (let i = 0; i < 6; i++) b.box(0.03, 1.15, 0.04, { color: glow('#8fe2ff', 0.8), at: [s * 0.715, 0.6, 1.4 - i * 0.45] }); b.box(0.03, 0.03, 2.7, { color: '#c9d8e0', at: [s * 0.45, 1.17, 0.3] }); }
    b.box(1.1, 0.8, 0.02, { color: glow('#8fdcf5', 0.22), at: [0, 0.6, -1.08] }); for (let i = 0; i < 5; i++) b.box(0.03, 0.8, 0.03, { color: '#24414f', at: [-0.5 + i * 0.25, 0.6, -1.06] });
    // two lorries at the ramps, ice that breaks out of the roof
    for (const s of [-1, 1]) { block(b, s * 1.6, 2.45, 0.42, 0.42, 0.95, '#7d93a1', 0.1); block(b, s * 1.6, 3.02, 0.4, 0.32, 0.22, s < 0 ? '#c23327' : '#1d56b8', 0.08); b.box(0.44, 0.05, 0.7, { color: glow(c, 0.9), at: [s * 1.6, 0.36, 2.45] }); for (const e of [-1, 1]) { b.box(0.07, 0.05, 0.02, { color: glow('#fff6d8', 1.8), at: [s * 1.6 + e * 0.13, 0.16, 3.14] }); for (const z of [2.15, 2.75, 3]) b.box(0.05, 0.12, 0.12, { color: '#0d1216', at: [s * 1.6 + e * 0.19, 0.06, z] }); } }
    for (const [x, y, z, h, a, k] of [[-2.2, 1.8, 1.2, 0.9, 0.3, 0.2], [-2.35, 1.8, 0.85, 0.6, 0.6, -0.3], [-1.95, 1.8, 1.35, 0.5, -0.4, 0.4], [2.3, 1.8, 1.4, 0.7, -0.35, 0.1], [0.3, 2.6, -1.1, 0.8, 0.2, -0.2], [-2.6, 0, 0.6, 0.8, 0.35, 0.1], [2.65, 0, -0.6, 1, -0.3, -0.1]]) b.add(new THREE.ConeGeometry(0.17, h, 5), { color: glow('#7fd8ff', 0.42), at: [x, y + h * 0.4, z], rot: [k, 0, a] });
    block(b, -1, -0.3, 2.6, 0.8, 2.2, '#76909e', 1.8); frame(b, 0, 1.84, 0, 5, 3.4, glow(c, 1.2)); frame(b, -1, 2.64, -0.3, 2.6, 2.2, glow(c, 0.9));
    for (let i = 0; i < 17; i++) for (const s of [-1, 1]) if (s < 0 || Math.abs(i - 8) > 2) b.box(0.05, 1.7, 0.05, { color: '#465c69', at: [-2.4 + i * 0.3, 0.9, s * 1.72] });
    for (const s of [-1, 1]) b.box(0.09, 1.3, 0.09, { color: glow('#ffffff', 1.4), at: [s * 0.78, 0.65, 1.8] }); b.box(1.65, 0.09, 0.09, { color: glow('#ffffff', 1.4), at: [0, 1.32, 1.8] }); b.box(1.3, 0.05, 0.02, { color: glow(c, 1.6), at: [0, 0.1, 1.8] });
    for (const x of [-1.8, 1.8]) { block(b, x, 1.73, 0.75, 0.8, 0.08, '#dbe7ee'); b.box(0.75, 0.06, 0.06, { color: glow('#ffc65c', 1.2), at: [x, 0.9, 1.78] }); }
    for (const [x, z] of [[1.3, -0.7], [2, 0.6]]) { b.tube([[3.6, 0.5, 0.5], [3, 0.4, 0.4], [2.4, 0.46, 0.46], [1.8, 0.62, 0.62]].map(([y, r]) => [y, r, r, x, z]), { color: '#93a9b6', seg: 12 }); ring(b, x, 3.6, z, 0.5, 0.05, glow(c, 1.6)); ring(b, x, 2.4, z, 0.47, 0.03, glow('#3f97ff', 1.2)); }
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) { const h = 0.16 + ((i * 37 + s * 5) % 11) * 0.035; if (Math.abs(-2.45 + i * 0.196) < 0.9 && s > 0) continue; b.add(new THREE.ConeGeometry(0.06, h, 5), { color: '#eafaff', at: [-2.45 + i * 0.196, 1.78 - h / 2, s * 1.75], rot: [Math.PI, 0, 0] }); }
    for (const [x, z, s] of [[-2.8, 1.7, 0.45], [2.9, 1.6, 0.42], [-2.8, -1.8, 0.45], [2.4, 2.2, 0.3]]) b.box(s, s * 0.8, s, { color: glow('#4aa8d8', 0.35), at: [x, s * 0.4, z], rot: [0, x, 0] });
  },
  // a station below a round roof. The line goes through it
  linie(b, c) {
    b.add(new THREE.CylinderGeometry(1.7, 1.7, 4.6, 20, 1, true, 0, Math.PI), { color: '#3f5a4c', at: [0, 0.75, 0], rot: [0, 0, Math.PI / 2], scale: [1, 1, 1] });
    for (const s of [-1, 1]) block(b, 0, s * 1.7, 4.6, 0.9, 0.3, '#5c6354');
    for (let i = 0; i <= 6; i++) { const x = -2.3 + i * 4.6 / 6, pts = 12; for (let k = 0; k < pts; k++) { const a = (k + 0.5) / pts * Math.PI; b.box(0.09, 0.47, 0.09, { color: i % 6 ? '#8f957f' : glow(c, 1.5), at: [x, 0.75 + Math.sin(a) * 1.73, Math.cos(a) * 1.73], rot: [Math.PI / 2 - a + Math.PI / 2, 0, 0] }); } }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.5, 0.2, 0.04, { color: glow(i % 2 ? '#2fe39a' : '#f3efd2', 0.8), at: [-1.9 + i * 0.76, 0.5, s * 1.87] });
    for (const x of [-1, 1]) { for (const s of [-1, 1]) block(b, x * 2.5, s * 1.17, 0.5, 0.62, 1.5, '#2a2f29'); for (let i = 0; i < 7; i++) if (i !== 3) b.box(0.52, 0.12, 0.26, { color: i % 2 ? '#15150f' : glow('#d6a414', 0.7), at: [x * 2.5, 0.6, -1.65 + i * 0.55] }); }
    pillar(b, 0, 2.6, 1.9, 0.1, '#4a5246'); ring(b, 0, 2.75, 2.6, 0.85, 0.16, glow(c, 1.5), [0, 0, 0]); // the big zero
    // a second zero stands around the track: the trains drive through it, and so does the helicopter
    b.add(new THREE.TorusGeometry(1.12, 0.12, 8, 30), { color: glow(c, 1.5), at: [3.05, 1.5, 0], rot: [0, Math.PI / 2, 0] }); b.add(new THREE.TorusGeometry(1.26, 0.03, 6, 30), { color: glow('#2fe39a', 1.3), at: [3.05, 1.5, 0], rot: [0, Math.PI / 2, 0] }); for (const s of [-1, 1]) block(b, 3.05, s * 1.22, 0.16, 1.4, 0.16, '#4a5246');
    // inside: platforms, lamps, posters and people who wait since years
    for (const s of [-1, 1]) {
      block(b, 0, s * 1.05, 4.5, 0.62, 1.1, '#4c5245'); b.box(4.5, 0.02, 0.07, { color: glow('#ffd22e', 0.9), at: [0, 0.64, s * 0.54] }); b.box(4.4, 0.05, 0.05, { color: glow('#fff2c0', 1.2), at: [0, 2.15, s * 0.6] });
      for (let i = 0; i < 6; i++) b.box(0.5, 0.36, 0.03, { color: glow(['#ff6a4a', '#7fe0ff', '#f3efd2', '#2fe39a'][(i + (s > 0 ? 1 : 0)) % 4], 0.5), at: [-1.9 + i * 0.76, 1.12, s * 1.5] });
      for (let i = 0; i < 11; i++) { const x = -2 + i * 0.4 + (i * 7 % 3) * 0.06, z = s * (0.72 + (i * 5 % 4) * 0.13); b.box(0.09, 0.28, 0.08, { color: ['#59463a', '#39505c', '#6a5a2e'][i % 3], at: [x, 0.77, z] }); b.ball(0.045, { color: '#8a7a68', at: [x, 0.95, z] }, 6, 4); b.box(0.03, 0.02, 0.06, { color: glow(i % 2 ? c : '#2fe39a', 1.2), at: [x, 0.955, z - s * 0.02] }); }
    }
  },
  // a smelter: chimneys, an open furnace, liquid metal on the ground
  schmelze(b, c) {
    block(b, -1.1, 0.1, 1.2, 1.5, 3, '#3a2620'); block(b, 1.5, 0.1, 1.2, 1.5, 3, '#3a2620'); block(b, 0.2, 0.1, 1.4, 0.45, 3, '#3a2620', 1.05); block(b, 0.2, -0.8, 1.4, 1.05, 1.2, '#3a2620');
    // the furnace behind the gate: hot bricks and rollers. The fire in it moves, see city-show.js
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) b.box(0.03, 0.2, 0.25, { color: glow(['#ff4a10', '#ff7a1f', '#c8300a'][(i * 3 + k) % 3], 0.28 + i * 0.09), at: [0.2 + s * 0.69, 0.14 + k * 0.25, 1.42 - i * 0.29] }); for (let i = 0; i < 8; i++) b.add(new THREE.CylinderGeometry(0.045, 0.045, 1.3, 7), { color: i % 2 ? '#5b3a30' : glow('#ff6a1a', 0.5), at: [0.2, 0.05, 1.5 - i * 0.2], rot: [0, 0, Math.PI / 2] }); for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.94; b.box(0.68, 0.7, 3, { color: '#4a2f27', at: [x, 1.6, 0.1], rot: [0, 0, 0.42] }); b.box(0.05, 0.5, 2.7, { color: glow('#ff8a2a', 1.1), at: [x + 0.4, 1.68, 0.1] }); }
    for (const s of [-1, 1]) b.box(0.1, 1.3, 0.14, { color: glow('#ffd24a', 1.5), at: [0.2 + s * 0.82, 0.65, 1.68] });
    for (const [x, z, h, r] of [[-2.3, -1.4, 5.4, 0.3], [-1.4, -1.9, 4.5, 0.26], [2.5, -1.3, 4.9, 0.28]]) { pillar(b, x, z, h, r, '#5b3a30', r * 0.72, 0, 12); for (const k of [0.62, 0.8]) ring(b, x, h * k, z, r * 0.88, 0.035, '#d8cfc4'); ring(b, x, h, z, r * 0.74, 0.06, glow(c, 1.8)); }
    b.tube([[2.9, 0.4, 0.4, -2.5, 0.9], [2.2, 0.62, 0.62, -2.5, 0.9], [1, 0.8, 0.8, -2.5, 0.9], [0, 0.7, 0.7, -2.5, 0.9]], { color: '#6a3a2c', seg: 12 }); ring(b, -2.5, 2.9, 0.9, 0.4, 0.08, glow('#ffb347', 1.8)); ring(b, -2.5, 1, 0.9, 0.81, 0.04, glow(c, 1.3)); b.box(2, 0.14, 0.3, { color: '#7a4a38', at: [-1.7, 2.2, 0.3], rot: [0, 0.5, 0.35] });
    // walks, tanks and a crane with a hook
    for (const s of [-1, 1]) { b.box(3.8, 0.03, 0.18, { color: '#6a4a3c', at: [0.2, 1.5, 0.1 + s * 1.56] }); for (let i = 0; i < 13; i++) b.box(0.02, 0.14, 0.02, { color: '#8a5a44', at: [-1.65 + i * 0.31, 1.58, 0.1 + s * 1.64] }); b.box(3.8, 0.02, 0.02, { color: glow('#ffb02e', 0.6), at: [0.2, 1.65, 0.1 + s * 1.64] }); }
    for (const [x, z] of [[2.55, 0.1], [2.55, 0.75]]) { b.tube([[1.25, 0.05, 0.05, x, z], [1.12, 0.27, 0.27, x, z], [0.15, 0.27, 0.27, x, z]], { color: '#6b3b2a', seg: 12 }); ring(b, x, 0.85, z, 0.28, 0.02, glow('#ffd24a', 1)); }
    block(b, -2.95, 1.75, 0.12, 3.9, 0.12, '#8a6a2e'); b.box(2.6, 0.1, 0.1, { color: '#c9962e', at: [-1.85, 3.9, 1.75] }); for (let i = 0; i < 12; i++) b.box(0.03, 0.17, 0.03, { color: i % 2 ? '#1a1410' : '#c9962e', at: [-2.85 + i * 0.2, 3.8, 1.75], rot: [0, 0, i % 2 ? 0.7 : -0.7] }); b.box(0.015, 0.75, 0.015, { color: '#b8a898', at: [-1.5, 3.5, 1.75] });
  },
  // a television tower with dishes, a ball with the studio, screens at its foot
  kanal(b, c) {
    block(b, 0, 0, 4.2, 0.9, 3.4, '#2a2230'); frame(b, 0, 0.93, 0, 4.2, 3.4, glow(c, 1.4)); block(b, 0, 0, 2.6, 0.6, 2.2, '#3a2c3f', 0.9);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(0.85, 0.52, 0.03, { color: glow(['#ff4060', '#ffcf5a', '#e8e8ff', '#ff6a80'][(i + (s > 0 ? 0 : 2)) % 4], 0.8), at: [-1.5 + i, 0.46, s * 1.72] });
    b.tube([[8.2, 0.05, 0.05], [6.2, 0.14, 0.14], [4, 0.24, 0.24], [1.5, 0.6, 0.6]], { color: '#6d6a7c', seg: 10 }); for (let i = 0; i < 3; i++) { const a = i * 2.0944; b.box(0.13, 2.6, 0.13, { color: '#8d8898', at: [Math.sin(a) * 0.95, 1.8, Math.cos(a) * 0.95], rot: [-Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4] }); }
    b.ball(1.05, { color: '#54405a', at: [0, 5, 0], scale: [1, 0.78, 1] }, 20, 12); b.add(new THREE.CylinderGeometry(0.62, 0.68, 0.4, 32, 1, true), { color: '#8d889c', at: [0, 5, 0.86], rot: [Math.PI / 2, 0, 0] }); ring(b, 0, 5, 1.06, 0.62, 0.055, '#a9a5ba', [0, 0, 0], 32); ring(b, 0, 5, 1.09, 0.56, 0.025, glow(c, 1.7), [0, 0, 0], 32); ring(b, 0, 5.66, 0, 0.6, 0.03, glow('#ffffff', 1.1)); for (let i = 0; i < 26; i++) { const a = 0.75 + i * 0.184; b.box(0.09, 0.13, 0.03, { color: glow(i % 4 ? '#ffd9a0' : '#ff6a80', 0.6), at: [Math.sin(a) * 1.01, 5.2, Math.cos(a) * 1.01], rot: [0, a, 0] }); } // the ball is an eye that looks at the city ring(b, 0, 4, 0, 0.55, 0.06, glow('#ffcf5a', 1.2));
    // lorries of the crew, and people who want to get in
    for (const [x, z, a] of [[-2.6, 1.2, 0.4], [2.65, 0.7, -0.3]]) { b.box(0.4, 0.4, 0.85, { color: '#d8d6e4', at: [x, 0.28, z], rot: [0, a, 0] }); b.box(0.42, 0.08, 0.7, { color: glow(c, 1.1), at: [x, 0.33, z], rot: [0, a, 0] }); b.add(new THREE.SphereGeometry(0.17, 10, 5, 0, Math.PI * 2, 0, 1.1), { color: '#c9c6d8', at: [x, 0.66, z], rot: [-2.2, a, 0] }); }
    for (let i = 0; i < 46; i++) { const x = -1.6 + (i * 37 % 100) / 31, z = 2 + (i * 53 % 100) / 105; if (Math.hypot(x, z) > 3.3) continue; b.box(0.06, 0.16, 0.05, { color: i % 3 ? '#4a3d58' : '#7d1428', at: [x, 0.08, z] }); b.box(0.045, 0.016, 0.055, { color: glow(i % 2 ? c : '#ffffff', 1), at: [x, 0.145, z] }); }
    for (const y of [6.6, 7.4, 8.2]) b.ball(0.1, { color: glow('#ff2020', 2), at: [0, y, 0] }, 8, 6);
    for (const [x, y, z, s, turn] of [[-1.5, 1.8, 0.7, 0.55, -0.5], [1.5, 1.8, 0.7, 0.55, 0.5], [0.5, 3.2, 0.3, 0.32, 0.9], [-0.5, 3.6, 0.2, 0.28, -0.8]]) { b.add(new THREE.SphereGeometry(s, 14, 6, 0, Math.PI * 2, 0, 1.1), { color: '#9a96aa', at: [x, y, z], rot: [-2, turn, 0] }); b.ball(s * 0.16, { color: glow(c, 1.8), at: [x + Math.sin(turn) * s * 0.8, y + s * 0.35, z + Math.cos(turn) * s * 0.7] }, 6, 5); }
  },
};
export function buildLandmark(id, color) { const b = new Builder(); LANDMARKS[id](b, color); return b.build(); }

// One wagon of the train on the line
export function buildWagon() {
  const b = new Builder(); b.box(1.7, 0.42, 0.42, { color: '#c9a21e', at: [0, 0.27, 0] }); b.box(1.72, 0.08, 0.44, { color: '#1c1f1a', at: [0, 0.12, 0] });
  for (const x of [-0.55, 0.55]) { b.box(0.34, 0.06, 0.26, { color: '#3a3f36', at: [x, 0.5, 0] }); for (let i = 0; i < 4; i++) b.box(0.03, 0.02, 0.22, { color: '#8f957f', at: [x - 0.12 + i * 0.08, 0.535, 0] }); } b.add(new THREE.TorusGeometry(0.12, 0.025, 5, 16), { color: '#15150f', at: [0, 0.485, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1.3, 1] }); for (const s of [-1, 1]) b.box(1.6, 0.012, 0.03, { color: glow('#ff8420', 0.9), at: [0, 0.485, s * 0.18] }); // the roof: the helicopter looks down on it
  for (const s of [-1, 1]) { b.box(1.5, 0.13, 0.02, { color: glow('#fff3c4', 1.1), at: [0, 0.34, s * 0.215] }); for (const z of [-0.12, 0.12]) b.box(0.03, 0.07, 0.09, { color: glow(s > 0 ? '#ffffff' : '#ff2030', 1.7), at: [s * 0.86, 0.2, z] }); }
  return b.build();
}
// The helicopter: a short, heavy thing with two rotors in rings. It looks along +z.
export function buildHeli(color) {
  const b = new Builder(); b.ball(0.34, { color: '#2a2f45', scale: [0.8, 0.75, 1.35] }, 10, 7); b.box(0.36, 0.17, 0.3, { color: glow('#7fe8ff', 0.8), at: [0, 0.08, 0.32], rot: [-0.5, 0, 0] });
  b.box(0.12, 0.12, 0.9, { color: '#39405c', at: [0, 0.08, -0.65] }); b.box(0.04, 0.42, 0.26, { color, at: [0, 0.26, -1.02], rot: [-0.4, 0, 0] }); b.box(0.5, 0.05, 0.16, { color, at: [0, 0.1, -1] });
  for (const s of [-1, 1]) { b.box(0.42, 0.07, 0.2, { color: '#39405c', at: [s * 0.42, 0.14, 0] }); b.add(new THREE.TorusGeometry(0.44, 0.045, 6, 18), { color: glow(color, 1.1), at: [s * 0.8, 0.18, 0], rot: [Math.PI / 2, 0, 0] }); b.box(0.05, 0.05, 0.75, { color: '#596080', at: [s * 0.2, -0.33, 0] }); b.box(0.06, 0.1, 0.06, { color: glow(s < 0 ? '#ff2030' : '#2fe39a', 2), at: [s * 1.24, 0.18, 0] }); }
  b.ball(0.08, { color: glow('#ffffff', 2), at: [0, -0.22, 0.34] }, 8, 6);
  return b.build();
}
export function buildBlades() { const b = new Builder(); for (let i = 0; i < 3; i++) b.box(0.8, 0.015, 0.06, { color: '#aeb6d6', rot: [0, i * 1.0472, 0] }); return b.build(); }
