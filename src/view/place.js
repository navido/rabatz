// The place: a court on the roof of a tower at night. Electric walls, coils, a crowd with glowing visors, a city in the rain.
import * as THREE from 'three';
import { AREA, COILS, FAR, FIELD, GOAL } from '../shared/constants.js';
import { Builder, canvasTexture, glow, glowing, linear } from './geo.js';

const VIOLET = '#8b5cff', AMBER = '#ffab2e', ICE = '#bfe9ff';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const PX = 56;
const dice = (seed) => { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; };

// Two pictures of the floor: wet concrete, and the lines that shine.
function floorPictures(teams) {
  const W = FIELD.x * 2 * PX, H = FIELD.z * 2 * PX, X = (x) => (x + FIELD.x) * PX, Z = (z) => (z + FIELD.z) * PX, r = dice(77);
  const base = canvasTexture(W, H, (g) => {
    g.fillStyle = '#262a3b'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,10,.13)' : 'rgba(150,160,210,.05)'; const s = 10 + r() * 90; g.beginPath(); g.ellipse(r() * W, r() * H, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 5; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * W / 6, 0); g.lineTo(i * W / 6, H); g.stroke(); } for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke(); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.7)'; for (let i = 0; i < 26; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); }
    g.save(); g.translate(X(0), Z(0)); g.rotate(Math.PI / 2 - 0.05); g.font = `900 ${PX * 4.2}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.13)'; g.fillText('RABATZ', 0, 0); g.restore(); // old paint
  });
  const lines = canvasTexture(W, H, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // triangles instead of squares: the net of the power grid below the roof
    const a = PX * 2, h = a * 0.866; g.strokeStyle = '#3a2c9c'; g.lineWidth = 3.5;
    for (let y = -h; y < H + h; y += h) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let x = -H; x < W + H; x += a) for (const d of [1, -1]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + d * H / 1.732, H); g.stroke(); }
    const neon = (c, w, draw) => { for (const [k, o] of [[4, 0.12], [2, 0.3], [1, 1]]) { g.strokeStyle = c; g.globalAlpha = o; g.lineWidth = w * k; draw(); g.stroke(); } g.globalAlpha = 1; };
    for (const s of [-1, 1]) {
      const c = teams[s < 0 ? 0 : 1].color, from = s < 0 ? -Math.PI / 2 : Math.PI / 2, arc = (rad) => () => { g.beginPath(); g.arc(X(s * FIELD.x), Z(0), rad * PX, from, from + Math.PI); };
      g.fillStyle = c; g.globalAlpha = 0.1; arc(AREA)(); g.fill(); g.globalAlpha = 1;
      g.save(); arc(AREA)(); g.clip(); g.strokeStyle = c; g.globalAlpha = 0.22; g.lineWidth = 9; for (let k = -20; k < 34; k++) { g.beginPath(); g.moveTo(X(s * FIELD.x) + (k - 14) * 48, Z(-7)); g.lineTo(X(s * FIELD.x) + k * 48, Z(7)); g.stroke(); } g.restore(); g.globalAlpha = 1;
      neon(c, 7, arc(AREA)); g.setLineDash([46, 34]); neon(AMBER, 5, arc(FAR)); g.setLineDash([]);
    }
    neon(VIOLET, 6, () => { g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), H); });
    neon(VIOLET, 6, () => { g.beginPath(); for (let i = 0; i <= 3; i++) g.lineTo(X(0) + Math.sin(i * 2.0944) * PX * 2.4, Z(0) - Math.cos(i * 2.0944) * PX * 2.4); g.closePath(); });
  });
  return { base, lines };
}

const facade = () => canvasTexture(256, 512, (g) => {
  const r = dice(5); g.fillStyle = '#05060d'; g.fillRect(0, 0, 256, 512);
  for (let y = 6; y < 512; y += 14) for (let x = 6; x < 256; x += 12) if (r() < 0.32) { g.fillStyle = ['#ffcf7a', '#7fd6ff', '#ff6fb0', '#8f7dff', '#fff1c9'][Math.floor(r() * 5)]; g.globalAlpha = 0.25 + r() * 0.75; g.fillRect(x, y, 7, 7); }
  g.globalAlpha = 1;
});
const sign = (text, color, small) => canvasTexture(512, 192, (g) => {
  g.fillStyle = '#07060f'; g.fillRect(0, 0, 512, 192); g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(10, 10, 492, 172);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Arial Black",Impact,sans-serif'; g.fillText(text, 256, small ? 80 : 100, 460);
  if (small) { g.font = '700 32px "Courier New",monospace'; g.fillText(small, 256, 148, 460); }
});

function goal(b, s, color) {
  const x = s * FIELD.x, w = GOAL.half + 0.14, light = glow(color, 1.8);
  for (const e of [-1, 1]) { b.box(0.28, GOAL.height + 0.3, 0.28, { color: '#2b3040', at: [x, GOAL.height / 2 + 0.1, e * w] }); b.box(0.1, GOAL.height, 0.1, { color: light, at: [x - s * 0.15, GOAL.height / 2, e * (w - 0.05)] }); }
  b.box(0.28, 0.28, w * 2 + 0.28, { color: '#2b3040', at: [x, GOAL.height + 0.2, 0] }); b.box(0.1, 0.1, w * 2, { color: light, at: [x - s * 0.15, GOAL.height + 0.16, 0] });
  const net = glow(color, 0.35);
  for (let i = 0; i <= 8; i++) b.box(0.03, GOAL.height, 0.03, { color: net, at: [x + s * 1.1, GOAL.height / 2, -GOAL.half + i * GOAL.half / 4] });
  for (let i = 0; i <= 5; i++) { const y = i * GOAL.height / 5; b.box(0.03, 0.03, GOAL.half * 2, { color: net, at: [x + s * 1.1, y, 0] }); for (const e of [-1, 1]) b.box(1.1, 0.03, 0.03, { color: net, at: [x + s * 0.55, y, e * GOAL.half] }); }
}

export function createPlace(scene, teams) {
  const solid = () => glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333344 }));
  const { base, lines } = floorPictures(teams);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.x * 2, FIELD.z * 2), new THREE.MeshPhongMaterial({ map: base, emissiveMap: lines, emissive: '#ffffff', shininess: 70, specular: 0x4a4a70 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const b = new Builder();
  b.box(FIELD.x * 2 + 16, 1.4, FIELD.z * 2 + 17, { color: '#141623', at: [0, -0.75, 0] }); // the roof
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) b.box(FIELD.x * 2 + 14, 0.5, 1.15, { color: '#1b1e2d', at: [0, i * 0.5 - 0.1, z * (FIELD.z + 3 + i * 1.15)] });
  for (const s of [-1, 1]) { b.box(FIELD.x * 2 + 16, 0.08, 0.08, { color: glow(VIOLET, 1.2), at: [0, 0, s * (FIELD.z + 8.45)] }); b.box(0.08, 0.08, FIELD.z * 2 + 17, { color: glow(VIOLET, 1.2), at: [s * (FIELD.x + 7.95), 0, 0] }); }
  goal(b, -1, teams[0].color); goal(b, 1, teams[1].color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // lamp masts
    b.box(0.3, 7, 0.3, { color: '#262b3b', at: [sx * (FIELD.x + 2.4), 3.4, sz * (FIELD.z + 2.2)] }); b.box(1.8, 0.7, 0.3, { color: glow(ICE, 1.3), at: [sx * (FIELD.x + 2.2), 7, sz * (FIELD.z + 2)], rot: [sz * 0.7, 0, 0] });
  }
  // a base below the electric wall
  for (const s of [-1, 1]) { b.box(FIELD.x * 2 + 0.6, 0.28, 0.35, { color: '#2a2f41', at: [0, 0.14, s * (FIELD.z + 0.2)] }); for (const e of [-1, 1]) b.box(0.35, 0.28, FIELD.z - GOAL.half - 0.2, { color: '#2a2f41', at: [s * (FIELD.x + 0.2), 0.14, e * (FIELD.z + GOAL.half + 0.2) / 2] }); }
  const posts = []; for (let i = 0; i <= 18; i++) for (const s of [-1, 1]) posts.push([-FIELD.x + i * 3, s * (FIELD.z + 0.2)]); for (const s of [-1, 1]) for (const z of [-9.6, -6.2, -2.9, 2.9, 6.2, 9.6]) posts.push([s * (FIELD.x + 0.2), z]);
  for (const [x, z] of posts) { b.box(0.16, 1.15, 0.16, { color: '#3a4056', at: [x, 0.55, z] }); b.box(0.18, 0.1, 0.18, { color: glow(AMBER, 1.4), at: [x, 1.15, z] }); }
  const still = new THREE.Mesh(b.build(), solid()); still.receiveShadow = true; scene.add(still);

  // the current: thin panes of light that flare up when somebody touches them
  const panes = [], paneAt = [];
  const pane = (x, z, w, turn) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.85), new THREE.MeshBasicMaterial({ color: linear(VIOLET), transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, 0.7, z); m.rotation.y = turn; scene.add(m); panes.push(m); paneAt.push([x, z]); };
  for (const s of [-1, 1]) { for (let i = 0; i < 18; i++) pane(-FIELD.x + 1.5 + i * 3, s * (FIELD.z + 0.2), 2.9, 0); for (const z of [-11.3, -7.9, -4.55, 4.55, 7.9, 11.3]) pane(s * (FIELD.x + 0.2), z, 3.3, Math.PI / 2); }
  const flare = new Float32Array(panes.length);

  const coils = COILS.map((d) => {
    const q = new Builder(), out = Math.sign(d.z);
    q.add(new THREE.CylinderGeometry(0.75, 0.95, 0.5, 8), { color: '#2b3040', at: [0, 0.25, 0] }); q.add(new THREE.CylinderGeometry(0.28, 0.4, 2.2, 8), { color: '#454c63', at: [0, 1.4, 0] });
    for (let i = 0; i < 5; i++) q.add(new THREE.TorusGeometry(0.62 - i * 0.06, 0.09, 6, 18), { color: i % 2 ? '#b06a35' : glow(AMBER, 1.1), at: [0, 0.75 + i * 0.35, 0], rot: [Math.PI / 2, 0, 0] });
    q.ball(0.42, { color: glow(AMBER, 1.6), at: [0, 2.75, 0] }, 12, 9);
    const mesh = new THREE.Mesh(q.build(), solid()); mesh.position.set(d.x, 0, d.z + out * 1.25); scene.add(mesh); return { mesh, hit: 0 };
  });

  // the crowd: hoods and glowing visors
  const bodies = new Builder(), eyes = new Builder(); bodies.add(new THREE.CylinderGeometry(0.2, 0.36, 0.85, 7), { color: '#262b45', at: [0, 0.42, 0] }); bodies.ball(0.21, { color: '#343a5c', at: [0, 1.0, 0], scale: [1, 1.1, 1] }, 8, 6);
  eyes.box(0.32, 0.08, 0.1, { color: '#ffffff', at: [0, 1.03, 0.17] }); eyes.box(0.07, 0.2, 0.28, { color: '#ffffff', at: [0, 1.27, -0.02] });
  const spots = [], r = dice(31);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let i = 0; i < 52; i++) if (r() < 0.86) spots.push([-29 + i * 1.12 + r() * 0.4, k * 0.5 + 0.12, s * (FIELD.z + 3 + k * 1.15), s > 0 ? Math.PI : 0]);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 24; i++) if (r() < 0.86) spots.push([s * (FIELD.x + 3.5 + k * 1.2), 0, -13 + i * 1.12 + r() * 0.4, -s * Math.PI / 2]);
  const crowd = new THREE.InstancedMesh(bodies.build(), new THREE.MeshLambertMaterial({ vertexColors: true }), spots.length), visors = new THREE.InstancedMesh(eyes.build(), new THREE.MeshBasicMaterial(), spots.length);
  const tints = [teams[0].color, teams[1].color, AMBER, ICE, VIOLET].map(linear); spots.forEach((_, i) => visors.setColorAt(i, tints[Math.floor(r() * 5)])); crowd.frustumCulled = visors.frustumCulled = false; scene.add(crowd, visors);

  // the city far below and around
  const windows = facade(); windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  const wall = new THREE.MeshBasicMaterial({ map: windows });
  for (let i = 0; i < 44; i++) { const a = i * 0.1428 * Math.PI * 1.01, far = 46 + (i % 4) * 9 + r() * 5, w = 5 + r() * 6, h = 24 + r() * 26; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), wall); m.position.set(Math.cos(a) * far * 1.15, -20 + r() * 12 - (Math.abs(Math.sin(a)) < 0.4 ? 0 : 6), Math.sin(a) * far); scene.add(m); }
  // the signs stand behind both goals, so both teams see them upright
  for (const e of [-1, 1]) for (const [text, small, color, z] of [['KLONFIX', 'NEU IN 6 SEKUNDEN', teams[1].color, -9], ['RABATZ', 'DACH 44 / JEDE NACHT', AMBER, 0], ['NUDEL+', 'HEISS. BILLIG. FRAG NICHT.', teams[0].color, 9]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ map: sign(text, color, small) })); m.position.set(e * (FIELD.x + 6.6), 2.6, e * z); m.rotation.order = 'YXZ'; m.rotation.y = -e * Math.PI / 2; m.rotation.x = -0.85; scene.add(m);
  }
  // rain: thin lines that fall again and again
  const N = 650, drops = new Float32Array(N * 6), fall = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (r() - 0.5) * 70, y = r() * 20, z = (r() - 0.5) * 36; drops.set([x, y, z, x + 0.05, y + 0.7, z], i * 6); fall[i] = 19 + r() * 9; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(drops, 3).setUsage(THREE.DynamicDrawUsage)); const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#7f92d6', transparent: true, opacity: 0.32 })); rain.frustumCulled = false; scene.add(rain);

  let clock = 0, joy = 0;
  return {
    hit(x, z) { paneAt.forEach(([px, pz], i) => { if (Math.hypot(px - x, pz - z) < 2.1) flare[i] = 1; }); },
    coil(i) { if (coils[i]) { coils[i].hit = 1; this.hit(COILS[i].x, COILS[i].z); } },
    cheer(v) { joy = Math.max(joy, v); },
    update(dt, calm) {
      clock += dt; joy = Math.max(0, joy - dt * 0.4);
      for (let i = 0; i < panes.length; i++) { flare[i] = Math.max(0, flare[i] - dt * 2.4); panes[i].material.opacity = 0.14 + (calm ? 0 : Math.sin(clock * 3 + i * 1.9) * 0.03) + flare[i] * 0.75; }
      for (const c of coils) { c.hit = Math.max(0, c.hit - dt * 1.8); c.mesh.scale.set(1 + c.hit * 0.12, 1 + Math.sin(c.hit * 20) * c.hit * 0.08, 1 + c.hit * 0.12); }
      spots.forEach(([x, y, z, turn], i) => { const h = calm ? 0 : Math.abs(Math.sin(clock * (2.4 + (i % 5) * 0.3) + i)) * (0.05 + joy * 0.5); M.compose(P.set(x, y + h, z), Q.setFromAxisAngle(UP, turn), S.set(1, 1, 1)); crowd.setMatrixAt(i, M); visors.setMatrixAt(i, M); });
      crowd.instanceMatrix.needsUpdate = visors.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < N; i++) { const k = i * 6; let y = drops[k + 1] - fall[i] * dt; if (y < 0) y += 20; drops[k + 1] = y; drops[k + 4] = y + 0.7; } rg.attributes.position.needsUpdate = true;
    },
  };
}
