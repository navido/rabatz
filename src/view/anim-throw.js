// Pass and shots: wind-up, snap and follow-through. Everything depends only on animT, so a replay can jump back in time.
import { J, legs, mix, play } from './anim-pose.js';
import { clamp, smooth } from './geo.js';

// Seconds from the start of a shot until the ball leaves the hand, for both teams. Same value as WINDUP in shared/constants.js; a test compares them.
export const WINDUP = [0.2, 0.2];
const AIR = 2.1; // a jump shot is in the air for this many wind-ups, see startShot() in the sim
const UNIT = 0.28; // seconds per unit after the release

const ARMS = [J.aRx, J.aRo, J.eR, J.aLx, J.aLo, J.eL];
const BODY = [J.ry, J.tx, J.ty, J.tz, J.hx, J.hy];
const LEGS = [J.lRx, J.lRo, J.kR, J.lLx, J.lLo, J.kL];

// Time: -1 = start of the wind-up, 0 = the ball leaves the hand.
const SHOT_ARMS = [
  [-1, -1.35, 0.35, -1.7, -1.1, 0.05, -0.9], // the ball comes up
  [-0.45, -2.2, 0.8, -1.6, -1.6, 0.2, -0.2], // cocked, the other arm points at the goal
  [-0.28, -2.35, 0.85, -1.75, -1.5, 0.25, -0.2],
  [0, -2.75, 0.2, -0.25, -0.7, 0.35, -0.8], // hand high above the head
  [0.4, -0.75, -0.3, -0.35, 0.35, 0.35, -1.2], // across the body
  [0.9, -0.3, -0.2, -0.5, 0.1, 0.25, -0.9],
];
// The body turns a moment before the arm.
const SHOT_BODY = [
  [-1, -0.1, 0.1, -0.25, 0, -0.05, 0.25],
  [-0.45, -0.32, -0.1, -0.62, 0.08, 0, 0.85],
  [-0.28, -0.28, -0.16, -0.68, 0.1, 0.05, 0.88],
  [-0.08, 0, 0.05, -0.1, -0.05, -0.1, 0.1],
  [0.1, 0.12, 0.28, 0.4, -0.1, -0.22, -0.45],
  [0.45, 0.16, 0.42, 0.58, -0.08, -0.3, -0.6],
  [0.9, 0.06, 0.25, 0.25, 0, -0.15, -0.25],
];
const SHOT_LEGS = [
  [-1, -0.1, 0.1, 0.3, -0.3, 0.1, 0.35],
  [-0.35, 0.25, 0.12, 0.45, -0.55, 0.1, 0.25], // weight on the back leg
  [0.1, 0.35, 0.12, 0.3, -0.5, 0.1, 0.5],
  [0.5, 0.45, 0.12, 0.75, -0.4, 0.1, 0.5],
  [1.3, -0.1, 0.12, 0.35, -0.2, 0.12, 0.35],
];
// Time: 0 = take-off, 1 = landing. Take-off from the left leg, the right knee drives up, then the legs swap.
const JUMP_LEGS = [
  [0, -0.7, 0.1, 1, 0.15, 0.05, 0.35],
  [0.18, -1.25, 0.15, 1.6, 0.4, 0.05, 0.25],
  [0.42, -0.9, 0.22, 1.7, 0.35, 0.05, 0.8],
  [0.62, 0.15, 0.2, 1, -0.35, 0.05, 0.5],
  [0.9, -0.3, 0.12, 0.45, -0.4, 0.12, 0.5],
  [1, -0.3, 0.12, 0.45, -0.35, 0.12, 0.45],
];
// The sim starts "pass" when the ball is already gone, so there is only the push and the follow-through.
const PASS_ARMS = [
  [0, -1.35, 0.15, -0.8, -1.1, 0.1, -0.8],
  [0.28, -1.65, 0.05, -0.12, -0.2, 0.3, -1],
  [0.75, -1.15, -0.2, -0.25, 0.1, 0.25, -0.9],
  [1.3, -0.6, 0, -0.6, 0, 0.2, -0.8],
];
const PASS_BODY = [
  [0, -0.08, 0.05, -0.25, 0, -0.05, 0],
  [0.28, 0.08, 0.28, 0.3, 0, -0.15, -0.2],
  [0.75, 0.05, 0.22, 0.25, 0, -0.12, -0.15],
  [1.3, 0, 0.1, 0, 0, -0.06, 0],
];

// still = 1 standing .. 0 running: a runner keeps the steps.
export function passPose(P, t, look, still) {
  const s = t / UNIT, w = 1 - smooth(0.85, 1.4, s);
  play(P, PASS_ARMS, ARMS, s, w); play(P, PASS_BODY, BODY, s, w);
  P[J.ty] += clamp(look, -0.9, 0.9) * 0.5 * w; // the shoulders open towards the team-mate
  legs(P, 0.25, 0.1, 0.4, -0.45, 0.1, 0.45, still * w * smooth(0, 0.3, s));
}

export function shotPose(P, t, team, jump, still) {
  const W = WINDUP[team ? 1 : 0], s = t < W ? t / W - 1 : (t - W) / UNIT, w = 1 - smooth(jump ? 1.2 : 0.8, jump ? 1.9 : 1.15, s);
  play(P, SHOT_ARMS, ARMS, s, w); play(P, SHOT_BODY, BODY, s, w);
  if (jump) {
    const a = t / (W * AIR);
    mix(P, J.rx, -0.14 + 0.24 * smooth(-0.2, 0.3, s), w); // a bow in the air, then the whole body snaps
    const air = 1 - smooth(0.96, 1.12, a);
    mix(P, J.y, 0, air); play(P, JUMP_LEGS, LEGS, a, air);
  } else play(P, SHOT_LEGS, LEGS, s, still * w);
}
