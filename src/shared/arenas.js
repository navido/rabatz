// The five arenas of the tour, in their order. Only data: the sim reads the rules, the view the id, the tour the rewards.
import { COILS, FIELD } from './constants.js';

const side = (list, s) => list.map((x) => ({ x: x * s, z: s * FIELD.z }));
// The track crosses the field at x = 0, so no coil can stand there. Turned by 180 degrees both sides are the same.
const BESIDE_TRACK = [...side([-18, -7, 8], 1), ...side([-18, -7, 8], -1)];

// style changes the numbers of the computer (sim/ai.js): pass, dash = how often. shot = from how far, power = how hard,
// pace = how fast, wait = how far behind the ball the crew stays. keeper = factor for the reach of its keeper.
export const PLAIN_STYLE = Object.freeze({ pass: 1, dash: 1, shot: 1, power: 1, pace: 1, wait: 0, keeper: 1 });
export const ARENAS = [
  { id: 'dach', crew: 'chrome', danger: null, coils: COILS, style: {}, gear: {}, power: 'weld', prize: 'kralle' },
  { id: 'kuehl', crew: 'frost', danger: 'ice', coils: COILS, style: { pass: 2.6, dash: 0.7, pace: 1.05 }, gear: { boots: 'kralle' }, power: 'magnet', prize: 'sprinter' },
  { id: 'linie', crew: 'rats', danger: 'train', coils: BESIDE_TRACK, style: { wait: 3, pace: 0.99, dash: 1.1 }, gear: { boots: 'sprinter' }, power: 'wave', prize: 'isolator' },
  { id: 'schmelze', crew: 'slag', danger: 'vents', coils: COILS, style: { dash: 2.2, pace: 0.93, pass: 0.7 }, gear: { armour: 'isolator' }, power: 'over', prize: 'schiene' },
  { id: 'kanal', crew: 'ratings', danger: 'show', coils: BESIDE_TRACK, style: { shot: 1.2, power: 1.4, keeper: 1.08 }, gear: { arm: 'schiene' }, power: 'jam', prize: 'beben' },
];
// The colour of each arena on the map and on the cards.
export const TINT = { dach: '#a07bff', kuehl: '#7fe0ff', linie: '#ffc53a', schmelze: '#ff7a33', kanal: '#ff4060' };
export const ARENA_IDS = ARENAS.map((a) => a.id);
export const arenaOf = (id) => ARENAS.find((a) => a.id === id) || ARENAS[0];

// ---- dangers. Everything is the same after a turn by 180 degrees, so no side has an advantage ----
export const ICE = [{ x: 0, z: 0, rx: 4.2, rz: 3 }, { x: -13, z: 7.5, rx: 4, rz: 3 }, { x: 13, z: -7.5, rx: 4, rz: 3 }]; // ellipses
export const onIce = (x, z) => ICE.some((q) => ((x - q.x) / q.rx) ** 2 + ((z - q.z) / q.rz) ** 2 < 1);
// The train drives along z at x = 0. danger.pos = z of its nose, danger.dir = 1 or -1
export const TRAIN = { half: 1.6, length: 24, speed: 38, from: FIELD.z + 6, warn: 3, every: 25, calm: 4 };
export const VENTS = [{ x: 0, z: -8.5 }, { x: 0, z: 8.5 }, { x: -10, z: -10.5 }, { x: 10, z: 10.5 }, { x: -10, z: 10.5 }, { x: 10, z: -10.5 }];
export const VENT = { r: 1.7, warn: 1.4, open: 0.8, pause: 2.8, damage: 30 }; // two opposite vents open together, one pair after the other
export const SHOW = { every: 30, tell: 5, rules: ['ice', 'train', 'vents'] };
// state.danger of a match: { kind, phase, t, mask, pos, dir, next, show }
//   kind   'ice' | 'train' | 'vents' | null: the rule that holds now
//   phase  'quiet' | 'warn' | 'on'. t = seconds left in this phase
//   mask   bits of the vents that warn or are open. pos, dir: the train
//   show   seconds until the next rule on Kanal X, else 0. next = this rule, known only while it is announced, else null
export const KINDS = [null, 'ice', 'train', 'vents'];
