// Two scenes without a match: the own clone from close up for the gear screen, and the crew with its prize after the tour.
import * as THREE from 'three';
import { PER_TEAM } from '../shared/constants.js';
import { Builder, clamp, glow, glowing, linear } from './geo.js';
import { ARC, BEAM, DASH, DISC, R, RING, SHADE } from './fx.js';
import { free } from './tools.js';

const TAN = Math.tan(17 * Math.PI / 180); // half of the FOV in index.js
const GOLD = '#ffc23d';
// x, height and z of everybody on the podium, seen from the front. The keeper stands on the left.
const SPOTS = [[-1.45, 0.95, 0.25], [0, 1.75, -0.35], [1.45, 0.95, 0.25], [-1.75, 0, 1.75], [0, 0.35, 1.35], [1.75, 0, 1.75]];
const AT = { x: 6, z: 0 }; // where the podium stands on the field

const solid = (b) => { const m = new THREE.Mesh(b.build(), glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x1c2030 }))); m.castShadow = m.receiveShadow = true; return m; };

// "The spark": a cracked iron ball that floats in crossing rings above three claws. The own prize of Rabatz.
function makePrize() {
  const b = new Builder(), light = glow(GOLD, 0.9), core = glow('#fff4c8', 1);
  b.ball(0.3, { color: '#8d93a8' }, 9, 6); b.ball(0.24, { color: core }, 8, 6);
  for (let i = 0; i < 5; i++) b.box(0.05, 0.64, 0.05, { color: core, rot: [i * 1.3, i * 0.7, i * 0.9] });
  b.add(new THREE.TorusGeometry(0.5, 0.05, 6, 6), { color: light, rot: [0.5, 0, 0] }); b.add(new THREE.TorusGeometry(0.62, 0.035, 6, 3), { color: light, rot: [-0.6, 0.8, 0] });
  for (let i = 0; i < 3; i++) { const a = i * 2.0944, c = Math.cos(a), s = Math.sin(a); b.box(0.09, 0.5, 0.09, { color: '#d79a2e', at: [c * 0.34, -0.55, s * 0.34], rot: [s * 0.5, 0, -c * 0.5] }); b.add(new THREE.ConeGeometry(0.06, 0.3, 5), { color: '#ffd978', at: [c * 0.42, -0.2, s * 0.42], rot: [-s * 0.35, 0, c * 0.35] }); }
  b.add(new THREE.CylinderGeometry(0.2, 0.34, 0.22, 3), { color: '#d79a2e', at: [0, -0.84, 0] });
  return solid(b);
}
function makePodium(color) {
  const b = new Builder(), light = glow(color, 1.5), step = (r, h, x, z) => { b.add(new THREE.CylinderGeometry(r, r + 0.08, h, 6), { color: '#2b3042', at: [x, h / 2, z] }); b.add(new THREE.TorusGeometry(r + 0.01, 0.035, 5, 6), { color: light, at: [x, h, z], rot: [Math.PI / 2, 0, Math.PI / 6] }); };
  step(0.95, 1.75, 0, -0.35); step(0.85, 0.95, -1.45, 0.25); step(0.85, 0.95, 1.45, 0.25); step(0.8, 0.35, 0, 1.35);
  for (const s of [-1, 0, 1]) b.box(0.5, 0.06, 0.05, { color: glow(GOLD, 1.3), at: [s * 1.45, s ? 0.55 : 1.2, (s ? 0.25 : -0.35) + 0.8] });
  return solid(b);
}
function makeStudio(color) {
  const b = new Builder(), light = glow(color, 1.4);
  b.add(new THREE.CylinderGeometry(1.35, 1.6, 0.3, 6), { color: '#2a2f41', at: [0, -0.15, 0] }); b.add(new THREE.TorusGeometry(1.36, 0.035, 5, 6), { color: light, at: [0, 0, 0], rot: [Math.PI / 2, 0, Math.PI / 6] });
  b.add(new THREE.CylinderGeometry(9, 9, 0.1, 24), { color: '#0d0f19', at: [0, -0.4, 0] });
  for (let i = -5; i <= 5; i++) { const a = i * 0.21; b.box(0.55, 7, 0.25, { color: '#10131f', at: [Math.sin(a) * 7, 2.5, -Math.cos(a) * 7], rot: [0, -a, 0] }); b.box(0.06, 5.5, 0.06, { color: glow(color, i % 2 ? 0.06 : 0.16), at: [Math.sin(a + 0.1) * 6.9, 2.6, -Math.cos(a + 0.1) * 6.9], rot: [0, -a, 0] }); }
  return solid(b);
}

export function createStage(arena, fx, calm) {
  const studio = new THREE.Scene(); studio.fog = new THREE.Fog('#05060c', 14, 30); studio.background = linear('#05060c');
  // As many lamps as in the arena, so the materials need no second program.
  studio.add(new THREE.HemisphereLight('#c4ccff', '#2c2440', 0.8));
  const key = new THREE.DirectionalLight('#fff1e2', 1.05); key.position.set(-3, 6, 6); key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.bias = -0.002; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 3.5, bottom: -2.5, near: 1, far: 16 }); studio.add(key);
  const rims = [-1, 1].map((s) => { const l = new THREE.PointLight('#ffffff', 1.1, 5.5, 1.6); l.position.set(s * 1.9, 2.3, -1.5); studio.add(l); return l; });
  let name = null, color = '#ffffff', room = null, podium = null, prize = null, t = 0, flash = 0, turn = 0;
  const drop = (m) => { if (m) { m.parent?.remove(m); free(m); } return null; };
  function build() {
    room = drop(room); podium = drop(podium);
    if (name === 'gear') { room = makeStudio(color); studio.add(room); rims.forEach((l) => l.color.set(color)); }
    if (name === 'champion') { podium = makePodium(color); podium.position.set(AT.x, 0, AT.z); podium.rotation.y = -Math.PI / 2; prize = prize || makePrize(); arena.add(podium, prize); } else prize = drop(prize);
  }
  const pose = { id: 0, anim: 'idle', animT: 0, x: 0, y: 0, z: 0, speed: 0 }, ctx = { hasBall: false, sees: 0, look: 0, lookUp: 0, vx: 0, vz: 0, face: 0, goals: 1, joy: 0, star: false, side: 0 };
  const stage = {
    studio, get name() { return name; },
    set(next, tone) { if (next === name && tone === color) return; if (next !== name) { t = 0; turn = 0; flash = 0; } name = next; color = tone; build(); },
    dark() { key.castShadow = false; },
    // New gear: a ring runs up the clone, and it shows what it has got.
    changed() { if (name === 'gear') { flash = 1; if (!calm) { turn = 0; fx.burst(22, 0, 1.2, 0, 4, [color, '#ffffff', GOLD], 0.06, 0.6); } } },
    // figures: the own crew. place(figure, x, y, z, face, pose, ctx) moves one of them.
    update(dt, figures, place, crowd) {
      t += dt; pose.animT += dt;
      if (name === 'gear') {
        flash = Math.max(0, flash - dt * 1.1); turn += dt * (calm ? 0 : 0.6);
        const f = figures[1], fresh = flash > 0.35 && !calm; pose.id = 1; ctx.goals = 1; const anim = fresh ? 'cheer' : 'idle'; if (pose.anim !== anim) { pose.anim = anim; pose.animT = 0; }
        ctx.face = calm ? -0.5 : Math.sin(turn * 0.5) * 0.4 - 0.45 + turn; place(f, 0, 0, 0, ctx.face, pose, ctx, dt);
        const k = 1 + (calm ? 0 : Math.sin(flash * Math.PI) * 0.05); f.body.scale.set(k, k, k);
        fx.face(DISC, 0, 1.4, -5, 3.2, color, 0.1); fx.flat(DISC, 0, 0, 2.4, color, 0.18, 0, 0, 2.4, 0.03); fx.flat(SHADE, 0, 0, 0.8, '#000000', 0.55, 0, 0, 0.8, 0.02); fx.flat(DASH, 0, 0, 1.15, color, 0.8, calm ? 0 : t * 0.12);
        if (flash > 0) { fx.flat(RING, 0, 0, 1.15, '#ffffff', flash, 0.4, 0, 1.15, 0.05 + (1 - flash) * 3); fx.line(BEAM, 0, 0, 0, 0, 5, 0, 1.2, color, flash * 0.7); }
      } else if (name === 'champion') {
        pose.anim = 'cheer'; ctx.goals = 1; crowd.cheer(0.9);
        for (let i = 0; i < PER_TEAM; i++) { const [x, y, z] = SPOTS[i]; pose.id = i; ctx.face = -Math.PI / 2; place(figures[i], AT.x - z, y, AT.z + x, -Math.PI / 2, pose, ctx, dt); fx.flat(SHADE, AT.x - z, AT.z + x, 0.75, '#000000', 0.5, 0, 0, 0.75, y + 0.03); }
        const y = 5.35 + (calm ? 0 : Math.sin(t * 1.6) * 0.1), x = AT.x + 0.35; prize.position.set(x, y, AT.z); prize.rotation.y = calm ? 0.4 : t * 0.9; prize.scale.setScalar(clamp(t * 1.5, 0.01, 1) * 1.25);
        fx.face(DISC, x, y, AT.z, 1.9, GOLD, 0.22); fx.line(BEAM, x, 1.8, AT.z, 0, 8, 0, 0.9, GOLD, 0.2); fx.flat(DISC, AT.x, AT.z, 6, color, 0.08); fx.flat(ARC, AT.x, AT.z, 4.1, color, 0.35, 1); fx.flat(DASH, AT.x, AT.z, 4.7, GOLD, 0.8, calm ? 0 : t * 0.05);
        for (const s of [-1, 1]) for (const k of [0, 1]) { const a = calm ? 0.3 : 0.3 + Math.sin(t * 0.8 + k * 2 + s) * 0.25; fx.line(BEAM, AT.x + 3 + k * 2, 0, AT.z + s * (4 + k * 1.5), 2, 11, -s * a * 14, 0.5, k ? GOLD : color, 0.2); }
        if (!calm && Math.random() < dt * 60) fx.spark(AT.x - 3 + R(4), 9 + Math.random() * 2, AT.z + R(5), R(0.8), -1.2, R(0.8), 0.13, 4.5, [color, '#ffffff', GOLD, color][Math.floor(Math.random() * 4)], 0.25);
      }
    },
    camera(cam, W, H, spots) {
      const aspect = W / H;
      if (name === 'gear') { // the clone takes a third of the height, in the upper part: below is the choice
        const d = Math.max(2.75 / 0.335 / (2 * TAN), 2 / (2 * TAN * aspect)); cam.position.set(0, 2.6, d); cam.lookAt(0, 1.32, 0); cam.setViewOffset(W, H, 0, Math.round(H * 0.255), W, H);
      } else {
        const d = Math.max(6.6 / (2 * TAN * 0.62), 6.4 / (2 * TAN * aspect)), a = calm ? 0.25 : Math.sin(t * 0.22 + 0.4) * 0.75; cam.position.set(AT.x - Math.cos(a) * d, 5.2, AT.z + Math.sin(a) * d); cam.lookAt(AT.x, 3, AT.z); cam.setViewOffset(W, H, 0, Math.round(H * 0.06), W, H);
        spots.forEach((l, i) => { l.position.set(AT.x - 3.5, 3.5, AT.z + (i ? 4 : -4)); l.intensity = 0.25; });
      }
    },
  };
  return stage;
}
