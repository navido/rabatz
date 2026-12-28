// The map of the city and the flight into an arena: numbers only, no picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENA_IDS, TINT } from '../../src/shared/arenas.js';
import { INTRO, introStage } from '../../src/shared/intro.js';
import { PLACES, RIVER, SITE, boards, hop, houses, riverX } from '../../src/view/city-plan.js';
import { buildBlades, buildHeli, buildLandmark, buildWagon } from '../../src/view/city-props.js';
import { inside, outside } from '../../src/view/flight.js';

const times = (from, to) => Array.from({ length: 200 }, (_, i) => from + (to - from) * i / 199);

test('every arena has a place of its own, and the tour goes up on the map', () => {
  assert.deepEqual(Object.keys(PLACES), ARENA_IDS);
  for (let i = 1; i < 5; i++) { const a = PLACES[ARENA_IDS[i - 1]], b = PLACES[ARENA_IDS[i]]; assert.ok(b[1] < a[1]); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > SITE * 2); }
});
test('no house stands in an arena or in the river, and the city is always the same', () => {
  const list = houses(); assert.ok(list.length > 700); assert.deepEqual(houses(), list);
  for (const [x, z, w, h] of list) { assert.ok(h > 0); for (const p of Object.values(PLACES)) assert.ok(Math.hypot(x - p[0], z - p[1]) > SITE); assert.ok(Math.abs(x - riverX(z)) > RIVER + w / 2 - 0.05); }
});
test('the buildings, the train and the helicopter have finite numbers and stay on their place', () => {
  for (const g of [...ARENA_IDS.map((id) => buildLandmark(id, TINT[id])), buildWagon(), buildHeli('#c6ff2e'), buildBlades()]) {
    const p = g.attributes.position.array; assert.ok(p.length > 100); assert.ok(p.every(Number.isFinite));
    for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i], p[i + 2]) < SITE);
  }
});
test('the flight outside never touches a house and ends at the gate', () => {
  const list = [...houses(), ...boards().map(([x, y, z, , w, h]) => [x, z, w, h, w, 0, y - h / 2])]; assert.ok(boards().length >= 15);
  for (const id of ARENA_IDS) {
    let last = null;
    for (const t of times(0, INTRO.inside)) {
      const [x, y, z] = outside(id, t, []); assert.ok(y > 0.6);
      for (const [hx, hz, w, h, d, , foot] of list) assert.ok(Math.abs(x - hx) > w / 2 + 0.3 || Math.abs(z - hz) > d / 2 + 0.3 || y > foot + h + 0.3 || y < foot - 0.3, `${id} ${t.toFixed(1)}: house at ${hx}, ${hz}`);
      if (last) assert.ok(Math.hypot(x - last[0], y - last[1], z - last[2]) < 0.6, `${id}: jump at ${t.toFixed(1)}`); last = [x, y, z];
    }
    assert.ok(Math.hypot(last[0] - PLACES[id][0], last[2] - PLACES[id][1]) < 5);
  }
});
test('the flight inside stays above the field and hands over to the match camera', () => {
  for (const id of ARENA_IDS) {
    let before = 0;
    for (const t of times(INTRO.inside, INTRO.seconds)) { const o = [], k = inside(id, t, o); assert.ok(k >= before && k <= 1); before = k; assert.ok(Math.abs(o[0]) < 29 && Math.abs(o[2]) < 15 && o[1] > 4, `${id} ${o}`); }
    assert.equal(before, 1); assert.equal(inside(id, INTRO.inside, []), 0);
  }
});
test('the texts of the flight: arena, crews, then a free view. The band hides the cut', () => {
  assert.equal(introStage(1).card, 'place'); assert.equal(introStage(INTRO.inside + 1).card, 'crews'); assert.equal(introStage(INTRO.seconds - 0.5).card, null);
  assert.equal(introStage(1).wipe, null); assert.ok(Math.abs(introStage(INTRO.inside).wipe) < 0.01);
});
test('the helicopter of the map starts and ends above the arenas', () => {
  const at = (t) => hop(PLACES.dach, PLACES.kuehl, t, []);
  assert.deepEqual([at(0)[0], at(0)[2]], PLACES.dach); assert.ok(Math.abs(at(1)[0] - PLACES.kuehl[0]) + Math.abs(at(1)[2] - PLACES.kuehl[1]) < 1e-9); assert.ok(at(0.5)[1] > 0.5);
});
