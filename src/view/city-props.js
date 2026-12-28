// What stands in the neon city: one building of its own for every arena, the train and the helicopter. Built around 0, 0.
import * as THREE from 'three';
import { Builder, glow } from './geo.js';

const pillar = (b, x, z, h, r, color, top = r, y = 0, n = 10) => b.add(new THREE.CylinderGeometry(top, r, h, n), { color, at: [x, y + h / 2, z] });
const block = (b, x, z, w, h, d, color, y = 0) => b.box(w, h, d, { color, at: [x, y + h / 2, z] });
const ring = (b, x, y, z, r, w, color, rot = [Math.PI / 2, 0, 0], n = 24) => b.add(new THREE.TorusGeometry(r, w, 6, n), { color, at: [x, y, z], rot });
// a frame of light around a box
const frame = (b, x, y, z, w, d, color, t = 0.06) => { for (const s of [-1, 1]) { b.box(w + t, t, t, { color, at: [x, y, z + s * d / 2] }); b.box(t, t, d + t, { color, at: [x + s * w / 2, y, z] }); } };

export const LANDMARKS = {
  // a tower, and the field lies on its roof
  dach(b, c) {
    block(b, 0, 0, 3, 5, 2.4, '#1a1b2e'); block(b, 0, 0, 3.6, 0.9, 3, '#23253c'); frame(b, 0, 0.92, 0, 3.6, 3, glow('#ff2e7e', 0.9));
    for (let i = 0; i < 9; i++) { const y = 1.25 + i * 0.4; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { if ((i * 7 + k * 3 + s) % 4 === 0) continue; const tone = glow(['#ffcf7a', '#7fd6ff', '#ff6fb0', '#a98bff'][(i + k * 2) % 4], 0.45); b.box(0.42, 0.13, 0.03, { color: tone, at: [-1.16 + k * 0.58, y, s * 1.21] }); b.box(0.03, 0.13, 0.34, { color: tone, at: [s * 1.51, y, -0.92 + k * 0.46] }); } }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(0.07, 4.9, 0.07, { color: glow(c, 1), at: [x * 1.52, 2.5, z * 1.22] }); b.box(0.12, 1.3, 0.12, { color: '#39405c', at: [x * 1.8, 4.6, z * 1.2], rot: [0, 0, -x * 0.6] }); }
    block(b, 0, 0, 4.8, 0.25, 3.2, '#2b3050', 5); block(b, 0, 0, 3.7, 0.04, 2.1, '#262a3b', 5.25); frame(b, 0, 5.36, 0, 3.7, 2.1, glow(c, 1.6), 0.09); frame(b, 0, 5.2, 0, 4.8, 3.2, glow('#ff2e7e', 1));
    b.box(0.05, 0.03, 2.1, { color: glow(c, 1.2), at: [0, 5.31, 0] }); for (const s of [-1, 1]) { ring(b, s * 1.85, 5.3, 0, 0.62, 0.03, glow(s < 0 ? '#c6ff2e' : '#ff2e7e', 1.3)); b.box(0.12, 0.35, 0.6, { color: glow(s < 0 ? '#c6ff2e' : '#ff2e7e', 1.3), at: [s * 1.92, 5.45, 0] }); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { block(b, x * 2.15, z * 1.35, 0.07, 1, 0.07, '#4a5270', 5.2); b.box(0.42, 0.18, 0.08, { color: glow('#dff2ff', 1.5), at: [x * 2.12, 6.2, z * 1.33], rot: [z * 0.6, 0, 0] }); }
  },
  // a cold store: white boxes, cooling towers, ice on every edge
  kuehl(b, c) {
    block(b, 0, 0, 5, 1.8, 3.4, '#5c7584'); block(b, -1, -0.3, 2.6, 0.8, 2.2, '#76909e', 1.8); frame(b, 0, 1.84, 0, 5, 3.4, glow(c, 1.2)); frame(b, -1, 2.64, -0.3, 2.6, 2.2, glow(c, 0.9));
    for (let i = 0; i < 17; i++) for (const s of [-1, 1]) b.box(0.05, 1.7, 0.05, { color: '#465c69', at: [-2.4 + i * 0.3, 0.9, s * 1.72] });
    block(b, 0, 1.73, 1.5, 1.25, 0.1, '#16303d'); for (const s of [-1, 1]) b.box(0.09, 1.3, 0.09, { color: glow('#ffffff', 1.4), at: [s * 0.78, 0.65, 1.8] }); b.box(1.65, 0.09, 0.09, { color: glow('#ffffff', 1.4), at: [0, 1.32, 1.8] }); b.box(1.3, 0.05, 0.02, { color: glow(c, 1.6), at: [0, 0.1, 1.8] });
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
    for (const x of [-1, 1]) { block(b, x * 2.5, 0, 0.5, 0.62, 3.8, '#2a2f29'); for (let i = 0; i < 7; i++) b.box(0.52, 0.12, 0.26, { color: i % 2 ? '#15150f' : glow('#d6a414', 0.7), at: [x * 2.5, 0.6, -1.65 + i * 0.55] }); }
    pillar(b, 0, 2.6, 1.9, 0.1, '#4a5246'); ring(b, 0, 2.75, 2.6, 0.85, 0.16, glow(c, 1.5), [0, 0, 0]); // the big zero
  },
  // a smelter: chimneys, an open furnace, liquid metal on the ground
  schmelze(b, c) {
    block(b, 0.2, 0.1, 3.8, 1.5, 3, '#3a2620'); for (let i = 0; i < 4; i++) { const x = -1.2 + i * 0.94; b.box(0.68, 0.7, 3, { color: '#4a2f27', at: [x, 1.6, 0.1], rot: [0, 0, 0.42] }); b.box(0.05, 0.5, 2.7, { color: glow('#ff8a2a', 1.1), at: [x + 0.4, 1.68, 0.1] }); }
    block(b, 0.2, 1.62, 1.6, 1.2, 0.08, '#140806'); b.box(1.4, 0.95, 0.03, { color: glow('#ff5a14', 1), at: [0.2, 0.55, 1.67] }); for (const s of [-1, 1]) b.box(0.1, 1.3, 0.14, { color: glow('#ffd24a', 1.5), at: [0.2 + s * 0.82, 0.65, 1.68] });
    for (const [x, z, h, r] of [[-2.3, -1.4, 5.4, 0.3], [-1.4, -1.9, 4.5, 0.26], [2.5, -1.3, 4.9, 0.28]]) { pillar(b, x, z, h, r, '#5b3a30', r * 0.72, 0, 12); for (const k of [0.62, 0.8]) ring(b, x, h * k, z, r * 0.88, 0.035, '#d8cfc4'); ring(b, x, h, z, r * 0.74, 0.06, glow(c, 1.8)); }
    b.tube([[2.9, 0.4, 0.4, -2.5, 0.9], [2.2, 0.62, 0.62, -2.5, 0.9], [1, 0.8, 0.8, -2.5, 0.9], [0, 0.7, 0.7, -2.5, 0.9]], { color: '#6a3a2c', seg: 12 }); ring(b, -2.5, 2.9, 0.9, 0.4, 0.08, glow('#ffb347', 1.8)); ring(b, -2.5, 1, 0.9, 0.81, 0.04, glow(c, 1.3)); b.box(2, 0.14, 0.3, { color: '#7a4a38', at: [-1.7, 2.2, 0.3], rot: [0, 0.5, 0.35] });
    for (const [x, z, w, d] of [[-1.3, 2.3, 2.9, 0.22], [0.1, 2.75, 0.22, 1.1], [2.2, 2, 0.22, 1.5], [1.15, 2.6, 2.2, 0.2]]) b.box(w, 0.06, d, { color: glow('#ff7a1f', 1.5), at: [x, 0.03, z] });
  },
  // a television tower with dishes, a ball with the studio, screens at its foot
  kanal(b, c) {
    block(b, 0, 0, 4.2, 0.9, 3.4, '#2a2230'); frame(b, 0, 0.93, 0, 4.2, 3.4, glow(c, 1.4)); block(b, 0, 0, 2.6, 0.6, 2.2, '#3a2c3f', 0.9);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(0.85, 0.52, 0.03, { color: glow(['#ff4060', '#ffcf5a', '#e8e8ff', '#ff6a80'][(i + (s > 0 ? 0 : 2)) % 4], 0.8), at: [-1.5 + i, 0.46, s * 1.72] });
    b.tube([[8.2, 0.05, 0.05], [6.2, 0.14, 0.14], [4, 0.24, 0.24], [1.5, 0.6, 0.6]], { color: '#6d6a7c', seg: 10 }); for (let i = 0; i < 3; i++) { const a = i * 2.0944; b.box(0.13, 2.6, 0.13, { color: '#8d8898', at: [Math.sin(a) * 0.95, 1.8, Math.cos(a) * 0.95], rot: [-Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4] }); }
    b.ball(1.05, { color: '#54405a', at: [0, 5, 0], scale: [1, 0.78, 1] }, 20, 12); ring(b, 0, 5, 0, 1.12, 0.1, glow(c, 1.7)); ring(b, 0, 5.38, 0, 0.9, 0.035, glow('#ffffff', 1.2)); ring(b, 0, 4.62, 0, 0.9, 0.035, glow('#ffffff', 1.2)); ring(b, 0, 4, 0, 0.55, 0.06, glow('#ffcf5a', 1.2));
    b.box(0.6, 0.42, 0.1, { color: glow('#fff0f4', 1.3), at: [0, 5, 1.03] });
    for (const y of [6.6, 7.4, 8.2]) b.ball(0.1, { color: glow('#ff2020', 2), at: [0, y, 0] }, 8, 6);
    for (const [x, y, z, s, turn] of [[-1.5, 1.8, 0.7, 0.55, -0.5], [1.5, 1.8, 0.7, 0.55, 0.5], [0.5, 3.2, 0.3, 0.32, 0.9], [-0.5, 3.6, 0.2, 0.28, -0.8]]) { b.add(new THREE.SphereGeometry(s, 14, 6, 0, Math.PI * 2, 0, 1.1), { color: '#9a96aa', at: [x, y, z], rot: [-2, turn, 0] }); b.ball(s * 0.16, { color: glow(c, 1.8), at: [x + Math.sin(turn) * s * 0.8, y + s * 0.35, z + Math.cos(turn) * s * 0.7] }, 6, 5); }
  },
};
export function buildLandmark(id, color) { const b = new Builder(); LANDMARKS[id](b, color); return b.build(); }

// One wagon of the train on the line
export function buildWagon() {
  const b = new Builder(); b.box(1.7, 0.42, 0.42, { color: '#c9a21e', at: [0, 0.27, 0] }); b.box(1.72, 0.08, 0.44, { color: '#1c1f1a', at: [0, 0.12, 0] });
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
