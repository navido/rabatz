// The eight power-ups as holograms: each has its own shape and its own colour, so nobody has to read.
import * as THREE from 'three';
import { Builder, clamp, glow, glowing } from './geo.js';
import { BEAM, DASH, DISC, RING } from './fx.js';

const cyl = (b, r1, r2, h, o, seg = 10) => b.add(new THREE.CylinderGeometry(r1, r2, h, seg), o);
// color: light, beam and rings around it. Red and blue belong together only for the magnet, so it has two.
const KINDS = {
  stim: { color: '#4dffb0', draw(b, c) { cyl(b, 0.19, 0.19, 0.62, { color: c }); cyl(b, 0.035, 0.02, 0.42, { color: '#ffffff', at: [0, -0.52, 0] }, 6); b.box(0.5, 0.08, 0.5, { color: '#dfe6ff', at: [0, 0.34, 0] }); cyl(b, 0.05, 0.05, 0.26, { color: '#dfe6ff', at: [0, 0.48, 0] }, 6); b.box(0.34, 0.07, 0.34, { color: '#dfe6ff', at: [0, 0.62, 0] }); } }, // a syringe
  wreck: { color: '#ff4a2e', draw(b, c) { b.ball(0.42, { color: '#59617a' }, 14, 10); for (let i = 0; i < 14; i++) { const y = 1 - (i + 0.5) / 7, a = i * 2.4, q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); b.add(new THREE.ConeGeometry(0.1, 0.28, 5), { color: c, at: [d.x * 0.52, d.y * 0.52, d.z * 0.52], rot: [e.x, e.y, e.z] }); } } }, // a mace
  oil: { color: '#8b5cff', draw(b, c) { cyl(b, 0.34, 0.34, 0.8, { color: '#2a2f45' }, 12); for (const y of [-0.26, 0.26]) cyl(b, 0.365, 0.365, 0.08, { color: c, at: [0, y, 0] }, 12); cyl(b, 0.26, 0.26, 0.03, { color: '#0a0712', at: [0, 0.41, 0] }); b.ball(0.12, { color: c, at: [0, 0, 0.34], scale: [0.8, 1.2, 0.4] }); b.ball(0.12, { color: c, at: [0, 0, -0.34], scale: [0.8, 1.2, 0.4] }); } }, // a barrel
  weld: { color: '#ffe25a', draw(b, c) { cyl(b, 0.07, 0.09, 0.62, { color: '#c9d0e2', at: [-0.12, -0.2, 0], rot: [0, 0, -0.45] }); cyl(b, 0.05, 0.07, 0.3, { color: '#e07a2a', at: [0.1, 0.2, 0], rot: [0, 0, -0.8] }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? 0.26 : 0.46; b.add(new THREE.ConeGeometry(0.07, l, 4), { color: i % 2 ? glow('#ffffff', 1.2) : c, at: [0.3 + Math.cos(a) * l * 0.5, 0.36 + Math.sin(a) * l * 0.5, 0], rot: [0, 0, a - Math.PI / 2] }); } b.ball(0.13, { color: glow('#ffffff', 2), at: [0.3, 0.36, 0] }, 8, 6); } }, // a torch with a star of light
  magnet: { color: '#ff3a58', color2: '#3f7dff', draw(b) { b.add(new THREE.TorusGeometry(0.34, 0.13, 8, 12, Math.PI / 2), { color: glow('#ff2440', 1), at: [0, 0.06, 0] }); b.add(new THREE.TorusGeometry(0.34, 0.13, 8, 12, Math.PI / 2), { color: glow('#2f6dff', 1.2), at: [0, 0.06, 0], rot: [0, 0, Math.PI / 2] }); for (const s of [1, -1]) { cyl(b, 0.13, 0.13, 0.36, { color: s > 0 ? glow('#ff2440', 1) : glow('#2f6dff', 1.2), at: [s * 0.34, -0.12, 0] }); cyl(b, 0.135, 0.135, 0.17, { color: glow('#ffffff', 0.9), at: [s * 0.34, -0.38, 0] }); } } }, // a horseshoe
  wave: { color: '#38e8ff', draw(b, c) { b.ball(0.17, { color: glow('#ffffff', 1.4) }, 10, 8); for (const [r, t] of [[0.36, 0.055], [0.56, 0.045], [0.76, 0.035]]) b.add(new THREE.TorusGeometry(r, t, 6, 26), { color: c, rot: [Math.PI / 2, 0, 0] }); } }, // rings around a core
  over: { color: '#ff9a1f', draw(b, c) { b.box(0.6, 0.6, 0.16, { color: '#2b2f3f' }); b.box(0.36, 0.36, 0.22, { color: c }); for (const k of [-0.2, 0, 0.2]) for (const s of [-1, 1]) { b.box(0.07, 0.16, 0.07, { color: '#ffd9a0', at: [k, s * 0.38, 0] }); b.box(0.16, 0.07, 0.07, { color: '#ffd9a0', at: [s * 0.38, k, 0] }); } b.box(0.1, 0.2, 0.25, { color: '#fff6e0', at: [0.03, 0.05, 0], rot: [0, 0, -0.5] }); b.box(0.1, 0.2, 0.25, { color: '#fff6e0', at: [-0.03, -0.07, 0], rot: [0, 0, -0.5] }); } }, // a chip
  jam: { color: '#ff5cc8', draw(b, c) { for (const s of [-1, 1]) b.box(0.05, 0.75, 0.05, { color: '#e6d6e2', at: [s * 0.13, -0.18, 0], rot: [0, 0, s * 0.3] }); b.box(0.24, 0.05, 0.05, { color: '#e6d6e2', at: [0, -0.24, 0] }); b.ball(0.13, { color: c, at: [0, 0.26, 0] }, 10, 8); for (const r of [0.28, 0.45]) for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(r, 0.045, 6, 10, Math.PI * 0.55), { color: c, at: [0, 0.26, 0], rot: [0, 0, (s > 0 ? 0 : Math.PI) - Math.PI * 0.275] }); } }, // an aerial that shouts
};
export const tintOf = (kind) => KINDS[kind]?.color || '#ffab2e';

// One mesh for all shapes: only the part of the hologram that is there gets drawn.
export function createHolo(scene) {
  const b = new Builder(), from = {}, up = new THREE.Vector3();
  for (const [id, k] of Object.entries(KINDS)) { const start = b.i.length; k.draw(b, glow(k.color, 0.9)); from[id] = [start, b.i.length - start]; }
  const mesh = new THREE.Mesh(b.build(), glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60 }))); mesh.rotation.order = 'YXZ'; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  let kind = null;
  return {
    kinds: Object.keys(KINDS),
    update(item, clock, fx, calm, way = 1) {
      mesh.visible = !!item && !!KINDS[item.kind]; if (!mesh.visible) return;
      if (kind !== item.kind) { kind = item.kind; mesh.geometry.setDrawRange(...from[kind]); }
      const { color, color2 = color } = KINDS[kind], t = Math.max(0, item.t || 0), k = clamp(t * 4, 0, 1), pop = k * (1 + Math.sin(k * Math.PI) * 0.35), late = t > 7.5 && !calm && Math.sin(t * 9) > 0.2 ? 0.45 : 1, { x, z } = item;
      up.set(x, 1.35 + (calm ? 0 : Math.sin(clock * 3) * 0.1), z);
      mesh.position.copy(up); mesh.scale.setScalar(1.6 * pop); mesh.rotation.set(kind === 'wave' ? 0.35 : -0.62, way * -Math.PI / 2 + (kind === 'wave' ? 0 : calm ? 0.3 : Math.sin(clock * 1.7) * 0.75), 0); mesh.rotation.z = kind === 'wave' && !calm ? Math.sin(clock * 2.1) * 0.35 : 0; // leans back, because the camera looks from above
      fx.flat(DISC, x, z, 2.1 * k, color, 0.32 * late); fx.flat(RING, x, z, 1.35 * k, color, late, 0.2); fx.flat(DASH, x, z, 1.75 * k, color2, 0.9 * late, calm ? 0 : clock * 0.4);
      if (!calm) { const u = clock * 0.7 % 1; fx.flat(RING, x, z, 1.35 + u * 1.3, color2, (1 - u) * 0.6, 0.12); }
      fx.line(BEAM, x, 0, z, 0, 5.5 * k, 0, 0.95, color, 0.26 * late); fx.face(DISC, x, up.y, z, 1.9 * k, color2, 0.2 * late);
      if (t < 0.7) fx.line(BEAM, x, 0, z, 0, 14, 0, 0.7 * (1 - t / 0.7), '#ffffff', 0.7);
    },
  };
}
