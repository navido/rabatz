// Kühlhaus 9: a frozen meat store in white light.
import * as THREE from 'three';
import { FIELD } from '../../shared/constants.js';
import { Builder, glow } from '../geo.js';
import { behindBoth, flakes, haze, puffs, signs } from '../effects.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
// rails with frozen goods: [length, x, z, along x]. One behind each goal, one along each side.
const END = FIELD.x + 5.9, SIDE = FIELD.z + 1.7, STEP_Z = 2.5, STEP_X = 3.4;

// steel tiles, worn in the middle, white with frost at the walls
function surface(g, { W, H, X, Z, PX, r }) {
  const tones = ['#33444f', '#374954', '#2f3f4a', '#3b4e5a', '#34464f'];
  for (let x = 0; x < W; x += PX) for (let y = 0; y < H; y += PX) { g.fillStyle = tones[Math.floor(r() * 5)]; g.fillRect(x, y, PX, PX); g.fillStyle = 'rgba(210,235,250,.10)'; g.fillRect(x + 3, y + 3, PX - 6, 2); g.fillRect(x + 3, y + 3, 2, PX - 6); g.fillStyle = 'rgba(0,8,16,.2)'; g.fillRect(x + 3, y + PX - 6, PX - 6, 3); }
  g.strokeStyle = 'rgba(8,18,26,.75)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W; x += PX) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y <= H; y += PX) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
  const spot = (x, y, s, c, o) => { const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(${c},${o})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); };
  for (let i = 0; i < 40; i++) spot(r() * W, r() * H, 90 + r() * 190, '6,16,24', 0.2); // dirt
  for (let i = 0; i < 60; i++) spot(r() * W, r() * H, 40 + r() * 130, '196,228,246', 0.1);
  for (let i = 0; i < 190; i++) { const t = r() * (W + H) * 2, d = r() * r() * 110, [x, y] = t < W ? [t, d] : t < W * 2 ? [t - W, H - d] : t < W * 2 + H ? [d, t - W * 2] : [W - d, t - W * 2 - H]; spot(x, y, 50 + r() * 100, '200,228,244', 0.085); }
  for (const x of [0, W]) { spot(x, H / 2, 420, '8,18,28', 0.6); spot(x, H / 2, 300, '8,18,28', 0.4); } // dark and worn at the goals, so the keeper stands out
  // frost flowers near the walls
  g.strokeStyle = 'rgba(226,244,255,.34)'; g.lineWidth = 1.6; for (let i = 0; i < 90; i++) { const x = r() * W, y = r() < 0.5 ? r() * 130 : H - r() * 130, l = 14 + r() * 30, a = r() * 6; g.beginPath(); for (let k = 0; k < 6; k++) { const c = Math.cos(a + k * 1.047), s = Math.sin(a + k * 1.047); g.moveTo(x, y); g.lineTo(x + c * l, y + s * l); for (const e of [-1, 1]) { const u = a + k * 1.047 + e * 0.8; g.moveTo(x + c * l * 0.5, y + s * l * 0.5); g.lineTo(x + c * l * 0.5 + Math.cos(u) * l * 0.35, y + s * l * 0.5 + Math.sin(u) * l * 0.35); } } g.stroke(); }
  // tracks of carts and long scratches
  g.lineWidth = 7; for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(10,20,28,.22)'; const x = r() * W, y = r() * H, a = (r() - 0.5) * 900, b = (r() - 0.5) * 500; for (const d of [0, 40]) { g.beginPath(); g.moveTo(x, y + d); g.quadraticCurveTo(x + a, y + d, x + a + 300, y + b + d); g.stroke(); } }
  g.lineWidth = 1.5; g.strokeStyle = 'rgba(214,236,248,.22)'; for (let i = 0; i < 80; i++) { const x = r() * W, y = r() * H, a = r() * 6, l = 20 + r() * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (const [x, z] of [[-17, -3], [17, 3], [-6, 10], [6, -10]]) { g.fillStyle = '#1a262e'; g.fillRect(X(x) - 40, Z(z) - 40, 80, 80); g.fillStyle = '#7b909c'; for (let i = 0; i < 6; i++) g.fillRect(X(x) - 34, Z(z) - 33 + i * 12, 68, 5); g.strokeStyle = '#8fa5b1'; g.lineWidth = 4; g.strokeRect(X(x) - 40, Z(z) - 40, 80, 80); } // drains
}

const plateSign = (big, small, ink, back) => (g, w, h) => {
  g.fillStyle = back; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 9; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 84px "Arial Black",Impact,sans-serif'; g.fillText(big, w / 2, 80, w - 60); g.font = '700 32px "Courier New",monospace'; g.fillText(small, w / 2, 146, w - 60);
  g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 40; i++) { const x = i / 40 * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 7, 10 + (i * 37 % 29)); g.fill(); } // snow on the edge
};

function hall(root, solid) {
  const b = new Builder(), X = FIELD.x, LONG = FIELD.z * 2 + 12;
  b.box(0.6, 7.5, LONG, { color: '#4d626f', at: [X + 9.2, 3.2, 0] }); // the insulated wall
  for (let i = -8; i <= 8; i++) b.box(0.12, 7.5, 0.14, { color: '#2c3c47', at: [X + 8.88, 3.2, i * 2.6 + 1.3] });
  b.box(0.3, 0.5, LONG, { color: '#93abb8', at: [X + 8.8, 0.15, 0] }); // snow that was blown to the wall
  for (const z of [0, -13.2, 13.2]) { // freezer doors
    b.box(0.5, 5, 5.4, { color: '#4f6675', at: [X + 8.7, 2.3, z] }); b.box(0.4, 4.5, 4.8, { color: '#7b93a1', at: [X + 8.45, 2.2, z] });
    for (const y of [0.9, 3.4]) b.box(0.2, 0.3, 4.8, { color: '#5d7584', at: [X + 8.2, y, z] });
    b.add(new THREE.TorusGeometry(0.72, 0.11, 6, 18), { color: '#e0483a', at: [X + 8, 2.2, z], rot: [0, Math.PI / 2, 0] }); for (let i = 0; i < 3; i++) b.box(0.1, 1.4, 0.1, { color: '#e0483a', at: [X + 8, 2.2, z], rot: [i * 1.047, 0, 0] });
    b.box(0.16, 0.16, 5.4, { color: glow('#e8faff', 1.6), at: [X + 8.3, 4.95, z] }); for (const e of [-1, 1]) b.box(0.16, 5, 0.16, { color: glow('#8fe2ff', 1), at: [X + 8.3, 2.4, z + e * 2.7] });
  }
  for (const [y, w, c] of [[5.8, 0.34, '#c9dde8'], [6.5, 0.22, '#9fb6c3'], [0.75, 0.26, '#7f98a6']]) b.add(new THREE.CylinderGeometry(w, w, LONG, 8), { color: c, at: [X + 8.5, y, 0], rot: [Math.PI / 2, 0, 0] }); // frosted pipes
  for (let i = -7; i <= 7; i++) { b.add(new THREE.CylinderGeometry(0.46, 0.46, 0.2, 8), { color: '#f2fbff', at: [X + 8.5, 5.8, i * 2.9 + 0.8], rot: [Math.PI / 2, 0, 0] }); b.add(new THREE.ConeGeometry(0.12, 0.7 + (i * i % 4) * 0.18, 5), { color: '#dff4ff', at: [X + 8.4, 5.15, i * 2.9], rot: [Math.PI, 0, 0] }); }
  for (const z of [-6.6, 6.6]) { b.box(1.8, 1.1, 1.8, { color: '#8a6f4d', at: [X + 6.9, 0.5, z] }); b.box(1.5, 0.9, 1.5, { color: '#a58560', at: [X + 6.9, 1.5, z], rot: [0, 0.3, 0] }); b.box(1.56, 0.12, 1.56, { color: '#eef8fd', at: [X + 6.9, 1.98, z], rot: [0, 0.3, 0] }); } // boxes with snow
  // rail behind the goal
  b.box(0.18, 0.22, LONG - 4, { color: '#5b6e7b', at: [END, 4.2, 0] }); for (let i = -3; i <= 3; i++) b.box(0.14, 0.14, 3.4, { color: '#5b6e7b', at: [END + 1.6, 4.4, i * 6], rot: [0, Math.PI / 2, 0] });
  behindBoth(root, b.build(), solid());
  const c = new Builder(); // both long sides
  for (const s of [-1, 1]) {
    c.box(X * 2 + 6, 0.18, 0.16, { color: '#5b6e7b', at: [0, 3.6, s * SIDE] }); c.box(X * 2 + 4, 0.1, 1.5, { color: '#3f5561', at: [0, -0.02, s * (SIDE + 0.1)] });
    for (let i = -4; i <= 4; i++) { c.box(0.16, 3.6, 0.16, { color: '#4d606d', at: [i * FIELD.x / 4, 1.8, s * (SIDE + 0.55)] }); c.box(0.16, 0.14, 0.7, { color: '#4d606d', at: [i * FIELD.x / 4, 3.65, s * (SIDE + 0.25)] }); c.box(3.4, 0.1, 0.16, { color: glow('#9fdcf5', 0.6), at: [i * FIELD.x / 4 + 3.3, 0.12, s * (FIELD.z + 0.62)] }); }
  }
  const m = new THREE.Mesh(c.build(), solid()); root.add(m);
}

function goods(root, solid, n) {
  const b = new Builder();
  b.add(new THREE.TorusGeometry(0.15, 0.035, 5, 10, 4.6), { color: '#dfe9ef', at: [0, -0.3, 0] }); b.box(0.05, 0.34, 0.05, { color: '#aebdc6', at: [0, -0.08, 0] });
  b.tube([[-0.42, 0.06, 0.06], [-0.55, 0.26, 0.2], [-0.95, 0.42, 0.3], [-1.55, 0.46, 0.32], [-2.05, 0.36, 0.26], [-2.3, 0.12, 0.1]], { color: '#b9757c', seg: 9 });
  b.tube([[-0.4, 0.1, 0.1], [-0.54, 0.3, 0.24], [-0.8, 0.42, 0.31], [-0.86, 0.36, 0.26]], { color: '#bccfd9', seg: 9 }); // frost on top
  for (const [y, x, z] of [[-1.15, 0.47, 0.33], [-1.65, 0.48, 0.34]]) b.tube([[y + 0.05, x, z], [y - 0.05, x, z]], { color: '#b5c8d2', seg: 9 });
  b.box(0.34, 0.26, 0.03, { color: '#ffd23e', at: [0, -1.4, 0.35] }); b.box(0.34, 0.26, 0.03, { color: '#ffd23e', at: [0, -1.4, -0.35] }); // a label
  const m = new THREE.InstancedMesh(b.build(), solid(), n); m.frustumCulled = false; m.castShadow = false; root.add(m); return m;
}

export default {
  theme: {
    back: '#0d1c27', fog: ['#54788c', 50, 125], hemi: ['#eef8ff', '#587a90', 1.0], sun: ['#ffffff', 1.25],
    base: '#34454f', gloss: 0x0e161c, surface, paint: 'rgba(226,244,255,.17)', word: 'KÜHL 9', grid: '#1c3a4c', wall: '#8fe6ff', post: '#ffc65c', lamp: '#ffffff', ground: '#22313b', stand: '#2c3d48', visors: ['#ffffff', '#9fe4ff', '#ffc65c'],
  },
  build({ root, solid }) {
    hall(root, solid);
    signs(root, [[plateSign('KÜHLHAUS 9', 'MINUS 24 GRAD. IMMER.', '#0f2c3d', '#a9c4d1'), -6.7], [plateSign('TÜR ZU!', 'ES ZIEHT, DU KLON', '#ffffff', '#c23327'), 6.7], [plateSign('FROSTBRUT', 'FRISCH SEIT GESTERN', '#ffffff', '#1d56b8'), 19], [plateSign('HAKEN 27', 'KOPF EINZIEHEN', '#1b1b1b', '#ffc93c'), -19]].map(([draw, z]) => ({ draw, at: [FIELD.x + 7.7, 3.7, z], size: [6.2, 2.3], tilt: -0.6 })), 0.8);
    const ends = 18, sides = 19, all = (ends + sides) * 2, meat = goods(root, solid, all);
    const mist = haze(root, { color: '#8fb3c6', alpha: 0.36, reach: 1.4, scale: 0.05, speed: 0.012 });
    const breath = puffs(root, 34, (i, r) => { const s = i % 2 ? 1 : -1, z = [0, -13.2, 13.2][i % 3] + (r() - 0.5) * 5; return { at: [s * (FIELD.x + 8), 0.2 + r() * 0.5, z], go: [-s * (0.9 + r() * 0.6), 0.05, (r() - 0.5) * 0.6], life: 4 + r() * 3, from: 1, to: 3.6, color: '#b4d2e0', alpha: 0.26 }; });
    const snow = flakes(root, 90, { size: 0.1, alpha: 0.65, speed: 0.7 });
    return {
      update(dt, { clock, calm, low }) {
        mist.time = breath.time = snow.time = clock; snow.mesh.visible = !calm; snow.mesh.geometry.instanceCount = low ? 40 : 90; breath.mesh.visible = !low;
        let k = 0; const t = calm ? 0 : clock;
        for (const s of [-1, 1]) {
          const L = ends * STEP_Z, W = sides * STEP_X;
          for (let i = 0; i < ends; i++) { const z = (i * STEP_Z + t * 0.7) % L - L / 2; meat.setMatrixAt(k++, M.compose(P.set(s * END, 4.1, s * z), Q.setFromEuler(E.set(0.07 + Math.sin(t * 1.7 + i) * 0.05, 1.2 + Math.sin(t * 0.6 + i * 2) * 0.5, Math.sin(t * 1.3 + i * 3) * 0.05)), S)); }
          for (let i = 0; i < sides; i++) { const x = (i * STEP_X + t * 0.5) % W - W / 2; meat.setMatrixAt(k++, M.compose(P.set(s * x, 3.5, s * SIDE), Q.setFromEuler(E.set(Math.sin(t * 1.4 + i) * 0.04, Math.sin(t * 0.5 + i * 2) * 0.5, -0.06 + Math.sin(t * 1.6 + i) * 0.04)), S)); }
        }
        meat.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
