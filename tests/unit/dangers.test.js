import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, ICE, SHOW, TRAIN, VENT, VENTS, onIce } from '../../src/shared/arenas.js';
import { ARMOUR, AREA, FIELD, STEP } from '../../src/shared/constants.js';
import { createMatch } from '../../src/sim/index.js';
import { FOE, playing, put, run } from './helpers.js';

const until = (m, phase, max = 60) => { const ev = []; for (let t = 0; t < max && m.state.danger.phase !== phase; t += STEP) ev.push(...run(m, STEP)); assert.equal(m.state.danger.phase, phase); return ev; };
const bare = (o) => createMatch({ humans: [false, false], ...o });

test('all places are the same after a turn by 180 degrees and keep away from kick-off, printers and goal areas', () => {
  const turned = (list) => list.every((q) => list.some((o) => Math.abs(o.x + q.x) < 1e-9 && Math.abs(o.z + q.z) < 1e-9));
  for (const l of [ICE, VENTS, ...ARENAS.map((a) => a.coils)]) assert.ok(turned(l)); assert.ok(ARENAS.every((a) => a.coils.length === 6));
  const m = createMatch(); for (const v of VENTS) { for (const p of m.state.players) assert.ok(Math.hypot(p.x - v.x, p.z - v.z) > VENT.r + 0.5); for (const s of [-1, 1]) { assert.ok(Math.hypot(v.x - s * FIELD.x, v.z) > AREA + VENT.r); assert.ok(Math.hypot(v.x - s * (FIELD.x - 8), Math.abs(v.z) - (FIELD.z - 1.2)) > VENT.r + 1); } }
  for (const a of ARENAS) if (['train', 'show'].includes(a.danger)) assert.ok(a.coils.every((c) => Math.abs(c.x) > TRAIN.half + 2));
});
test('ice: runners slide on it, not beside it, and the ball rolls further', () => {
  const vx = (x, z) => { const m = playing({ arena: 'kuehl' }), p = put(m, 1, x, z, { vx: 7 }); m.state.controlled[0] = 1; run(m, 0.2, { x: -1, z: 0, a: 0, b: 0, hold: false }); return p.vx; };
  assert.ok(onIce(0, 0) && !onIce(0, 9)); assert.ok(vx(0, 0) > 4); assert.ok(vx(0, 9) < 0);
  const roll = (z) => { const m = playing({ arena: 'kuehl' }); Object.assign(m.state.ball, { owner: null, mode: 'loose', x: -3, z, y: 0.16, vx: 6, vy: 0, vz: 0 }); run(m, 0.8); return m.state.ball.vx; }; assert.ok(roll(0) > roll(9) * 1.3);
});
test('train: a warning of 3 seconds comes first, then it scraps who stands on the track and nobody beside it', () => {
  const m = playing({ arena: 'linie' }), s = m.state; assert.equal(s.danger.kind, 'train');
  assert.ok(until(m, 'warn').some((e) => e.type === 'warn' && e.kind === 'train')); let t = 0; const pull = () => { put(m, 1, 0.3, 0); put(m, 2, 2.6, 0); put(m, FOE, 0, 4, { fresh: 1 }); };
  while (s.danger.phase === 'warn') { pull(); run(m, STEP); t += STEP; } assert.ok(Math.abs(t - TRAIN.warn) < 0.1);
  const ev = []; while (s.danger.phase === 'on') { if (!s.players[1].ko) put(m, 1, 0.3, 0); put(m, 2, 2.6, 0); put(m, FOE, 0, 4, { fresh: 1 }); ev.push(...run(m, STEP)); }
  assert.ok(ev.some((e) => e.type === 'ko' && e.player === 1 && e.by === 'train')); assert.ok(!s.players[2].ko); assert.ok(!s.players[FOE].ko); assert.equal(s.stats[1].kos, 0);
});
test('train: who was rammed onto the track counts for the other crew, and the ball is thrown back', () => {
  const m = playing({ arena: 'linie' }), s = m.state; until(m, 'on'); while (Math.abs(s.danger.pos) > 4) run(m, STEP); put(m, FOE, 0, 0, { down: 3 }); Object.assign(s.ball, { owner: null, mode: 'loose', x: -4, z: 0, y: 1, vx: 14, vy: 3, vz: 0 });
  while (s.danger.phase === 'on') run(m, STEP); assert.equal(s.stats[0].kos, 1); assert.ok(s.ball.x < -TRAIN.half);
});
test('train: about every 25 seconds, never in the first 4 seconds after a kick-off', () => {
  for (let seed = 1; seed < 5; seed++) {
    const m = bare({ seed, arena: 'linie', level: 1 }), at = []; let play = 0, clock = 0;
    while (m.state.phase !== 'end') { m.step(); if (m.state.phase === 'play') { play += STEP; clock += STEP; } for (const e of m.drainEvents()) { if (e.type === 'start') play = 0; if (e.type === 'train') { assert.ok(play >= TRAIN.calm - 0.05, `${play}`); at.push(clock); } } }
    assert.ok(at.length >= 3 && at.length <= 9, `${at.length}`);
  }
});
test('vents: warn, then cost 30 armour once per opening and throw runners up, half with Isolator', () => {
  for (const [gear, loss] of [[null, VENT.damage], [{ armour: 'isolator' }, VENT.damage / 2]]) {
    const m = playing({ arena: 'schmelze', gear: [gear, null] }), s = m.state; assert.ok(until(m, 'warn').some((e) => e.type === 'warn')); const i = Math.log2(s.danger.mask & -s.danger.mask), v = VENTS[i];
    while (s.danger.phase === 'warn') { put(m, 1, v.x, v.z); run(m, STEP); } const p = s.players[1], hp = p.hp; let high = 0, n = 0;
    while (s.danger.phase === 'on') { p.x = v.x; p.z = v.z; n += run(m, STEP).filter((e) => e.type === 'scald').length; high = Math.max(high, p.y); }
    const first = Math.round(hp - p.hp); assert.ok(n <= 1); assert.ok(p.down > 0); assert.ok(high > 1.5); assert.ok(first <= loss + 1 && first >= 0);
    assert.ok(Math.abs(p.max - p.hp - loss) < 2, `${p.max - p.hp} ${loss}`);
  }
});
test('Kanal X: each rule is announced 5 seconds before and never comes twice in a row', () => {
  for (let seed = 1; seed < 6; seed++) {
    const m = bare({ seed, arena: 'kanal', level: 1 }), rules = []; let told = null, wait = 0;
    while (m.state.phase !== 'end') {
      m.step(); if (m.state.phase === 'play') wait += STEP;
      for (const e of m.drainEvents()) { if (e.type === 'show') { told = e.kind; wait = 0; } if (e.type === 'rule') { assert.equal(e.kind, told); assert.ok(Math.abs(wait - SHOW.tell) < 0.1); rules.push(e.kind); } }
    }
    assert.ok(rules.length >= 5); rules.forEach((k, i) => assert.notEqual(k, rules[i - 1]));
  }
});
test('the same seed gives the same dangers in every arena', () => {
  for (const { id } of ARENAS) { const go = () => { const m = bare({ seed: 9, arena: id, level: 2, seconds: 60 }); for (let i = 0; i < 2500; i++) m.step(); return JSON.stringify(m.state); }; assert.equal(go(), go()); }
});
test('matches in every arena end, stay on the field and few clones die through dangers', () => {
  let kos = 0, by = 0;
  for (const { id } of ARENAS) for (let seed = 1; seed < 7; seed++) {
    const m = bare({ seed, arena: id, level: 1 }); let i = 0;
    for (; m.state.phase !== 'end' && i < 60 * 400; i++) { m.step(); for (const e of m.drainEvents()) if (e.type === 'ko') { kos++; if (e.by) by++; } for (const q of [...m.state.players, m.state.ball]) assert.ok(Number.isFinite(q.x + q.y + q.z) && Math.abs(q.x) < FIELD.x + 1.5 && Math.abs(q.z) <= FIELD.z, `${id} ${seed}`); }
    assert.equal(m.state.phase, 'end');
  }
  assert.ok(by / kos < 0.1, `${by} of ${kos}`);
});
test('Frostbrut passes more often than Chromhunde, Schlacke rams more often', () => {
  const count = (arena, type) => { let n = 0; for (let seed = 1; seed < 9; seed++) { const m = bare({ seed, arena, level: 1, gear: [null, null] }); while (m.state.phase !== 'end') { m.step(); for (const e of m.drainEvents()) if (e.type === type && e.player >= FOE - 1) n++; } } return n; };
  assert.ok(count('kuehl', 'pass') > count('dach', 'pass')); assert.ok(count('schmelze', 'dash') > count('dach', 'dash') * 1.2);
});
test('a weak crew wins less often', () => {
  const wins = (weak) => { let n = 0; for (let seed = 1; seed < 41; seed++) { const m = bare({ seed, arena: 'dach', level: 1, weak: [false, weak] }); while (m.state.phase !== 'end') m.step(); n += m.state.winner === 1 ? 1 : m.state.winner === null ? 0.5 : 0; } return n; };
  assert.ok(wins(true) < wins(false) - 3); assert.equal(ARMOUR, 100);
});
test('a ball that lies in a goal area does not stay there: the keeper fetches it and goes back', () => {
  for (const [x, z] of [[25.6, 2.7], [22, 4], [-21.5, -2]]) {
    const m = playing({ arena: 'dach' }); Object.assign(m.state.ball, { owner: null, mode: 'loose', team: 0, x, y: 0.16, z, vx: 0, vy: 0, vz: 0 }); let t = 0;
    while (m.state.ball.owner === null && t < 5) { run(m, STEP); t += STEP; } assert.ok(t < 3, `${x} ${t}`); run(m, 4); assert.ok(m.state.players.filter((p) => p.keeper).every((p) => Math.abs(p.x) > FIELD.x - 1.6));
  }
  let worst = 0; for (let seed = 1; seed < 25; seed++) { const m = bare({ seed, arena: 'dach', level: 1 }); let free = 0; while (m.state.phase !== 'end') { m.step(); free = m.state.ball.owner === null && m.state.phase === 'play' ? free + STEP : 0; worst = Math.max(worst, free); } } assert.ok(worst < 8, `${worst}`);
});
