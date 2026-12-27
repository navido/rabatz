import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMOUR, AREA, COILS, FAR, FIELD, GOAL, HOT, PER_TEAM, PRINT, STEP, WINDUP } from '../../src/shared/constants.js';
import { NO_INPUT, TUNE, cleanInput, createMatch } from '../../src/sim/index.js';
import { WINDUP as POSE } from '../../src/view/anim-throw.js';

const FOE = PER_TEAM + 1; // the first runner of the other team
const input = (o) => ({ ...NO_INPUT, ...o });
function playing(o = {}) { // a match in which everybody except player 1 is far away
  const m = createMatch({ seed: 3, humans: [true, true], ...o });
  while (m.state.phase !== 'play') m.step([NO_INPUT, NO_INPUT]);
  for (const p of m.state.players) if (!p.keeper) { p.x = p.team ? 17 : -17; p.z = -12 + (p.id % PER_TEAM) * 0.9; }
  m.drainEvents();
  return m;
}
function hand(m, id, x, z) { const s = m.state, p = s.players[id]; p.x = x; p.z = z; Object.assign(s.ball, { owner: id, mode: 'held', team: p.team }); s.controlled[p.team] = id; p.hold = 0; return p; }
const run = (m, seconds, a = NO_INPUT, b = NO_INPUT) => { const l = []; for (let t = 0; t < seconds; t += STEP) { m.step([a, b]); l.push(...m.drainEvents()); } return l; };

test('the same seed gives the same match, another seed another one', () => {
  const play = (seed) => { const m = createMatch({ seed, humans: [false, false], level: 1, seconds: 20 }); for (let i = 0; i < 1500; i++) m.step(); return JSON.stringify(m.state); };
  assert.equal(play(4), play(4)); assert.notEqual(play(4), play(5));
});

test('matches of the computer end, have goals and stay on the field', () => {
  let goals = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const m = createMatch({ seed, humans: [false, false], level: seed % 3 });
    const stay = Array(PER_TEAM * 2).fill(0);
    let i = 0;
    for (; m.state.phase !== 'end' && i < 60 * 400; i++) {
      m.step();
      const s = m.state;
      for (const q of [...s.players, s.ball]) assert.ok(Number.isFinite(q.x + q.y + q.z) && Math.abs(q.x) < FIELD.x + 1.5 && Math.abs(q.z) <= FIELD.z, `${seed} ${i}`);
      for (const p of s.players) { // after a jump everybody leaves the goal area quickly
        const inside = !p.keeper && p.jump <= 0 && p.down <= 0 && Math.hypot(Math.abs(p.x) - FIELD.x, p.z) < AREA - 0.3;
        stay[p.id] = inside && s.phase === 'play' ? stay[p.id] + STEP : 0; assert.ok(stay[p.id] < 1.2, `${seed} ${i} player ${p.id}`);
      }
    }
    assert.equal(m.state.phase, 'end'); goals += m.state.score[0] + m.state.score[1];
  }
  assert.ok(goals > 24 && goals < 200, `goals ${goals}`);
});

test('a harder computer scores more against the easy team-mates of nobody', () => {
  const sum = (level) => { let g = 0; for (let seed = 1; seed < 9; seed++) { const m = createMatch({ seed, humans: [false, false], level }); while (m.state.phase !== 'end') m.step(); g += m.state.score[0] + m.state.score[1]; } return g; };
  assert.ok(sum(2) > sum(0));
});

test('a slam knocks the holder over and the ball flies away', () => {
  const m = playing(); hand(m, FOE, 0, 0); const p = m.state.players[1]; p.x = -1.3; p.z = 0; m.state.controlled[0] = 1;
  const ev = run(m, 0.3, input({ x: 1, b: 1 }));
  assert.ok(ev.some((e) => e.type === 'slam' && e.had && e.player === FOE));
  assert.ok(m.state.players[FOE].down > 0); assert.notEqual(m.state.ball.owner, FOE);
});

test('nobody falls during the own Rabatz time, or right after a fall', () => {
  for (const change of [(s) => { s.rabatz[1] = 5; }, (s) => { s.players[FOE].safe = 1; }]) {
    const m = playing(); hand(m, FOE, 0, 0); const p = m.state.players[1]; p.x = -1.3; p.z = 0; m.state.controlled[0] = 1; change(m.state);
    run(m, 0.3, input({ x: 1, b: 1 })); assert.equal(m.state.players[FOE].down, 0);
  }
});

test('a scrapped clone is replaced by a new one after a while', () => {
  const m = playing(); hand(m, FOE, 0, 0); const v = m.state.players[FOE], p = m.state.players[1]; v.hp = 10; p.x = -1.3; p.z = 0; m.state.controlled[0] = 1;
  const ev = run(m, 0.3, input({ x: 1, b: 1 })); assert.ok(ev.some((e) => e.type === 'ko' && e.player === FOE)); assert.ok(v.ko); assert.equal(m.state.stats[0].kos, 1); assert.notEqual(m.state.controlled[1], FOE);
  m.state.phase = 'play'; const x = v.x; run(m, 1); assert.equal(v.x, x);
  for (let i = 0; i < (PRINT + 4) * 60 && v.ko; i++) m.step([NO_INPUT, NO_INPUT]);
  assert.ok(!v.ko && v.hp >= ARMOUR - 0.1 && v.safe >= 0);
});

test('who is thrown into the wall gets the current, once per fall', () => {
  const m = playing(), p = m.state.players[2]; Object.assign(p, { x: 0, z: FIELD.z - 1, down: 1, vz: 9, vx: 0, shocked: false }); m.state.controlled[0] = 1;
  const ev = run(m, 0.8).filter((e) => e.type === 'shock' && e.player === 2); assert.equal(ev.length, 1); assert.ok(p.hp < ARMOUR - 10);
});

test('a hard throw knocks a defender down and flies on, a soft one does not', () => {
  for (const [power, falls] of [[1, true], [0.2, false]]) {
    const m = playing(), p = m.state.players[FOE]; Object.assign(p, { x: 3, z: 0, safe: 0 });
    Object.assign(m.state.ball, { owner: null, mode: 'shot', team: 0, from: 1, power, tried: [], x: 1.5, y: 1.2, z: 0, vx: 22, vy: 1, vz: 0 });
    const ev = run(m, 0.12); assert.equal(ev.some((e) => e.type === 'smash'), falls); assert.equal(p.down > 0, falls); if (falls) assert.ok(m.state.ball.vx > 10);
  }
});

test('the ball gets too hot after four seconds', () => {
  const m = playing(); hand(m, 1, 0, 4);
  assert.ok(!run(m, HOT - 0.2).some((e) => e.type === 'hot'));
  assert.ok(run(m, 0.4).some((e) => e.type === 'hot')); assert.notEqual(m.state.ball.owner, 1);
});

test('holding the button makes the throw harder, letting go throws', () => {
  const speed = (hold) => { const m = playing(); hand(m, 1, 10, 0); run(m, hold, input({ b: 1, hold: true })); assert.ok(m.state.ball.owner === 1); const ev = run(m, WINDUP + 0.05, input({ b: 1 })); assert.ok(ev.some((e) => e.type === 'shot')); return Math.hypot(m.state.ball.vx, m.state.ball.vz); };
  assert.ok(speed(TUNE.charge) > speed(0.05) + 8);
});

test('a goal from far away counts twice, a near one once', () => {
  for (const [far, points] of [[true, 2], [false, 1]]) {
    const m = playing(), b = m.state.ball; m.state.players[PER_TEAM].z = 1.5; m.state.players[PER_TEAM].block = 9;
    Object.assign(b, { owner: null, mode: 'shot', team: 0, from: 1, far, tried: [PER_TEAM], x: FIELD.x - 1, y: 1, z: -1, vx: 20, vy: 0, vz: 0 });
    run(m, 0.2); assert.deepEqual(m.state.score, [points, 0]);
  }
  assert.ok(FAR > AREA);
});

test('a coil fills the bar, a full bar starts the Rabatz time', () => {
  const m = playing(); m.state.volt[0] = 0.8;
  Object.assign(m.state.ball, { owner: null, mode: 'pass', team: 0, from: 1, x: COILS[0].x, y: 1, z: FIELD.z - 1.5, vx: 0, vy: 1, vz: 14 });
  const ev = run(m, 0.3);
  assert.ok(ev.some((e) => e.type === 'coil' && e.team === 0)); assert.ok(ev.some((e) => e.type === 'rabatz')); assert.ok(m.state.rabatz[0] > 6);
});

test('a pass goes to the mate in the direction of the stick', () => {
  const m = playing(); hand(m, 1, 0, 0); Object.assign(m.state.players[2], { x: 6, z: -6 }); Object.assign(m.state.players[3], { x: 6, z: 6 });
  run(m, 0.05, input({ x: 0.7, z: 0.7, a: 1 })); assert.equal(m.state.ball.target, 3);
});

test('a jump leads into the goal area, running does not', () => {
  const m = playing(); const p = hand(m, 1, FIELD.x - AREA - 1, 0);
  run(m, 0.6, input({ x: 1 })); assert.ok(FIELD.x - p.x > AREA - 0.2);
  p.hold = 0; run(m, 0.1, input({ x: 1, b: 1, hold: true })); run(m, 0.3, input({ x: 1, b: 1 })); assert.ok(p.y > 0.3 && FIELD.x - p.x < AREA);
});

test('a draw leads to a golden goal, then to an end', () => {
  const m = createMatch({ seed: 2, humans: [true, true], seconds: 0.5 }), ev = run(m, 3);
  assert.ok(ev.some((e) => e.type === 'golden')); m.state.goldenT = 44.9; run(m, 3);
  assert.equal(m.state.phase, 'end');
});

test('input from another phone is cleaned', () => {
  assert.deepEqual(cleanInput({ x: 'a', z: NaN, a: -4, b: 2.7, hold: 'yes' }), { x: 0, z: 0, a: 0, b: 2, hold: false });
  assert.deepEqual(cleanInput(null), NO_INPUT); const i = cleanInput({ x: 90, z: 90 }); assert.ok(Math.hypot(i.x, i.z) <= 1.0001);
});

test('the pose and the sim release the ball at the same time', () => assert.deepEqual(POSE, [WINDUP, WINDUP]));
test('the goal fits into the goal area', () => assert.ok(GOAL.half < AREA));
