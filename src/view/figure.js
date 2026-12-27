// A clone in armour = one skinned mesh. Bind pose: standing, arms down, looking to +z. The movements are in anim*.js.
import * as THREE from 'three';
import { Builder, canvasTexture, glow, smooth } from './geo.js';

export const B = { root: 0, torso: 1, head: 2, armR: 3, foreR: 4, armL: 5, foreL: 6, legR: 7, shinR: 8, legL: 9, shinL: 10, tail: 11 };
export const HIP = 0.78, KNEE = 0.41, ANKLE = 0.06, LEG = HIP - KNEE;
const SHOULDER = 1.2, ELBOW = 0.96, SX = 0.27, HX = 0.105, NECK = 1.27, HEAD = 1.44;
export const FIGURE_SCALE = 1.16;
export const HAND = new THREE.Vector3(0, -0.36, 0.08); // place of the ball, seen from the forearm bone
const CELL = 256, WHITE = [0.9375, 0.0625];
const cellUv = (i) => { const c = i % 4, r = Math.floor(i / 4), e = 0.004; return [c / 4 + e, 1 - (r + 1) / 4 + e, (c + 1) / 4 - e, 1 - r / 4 - e]; };

// Back plates with the number. list: { suit, neon, nr }
export function makeSuitTexture(list) {
  return canvasTexture(CELL * 4, CELL * 4, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, CELL * 4, CELL * 4);
    list.forEach((o, i) => {
      const x = (i % 4) * CELL, y = Math.floor(i / 4) * CELL;
      g.fillStyle = o.suit; g.fillRect(x, y, CELL, CELL);
      g.fillStyle = 'rgba(255,255,255,.07)'; for (let k = 0; k < 9; k++) g.fillRect(x, y + k * 30, CELL, 3);
      g.fillStyle = o.neon; g.font = `900 ${CELL * 0.52}px "Arial Black",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(x + CELL * 0.75, y + CELL * 0.5); g.scale(0.72, 1); g.fillText(String(o.nr), 0, 0); g.restore();
    });
  });
}

const joint = (upper, lower, y, r = 0.05) => (py) => [upper, lower, smooth(y + r, y - r, py)];
const METAL = '#7a849e', DARK = '#2c3144', RUBBER = '#0f1118';

// kit: { suit, plate, neon, skin, keeper, cell, crest: 'fin' | 'spikes' | 'horns' | 'cable' }
export function makeFigure(kit, material) {
  const b = new Builder({ skinned: true, uv: WHITE }), neon = glow(kit.neon, 1.8), soft = glow(kit.neon, 1), suit = kit.suit;
  for (const [s, up, low] of [[-1, B.legR, B.shinR], [1, B.legL, B.shinL]]) {
    const x = s * HX, w = joint(up, low, KNEE), T = (rows, color) => b.tube(rows.map(([y, r, z = 0]) => [y, r, r * 1.1, x, z]), { color, seg: 7, bone: w });
    T([[HIP + 0.02, 0.09], [0.66, 0.115], [0.5, 0.085], [KNEE, 0.07], [0.3, 0.07], [0.08, 0.05]], suit);
    b.box(0.15, 0.2, 0.09, { color: METAL, at: [x + s * 0.02, 0.62, 0.09], rot: [0.08, 0, 0], bone: up });
    b.box(0.13, 0.12, 0.08, { color: DARK, at: [x, KNEE + 0.01, 0.085], bone: low });
    b.box(0.14, 0.24, 0.08, { color: METAL, at: [x, 0.24, 0.07], rot: [-0.06, 0, 0], bone: low });
    b.box(0.03, 0.2, 0.02, { color: neon, at: [x, 0.24, 0.115], rot: [-0.06, 0, 0], bone: low });
    b.box(0.15, 0.12, 0.3, { color: RUBBER, at: [x, 0.06, 0.05], bone: low }); b.box(0.155, 0.025, 0.31, { color: soft, at: [x, 0.02, 0.05], bone: low });
  }
  // body: narrow hip, broad chest
  b.tube([[0.88, 0.16, 0.115], [0.78, 0.185, 0.13], [0.68, 0.16, 0.12], [0.65, 0.05, 0.05]], { color: DARK, seg: 10, bone: (y) => [B.torso, B.root, smooth(0.86, 0.76, y)] });
  b.box(0.37, 0.055, 0.28, { color: METAL, at: [0, 0.84, 0], bone: B.root });
  b.tube([[1.285, 0.09, 0.08], [1.25, 0.21, 0.13], [1.16, 0.27, 0.165], [1.04, 0.245, 0.16], [0.92, 0.185, 0.13], [0.83, 0.175, 0.125]], { color: '#ffffff', seg: 14, uvCell: cellUv(kit.cell), bone: B.torso });
  b.box(0.2, 0.17, 0.07, { color: METAL, at: [-0.115, 1.12, 0.155], rot: [0, -0.22, 0], bone: B.torso }); b.box(0.2, 0.17, 0.07, { color: METAL, at: [0.115, 1.12, 0.155], rot: [0, 0.22, 0], bone: B.torso });
  b.box(0.055, 0.055, 0.03, { color: neon, at: [0, 1.0, 0.17], rot: [0, 0, 0.785], bone: B.torso });
  b.box(0.035, 0.32, 0.05, { color: neon, at: [0, 1.06, -0.165], bone: B.torso });
  b.tube([[1.38, 0.06, 0.06], [1.25, 0.075, 0.075]], { color: kit.skin, seg: 8, bone: B.torso });
  for (const [s, up, low] of [[-1, B.armR, B.foreR], [1, B.armL, B.foreL]]) {
    const x = s * (SX + 0.02), w = joint(up, low, ELBOW), T = (rows, color) => b.tube(rows.map(([y, r]) => [y, r, r, x, 0]), { color, seg: 7, bone: w });
    T([[1.24, 0.05], [1.17, 0.085], [1.06, 0.075], [ELBOW, 0.056], [0.88, 0.062], [0.74, 0.045]], kit.skin);
    // heavy shoulder pads carry the colour of the team, best seen from above
    b.ball(0.165, { color: kit.plate, at: [x + s * 0.03, 1.22, 0], scale: [1, 0.72, 1.1], bone: up }, 9, 6);
    b.box(0.05, 0.05, 0.27, { color: neon, at: [x + s * 0.05, 1.325, 0], rot: [0, 0, -s * 0.35], bone: up });
    b.add(new THREE.ConeGeometry(0.035, 0.12, 5), { color: '#aeb6c8', at: [x + s * 0.17, 1.25, 0], rot: [0, 0, -s * 1.3], bone: up });
    b.box(0.13, 0.2, 0.14, { color: kit.keeper ? METAL : DARK, at: [x, 0.83, 0], bone: low }); b.box(0.135, 0.03, 0.145, { color: soft, at: [x, 0.9, 0], bone: low });
    b.box(kit.keeper ? 0.15 : 0.1, kit.keeper ? 0.2 : 0.12, kit.keeper ? 0.17 : 0.11, { color: kit.keeper ? soft : RUBBER, at: [x, 0.67, 0.01], bone: low });
  }
  // helmet with a visor, below it a grim jaw
  const at = (x, y, z) => [x, HEAD + y, z], bone = B.head;
  b.ball(0.135, { color: kit.skin, at: at(0, -0.045, 0.01), scale: [0.9, 1, 0.95], bone }, 10, 8);
  b.ball(0.162, { color: kit.plate, at: at(0, 0.035, -0.008), scale: [0.95, 0.95, 1.05], bone }, 12, 8);
  b.box(0.27, 0.05, 0.08, { color: neon, at: at(0, 0.015, 0.128), bone }); b.box(0.29, 0.03, 0.1, { color: DARK, at: at(0, 0.058, 0.122), bone });
  b.box(0.1, 0.018, 0.02, { color: '#3a1518', at: at(0, -0.1, 0.13), bone });
  for (const s of [-1, 1]) b.box(0.035, 0.13, 0.12, { color: DARK, at: at(s * 0.15, -0.03, 0.02), bone });
  if (kit.crest === 'fin') b.box(0.035, 0.12, 0.33, { color: neon, at: at(0, 0.21, -0.03), rot: [0.1, 0, 0], bone });
  else if (kit.crest === 'spikes') for (let i = 0; i < 5; i++) b.add(new THREE.ConeGeometry(0.035, 0.2, 5), { color: neon, at: at(0, 0.235 - Math.abs(i - 1.5) * 0.02, 0.1 - i * 0.065), rot: [-0.35 * (i - 1), 0, 0], bone });
  else if (kit.crest === 'horns') for (const s of [-1, 1]) b.add(new THREE.ConeGeometry(0.045, 0.24, 6), { color: neon, at: at(s * 0.15, 0.2, 0.01), rot: [0, 0, -s * 0.45], bone });
  else { b.box(0.2, 0.05, 0.2, { color: neon, at: at(0, 0.19, -0.02), bone }); b.tube([[HEAD + 0.1, 0.03, 0.03, 0, -0.17], [HEAD - 0.1, 0.035, 0.035, 0, -0.22], [HEAD - 0.38, 0.012, 0.012, 0, -0.24]], { color: soft, seg: 6, bone: B.tail }); }

  const mesh = new THREE.SkinnedMesh(b.build(), material), bones = [];
  const mk = (i, parent, x, y, z) => {
    const o = new THREE.Bone(), p = parent === null ? null : bones[parent]; o.userData.w = [x, y, z];
    if (p) { const q = p.userData.w; o.position.set(x - q[0], y - q[1], z - q[2]); p.add(o); } else { o.position.set(x, y, z); mesh.add(o); }
    bones[i] = o;
  };
  mk(B.root, null, 0, HIP, 0); mk(B.torso, B.root, 0, HIP + 0.04, 0); mk(B.head, B.torso, 0, NECK, 0);
  mk(B.armR, B.torso, -SX, SHOULDER, 0); mk(B.foreR, B.armR, -SX, ELBOW, 0); mk(B.armL, B.torso, SX, SHOULDER, 0); mk(B.foreL, B.armL, SX, ELBOW, 0);
  mk(B.legR, B.root, -HX, HIP, 0); mk(B.shinR, B.legR, -HX, KNEE, 0); mk(B.legL, B.root, HX, HIP, 0); mk(B.shinL, B.legL, HX, KNEE, 0); mk(B.tail, B.head, 0, HEAD + 0.1, -0.17);
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  mesh.scale.setScalar(FIGURE_SCALE); mesh.frustumCulled = false; mesh.castShadow = true;
  return { mesh, bones };
}
