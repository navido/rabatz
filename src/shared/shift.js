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

export const FOES = {
  grunt: { r: 0.55, speed: 5.4 },
  runner: { r: 0.5, speed: 8.2 },
  heavy: { r: 0.95, speed: 3.9 },
};
// Gates come in pairs, the left one first. The crew takes the one it stands in front of.
//   add   n clones, per = damage for one clone more, max = how far balls can raise it. While it can rise, it stops the balls
//   times n times the clones.   tempo: the next weapon
// Boxes: gift 'clones' or 'power', see GIFT. Waves: bite = clones that each one costs at the barricade.
// need: usual force after each pair of gates on the ways that win without a card (scripts/shift.mjs prints it).
export const LEVELS = [
  {
    id: 'gasse', seconds: 90, seed: 44,
    script: [
      { t: 0.5, wave: 'grunt', n: 6, hp: 3, bite: 1 },
      { t: 4, gates: [{ kind: 'add', n: 15, per: 5, max: 25 }, { kind: 'times', n: 2 }] },
      { t: 8, wave: 'grunt', n: 12, hp: 5, bite: 1 },
      { t: 13, wave: 'runner', n: 8, hp: 5, bite: 1 },
      { t: 17, gates: [{ kind: 'times', n: 2 }, { kind: 'tempo' }] },
      { t: 20, wave: 'grunt', n: 16, hp: 10, bite: 2 },
      { t: 24, box: 'steel', x: 2.5, gift: 'power' },
      { t: 26, wave: 'heavy', n: 3, hp: 60, bite: 6 },
      { t: 30, gates: [{ kind: 'add', n: -20, per: 6, max: 60 }, { kind: 'times', n: 1.5 }] },
      { t: 34, wave: 'runner', n: 14, hp: 14, bite: 2 },
      { t: 38, box: 'bank', x: -2.5, gift: 'clones' },
      { t: 40, wave: 'grunt', n: 24, hp: 20, bite: 3 },
      { t: 44, gates: [{ kind: 'tempo' }, { kind: 'times', n: 2 }] },
      { t: 48, wave: 'heavy', n: 5, hp: 180, bite: 12 },
      { t: 54, wave: 'runner', n: 20, hp: 35, bite: 4 },
      { t: 57, gates: [{ kind: 'times', n: 2 }, { kind: 'add', n: 60, per: 40, max: 90 }] },
      { t: 60, wave: 'grunt', n: 30, hp: 50, bite: 5 },
      { t: 68, boss: 14500, speed: 1.9, minions: { every: 4, n: 7, hp: 60, bite: 5 } },
    ],
    need: [65, 114, 275, 625, 1355],
  },
];
