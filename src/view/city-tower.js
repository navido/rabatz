// The tower below Dach 44: "Block 44", three old houses on top of each other, full of people. Built around 0, 0, in units of the city.
import * as THREE from 'three';
import { ROOF } from './city-plan.js';
import { glow } from './geo.js';
import { dice } from './tools.js';

const WARM = ['#ffcf7a', '#ffb45a', '#fff1c9', '#ffcf7a', '#7fd6ff', '#ff6fb0'], CLOTH = ['#b8413a', '#c9c3a8', '#3f7f8c', '#c6a22e', '#7a5aa8'];
// the three houses: [x, z, width, depth, from, to, wall, edge]
export const BLOCKS = [[0, 0, 3, 2.3, 0.85, 2.15, '#2f2a44', '#ff2e7e'], [0.12, -0.08, 2.5, 1.9, 2.15, 3.5, '#23384a', '#2ff5d8'], [-0.06, 0.02, 3.1, 2.3, 3.6, 4.9, '#40293a', '#ffab2e']];
export const LIFT = [1.72, 0.85]; // x, z of the glass shaft

export function tower(b, c) {
  const r = dice(44), Y = ROOF.y - 0.09, bar = (x, y, z, w, h, d, color, rot) => b.box(w, h, d, { color, at: [x, y, z], rot });
  // the four sides of a house: put(along, y, out) gives a place on the wall, turn is its direction
  const sides = ([x, z, w, d], each) => { for (const [turn, wide, deep] of [[0, w, d], [Math.PI / 2, d, w], [Math.PI, w, d], [-Math.PI / 2, d, w]]) { const s = Math.sin(turn), k = Math.cos(turn); each((a, y, out) => [x + s * (deep / 2 + out) + k * a, y, z + k * (deep / 2 + out) - s * a], turn, wide); } };
  for (const h of BLOCKS) {
    const [x, z, w, d, low, high, wall, edge] = h; bar(x, (low + high) / 2, z, w, high - low, d, wall); bar(x, high, z, w + 0.16, 0.05, d + 0.16, '#141626');
    sides(h, (put, turn, wide) => {
      bar(...put(0, high - 0.03, 0.09), wide + 0.2, 0.025, 0.02, glow(edge, 1.1), [0, turn, 0]);
      const n = Math.floor((wide - 0.2) / 0.2), rows = Math.floor((high - low - 0.12) / 0.2);
      for (let j = 0; j < rows; j++) { const y = low + 0.17 + j * 0.2; bar(...put(0, y - 0.085, 0.006), wide, 0.014, 0.012, '#15172a', [0, turn, 0]);
        for (let i = 0; i < n; i++) {
          const a = (i - (n - 1) / 2) * 0.2, q = r(), lit = q < 0.46; b.add(new THREE.PlaneGeometry(0.115, 0.115), { color: lit ? glow(WARM[Math.floor(r() * 6)], 0.25 + r() * 0.6) : '#0d1626', at: put(a, y, 0.004), rot: [0, turn, 0] });
          if (lit && q < 0.12) bar(...put(a + 0.02, y - 0.02, 0.008), 0.03, 0.075, 0.004, '#140d18', [0, turn, 0]); // somebody looks out
          if (q > 0.9) { bar(...put(a + 0.1, y - 0.03, 0.03), 0.075, 0.06, 0.06, '#8d93a8', [0, turn, 0]); bar(...put(a + 0.1, y - 0.03, 0.062), 0.045, 0.04, 0.004, '#20232f', [0, turn, 0]); } // cold air
          else if (q > 0.72) { // a balcony, often with washing
            bar(...put(a, y - 0.075, 0.05), 0.18, 0.014, 0.1, '#5a5f78', [0, turn, 0]); bar(...put(a, y - 0.03, 0.098), 0.18, 0.012, 0.006, '#9aa0b8', [0, turn, 0]); for (const e of [-1, 0, 1]) bar(...put(a + e * 0.085, y - 0.052, 0.098), 0.006, 0.045, 0.006, '#9aa0b8', [0, turn, 0]);
            if (q > 0.8) for (const e of [-1, 0, 1]) bar(...put(a + e * 0.05, y - 0.06, 0.106), 0.038, 0.05 + r() * 0.035, 0.004, CLOTH[Math.floor(r() * 5)], [0, turn, 0]);
          }
        } }
    });
  }
  // the ground floor: shops below awnings, and the way in
  bar(0, 0.42, 0, 3.4, 0.84, 2.7, '#1b1c2e'); sides([0, 0, 3.4, 2.7], (put, turn, wide) => {
    const n = Math.floor(wide / 0.55); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.55, tone = ['#ffab2e', '#2ff5d8', '#ff2e7e', '#c6ff2e', '#7fd6ff'][Math.floor(r() * 5)]; bar(...put(a, 0.24, 0.005), 0.42, 0.34, 0.02, glow(r() < 0.7 ? '#ffd9a0' : '#a8e8ff', 0.55), [0, turn, 0]); for (const e of [-1, 0, 1]) bar(...put(a + e * 0.12, 0.17 + r() * 0.05, 0.02), 0.05, 0.2, 0.02, '#1a1420', [0, turn, 0]); bar(...put(a, 0.47, 0.1), 0.48, 0.02, 0.22, tone, [0.45, turn, 0]); bar(...put(a, 0.62, 0.02), 0.36, 0.11, 0.03, glow(tone, 0.9), [0, turn, 0]); }
    bar(...put(0, 0.83, 0.03), wide + 0.1, 0.04, 0.06, glow('#ff2e7e', 0.9), [0, turn, 0]);
  });
  // the crown carries the roof with the field
  bar(0, 5.06, 0, 3.5, Y - 4.9, 2.4, '#1a1c2e'); for (let i = 0; i < 11; i++) for (const s of [-1, 1]) bar(-1.6 + i * 0.32, 5.05, s * 1.21, 0.05, 0.22, 0.03, glow(c, 1));
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const [px, pz] of [[2.1, 0.7], [1.2, 1.4]]) b.box(0.07, 0.75, 0.07, { color: '#5a6284', at: [x * (px + 1.5) / 2, 4.88, z * (pz + 1) / 2], rot: [z * (pz - 0.9) * 0.9, 0, -x * Math.max(0, px - 1.4) * 0.95] });
  // stairs outside on the left, a shaft of glass for the lift on the right
  for (let i = 0; i < 11; i++) { const y = 0.95 + i * 0.36, s = i % 2 ? 1 : -1; bar(-1.66, y, -0.15, 0.16, 0.02, 0.86, '#6a7090'); b.box(0.1, 0.02, 0.82, { color: '#8d94b4', at: [-1.7, y + 0.18, -0.15], rot: [s * 0.44, 0, 0] }); bar(-1.74, y + 0.09, -0.15, 0.01, 0.012, 0.86, glow('#ffab2e', 0.35)); }
  for (const e of [-1, 1]) bar(-1.74, 2.85, -0.15 + e * 0.43, 0.025, 4, 0.025, '#5a6080');
  for (const x of [-1, 1]) for (const z of [-1, 1]) bar(LIFT[0] + x * 0.14, 2.6, LIFT[1] + z * 0.14, 0.022, 5, 0.022, glow('#7fd6ff', 0.55)); for (let i = 0; i < 9; i++) bar(LIFT[0], 0.5 + i * 0.52, LIFT[1], 0.3, 0.015, 0.3, '#7d88ac');
  // pipes, a water tank between the houses, dishes
  for (const [x, z, h] of [[-0.9, -1.24, 4], [-0.76, -1.24, 4], [0.9, -1.24, 3]]) b.add(new THREE.CylinderGeometry(0.04, 0.04, h, 6), { color: '#8a5a48', at: [x, 0.85 + h / 2, z] });
  b.tube([[2.62, 0.02, 0.02, 1.32, 0.95], [2.5, 0.17, 0.17, 1.32, 0.95], [2.2, 0.17, 0.17, 1.32, 0.95]], { color: '#7a4f38', seg: 10 });
  for (const [x, y, z, t] of [[-1.25, 2.3, 1, 0.4], [1.42, 3.7, -0.9, 2], [-1.2, 2.35, -0.95, 3.4]]) b.add(new THREE.SphereGeometry(0.15, 10, 5, 0, Math.PI * 2, 0, 1.1), { color: '#c9cede', at: [x, y, z], rot: [-2, t, 0] });
  // the night market around the foot: stalls, lamps on a line, people
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + 0.1, x = Math.sin(a) * 2.95, z = Math.cos(a) * 2.75, tone = CLOTH[i % 5]; if (Math.abs(x) < 0.35 && z > 0) continue; b.box(0.34, 0.03, 0.3, { color: tone, at: [x, 0.3, z], rot: [0.18, a, 0] }); b.box(0.3, 0.12, 0.2, { color: '#4a3b3a', at: [x, 0.07, z], rot: [0, a, 0] }); b.box(0.26, 0.05, 0.02, { color: glow(WARM[i % 6], 1.1), at: [x + Math.sin(a) * 0.12, 0.24, z + Math.cos(a) * 0.12], rot: [0, a, 0] }); }
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; b.box(0.03, 0.03, 0.03, { color: glow(i % 3 ? '#ffcf7a' : '#ff6fb0', 1.2), at: [Math.sin(a) * 2.6, 0.55 - Math.abs(Math.sin(i * Math.PI / 8)) * 0.1, Math.cos(a) * 2.4] }); }
  for (let i = 0; i < 60; i++) { const a = r() * 7, k = 2.2 + r() * 1.1; b.box(0.045, 0.13, 0.04, { color: CLOTH[i % 5], at: [Math.sin(a) * k, 0.065, Math.cos(a) * k * 0.95], rot: [0, a * 3, 0] }); b.box(0.03, 0.012, 0.045, { color: glow(i % 2 ? '#c6ff2e' : '#ff2e7e', 1), at: [Math.sin(a) * k, 0.115, Math.cos(a) * k * 0.95], rot: [0, a * 3, 0] }); }
}
