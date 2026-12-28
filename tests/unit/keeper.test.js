import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, FOE, hand, playing, put, run, shotAt } from './helpers.js';

const KEEPER = FOE - 1;
// Share of goals from a distance in metres. Nobody but the keeper is in the way.
function goals(far, power, n = 150) {
  let hits = 0;
  for (let i = 1; i <= n; i++) {
    const m = playing({ seed: i * 7919, arena: 'dach' }), p = hand(m, 1, FIELD.x - far, 0);
    p.act = { type: 'shoot', t: 0, aim: i % 3 - 1, power };
    if (run(m, 2.2).some((e) => e.type === 'goal' && e.team === 0)) hits++;
  }
  return hits / n;
}

test('the longer a throw flies, the better the keeper reads it: hardly a goal from the own half', () => {
  for (const power of [0.2, 0.6, 1]) {
    const near = goals(8, power), mid = goals(16, power), own = goals(32, power);
    assert.ok(near > 0.35, `power ${power}: near ${near}`); assert.ok(mid < near && mid < 0.35, `power ${power}: 16 m ${mid}`); assert.ok(own < 0.08, `power ${power}: own half ${own}`);
  }
});

test('a throw at the body of the keeper never flies through, only the wrecking ball does', () => {
  for (let seed = 1; seed <= 60; seed++) for (const z of [-0.35, 0, 0.35]) {
    const m = playing({ seed, arena: 'dach' }), k = put(m, KEEPER, FIELD.x - 1.1, 0); k.plan.wait = 9;
    shotAt(m, { x: FIELD.x - 4, y: 1.1, z, vx: 34, vy: 0 });
    assert.ok(!run(m, 0.5).some((e) => e.type === 'goal'), `seed ${seed}, ${z}`);
  }
});
