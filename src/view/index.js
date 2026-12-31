// 3D view. Reads the state of the match, never changes it. See docs/architecture.md.
import * as THREE from 'three';
import { FIELD, HOT, PER_TEAM, PLAYERS } from '../shared/constants.js';
import { arenaOf, onIce } from '../shared/arenas.js';
import { Builder, canvasTexture, clamp, glow, glowing, linear, num, smooth } from './geo.js';
import { B, HAND, makeFigure, makeSuitTexture, suitMaterial } from './figure.js';
import { animate, newMotion } from './anim.js';
import { createPlace } from './place.js';
import { createPost } from './post.js';
import { createStage } from './stage.js';
import { createCity } from './city.js';
import { STILL, WIDE, inside } from './flight.js';
import { createShiftView } from './shift.js';
import { INTRO } from '../shared/intro.js';
import { createHolo, tintOf } from './holo.js';
import { ARC, ARROW, BAR, BEAM, DASH, DIAMOND, DISC, R, RING, SHADE, STREAK, createFx } from './fx.js';
import { LOOKS } from './arenas/index.js';

const BIG = 1.22; // the players are larger than life, so they are easy to see on a phone
const BALL = 0.31, WRECK = 0.52, FOV = 34, PATH = 12;
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), C = new THREE.Color();
const BLOOD = ['#c0101c', '#7d0810', '#e8252f'], EMBER = ['#ffd27a', '#ff8a2a', '#ff4a1e'], FROST = ['#ffffff', '#cdefff', '#8fd4ff'], WELD = ['#ffffff', '#fff2a0', '#ffd23f'];
const RULE = { ice: '#9fe4ff', train: '#ffcb3d', vents: '#ff7a2a' };

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false; // counts a whole picture, not only its last pass
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#000', 40, 95);
  const sky = new THREE.HemisphereLight(); scene.add(sky);
  const sun = new THREE.DirectionalLight('#e6ecff', 1.25); // the lamps on the masts
  sun.position.set(-6, 28, 12); /* turns with the camera, or the wet floor would blind the guest */ sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 23, bottom: -23, near: 2, far: 64 }); scene.add(sun);
  const post = createPost(renderer), spots = [0, 1].map(() => { const l = new THREE.PointLight('#fff', 1.1, 22, 1.6); scene.add(l); return l; });
  const homeSpots = () => spots.forEach((l, i) => l.position.set(i ? FIELD.x - 1 : 1 - FIELD.x, 4.6, 0)); homeSpots();
  let teams = null, place = null, figures = [], suits = null, built = '', warmed = '', printed = ''; // set by setArena
  const worn = ['', ''];
  const cam = new THREE.PerspectiveCamera(FOV, 2, 1, 240);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = createFx(scene, calm), holo = createHolo(scene), stage = createStage(scene, fx, calm);

  const teamOf = (id) => (id < PER_TEAM ? 0 : 1), colorOf = (id) => teams[teamOf(id)].color;
  // Builds only the crews whose gear or colours are different from before.
  function dress(gear) {
    const kits = Array.from({ length: PLAYERS }, (_, id) => { const side = teamOf(id), t = teams[side], p = t.players[id % PER_TEAM], keeper = id % PER_TEAM === 0; return { suit: t.suit, plate: t.plate, neon: keeper ? t.keeper : t.color, skin: p.skin, crest: p.crest, nr: p.nr, keeper, cell: id, gear: gear[side], look: t.look, crew: t.id }; });
    const paint = JSON.stringify(kits.map((k) => [k.suit, k.neon, k.nr]));
    if (!suits) suits = suitMaterial(null);
    if (paint !== printed) { printed = paint; suits.map?.dispose(); suits.map = makeSuitTexture(kits); suits.needsUpdate = true; }
    const news = [false, false];
    for (const side of [0, 1]) {
      const key = JSON.stringify([teams[side], gear[side]]); if (key === worn[side]) continue;
      worn[side] = key; news[side] = true;
      for (let id = side * PER_TEAM; id < (side + 1) * PER_TEAM; id++) {
        const old = figures[id]; if (old) { old.body.parent?.remove(old.body); old.mesh.geometry.dispose(); old.mesh.skeleton.dispose(); }
        const f = makeFigure(kits[id], suits), body = new THREE.Group(); f.mesh.scale.multiplyScalar(BIG); body.add(f.mesh); scene.add(body);
        figures[id] = { ...f, body, gear: gear[side] || {}, motion: newMotion(), x: 0, y: 0, z: 0, face: 0, vx: 0, vz: 0, fall: 0, rush: 0, spin: 0, ready: false };
      }
    }
    return news;
  }

  // the ball: a steel shell with a glowing seam. As a wrecking ball it gets spikes
  const seam = canvasTexture(256, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#fff'; g.lineWidth = 13; g.beginPath(); for (let i = 0; i <= 64; i++) g.lineTo(i * 4, 64 + Math.sin(i * Math.PI / 8) * 34); g.stroke(); });
  const ballBox = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhongMaterial({ color: '#c9d2e6', emissiveMap: seam, emissive: '#ffffff', shininess: 90, specular: 0xaaaaaa }));
  const mace = new Builder(); mace.ball(0.86, { color: '#6b7186' }, 14, 10);
  for (let i = 0; i < 16; i++) { const y = 1 - (i + 0.5) / 8, a = i * 2.4, q = Math.sqrt(1 - y * y), e = new THREE.Euler().setFromQuaternion(Q.setFromUnitVectors(UP, D.set(Math.cos(a) * q, y, Math.sin(a) * q))); mace.add(new THREE.ConeGeometry(0.2, 0.55, 5), { color: glow('#ff4a2e', 1.5), at: [D.x * 1.02, D.y * 1.02, D.z * 1.02], rot: [e.x, e.y, e.z] }); }
  const wreck = new THREE.Mesh(mace.build(), glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80 })));
  ball.castShadow = wreck.castShadow = true; ballBox.add(ball, wreck); scene.add(ballBox);
  const path = new Float32Array(PATH * 3), ballAt = new THREE.Vector3(0, 1, 0), lastBall = new THREE.Vector3(0, 1, 0), roll = new THREE.Quaternion(), along = new THREE.Quaternion(), held = new THREE.Vector3();
  let ballSize = BALL, steps = 0, stretch = 0, trail = 0;

  const bleed = (x, z, n, vx = 0, vz = 0) => { if (calm) { fx.stain(x, z, 0.5); return; } if (fx.low) n >>= 1; for (let i = 0; i < n; i++) fx.spark(x, 1.2, z, R(4) + vx * 0.4, 1.5 + Math.random() * 4.5, R(4) + vz * 0.4, 0.1 + Math.random() * 0.1, 0.9, BLOOD[i % 3], 14); };
  const ctx = { hasBall: false, defending: false, side: 0, vx: 0, vz: 0, face: 0, seven: false, sitting: false, keeper: false, asks: false, look: 0, lookUp: 0, sees: 0, goals: 0, star: false, joy: 0, tense: false, charge: 0 };
  const look = new THREE.Vector3(), quiet = {}; // where the camera looks. quiet = the match without its danger, for the champion scene
  let W = 1, H = 1, turned = false, shake = 0, hurt = 0, clock = 0, low = 0, zoom = 0, punch = 0, ahead = 0, bright = false, calls = 0;
  const full = [false, false], of = (list, team) => num(list?.[team]) > 0; // timers may be missing in the state

  function placePlayers(s, dt) {
    const icy = s.danger?.kind === 'ice', often = (n) => !calm && dt > 0 && Math.random() < dt * (low ? n / 2 : n);
    s.players.forEach((p, i) => {
      const f = figures[i], jump = !f.ready || Math.hypot(p.x - f.x, p.z - f.z) > 3, k = jump ? 1 : 1 - Math.exp(-dt * 26), ox = f.x, oz = f.z;
      f.x += (p.x - f.x) * k; f.z += (p.z - f.z) * k; f.y += (p.y - f.y) * (jump ? 1 : 1 - Math.exp(-dt * 40));
      const turn = Math.atan2(Math.sin(p.face - f.face), Math.cos(p.face - f.face)); f.face += jump ? turn : turn * (1 - Math.exp(-dt * 16));
      if (jump) { f.vx = f.vz = f.rush = 0; f.ready = true; f.motion.fresh = true; } else if (dt > 0) { const q = 1 - Math.exp(-dt * 14); f.vx += ((f.x - ox) / dt - f.vx) * q; f.vz += ((f.z - oz) / dt - f.vz) * q; }
      const lies = p.down > 0 && !p.ko, color = colorOf(i), v = Math.hypot(f.vx, f.vz);
      f.body.visible = !p.ko && !(p.safe > 0 && !lies && Math.sin(clock * 30) > 0.55 && !calm);
      if (p.ko) { f.ready = false; f.body.position.set(0, -50, 0); return; }
      f.fall += ((lies ? clamp(p.down / 0.3, 0, 1) : 0) - f.fall) * (1 - Math.exp(-dt * 16));
      const b = s.ball, mine = b.owner === i, bx = b.x - f.x, bz = b.z - f.z, away = Math.atan2(bx, bz) - f.face, charge = mine ? num(s.charge[p.team]) : 0;
      Object.assign(ctx, {
        hasBall: mine, keeper: p.keeper, defending: s.phase === 'play' && b.team !== null && b.team !== p.team, star: s.phase === 'goal', joy: p.anim === 'cheer' ? 1 : p.anim === 'sad' ? -1 : 0, goals: s.score[0] + s.score[1], charge,
        side: Math.sign(p.side || 0) * -Math.sign(Math.sin(f.face) || 1) || 0, look: Math.atan2(Math.sin(away), Math.cos(away)), lookUp: Math.atan2(b.y - f.y - 1.6, Math.max(0.5, Math.hypot(bx, bz))), sees: lies ? 0 : 1, vx: lies ? 0 : f.vx / BIG, vz: lies ? 0 : f.vz / BIG, face: f.face,
      });
      if (p.anim === 'save') f.motion.saveHigh = clamp(b.y / 2, 0, 1);
      if (p.anim === 'dribble') f.motion.dribble = (f.motion.dribble + dt * 2.3) % 1;
      animate(f, f.motion, { ...p, team: 0, y: f.y, speed: v / BIG }, ctx, dt);
      if (f.fall > 0.02) { // flat on the back, the legs kick in the air
        const t = p.animT * 14;
        f.bones[B.legR].rotation.x += (-1.1 + Math.sin(t) * 0.35) * f.fall; f.bones[B.legL].rotation.x += (-1.1 - Math.sin(t) * 0.35) * f.fall;
      }
      if (!calm) { f.spin += dt * (4 + charge * 30 + (p.anim === 'shoot' || p.anim === 'jumpshot' ? 30 : 0)); f.bones[B.spin].rotation.y = f.spin; }
      const dashing = p.dash > 0; f.rush = dashing ? 1 : Math.max(0, f.rush - dt * 5);
      f.body.position.set(f.x, f.y + f.fall * (0.22 + Math.abs(Math.sin(p.animT * 7)) * 0.35 * clamp(p.down, 0, 1)), f.z);
      f.body.rotation.set(0, f.face, 0); f.mesh.rotation.x = -1.4 * f.fall - (lies && !calm ? smooth(0.1, 0.8, f.y) * p.animT * 9 : 0); // whoever is thrown up turns over in the air
      f.body.scale.set(1 - f.rush * 0.06, 1 - f.rush * 0.08, 1 + f.rush * 0.16);
      f.body.updateMatrixWorld(true);

      // ---- shadow and armour on the floor ----
      const high = clamp(f.y / 2.5, 0, 0.7), wide = (lies ? 1.15 : 0.72) * (1 + high * 0.6); fx.flat(SHADE, f.x, f.z, wide, '#000000', (low ? 0.75 : 0.42) * (1 - high), 0, 0, wide, 0.021);
      if (!p.keeper && s.phase !== 'end') { const max = num(p.max, 100) || 100, u = clamp(p.hp / max, 0, 1); fx.flat(BAR, f.x + (turned ? 1.05 : -1.05), f.z, 0.62 * Math.sqrt(max / 100), u < 0.35 ? '#ff3b30' : color, u > 0.99 ? 0.4 : 1, Math.max(0.03, u), turned ? -Math.PI / 2 : Math.PI / 2, 0.115, 0.05); }

      // ---- what the crew has got ----
      const T = p.team;
      if (of(s.rabatz, T)) { fx.flat(DISC, f.x, f.z, 1.7, color, 0.75); if (!p.keeper && !calm) fx.line(STREAK, f.x - f.vx * 0.22, 1.1, f.z - f.vz * 0.22, f.vx * 0.22, 0, f.vz * 0.22, 0.62, color, clamp(v / 9, 0, 0.55)); }
      if (of(s.stim, T) && !p.keeper) { fx.flat(DISC, f.x, f.z, 1.05, '#4dffb0', 0.5); if (v > 3 && !calm) for (const y of [0.5, 1.3]) fx.line(STREAK, f.x - f.vx * 0.2, y, f.z - f.vz * 0.2, f.vx * 0.2, 0, f.vz * 0.2, 0.16, '#4dffb0', 0.7); }
      if (of(s.oil, T) && !p.keeper) { fx.flat(SHADE, f.x, f.z, 1.05, '#000000', 0.9, 0, 0, 0.9, 0.026); fx.flat(RING, f.x, f.z, 1.05, '#8b5cff', 0.75, 0.2, 0, 0.9); }
      if (of(s.over, T) && !p.keeper) { fx.flat(DISC, f.x, f.z, 1, '#ff9a1f', 0.55); fx.flat(DASH, f.x, f.z, 0.85, '#ff9a1f', 0.7, calm ? 0 : clock * 1.5); if (often(7)) fx.spark(f.x + R(0.3), 1.6, f.z + R(0.3), R(1), 2.4, R(1), 0.08, 0.4, EMBER[i % 3], 2); }
      if (of(s.magnet, T) && !p.keeper) { const u = calm ? 0.3 : (clock * 1.4 + i * 0.17) % 1; fx.flat(RING, f.x, f.z, 1.9 - u * 1.3, i % 2 ? '#ff3a58' : '#3f7dff', 0.35 + u * 0.55, 0.16); }
      if (of(s.jam, T) && p.keeper) { // the slow keeper sits in a cloud of noise
        fx.flat(DISC, f.x, f.z, 1.9, '#ff5cc8', 0.6); for (const q of [0, 1]) fx.face(DASH, f.x, f.y + 1.3, f.z, 1.25 + q * 0.4, '#ff5cc8', 0.8 - q * 0.3, calm ? q * 0.5 : clock * (q ? -0.5 : 0.8), 1.25 + q * 0.4);
        if (often(20)) fx.spark(f.x + R(0.8), 0.4 + Math.random() * 2, f.z + R(0.8), 0, 0, 0, 0.09, 0.14, Math.random() < 0.5 ? '#ffffff' : '#ff5cc8', 0);
      }
      if (calm || dt <= 0) return;

      // ---- movement ----
      if (f.rush > 0) { const l = 0.24 * f.rush; for (const y of [0.35, 0.95, 1.6]) fx.line(STREAK, f.x - f.vx * l, y, f.z - f.vz * l, f.vx * l, 0, f.vz * l, y === 0.95 ? 0.55 : 0.3, y === 0.95 ? color : '#ffffff', 0.5 * f.rush); }
      if ((p.sling > 0 || p.run > 0.6) && v > 3) for (const y of [0.4, 1.2]) fx.line(STREAK, f.x - f.vx * 0.2, y, f.z - f.vz * 0.2, f.vx * 0.2, 0, f.vz * 0.2, 0.3, y > 1 ? '#ffffff' : color, 0.7);
      if (f.gear.boots === 'sprinter' && v > 3) { const l = 0.05 + v * 0.013; fx.line(STREAK, f.x - f.vx * l, 0.2, f.z - f.vz * l, f.vx * l, 0.05, f.vz * l, 0.2, '#ffb347', 0.9); }
      const hard = Math.hypot(f.motion.push, f.motion.pull), feet = f.y < 0.1 && !lies;
      if (icy && feet && v > 2 && onIce(f.x, f.z)) { if (often(10 + hard * 9)) fx.spark(f.x + R(0.25), 0.1, f.z + R(0.25), f.vx * 0.4 + R(1.6), 1 + Math.random() * 1.8, f.vz * 0.4 + R(1.6), 0.07, 0.45, FROST[i % 3], 9); } else if (feet && v > 2.5 && hard > 2.6 && often(26)) fx.spark(f.x + R(0.2), 0.12, f.z + R(0.2), f.vx * 0.25 + R(0.6), 0.7 + Math.random() * 0.6, f.vz * 0.25 + R(0.6), 0.11, 0.35, '#6d7390', 1);
      if (dashing && often(40)) fx.spark(f.x + R(0.2), 0.12, f.z + R(0.2), -f.vx * 0.15 + R(1), 1 + Math.random(), -f.vz * 0.15 + R(1), 0.12, 0.35, '#8a90ad', 2);
      if (lies && f.y > 0.3 && often(30)) fx.spark(f.x + R(0.4), f.y + 0.4, f.z + R(0.4), R(1), -1, R(1), 0.13, 0.5, EMBER[i % 3], 0);
      if (lies && often(12)) fx.spark(f.x + R(0.5), 0.4, f.z + R(0.5), R(2), 2.5, R(2), 0.07, 0.35, '#ffd27a', 9);
      if (of(s.rabatz, T) && often(16)) fx.spark(f.x + R(0.4), 0.2 + Math.random(), f.z + R(0.4), R(0.6), 2.5, R(0.6), 0.14, 0.5, Math.random() < 0.5 ? '#ffffff' : color, 0);
    });
  }

  function placeBall(s, dt) {
    const b = s.ball, f = b.owner === null ? null : figures[b.owner], p = f && s.players[b.owner], want = P, big = s.wreck > 0, charge = f ? num(s.charge[p.team]) : 0;
    ballSize += ((big ? WRECK : BALL) - ballSize) * (1 - Math.exp(-dt * 10));
    if (f) {
      f.bones[B.foreR].localToWorld(want.copy(HAND));
      if (p.anim === 'dribble' && !(charge > 0)) { const u = Math.abs(2 * f.motion.dribble - 1), a = Math.sin(f.face), c = Math.cos(f.face), top = Math.max(0.8, want.y); want.set(f.x + a * 0.6 - c * 0.45, ballSize + (top - ballSize) * u ** 0.75, f.z + c * 0.6 + a * 0.45); }
    } else want.set(b.x, Math.max(ballSize, b.y), b.z);
    const jump = want.distanceTo(ballAt) > 3.5; ballAt.lerp(want, jump || dt <= 0 ? 1 : 1 - Math.exp(-dt * 45));
    const speed = Math.hypot(b.vx, b.vz), shot = b.mode === 'shot', hard = shot ? clamp(num(b.power, clamp((speed - 20) / 14, 0, 1)), 0, 1) : 0, quick = !f && speed > 11;
    // it rolls the way it moves, and a fast throw is a long one
    D.set(ballAt.z - lastBall.z, 0, lastBall.x - ballAt.x); const way = D.length(); if (way > 1e-4 && !jump) roll.premultiply(Q.setFromAxisAngle(D.multiplyScalar(1 / way), way / ballSize)).normalize();
    stretch += ((quick && !calm ? clamp((speed - 14) / 26, 0, 1) * (0.35 + hard * 0.45) : 0) - stretch) * (1 - Math.exp(-dt * 18));
    if (quick) { D.set(b.vx, num(b.vy) * 0.5, b.vz).normalize(); along.setFromUnitVectors(UP, D); }
    const solid = big ? wreck : ball; ball.visible = !big; wreck.visible = big; ballBox.position.copy(ballAt); ballBox.quaternion.copy(along); ballBox.scale.set(ballSize * (1 - stretch * 0.25), ballSize * (1 + stretch), ballSize * (1 - stretch * 0.25)); solid.quaternion.copy(along).invert().multiply(roll);
    const heat = f && !p.keeper && !of(s.over, p.team) ? clamp((p.hold - HOT * 0.45) / (HOT * 0.55), 0, 1) : 0, tone = big ? '#ff4a2e' : b.team === null ? '#ffffff' : teams[b.team].color;
    ball.material.emissive.copy(linear(b.team === null ? '#ffffff' : tone)).multiplyScalar(1.6 * (1 - heat)).add(C.setRGB(heat * (1.5 + (calm ? 0 : 0.5 * Math.sin(clock * 16))), heat * 0.15, 0));
    if (heat > 0.3 && !calm && Math.random() < dt * 30) fx.spark(ballAt.x, ballAt.y + 0.2, ballAt.z, R(0.4), 1.6, R(0.4), 0.12, 0.45, '#ff8a2a', -1);

    // light around it and its shadow, so nobody loses it
    fx.face(DISC, ballAt.x, ballAt.y, ballAt.z, ballSize * 3.4, tone, 0.6 + hard * 0.4); const up = clamp(ballAt.y / 5, 0, 1); fx.flat(SHADE, ballAt.x, ballAt.z, ballSize * (1.3 + up), '#000000', f ? 0.3 : 0.8 - up * 0.4, 0, 0, ballSize * (1.3 + up), 0.024);
    if (!f && ballAt.y > 1) fx.flat(RING, ballAt.x, ballAt.z, ballSize * 1.7, tone, 0.45, 0.25);
    if (heat > 0.2) fx.face(DISC, ballAt.x, ballAt.y, ballAt.z, 0.7 + heat * 0.8, '#ff5a1e', heat);
    if (!f && b.team !== null && of(s.magnet, b.team) || !f && b.mode === 'loose' && (of(s.magnet, 0) || of(s.magnet, 1))) for (const q of [0, 1]) { const u = calm ? 0.3 + q * 0.4 : (clock * 1.8 + q * 0.5) % 1; fx.face(RING, ballAt.x, ballAt.y, ballAt.z, 0.4 + (1 - u) * 1.3, q ? '#ff3a58' : '#3f7dff', 0.3 + u * 0.6, 0.2); }

    // charging: light gathers in the hand and an arc closes on the floor
    if (charge > 0.02) {
      const team = p.team, most = charge > 0.97; held.copy(ballAt);
      fx.face(DISC, held.x, held.y, held.z, 0.6 + charge * 0.55, tone, 0.45 + charge * 0.3); fx.flat(ARC, f.x, f.z, 1.3, most ? '#ff5a4a' : '#ffcb3d', 1, charge, turned ? -Math.PI / 2 : Math.PI / 2);
      if (!calm) { const u = 1 - (clock * 2.6) % 1; fx.face(RING, held.x, held.y, held.z, 0.35 + u * 1.1, tone, (1 - u) * charge, 0.2); if (Math.random() < dt * 40 * charge) { const a = Math.random() * 6.3; fx.spark(held.x + Math.cos(a) * 0.9, held.y + R(0.6), held.z + Math.sin(a) * 0.9, -Math.cos(a) * 4, 0, -Math.sin(a) * 4, 0.08, 0.2, most ? '#ffffff' : tone, 0); } }
      if (most && !full[team]) { full[team] = true; fx.burst(14, held.x, held.y, held.z, 5, ['#ffffff', tone], 0.08, 0.35); fx.wave(held.x, held.z, 1.4, 0.3, '#ffffff', { y: held.y, value: 0.3 }); }
    }
    for (const team of [0, 1]) if (!(num(s.charge[team]) > 0.97)) full[team] = false;

    if (dt > 0) { if (jump) steps = 0; path.copyWithin(3, 0, PATH * 3 - 3); path[0] = ballAt.x; path[1] = ballAt.y; path[2] = ballAt.z; steps = Math.min(PATH, steps + 1); }
    trail += ((quick ? 0.45 + hard * 0.55 : 0) - trail) * (1 - Math.exp(-dt * (quick ? 30 : 9)));
    if (trail > 0.03) for (let i = 0; i + 1 < steps; i++) { const o = i * 3, u = 1 - i / PATH; fx.line(STREAK, path[o + 3], path[o + 4], path[o + 5], (path[o] - path[o + 3]) * 1.25, (path[o + 1] - path[o + 4]) * 1.25, (path[o + 2] - path[o + 5]) * 1.25, ballSize * (0.5 + hard * 0.75) * u, hard > 0.7 && i < 4 ? '#ffffff' : tone, trail * u); }
    if (hard > 0.6 && !calm && Math.random() < dt * 50) fx.spark(ballAt.x, ballAt.y, ballAt.z, R(1.5), R(1.5), R(1.5), 0.09, 0.4, hard > 0.9 ? '#ffffff' : tone, 2);
    lastBall.copy(ballAt);
  }

  // Whom a person controls: a diamond on the floor, an arrow above the head, a bar for the power.
  function placeMarks(s, humans) {
    for (const team of [0, 1]) {
      if (!humans[team] || s.phase === 'end' || s.phase === 'goal') continue;
      const f = figures[s.controlled[team]], c = num(s.charge[team]), color = teams[team].color; if (!f) continue;
      fx.flat(DIAMOND, f.x, f.z, 1.08, color, 1);
      if (c > 0.02) fx.face(BAR, f.x, f.y + 3.35, f.z, 0.95, c > 0.95 ? '#ff5a4a' : '#ffcb3d', 1, c, 0.18, true);
      else fx.face(ARROW, f.x, f.y + 3.1 + (calm ? 0 : Math.sin(clock * 6) * 0.1), f.z, 0.34, color, 1, 0, 0.3, true);
    }
  }

  // The camera stands behind the own team: up on the screen is the way to the other goal.
  function placeCamera(s, dt) {
    const aspect = W / H, way = turned ? -1 : 1, me = turned ? 1 : 0, b = s.ball, k = dt > 0 ? 1 - Math.exp(-dt * 4) : 1, slow = dt > 0 ? 1 - Math.exp(-dt * 2) : 1;
    // comes closer when somebody aims at a goal, and right after a goal
    const p = b.owner === null ? null : s.players[b.owner], goalX = p ? (p.team === 0 ? 1 : -1) * FIELD.x : 0, near = p ? 1 - smooth(8, 17, Math.hypot(goalX - ballAt.x, ballAt.z)) : 0;
    const aims = p && (num(s.charge[p.team]) > 0.05 || p.anim === 'jumpshot' || p.anim === 'shoot') ? 0.45 + near * 0.55 : near * 0.35; zoom += ((calm ? 0 : aims) - zoom) * slow; punch = Math.max(0, punch - dt * 0.75);
    const seen = (aspect < 0.8 ? 14.5 : Math.min(34, 21 * aspect)) * (1 - zoom * 0.1 - smooth(0, 1, punch) * 0.17), d = seen / 2 / (Math.tan(FOV * Math.PI / 360) * aspect);
    const free = Math.max(0, FIELD.z + 1.6 - seen / 2), high = 0.83, back = Math.sqrt(1 - high * high);
    // looks ahead in the direction of the attack, but never far behind the goals
    ahead += ((b.team === null ? way * 2 : b.team === me ? way * 3.4 : way * 0.8) - ahead) * slow;
    look.x += (clamp(ballAt.x + ahead, 9 - FIELD.x, FIELD.x - 9) - look.x) * k; look.z += (clamp(ballAt.z * 0.85, -free, free) - look.z) * k;
    if (s.danger?.kind === 'train' && s.danger.phase === 'on' && !calm) shake = Math.max(shake, 0.55); // the whole place shakes
    shake = Math.max(0, shake - dt * 2.4); hurt = Math.max(0, hurt - dt * 2.5);
    const e = shake * shake * 0.4;
    cam.position.set(look.x - way * d * back + Math.sin(clock * 71) * e, d * high, look.z + Math.cos(clock * 83) * e); cam.lookAt(look.x, 0.4, look.z); if (e > 0) cam.rotateZ(Math.sin(clock * 47) * e * 0.035);
  }

  // ---- the city: map of the tour, and the way into an arena ----
  let city = null, dry = false, flight = null; // flight: { id, t } from the city to the match camera
  const EYE = new THREE.Vector3(), TURN = new THREE.Quaternion(), way = [];
  function town(o) { if (!city) { city = createCity(calm); city.resize(W, H); warm(city.scene); } city.set(o); }
  // Moves the camera from the path of the flight to the place where placeCamera() has put it for the match.
  const lens = (angle) => { if (cam.fov !== angle) { cam.fov = angle; cam.updateProjectionMatrix(); } };
  const near = (n) => { if (cam.near !== n) { cam.near = n; cam.updateProjectionMatrix(); } };
  function placeFlight() { const k = inside(flight.id, flight.t, way); EYE.copy(cam.position); TURN.copy(cam.quaternion); cam.position.set(way[0], way[1], way[2]); cam.lookAt(way[3], way[4], way[5]); lens(WIDE + (FOV - WIDE) * k); cam.position.lerp(EYE, k); cam.quaternion.slerp(TURN, k); }
  // The show before the kick-off: lamps on the masts throw their light through the haze, coloured ones search the field.
  function showLights(k) {
    const on = 1 - k; if (on <= 0) return; place.cheer(0.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) fx.line(BEAM, sx * (FIELD.x + 2.2), 7, sz * (FIELD.z + 2), -sx * 15, -7, -sz * 11, 2.6, '#cfe6ff', 0.3 * on);
    for (let i = 0; i < 6; i++) { const t = calm ? i : clock * 0.7 + i * 1.9, s = i % 2 ? 1 : -1, x = -20 + i * 8, tx = x + Math.sin(t) * 7, tz = Math.cos(t * 0.8) * 9, c = colorOf(i % 2 ? PER_TEAM : 0); fx.line(BEAM, x, 15, s * (FIELD.z + 4), tx - x, -15, tz - s * (FIELD.z + 4), 1.5, c, 0.34 * on); fx.flat(DISC, tx, tz, 2.6, c, 0.4 * on); }
  }

  function pose(f, x, y, z, face, p, c, dt) { // for the stage
    f.body.visible = true; f.ready = false; f.fall = f.rush = 0; animate(f, f.motion, p, c, dt); if (!calm) f.bones[B.spin].rotation.y = f.spin += dt * 5;
    f.body.position.set(x, y, z); f.body.rotation.set(0, face, 0); f.mesh.rotation.x = 0; f.body.scale.set(1, 1, 1);
  }
  // The camera of the champion scene is close and low, so it needs less light than a match.
  function lamps(k) { if (built) { const T = LOOKS[JSON.parse(built)[0]].theme; sky.intensity = T.hemi[2] * k; sun.intensity = T.sun[1] * k; } }
  // Puts everybody where the scene of now needs them.
  function seat() {
    const gear = stage.name === 'gear', close = gear ? stage.studio : scene; figures.forEach((f, i) => { const to = gear && i === 1 ? stage.studio : scene; if (f.body.parent !== to) to.add(f.body); f.motion.fresh = true; f.ready = false; f.body.scale.set(1, 1, 1); });
    lamps(stage.name === 'champion' ? 0.55 : 1); fx.move(close); ballBox.visible = !stage.name; if (stage.name) holo.update(null); if (stage.name !== 'champion') homeSpots();
  }

  // Draws everything once, also what is still hidden: the train, sparks, blood, power-ups. Without this the phone builds their shaders and
  // loads their pictures in the middle of a match, and the game stands still for seconds.
  function warm(world) {
    const old = [];
    world.traverse((o) => {
      if (o.isLight || o.isScene) return; // another number of lights would mean other shaders
      const g = o.geometry, many = g?.isInstancedBufferGeometry ? g : null; old.push([o, o.visible, o.frustumCulled, o.count, many, many?.instanceCount]);
      o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.max(1, o.count); if (many) many.instanceCount = Math.max(1, many.instanceCount);
    });
    if (post.able && low < 2) post.first(world, cam); else renderer.render(world, cam);
    for (const [o, visible, culled, count, many, n] of old.reverse()) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count; if (many) many.instanceCount = n; }
  }
  // No shadows any more, but the materials stay as they are: new shaders for all of them would stop the match for seconds. The light draws one
  // last, empty shadow picture, and every place lies behind its end.
  function noShadow({ shadow }) { shadow.camera.far = shadow.camera.near + 0.01; shadow.camera.updateProjectionMatrix(); shadow.autoUpdate = false; shadow.needsUpdate = true; }

  let street = null, level = ''; // the scene of "last shift", built when it is opened for the first time
  const view = {
    calm,
    shift(id) { if (id && level !== id) { street?.dispose(); street = createShiftView(calm, id); level = id; warm(street.scene); } street?.clear(); }, // id of a level, null = closed
    shiftEvent(e) { street.event(e); },
    renderShift(s, dt) {
      dt = clamp(num(dt), 0, 0.1); renderer.info.reset(); street.update(s, dt, cam, W, H, lens, low > 0);
      if (post.able && low < 2) post.render(street.scene, cam, 0, 0.6); else renderer.render(street.scene, cam);
      calls = renderer.info.render.calls;
    },
    // options: turned = seen from behind team 1, so that this team also plays upwards. humans = who has a marker
    render(s, dt, { humans = [true, false] } = {}) {
      dt = clamp(num(dt), 0, 0.1); clock += dt; fx.begin(); renderer.info.reset();
      if (flight) flight.t = Math.min(flight.t + dt, calm ? INTRO.calm : INTRO.seconds);
      const map = stage.name === 'map', out = flight && (calm || flight.t < INTRO.inside);
      if (!flight) lens(FOV); else if (out) lens(WIDE);
      near(out ? 0.2 : 1); // the flight comes close to the buildings
      if (map || out) city.update(dt, cam, map ? null : calm ? STILL[flight.id] : flight.t, s);
      else if (stage.name) {
        if (stage.name === 'champion') { for (let i = PER_TEAM; i < PLAYERS; i++) figures[i].body.visible = false; place.update(dt, { calm, low: low > 0, state: Object.assign(quiet, s, { danger: null }) }); }
        stage.update(dt, figures, pose, place); stage.camera(cam, W, H, spots);
      } else if (s) {
        placePlayers(s, dt); placeBall(s, dt); if (!flight) placeMarks(s, humans); placeCamera(s, dt); if (flight) { placeFlight(); showLights(inside(flight.id, flight.t, way)); } place.update(dt, { calm, low: low > 0, state: s }); holo.update(s.item, clock, fx, calm, turned ? -1 : 1);
        spots.forEach((l, i) => { l.intensity = 0.65 + (of(s.rabatz, i) ? 0.9 : 0); });
      }
      fx.end(dt);
      const world = map || out ? city.scene : stage.name === 'gear' ? stage.studio : scene;
      if (map || out) city.reflect(renderer, cam, !map && low === 0 && !dry);
      if (post.able && low < 2) post.render(world, cam, calm || stage.name ? 0 : hurt, map ? 0.75 : out ? 0.8 : stage.name ? 0.4 : 1); else renderer.render(world, cam);
      calls = renderer.info.render.calls;
    },
    event(e) {
      place.event(e); if (stage.name) return;
      const hit = (v) => { if (!calm) shake = Math.max(shake, v); };
      const id = Number.isInteger(e.player) && e.player >= 0 && e.player < PLAYERS ? e.player : 0, f = figures[id], color = colorOf(id), neon = teams[e.team === 1 ? 1 : 0].color, x = num(e.x), z = num(e.z);
      if (e.type === 'slam') { bleed(f.x, f.z, 12); fx.stain(f.x + R(0.6), f.z + R(0.6), 0.25 + Math.random() * 0.25); fx.burst(10, f.x, 1.3, f.z, 7, ['#ffffff', color], 0.09, 0.4); fx.wave(f.x, f.z, 2.3, 0.35, '#ffffff', { alpha: 0.6, value: 0.25 }); fx.wave(f.x, f.z, 1.3, 0.16, '#ffffff', { y: 1.2, kind: DISC, from: 0.8 }); fx.plates(2, f.x, f.z, 0, 0, teams[teamOf(id)].plate, 3); hit(0.62); place.cheer(0.4); }
      if (e.type === 'smash') { bleed(x, z, 20); fx.stain(f.x, f.z, 0.5); fx.burst(16, x, num(e.y, 1), z, 9, ['#ffffff', '#ffab2e'], 0.1, 0.5); fx.wave(x, z, 3, 0.45, '#ffab2e', { value: 0.28 }); fx.wave(x, z, 2, 0.3, '#ffffff', { y: num(e.y, 1), value: 0.25 }); fx.wave(x, z, 1.8, 0.16, '#ffffff', { y: num(e.y, 1), kind: DISC, from: 1 }); fx.plates(3, x, z, 0, 0, teams[teamOf(id)].plate, 4); hit(0.85); hurt = 1; place.cheer(0.7); }
      if (e.type === 'ko') { // the clone comes apart
        const vx = num(e.vx), vz = num(e.vz), train = e.by === 'train', vent = e.by === 'vent'; bleed(x, z, 40, vx, vz); for (let i = 0; i < 6; i++) fx.stain(x + R(1.1), z + R(1.1), 0.35 + Math.random() * 0.55);
        fx.plates(train ? 14 : 10, x, z, vx, vz, teams[teamOf(id)].plate, train ? 9 : 5); fx.burst(16, x, 1.1, z, 8, vent ? EMBER : ['#ffffff', color, '#ffd27a'], 0.1, 0.6);
        fx.wave(x, z, 3.6, 0.5, color, { value: 0.4 }); fx.wave(x, z, 2.4, 0.2, vent ? '#ff8a2a' : '#ffffff', { y: 1.2, kind: DISC, from: 1 }); hit(train ? 1.2 : 1); hurt = 1; place.cheer(1.3);
      }
      if (e.type === 'printed') { f.ready = false; fx.wave(x, z, 1.4, 0.7, color, { value: 0.25 }); for (let i = 0; i < (calm ? 0 : 24); i++) fx.spark(x + Math.cos(i) * 0.6, i * 0.09, z + Math.sin(i) * 0.6, 0, 1.5, 0, 0.09, 0.7, color, 0); }
      if (e.type === 'shot') { const power = num(e.power); if (power > 0.6) { fx.wave(ballAt.x, ballAt.z, 1 + power, 0.28, '#ffffff', { y: ballAt.y, value: 0.25 }); fx.burst(8, ballAt.x, ballAt.y, ballAt.z, 6, ['#ffffff', color], 0.07, 0.3); hit(0.25 + power * 0.2); } }
      if (e.type === 'dash') { fx.wave(f.x, f.z, 1.2, 0.25, color, { alpha: 0.7, value: 0.3 }); }
      if (e.type === 'launch') { fx.wave(0, 0, 3.2, 0.5, '#ffffff', { value: 0.3 }); fx.burst(18, 0, 0.4, 0, 6, ['#ffffff', '#ffd27a'], 0.1, 0.5); if (!calm) for (let i = 0; i < 16; i++) fx.spark(R(0.4), 0.2, R(0.4), R(0.8), 5 + Math.random() * 6, R(0.8), 0.12, 0.6, '#ffffff', 8); hit(0.3); }
      if (e.type === 'bank') fx.wave(f.x, f.z, 1.9, 0.35, '#2ff5d8', { value: 0.3 });
      if (e.type === 'sling') { fx.wave(x, z, 2.4, 0.35, '#2ff5d8', { value: 0.35 }); fx.burst(14, x, 0.7, z, 6, ['#2ff5d8', '#ffffff'], 0.09, 0.4); hit(0.25); }
      if (e.type === 'catch' && !f.y) fx.wave(f.x, f.z, 1.15, 0.25, color, { alpha: 0.6, value: 0.2, from: 0.6 });
      if (e.type === 'bounce') fx.wave(x, z, 0.8, 0.25, '#ffffff', { alpha: 0.35, value: 0.3 });
      if (e.type === 'shock') { place.hit(x, z); fx.burst(26, x, 1, z, 6, ['#c9b5ff', '#8b5cff', '#ffffff'], 0.09, 0.5); for (let i = 0; i < 4; i++) fx.bolt(x + R(1.6), R(0.6) + 0.8, Math.abs(z) > FIELD.z - 2 ? Math.sign(z) * FIELD.z : z + R(1.6), f.x + R(0.2), 0.6 + i * 0.35, f.z + R(0.2), i % 2 ? '#ffffff' : '#b79bff', 0.4); hit(0.6); }
      if (e.type === 'wall') { place.hit(x, z); fx.burst(5, x, 0.8, z, 3, ['#8b5cff', '#ffffff'], 0.07, 0.35); }
      if (e.type === 'post') { place.hit(x, z); fx.burst(16, x, 1.2, z, 6, ['#ffd27a', '#ffffff'], 0.08, 0.4); fx.wave(x, z, 1.8, 0.3, '#ffd27a', { y: 1.2, value: 0.25 }); hit(0.45); }
      if (e.type === 'coil') { place.coil(e.coil); fx.burst(24, ballAt.x, 1.5, ballAt.z, 5, [neon, '#ffab2e', '#ffffff'], 0.1); fx.wave(ballAt.x, ballAt.z, 3, 0.5, '#ffab2e'); for (let i = 0; i < 3; i++) fx.bolt(ballAt.x, 2.7, Math.sign(ballAt.z) * (FIELD.z + 1.2), ballAt.x + R(2), 0.4, ballAt.z + R(1.5), '#ffd98a', 0.4); hit(0.3); place.cheer(0.5); }
      if (e.type === 'save' || e.type === 'block') { fx.burst(14, x, num(e.y, 1), z, 6, ['#ffffff', '#bfe9ff'], 0.09); fx.wave(x, z, 1.7, 0.3, '#bfe9ff', { y: num(e.y, 1), value: 0.25 }); hit(0.35); place.cheer(0.4); }
      if (e.type === 'item') power(e, x, z, neon, hit);
      if (e.type === 'quake') { fx.wave(x, z, 2, 0.45, '#ffb35c', { value: 0.55 }); fx.wave(x, z, 2.7, 0.6, '#ffffff', { alpha: 0.5, value: 0.12, wait: 0.06 }); fx.burst(18, x, 0.2, z, 5, ['#6d7390', '#4c5168', '#ffb35c'], 0.15, 0.5); hit(0.75); }
      if (e.type === 'spike') { fx.wave(x, z, 1.4, 0.25, '#ff3b30', { y: 1.2, value: 0.3 }); fx.burst(14, x, 1.2, z, 6, ['#ffffff', '#c3cbdc', '#ff3b30'], 0.08, 0.4); bleed(x, z, 6); hit(0.4); }
      if (e.type === 'scald') { fx.wave(x, z, 2.2, 0.5, '#ff7a2a', { value: 0.5 }); fx.wave(x, z, 2, 0.35, '#ffb347', { y: 1.4, kind: DISC }); if (!calm) for (let i = 0; i < 26; i++) fx.spark(x + R(0.7), 0.1, z + R(0.7), R(1.4), 6 + Math.random() * 7, R(1.4), 0.15, 0.8, EMBER[i % 3], 8); hit(0.5); place.cheer(0.4); }
      if (e.type === 'warn') hit(e.kind === 'train' ? 0.4 : 0.15);
      if (e.type === 'train') hit(0.7);
      if (e.type === 'rule') { const c = RULE[e.kind] || '#ffffff'; fx.wave(0, 0, 16, 1.3, c, { value: 0.14 }); fx.wave(0, 0, 11, 1.3, c, { value: 0.1, wait: 0.15, alpha: 0.6 }); }
      if (e.type === 'hot') { fx.burst(18, ballAt.x, ballAt.y, ballAt.z, 6, EMBER, 0.12, 0.6); fx.wave(ballAt.x, ballAt.z, 2, 0.35, '#ff5a1e'); hit(0.35); }
      if (e.type === 'rabatz') { place.cheer(1); hit(0.5); figures.forEach((q, i) => { if (teamOf(i) === e.team) { fx.burst(10, q.x, 1, q.z, 5, [neon, '#ffffff']); fx.wave(q.x, q.z, 2.4, 0.6, neon, { value: 0.4 }); } }); }
      if (e.type === 'goal') {
        place.cheer(1.6); hit(0.9); if (!calm) punch = 1; const side = e.team === 0 ? 1 : -1, gx = side * (FIELD.x - 1);
        for (const [to, wait] of [[5, 0], [8, 0.15], [11, 0.3]]) fx.wave(gx, 0, to, 0.9, wait === 0.15 ? '#ffffff' : neon, { value: 0.16, wait }); fx.wave(gx, 0, 4.5, 0.5, neon, { y: 1.5, kind: DISC, from: 2 });
        for (let i = 0; i < (calm ? 0 : fx.low ? 50 : 110); i++) fx.spark(gx + R(1.5), 1.5 + Math.random() * 2, R(3), R(6) - side * 3, 3 + Math.random() * 8, R(6), 0.17, 2.2, [neon, '#ffffff', neon, '#ffab2e'][i % 4], 6);
      }
      if (e.type === 'end' && !calm && (e.winner === 0 || e.winner === 1)) figures.forEach((q, i) => { if (teamOf(i) === e.winner) for (let k = 0; k < 14; k++) fx.spark(q.x + R(1), 3 + Math.random() * 3, q.z + R(1), R(2), 2, R(2), 0.14, 2.6, [colorOf(i), '#ffffff', '#ffab2e'][k % 3], 1.2); });
    },
    // arena: id. teams: the pair of matchTeams(). gear: [gear, gear]. Builds only what is different from before.
    setArena({ arena, teams: pair, gear = [null, null] }) {
      const id = arenaOf(arena).id, place1 = JSON.stringify([id, ...pair.map((t) => [t.id, t.color])]); // black chrome does not change the place
      teams = pair;
      if (built !== place1) {
        built = place1; place?.dispose(); place = createPlace(scene, teams, arenaOf(id));
        const T = LOOKS[id].theme;
        scene.background = linear(T.back); scene.fog.color.copy(linear(T.fog[0])); scene.fog.near = T.fog[1]; scene.fog.far = T.fog[2];
        sky.color.set(T.hemi[0]); sky.groundColor.set(T.hemi[1]); sky.intensity = T.hemi[2]; sun.color.set(T.sun[0]); sun.intensity = T.sun[1];
      }
      const news = dress(gear), fill = warmed !== built; warmed = built;
      spots.forEach((l, i) => l.color.set(teams[i].color)); fx.clear(); shake = hurt = punch = 0;
      if (stage.name) { stage.set(stage.name, teams[0].color); seat(); if (news[0]) stage.changed(); }
      if (fill) warm(scene);
    },
    // null = the match, 'gear' = one own clone from close up, 'champion' = the own crew with its prize
    stage(name) {
      const next = ['gear', 'champion', 'map'].includes(name) ? name : null; if (next === stage.name) return;
      stage.set(next, teams ? teams[0].color : '#ffffff'); seat(); fx.clear(); shake = hurt = punch = 0;
      if (!next) { cam.clearViewOffset(); for (const f of figures) f.body.visible = true; }
    },
    // The map of the tour for the stage 'map', see city.js. spots: where the markers of the ui stand, in CSS pixels
    map(o) { town(o); },
    get spots() { return city ? city.spots : []; },
    // The flight before a match, null ends it. o: what map() takes. chosen is the arena
    fly(o) { flight = null; city?.reflect(renderer, cam, false); if (o) { town({ ...o, jump: true }); flight = { id: o.chosen, t: 0 }; } else for (const f of figures) f.ready = false; },
    dry() { dry = true; }, // no reflection in the streets any more: this phone is too slow for it
    get flight() { return flight && { t: flight.t, done: flight.t >= (calm ? INTRO.calm : INTRO.seconds) }; },
    get shaders() { return renderer.info.programs.length; }, // must not grow during a match
    get memory() { return { ...renderer.info.memory }; },
    get calls() { return calls; }, // of the whole last picture, with shadows and glow
    get triangles() { return renderer.info.render.triangles; },
    setCamera(o) { turned = !!o.turned; const w = turned ? -1 : 1; sun.position.set(-6 * w, 28, 12 * w); for (const f of figures) f.ready = false; look.set(0, 0, 0); ahead = 0; },
    resize(w, h) { W = w; H = h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low > 1 ? 1.25 : 2)); renderer.setSize(w, h, false); if (low > 1) post.free(); else { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); post.resize(v.x, v.y); } cam.aspect = w / h; cam.updateProjectionMatrix(); city?.resize(w, h); },
    // Makes the picture cheaper. First the shadows and the extras go, then the glow and the fine picture. true = there is one more step
    lower() {
      if (low < 2) low++;
      if (!fx.low) for (const l of [sun, stage.key]) noShadow(l);
      fx.low = true;
      if (low > 1) view.resize(W, H);
      return low < 2;
    },
  };

  function power(e, x, z, neon, hit) {
    const color = tintOf(e.kind); fx.burst(20, x, 1.2, z, 5, [color, '#ffffff'], 0.1); fx.wave(x, z, 2.4, 0.4, color); fx.wave(x, z, 2, 0.25, color, { y: 1.3, kind: DISC, from: 1 });
    const crew = figures.filter((q, i) => teamOf(i) === (e.team === 1 ? 1 : 0) && i % PER_TEAM && q.body.visible && q.body.position.y > -5);
    if (e.kind === 'wave') { // the ring is as large as its effect
      fx.wave(x, z, 6, 0.55, '#38e8ff', { value: 0.4, alpha: 0.8 }); fx.wave(x, z, 6, 0.75, '#ffffff', { value: 0.1, wait: 0.05 }); fx.wave(x, z, 4.5, 0.6, '#38e8ff', { value: 0.2, wait: 0.14 }); fx.wave(x, z, 3.5, 0.25, '#bff6ff', { y: 1, kind: DISC, from: 1.5 });
      if (!calm) for (let i = 0; i < 34; i++) { const a = i * 0.1848; fx.spark(x + Math.cos(a), 0.3, z + Math.sin(a), Math.cos(a) * 13, 1.5, Math.sin(a) * 13, 0.12, 0.45, i % 3 ? '#38e8ff' : '#ffffff', 5); } hit(1); place.cheer(0.8);
    }
    if (e.kind === 'weld') for (const q of crew) { fx.bolt(x, 1.4, z, q.x, 1.2, q.z, '#fff2a0', 0.45); fx.bolt(q.x + R(0.5), 2.6, q.z + R(0.5), q.x, 0.3, q.z, '#ffffff', 0.5); fx.wave(q.x, q.z, 1.3, 0.5, '#fff2a0', { from: 1.2, value: 0.3 }); fx.wave(q.x, q.z, 1.1, 0.35, '#ffffff', { y: 1.3, kind: DISC }); if (!calm) for (let i = 0; i < 12; i++) fx.spark(q.x + R(0.3), 1.6, q.z + R(0.3), R(3), 1 + Math.random() * 3, R(3), 0.08, 0.7, WELD[i % 3], 12); }
    if (e.kind === 'magnet') { fx.wave(x, z, 5, 0.6, '#ff3a58', { value: 0.2 }); fx.wave(x, z, 5, 0.6, '#3f7dff', { value: 0.2, wait: 0.12 }); }
    if (e.kind === 'over') for (const q of crew) fx.wave(q.x, q.z, 1.5, 0.5, '#ff9a1f');
    if (e.kind === 'jam') { const k = figures[e.team === 1 ? 0 : PER_TEAM]; fx.bolt(x, 1.4, z, k.x, 1.4, k.z, '#ff5cc8', 0.5); fx.wave(k.x, k.z, 2.6, 0.6, '#ff5cc8'); }
    if (e.kind === 'oil') figures.forEach((q, i) => { if (teamOf(i) !== e.team && i % PER_TEAM) fx.wave(q.x, q.z, 1.4, 0.5, '#8b5cff'); });
    if (e.kind === 'stim') for (const q of crew) fx.wave(q.x, q.z, 1.5, 0.5, '#4dffb0');
    if (e.kind === 'wreck') hit(0.4);
    fx.wave(x, z, 1.5, 0.35, neon, { value: 0.2, wait: 0.1 });
  }
  return view;
}
