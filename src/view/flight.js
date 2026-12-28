// The path of the helicopter before a match: a way of its own to every arena in the city, through the gate, over the field and up to the
// place of the match camera. No three.js here, so a test can check the whole path.
import { INTRO } from '../shared/intro.js';
import { PLACES, ROOF } from './city-plan.js';

// Outside, in units of the city around the middle of the arena: [second, x, y, z, look x, look y, look z]. Every arena has a way of its own.
const OUTSIDE = {
  // down to the night market, up along the front of the tower, over the edge and down to the field
  dach: [[0, -12.5, 7, -11, 0, 3.6, 0], [1.5, -7.4, 4, -1.4, 0, 3.2, 0], [2.8, -3.4, 2.7, 4.6, 0, 3, 0], [3.9, 0.4, 4.9, 5.4, 0, 4.5, 0], [5, 2.9, 7.2, 2.9, 0, 5.3, 0]],
  // through the steam of the cooling towers, then low between the lorries into the cold hall
  kuehl: [[0, -9.5, 7, -9, 0.5, 1.8, 0], [1.9, -1.2, 4.7, -3.3, 1.2, 2.6, 0.4], [3.3, -3.6, 3.1, 4.6, 0.2, 1.3, 1], [4.7, 0.3, 1.3, 5.2, 0, 0.8, 1.7], [6.4, 0, 0.7, 1, 0, 0.62, -3]],
  // past the big zero, out along the line, over the train and through the second zero into the station
  linie: [[0, -6.5, 6.5, 11, 0, 1.6, 0], [1.6, -1.2, 3.5, 7.6, 0.4, 2, 1], [3, 5.6, 3.3, 4.2, 2, 1.4, 0], [4.2, 8.7, 2.5, 0.3, 2, 1.4, 0], [5.3, 5.2, 1.95, 0, 0, 1.4, 0], [6.4, 0.8, 1.6, 0, -4, 1.4, 0]],
  // past the burning chimneys, around to the pot that pours, and into the furnace
  schmelze: [[0, 8, 8.5, -12, 0, 2, 0], [1.7, 4.8, 5.4, -3.2, -0.4, 2.2, 0], [3, 4.4, 3.2, 3.8, -0.6, 1.2, 0.8], [4.1, -1.2, 1.9, 5.5, -0.9, 1.1, 1.4], [5.1, -0.1, 0.95, 4.4, 0.2, 0.6, 1.6], [6.4, 0.2, 0.66, 1, 0.2, 0.6, -1]],
  // up around the tower of Kanal X, and straight into its eye
  kanal: [[0, 13, 6.5, -1.7, 0, 3.4, 0], [1.6, 2.2, 5.2, -6.6, 0, 3.8, 0], [3, -5, 4.6, -1.8, 0, 4.4, 0], [4.2, -3.2, 5.9, 3.7, 0, 4.9, 0], [5.2, -0.3, 5.3, 3.4, 0, 5, 0], [6.4, 0, 5, 1.5, 0, 5, 0]],
};
// Inside, in metres. from: angle at the start, 0 = above the goal of the opponents. side: which way round. high, wide: height and distance at the start
const INSIDE = {
  dach: { from: 0.5, side: 1, high: 9, wide: 26 }, kuehl: { from: 0.7, side: -1, high: 5.5, wide: 24 }, linie: { from: 1.2, side: 1, high: 5, wide: 22 },
  schmelze: { from: 0.5, side: -1, high: 6, wide: 24 }, kanal: { from: 0.9, side: 1, high: 7, wide: 25 },
};
export const STILL = { dach: 4.5, kuehl: 3.4, linie: 3.7, schmelze: 3, kanal: 4.8 }; // second of the flight that reduced motion shows as a still picture
export const WIDE = 52; // angle of the lens in the flight. It closes to the one of the match
const smooth = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;

// The flight to Dach 44 ends where the flight inside begins: the field in the city has the same place in the picture as the real one.
{ const o = []; inside('dach', INTRO.inside, o); const k = ROOF.scale; OUTSIDE.dach.push([INTRO.inside, o[0] * k, ROOF.y + o[1] * k, o[2] * k, o[3] * k, ROOF.y + o[4] * k, o[5] * k]); }

// A smooth way through all points. Writes [x, y, z, look x, look y, look z] into out.
export function outside(id, t, out = []) {
  const way = OUTSIDE[id], n = way.length - 1; t = Math.min(INTRO.inside, Math.max(0, t)); let i = 0; while (i < n - 1 && t > way[i + 1][0]) i++;
  const a = way[i], b = way[i + 1], long = b[0] - a[0], u = (t - a[0]) / long, u2 = u * u, u3 = u2 * u;
  // speed at a point: the way from the one before to the one after. Above the roof the helicopter stops
  const speed = (q, k) => { const p = way[Math.max(0, q - 1)], m = way[Math.min(n, q + 1)]; return q === n && id === 'dach' ? 0 : (m[k] - p[k]) / (m[0] - p[0]); };
  for (let k = 1; k < 7; k++) out[k - 1] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * long * speed(i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * long * speed(i + 1, k);
  out[0] += PLACES[id][0]; out[2] += PLACES[id][1]; out[3] += PLACES[id][0]; out[5] += PLACES[id][1];
  return out;
}
// The same inside. Returns how much of the match camera is already in the picture, 0..1. The match starts at 1.
export function inside(id, t, out = []) {
  const o = INSIDE[id], u = Math.min(1, Math.max(0, (t - INTRO.inside) / (INTRO.seconds - INTRO.inside))), e = smooth(0, 1.1, u);
  const a = o.side * mix(o.from, Math.PI, e);
  out[0] = Math.cos(a) * o.wide; out[1] = mix(o.high, o.high + 7, e); out[2] = Math.sin(a) * 12;
  out[3] = mix(-6, 3, e); out[4] = 1.2; out[5] = 0;
  return smooth(0.42, 1, u);
}
