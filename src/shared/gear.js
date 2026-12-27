// The gear of a crew: one piece per slot, null = standard. The numbers work in the sim, the looks are in view/figure.js.
export const SLOTS = ['armour', 'arm', 'boots'];
// Factors multiply, everything else is a value of its own. What is not named here is standard.
export const GEAR = {
  klotz: { slot: 'armour', armour: 1.5, speed: 0.975 },
  stachel: { slot: 'armour', armour: 0.8, spikes: 15 },
  isolator: { slot: 'armour', armour: 0.85, shock: 0.5 },
  schiene: { slot: 'arm', hardShot: 1.2, charge: 1.4 },
  drall: { slot: 'arm', hardShot: 0.85, bend: 26 },
  beben: { slot: 'arm', quake: 2, spread: 1.6 },
  kralle: { slot: 'boots', grip: true, ram: 0.8 },
  sprinter: { slot: 'boots', speed: 1.03, rest: 1.5 },
  bulle: { slot: 'boots', speed: 0.985, ram: 1.4 },
};
export const PIECES = Object.keys(GEAR);
export const NO_GEAR = Object.freeze({ armour: null, arm: null, boots: null });
const PLAIN = { armour: 1, speed: 1, spikes: 0, shock: 1, hardShot: 1, charge: 1, bend: 0, quake: 0, spread: 1, grip: false, ram: 1, rest: 1 };

// The numbers of a whole set. Two pieces that change the same number multiply.
export function statsOf(gear) {
  const out = { ...PLAIN };
  for (const slot of SLOTS) {
    const piece = GEAR[gear?.[slot]];
    if (!piece || piece.slot !== slot) continue;
    for (const [k, v] of Object.entries(piece)) if (k !== 'slot') out[k] = typeof v === 'number' && PLAIN[k] === 1 ? out[k] * v : v;
  }
  return out;
}
// Gear may come from storage or from the other phone. allowed: list of pieces, everything else is taken off.
export function cleanGear(anything, allowed = PIECES) {
  const out = { ...NO_GEAR };
  for (const slot of SLOTS) {
    const id = anything && typeof anything === 'object' ? anything[slot] : null;
    if (typeof id === 'string' && Object.hasOwn(GEAR, id) && GEAR[id].slot === slot && allowed.includes(id)) out[slot] = id;
  }
  return out;
}
