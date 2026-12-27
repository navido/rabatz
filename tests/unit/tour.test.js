import test from 'node:test';
import assert from 'node:assert/strict';
import { createLobby } from '../../src/net/lobby.js';
import { ARENA_IDS } from '../../src/shared/arenas.js';
import { ITEMS } from '../../src/shared/constants.js';
import { NO_GEAR } from '../../src/shared/gear.js';
import { MAX_STARS, STAR_PRIZES, cleanTour, isHelped, isOpen, recordResult, stars, union, unlocked } from '../../src/shared/tour.js';

const FRESH = cleanTour(null), won = (tour, arena, level) => recordResult(tour, { arena, level, won: true }), lost = (tour, arena) => recordResult(tour, { arena, level: 0, won: false }).tour;
test('a win opens the next arena and gives a power-up and a piece of gear', () => {
  assert.deepEqual(unlocked(FRESH), { arenas: ['dach'], items: ITEMS, gear: [], look: false });
  const { tour, news } = won(FRESH, 'dach', 0); assert.deepEqual([news.stars, news.arenas, news.items, news.gear], [1, ['kuehl'], ['weld'], ['kralle']]);
  assert.ok(isOpen(tour, 'kuehl') && !isOpen(tour, 'linie')); assert.deepEqual(FRESH, cleanTour(null)); // the old one is not changed
  assert.deepEqual(won(tour, 'dach', 0).news.items, []);
});
test('a defeat, a draw and a closed arena take and give nothing', () => {
  const { tour } = won(FRESH, 'dach', 2); assert.deepEqual(unlocked(lost(tour, 'dach')), unlocked(tour)); assert.deepEqual(recordResult(tour, { arena: 'dach', level: 0, won: null }).tour, tour);
  assert.deepEqual(won(FRESH, 'kanal', 2).tour, FRESH); assert.deepEqual(won(FRESH, 'nowhere', 2).tour, FRESH);
});
test('the best win counts for the stars', () => { let { tour } = won(FRESH, 'dach', 2); tour = won(tour, 'dach', 0).tour; assert.equal(stars(tour), 3); });
test('help comes after two defeats in a row and goes with a win', () => { let t = lost(FRESH, 'dach'); assert.ok(!isHelped(t, 'dach')); t = lost(t, 'dach'); assert.ok(isHelped(t, 'dach')); assert.ok(!isHelped(won(t, 'dach', 0).tour, 'dach')); });
test('prizes for stars come exactly at their number', () => {
  const at = (n) => { const best = [1, 1, 1, 1, 1]; let left = n - 5; for (let i = 0; i < 5; i++) { const k = Math.min(2, left); best[i] += k; left -= k; } return unlocked(cleanTour({ best })); };
  for (const p of STAR_PRIZES) { const has = (n) => (p.look ? at(n).look : at(n).gear.includes(p.gear)); assert.ok(has(p.stars)); assert.ok(!has(p.stars - 1)); } assert.equal(MAX_STARS, 15);
});
test('the whole tour ends with the champion, once', () => { let t = FRESH, n; for (const id of ARENA_IDS) ({ tour: t, news: n } = won(t, id, 0)); assert.ok(n.champion); assert.ok(!won(t, 'kanal', 2).news.champion); });
test('broken or invented data gives a clean tour', () => {
  for (const bad of [null, 7, 'x', [], {}, { best: 'x', lost: {} }, { best: [NaN, -1, 1.5] }]) assert.deepEqual(cleanTour(bad), FRESH);
  assert.deepEqual(cleanTour({ best: [0, 3, 3] }).best, [0, 0, 0, 0, 0]); assert.equal(cleanTour({ best: [99] }).best[0], 3);
  const t = cleanTour({ best: [1], gear: { boots: 'kralle', arm: 'drall' }, look: true }); assert.deepEqual(t.gear, { ...NO_GEAR, boots: 'kralle' }); assert.equal(t.look, false); assert.deepEqual(cleanTour(JSON.parse(JSON.stringify(t))), t);
});
test('two phones share what one of them has unlocked', () => {
  const a = unlocked(won(FRESH, 'dach', 0).tour), u = union(a, { items: ['jam', 'evil', '__proto__'], gear: ['drall', 'x'], arenas: 'all', look: 1 });
  assert.deepEqual(u, { arenas: ['dach', 'kuehl'], items: [...ITEMS, 'weld', 'jam'], gear: ['drall', 'kralle'].sort((p, q) => u.gear.indexOf(p) - u.gear.indexOf(q)), look: false }); for (const bad of [null, 3, []]) assert.deepEqual(union(a, bad).items, a.items);
});
test('lobby: the host picks the arena, both choose, both are ready, the guest checks the start', () => {
  const rich = unlocked(cleanTour({ best: [3, 3, 3, 3, 3] })), poor = unlocked(FRESH), mine = { gear: NO_GEAR, look: false };
  const h = createLobby({ host: true, own: poor, mine }), g = createLobby({ host: false, own: rich, mine }); h.hello(JSON.parse(JSON.stringify(rich))); g.hello(poor);
  const wire = (from, to) => to.receive(JSON.parse(JSON.stringify(from.pick())));
  g.place('kanal'); assert.equal(g.state.arena, 'dach'); h.place('kanal'); wire(h, g); assert.equal(g.state.arena, 'kanal');
  g.choose({ gear: { boots: 'bulle', arm: 'klotz' }, look: true }); g.ready(true); wire(g, h); assert.ok(!h.go); h.ready(true); assert.ok(h.go); assert.ok(!g.go);
  const d = g.started(JSON.parse(JSON.stringify(h.start()))); assert.equal(d.arena, 'kanal'); assert.deepEqual(d.gear, [NO_GEAR, { ...NO_GEAR, boots: 'bulle' }]); assert.deepEqual(d.looks, [false, true]);
  h.place('linie'); assert.ok(!h.go); wire(g, h); assert.ok(!h.go, 'a guest that is ready for another arena is not ready');
  for (const bad of [null, {}, { arena: 'x', gear: 'x', looks: {} }, { gear: [{ boots: '__proto__' }] }]) assert.deepEqual(g.started(bad), { arena: 'dach', gear: [NO_GEAR, NO_GEAR], looks: [false, false] });
});
