// Turns the animation name and the movement from the match state into joint angles.
// Order: steps -> pose of the animation -> lean, landing, head -> limits -> soft change from the last pose.
import { ANKLE, B, HIP } from './figure.js';
import { clamp, smooth, num } from './geo.js';
import { COUNT, FIRST_LEG, J, arms, legDown, legs, limit, mix } from './anim-pose.js';
import { styleOf } from './anim-style.js';
import { WINDUP, passPose, shotPose } from './anim-throw.js';
import { benchPose, cheerPose, idlePose, refereePose, sadPose } from './anim-mood.js';
import { airLegs, brake, brakeArms, landing, lean, readMovement, walk } from './anim-move.js';

export { J } from './anim-pose.js';
const PI = Math.PI;
const LOOSE = { idle: 1, run: 1, dribble: 1, passive: 1 }; // these share the steps, so a change between them must not soften the legs

export function newMotion() {
  return {
    cur: new Float32Array(COUNT), to: new Float32Array(COUNT), fresh: true, // fresh: the next frame is not blended
    phase: 0, amp: 0, v: 0, real: 0, go: 1, left: 0, slowX: 0, slowZ: 0, push: 0, pull: 0, swing: 0, // movement
    rate: 1, rateNow: 1, lastT: 0, frozen: 0, peak: 0, landA: 0, landT: 9,
    clock: 0, anim: '', animClock: 0, task: 0, upSpeed: 12, legSpeed: 12,
    look: 0, lookUp: 0, sees: 0, guard: 0, dribble: 0, tail: 0, saveHigh: 0.5,
  };
}

// c: { hasBall, defending, keeper, asks, seven, sitting, side (direction to the figure's left = +1), vx, vz, face,
//      look, lookUp (angles to the ball, look = 0 straight ahead), sees (0..1), goals (of both teams), star (scorer), joy (1, 0, -1), tense, charge (0..1, power of a throw) }
export function animate(fig, m, p, c, dt) {
  if (!m.fresh && !(dt > 0)) { apply(fig.bones, m.cur, c.sitting); return; } // pause
  dt = clamp(num(dt), 0, 0.1);
  const P = m.to, st = styleOf(p.id), y = Math.max(0, num(p.y));
  P.fill(0);
  if (m.fresh) m.phase = st.offset / (2 * PI);
  readMovement(m, p, c, dt);
  m.clock += dt * m.rateNow;
  if (p.anim !== m.anim) {
    // after a pose the first part of the next movement is soft
    m.upSpeed = 12; if (!(LOOSE[p.anim] && LOOSE[m.anim])) m.legSpeed = 12;
    m.anim = p.anim; m.animClock = 0;
  } else m.animClock += dt * m.rateNow;
  const task = (c.hasBall ? 1 : 0) + (c.defending ? 2 : 0) + (c.asks ? 4 : 0) + (c.sitting ? 8 : 0) + (c.joy || 0) * 16;
  if (task !== m.task) { m.task = task; m.upSpeed = 12; if (c.sitting) m.legSpeed = 12; }
  const t = Math.max(0, num(p.animT, m.animClock)), T = m.clock;
  const breathe = Math.sin(T * 2.2 * st.tempo + st.offset) * 0.03;

  walk(P, m, st, dt);
  P[J.tx] += breathe;
  const still = 1 - m.amp;
  // how fast the pose follows. 0 = the normal speed, which is soft after a change and then grows
  let up = 0, leg = 0, body = 1, head = 0.85, land = 1;
  const guard = c.defending && !c.hasBall && !c.sitting ? 1 - smooth(3.8, 5.4, m.v * Math.max(0, m.go)) : 0; // a fast runner needs the arms
  m.guard = m.fresh ? guard : m.guard + (guard - m.guard) * (1 - Math.exp(-dt * 8));

  if (c.sitting) { benchPose(P, c, num(p.id), st, t, T); body = land = 0; head = 0.7; } else switch (p.anim) {
    case 'dribble': {
      // the hand pushes the ball down, see placeBall in index.js
      brake(P, m, st, 1); airLegs(P, y);
      const u = m.dribble, press = Math.exp(-Math.pow((u < 0.5 ? u : u - 1) * 5, 2));
      P[J.aRx] = -0.62 - press * 0.12; P[J.aRo] = 0.28; P[J.eR] = -0.5 - press * 0.45; P[J.tx] += 0.1;
      mix(P, J.aLo, 0.35, 0.6); // the free arm protects the ball
      head = 0;
      break;
    }
    case 'pass': passPose(P, t, m.look, still); up = 40; head = 0.9; break;
    case 'shoot': case 'jumpshot': {
      const jump = p.anim === 'jumpshot', W = WINDUP[p.team ? 1 : 0];
      shotPose(P, t + 0.02 * m.rateNow, p.team, jump, still); // a little early, because the pose follows with a delay
      up = t < W * 0.6 ? 24 : 48; leg = jump ? 22 : 0; body = jump ? 0.3 : 0.5; head = 0.7 * smooth(W + 0.12, W + 0.35, t);
      break;
    }
    case 'block': {
      const l = c.side * 0.28, high = smooth(0.05, 0.3, y);
      arms(P, -2.95, 0.1 - l, -0.1, -2.95, 0.1 + l, -0.1); up = leg = 24;
      P[J.tx] = -0.05 - high * 0.06; P[J.hx] = -0.2; P[J.tz] = -c.side * 0.18; P[J.ry] = P[J.ty] = 0;
      if (y > 0.08) { P[J.y] = 0; legs(P, 0.25, 0.06, 0.55, 0.05, 0.06, 0.2); } // stretched in the air
      body = 0.4; head = 0.5;
      break;
    }
    case 'tackle': {
      const q = Math.sin(clamp(t / 0.5, 0, 1) * PI * 0.8 + 0.3);
      arms(P, -1.5, 0.12, -0.3, -1.5, 0.12, -0.3); up = 24;
      P[J.tx] = 0.3 + q * 0.2; P[J.hx] = -0.35;
      if (m.amp < 0.5) { legs(P, 0.45, 0.1, 0.35, -0.75, 0.1, 0.65); P[J.y] = 0; leg = 24; }
      body = 0.6; head = 0.4;
      break;
    }
    case 'save': {
      up = leg = 26; body = land = 0; head = 0.6;
      const high = m.saveHigh, d = c.side, q = smooth(0, 0.18, t);
      P[J.y] = P[J.ry] = P[J.ty] = 0;
      if (!d) { // straight at the keeper: star jump or both hands low
        arms(P, high > 0.35 ? -2.3 : -0.9, 0.45, -0.25, high > 0.35 ? -2.3 : -0.9, 0.45, -0.25);
        legs(P, -0.35, 0.45, 0.4, -0.35, 0.45, 0.4);
      } else if (high > 0.42) {
        P[J.rz] = -d * 0.62 * q; P[J.y] = 0.02;
        arms(P, -2.95, d < 0 ? 0.5 : -0.05, -0.05, -2.95, d > 0 ? 0.5 : -0.05, -0.05);
        legs(P, 0.1, d < 0 ? 0.1 : 0.5, d < 0 ? 0.25 : 0.7, 0.1, d > 0 ? 0.1 : 0.5, d > 0 ? 0.25 : 0.7);
      } else { // long low step with the leg and hand to the ball
        P[J.tz] = -d * 0.5 * q;
        const near = 1.2 * q, far = 0.15;
        legs(P, -0.15, d < 0 ? near : far, d < 0 ? 0.05 : 1.35, -0.15, d > 0 ? near : far, d > 0 ? 0.05 : 1.35);
        arms(P, d < 0 ? -0.25 : -1.2, d < 0 ? 0.75 : 0.5, -0.1, d > 0 ? -0.25 : -1.2, d > 0 ? 0.75 : 0.5, -0.1);
      }
      P[J.tx] = 0.1; P[J.hx] = -0.1;
      break;
    }
    case 'cheer': airLegs(P, y); cheerPose(P, c, num(p.id), st, t, T, still, y); up = 16; body = 0.5; head = 0; break;
    case 'sixseven': { // palms up, the hands go up and down in turn
      const h = Math.sin(T * 8);
      arms(P, -0.62 - h * 0.34, 0.3, -1.0 - h * 0.3, -0.62 + h * 0.34, 0.3, -1.0 + h * 0.3); up = leg = 24;
      P[J.tx] = -0.04; P[J.ty] = 0; P[J.ry] = 0; P[J.tz] = h * 0.08; P[J.hx] = -0.05; P[J.hy] = h * 0.14; P[J.y] = Math.abs(h) * 0.03;
      body = 0; head = 0;
      break;
    }
    case 'whistle': case 'freethrow': case 'seven': case 'armup': refereePose(P, p.anim); up = 14; body = 0.5; head = 0.4; break;
    case 'passive': brake(P, m, st, 1); refereePose(P, p.anim); head = 0.6; break;
    case 'sad': sadPose(P, num(p.id), st, t, T); body = 0.6; head = 0; break;
    default:
      brake(P, m, st, 1); airLegs(P, y);
      if (c.hasBall) {
        head = 0;
        if (c.seven) { arms(P, -1.9, 0.75, -1.35, -1.25, 0.2, -0.3); P[J.ty] = -0.45; P[J.hy] = 0.4; legs(P, 0.3, 0.1, 0.15, -0.35, 0.1, 0.25, still); }
        else { arms(P, -0.85, -0.05, -0.95, -0.85, -0.12, -0.95); P[J.tx] += 0.06; }
      } else if (m.guard > 0.01) {
        const g = m.guard, w = Math.sin(T * 4.5 * st.tempo + st.offset) * 0.06, wide = c.keeper ? 0.75 : 0.45 + st.wide * 0.8;
        arms(P, -1.65 + w, wide, -0.95 + st.elbow * 0.6, -1.65 - w, wide, -0.95 + st.elbow * 0.6, g);
        // low and wide while the feet are still, ready for a sidestep
        const low = g * still;
        P[J.lRo] += 0.12 * low; P[J.lLo] += 0.12 * low; P[J.lRx] -= 0.12 * low; P[J.lLx] -= 0.12 * low; P[J.kR] += 0.24 * low; P[J.kL] += 0.24 * low;
        mix(P, J.tx, 0.17, g); mix(P, J.ty, 0, g * 0.6); P[J.tz] -= clamp(m.left * m.v * 0.03, -0.1, 0.1) * g;
      } else {
        idlePose(P, st, T, still);
        brakeArms(P, m, 1);
        if (c.asks) { P[J.aLx] = -2.5 + Math.sin(T * 6 * st.tempo + st.offset) * 0.12; P[J.aLo] = 0.25; P[J.eL] = -0.25; } // open team-mate shows a hand
      }
  }
  if (c.charge > 0 && LOOSE[p.anim]) { // the arm goes back while the power grows, the legs keep running
    const w = smooth(0, 0.25, c.charge); arms(P, -2.2, 0.85, -1.65, -1.45, 0.2, -0.25, w); up = 20; head = 0.6;
    mix(P, J.ty, -0.6, w); mix(P, J.ry, -0.25, w); mix(P, J.tx, -0.08 - c.charge * 0.06, w); if (still > 0.3) legs(P, 0.25, 0.12, 0.45, -0.55, 0.1, 0.25, w * still);
  }
  if (body > 0) lean(P, m, st, body * (1 - smooth(0.02, 0.15, y)));
  if (land > 0 && y <= 0.03) landing(P, m, land);
  // in the air the legs bend towards the body, not the body down to the feet
  if (land > 0) P[J.y] += smooth(0, 0.12, y) * Math.max(0, HIP - 0.04 - ANKLE - Math.max(legDown(P, J.lRx), legDown(P, J.lLx)));
  turnHead(P, m, c, head, dt);
  limit(P);

  m.upSpeed = Math.min(60, m.upSpeed + dt * 160); m.legSpeed = Math.min(60, m.legSpeed + dt * 160);
  const C = m.cur, fu = m.fresh ? 1 : 1 - Math.exp(-dt * (up || m.upSpeed)), fl = m.fresh ? 1 : 1 - Math.exp(-dt * (leg || m.legSpeed));
  if (leg) m.legSpeed = 12;
  if (up) m.upSpeed = 12;
  for (let i = 0; i < COUNT; i++) C[i] += (P[i] - C[i]) * (i === J.y || i >= FIRST_LEG ? fl : fu); // the height belongs to the legs
  apply(fig.bones, C, c.sitting);
  const tail = clamp(m.v * 0.09, 0, 0.6) + Math.abs(m.swing) * 0.18;
  m.tail = m.fresh ? tail : m.tail + (tail - m.tail) * Math.min(1, dt * 8);
  fig.bones[B.tail].rotation.x = m.tail;
  m.fresh = false;
}

// The eyes follow the ball. w = how much this pose allows it. A ball behind the player is let go, so the head never flips over.
function turnHead(P, m, c, w, dt) {
  const yaw = num(c.look), can = clamp(num(c.sees), 0, 1) * (1 - smooth(1.9, 2.6, Math.abs(yaw))) * w;
  const f = m.fresh ? 1 : 1 - Math.exp(-dt * 9), to = clamp(yaw, -1.4, 1.4);
  m.sees += (can - m.sees) * f; m.look += (to - m.look) * f; m.lookUp += (clamp(num(c.lookUp), -0.7, 0.8) - m.lookUp) * f;
  mix(P, J.hy, clamp(m.look - P[J.ty] - P[J.ry], -1.1, 1.1), m.sees);
  mix(P, J.hx, clamp(-m.lookUp - P[J.tx] - P[J.rx], -0.5, 0.45), m.sees);
}

function apply(b, C, sitting) {
  const down = Math.max(legDown(C, J.lRx), legDown(C, J.lLx)) + ANKLE; // the lower foot stays on the floor
  b[B.root].position.y = (sitting ? 0.46 : Math.min(HIP, down)) + C[J.y];
  b[B.root].rotation.set(C[J.rx], C[J.ry], C[J.rz]);
  b[B.torso].rotation.set(C[J.tx], C[J.ty], C[J.tz]);
  b[B.head].rotation.set(C[J.hx], C[J.hy], 0);
  b[B.armR].rotation.set(C[J.aRx], 0, -C[J.aRo]); b[B.foreR].rotation.x = C[J.eR];
  b[B.armL].rotation.set(C[J.aLx], 0, C[J.aLo]); b[B.foreL].rotation.x = C[J.eL];
  b[B.legR].rotation.set(C[J.lRx], 0, -C[J.lRo]); b[B.shinR].rotation.x = C[J.kR];
  b[B.legL].rotation.set(C[J.lLx], 0, C[J.lLo]); b[B.shinL].rotation.x = C[J.kL];
}
