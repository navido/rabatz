// Celebrations, disappointment, the bench and waiting. T = seconds for repeating moves, t = seconds since the anim began.
import { J, arms, legs, mix } from './anim-pose.js';
import { cheerOf } from './anim-style.js';
import { smooth } from './geo.js';

const wave = Math.sin;

// still = 1 standing .. 0 running. y = height of a jump of the sim: then the player does not hop as well.
export function cheerPose(P, c, id, st, t, T, still, y) {
  const big = c.star ? 1 : 0, k = T * st.tempo, o = st.offset, ground = still * (1 - smooth(0.02, 0.12, y));
  const size = 0.85 + 0.3 * big;
  let hop = 0;
  switch (cheerOf(id, c.goals)) {
    case 1: { // pumps the fist, the knee goes with it
      const h = wave(k * 7.5 + o), up = Math.max(0, h);
      arms(P, -1.35 - 0.75 * h * size, 0.3, -1.75 + 0.35 * h, 0.25, 0.4, -1.5);
      legs(P, -0.16, 0.14, 0.35, -0.2 - up * 0.85 * size, 0.1, 0.35 + up * 1.1 * size, ground);
      P[J.tx] = 0.12 - h * 0.12; P[J.ty] = 0.22 * h; P[J.hx] = -0.15; hop = up * 0.05;
      break;
    }
    case 2: { // arms wide like a plane, flies curves
      const h = wave(k * 3.2 + o);
      arms(P, -0.12, 1.42 - h * 0.2, -0.08, -0.12, 1.42 + h * 0.2, -0.08);
      P[J.tx] = 0.24; P[J.tz] = h * 0.34 * size; P[J.rz] = h * 0.1; P[J.hx] = -0.32;
      legs(P, -0.2, 0.16, 0.4 + 0.3 * Math.max(0, h), -0.2, 0.16, 0.4 + 0.3 * Math.max(0, -h), ground);
      break;
    }
    case 3: { // claps above the head
      const h = wave(k * 11 + o), out = 0.1 + 0.42 * h;
      arms(P, -2.35, out, -0.2, -2.35, out, -0.2);
      P[J.tx] = -0.08; P[J.hx] = -0.28; P[J.tz] = wave(k * 2.75 + o) * 0.12; hop = Math.abs(wave(k * 5.5 + o)) * 0.1 * size;
      break;
    }
    case 4: { // dances: one arm up, one down, then the other way round
      const h = wave(k * 6 + o), q = h * Math.min(1, 1.6 - 0.6 * Math.abs(h)); // stays a little at the ends
      arms(P, -1.45 - 1.25 * q, 0.5, -0.5, -1.45 + 1.25 * q, 0.5, -0.5);
      legs(P, -0.2, 0.2, 0.35 + 0.45 * Math.max(0, q), -0.2, 0.2, 0.35 + 0.45 * Math.max(0, -q), ground);
      P[J.ry] = 0.25 * q * still; P[J.tz] = -0.18 * q * size; P[J.hx] = -0.1; P[J.hy] = 0.2 * q; hop = Math.abs(h) * 0.04;
      break;
    }
    default: { // both fists up, jumps
      const h = wave(k * 9 + o);
      arms(P, -2.75 + h * 0.25, 0.3, -0.25, -2.75 - h * 0.25, 0.3, -0.25);
      P[J.hx] = -0.25; P[J.tx] = -0.06; hop = Math.abs(wave(k * 5.5 + o)) * 0.2 * size;
    }
  }
  if (big) { // the scorer starts with a star jump
    const w = 1 - smooth(0.55, 0.85, t);
    arms(P, -2.6, 0.7, -0.05, -2.6, 0.7, -0.05, w);
    legs(P, -0.05, 0.5, 0.25, -0.05, 0.5, 0.25, w * smooth(0.02, 0.15, y));
    mix(P, J.tx, -0.2, w); mix(P, J.tz, 0, w); mix(P, J.hx, -0.35, w);
  }
  P[J.y] += hop * ground;
}

const clapArms = (P, k, w) => { const h = 0.27 + 0.15 * wave(k * 9); arms(P, -0.95, -h, -1, -0.95, -h, -1, w); };

// Short and mild: a sigh or a shrug, then the head comes up again and the player claps for the others.
export function sadPose(P, id, st, t, T) {
  const k = T * st.tempo, better = smooth(0.9, 1.7, t);
  if (id % 2) { // shrugs with open hands
    const w = smooth(0, 0.25, t) * (1 - smooth(0.7, 1.1, t));
    arms(P, 0.05, 0.08, -0.15, 0.05, 0.08, -0.15); arms(P, -0.35, 0.5, -1.25, -0.35, 0.5, -1.25, w);
    P[J.tx] = 0.12; P[J.hx] = 0.2; P[J.tz] = 0.06 * w;
  } else {
    arms(P, 0.05, 0.06, -0.15, 0.05, 0.06, -0.15);
    P[J.tx] = 0.2; P[J.hx] = 0.34; P[J.hy] = wave(k * 2.4) * 0.16;
  }
  mix(P, J.tx, 0.08, better); mix(P, J.hx, -0.05, better); mix(P, J.hy, 0, better);
  clapArms(P, k + st.offset, better * smooth(-0.2, 0.3, wave(k * 0.9 + st.offset))); // now and then
}

// Signals of a referee: the right hand holds the whistle at the mouth, the left arm shows what happens.
const LEFT_ARM = {
  whistle: [-0.1, 0.12, -0.3],
  freethrow: [0, 1.5, 0], // to the side, in the direction of the attack
  seven: [-1.15, 0, -0.05], // to the mark on the floor
  passive: [-2.95, 0.42, -0.05], // without a whistle
  armup: [-2.95, 0.42, -0.05], // goal, suspension, end of a half
};
export function refereePose(P, name) {
  const whistles = name !== 'passive';
  arms(P, whistles ? -1.33 : P[J.aRx], whistles ? -0.6 : P[J.aRo], whistles ? -1.5 : P[J.eR], ...LEFT_ARM[name]);
  if (!whistles) return;
  P[J.tx] = 0.02; P[J.ty] = 0; P[J.hx] = 0;
}

// joy: 1 = own goal or win, -1 = goal of the others, 0 = nothing. tense = a shot is in the air.
export function benchPose(P, c, id, st, t, T) {
  const k = T * st.tempo, o = st.offset;
  legs(P, -1.45, 0.14, 1.45, -1.45, 0.14, 1.45);
  arms(P, -0.75, 0.05, -0.55, -0.75, 0.05, -0.55);
  P[J.y] = 0; P[J.ty] = 0; P[J.tz] = wave(k * 0.7 + o) * 0.04; P[J.tx] = 0.24 + st.lean + wave(k * 2.2 + o) * 0.02; P[J.hx] = 0;
  if (c.joy > 0) {
    const h = wave(k * 9 + o);
    if (id % 2) clapArms(P, k + o, 1); else arms(P, -2.6 + h * 0.2, 0.3, -0.3, -2.6 - h * 0.2, 0.3, -0.3);
    P[J.tx] = 0.02; P[J.hx] = -0.15; P[J.y] = Math.abs(h) * 0.03;
  } else if (c.joy < 0) { P[J.tx] = 0.36; P[J.hx] = 0.22; } else if (c.tense) { P[J.tx] = 0.46; P[J.hx] = -0.25; } else {
    const kick = Math.max(0, wave(k * 1.3 + o)) * 0.3; // swings one foot
    P[J.kR] -= kick;
  }
}

// Waiting without the ball. w = 0..1. The hands never cover the number or the crest: the team editor shows this pose.
export function idlePose(P, st, T, w) {
  const k = T * st.tempo + st.offset, h = wave(k * 1.1);
  switch (st.idle) {
    case 0: // moves the weight from one leg to the other
      P[J.tz] += h * 0.06 * w; P[J.rz] -= h * 0.035 * w; P[J.kR] += Math.max(0, h) * 0.3 * w; P[J.lRx] -= Math.max(0, h) * 0.16 * w;
      P[J.kL] += Math.max(0, -h) * 0.3 * w; P[J.lLx] -= Math.max(0, -h) * 0.16 * w;
      break;
    case 1: // swings the arms loosely
      arms(P, -0.1 + wave(k * 2.4) * 0.28, 0.16, -0.4, -0.1 - wave(k * 2.4) * 0.28, 0.16, -0.4, w); P[J.ty] += wave(k * 2.4) * 0.09 * w;
      break;
    case 2: { // light on the feet
      const b = Math.abs(wave(k * 3.4)); P[J.y] += b * 0.025 * w; P[J.kR] += (1 - b) * 0.1 * w; P[J.kL] += (1 - b) * 0.1 * w; P[J.lRx] -= (1 - b) * 0.05 * w; P[J.lLx] -= (1 - b) * 0.05 * w;
      mix(P, J.aRo, 0.26, w); mix(P, J.aLo, 0.26, w); mix(P, J.eR, -1.05, w); mix(P, J.eL, -1.05, w);
      break;
    }
    default: { // shakes out the hands now and then
      const on = smooth(0.35, 0.7, wave(k * 0.8)) * w, q = wave(k * 17) * 0.12;
      arms(P, -0.12, 0.34 + q, -0.3 - q, -0.12, 0.34 - q, -0.3 + q, on); P[J.hy] += h * 0.12 * w;
    }
  }
}
