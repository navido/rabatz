// The map of the city and the flight into an arena: numbers only, no picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENA_IDS, TINT } from '../../src/shared/arenas.js';
import { INTRO, introStage } from '../../src/shared/intro.js';
import { PLACES, RIVER, ROOF, SITE, boards, hop, houses, riverX } from '../../src/view/city-plan.js';
import { buildBlades, buildHeli, buildLandmark, buildWagon } from '../../src/view/city-props.js';
import { STILL, inside, outside } from '../../src/view/flight.js';
import { GATES, openAt } from '../../src/view/city-show.js';
import { buildDoll, buildRoof } from '../../src/view/city-roof.js';
import { coilPlaces } from '../../src/view/field.js';
import { COILS, FIELD, GOAL } from '../../src/shared/constants.js';
import { matchTeams } from '../../src/shared/teams.js';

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
  for (const g of [...ARENA_IDS.map((id) => buildLandmark(id, TINT[id])), buildWagon(), buildHeli('#c6ff2e'), buildBlades()]) { // not wider than the free ground
    const p = g.attributes.position.array; assert.ok(p.length > 100); assert.ok(p.every(Number.isFinite));
    for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i], p[i + 2]) < SITE, `${p[i]} ${p[i + 1]} ${p[i + 2]}`);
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
test('the flight outside never goes through a building of an arena', () => {
  const ray = new THREE.Raycaster(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const id of ARENA_IDS) {
    const list = ARENA_IDS.map((k) => { const m = new THREE.Mesh(buildLandmark(k, TINT[k]), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(PLACES[k][0], 0, PLACES[k][1]); m.updateMatrixWorld(); return m; });
    for (let t = 0; t < INTRO.inside; t += 0.1) {
      a.fromArray(outside(id, t, []), 0); b.fromArray(outside(id, t + 0.1, []), 0); b.sub(a); ray.far = b.length() + 0.2; ray.set(a, b.normalize());
      assert.equal(ray.intersectObjects(list).length, 0, `${id} ${t.toFixed(1)}`);
    }
  }
});
test('every arena has a way of its own, and gates are open before the helicopter arrives', () => {
  const ways = ARENA_IDS.map((id) => times(0, INTRO.inside).filter((_, i) => i % 20 === 0).map((t) => { const o = outside(id, t, []); return [o[0] - PLACES[id][0], o[1], o[2] - PLACES[id][1]]; }));
  for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) assert.ok(ways[i].reduce((s, p, k) => s + Math.hypot(...p.map((n, q) => n - ways[j][k][q])), 0) / ways[i].length > 3, `${ARENA_IDS[i]} and ${ARENA_IDS[j]}`);
  for (const id of ARENA_IDS) assert.ok(STILL[id] > 0 && STILL[id] < INTRO.inside, id);
  for (const id of Object.keys(GATES)) { assert.equal(openAt(id, null), 0); assert.equal(openAt(id, 1), 0); assert.equal(openAt(id, INTRO.inside - 0.4), 1); }
});
test('the field on the tower is the field of the match, and the flight goes over from one to the other', () => {
  const g = buildRoof(matchTeams('dach')), p = g.attributes.position; g.computeBoundingBox(); const { min, max } = g.boundingBox;
  assert.ok(p.array.every(Number.isFinite)); assert.ok(max.x - min.x >= FIELD.x * 2 + 16 && max.z - min.z >= FIELD.z * 2 + 17);
  const near = (x, y, z, r) => { for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z) < r) return true; return false; };
  for (const s of [-1, 1]) for (const e of [-1, 1]) assert.ok(near(s * FIELD.x, GOAL.height, e * GOAL.half, 0.4), 'goal');
  for (const [x, , z] of coilPlaces(COILS)) assert.ok(near(x, 3.17, z, 0.1), 'coil');
  assert.ok(buildDoll(matchTeams('dach')[1]).attributes.position.array.every(Number.isFinite));
  const o = outside('dach', INTRO.inside, []), i = []; inside('dach', INTRO.inside, i);
  [0, 3].forEach((k) => { assert.ok(Math.abs((o[k] - PLACES.dach[0]) / ROOF.scale - i[k]) < 1e-6); assert.ok(Math.abs((o[k + 1] - ROOF.y) / ROOF.scale - i[k + 1]) < 1e-6); assert.ok(Math.abs((o[k + 2] - PLACES.dach[1]) / ROOF.scale - i[k + 2]) < 1e-6); });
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
