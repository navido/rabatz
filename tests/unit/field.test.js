// Kick-off, run-up, catapults, passes over the wall and how the computer defends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AREA, FIELD, PER_TEAM, SLINGS, STEP } from '../../src/shared/constants.js';
import { NO_INPUT, createMatch } from '../../src/sim/index.js';
import { FOE, hand, input, playing, put, run } from './helpers.js';

test('kick-off: the middle shoots the ball up at the start, after a goal the crew that let it in has the ball', () => {
  const m = createMatch({ seed: 2, humans: [true, true] }), s = m.state;
  const score = (team) => { const d = team ? -1 : 1; Object.assign(s.ball, { owner: null, mode: 'shot', team, from: team * PER_TEAM + 1, tried: [0, PER_TEAM], curl: 0, x: d * (FIELD.x - 0.5), y: 1, z: 0, vx: d * 25, vy: 0, vz: 0 }); run(m, 0.1); assert.equal(s.phase, 'goal'); };
  const launch = () => { let high = 0; while (s.phase !== 'play') m.step([NO_INPUT, NO_INPUT]); assert.equal(s.ball.owner, null); assert.ok(m.drainEvents().some((e) => e.type === 'launch')); for (let i = 0; i < 60; i++) { m.step([NO_INPUT, NO_INPUT]); high = Math.max(high, s.ball.y); } assert.ok(high > 4 && Math.abs(s.ball.x) < 2, `${high}`); };
  launch();
  for (const team of [0, 1]) {
    score(team); while (s.phase !== 'kickoff') m.step([NO_INPUT, NO_INPUT]);
    const p = s.players[s.ball.owner]; assert.equal(p.team, 1 - team); assert.equal(s.controlled[1 - team], p.id); assert.ok(Math.hypot(s.ball.x, s.ball.z) < 0.01);
    for (const q of s.players) if (q.team === team) assert.ok(Math.hypot(q.x, q.z) > 5);
    m.drainEvents(); while (s.phase !== 'play') m.step([NO_INPUT, NO_INPUT]); assert.equal(s.ball.owner, p.id); assert.ok(p.safe > 0.9); const ev = m.drainEvents(); assert.ok(ev.some((e) => e.type === 'start') && !ev.some((e) => e.type === 'launch'));
  }
});

test('the hatch gives no side an advantage: both crews catch the first ball about equally often', () => {
  let left = 0; const n = 200;
  for (let seed = 1; seed <= n; seed++) { const m = createMatch({ seed: seed * 7919, humans: [false, false], level: 1, arena: 'dach' }), s = m.state; for (let i = 0; i < 900 && s.ball.team === null; i++) m.step(); if (s.ball.team === 0) left++; }
  assert.ok(left > n * 0.38 && left < n * 0.62, `${left} of ${n}`);
});

test('run-up: straight ahead gets faster, most of all with the ball, and a turn costs it', () => {
  const speed = (ball, seconds) => { const m = playing(), p = put(m, 1, -12, 3); m.state.controlled[0] = 1; if (ball) hand(m, 1, -12, 3); else Object.assign(m.state.ball, { owner: FOE, mode: 'held', team: 1 }); run(m, seconds, input({ x: 1 })); return { v: p.vx, m, p }; };
  assert.ok(speed(true, 1.6).v > speed(true, 0.3).v * 1.2); assert.ok(speed(false, 1.6).v > speed(false, 0.3).v * 1.08); assert.ok(speed(true, 1.6).v > speed(false, 1.6).v);
  const { m, p } = speed(true, 1.6); run(m, 0.3, input({ z: 1 })); assert.ok(p.run < 0.3, `${p.run}`);
});

test('nobody runs into the goal area, however fast', () => {
  const m = playing(), p = hand(m, 1, 8, 0); m.state.stim[0] = 9; m.state.rabatz[0] = 9; let near = 99;
  for (let i = 0; i < 180; i++) { p.hold = 0; m.step([input({ x: 1 }), NO_INPUT]); near = Math.min(near, Math.hypot(FIELD.x - p.x, p.z)); } assert.ok(near > AREA - 0.2, `${near}`);
});

test('a catapult throws a runner the way they run, for both crews, and only at its place', () => {
  assert.ok(SLINGS.every((q) => SLINGS.some((o) => o.x === -q.x && o.z === -q.z)));
  const thrown = (id, x, z, way) => { const m = playing(), p = put(m, id, x, z), t = id < PER_TEAM ? 0 : 1; m.state.controlled[t] = id; const i = input({ x: way }), ev = run(m, 0.2, t ? NO_INPUT : i, t ? i : NO_INPUT); return ev.some((e) => e.type === 'sling' && e.player === id) ? p.vx : 0; };
  const z = FIELD.z - 0.8, x = SLINGS[0].x;
  assert.ok(thrown(1, x, z, 1) > 9); assert.ok(thrown(1, x, z, -1) < -9); assert.ok(thrown(FOE, x, -z, -1) < -9); assert.equal(thrown(1, x, 0, 1), 0); assert.equal(thrown(1, 0, z, 1), 0);
});

test('a pass over the wall reaches the mate, from both sides', () => {
  for (const side of [-1, 1]) {
    const m = playing(), s = m.state; hand(m, 1, -4, side * 8); put(m, 2, 7, side * 8);
    put(m, FOE, 1.5, side * 8, { down: 9 }); // lies in the direct way, so only the wall counts
    const ev = run(m, 0.05, input({ x: 0.62, z: side * 0.78 })); assert.ok(!ev.some((e) => e.type === 'pass'));
    ev.push(...run(m, 1.6, input({ x: 0.62, z: side * 0.78, a: 1 })));
    assert.ok(ev.some((e) => e.type === 'wall' || e.type === 'coil'), 'touches the wall'); assert.ok(ev.some((e) => e.type === 'bank' && e.player === 2), `side ${side}`); assert.equal(s.ball.team, 0);
  }
});

test('at the kick-off only a few go to the middle, the others keep their places', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const m = createMatch({ seed, humans: [false, false], level: 1, arena: 'dach' }), s = m.state; while (s.phase !== 'play') m.step(); for (let i = 0; i < 80; i++) m.step();
    for (const team of [0, 1]) { const at = s.players.filter((p) => p.team === team && !p.keeper && Math.hypot(p.x, p.z) < 4).length; assert.ok(at <= 2, `seed ${seed}: ${at}`); }
  }
});

test('the computer marks opponents and does not run after the ball with everybody', () => {
  for (const level of [0, 1, 2]) {
    let near = 0, n = 0, loose = 0, k = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const m = createMatch({ seed: seed * 7919, humans: [false, false], level, arena: 'dach' }), s = m.state;
      while (s.phase !== 'end') {
        m.step(); const h = s.players[s.ball.owner]; if (s.phase !== 'play' || !h || h.keeper) continue;
        const all = s.players.filter((p) => p.team !== h.team && !p.keeper && p.down <= 0); near += all.filter((p) => Math.hypot(p.x - h.x, p.z - h.z) < 4).length; n++;
        for (const q of s.players) if (q.team === h.team && q !== h && !q.keeper && q.down <= 0 && Math.hypot(q.x - (h.team ? -FIELD.x : FIELD.x), q.z) < 14) { k++; if (all.every((p) => Math.hypot(p.x - q.x, p.z - q.z) > 5)) loose++; } // free in front of the goal
      }
    }
    assert.ok(near / n < 1.42, `level ${level}: ${near / n} at the ball`); assert.ok(loose / k < 0.35, `level ${level}: ${loose / k} free`);
  }
});
