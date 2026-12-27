// The train on the centre line.
import * as THREE from 'three';
import { TRAIN } from '../shared/arenas.js';

export function createTrain(root) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(TRAIN.half * 2, 3, TRAIN.length), new THREE.MeshPhongMaterial({ color: '#c9c2a0' })); root.add(m);
  return { update(dt, d) { m.visible = d?.phase === 'on'; if (d) m.position.set(0, 1.6, d.pos - d.dir * TRAIN.length / 2); } };
}
