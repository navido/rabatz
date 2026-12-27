// The train on the centre line: the track, its gates at both ends, the warning and the train itself.
import * as THREE from 'three';
import { FIELD } from '../shared/constants.js';
import { TRAIN } from '../shared/arenas.js';
import { Builder, canvasTexture, clamp, glow, glowing, linear, num } from './geo.js';
import { dice } from './tools.js';

const HALF = TRAIN.half, EDGE = 2.35, GATE = FIELD.z + 1, DEEP = 5, TALL = 3.5; // the bed is as wide as two EDGE
const YELLOW = '#ffb81f', LAMP = '#ffe2a0', SPARKS = 90;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1);

// Nobody sits in the gate: takes these places away from the crowd.
export function clearGate(spots) { keepSpots(spots, (x) => Math.abs(x) > 3.4); }
export function keepSpots(spots, free) { let n = 0; for (const q of spots) if (free(q[0], q[2])) spots[n++] = q; spots.length = n; }

const light = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, ...o });
// 4.8 m of the track, it repeats. only = just the hatching, for the light in it
const bed = (only) => {
  const t = canvasTexture(512, 512, (g) => {
    const X = (x) => (x / EDGE + 1) * 256, w = (m) => m / EDGE * 256, r = dice(9);
    g.fillStyle = only ? '#000' : '#0d0e0d'; g.fillRect(0, 0, 512, 512);
    if (!only) {
      for (let i = 0; i < 1500; i++) { g.fillStyle = ['#1a1b19', '#232420', '#12110f', '#2b2822'][i % 4]; g.fillRect(X(-HALF) + r() * w(HALF * 2), r() * 512, 3 + r() * 8, 3 + r() * 6); }
      for (let i = 0; i < 6; i++) { g.fillStyle = '#2d261e'; g.fillRect(X(-1.15), i * 85.33 + 22, w(2.3), 36); g.fillStyle = '#3b3226'; g.fillRect(X(-1.15), i * 85.33 + 22, w(2.3), 5); }
    }
    for (const s of [-1, 1]) { // hatching from the rail to the edge of the bed
      const a = X(s < 0 ? -HALF : 1), b = w(HALF - 1);
      g.save(); g.beginPath(); g.rect(a, 0, b, 512); g.clip(); if (!only) { g.fillStyle = '#0b0b09'; g.fillRect(a, 0, b, 512); }
      g.fillStyle = only ? '#ffb400' : '#b98a10'; for (let y = -128; y < 640; y += 64) { g.beginPath(); g.moveTo(a, y); g.lineTo(a, y + 32); g.lineTo(a + b, y + 32 - s * b); g.lineTo(a + b, y - s * b); g.fill(); }
      g.restore(); g.fillStyle = only ? '#ffb400' : '#d99a12'; g.fillRect(X(s * HALF) - 6, 0, 12, 512);
      if (only) continue;
      for (const [c, m, wide] of [['#17130f', 0.8, 0.26], ['#6c7278', 0.8, 0.15], ['#b9c0c6', 0.8, 0.05]]) { g.fillStyle = c; g.fillRect(X(s * m) - w(wide) / 2, 0, w(wide), 512); }
      const k = s < 0 ? 0 : X(HALF) + 6, l = X(-HALF) - 6; g.fillStyle = '#55544a'; g.fillRect(k, 0, l, 512); // the old edge of the platform
      for (let i = 0; i < 130; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,240,.1)'; g.fillRect(k + r() * l, r() * 512, 2 + r() * 10, 2 + r() * 7); }
      g.fillStyle = 'rgba(0,0,0,.55)'; for (let i = 0; i < 4; i++) g.fillRect(k, i * 128, l, 4);
    }
    if (!only) for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(8,7,6,.25)'; const s = 10 + r() * 34; g.beginPath(); g.ellipse(r() * 512, 40 + r() * 432, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
  });
  t.wrapT = THREE.RepeatWrapping; return t;
};
const chevrons = () => { const t = canvasTexture(128, 128, (g) => { g.fillStyle = '#ffa812'; for (const [y, k] of [[8, 1], [62, 0.5]]) { g.globalAlpha = k; g.beginPath(); g.moveTo(64, y); g.lineTo(122, y + 48); g.lineTo(122, y + 76); g.lineTo(64, y + 28); g.lineTo(6, y + 76); g.lineTo(6, y + 48); g.fill(); } }); t.wrapT = THREE.RepeatWrapping; return t; };

// What the Gleisratten have sprayed on the train: three rows, one for each car
const spray = () => canvasTexture(1024, 768, (g) => {
  const text = (s, x, y, size, fill, line, tilt = 0) => { g.save(); g.translate(x, y); g.rotate(tilt); g.font = `900 ${size}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.24; g.strokeStyle = line; g.strokeText(s, 0, 0); g.lineWidth = size * 0.07; g.strokeStyle = '#fff'; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore(); };
  // first car: a face with teeth, the mouth is in front
  g.fillStyle = '#16100e'; g.beginPath(); g.moveTo(1010, 20); g.lineTo(640, 60); g.lineTo(560, 128); g.lineTo(640, 196); g.lineTo(1010, 236); g.fill();
  g.fillStyle = '#fff6df'; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 1000 - i * 60, y = 128 + s * (106 - i * 9); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 54, y - s * 6); g.lineTo(x - 27, y - s * 62); g.fill(); }
  for (const s of [-1, 1]) { g.fillStyle = '#ff3b1f'; g.beginPath(); g.moveTo(560, 128 + s * 26); g.lineTo(420, 128 + s * 112); g.lineTo(390, 128 + s * 30); g.fill(); g.fillStyle = '#ffe34a'; g.beginPath(); g.arc(438, 128 + s * 56, 18, 0, 7); g.fill(); }
  text('NAGER', 190, 128, 82, '#ff8420', '#20120a', -0.04);
  text('ZUG UM ZAHN', 512, 384, 116, '#37e0b0', '#0c2a22', 0.02);
  text('0', 130, 640, 210, '#ffd22e', '#1b1408', 0.1); text('HÄLT NIE', 590, 640, 140, '#ff4f7a', '#240a14', -0.03);
  const r = dice(3); for (let i = 0; i < 260; i++) { g.globalCompositeOperation = 'destination-out'; const s = 1 + r() * 7; g.fillRect(r() * 1024, r() * 768, s * 3, s); } g.globalCompositeOperation = 'source-over'; // scratches
});

// Outside the gates nothing of the train may be seen, also on a wide screen.
function hidden(material) {
  const first = material.onBeforeCompile, end = (GATE + DEEP - 0.4).toFixed(2);
  material.onBeforeCompile = (s) => {
    first.call(material, s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEnd;').replace('#include <project_vertex>', '#include <project_vertex>\n vEnd = (modelMatrix * vec4(transformed, 1.)).z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEnd;').replace('#include <clipping_planes_fragment>', `if (abs(vEnd) > ${end}) discard;`);
  };
  material.customProgramCacheKey = () => `train${!!material.map}`;
  return material;
}

// The nose is at z = 0 and looks to +z. Mostly seen from above, so the roof carries the look.
function makeTrain(solid) {
  const b = new Builder(), r = dice(41), RUST = ['#6a3318', '#84502a', '#3f4347', '#565b60', '#38291f'], STEEL = '#3a3f45', CAR = TRAIN.length / 3, spike = (x, y, z, rot, h = 0.7, w = 0.13) => b.add(new THREE.ConeGeometry(w, h, 5), { color: '#c3c8cc', at: [x, y, z], rot });
  for (let c = 0; c < 3; c++) {
    const long = CAR - 0.5, mid = -c * CAR - long / 2 - (c ? 0 : 0.6), l = c ? long : long - 0.6;
    b.box(2.7, 1.9, l, { color: '#5a5542', at: [0, 1.35, mid] }); b.box(2.3, 0.3, l - 0.1, { color: '#2b2a24', at: [0, 2.42, mid] }); b.box(2.4, 0.5, l, { color: '#17181a', at: [0, 0.3, mid] });
    b.box(1.2, 1.4, 0.8, { color: '#121315', at: [0, 1.3, -(c + 1) * CAR + 0.1] });
    for (const s of [-1, 1]) {
      b.box(0.06, 0.55, l - 0.8, { color: glow('#ffcf6a', 0.9), at: [s * 1.36, 1.75, mid] }); b.box(0.1, 0.12, l, { color: glow('#ff5a1f', 1.3), at: [s * 1.4, 0.75, mid] }); // windows and a line of light
      for (let i = 0; i < 6; i++) { // scrap on the shoulders and in front of the windows
        const z = mid - l / 2 + (i + 0.5) * l / 6, w = 0.8 + r() * 0.5, col = RUST[Math.floor(r() * 5)];
        b.box(0.62, 0.09, w + 0.25, { color: col, at: [s * 1.17, 2.5 + r() * 0.08, z], rot: [r() * 0.12 - 0.06, r() * 0.16 - 0.08, -s * 0.5] });
        if (i % 2) b.box(0.1, 1.1, w, { color: RUST[Math.floor(r() * 5)], at: [s * 1.47, 1.3 + r() * 0.3, z], rot: [r() * 0.3 - 0.15, 0, 0] });
        else spike(s * 1.62, 1.1, z, [0, 0, -s * Math.PI / 2], 0.6);
        b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 9), { color: '#0c0c0d', at: [s * 1.2, 0.42, z], rot: [0, 0, Math.PI / 2] });
        spike(s * 1.3, 2.8, z + 0.3, [0, 0, -s * 0.5], 0.55, 0.1);
      }
    }
    if (c) b.add(new THREE.CylinderGeometry(0.5, 0.55, 0.2, 12), { color: STEEL, at: [0, 2.66, mid - l / 2 + 0.7] }).box(0.9, 0.06, 0.12, { color: glow('#ff5a1f', 1.2), at: [0, 2.78, mid - l / 2 + 0.7] }).box(0.12, 0.06, 0.9, { color: glow('#ff5a1f', 1.2), at: [0, 2.78, mid - l / 2 + 0.7] }); // a hot fan
  }
  // the ram in front: a wedge, teeth, horns, four lamps
  b.add(new THREE.CylinderGeometry(0.2, 1.95, 1.5, 4, 1).rotateY(Math.PI / 4), { color: '#54585c', at: [0, 0.85, -0.75], rot: [Math.PI / 2, 0, 0], scale: [1.12, 1, 0.8] });
  b.box(2.5, 0.5, 1.2, { color: '#6d3820', at: [0, 2.2, -1], rot: [0.35, 0, 0] }); b.box(1.9, 0.5, 0.1, { color: glow('#ff7a2a', 0.8), at: [0, 1.95, -0.5], rot: [-0.4, 0, 0] });
  for (let i = -2; i <= 2; i++) spike(i * 0.55, 0.5, -0.05 - Math.abs(i) * 0.22, [Math.PI / 2, 0, 0], 0.9, 0.17);
  for (const s of [-1, 1]) { spike(s * 1.35, 2.5, -0.35, [1.1, 0, -s * 0.35], 1.7, 0.24); for (const [x, y, q] of [[0.95, 1.35, 0.3], [0.5, 2.62, 0.2]]) { b.add(new THREE.CylinderGeometry(q + 0.07, q + 0.1, 0.35, 10), { color: '#1b1c1e', at: [s * x, y, -0.55], rot: [Math.PI / 2, 0, 0] }); b.ball(q, { color: glow('#fff4d0', 2.2), at: [s * x, y, -0.36], scale: [1, 1, 0.5] }, 10, 7); } }
  for (const s of [-1, 1]) b.box(0.5, 0.25, 0.1, { color: glow('#ff2020', 1.8), at: [s * 0.9, 1.9, -TRAIN.length + 0.42] });
  const car = new THREE.Group(), skin = hidden(solid()), hull = new THREE.Mesh(b.build(), skin); skin.shininess = 12; skin.specular.set(0x141414); hull.castShadow = true; car.add(hull);
  // painted planes: roof and both sides of each car, in one geometry
  const p = [], n = [], uv = [], ix = [], quad = (row, z, l, at) => { const k = p.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const [x, y, nx, ny] = at(v); p.push(x, y, z - l / 2 + u * l); n.push(nx, ny, 0); uv.push(u, (2 - row + v) / 3); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (let c = 0; c < 3; c++) { const l = CAR - 2.2, z = -c * CAR - l / 2 - (c ? 0.3 : 1.7) + (c ? 0 : 0.2); quad(c, z, l, (v) => [v * 1.84 - 0.92, 2.585, 0, 1]); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix);
  car.add(new THREE.Mesh(g, hidden(new THREE.MeshPhongMaterial({ map: spray(), alphaTest: 0.4, side: THREE.DoubleSide, color: '#8a8a8a', shininess: 5, specular: 0x000000 }))));
  return car;
}

// A strip of light on the floor from z = 0 to z = 1, brightest at the start and in the middle
function strip(near, far, color, power = 1) {
  const p = [], c = [], ix = [], col = linear(color), N = 8, W = 6;
  for (let i = 0; i <= N; i++) for (let k = 0; k <= W; k++) { const f = i / N, u = k / W * 2 - 1, q = (1 - f) ** 1.5 * (1 - u * u) * power; p.push(u * (near + (far - near) * f), 0, f); c.push(col.r * q, col.g * q, col.b * q); }
  for (let i = 0; i < N; i++) for (let k = 0; k < W; k++) { const a = i * (W + 1) + k, b = a + W + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}

export function createTrain(root, { arena, solid }) {
  const always = arena.danger === 'train', studio = !always, add = (g, m, to = root) => { const q = new THREE.Mesh(g, m); to.add(q); return q; };
  const still = new Builder();
  for (const s of [-1, 1]) { // the gates
    const mid = s * (GATE + DEEP / 2), face = s * (GATE - 0.02), stone = studio ? '#5a1626' : '#4b5148', trim = studio ? '#ffffff' : YELLOW;
    for (const e of [-1, 1]) {
      still.box(0.8, TALL, DEEP, { color: stone, at: [e * 2.35, TALL / 2, mid] }); still.box(0.12, TALL, 0.1, { color: glow(trim, 0.9), at: [e * 1.98, TALL / 2, face] });
      still.add(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 8), { color: '#1a1b1c', at: [e * 2.4, TALL + 0.75, s * (GATE + 0.45)] });
    }
    still.box(5.5, 0.6, DEEP, { color: stone, at: [0, TALL + 0.3, mid] }); still.box(4, 0.12, 0.1, { color: glow(trim, 0.9), at: [0, TALL, face] }); still.box(3.9, TALL, 0.05, { color: '#000000', at: [0, TALL / 2, s * (GATE + 0.6)] });
    for (let i = 0; i < 6; i++) still.box(0.5, 0.03, 1.1, { color: i % 2 ? '#141412' : studio ? '#e8e8ee' : '#d6a414', at: [-1.25 + i * 0.5, TALL + 0.62, s * (GATE + 0.8)], rot: [0, 0.6, 0] }); // stripes on the roof of the gate
  }
  const gate = add(still.build(), solid()); gate.castShadow = gate.receiveShadow = true;

  const far = GATE + 0.6, map = bed(false), shine = bed(true); map.repeat.y = shine.repeat.y = far * 2 / 4.8;
  const track = add(new THREE.PlaneGeometry(EDGE * 2, far * 2).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ map, emissiveMap: shine, emissive: '#ffffff', emissiveIntensity: 0.1, shininess: 50, specular: 0x070706 })); track.position.y = 0.006; track.receiveShadow = true;

  const warn = new THREE.Group(); root.add(warn);
  const arrows = chevrons(); arrows.repeat.y = FIELD.z; // one arrow every 2 metres
  const run = add(new THREE.PlaneGeometry(1.25, FIELD.z * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: arrows, transparent: true, depthWrite: false, fog: false }), warn); run.position.y = 0.026;
  const bars = new Builder(); // a low barrier comes out of the floor on both sides
  for (const s of [-1, 1]) for (let i = 0; i < 20; i++) bars.box(0.2, i % 2 ? 0.3 : 0.42, 1.24, { color: i % 2 ? '#1a1712' : glow(YELLOW, 0.95), at: [s * 1.98, i % 2 ? 0.15 : 0.21, -12.35 + i * 1.3] });
  const fence = add(bars.build(), solid(), warn);
  const lamps = [0, 1].map((k) => { const b = new Builder(); for (const s of [-1, 1]) { for (let i = k; i < 10; i += 2) b.ball(0.17, { color: glow('#ffb21a', 2), at: [s * 1.98, 0.5, (-11.7 + i * 2.6) * s] }, 8, 6); b.ball(0.36, { color: glow('#ffb21a', 2), at: [(k ? 1 : -1) * 2.4, TALL + 1.15, s * (GATE + 0.45)] }, 10, 8); } return add(b.build(), solid(), warn); });

  const beam = add(strip(1.1, 2.6, LAMP, 1), light({ vertexColors: true })); beam.position.y = 0.04; beam.frustumCulled = false;
  const trail = new THREE.Group(); root.add(trail); const tails = []; for (const s of [-1, 1]) { const m = add(strip(0.32, 0.12, '#ff3a18', 1.6), light({ vertexColors: true }), trail); m.position.set(s * 0.9, 1.5, 0); tails.push(m); const hot = add(strip(0.22, 0.12, '#ffb060', 1.8), tails[0].material, trail); hot.position.set(s * 0.8, 0.045, 0); }
  const train = makeTrain(solid); root.add(train);

  const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 1), light({ color: linear('#ffc061') }), SPARKS), pool = Array.from({ length: SPARKS }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })); dots.frustumCulled = false; root.add(dots);
  let next = 0, due = 0, live = 0, clock = 0, up = 0, dir = 1, tail = 0, cool = 0, scroll = 0, laid = 0, before = null;
  const spark = (x, y, z, vx, vy, vz, life) => { const q = pool[next++ % SPARKS]; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = life; live = Math.max(live, life); };
  const any = (v) => (Math.random() - 0.5) * 2 * v;

  return {
    update(dt, d, { calm, low }) {
      clock += dt; const phase = d?.phase, on = phase === 'on', told = phase === 'warn' || on;
      if (d?.dir) dir = d.dir < 0 ? -1 : 1;
      const pos = num(d?.pos, -dir * TRAIN.from), left = phase === 'warn' ? clamp(1 - num(d.t) / TRAIN.warn, 0, 1) : on ? 1 : 0;
      laid = always ? 1 : d ? Math.min(1, laid + dt * 2.5) : 0; track.visible = laid > 0; track.scale.x = Math.max(0.01, laid); // on Kanal X it unfolds
      up += ((told ? 1 : 0) - up) * (1 - Math.exp(-dt * 9)); if (!d) up = 0;
      warn.visible = up > 0.02; fence.scale.y = Math.max(0.01, up); fence.position.y = (up - 1) * 0.1; run.material.opacity = up * (on ? 0.35 : 0.95);
      track.material.emissiveIntensity = 0.06 + up * 0.5;
      if (warn.visible) {
        const beat = Math.floor(clock * 2.4) % 2; lamps.forEach((m, i) => { m.visible = up > 0.6 && (calm || beat === i); }); // each lamp 1.2 times a second
        run.rotation.y = dir > 0 ? Math.PI : 0; if (!calm) scroll = (scroll + dt * 1.6) % 1; arrows.offset.y = -scroll;
      }
      // the light of the train comes first out of the gate, later it runs ahead of the nose
      beam.visible = told; if (told) { const from = on ? pos : -dir * GATE, end = dir * GATE, length = on ? Math.min(13, Math.abs(end - from)) : 1 + left * 21; beam.visible = !on || (end - pos) * dir > 0.5; beam.position.z = from; beam.scale.set(1, 1, dir * Math.max(0.01, length)); beam.material.opacity = on ? 0.42 : 0.14 + left * 0.16; }
      train.visible = on; if (on) { train.position.set(0, calm ? 0 : Math.sin(clock * 61) * 0.02, pos); train.rotation.y = dir > 0 ? 0 : Math.PI; tail = pos - dir * TRAIN.length; cool = 1; }
      else cool = d ? Math.max(0, cool - dt * 1.4) : 0;
      // behind the tail: red streaks and hot rails
      const start = clamp(tail, -GATE, GATE), room = clamp((start + dir * GATE) * dir, 0, 16); trail.visible = cool > 0.01 && room > 0.3; if (trail.visible) { trail.position.z = start; trail.scale.z = -dir * room; tails[0].material.opacity = tails[1].material.opacity = cool * (calm ? 0.5 : 1); }

      if (on && !calm && dt > 0) {
        due += dt * (low ? 60 : 130); while (due > 1) { due--; const s = Math.random() < 0.5 ? -1 : 1, z = pos - dir * Math.random() * TRAIN.length; if (Math.abs(z) < GATE) spark(s * 1.5, 0.15, z, s * (2 + Math.random() * 6), 1 + Math.random() * 4.5, dir * (6 + Math.random() * 16), 0.3 + Math.random() * 0.35); }
        if (before !== null) for (const w of [-FIELD.z, FIELD.z]) if ((before - w) * (pos - w) < 0) for (let i = 0; i < 26; i++) spark(any(1.6), Math.random() * 2, w, any(8), 2 + Math.random() * 7, dir * Math.random() * 14, 0.5 + Math.random() * 0.4); // straight through the electric wall
      }
      before = on ? pos : null;
      dots.visible = live > 0; if (!dots.visible) return;
      live -= dt;
      for (let i = 0; i < SPARKS; i++) {
        const q = pool[i]; q.life -= dt; if (q.life <= 0) { dots.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
        q.vy -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.05) { q.y = 0.05; q.vy = Math.abs(q.vy) * 0.4; }
        const v = Math.hypot(q.vx, q.vy, q.vz); dots.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), Q.setFromUnitVectors(AHEAD, D.set(q.vx, q.vy, q.vz).divideScalar(v || 1)), S.set(1, 1, Math.min(1.1, 0.05 + v * 0.05) * Math.min(1, q.life * 5))));
      }
      dots.instanceMatrix.needsUpdate = true;
    },
  };
}
