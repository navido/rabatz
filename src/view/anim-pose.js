// A pose is a list of joint angles. Here: the names, the limits and the tools to mix poses. No state.
import { ANKLE, KNEE, LEG } from './figure.js';
import { clamp, num } from './geo.js';

// Arms: -x swings forward and up. "o" moves a limb away from the body. Head: +hx looks down, +hy looks to the left.
export const J = {
  y: 0, rx: 1, ry: 2, rz: 3, tx: 4, ty: 5, tz: 6, hx: 7, hy: 8,
  aRx: 9, aRo: 10, eR: 11, aLx: 12, aLo: 13, eL: 14,
  lRx: 15, lRo: 16, kR: 17, lLx: 18, lLo: 19, kL: 20,
};
export const COUNT = 21;
export const FIRST_LEG = J.lRx;
export const SHIN = KNEE - ANKLE;

const ARM = [[-3.1, 1.2], [-0.6, 1.7], [-2.4, 0]], LEGS = [[-1.8, 1], [-0.5, 1.3], [0, 2.3]];
export const LIMITS = [
  [-0.3, 0.5], [-0.4, 0.4], [-0.6, 0.6], [-0.7, 0.7], // whole body
  [-0.5, 0.8], [-0.9, 0.9], [-0.5, 0.5], [-0.6, 0.6], [-1.1, 1.1], // torso, head
  ...ARM, ...ARM, ...LEGS, ...LEGS,
];
export function limit(P) { for (let i = 0; i < COUNT; i++) P[i] = clamp(num(P[i]), LIMITS[i][0], LIMITS[i][1]); }

// Mixes a value into the pose, w = 0..1.
export const mix = (P, i, v, w = 1) => { P[i] += (v - P[i]) * w; };
export function arms(P, rx, ro, re, lx, lo, le, w = 1) {
  mix(P, J.aRx, rx, w); mix(P, J.aRo, ro, w); mix(P, J.eR, re, w); mix(P, J.aLx, lx, w); mix(P, J.aLo, lo, w); mix(P, J.eL, le, w);
}
export function legs(P, rx, ro, rk, lx, lo, lk, w = 1) {
  mix(P, J.lRx, rx, w); mix(P, J.lRo, ro, w); mix(P, J.kR, rk, w); mix(P, J.lLx, lx, w); mix(P, J.lLo, lo, w); mix(P, J.kL, lk, w);
}

// Plays rows of [time, value, value, ...] into the joints of "cols". The curve runs through all rows without a stop
// and never leaves the range between two rows, so a throw is fastest in the middle and does not swing too far.
function slope(rows, i, c) {
  if (i <= 0 || i >= rows.length - 1) return 0;
  const a = rows[i - 1], b = rows[i], d = rows[i + 1];
  const p = (b[c] - a[c]) / (b[0] - a[0]), q = (d[c] - b[c]) / (d[0] - b[0]);
  if (p * q <= 0) return 0;
  const s = (d[c] - a[c]) / (d[0] - a[0]), most = 3 * Math.min(Math.abs(p), Math.abs(q));
  return clamp(s, -most, most);
}
export function play(P, rows, cols, t, w = 1) {
  const last = rows.length - 1;
  t = clamp(t, rows[0][0], rows[last][0]);
  let i = 0;
  while (i < last - 1 && t > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  for (let c = 1; c <= cols.length; c++) {
    const v = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * slope(rows, i, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * slope(rows, i + 1, c);
    mix(P, cols[c - 1], v, w);
  }
}

// Bends one leg so that the foot is "ahead" and "out" of the hip and "down" below it.
export function placeFoot(P, first, ahead, out, down, w = 1) {
  const d2 = clamp(ahead * ahead + out * out + down * down, 0.09, 0.515); // from fully bent to almost straight
  const knee = Math.acos(clamp((d2 - LEG * LEG - SHIN * SHIN) / (2 * LEG * SHIN), -1, 1));
  const M = LEG + SHIN * Math.cos(knee), o = Math.asin(clamp(out / M, -0.9, 0.9));
  const bend = Math.atan2(SHIN * Math.sin(knee), M * Math.cos(o));
  mix(P, first, -Math.atan2(ahead, Math.max(0.05, down)) - bend, w); mix(P, first + 1, o, w); mix(P, first + 2, knee, w);
}
// How far the foot is below the hip.
export const legDown = (C, first) => Math.cos(C[first + 1]) * Math.cos(C[first]) * (LEG + SHIN * Math.cos(C[first + 2])) - SHIN * Math.sin(C[first + 2]) * Math.sin(C[first]);
