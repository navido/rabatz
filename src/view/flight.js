// The path of the helicopter before a match: once around the arena in the city, through the gate, over the field and up to the
// place of the match camera. No three.js here, so a test can check the whole path.
import { INTRO } from '../shared/intro.js';
import { PLACES } from './city-plan.js';

// Outside, in units of the city. from, to: angles, 0 = in front (+z), 1.57 = right (+x). far, high: at the start. gate: where it goes in (distance, height). aim: height it looks at first
const OUTSIDE = {
  dach: { from: 2.5, to: -0.5, far: 15, high: 11.5, gate: [2.6, 9.4], aim: 4, into: 5.4 },
  kuehl: { from: -2.4, to: 0, far: 14, high: 7, gate: [4.6, 1], aim: 1.2, into: 0.3 },
  linie: { from: -1.3, to: 1.571, far: 14, high: 6.5, gate: [4.7, 1.6], aim: 1.2, into: 0.8 },
  schmelze: { from: 2.6, to: 0, far: 15, high: 8, gate: [4.6, 1], aim: 2, into: 0.3 },
  kanal: { from: -2.1, to: 0, far: 11, high: 7, gate: [3.6, 4.9], aim: 5, into: 4.4 },
};
// Inside, in metres. from: angle at the start, 0 = above the goal of the opponents. side: which way round. high, wide: height and distance at the start
const INSIDE = {
  dach: { from: 0.5, side: 1, high: 9, wide: 26 }, kuehl: { from: 0.7, side: -1, high: 5.5, wide: 24 }, linie: { from: 1.2, side: 1, high: 5, wide: 22 },
  schmelze: { from: 0.5, side: -1, high: 6, wide: 24 }, kanal: { from: 0.9, side: 1, high: 7, wide: 25 },
};
export const WIDE = 52; // angle of the lens in the flight. It closes to the one of the match
const smooth = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, k) => a + (b - a) * k;

// Writes [x, y, z, look x, look y, look z] into out.
export function outside(id, t, out = []) {
  const o = OUTSIDE[id], [px, pz] = PLACES[id], u = Math.min(1, Math.max(0, t / INTRO.inside));
  // three parts that melt into each other: above the city, once around the arena, down to the gate
  const a = mix(o.from, o.to, 1 - (1 - u) ** 1.35), come = smooth(0, 0.5, u), dive = smooth(0.52, 1, u), r = mix(mix(o.far * 1.7, o.far * 0.66, come), o.gate[0], dive), aim = mix(mix(o.high * 0.75 + 1, o.aim, smooth(0.08, 0.5, u)), o.into, dive);
  out[0] = px + Math.sin(a) * r; out[1] = mix(mix(o.high * 1.1 + 1, o.high * 0.72, come), o.gate[1], dive); out[2] = pz + Math.cos(a) * r;
  out[3] = px; out[4] = aim; out[5] = pz;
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
