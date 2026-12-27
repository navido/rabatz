// 3D view. Reads the state of the match, never changes it. See docs/architecture.md.
import * as THREE from 'three';
import { FIELD, HOT, PER_TEAM, PLAYERS } from '../shared/constants.js';
import { Builder, canvasTexture, clamp, glow, glowing, linear, num } from './geo.js';
import { B, HAND, makeFigure, makeSuitTexture } from './figure.js';
import { animate, newMotion } from './anim.js';
import { createPlace } from './place.js';
import { createPost } from './post.js';
import { LOOKS } from './arenas/index.js';
import { arenaOf } from '../shared/arenas.js';

const BIG = 1.22; // the players are larger than life, so they are easy to see on a phone
const BALL = 0.31, FOV = 34, BITS = 380, STAINS = 46;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(), C = new THREE.Color();

const BLOOD = ['#c0101c', '#7d0810', '#e8252f'];

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#000', 40, 95);
  const sky = new THREE.HemisphereLight(); scene.add(sky);
  const sun = new THREE.DirectionalLight('#e6ecff', 1.25); // the lamps on the masts
  sun.position.set(-6, 28, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024); sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 18, bottom: -18, near: 2, far: 60 }); scene.add(sun);
  const post = createPost(renderer), spots = [0, 1].map((i) => { const l = new THREE.PointLight('#fff', 1.1, 22, 1.6); l.position.set(i ? FIELD.x - 1 : 1 - FIELD.x, 3.2, 0); scene.add(l); return l; });
  let teams = null, place = null, figures = [], suits = null, worn = '', built = ''; // set by setArena
  const cam = new THREE.PerspectiveCamera(FOV, 2, 1, 140);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const colorOf = (id) => teams[id < PER_TEAM ? 0 : 1].color;
  function dress(gear) {
    for (const f of figures) { scene.remove(f.body); f.mesh.geometry.dispose(); f.mesh.skeleton.dispose(); }
    suits?.map.dispose(); suits?.dispose();
    const kits = Array.from({ length: PLAYERS }, (_, id) => { const side = id < PER_TEAM ? 0 : 1, t = teams[side], p = t.players[id % PER_TEAM], keeper = id % PER_TEAM === 0; return { suit: t.suit, plate: t.plate, neon: keeper ? t.keeper : t.color, skin: p.skin, crest: p.crest, nr: p.nr, keeper, cell: id, gear: gear[side], look: t.look }; });
    suits = glowing(new THREE.MeshPhongMaterial({ vertexColors: true, map: makeSuitTexture(kits), skinning: true, shininess: 55, specular: 0x55597a }));
    figures = kits.map((kit) => {
      const f = makeFigure(kit, suits), body = new THREE.Group();
      f.mesh.scale.multiplyScalar(BIG); body.add(f.mesh); scene.add(body);
      return { ...f, body, motion: newMotion(), x: 0, y: 0, z: 0, face: 0, vx: 0, vz: 0, fall: 0, ready: false };
    });
  }

  // the ball: a steel shell with a glowing seam
  const seam = canvasTexture(256, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= 64; i++) g.lineTo(i * 4, 64 + Math.sin(i * Math.PI / 8) * 34); g.stroke(); });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhongMaterial({ color: '#c9d2e6', emissiveMap: seam, emissive: '#ffffff', shininess: 90, specular: 0xaaaaaa }));
  ball.castShadow = true; scene.add(ball);
  const ghosts = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: linear('#fff0b0'), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }), 9);
  ghosts.frustumCulled = false; scene.add(ghosts);
  const path = [], ballAt = new THREE.Vector3(0, 1, 0), lastBall = new THREE.Vector3(0, 1, 0);
  let ballSize = BALL;

  // whom a person controls: ring on the floor, arrow above the head, bar for the power
  const marks = [0, 1].map(() => {
    const color = new THREE.MeshBasicMaterial({ color: '#fff' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.95, 4), white), inner = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 4), color);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.45, 4), color), bar = new THREE.Group();
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.32), new THREE.MeshBasicMaterial({ color: '#1b2350', depthTest: false })), fill = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.2), new THREE.MeshBasicMaterial({ color: '#ffcb3d', depthTest: false }));
    back.renderOrder = 8; fill.renderOrder = 9; bar.add(back, fill);
    ring.rotation.x = inner.rotation.x = -Math.PI / 2; ring.position.y = 0.03; inner.position.y = 0.035; arrow.rotation.x = Math.PI;
    const g = new THREE.Group(); g.add(ring, inner, arrow, bar); scene.add(g);
    return { g, arrow, bar, fill, color };
  });

  // armour of every runner, below the feet
  const lives = Array.from({ length: PLAYERS }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.13), new THREE.MeshBasicMaterial()), back = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.22), new THREE.MeshBasicMaterial({ color: '#05050c' })); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); back.rotation.copy(m.rotation); scene.add(back, m); return { m, back }; });

  // blood stays on the roof until the rain has taken it
  const stains = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: linear('#6e0610'), shininess: 120, specular: 0x885566, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), STAINS), pools = Array.from({ length: STAINS }, () => ({ size: 0, t: 0, x: 0, z: 0, a: 0 }));
  stains.frustumCulled = false; stains.receiveShadow = true; scene.add(stains); let nextStain = 0;
  const stain = (x, z, size) => { if (Math.abs(x) < FIELD.x - 0.3 && Math.abs(z) < FIELD.z - 0.3) pools[nextStain++ % STAINS] = { x, z, size, t: 0, a: Math.random() * 3 }; };

  // the prize in a hologram
  const bubble = new THREE.Group(), shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: linear('#ffab2e'), wireframe: true }));
  const prize = (fn) => { const b = new Builder(); fn(b); const m = new THREE.Mesh(b.build(), glowing(new THREE.MeshPhongMaterial({ vertexColors: true }))); bubble.add(m); return m; };
  const prizes = {
    stim: prize((b) => { b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 8), { color: glow('#4dffb0', 1.3) }); b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), { color: '#ffffff', at: [0, -0.45, 0] }); b.box(0.42, 0.07, 0.42, { color: '#dfe6ff', at: [0, 0.36, 0] }); }), // a syringe
    wreck: prize((b) => { b.ball(0.38, { color: '#59617a' }, 12, 9); for (let i = 0; i < 12; i++) { const y = 1 - (i + 0.5) / 6, a = i * 2.4, q = Math.sqrt(1 - y * y); b.ball(0.1, { color: glow('#ff4a2e', 1.4), at: [Math.cos(a) * q * 0.42, y * 0.42, Math.sin(a) * q * 0.42] }, 6, 5); } }), // a mace
    oil: prize((b) => { b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 10), { color: '#23283a' }); for (const y of [-0.2, 0.2]) b.add(new THREE.CylinderGeometry(0.315, 0.315, 0.06, 10), { color: glow('#8b5cff', 1.3), at: [0, y, 0] }); }), // a barrel
  };
  bubble.add(shell); bubble.visible = false; scene.add(bubble);

  // stars, dust and confetti share one pool
  const bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), BITS), pool = Array.from({ length: BITS }, () => ({ life: 0 }));
  for (let i = 0; i < BITS; i++) { bits.setColorAt(i, C.set('#fff')); bits.setMatrixAt(i, M.makeScale(0, 0, 0)); }
  bits.frustumCulled = false; scene.add(bits);
  let cursor = 0, recolor = false;
  function spark(x, y, z, vx, vy, vz, size, life, color, fall = 9) {
    const i = cursor++ % BITS; Object.assign(pool[i], { x, y, z, vx, vy, vz, size, life, full: life, fall, spin: Math.random() * 6 });
    bits.setColorAt(i, linear(color)); recolor = true;
  }
  const R = (v) => (Math.random() - 0.5) * 2 * v;
  const burst = (n, x, y, z, speed, colors, size = 0.13, life = 0.7) => { for (let i = 0; i < n; i++) spark(x, y, z, R(speed), Math.random() * speed, R(speed), size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.6), colors[i % colors.length]); };

  const bleed = (x, z, n, vx = 0, vz = 0) => { if (calm) { stain(x, z, 0.5); return; } for (let i = 0; i < n; i++) spark(x, 1.2, z, R(4) + vx * 0.4, 1.5 + Math.random() * 4.5, R(4) + vz * 0.4, 0.1 + Math.random() * 0.1, 0.9, BLOOD[i % 3], 14); };
  const ctx = { hasBall: false, defending: false, side: 0, vx: 0, vz: 0, face: 0, seven: false, sitting: false, keeper: false, asks: false, look: 0, lookUp: 0, sees: 0, goals: 0, star: false, joy: 0, tense: false };
  const look = new THREE.Vector3(); // where the camera looks
  let W = 1, H = 1, turned = false, shake = 0, hurt = 0, clock = 0, low = false;

  function placePlayers(s, dt) {
    s.players.forEach((p, i) => {
      const f = figures[i], jump = !f.ready || Math.hypot(p.x - f.x, p.z - f.z) > 3, k = jump ? 1 : 1 - Math.exp(-dt * 26), ox = f.x, oz = f.z;
      f.x += (p.x - f.x) * k; f.z += (p.z - f.z) * k; f.y += (p.y - f.y) * (jump ? 1 : 1 - Math.exp(-dt * 40));
      const turn = Math.atan2(Math.sin(p.face - f.face), Math.cos(p.face - f.face)); f.face += jump ? turn : turn * (1 - Math.exp(-dt * 16));
      if (jump) { f.vx = f.vz = 0; f.ready = true; f.motion.fresh = true; } else if (dt > 0) { const q = 1 - Math.exp(-dt * 14); f.vx += ((f.x - ox) / dt - f.vx) * q; f.vz += ((f.z - oz) / dt - f.vz) * q; }
      const lies = p.down > 0 && !p.ko; f.body.visible = !p.ko && !(p.safe > 0 && !lies && Math.sin(clock * 30) > 0.55 && !calm);
      const L = lives[i], shown = !p.ko && !p.keeper && s.phase !== 'end'; L.m.visible = L.back.visible = shown; if (shown) { const k = clamp(p.hp / 100, 0.02, 1); const back = turned ? 1.05 : -1.05; L.back.position.set(f.x + back, 0.05, f.z); L.m.position.set(f.x + back, 0.06, f.z - (1 - k) * 0.55 * (turned ? -1 : 1)); L.m.scale.x = k; }
      if (p.ko) { f.ready = false; f.body.position.set(0, -50, 0); return; }
      f.fall += ((lies ? clamp(p.down / 0.3, 0, 1) : 0) - f.fall) * (1 - Math.exp(-dt * 16));
      const b = s.ball, bx = b.x - f.x, bz = b.z - f.z, away = Math.atan2(bx, bz) - f.face;
      Object.assign(ctx, {
        hasBall: b.owner === i, keeper: p.keeper, defending: s.phase === 'play' && b.team !== null && b.team !== p.team, star: s.phase === 'goal', joy: p.anim === 'cheer' ? 1 : p.anim === 'sad' ? -1 : 0, goals: s.score[0] + s.score[1],
        side: Math.sign(p.side || 0) * -Math.sign(Math.sin(f.face) || 1) || 0, look: Math.atan2(Math.sin(away), Math.cos(away)), lookUp: Math.atan2(b.y - f.y - 1.6, Math.max(0.5, Math.hypot(bx, bz))), sees: lies ? 0 : 1, vx: lies ? 0 : f.vx / BIG, vz: lies ? 0 : f.vz / BIG, face: f.face,
      });
      if (p.anim === 'save') f.motion.saveHigh = clamp(b.y / 2, 0, 1);
      if (p.anim === 'dribble') f.motion.dribble = (f.motion.dribble + dt * 2.3) % 1;
      animate(f, f.motion, { ...p, team: 0, y: f.y, speed: Math.hypot(f.vx, f.vz) / BIG }, ctx, dt);
      if (f.fall > 0.02) { // flat on the back, the legs kick in the air
        const t = p.animT * 14;
        f.bones[B.legR].rotation.x += (-1.1 + Math.sin(t) * 0.35) * f.fall; f.bones[B.legL].rotation.x += (-1.1 - Math.sin(t) * 0.35) * f.fall;
      }
      f.body.position.set(f.x, f.y + f.fall * (0.22 + Math.abs(Math.sin(p.animT * 7)) * 0.35 * clamp(p.down, 0, 1)), f.z);
      f.body.rotation.set(0, f.face, 0); f.mesh.rotation.x = -1.4 * f.fall;
      f.body.updateMatrixWorld(true);
      if (calm || dt <= 0) return;
      if (lies && Math.random() < dt * 14) spark(f.x + R(0.5), 0.4, f.z + R(0.5), R(2), 2.5, R(2), 0.07, 0.35, '#ffd27a', 9);
      if (s.rabatz[p.team] > 0 && Math.random() < dt * 16) spark(f.x + R(0.4), 0.2 + Math.random(), f.z + R(0.4), R(0.6), 2.5, R(0.6), 0.14, 0.5, Math.random() < 0.5 ? '#ffffff' : colorOf(i), 0);
      if (s.stim[p.team] > 0 && Math.random() < dt * 9) spark(f.x, 0.15, f.z, R(0.5), 0.7, R(0.5), 0.1, 0.4, '#4dffb0', 0);
      if (s.oil[p.team] > 0 && Math.random() < dt * 9) spark(f.x + R(0.3), 0.1, f.z + R(0.3), R(0.4), 1, R(0.4), 0.12, 0.5, '#1a1030', 0);
    });
  }

  function placeBall(s, dt) {
    const b = s.ball, f = b.owner === null ? null : figures[b.owner], want = P;
    ballSize += ((s.wreck > 0 ? 0.55 : BALL) - ballSize) * (1 - Math.exp(-dt * 10));
    if (f) {
      f.bones[B.foreR].localToWorld(want.copy(HAND));
      if (s.players[b.owner].anim === 'dribble') { const u = Math.abs(2 * f.motion.dribble - 1), a = Math.sin(f.face), c = Math.cos(f.face), top = Math.max(0.8, want.y); want.set(f.x + a * 0.6 - c * 0.45, ballSize + (top - ballSize) * u ** 0.75, f.z + c * 0.6 + a * 0.45); }
    } else want.set(b.x, Math.max(ballSize, b.y), b.z);
    const jump = want.distanceTo(ballAt) > 3.5; ballAt.lerp(want, jump || dt <= 0 ? 1 : 1 - Math.exp(-dt * 45));
    ball.position.copy(ballAt); ball.scale.setScalar(ballSize);
    ball.rotation.x += (ballAt.z - lastBall.z) / ballSize; ball.rotation.z -= (ballAt.x - lastBall.x) / ballSize;
    const heat = f && !s.players[b.owner].keeper ? clamp((s.players[b.owner].hold - HOT * 0.45) / (HOT * 0.55), 0, 1) : 0;
    const own = b.team === null ? C.set('#ffffff') : C.copy(linear(teams[b.team].color)); ball.material.emissive.copy(own).multiplyScalar(1.4 * (1 - heat)).add(C.setRGB(heat * (1.5 + 0.5 * Math.sin(clock * 16)), heat * 0.15, 0)); ball.material.color.set(s.wreck > 0 ? '#ff5a3a' : '#c9d2e6');
    ghosts.material.color.copy(linear(b.team === null ? '#ffffff' : teams[b.team].color));
    if (heat > 0.3 && !calm && Math.random() < dt * 30) spark(ballAt.x, ballAt.y + 0.2, ballAt.z, R(0.4), 1.6, R(0.4), 0.12, 0.45, '#ff8a2a', -1);
    const quick = !f && Math.hypot(b.vx, b.vz) > 11;
    if (dt > 0) { path.unshift(ballAt.clone()); path.length = Math.min(path.length, 10); if (jump) path.length = 1; }
    for (let i = 0; i < 9; i++) { const q = path[i + 1], k = quick && q ? ballSize * (1 - (i + 1) / 11) : 0; ghosts.setMatrixAt(i, M.compose(q || ballAt, Q.identity(), S.set(k, k, k))); }
    ghosts.instanceMatrix.needsUpdate = true; lastBall.copy(ballAt);
  }

  // The camera stands behind the own team: up on the screen is the way to the other goal.
  function placeCamera(s, dt) {
    const aspect = W / H, way = turned ? -1 : 1, seen = aspect < 0.8 ? 14.5 : Math.min(34, 21 * aspect), d = seen / 2 / (Math.tan(FOV * Math.PI / 360) * aspect);
    const free = Math.max(0, FIELD.z + 1.6 - seen / 2), k = dt > 0 ? 1 - Math.exp(-dt * 4) : 1, high = 0.83, back = Math.sqrt(1 - high * high);
    // looks a little ahead of the ball, but never far behind the goals
    look.x += (clamp(ballAt.x + way * 2, 9 - FIELD.x, FIELD.x - 9) - look.x) * k; look.z += (clamp(ballAt.z * 0.85, -free, free) - look.z) * k;
    shake = Math.max(0, shake - dt * 2.4); hurt = Math.max(0, hurt - dt * 2.5);
    const e = shake * shake * 0.4;
    cam.position.set(look.x - way * d * back + Math.sin(clock * 71) * e, d * high, look.z + Math.cos(clock * 83) * e); cam.lookAt(look.x, 0.4, look.z);
  }

  const view = {
    calm,
    // options: turned = seen from behind team 1, so that this team also plays upwards. humans = who has a marker
    render(s, dt, { humans = [true, false] } = {}) {
      dt = clamp(num(dt), 0, 0.1); clock += dt;
      placePlayers(s, dt); placeBall(s, dt); placeCamera(s, dt); place.update(dt, { calm, low, state: s });
      marks.forEach((m, team) => {
        const f = figures[s.controlled[team]], on = humans[team] && s.phase !== 'end' && s.phase !== 'goal';
        m.g.visible = on; if (!on) return;
        m.g.position.set(f.x, 0, f.z); m.arrow.position.y = f.y + 2.75 + Math.sin(clock * 6) * 0.1; m.arrow.rotation.y = clock * 2;
        m.bar.visible = s.charge[team] > 0.02; m.bar.position.set(0, f.y + 3.3, 0); m.bar.quaternion.copy(cam.quaternion);
        m.arrow.visible = !m.bar.visible;
        const c = clamp(s.charge[team], 0.01, 1); m.fill.scale.x = c; m.fill.position.x = -0.78 * (1 - c); m.fill.material.color.set(c > 0.95 ? '#ff5a4a' : '#ffcb3d');
      });
      bubble.visible = !!s.item;
      if (s.item) { const k = Math.min(1, s.item.t * 3); bubble.position.set(s.item.x, 1.05 + Math.sin(clock * 3) * 0.12, s.item.z); bubble.scale.setScalar(k); for (const [n, m] of Object.entries(prizes)) { m.visible = n === s.item.kind; m.rotation.y = clock * 1.6; } }
      for (let i = 0; i < BITS; i++) {
        const q = pool[i]; if (q.life <= 0) continue;
        q.life -= dt; q.vy -= q.fall * dt; q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += q.vz * dt;
        const k = q.life > 0 ? q.size * Math.min(1, q.life / q.full * 2) : 0;
        bits.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.spin + clock * 5, q.spin, clock * 4)), S.set(k, k * 1.4, k * 0.5)));
      }
      bits.instanceMatrix.needsUpdate = true; if (recolor) { bits.instanceColor.needsUpdate = true; recolor = false; }
      for (let i = 0; i < STAINS; i++) { const q = pools[i]; q.t += dt; const k = q.size * Math.min(1, 0.3 + q.t * 2.5) * clamp((30 - q.t) / 8, 0, 1); stains.setMatrixAt(i, M.compose(P.set(q.x, 0.012 + i * 0.0002, q.z), Q.setFromAxisAngle(UP, q.a), S.set(k, 1, k * 0.72))); }
      stains.instanceMatrix.needsUpdate = true;
      spots.forEach((l, i) => { l.intensity = 1.1 + (s.rabatz[i] > 0 ? 0.9 : 0); });
      if (post.able && !low) post.render(scene, cam, calm ? 0 : hurt); else renderer.render(scene, cam);
    },
    event(e) {
      place.event(e);
      const hit = (v) => { if (!calm) shake = Math.max(shake, v); };
      const f = figures[Number.isInteger(e.player) && e.player >= 0 && e.player < PLAYERS ? e.player : 0], neon = teams[e.team === 1 ? 1 : 0].color;
      if (e.type === 'slam') { bleed(f.x, f.z, 12); stain(f.x + R(0.6), f.z + R(0.6), 0.25 + Math.random() * 0.25); burst(8, f.x, 1.3, f.z, 6, ['#ffffff', colorOf(e.player)], 0.09, 0.4); hit(0.6); place.cheer(0.4); }
      if (e.type === 'smash') { bleed(num(e.x), num(e.z), 20); stain(f.x, f.z, 0.5); burst(10, num(e.x), num(e.y, 1), num(e.z), 7, ['#ffffff', '#ffab2e'], 0.1, 0.5); hit(0.8); hurt = 1; place.cheer(0.7); }
      if (e.type === 'ko') { // the clone comes apart
        const x = num(e.x), z = num(e.z), vx = num(e.vx), vz = num(e.vz); bleed(x, z, 46, vx, vz); for (let i = 0; i < 6; i++) stain(x + R(1.1), z + R(1.1), 0.35 + Math.random() * 0.55);
        if (!calm) for (let i = 0; i < 22; i++) spark(x + R(0.3), 0.5 + Math.random() * 1.1, z + R(0.3), R(5) + vx * 0.5, 3 + Math.random() * 6, R(5) + vz * 0.5, 0.16 + Math.random() * 0.14, 2.4, i % 4 ? '#5a6280' : colorOf(e.player), 12);
        hit(1); hurt = 1; place.cheer(1.3);
      }
      if (e.type === 'printed') { f.ready = false; for (let i = 0; i < 24; i++) spark(num(e.x) + Math.cos(i) * 0.6, i * 0.09, num(e.z) + Math.sin(i) * 0.6, 0, 1.5, 0, 0.09, 0.7, colorOf(e.player), 0); }
      if (e.type === 'shock') { place.hit(num(e.x), num(e.z)); burst(26, num(e.x), 1, num(e.z), 6, ['#c9b5ff', '#8b5cff', '#ffffff'], 0.09, 0.5); hit(0.6); }
      if (e.type === 'wall') { place.hit(num(e.x), num(e.z)); burst(5, num(e.x), 0.8, num(e.z), 3, ['#8b5cff', '#ffffff'], 0.07, 0.35); }
      if (e.type === 'post') { place.hit(num(e.x), num(e.z)); burst(12, num(e.x), 1.2, num(e.z), 5, ['#ffd27a'], 0.08, 0.4); hit(0.4); }
      if (e.type === 'coil') { place.coil(e.coil); burst(24, ballAt.x, 1.5, ballAt.z, 5, [neon, '#ffab2e', '#ffffff'], 0.1); hit(0.3); place.cheer(0.5); }
      if (e.type === 'save' || e.type === 'block') { burst(12, num(e.x), num(e.y), num(e.z), 5, ['#ffffff', '#bfe9ff'], 0.09); hit(0.35); place.cheer(0.4); }
      if (e.type === 'item') burst(18, num(e.x), 1.1, num(e.z), 4, ['#ffab2e', '#ffffff'], 0.1);
      if (e.type === 'rabatz') { place.cheer(1); figures.forEach((q, i) => { if ((i < PER_TEAM ? 0 : 1) === e.team) burst(12, q.x, 1, q.z, 5, [neon, '#ffffff']); }); }
      if (e.type === 'goal') { place.cheer(1.6); hit(0.8); const x = (e.team === 0 ? 1 : -1) * (FIELD.x - 1); for (let i = 0; i < (calm ? 0 : 90); i++) spark(x + R(1.5), 1.5 + Math.random() * 2, R(3), R(6) - Math.sign(x) * 3, 3 + Math.random() * 7, R(6), 0.17, 2.2, [neon, '#ffffff', neon, '#ffab2e'][i % 4], 6); }
    },
    // arena: id. teams: the pair of matchTeams(). gear: [gear, gear]. Builds only what is different from before.
    setArena({ arena, teams: pair, gear = [null, null] }) {
      const id = arenaOf(arena).id, place1 = JSON.stringify([id, pair]), worn1 = JSON.stringify([pair, gear]);
      teams = pair;
      if (built !== place1) {
        built = place1; place?.dispose(); place = createPlace(scene, teams, arenaOf(id));
        const T = LOOKS[id].theme;
        scene.background = linear(T.back); scene.fog.color.copy(linear(T.fog[0])); scene.fog.near = T.fog[1]; scene.fog.far = T.fog[2];
        sky.color.set(T.hemi[0]); sky.groundColor.set(T.hemi[1]); sky.intensity = T.hemi[2]; sun.color.set(T.sun[0]); sun.intensity = T.sun[1];
      }
      if (worn !== worn1) { worn = worn1; dress(gear); }
      spots.forEach((l, i) => l.color.set(teams[i].color)); marks.forEach((m, i) => m.color.color.copy(linear(teams[i].color))); lives.forEach((l, i) => l.m.material.color.copy(linear(colorOf(i))));
      for (const q of pools) q.size = 0; for (const q of pool) q.life = Math.min(q.life, 0.001);
    },
    get memory() { return { ...renderer.info.memory }; },
    setCamera(o) { turned = !!o.turned; for (const f of figures) f.ready = false; look.set(0, 0, 0); },
    resize(w, h) { W = w; H = h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2)); renderer.setSize(w, h, false); if (low) post.free(); else { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); post.resize(v.x, v.y); } cam.aspect = w / h; cam.updateProjectionMatrix(); },
    lower() { low = true; renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); view.resize(W, H); },
    get calls() { return renderer.info.render.calls; },
  };
  return view;
}
