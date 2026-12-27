import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ITEMS, ARMOUR, HOT, ITEMS, PRINT, STEP, WINDUP } from '../../src/shared/constants.js';
import { GEAR, PIECES, SLOTS, cleanGear, statsOf } from '../../src/shared/gear.js';
import { TUNE, createMatch } from '../../src/sim/index.js';
import { FIELD, FOE, hand, input, playing, put, run, shotAt } from './helpers.js';

const wear = (piece, team = 0) => { const set = { [GEAR[piece].slot]: piece }; return { gear: team ? [null, set] : [set, null] }; };

test('gear is cleaned: wrong slot, unknown, locked and evil values are taken off', () => {
  assert.deepEqual(cleanGear({ armour: 'klotz', arm: 'klotz', boots: 'constructor' }), { armour: 'klotz', arm: null, boots: null });
  assert.deepEqual(cleanGear({ boots: 'bulle' }, ['kralle']), { armour: null, arm: null, boots: null });
  for (const bad of [null, 5, 'x', [], { arm: {} }]) assert.deepEqual(cleanGear(bad), { armour: null, arm: null, boots: null });
  assert.deepEqual(statsOf(null), statsOf({})); assert.equal(PIECES.length, 9); for (const slot of SLOTS) assert.equal(PIECES.filter((p) => GEAR[p].slot === slot).length, 3);
  assert.ok(Math.abs(statsOf({ armour: 'klotz', boots: 'sprinter' }).speed - GEAR.klotz.speed * GEAR.sprinter.speed) < 1e-9);
});

const speed = (o) => { const m = playing(o); const p = put(m, 1, -8, 4); m.state.controlled[0] = 1; run(m, 0.6, input({ x: 1 })); return p.vx; };
test('Klotz: more armour, slower', () => { assert.equal(Math.round(playing(wear('klotz')).state.players[1].hp), Math.round(ARMOUR * GEAR.klotz.armour)); assert.ok(speed(wear('klotz')) < speed()); });
test('Sprinter: faster, longer wait between two rams', () => {
  assert.ok(speed(wear('sprinter')) > speed());
  const rest = (o) => { const m = playing(o); put(m, 1, -8, 4); m.state.controlled[0] = 1; run(m, STEP, input({ x: 1, b: 1 })); return m.state.players[1].rest; }; assert.ok(rest(wear('sprinter')) > rest() * 1.2);
});
const ram = (o) => { const m = playing(o); const p = put(m, 1, -8, 4); m.state.controlled[0] = 1; const x = p.x; run(m, STEP, input({ x: 1, b: 1 })); while (p.dash > 0) run(m, STEP, input({ x: 1, b: 1 })); return p.x - x; };
test('Bulle: longer ram, slower', () => { assert.ok(ram(wear('bulle')) > ram() * 1.25); assert.ok(speed(wear('bulle')) < speed()); });
test('Kralle: no sliding on oil and ice, shorter ram', () => {
  assert.ok(ram(wear('kralle')) < ram() * 0.95);
  const turn = (o, change) => { const m = playing(o); const p = put(m, 1, 0, 0, { vx: 7 }); m.state.controlled[0] = 1; change?.(m.state); run(m, 0.2, input({ x: -1 })); return p.vx; };
  const oil = (s) => { s.oil[0] = 5; };
  assert.ok(turn({}, oil) > 4); assert.ok(turn(wear('kralle'), oil) < 0); assert.ok(turn({ arena: 'kuehl' }) > 4); assert.ok(turn({ arena: 'kuehl', ...wear('kralle') }) < 0);
});
test('Stachel: who rams loses armour, the own armour is thinner', () => {
  const m = playing(wear('stachel', 1)); put(m, FOE, 0, 0); put(m, 1, -1.3, 0); m.state.controlled[0] = 1;
  const ev = run(m, 0.3, input({ x: 1, b: 1 })); assert.ok(ev.some((e) => e.type === 'spike' && e.player === 1)); assert.ok(m.state.players[1].hp < ARMOUR - 13); assert.equal(m.state.players[FOE].max, ARMOUR * GEAR.stachel.armour);
});
test('Isolator: half damage from walls and vents, thinner armour', () => {
  const lost = (o) => { const m = playing(o), p = m.state.players[2]; Object.assign(p, { x: 0, z: FIELD.z - 1, down: 1, vz: 9, vx: 0, shocked: false }); m.state.controlled[0] = 1; const hp = p.hp; run(m, 0.3); return hp - p.hp; };
  assert.ok(Math.abs(lost(wear('isolator')) - lost() / 2) < 1.5); assert.ok(playing(wear('isolator')).state.players[1].max < ARMOUR);
});
const shot = (o, hold, b = 1) => { const m = playing(o); hand(m, 1, 10, 0); run(m, hold, input({ b, hold: true })); const c = m.state.charge[0]; run(m, WINDUP + 0.05, input({ b })); return { c, v: Math.hypot(m.state.ball.vx, m.state.ball.vz) }; };
test('Schiene: full throws are faster, charging takes longer', () => { assert.ok(shot(wear('schiene'), 1.1).v > shot({}, 1.1).v * 1.12); assert.ok(shot(wear('schiene'), 0.4).c < shot({}, 0.4).c * 0.8); });
test('Drall: the stick bends the ball, full throws are slower', () => {
  const z = (o, dir) => { const m = playing(o); shotAt(m, { x: -5, vx: 20 }); run(m, 0.4, input({ z: dir })); return m.state.ball.z; };
  assert.ok(z(wear('drall'), 1) > 1.2); assert.ok(z(wear('drall'), -1) < -1.2); assert.equal(z({}, 1), 0); assert.ok(shot(wear('drall'), 1.1).v < shot({}, 1.1).v * 0.95);
});
test('Drall: the computer bends the ball, too, and still hits the goal', () => {
  const m = playing({ humans: [false, true], ...wear('drall') }); hand(m, 1, 12, 5); m.state.players[1].act = null; put(m, FOE - 1, 26, -2);
  const s = m.state; s.players[1].act = { type: 'shoot', t: WINDUP, aim: 0.6, power: 0.5 }; let side = 0;
  for (let i = 0; i < 60 && s.phase === 'play' && (s.ball.owner !== null || s.ball.x < 26); i++) { m.step(); if (s.ball.mode === 'shot') side ||= s.ball.curl; }
  assert.ok(side !== 0); assert.ok(Math.abs(s.ball.z) < 3.4, `z ${s.ball.z}`);
});
test('Beben: a hard hit knocks down who stands near, throws are less accurate', () => {
  const falls = (o) => { const m = playing(o); put(m, FOE, 3, 0); put(m, FOE + 1, 4, 1.3); put(m, FOE + 2, 4, 5); shotAt(m); const ev = run(m, 0.12); return [m.state.players[FOE + 1].down > 0, m.state.players[FOE + 2].down > 0, ev.some((e) => e.type === 'quake')]; };
  assert.deepEqual(falls(wear('beben')), [true, false, true]); assert.deepEqual(falls({}), [false, false, false]);
  const miss = (o) => { let sum = 0; for (let seed = 1; seed < 40; seed++) { const m = playing({ ...o, seed }); hand(m, 1, 12, 0); run(m, 0.75, input({ b: 1, hold: true, z: 0 })); m.state.ball.y = 1; run(m, WINDUP + 0.03, input({ b: 1, z: 0 })); const b = m.state.ball, k = Math.abs(b.z + b.vz / b.vx * (FIELD.x - b.x)); sum += Math.abs(k - (2.5 - 0.35) * 0.75); } return sum; };
  assert.ok(miss(wear('beben')) > miss({}) * 1.3);
});

// ---- power-ups ----
const take = (kind, change, o) => { const m = playing({ items: ALL_ITEMS, ...o }); put(m, 1, 0, 0); change?.(m.state, m); m.state.item = { kind, x: 0, z: 0, t: 0 }; const ev = run(m, STEP * 2); assert.ok(ev.some((e) => e.type === 'item' && e.kind === kind)); return m; };
test('Schweißer: full armour, scrapped clones return at once', () => { const m = take('weld', (s) => { s.players[2].hp = 20; Object.assign(s.players[3], { ko: true, down: PRINT, hp: 0 }); s.players[FOE].hp = 20; }); assert.equal(m.state.players[2].hp, ARMOUR); assert.ok(!m.state.players[3].ko && m.state.players[3].hp === ARMOUR); assert.ok(m.state.players[FOE].hp < 25); });
test('Magnet: loose balls fly to the own crew', () => {
  const near = (kind) => { const m = take(kind); Object.assign(m.state.ball, { owner: null, mode: 'loose', x: 2, z: 6, y: 0.2, vx: 0, vy: 0, vz: 0 }); run(m, 1.2); return m.state.ball.owner !== null && m.state.ball.owner < FOE - 1; };
  assert.ok(near('magnet')); assert.ok(!near('stim'));
});
test('Druckwelle: knocks down opponents within 6 metres, nobody else', () => { const m = take('wave', (s, q) => { put(q, FOE, 4, 0); put(q, FOE + 1, 9, 0); put(q, 2, 3, 2); }); const d = (i) => m.state.players[i].down > 0; assert.deepEqual([d(FOE), d(FOE + 1), d(2)], [true, false, false]); assert.ok(m.state.players[FOE].hp > ARMOUR - 1); });
test('Übertakter: throws are charged at once and the ball stays cool', () => {
  const m = take('over'); hand(m, 1, 0, 4); assert.ok(!run(m, HOT + 0.5).some((e) => e.type === 'hot')); run(m, STEP, input({ b: 1, hold: true })); assert.equal(m.state.charge[0], 1); m.state.charge[0] = 0;
  m.state.over[0] = 0.1; assert.ok(!run(m, HOT * 0.5, input({ b: 1, hold: true })).some((e) => e.type === 'hot')); // no surprise at its end
});
test('Störsender: the other keeper is slower for 5 seconds, then normal again', () => {
  const way = (m) => { const k = m.state.players[FOE - 1]; k.z = -2; Object.assign(m.state.ball, { owner: null, mode: 'loose', x: 0, y: 1, z: 12, vx: 0, vz: 0, vy: 0 }); const z = k.z; run(m, 0.3); return k.z - z; };
  const m = take('jam'), slow = way(m); assert.equal(m.state.jam[0], 0); run(m, TUNE.jamTime); assert.ok(way(m) > slow * 1.8);
});
test('locked power-ups never appear', () => {
  const kinds = (items) => { const seen = new Set(); for (let seed = 1; seed < 7; seed++) { const m = createMatch({ seed, humans: [false, false], items }); while (m.state.phase !== 'end') { m.step(); for (const e of m.drainEvents()) if (e.type === 'itemUp') seen.add(e.kind); } } return seen; };
  assert.ok([...kinds(undefined)].every((k) => ITEMS.includes(k))); const all = kinds(ALL_ITEMS); assert.ok(all.size > 6);
});
