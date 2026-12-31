// The plan of the neon city: where the five arenas, the houses, the river and the line stand. No three.js, so a test can check it.
// One unit is about 20 metres. The camera of the map looks from +z to -z, so the tour goes from the bottom to the top.
import { ARENA_IDS } from '../shared/arenas.js';

export const PLACES = { dach: [-3.6, 14], kuehl: [4.6, 6.8], linie: [-4.6, -0.6], schmelze: [4.6, -8.2], kanal: [-1.6, -16.6] };
export const ROOF = { y: 5.3, scale: 1 / 17.25 }; // the field of Dach 44 on its tower: height, and city units per metre
export const SITE = 3.7; // no house stands closer to an arena
export const CELL = 1.5; // one house and its street
export const riverX = (z) => 4 * Math.cos((z - 14) * 0.4274);
export const RIVER = 0.85; // half of its width
export const RAIL = PLACES.linie[1]; // the line runs along x

// [x, z, width, height, depth, seed 0..1, foot]. Large ones have a second, smaller part on top: foot is the height where it starts.
export function houses() {
  let q = 4711; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; }, list = [];
  for (let j = -31; j <= 23; j++) for (let i = -16; i <= 15; i++) {
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL, a = r(), b = r(), c = r(), d = r();
    const near = Math.min(...ARENA_IDS.map((id) => Math.hypot(x - PLACES[id][0], z - PLACES[id][1])));
    const gate = ARENA_IDS.some((id) => Math.abs(x - PLACES[id][0]) < 1.7 && z > PLACES[id][1] && z < PLACES[id][1] + 6) || (Math.abs(z - RAIL) < 1.9 && x > PLACES.linie[0] && x < PLACES.linie[0] + 9); // the way to the gate is free
    if (gate || near < SITE + 0.5 || Math.abs(z - RAIL) < 1.1 || Math.min(...[-0.7, 0, 0.7].map((e) => Math.abs(x - riverX(z + e)))) < RIVER + 0.75) continue;
    const back = z < -24 ? 2.6 : z < -20 || Math.abs(x) > 13 ? 1.5 : 1, high = near < 8 ? 0.35 + a * 1.1 : (0.45 + a * a * 2.6) * back;
    const w = 0.75 + b * 0.4, e = 0.75 + c * 0.4; list.push([x, z, w, high, e, d, 0]);
    if (high > 1.9) list.push([x, z, w * 0.62, high * 0.3, e * 0.62, (d * 3.7) % 1, high]);
  }
  // the skyline: high towers around the city, in three steps. They stand outside of the map
  for (let i = 0; i < 64; i++) {
    const a = (i + r() * 0.6) / 64 * Math.PI * 2, far = 1 + r() * 0.45, x = Math.sin(a) * 30 * far, z = Math.cos(a) * 42 * far - 1, w = 1.9 + r() * 1.9, h = 7 + r() * r() * 17, d = r();
    if (Math.abs(z - RAIL) < 2.6 || Math.abs(x - riverX(z)) < 4) continue;
    let foot = 0; for (const [wide, part] of [[1, 0.5], [0.74, 0.32], [0.45, 0.18]]) { list.push([x, z, w * wide, h * part, w * wide, (d + wide) % 1, foot]); foot += h * part; }
  }
  return list;
}

// Large screens on the roofs around every arena. They look at it. [x, y, z, turn, width, height, picture 0..5]
export function boards() {
  const list = [], all = houses().filter((h) => !h[6] && h[3] < 2);
  ARENA_IDS.forEach((id, k) => {
    const [px, pz] = PLACES[id], ring = all.map((h) => [h, Math.hypot(h[0] - px, h[1] - pz)]).filter(([, d]) => d > 5.2 && d < 7.4), used = [];
    for (const [h] of ring) { const a = Math.atan2(h[0] - px, h[1] - pz); if (used.length > 4 || used.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.95)) continue; list.push([h[0], h[3] + 0.62, h[1], a + Math.PI, 1.9, 0.95, (used.length + k * 2) % 6]); used.push(a); }
  });
  return list;
}

// The way of the helicopter from arena to arena on the map. t 0..1, writes x, y, z
export function hop(from, to, t, out = []) {
  const [ax, az] = from, [bx, bz] = to, far = Math.hypot(bx - ax, bz - az), e = t * t * (3 - 2 * t);
  out[0] = ax + (bx - ax) * e; out[1] = Math.sin(Math.PI * t) * far * 0.12; out[2] = az + (bz - az) * e;
  return out;
}
