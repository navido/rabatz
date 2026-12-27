// Vents in the floor: they glow first, then they open.
import * as THREE from 'three';
import { VENT, VENTS } from '../shared/arenas.js';

export function createVents(root) {
  const list = VENTS.map((q) => { const m = new THREE.Mesh(new THREE.CircleGeometry(VENT.r, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#33120a' })); m.position.set(q.x, 0.02, q.z); root.add(m); return m; });
  return { update(dt, d) { list.forEach((m, i) => { m.visible = !!d; const hot = d && d.mask >> i & 1; m.material.color.set(!hot ? '#33120a' : d.phase === 'on' ? '#fff0b0' : '#ff6a2a'); }); } };
}
