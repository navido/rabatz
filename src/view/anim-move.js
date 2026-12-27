// Steps, lean, braking and landing, from the real movement of a player.
import { FIGURE_SCALE } from './figure.js';
import { J, arms, legs, mix, placeFoot } from './anim-pose.js';
import { clamp, num, smooth } from './geo.js';

const PI = Math.PI;

// Slow motion slows down animT but not dt. "rate" is the speed of the match, so a runner in slow motion still looks fast.
function readRate(m, p, dt) {
  const t = num(p.animT, -1), step = m.fresh || p.anim !== m.anim ? -1 : t - m.lastT;
  m.lastT = t;
  if (step > 0) m.frozen = 0; else m.frozen += dt;
  // animT does not run in the menu and at half-time. There the players simply go on breathing.
  const want = m.frozen > 0.3 ? 1 : step >= 0 ? Math.min(4, step / dt) : m.rate;
  m.rate = m.fresh ? 1 : m.rate + (want - m.rate) * (1 - Math.exp(-dt * 6));
  return clamp(m.rate, 0.25, 1);
}

// Fills m.v (speed), m.go/m.left (direction), m.push/m.pull (change of speed forwards and to the left), m.rateNow.
export function readMovement(m, p, c, dt) {
  const real = Math.min(9, Math.hypot(num(c.vx), num(c.vz))), rate = dt > 0 ? readRate(m, p, dt) : 1;
  m.rateNow = rate; m.real = c.sitting ? 0 : real;
  const v = c.sitting ? 0 : clamp(num(p.speed), real, real / rate), k = real > 0.05 ? v / Math.hypot(num(c.vx), num(c.vz)) : 0;
  const vx = num(c.vx) * k, vz = num(c.vz) * k, s = Math.sin(num(c.face)), q = Math.cos(num(c.face));
  if (m.fresh) { m.slowX = vx; m.slowZ = vz; }
  const f = 1 - Math.exp(-dt * 6 * rate);
  m.slowX += (vx - m.slowX) * f; m.slowZ += (vz - m.slowZ) * f;
  const dx = vx - m.slowX, dz = vz - m.slowZ;
  m.push = clamp(dx * s + dz * q, -5, 5); m.pull = clamp(dx * q - dz * s, -5, 5);
  m.v = v;
  if (v > 0.15) { m.go = (vx * s + vz * q) / v; m.left = (vx * q - vz * s) / v; } // standing: keep the last direction
  const run = smooth(0.25, 1.2, v);
  m.amp = m.fresh ? run : m.amp + (run - m.amp) * (1 - Math.exp(-dt * 12));

  // landing: remembers the highest point of the jump
  const y = Math.max(0, num(p.y));
  if (m.fresh) { m.peak = 0; m.landA = 0; m.landT = 9; }
  m.landT += dt * rate;
  if (y > 0.03) m.peak = Math.max(m.peak, y);
  else { if (m.peak > 0.12) { m.landA = Math.min(1, 0.35 + m.peak); m.landT = 0; } m.peak = 0; }
}

// One foot. q = 0..1 in the cycle. On the floor it moves back exactly as fast as the player moves on, so it does not slide.
const step = { at: 0, up: 0 };
function footAt(q, floor) {
  if (q < floor) { step.at = 0.5 - q / floor; step.up = 0; return; }
  const w = (q - floor) / (1 - floor);
  step.at = -0.5 * Math.cos(PI * w); step.up = Math.sin(PI * Math.pow(w, 0.8));
}

export function walk(P, m, st, dt) {
  const v = m.v, A = m.amp, side = Math.abs(m.left);
  const floor = 0.6 - 0.38 * smooth(0.5, 4.5, v); // part of the cycle with the foot on the floor. Below 0.5 both are in the air for a moment
  const length = Math.min(0.8, (0.55 + 0.035 * v) * st.stride) * (1 - 0.42 * side); // metres the body moves over one foot. Short sidesteps, so the legs do not cross
  m.phase = (m.phase + Math.min(3.4, floor * m.real / length) * dt) % 1;
  legs(P, -0.16, 0.12, 0.3, -0.16, 0.12, 0.3); // standing
  let swing = 0;
  if (A > 0.001) {
    const L = length / FIGURE_SCALE, out = 0.03 + 0.12 * side, reach = L / 2 * side + out;
    const hip = Math.min(0.69, Math.sqrt(0.71 * 0.71 - Math.pow(L / 2 * m.go, 2) - reach * reach));
    const high = Math.min(0.32, 0.05 + 0.04 * v) * st.knees * (1 - 0.45 * side);
    footAt(m.phase, floor);
    const rAt = step.at * L, rUp = step.up * high;
    footAt((m.phase + 0.5) % 1, floor);
    const lAt = step.at * L, lUp = step.up * high;
    placeFoot(P, J.lRx, rAt * m.go, out - rAt * m.left, hip - rUp, A);
    placeFoot(P, J.lLx, lAt * m.go, out + lAt * m.left, hip - lUp, A);
    P[J.y] = Math.min(rUp, lUp) * (1 + 0.25 * st.bounce) * A;
    swing = (rAt - lAt) / L * m.go * A;
  }
  // the arms swing against the legs
  const big = clamp(0.3 + v * 0.09, 0.3, 0.95) * st.swing, bend = -0.75 - 0.6 * A + st.elbow;
  arms(P, -0.3 * (1 - A) - 0.1 * A + swing * big, st.wide, bend + Math.min(0, swing) * 0.3, -0.3 * (1 - A) - 0.1 * A - swing * big, st.wide, bend - Math.max(0, swing) * 0.3);
  P[J.ry] = swing * 0.1; P[J.ty] = -swing * 0.24;
  P[J.tx] = 0.08 + (0.14 * m.go + st.lean) * A; P[J.hx] = -0.06 - 0.1 * A * Math.max(0, m.go);
  m.swing = swing;
}

// Lean into the change of speed. w < 1 for poses that need a calm body.
export function lean(P, m, st, w) {
  P[J.rx] += clamp(m.push * 0.075, -0.24, 0.22) * w;
  P[J.rz] -= clamp(m.pull * 0.08, -0.26, 0.26) * w;
  P[J.hx] -= clamp(m.push * 0.03, -0.08, 0.1) * w;
}

// Hard stop: one foot far in front, low, arms out for the balance.
export function brake(P, m, st, w) {
  const b = smooth(1.3, 3, -m.push) * smooth(0.2, 0.7, m.go) * w;
  if (b <= 0) return;
  if (st.foot > 0) legs(P, -0.85, 0.14, 0.45, 0.05, 0.16, 0.95, b * 0.85); else legs(P, 0.05, 0.16, 0.95, -0.85, 0.14, 0.45, b * 0.85);
  P[J.y] *= 1 - b; mix(P, J.tx, 0.26, b); mix(P, J.ry, 0.2 * st.foot, b);
}
export function brakeArms(P, m, w) {
  const b = smooth(1.3, 3, -m.push) * smooth(0.2, 0.7, m.go) * w;
  if (b > 0) arms(P, -0.45, 0.65, -0.7, -0.45, 0.65, -0.7, b * 0.8);
}

// In the air without a pose of its own, and the knees after the landing.
export function airLegs(P, y) { const w = smooth(0.03, 0.14, y); mix(P, J.y, 0, w); legs(P, -0.45, 0.14, 0.8, 0.12, 0.1, 0.5, w); }
export function landing(P, m, w) {
  if (m.landT >= 0.34) return;
  const b = m.landA * Math.sin(PI * Math.pow(m.landT / 0.34, 0.6)) * w;
  P[J.lRx] -= b * 0.55; P[J.lLx] -= b * 0.55; P[J.kR] += b * 1.1; P[J.kL] += b * 1.1; // the feet stay below the hips
  P[J.tx] += b * 0.24; P[J.hx] -= b * 0.14; P[J.aRo] += b * 0.22; P[J.aLo] += b * 0.22;
}
