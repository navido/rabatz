// The parts of the view that need no screen: every piece of gear and every crew must build, and look different.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { B, makeFigure } from '../../src/view/figure.js';
import { HEADS, PARTS } from '../../src/view/figure-gear.js';
import { GEAR, PIECES } from '../../src/shared/gear.js';
import { ALL_ITEMS } from '../../src/shared/constants.js';
import { ARENAS } from '../../src/shared/arenas.js';
import { OWN, matchTeams } from '../../src/shared/teams.js';
import { createHolo } from '../../src/view/holo.js';

const kit = (t, gear, look) => ({ ...t.players[1], suit: t.suit, plate: t.plate, neon: t.color, keeper: false, cell: 1, crew: t.id, gear, look });
const size = (k) => makeFigure(k, new THREE.MeshBasicMaterial()).mesh.geometry.attributes.position.count;

test('every piece of gear changes the clone', () => {
  assert.deepEqual(Object.keys(PARTS).sort(), [...PIECES].sort());
  const plain = size(kit(OWN, null));
  for (const id of PIECES) assert.notEqual(size(kit(OWN, { [GEAR[id].slot]: id })), plain, id);
  assert.notEqual(size(kit(OWN, null, 'black')), plain);
});
test('every crew of the tour has a head of its own', () => {
  for (const a of ARENAS) { const t = matchTeams(a.id)[1]; assert.ok(HEADS[t.id], t.id); assert.ok(size(kit(t, a.gear)) > 0); }
});
test('all numbers of a fully dressed clone are finite, and every vertex has a bone', () => {
  const { mesh, bones } = makeFigure(kit(matchTeams('kanal')[1], { armour: 'stachel', arm: 'drall', boots: 'bulle' }, 'black'), new THREE.MeshBasicMaterial());
  assert.equal(bones.length, Object.keys(B).length);
  for (const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
  assert.ok(mesh.geometry.attributes.skinIndex.array.every((v) => v < bones.length));
});
test('every power-up has a hologram', () => { assert.deepEqual(createHolo(new THREE.Scene()).kinds.sort(), [...ALL_ITEMS].sort()); });
