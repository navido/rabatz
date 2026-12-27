// The nine pieces of gear, larger than they need to be: the opponent must see them from above on a phone.
// b: Builder. k: { neon, soft, plate, keeper }. Bones and measures belong to the bind pose of figure.js.
import * as THREE from 'three';
import { glow } from './geo.js';
import { B } from './bones.js';

const STEEL = '#667089', IRON = '#434b61', DARK = '#20242f', RUBBER = '#15171f';
const cone = (b, r, h, color, at, rot, bone, seg = 6) => b.add(new THREE.ConeGeometry(r, h, seg), { color, at, rot, bone });
const disc = (b, r1, r2, h, color, at, bone, rot) => b.add(new THREE.CylinderGeometry(r1, r2, h, 12), { color, at, rot, bone });
const both = (fn) => { for (const s of [-1, 1]) fn(s); };

export const PARTS = {
  // ---- armour ----
  klotz(b, k) { // a walking wall: slabs instead of shoulders
    b.shiny = 0.5;
    both((s) => {
      b.box(0.4, 0.3, 0.52, { color: k.plate, at: [s * 0.42, 1.3, 0], rot: [0, 0, -s * 0.12], bone: B.torso });
      b.box(0.44, 0.09, 0.56, { color: DARK, at: [s * 0.43, 1.18, 0], rot: [0, 0, -s * 0.12], bone: B.torso });
      b.box(0.3, 0.04, 0.09, { color: k.neon, at: [s * 0.42, 1.46, 0.15], rot: [0, 0, -s * 0.12], bone: B.torso }); b.box(0.3, 0.04, 0.09, { color: k.neon, at: [s * 0.42, 1.46, -0.15], rot: [0, 0, -s * 0.12], bone: B.torso });
      for (const z of [-0.2, 0.2]) b.ball(0.035, { color: STEEL, at: [s * 0.63, 1.3, z], bone: B.torso }, 6, 5);
      b.box(0.16, 0.36, 0.14, { color: IRON, at: [s * 0.2, 1.02, -0.16], bone: B.torso });
    });
    b.box(0.5, 0.36, 0.17, { color: k.plate, at: [0, 1.09, 0.17], rot: [0.08, 0, 0], bone: B.torso }); b.box(0.54, 0.07, 0.2, { color: DARK, at: [0, 0.91, 0.16], bone: B.torso });
    b.box(0.34, 0.05, 0.03, { color: k.neon, at: [0, 1.14, 0.262], bone: B.torso });
    b.shiny = 0;
  },
  stachel(b, k) { // spikes everywhere
    b.shiny = 0.8;
    const hot = (r, h, at, rot, bone) => { cone(b, r, h, STEEL, at, rot, bone); };
    both((s) => {
      const up = s < 0 ? B.armR : B.armL, low = s < 0 ? B.foreR : B.foreL;
      hot(0.06, 0.46, [s * 0.4, 1.46, 0], [0, 0, -s * 0.35], up); hot(0.055, 0.42, [s * 0.52, 1.32, 0.09], [0.3, 0, -s * 1.05], up); hot(0.055, 0.42, [s * 0.52, 1.32, -0.11], [-0.3, 0, -s * 1.05], up);
      hot(0.05, 0.34, [s * 0.34, 1.4, 0.18], [0.85, 0, -s * 0.2], up); hot(0.05, 0.34, [s * 0.34, 1.4, -0.2], [-0.85, 0, -s * 0.2], up);
      for (let i = 0; i < 2; i++) hot(0.04, 0.24, [s * 0.44, 0.88 - i * 0.12, 0], [0, 0, -s * 1.4], low);
      b.add(new THREE.TorusGeometry(0.15, 0.022, 5, 12), { color: k.neon, at: [s * 0.33, 1.3, 0], rot: [Math.PI / 2, s * 0.35, 0], bone: up });
    });
    for (let i = 0; i < 4; i++) hot(0.055, 0.32, [0, 1.3 - i * 0.13, -0.27], [-1.15 - i * 0.16, 0, 0], B.torso);
    for (const x of [-0.13, 0.13]) hot(0.045, 0.24, [x, 1.12, 0.28], [1.45, 0, 0], B.torso);
    b.shiny = 0;
  },
  isolator(b, k) { // stacks of rubber discs, like on a power pole. Dark, so the colour of the crew stays the strongest
    both((s) => {
      const up = s < 0 ? B.armR : B.armL, x = s * 0.36;
      for (let i = 0; i < 3; i++) { const r = 0.25 - i * 0.045, y = 1.3 + i * 0.11; disc(b, r * 0.72, r, 0.075, i === 1 ? k.plate : RUBBER, [x, y, 0], up); b.add(new THREE.TorusGeometry(r, 0.016, 5, 16), { color: k.neon, at: [x, y - 0.03, 0], rot: [Math.PI / 2, 0, 0], bone: up }); disc(b, r * 0.5, r * 0.5, 0.045, DARK, [x, y + 0.06, 0], up); }
      b.ball(0.1, { color: k.plate, at: [x, 1.61, 0], bone: up }, 8, 6);
      for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.092, 0.03, 5, 10), { color: i % 2 ? k.neon : RUBBER, at: [s * 0.29, 1.09 - i * 0.075, 0], rot: [Math.PI / 2, 0, 0], bone: up });
    });
    for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(1, 0.13, 6, 18), { color: i % 2 ? k.plate : RUBBER, at: [0, 1.14 - i * 0.09, 0], rot: [Math.PI / 2, 0, 0], scale: [0.262 - i * 0.021, 0.172 - i * 0.012, 0.25], bone: B.torso });
  },
  // ---- throwing arm: always the right one ----
  schiene(b, k) { // a rail gun
    const x = -0.31, bone = B.foreR; b.shiny = 0.6;
    for (const s of [-1, 1]) { b.box(0.06, 0.86, 0.13, { color: k.plate, at: [x - 0.02 + s * 0.115, 0.68, -0.02], bone }); b.box(0.025, 0.8, 0.04, { color: k.neon, at: [x - 0.02 + s * 0.075, 0.68, 0.05], bone }); }
    b.box(0.34, 0.26, 0.3, { color: k.plate, at: [x - 0.02, 0.98, -0.02], bone }); b.box(0.35, 0.05, 0.31, { color: DARK, at: [x - 0.02, 0.86, -0.02], bone });
    for (let i = 0; i < 3; i++) b.box(0.3, 0.045, 0.16, { color: DARK, at: [x - 0.02, 0.74 - i * 0.15, -0.09], bone });
    b.box(0.16, 0.06, 0.32, { color: k.neon, at: [x - 0.02, 1.1, -0.02], bone });
    disc(b, 0.1, 0.1, 0.34, IRON, [-0.17, 1.2, -0.24], B.torso); disc(b, 0.105, 0.105, 0.06, k.neon, [-0.17, 1.28, -0.24], B.torso); disc(b, 0.105, 0.105, 0.06, k.neon, [-0.17, 1.14, -0.24], B.torso); // the battery
    b.shiny = 0;
  },
  drall(b, k) { // a turbine around the wrist, bone "spin" turns it
    const x = -0.29, y = 0.84; b.shiny = 0.6;
    b.add(new THREE.TorusGeometry(0.3, 0.036, 6, 22), { color: k.neon, at: [x, y, 0], rot: [Math.PI / 2, 0, 0], bone: B.spin });
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.box(0.2, 0.025, 0.12, { color: i % 2 ? STEEL : k.plate, at: [x + Math.cos(a) * 0.18, y, Math.sin(a) * 0.18], rot: [0.6, -a, 0], bone: B.spin }); cone(b, 0.035, 0.14, STEEL, [x + Math.cos(a) * 0.38, y, Math.sin(a) * 0.38], [Math.PI / 2 * Math.sin(a), 0, -Math.PI / 2 * Math.cos(a)], B.spin, 4); }
    disc(b, 0.1, 0.12, 0.2, IRON, [x, 0.95, 0], B.foreR); disc(b, 0.085, 0.085, 0.12, DARK, [x, 0.75, 0], B.foreR);
    b.shiny = 0;
  },
  beben(b, k) { // a hammer instead of a fist
    const x = -0.31, bone = B.foreR; b.shiny = 0.5;
    b.box(0.36, 0.32, 0.42, { color: k.plate, at: [x, 0.6, -0.06], bone }); b.box(0.4, 0.09, 0.46, { color: STEEL, at: [x, 0.47, -0.06], bone }); b.box(0.4, 0.06, 0.46, { color: STEEL, at: [x, 0.73, -0.06], bone });
    b.box(0.37, 0.05, 0.43, { color: k.neon, at: [x, 0.65, -0.06], bone }); b.box(0.37, 0.05, 0.43, { color: k.neon, at: [x, 0.55, -0.06], bone });
    disc(b, 0.09, 0.11, 0.26, STEEL, [x, 0.89, 0], bone); disc(b, 0.13, 0.13, 0.07, k.plate, [x, 1.0, 0], bone);
    b.box(0.3, 0.2, 0.34, { color: k.plate, at: [-0.39, 1.33, 0], rot: [0, 0, 0.25], bone: B.armR }); // the other weight on the shoulder
    b.shiny = 0;
  },
  // ---- boots ----
  kralle(b, k) { // claws like a bird of prey
    both((s) => {
      const bone = s < 0 ? B.shinR : B.shinL, x = s * 0.105; b.shiny = 0.8;
      for (const i of [-1, 0, 1]) { cone(b, 0.045, 0.28, '#8a9db0', [x + i * 0.085, 0.075, 0.33 - Math.abs(i) * 0.03], [1.75, 0, -i * 0.35], bone, 5); b.ball(0.055, { color: k.neon, at: [x + i * 0.07, 0.1, 0.2], bone }, 6, 5); }
      cone(b, 0.045, 0.24, '#8a9db0', [x, 0.09, -0.21], [-1.8, 0, 0], bone, 5);
      cone(b, 0.05, 0.26, '#8a9db0', [x + s * 0.1, 0.36, -0.06], [-0.5, 0, -s * 0.7], bone, 5);
      b.shiny = 0;
    });
  },
  sprinter(b, k) { // curved blades and a jet at the heel
    both((s) => {
      const bone = s < 0 ? B.shinR : B.shinL, x = s * 0.105, hot = glow('#ffd27a', 1.6); b.shiny = 0.8;
      b.box(0.055, 0.5, 0.24, { color: k.plate, at: [x + s * 0.11, 0.34, -0.16], rot: [-0.6, 0, 0], bone }); b.box(0.065, 0.54, 0.06, { color: k.neon, at: [x + s * 0.11, 0.4, -0.29], rot: [-0.6, 0, 0], bone });
      b.box(0.1, 0.06, 0.62, { color: STEEL, at: [x, 0.03, 0.1], rot: [-0.1, 0, 0], bone }); b.box(0.11, 0.02, 0.64, { color: k.neon, at: [x, 0.0, 0.1], rot: [-0.1, 0, 0], bone });
      disc(b, 0.1, 0.07, 0.2, DARK, [x, 0.2, -0.18], bone, [-1.1, 0, 0]); disc(b, 0.08, 0.08, 0.02, hot, [x, 0.155, -0.275], bone, [-1.1, 0, 0]);
      b.shiny = 0;
    });
  },
  bulle(b, k) { // a snow plough on every leg
    both((s) => {
      const bone = s < 0 ? B.shinR : B.shinL, x = s * 0.115; b.shiny = 0.5;
      b.box(0.25, 0.3, 0.09, { color: k.plate, at: [x, 0.41, 0.17], rot: [-0.35, 0, 0], bone }); b.box(0.27, 0.05, 0.12, { color: k.neon, at: [x, 0.55, 0.14], rot: [-0.35, 0, 0], bone });
      b.box(0.24, 0.2, 0.08, { color: IRON, at: [x, 0.2, 0.21], rot: [0.25, 0, 0], bone });
      for (const e of [-0.07, 0.07]) cone(b, 0.035, 0.15, STEEL, [x + e, 0.43, 0.27], [1.35, 0, 0], bone, 5);
      b.box(0.23, 0.17, 0.42, { color: DARK, at: [x, 0.085, 0.05], bone }); b.box(0.24, 0.07, 0.12, { color: STEEL, at: [x, 0.06, 0.25], bone });
      b.shiny = 0;
    });
  },
};

// What makes a crew look like itself, mostly on the head and the back. at(x, y, z) counts from the middle of the head.
export const HEADS = {
  chrome(b, k, at, bone) { // a dog of chrome
    b.shiny = 1; b.box(0.15, 0.11, 0.2, { color: STEEL, at: at(0, -0.05, 0.19), bone }); b.box(0.16, 0.02, 0.19, { color: DARK, at: at(0, -0.065, 0.2), bone });
    for (const s of [-1, 1]) { cone(b, 0.06, 0.19, k.plate, at(s * 0.12, 0.2, -0.05), [-0.25, 0, -s * 0.25], bone, 4); for (const z of [0.23, 0.27]) cone(b, 0.014, 0.05, '#ffffff', at(s * 0.055, -0.095, z), [Math.PI, 0, 0], bone, 4); }
    b.shiny = 0;
  },
  frost(b, k, at, bone) { // ice grows on the shoulders and the back of the head
    const ice = glow('#bff0ff', 0.55); b.shiny = 1;
    for (const [x, y, z, h, a, c] of [[0.05, 0.17, -0.12, 0.26, -0.8, 0.1], [-0.07, 0.14, -0.13, 0.2, -1, -0.3], [0.1, 0.1, -0.14, 0.18, -1.3, 0.4]]) cone(b, 0.04, h, ice, at(x, y, z), [a, 0, -c], bone, 4);
    for (const [x, h, z] of [[-0.16, 0.3, -0.12], [0.18, 0.24, -0.13], [0.08, 0.2, -0.17]]) cone(b, 0.05, h, ice, [x, 1.36, z], [-0.45, 0, -x * 2], B.torso, 4);
    b.shiny = 0;
  },
  rats(b, k, at, bone) { // a lamp on the helmet, round ears and a coil of cable
    b.box(0.13, 0.1, 0.08, { color: DARK, at: at(0, 0.14, 0.14), bone }); disc(b, 0.055, 0.055, 0.03, glow('#fff3c4', 1.9), at(0, 0.145, 0.19), bone, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) { disc(b, 0.085, 0.085, 0.035, k.plate, at(s * 0.17, 0.15, -0.03), bone, [Math.PI / 2, 0, 0]); disc(b, 0.05, 0.05, 0.045, k.soft, at(s * 0.17, 0.15, -0.03), bone, [Math.PI / 2, 0, 0]); }
    b.add(new THREE.TorusGeometry(0.15, 0.035, 5, 14), { color: '#1a1a20', at: [0.02, 1.0, -0.2], rot: [0.1, 0, 0], bone: B.torso });
  },
  slag(b, k, at, bone) { // a welding mask, chimneys on the back
    b.shiny = 0.4; b.box(0.29, 0.27, 0.05, { color: '#3b3130', at: at(0, -0.03, 0.17), rot: [0.12, 0, 0], bone }); b.box(0.19, 0.055, 0.03, { color: glow('#ffb03a', 1.7), at: at(0, 0.025, 0.2), rot: [0.12, 0, 0], bone });
    for (const s of [-1, 1]) { disc(b, 0.06, 0.075, 0.42, '#4a3a36', [s * 0.13, 1.33, -0.2], B.torso, [-0.18, 0, 0]); disc(b, 0.045, 0.045, 0.02, glow('#ff7a2a', 1.8), [s * 0.13, 1.545, -0.238], B.torso, [-0.18, 0, 0]); }
    b.shiny = 0;
  },
  ratings(b, k, at, bone) { // a screen for a face, two aerials
    b.shiny = 0.7; b.box(0.38, 0.29, 0.2, { color: '#7f869a', at: at(0, 0.02, 0.05), bone }); b.shiny = 0;
    b.box(0.32, 0.22, 0.02, { color: '#0a0d18', at: at(0, 0.02, 0.155), bone }); b.box(0.26, 0.035, 0.02, { color: k.neon, at: at(0, 0.05, 0.162), bone }); for (const s of [-1, 1]) b.box(0.07, 0.03, 0.02, { color: k.neon, at: at(s * 0.06, -0.035, 0.162), rot: [0, 0, s * 0.4], bone });
    for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 4), { color: STEEL, at: at(s * 0.11, 0.27, 0), rot: [0, 0, -s * 0.5], bone }); b.ball(0.032, { color: k.neon, at: at(s * 0.17, 0.39, 0), bone }, 6, 5); }
  },
};
