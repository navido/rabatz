// Patches of ice on the field.
import * as THREE from 'three';
import { ICE } from '../shared/arenas.js';

export function createIce(root) {
  const list = ICE.map((q) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#cfefff', transparent: true, opacity: 0.6, shininess: 140, specular: 0xffffff, depthWrite: false })); m.scale.set(q.rx, 1, q.rz); m.position.set(q.x, 0.008, q.z); root.add(m); return m; });
  return { update(dt, d) { for (const m of list) m.visible = !!d; } };
}
