// "Last shift": the rules, and the promise that every level has a way to win without being won by chance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, GIFT, LEVELS, START, WEAPONS, cleanCard, forceOf } from '../../src/shared/shift.js';
import { cleanAim, createShift, weakSpot } from '../../src/sim/shift.js';
import { TEXTS } from '../../src/shared/i18n.js';
import { ICON_IDS } from '../../src/ui/icons.js';
import { play, ways } from '../../scripts/shift.mjs';

const run = (m, seconds, x = 0) => { const l = []; for (let i = 0; i < seconds * 60; i++) { m.step({ x }); l.push(...m.drainEvents()); } return l; };
const calm = (o) => { const m = createShift(o); m.state.t = -999; return m; }; // the level never begins
const row = (m, gates, d) => m.state.rows.push({ id: 1, d, gates: gates.map((g) => ({ ...g, start: g.n, got: 0 })) });

test('the same commands give the same end', () => { const a = play({ way: '01000' }), b = play({ way: '01000' }); assert.deepEqual(a, b); });
test('every level: several ways win, chance and standing still do not', () => {
  LEVELS.forEach((plan, level) => {
    const all = ways(level), good = all.filter((way) => play({ level, way }).won);
    assert.ok(good.length >= 3 && good.length <= all.length / 4, `${plan.id}: ${good.length} of ${all.length}`);
    assert.equal(plan.need.length, all[0].length);
    const m = createShift({ level }); while (m.state.phase === 'play') m.step({ x: 0 }); assert.equal(m.state.phase, 'lost'); assert.ok(m.state.t <= plan.seconds + 1);
  });
});
test('the first level is won by the railgun and by a large crew, also with a bad aim', () => {
  const rail = play({ way: '01000' }), crew = play({ way: '00010' });
  assert.ok(rail.won && crew.won); assert.ok(crew.n > rail.n * 1.5); assert.ok(play({ way: '01000', lag: 0.5, miss: 1 }).won);
  assert.ok(!play({ way: '11000' }).won || play({ way: '01000' }).t < play({ way: '11000' }).t, 'times two is worse than the gate that rises');
});
test('each card opens more ways, but not all of them', () => {
  const wins = (card) => ways().filter((way) => play({ way, card }).won).length, none = wins(null);
  for (const c of CARDS) { const n = wins(c); assert.ok(n > none && n < 20, `${c}: ${n}`); }
});
test('a gate that is hit rises up to its limit and gives its clones to whoever stands there', () => {
  const m = calm(); row(m, [{ kind: 'add', n: -5, per: 5, max: 4 }, { kind: 'times', n: 3 }], 20); run(m, 3, -2.5); assert.equal(m.state.rows[0].gates[0].n, 4);
  run(m, 1.2, -2.5); assert.equal(m.state.n, START + 4); assert.equal(m.state.log[0].start, -5);
  const o = calm(); row(o, [{ kind: 'add', n: 1, per: 5, max: 4 }, { kind: 'times', n: 3 }], 5); run(o, 1.2, 2.5); assert.equal(o.state.n, START * 3); assert.equal(o.state.log[0].side, 1);
});
test('faster throws lead to the sling and then to the railgun, which goes through several foes', () => {
  const m = calm(); for (const d of [3, 6]) row(m, [{ kind: 'tempo' }, { kind: 'tempo' }], d); const events = run(m, 1.5);
  assert.deepEqual(events.filter((e) => e.type === 'weapon').map((e) => e.tempo), [1, 2]); assert.equal(WEAPONS[m.state.tempo].id, 'rail');
  const hits = (tempo) => { const q = calm(), w = WEAPONS[tempo]; for (const d of [12, 14, 16]) q.state.foes.push({ id: d, kind: 'grunt', x: 0, d, hp: 4, max: 4, bite: 1, hit: 0 }); q.state.balls.push({ x: 0, d: 8, vx: 0, v: w.speed, force: 100, pierce: w.pierce, big: false, r: 0.16 }); return run(q, 0.35).filter((e) => e.type === 'ko').length; };
  assert.deepEqual([hits(0), hits(2)], [1, 3]); assert.ok(forceOf({ n: 10, power: 1, tempo: 2 }) > 2 * forceOf({ n: 10, power: 1, tempo: 1 }));
});
test('whoever reaches the barricade costs clones, and without clones the shift is over', () => {
  const m = calm(); m.state.foes.push({ id: 1, kind: 'heavy', x: 4, d: 2, hp: 999, max: 999, bite: 4, hit: 0 }); run(m, 1, -4); assert.equal(m.state.n, START - 4);
  m.state.foes.push({ id: 2, kind: 'heavy', x: 4, d: 2, hp: 999, max: 999, bite: 40, hit: 0 }); run(m, 1, -4); assert.equal(m.state.phase, 'lost'); assert.equal(m.state.n, 0);
});
test('a box opens only with its card', () => {
  const open = (kind, card, x) => { const m = calm({ card }); m.state.boxes.push({ id: 1, kind, x: 0, d: 30, gift: kind === 'bank' ? 'clones' : 'power', hits: kind === 'bank' ? 3 : 1 }); run(m, 5.5, x); return m.state; };
  assert.equal(open('bank', 'bank', 1.5).n, START + GIFT.clones); assert.equal(open('bank', null, 0).n, START); assert.equal(open('steel', 'wreck', 0).power, GIFT.power); assert.equal(open('steel', 'bank', 0).power, 1);
});
test('strange commands and cards change nothing', () => {
  for (const v of [null, undefined, {}, { x: NaN }, { x: '3' }, { x: Infinity }]) assert.equal(cleanAim(v), null); assert.equal(cleanAim({ x: 99 }), 5);
  assert.equal(cleanCard('__proto__'), null); const m = createShift({ level: 77, card: 'no' }); run(m, 1, NaN); assert.equal(m.state.x, 0); assert.equal(m.state.card, null);
});
test('the end names the pair of gates where the most was missing', () => { const plan = { need: [10, 20, 40] }; assert.equal(weakSpot([{ force: 10 }, { force: 5 }, { force: 20 }], plan), 1); assert.equal(weakSpot([], plan), null); });
test('every card and weapon has its texts and its sign', () => {
  for (const l of ['de', 'en']) { for (const c of [...CARDS, 'none']) for (const k of ['card', 'does']) assert.ok(TEXTS[l][`shift.${k}.${c}`]); for (const w of WEAPONS) assert.ok(TEXTS[l][`shift.w.${w.id}`]); for (const g of Object.keys(GIFT)) assert.ok(TEXTS[l][`shift.gift.${g}`]); }
  for (const c of CARDS) assert.ok(ICON_IDS.includes(c)); for (const g of Object.keys(GIFT)) assert.match(TEXTS.de[`shift.gift.${g}`], new RegExp(String(g === 'power' ? Math.round((GIFT.power - 1) * 100) : GIFT.clones)));
});
