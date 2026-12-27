// The progress of the tour. Pure functions: nothing here knows the storage, main.js saves what they return.
import { ARENAS, ARENA_IDS } from './arenas.js';
import { ITEMS, ALL_ITEMS } from './constants.js';
import { PIECES, cleanGear } from './gear.js';

export const STAR_PRIZES = [{ stars: 6, gear: 'klotz' }, { stars: 8, gear: 'bulle' }, { stars: 10, gear: 'stachel' }, { stars: 12, gear: 'drall' }, { stars: 15, look: true }];
export const MAX_STARS = ARENAS.length * 3;
const whole = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
const each = (list, max) => ARENAS.map((_, i) => whole(Array.isArray(list) ? list[i] : 0, max));

// best: stars of the best win per arena, 0 = not won. lost: defeats in a row. gear: last choice. look: black chrome is worn
export function cleanTour(anything) {
  const o = anything && typeof anything === 'object' && !Array.isArray(anything) ? anything : {};
  const best = each(o.best, 3);
  for (let i = 1; i < best.length; i++) if (!best[i - 1]) best[i] = 0; // nobody wins an arena that was never open
  const tour = { best, lost: each(o.lost, 9), gear: null, look: false };
  const has = unlocked(tour);
  tour.gear = cleanGear(o.gear, has.gear); tour.look = o.look === true && has.look;
  return tour;
}
export const stars = (tour) => tour.best.reduce((a, b) => a + b, 0);
export function isOpen(tour, arena) { const i = ARENA_IDS.indexOf(arena); return i === 0 || (i > 0 && tour.best[i - 1] > 0); }
export const isHelped = (tour, arena) => (tour.lost[ARENA_IDS.indexOf(arena)] || 0) >= 2;

// { arenas, items, gear, look }: everything that this tour has opened
export function unlocked(tour) {
  const won = ARENAS.filter((_, i) => tour.best[i] > 0), n = stars(tour), prizes = STAR_PRIZES.filter((p) => n >= p.stars);
  return {
    arenas: ARENA_IDS.filter((id) => isOpen(tour, id)), items: [...ITEMS, ...won.map((a) => a.power)],
    gear: [...won.map((a) => a.prize), ...prizes.filter((p) => p.gear).map((p) => p.gear)], look: prizes.some((p) => p.look),
  };
}
// result: { arena, level 0..2, won: true | false | null (draw) }. Returns the new tour and what is new:
// { stars, arenas, items, gear, look, champion }. champion = the last arena was won for the first time
export function recordResult(old, { arena, level, won }) {
  const i = ARENA_IDS.indexOf(arena), tour = { ...old, best: [...old.best], lost: [...old.lost] };
  const news = { stars: 0, arenas: [], items: [], gear: [], look: false, champion: false };
  if (i < 0 || !isOpen(old, arena) || won === null) return { tour, news };
  if (!won) { tour.lost[i] = Math.min(9, tour.lost[i] + 1); return { tour, news }; }
  tour.lost[i] = 0; tour.best[i] = Math.max(tour.best[i], whole(level, 2) + 1);
  const a = unlocked(old), b = unlocked(tour), more = (k) => b[k].filter((v) => !a[k].includes(v));
  return { tour, news: { stars: tour.best[i] - old.best[i], arenas: more('arenas'), items: more('items'), gear: more('gear'), look: b.look && !a.look, champion: i === ARENAS.length - 1 && !old.best[i] } };
}

// ---- two phones: both choose from everything that one of them has opened ----
export function cleanUnlocked(anything) { // comes from the other phone
  const pick = (k, all, base) => all.filter((v) => base.includes(v) || (Array.isArray(anything?.[k]) && anything[k].includes(v)));
  return { arenas: pick('arenas', ARENA_IDS, [ARENA_IDS[0]]), items: pick('items', ALL_ITEMS, ITEMS), gear: pick('gear', PIECES, []), look: anything?.look === true };
}
export function union(a, b) {
  const x = cleanUnlocked(a), y = cleanUnlocked(b), both = (k, all) => all.filter((v) => x[k].includes(v) || y[k].includes(v));
  return { arenas: both('arenas', ARENA_IDS), items: both('items', ALL_ITEMS), gear: both('gear', PIECES), look: x.look || y.look };
}
