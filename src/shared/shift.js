// "Last shift": the crew stands behind a barricade and throws without a break. Only data: levels, weapons and cards.
// d = way in front of the barricade (0 = barricade, ROAD.far = where everything comes from). x = across, like z in a match.
export const ROAD = { half: 5, far: 44, gate: 5 }; // gate: speed of gates and boxes
export const START = 10;      // clones at the beginning
export const MAX_CLONES = 999;

// Faster throws change the weapon: hand -> sling -> ball railgun. rate = volleys per second, hit = damage of a volley per clone.
// pierce: a ball flies on until its force is used up
export const WEAPONS = [
  { id: 'hand', rate: 2, hit: 1, speed: 26, pierce: false },
  { id: 'sling', rate: 3.4, hit: 1, speed: 34, pierce: false },
  { id: 'rail', rate: 8, hit: 1.1, speed: 78, pierce: true },
];
// Damage per second of a crew
export const forceOf = ({ n, power, tempo }) => n * power * WEAPONS[tempo].rate * WEAPONS[tempo].hit;

// Cards open another way: each one reaches a box that nobody else can open.
//   bank   two more balls per volley fly at an angle and bounce off the walls. They hit boxes with a shield in front
//   wreck  every eighth volley has a wrecking ball that flies through everything. It breaks steel boxes
export const CARDS = ['bank', 'wreck'];
export const cleanCard = (v) => (CARDS.includes(v) ? v : null);
export const CARD = { bank: { angle: 0.62, share: 0.1 }, wreck: { every: 8, force: 0.8, r: 1.1 } };
export const GIFT = { clones: 12, power: 1.15 }; // what the boxes bring

// shield: hits from the front that it takes first, a hit of the railgun counts three times. Balls at an angle and wrecking balls ignore it
// twin: breaks into two runners.   thrower: stops at THROW.stop and throws at the crew.   gold: swerves, costs nothing, brings clones
export const FOES = {
  grunt: { r: 0.55, speed: 5.4 },
  runner: { r: 0.5, speed: 8.2 },
  heavy: { r: 0.95, speed: 3.9 },
  shield: { r: 0.65, speed: 4.4, shield: 8 },
  twin: { r: 0.8, speed: 4.8 },
  thrower: { r: 0.6, speed: 6 },
  gold: { r: 0.6, speed: 4.6 },
};
export const THROW = { stop: 21, every: 2.6, speed: 11, r: 0.35 };
export const TRAIN = { warn: 2.6, on: 1.5, half: 1.5 }; // seconds of warning, seconds on the crossing, half of its width
export const SWAP = { from: 27, to: 21 };               // here a pair of gates with swap changes its sides
export const GUARD = { open: 3.2, closed: 1.7, through: 0.1 }; // the boss with a shield: seconds, and what still gets through

// Gates come in pairs, the left one first. The crew takes the one it stands in front of. swap: they change sides on the way.
//   add   n clones, per = damage for one clone more, max = how far balls can raise it. While it can rise, it stops the balls
//   times n times the clones.   tempo: the next weapon.   power: strength x 1.5.   half: costs half of the clones
// Boxes: gift 'clones' or 'power', see GIFT. Waves: bite = clones that each one costs at the barricade, gift = clones of a gold one.
// train: d = where it crosses. It scraps everybody there and stops the balls. ice: the crew slides. boss: plain, guard or thrower
// need: usual force after each pair of gates on the ways that win without a card (scripts/shift.mjs prints it).
export const LEVELS = [
  {
    id: 'gasse', seconds: 90, seed: 44,
    script: [
      { t: 0.5, wave: 'grunt', n: 6, hp: 3, bite: 1 },
      { t: 4, gates: [{ kind: 'add', n: 15, per: 5, max: 25 }, { kind: 'times', n: 2 }] },
      { t: 8, wave: 'grunt', n: 12, hp: 5, bite: 1 },
      { t: 11, wave: 'gold', n: 1, hp: 18, bite: 0, gift: 5 },
      { t: 13, wave: 'runner', n: 8, hp: 5, bite: 1 },
      { t: 17, gates: [{ kind: 'times', n: 2 }, { kind: 'tempo' }] },
      { t: 20, wave: 'twin', n: 5, hp: 16, bite: 3 },
      { t: 24, box: 'steel', x: 2.5, gift: 'power' },
      { t: 26, wave: 'heavy', n: 3, hp: 60, bite: 6 },
      { t: 30, gates: [{ kind: 'add', n: -20, per: 6, max: 60 }, { kind: 'times', n: 1.5 }] },
      { t: 34, wave: 'runner', n: 12, hp: 14, bite: 2 },
      { t: 36, wave: 'thrower', n: 2, hp: 50, bite: 4 },
      { t: 38, box: 'bank', x: -2.5, gift: 'clones' },
      { t: 40, wave: 'grunt', n: 20, hp: 20, bite: 3 },
      { t: 44, gates: [{ kind: 'tempo' }, { kind: 'times', n: 2 }] },
      { t: 47, wave: 'gold', n: 1, hp: 260, bite: 0, gift: 15 },
      { t: 48, wave: 'heavy', n: 5, hp: 180, bite: 12 },
      { t: 54, wave: 'twin', n: 7, hp: 80, bite: 8 },
      { t: 57, gates: [{ kind: 'times', n: 2 }, { kind: 'add', n: 60, per: 40, max: 90 }] },
      { t: 60, wave: 'grunt', n: 30, hp: 50, bite: 5 },
      { t: 68, boss: 16500, kind: 'plain', speed: 1.9, minions: { every: 4, n: 7, hp: 60, bite: 5 } },
    ],
    need: [61, 121, 287, 696, 1616],
  },
  {
    id: 'kuehl', seconds: 90, seed: 9, ice: true,
    script: [
      { t: 0.5, wave: 'runner', n: 6, hp: 3, bite: 1 },
      { t: 4, gates: [{ kind: 'times', n: 2 }, { kind: 'add', n: -5, per: 4, max: 22 }] },
      { t: 8, wave: 'shield', n: 3, hp: 6, bite: 2 },
      { t: 12, wave: 'grunt', n: 8, hp: 5, bite: 1 },
      { t: 17, swap: true, gates: [{ kind: 'tempo' }, { kind: 'add', n: 10, per: 8, max: 30 }] },
      { t: 20, wave: 'shield', n: 5, hp: 10, bite: 2 },
      { t: 23, wave: 'gold', n: 1, hp: 50, bite: 0, gift: 8 },
      { t: 25, box: 'bank', x: 2.5, gift: 'clones' },
      { t: 27, wave: 'runner', n: 10, hp: 9, bite: 1 },
      { t: 30, swap: true, gates: [{ kind: 'times', n: 2 }, { kind: 'add', n: 10, per: 14, max: 45 }] },
      { t: 34, wave: 'twin', n: 5, hp: 32, bite: 4 },
      { t: 38, box: 'steel', x: -2.5, gift: 'power' },
      { t: 39, wave: 'thrower', n: 2, hp: 70, bite: 5 },
      { t: 41, wave: 'grunt', n: 18, hp: 24, bite: 3 },
      { t: 44, swap: true, gates: [{ kind: 'power' }, { kind: 'tempo', half: true }] },
      { t: 48, wave: 'shield', n: 9, hp: 50, bite: 6 },
      { t: 53, wave: 'heavy', n: 4, hp: 260, bite: 14 },
      { t: 57, gates: [{ kind: 'tempo' }, { kind: 'times', n: 2 }] },
      { t: 60, wave: 'shield', n: 12, hp: 80, bite: 7 },
      { t: 63, wave: 'gold', n: 1, hp: 400, bite: 0, gift: 25 },
      { t: 68, boss: 10500, kind: 'guard', speed: 1.8, minions: { every: 5, n: 6, hp: 70, bite: 6 } },
    ],
    need: [64, 102, 272, 388, 871],
  },
  {
    id: 'linie', seconds: 90, seed: 23,
    script: [
      { t: 0.5, wave: 'grunt', n: 6, hp: 3, bite: 1 },
      { t: 4, gates: [{ kind: 'tempo' }, { kind: 'add', n: 16, per: 4, max: 32 }] },
      { t: 8, wave: 'runner', n: 8, hp: 4, bite: 1 },
      { t: 10, wave: 'thrower', n: 1, hp: 20, bite: 2 },
      { t: 15, wave: 'grunt', n: 18, hp: 8, bite: 1 }, { t: 17.6, train: 16 },
      { t: 18, gates: [{ kind: 'add', n: 10, per: 6, max: 35 }, { kind: 'times', n: 2 }] },
      { t: 22, wave: 'heavy', n: 3, hp: 45, bite: 5 },
      { t: 26, box: 'steel', x: 2.5, gift: 'power' },
      { t: 27, wave: 'gold', n: 2, hp: 50, bite: 0, gift: 6 },
      { t: 31, swap: true, gates: [{ kind: 'tempo' }, { kind: 'times', n: 2 }] },
      { t: 34.5, wave: 'grunt', n: 30, hp: 22, bite: 2 }, { t: 37, train: 16 },
      { t: 39, box: 'bank', x: -2.5, gift: 'clones' },
      { t: 41, wave: 'thrower', n: 3, hp: 90, bite: 7 },
      { t: 45, gates: [{ kind: 'add', n: -40, per: 14, max: 70 }, { kind: 'tempo', half: true }] },
      { t: 48, wave: 'twin', n: 10, hp: 70, bite: 6 },
      { t: 52, wave: 'heavy', n: 6, hp: 240, bite: 14 }, { t: 56, train: 22 },
      { t: 58, swap: true, gates: [{ kind: 'tempo' }, { kind: 'add', n: 40, per: 24, max: 140 }] },
      { t: 61, wave: 'runner', n: 26, hp: 60, bite: 5 },
      { t: 68, boss: 9600, kind: 'thrower', speed: 1.8, bite: 14, minions: { every: 6, n: 7, hp: 70, bite: 6 } },
      { t: 74, train: 14 }, { t: 82, train: 6 },
    ],
    need: [64, 139, 338, 728, 1479],
  },
];
// Which levels were won. Pure, src/shift.js saves it.
export const cleanDone = (v) => LEVELS.map((_, i) => Array.isArray(v) && v[i] === true);
