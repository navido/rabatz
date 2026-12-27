// Small seeded random generator (mulberry32). The whole match uses only this,
// so the same seed and the same commands always give the same match.
export function createRng(seed) {
  let a = (Number(seed) || 0) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    chance: (p) => next() < p,
    sign: () => (next() < 0.5 ? -1 : 1),
    pick: (list) => list[Math.floor(next() * list.length)],
    // Bell-shaped noise, never further out than 3 * sigma.
    noise: (sigma) => (next() + next() + next() + next() - 2) * 1.5 * sigma,
  };
}
