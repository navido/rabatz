// The street of "last shift": a scene of its own. Reads the state of sim/shift.js, never changes it.
// Way in front of the barricade -> x, across -> z, so the camera looks along +x like in a match, and fx.js works here too.
import * as THREE from 'three';
import { FOES, LEVELS, ROAD, THROW, TRAIN, WEAPONS } from '../shared/shift.js';
import { t } from '../shared/i18n.js';
import { widthOf } from '../sim/shift.js';
import { Builder, canvasTexture, clamp, glow, glowing, linear } from './geo.js';
import { BAR, BEAM, DISC, R, RING, STREAK, createFx } from './fx.js';
import { dice, free, sign } from './tools.js';

const OFF = 22, X = (d) => d - OFF; // the middle of the road is the middle of the scene
const FOV = 40, CREW = 72, MANY = 150, BALLS = 260;
const ACID = '#c6ff2e', PINK = '#ff2e7e', GOLD = '#ffc53a', CYAN = '#3fe0ff', VIOLET = '#9a6bff', RED = '#ff4a2e';
const BLOOD = ['#c0101c', '#7d0810', '#e8252f'];
// Every level has its own light, its own edges and its own sign
const LOOK = {
  gasse: { sky: '#0a0718', road: '#ffffff', light: '#8f86ff', sun: '#fff0e0', edge: [PINK, CYAN], sign: ['RABATZ', PINK, 'SPERRZONE'], boss: ['#33302f', '#5a4a48', RED, '#d9803c'] },
  kuehl: { sky: '#0c2036', road: '#a9dcff', light: '#a8d8ff', sun: '#e8f6ff', edge: ['#7fe0ff', '#ffffff'], sign: ['FROST', '#7fe0ff', 'KÜHLHAUS 9'], boss: ['#14306e', '#3f78c8', '#7fe0ff', '#b9e4ff'] },
  linie: { sky: '#14100a', road: '#ffdfae', light: '#c8a878', sun: '#ffe2b0', edge: [GOLD, '#ff8420'], sign: ['LINIE 0', GOLD, 'KEIN ZUTRITT'], boss: ['#3c3020', '#6a5230', GOLD, '#e0a030'] },
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

// ---- a small clone that looks along +x. Hundreds of them are one draw call, the shader moves the legs ----
export function smallClone({ suit, plate, neon, wide = 1, horns = false }) {
  const b = new Builder(), w = wide;
  for (const s of [-1, 1]) {
    b.box(0.24 * w, 0.74, 0.22 * w, { color: suit, at: [0, 0.37, s * 0.17 * w] }); b.box(0.36 * w, 0.14, 0.25 * w, { color: '#14121f', at: [0.05, 0.07, s * 0.17 * w] });
    b.box(0.22, 0.6, 0.18 * w, { color: suit, at: [0.12, 1.08, s * 0.48 * w], rot: [0, 0, 0.5] }); b.box(0.36 * w, 0.24, 0.32 * w, { color: plate, at: [0, 1.4, s * 0.46 * w] });
    if (horns) b.add(new THREE.ConeGeometry(0.09, 0.38, 5), { color: plate, at: [0, 1.98, s * 0.2], rot: [s * 0.5, 0, 0] });
  }
  b.box(0.38 * w, 0.72, 0.6 * w, { color: suit, at: [0, 1.08, 0] }); b.box(0.44 * w, 0.46, 0.54 * w, { color: plate, at: [0.03, 1.2, 0] });
  b.box(0.06, 0.1, 0.38 * w, { color: glow(neon, 1.3), at: [0.25 * w, 1.2, 0] }); b.box(0.06, 0.42, 0.2 * w, { color: glow(neon, 1), at: [-0.24 * w, 1.22, 0] });
  b.ball(0.25, { color: plate, at: [0, 1.72, 0] }, 9, 6); b.box(0.12, 0.09, 0.34, { color: glow(neon, 1.6), at: [0.19, 1.73, 0] }); b.box(0.36, 0.07, 0.08, { color: glow(neon, 0.8), at: [-0.03, 1.97, 0] });
  return b.build();
}
const time = { value: 0 };
function runner(stride) {
  const m = glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 50, specular: 0x556080 })), before = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    before(s); s.uniforms.time = time; s.uniforms.stride = { value: stride };
    s.vertexShader = `uniform float time, stride;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float beat = time * 11. + instanceMatrix[3][2] * 5.3 + instanceMatrix[3][1] * 40.;
      if (position.y < .75) transformed.x += sin(beat + (position.z > 0. ? 3.1416 : 0.)) * (.75 - position.y) * stride;
      else transformed.x += sin(beat) * abs(position.z) * .25 * stride;`);
  };
  m.customProgramCacheKey = () => 'small-clone';
  return m;
}

const drawText = (g, w, h, big, small, color) => {
  g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const write = (text, y, size, fill) => { g.font = `900 ${size}px "Arial Black",Impact,sans-serif`; g.lineWidth = size * 0.2; g.strokeStyle = '#07060f'; g.strokeText(text, w / 2, y, w * 0.94); g.fillStyle = fill; g.fillText(text, w / 2, y, w * 0.94); };
  write(big, small ? h * 0.4 : h * 0.52, small ? h * 0.56 : h * 0.72, color); if (small) write(small, h * 0.83, h * 0.23, '#ffffff');
};
// A plate with a text that may change. Stands towards the camera
function label(w, h) {
  const tex = canvasTexture(384, Math.round(384 * h / w), () => {}), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  mesh.renderOrder = 9; let now = '';
  return { mesh, set(big, small, color) { const key = `${big}|${small}|${color}`; if (key === now) return; now = key; const c = tex.image; drawText(c.getContext('2d'), c.width, c.height, big, small, color); tex.needsUpdate = true; } };
}

export const gateText = (g, tempo = 0) => (g.kind === 'add' ? `${g.n < 0 ? '−' : '+'}${Math.abs(g.n)}` : g.kind === 'times' ? `×${String(g.n)}` : t(g.kind === 'tempo' && tempo < WEAPONS.length - 1 ? `shift.w.${WEAPONS[tempo + 1].id}` : 'shift.power'));

export function createShiftView(calm, id = 'gasse') {
  const look = LOOK[id] || LOOK.gasse;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(look.sky).convertSRGBToLinear(); scene.fog = new THREE.Fog(scene.background.getHex(), 48, 92);
  scene.add(new THREE.HemisphereLight(look.light, '#2a1030', 0.75)); const sun = new THREE.DirectionalLight(look.sun, 1.05); sun.position.set(-14, 20, 8); scene.add(sun);
  const fx = createFx(scene, calm), rand = dice(97);

  // ---- street and houses ----
  const ground = canvasTexture(256, 1024, (g) => {
    g.fillStyle = '#231f40'; g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '120,110,190'},${(rand() * 0.12).toFixed(3)})`; g.fillRect(rand() * 256, rand() * 1024, 2 + rand() * 22, 1 + rand() * 5); }
    g.fillStyle = '#5a4fa8'; for (let y = 0; y < 1024; y += 128) g.fillRect(125, y, 6, 64);
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; for (let y = 32; y < 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD.half * 2, 74), new THREE.MeshPhongMaterial({ map: ground, color: linear(look.road), shininess: 60, specular: 0x443a66 })); road.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); road.position.x = 9; scene.add(road);
  const around = new THREE.Mesh(new THREE.PlaneGeometry(140, 90), new THREE.MeshPhongMaterial({ color: linear('#0d0a1c') })); around.rotation.x = -Math.PI / 2; around.position.y = -0.05; scene.add(around);
  const side = new Builder(), windows = canvasTexture(128, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256); for (let y = 6; y < 250; y += 16) for (let x = 6; x < 122; x += 15) if (rand() < 0.34) { g.fillStyle = ['#ffb765', '#8f7bff', '#ff5c98', '#5fd8ff'][Math.floor(rand() * 4)]; g.globalAlpha = 0.35 + rand() * 0.6; g.fillRect(x, y, 8, 9); } g.globalAlpha = 1; });
  for (const s of [-1, 1]) {
    side.box(74, 0.7, 0.3, { color: '#2b2450', at: [9, 0.35, s * (ROAD.half + 0.2)] }); side.box(74, 0.09, 0.12, { color: glow(look.edge[s < 0 ? 0 : 1], 1.2), at: [9, 0.76, s * (ROAD.half + 0.14)] });
    let x = -26; while (x < 46) {
      const w = 5 + rand() * 6, h = 4 + rand() * 9, m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 7), new THREE.MeshPhongMaterial({ color: linear(['#1c1738', '#241a40', '#16203c'][Math.floor(rand() * 3)]), emissive: '#ffffff', emissiveMap: windows, emissiveIntensity: 0.75 }));
      m.position.set(x + w / 2, h / 2, s * (ROAD.half + 5.2 + rand() * 1.4)); scene.add(m);
      if (rand() < 0.75) { const c = [PINK, CYAN, ACID, VIOLET, GOLD][Math.floor(rand() * 5)]; side.box(0.16, h * 0.55, 0.16, { color: glow(c, 1.3), at: [x + 0.4, h * 0.45, s * (ROAD.half + 1.4)] }); }
      x += w + 0.5;
    }
  }
  scene.add(new THREE.Mesh(side.build(), glowing(new THREE.MeshPhongMaterial({ vertexColors: true }))));
  const board = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 3.2), new THREE.MeshBasicMaterial({ map: sign(...look.sign) })); board.position.set(X(ROAD.far) + 6, 5, 0); board.rotation.y = -Math.PI / 2; scene.add(board);

  const metal = () => glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x8890a8 }));

  // ---- barricade ----
  const wall = new Builder();
  for (let i = 0; i < 9; i++) { const z = -4.5 + i * 1.12, h = 0.55 + rand() * 0.3; wall.box(0.6, h, 1.05, { color: i % 2 ? '#4a4470' : '#39345c', at: [0, h / 2, z], rot: [0, (rand() - 0.5) * 0.35, 0] }); wall.box(0.08, 0.13, 0.8, { color: glow(i % 2 ? GOLD : RED, 0.8), at: [0.36, h * 0.6, z] }); }
  const barricade = new THREE.Mesh(wall.build(), glowing(new THREE.MeshPhongMaterial({ vertexColors: true }))); barricade.position.x = X(0.2); scene.add(barricade);

  // ---- everything that comes in large numbers ----
  const many = (geometry, material, count) => { const m = new THREE.InstancedMesh(geometry, material, count); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const crew = many(smallClone({ suit: '#2b3a1c', plate: '#64822a', neon: ACID }), runner(0.12), CREW);
  const kinds = {
    grunt: { mesh: many(smallClone({ suit: '#6a2446', plate: '#d43f7c', neon: PINK }), runner(0.8), MANY), size: 0.82 },
    runner: { mesh: many(smallClone({ suit: '#4c3a26', plate: '#d08a2c', neon: GOLD, wide: 0.8 }), runner(1.1), MANY), size: 0.78 },
    heavy: { mesh: many(smallClone({ suit: '#3a2220', plate: '#b34a30', neon: RED, wide: 1.35, horns: true }), runner(0.55), 40), size: 1.35 },
  };
  for (const [k, o] of Object.entries({
    shield: { suit: '#14306e', plate: '#3f78c8', neon: '#7fe0ff' }, twin: { suit: '#3d1d5c', plate: '#9a4fd8', neon: '#e08bff', wide: 1.3 }, thrower: { suit: '#5a1414', plate: '#d8362e', neon: '#ffffff', horns: true }, gold: { suit: '#8a6a14', plate: '#ffd23f', neon: '#fff2a0' },
  })) kinds[k] = { mesh: many(smallClone(o), runner(k === 'thrower' ? 0.3 : 0.7), 40), size: k === 'twin' ? 1.05 : 0.9 };
  const pane = new Builder(); pane.box(0.1, 1.35, 1.15, { color: '#8fb6e8', at: [0, 0.8, 0] }); for (const y of [1.2, 0.4]) pane.box(0.05, 0.12, 1.0, { color: glow('#7fe0ff', 1.3), at: [-0.07, y, 0] });
  const shields = many(pane.build(), metal(), 40), rock = new Builder(); rock.ball(1, { color: glow('#ff3a2e', 1.1) }, 8, 6); const stones = many(rock.build(), metal(), 24), SHADES = CREW + MANY + 40;
  const shades = many(new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.4, depthWrite: false }), SHADES);
  const balls = many(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial(), BALLS); balls.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BALLS * 3), 3);

  // ---- the weapon on the barricade: nothing, slings, railgun ----
  const slings = new Builder(); for (const s of [-1, 1]) { slings.box(0.3, 1.1, 0.16, { color: '#5b5480', at: [0, 0.55, s * 0.7] }); slings.box(0.9, 0.12, 0.12, { color: '#8a83b8', at: [0.2, 1.05, s * 0.7], rot: [0, 0, 0.35] }); slings.ball(0.13, { color: glow(CYAN, 1.4), at: [0.62, 1.22, s * 0.7] }); } slings.box(0.08, 0.06, 1.4, { color: glow(CYAN, 1.2), at: [0.62, 1.22, 0] });
  const gun = new Builder(); gun.box(1.5, 0.5, 1.1, { color: '#2e2a4a', at: [-0.3, 0.7, 0] }); gun.box(0.6, 0.7, 0.7, { color: '#46406e', at: [-0.6, 0.35, 0] });
  for (const s of [-1, 1]) { gun.box(3.4, 0.24, 0.2, { color: '#b9c2e6', at: [1.4, 0.95, s * 0.36] }); gun.box(3.3, 0.07, 0.07, { color: glow(CYAN, 1.6), at: [1.4, 1.0, s * 0.22] }); }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) gun.box(0.16, 0.44, 0.14, { color: glow(i % 2 ? VIOLET : CYAN, 1.1), at: [0.3 + i * 0.75, 0.95, s * 0.52] });
  const arms = [null, new THREE.Mesh(slings.build(), metal()), new THREE.Mesh(gun.build(), metal())];
  for (const a of arms) if (a) { a.visible = false; scene.add(a); }

  // ---- ice below the crew, train ----
  if (id === 'kuehl') { const ice = new THREE.Mesh(new THREE.PlaneGeometry(9, ROAD.half * 2), new THREE.MeshPhongMaterial({ color: linear('#9fe4ff'), transparent: true, opacity: 0.4, shininess: 160, specular: 0xffffff })); ice.rotation.x = -Math.PI / 2; ice.position.set(X(-4.2), 0.02, 0); scene.add(ice); }
  let train = null;
  const crossings = new Set((LEVELS.find((l) => l.id === id)?.script || []).filter((e) => e.train).map((e) => e.train));
  if (crossings.size) {
    const b = new Builder(); b.box(2.6, 2.3, 26, { color: '#5d6478', at: [0, 1.35, 0] }); b.box(2.3, 0.25, 26, { color: '#c9b26a', at: [0, 2.6, 0] });
    for (let i = 0; i < 11; i++) b.box(0.08, 0.8, 1.5, { color: glow('#ffe2a0', 1.1), at: [-1.33, 1.75, -11.5 + i * 2.3] }); b.box(0.08, 0.18, 26, { color: glow(RED, 1), at: [-1.33, 0.75, 0] }); for (const s of [-1, 1]) b.box(2, 0.5, 0.1, { color: glow('#ffffff', 1.6), at: [0, 1, s * 13] });
    train = new THREE.Mesh(b.build(), metal()); train.visible = false; scene.add(train);
    const rails = new Builder(); for (const d of crossings) { for (const s of [-1, 1]) rails.box(0.14, 0.1, 40, { color: '#aab0c4', at: [X(d) + s * 0.8, 0.05, 0] }); for (let z = -10; z <= 10; z++) rails.box(2.2, 0.05, 0.3, { color: '#3c3424', at: [X(d), 0.02, z] }); } scene.add(new THREE.Mesh(rails.build(), metal()));
  }

  // ---- boss ----
  const boss = new THREE.Group(), body = new THREE.InstancedMesh(smallClone({ suit: look.boss[0], plate: look.boss[1], neon: look.boss[2], wide: 1.45, horns: true }), runner(0.35), 1); body.setMatrixAt(0, M.identity()); body.frustumCulled = false; boss.add(body); boss.visible = false; scene.add(boss);
  const plates = [[0.36, 1.2, 0, 0.12, 0.6, 0.78], [0.1, 1.5, 0.66, 0.6, 0.3, 0.4], [0.1, 1.5, -0.66, 0.6, 0.3, 0.4], [0.26, 0.45, 0.26, 0.12, 0.5, 0.36], [0.26, 0.45, -0.26, 0.12, 0.5, 0.36]].map(([x, y, z, w, h, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshPhongMaterial({ color: linear(look.boss[3]), shininess: 90, specular: 0xaa8866 })); m.position.set(x, y, z); boss.add(m); return m; });

  const guard = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.1, 20, 1, true, -1.2, 2.4), new THREE.MeshBasicMaterial({ color: linear('#7fe0ff'), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); guard.position.y = 1; guard.rotation.y = Math.PI / 2; guard.visible = false; boss.add(guard);

  const count = label(3, 1.3); scene.add(count.mesh);
  const things = new Map(); // gates and boxes by id
  function makeRow(r) {
    const group = new THREE.Group(), panes = r.gates.map((_, i) => {
      const z = (i ? 1 : -1) * ROAD.half / 2, mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), pane = new THREE.Mesh(new THREE.PlaneGeometry(ROAD.half - 0.5, 2.3), mat); pane.rotation.y = -Math.PI / 2; pane.position.set(0, 1.25, z);
      const edge = new THREE.MeshBasicMaterial(), bars = [[0, 2.45, ROAD.half - 0.3, 0.14], [ROAD.half / 2 - 0.2, 1.22, 0.14, 2.5], [-ROAD.half / 2 + 0.2, 1.22, 0.14, 2.5]].map(([q, y, w, h]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, w), edge); m.position.set(0, y, z + q); return m; });
      const text = label(4.3, 1.9); text.mesh.position.set(0, 1.35, z); const box = new THREE.Group(); box.add(pane, ...bars, text.mesh); group.add(box); return { box, home: z, mat, edge, text, pulse: 0 };
    });
    scene.add(group); return { group, panes };
  }
  function makeBox(q) {
    const b = new Builder(), bank = q.kind === 'bank', c = bank ? CYAN : RED;
    b.box(1.5, 1.5, 1.8, { color: bank ? '#234058' : '#6e7387', at: [0, 0.75, 0] }); for (const y of [0.1, 1.45]) b.box(1.6, 0.1, 1.9, { color: glow(c, 1.1), at: [0, y, 0] });
    if (bank) { b.box(0.25, 1.9, 2.3, { color: '#8a93b8', at: [-1.15, 0.95, 0] }); b.box(0.06, 0.16, 2.0, { color: glow(GOLD, 0.9), at: [-1.3, 1.1, 0] }); }
    const group = new THREE.Group(), text = label(3.4, 1.5); text.mesh.position.set(0, 2.5, 0); group.add(new THREE.Mesh(b.build(), metal()), text.mesh); scene.add(group); return { group, text };
  }

  let clock = 0, shake = 0, kick = 0, shown = 0, eye = 0;
  const place = (mesh, i, x, y, z, turn, size, tall = 1) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.set(size, size * tall, size)));
  const fresh = (mesh, n) => { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; };

  function placeGates(s, cam) {
    const alive = new Set();
    for (const r of s.rows) {
      alive.add(r.id); let o = things.get(r.id); if (!o) things.set(r.id, o = makeRow(r));
      o.group.position.x = X(r.d);
      r.gates.forEach((g, i) => {
        const p = o.panes[i], bad = g.kind === 'add' && g.n < 0, up = g.kind === 'add' && g.n < g.max, c = bad ? PINK : g.kind === 'tempo' ? CYAN : g.kind === 'power' ? '#ff9a3f' : ACID, k = r.turn * r.turn * (3 - 2 * r.turn);
        p.box.position.z = -2 * p.home * k; p.box.position.x = (i ? 1 : -1) * Math.sin(k * Math.PI) * 1.6;
        p.pulse = Math.max(0, p.pulse - 0.06); p.mat.color.copy(linear(c)); p.edge.color.copy(linear(c)); p.mat.opacity = 0.2 + p.pulse * 0.2;
        p.text.set(gateText(g, s.tempo), g.half ? t('shift.half') : up ? t('shift.hitme') : g.kind === 'power' ? '×1.5' : g.kind === 'tempo' ? t('shift.faster') : g.kind === 'add' ? t('shift.max') : '', '#ffffff'); p.text.mesh.quaternion.copy(cam.quaternion); p.text.mesh.scale.setScalar(1 + (calm ? 0 : p.pulse * 0.16));
      });
    }
    for (const q of s.boxes) { alive.add(q.id); let o = things.get(q.id); if (!o) things.set(q.id, o = makeBox(q)); o.group.position.set(X(q.d), 0, q.x); o.text.set(t(`shift.gift.${q.gift}`), t(`shift.box.${q.kind}`), q.kind === 'bank' ? CYAN : '#ff8a70'); o.text.mesh.quaternion.copy(cam.quaternion); }
    for (const [id, o] of things) if (!alive.has(id)) { scene.remove(o.group); free(o.group); things.delete(id); }
  }

  const view = {
    scene,
    get size() { return things.size; },
    update(s, dt, cam, W, H, lens, low) {
      clock += dt; time.value = calm ? 0 : clock; fx.low = low; fx.begin();
      // ---- camera: the whole width of the road at the barricade, the far end below the score ----
      lens(FOV); const tan = Math.tan(FOV * Math.PI / 360), way = Math.max(13.4 / 2 / (tan * (W / H)), 23), tilt = 0.7;
      eye += (s.x * 0.12 - eye) * Math.min(1, dt * 5 + (dt <= 0 ? 1 : 0)); shake = Math.max(0, shake - dt * 2.6); const e = shake * shake * 0.35;
      const reach = way * tan, at = X(-0.5) + reach * 0.78; // what the camera looks at
      cam.position.set(at - Math.cos(tilt) * way + Math.sin(clock * 71) * e, Math.sin(tilt) * way, eye + Math.cos(clock * 83) * e); cam.lookAt(at, 0, eye);

      // ---- crew ----
      const n = Math.min(CREW, s.n), half = widthOf(s.n), cols = Math.max(3, Math.min(9, Math.round(half * 5))), size = 0.62; let shade = 0;
      shown += (n - shown) * Math.min(1, dt * 9); kick = Math.max(0, kick - dt * 7);
      const show = Math.min(n, Math.ceil(shown + 0.5));
      for (let i = 0; i < show; i++) {
        const row = Math.floor(i / cols), z = s.x + (((i % cols) / (cols - 1)) * 2 - 1) * half + (row % 2 ? 0.1 : -0.1), x = X(-0.75) - row * 0.42, hop = calm || s.tempo > 1 ? 0 : Math.max(0, Math.sin(kick * 3.1 + (i % 3))) * 0.09 * kick;
        place(crew, i, x, hop, z, 0, size * clamp(shown - i + 0.6, 0.2, 1)); place(shades, shade++, x, 0.015, z, 0, 0.3);
      }
      fresh(crew, show); count.set(String(s.n), '', ACID); count.mesh.position.set(X(-0.9), 2.5 + (calm ? 0 : kick * 0.04), s.x); count.mesh.quaternion.copy(cam.quaternion);
      arms.forEach((a, i) => { if (!a) return; a.visible = s.tempo === i; a.position.set(X(0.5) - (calm ? 0 : kick * (i === 2 ? 0.14 : 0.2)), i === 2 ? 0.35 : 0.3, s.x); });
      fx.flat(RING, X(-1.1), s.x, 1.1 + half, ACID, 0.5, 0.08);

      // ---- foes ----
      const live = Object.fromEntries(Object.keys(kinds).map((k) => [k, 0])); let up = 0;
      for (const f of s.foes) { const k = kinds[f.kind], i = live[f.kind]; if (i >= k.mesh.instanceMatrix.count) continue; live[f.kind]++; const big = k.size * (f.hit > 0 && !calm ? 1.1 : 1); place(k.mesh, i, X(f.d), 0, f.x, Math.PI, big); if (f.shield > 0 && up < 40) place(shields, up++, X(f.d) - 0.75, 0, f.x, 0, 0.95); if (f.kind === 'gold') fx.flat(DISC, X(f.d), f.x, 1.5, GOLD, 0.7);
        if (shade < SHADES) place(shades, shade++, X(f.d), 0.015, f.x, 0, FOES[f.kind].r * 0.95); if (['heavy', 'gold', 'thrower'].includes(f.kind) && f.hp < f.max) fx.face(BAR, X(f.d), 3.1, f.x, 0.8, RED, 1, f.hp / f.max, 0.12, true); }
      for (const [k, v] of Object.entries(live)) fresh(kinds[k].mesh, v); fresh(shields, up);

      // ---- stones: a ring shows where they come down ----
      let q = 0;
      for (const o of s.stones) {
        if (q >= 24) break; const left = o.d / THROW.speed, y = 0.9 + Math.min(3, o.d * 0.22);
        place(stones, q++, X(o.d), y, o.x, clock * 6, THROW.r * 1.3); if (shade < SHADES) place(shades, shade++, X(o.d), 0.02, o.x, 0, 0.35); fx.flat(RING, X(-0.4), o.x + o.vx * left, 0.9 + left * 0.8, RED, 1, 0.16); fx.face(DISC, X(o.d), y, o.x, 1, RED, 0.6);
      }
      fresh(stones, q); fresh(shades, shade);

      // ---- train ----
      const T = s.train;
      if (train) {
        train.visible = T?.phase === 'on';
        if (T?.phase === 'on') { train.position.set(X(T.d), 0, T.dir * (1 - T.t / TRAIN.on * 2) * 20); if (!calm) shake = Math.max(shake, 0.35); }
        if (T?.phase === 'warn') { const a = calm ? 0.6 : 0.45 + 0.25 * Math.sin(clock * 7); for (let i = -2; i <= 2; i++) fx.flat(DISC, X(T.d), i * 2.2, 2, RED, a, 0, 0, 1.6); fx.line(BEAM, X(T.d), 1.2, -T.dir * 9, 0, 0, T.dir * 16, 2.2, '#fff2c0', 1 - T.t / TRAIN.warn); }
      }

      // ---- balls ----
      let j = 0; const rail = s.tempo > 1;
      for (const b of s.balls) {
        if (j >= BALLS) break; const long = b.big ? 1 : rail ? (calm ? 3 : 9) : 1.6, turn = -Math.atan2(b.vx, b.v), r = b.big ? 0.75 : b.r * (rail ? 0.8 : 1.15);
        balls.setMatrixAt(j, M.compose(P.set(X(b.d), b.big ? 0.8 : 0.85, b.x), Q.setFromAxisAngle(UP, turn), S.set(r * long, r, r))); balls.setColorAt(j++, linear(b.big ? RED : b.vx ? CYAN : rail ? '#d8fbff' : ACID));
        if (b.big) fx.face(DISC, X(b.d), 0.8, b.x, 2, RED, 0.8);
      }
      fresh(balls, j); balls.instanceColor.needsUpdate = true;
      if (rail && !calm) for (let i = 0; i < 2; i++) fx.line(STREAK, X(0.4), 1.3, s.x + (i ? 0.36 : -0.36), 3.6, 0, 0, 0.35, i ? CYAN : VIOLET, 0.35 + kick * 0.4);

      // ---- boss ----
      const o = s.boss; boss.visible = !!o && s.phase !== 'won';
      if (o) { const step = calm ? 0 : Math.abs(Math.sin(clock * 3.2)); boss.position.set(X(o.d) + 0.8, step * 0.18, o.x); boss.rotation.set(0, Math.PI, calm ? 0 : Math.sin(clock * 3.2) * 0.05); boss.scale.setScalar(2.9); guard.visible = o.closed; plates.forEach((p, i) => { p.visible = i < o.plates; }); if (boss.visible) { fx.flat(4, X(o.d) + 0.8, o.x, 2.4, '#000000', 0.7); if (!calm && step < 0.08) shake = Math.max(shake, 0.25); } }
      placeGates(s, cam); fx.end(dt);
    },
    event(e) {
      const x = X(e.d ?? 0), z = e.x ?? 0, hit = (v) => { if (!calm) shake = Math.max(shake, v); };
      if (e.type === 'throw') { kick = 1; if (e.tempo > 1 && !calm) fx.wave(X(3.9), z, 0.9, 0.12, CYAN, { y: 1.3, kind: DISC, from: 0.5, alpha: 0.7 }); }
      if (e.type === 'ko') {
        const heavy = e.kind === 'heavy', many = calm ? 0 : heavy ? 16 : 6;
        for (let i = 0; i < many; i++) fx.spark(x, 0.9, z, 2 + R(3), 1.5 + Math.random() * 4, R(4), 0.1 + Math.random() * 0.08, 0.7, BLOOD[i % 3], 14);
        fx.stain(x, z, heavy ? 0.9 : 0.35 + Math.random() * 0.25); if (heavy || Math.random() < 0.3) fx.plates(heavy ? 5 : 1, x, z, 4, 0, heavy ? '#b34a30' : look.edge[0], 4); if (heavy) { hit(0.5); fx.wave(x, z, 2.4, 0.35, '#ffffff', { alpha: 0.6 }); }
      }
      if (e.type === 'charge') { const row = [...things.values()].find((o) => o.panes && Math.abs(o.group.position.x - x) < 2.5); if (row) row.panes[z < 0 ? 0 : 1].pulse = 1; fx.burst(2, x, 1.2, z, 3, ['#ffffff', ACID], 0.07, 0.25); }
      if (e.type === 'hit') { fx.burst(e.big ? 10 : 2, x - 1.5, 1.5 + Math.random() * 3, z, 5, ['#ffffff', '#ffab2e'], 0.09, 0.3); }
      if (e.type === 'ping' || e.type === 'crack') fx.burst(3, x - 1, 1, z, 3, [e.type === 'crack' ? CYAN : '#8a93aa'], 0.07, 0.25);
      if (e.type === 'gold') { fx.burst(26, x, 1, z, 7, ['#ffffff', GOLD, '#fff2a0'], 0.12, 0.7); fx.wave(x, z, 3, 0.5, GOLD); }
      if (e.type === 'guard') fx.wave(x, z, 4, 0.4, '#7fe0ff');
      if (e.type === 'trainIn') hit(0.9);
      if (e.type === 'toss') fx.wave(x, z, 1.4, 0.25, RED);
      if (e.type === 'miss') fx.burst(8, X(-0.4), 0.3, z, 4, ['#ff8a2a', '#8a93aa'], 0.1, 0.4);
      if (e.type === 'plate') { fx.plates(9, x, z, -6, 0, '#d9803c', 7); fx.burst(24, x, 3, z, 8, ['#ffffff', '#ffab2e', RED], 0.12, 0.6); fx.wave(x, z, 4.5, 0.5, GOLD); hit(0.8); }
      if (e.type === 'open') { fx.burst(24, x, 1, z, 7, ['#ffffff', CYAN, ACID], 0.11, 0.6); fx.wave(x, z, 3.5, 0.5, CYAN); hit(0.4); }
      if (e.type === 'gate') { fx.wave(X(0), z, 3.4, 0.45, e.good ? ACID : PINK); fx.burst(18, X(0), 1, z, 6, ['#ffffff', e.good ? ACID : PINK], 0.1, 0.5); }
      if (e.type === 'weapon') { fx.wave(X(0), z, 6, 0.6, CYAN); fx.wave(X(0), z, 4, 0.5, '#ffffff', { wait: 0.1 }); hit(0.5); }
      if (e.type === 'leak') { fx.wave(X(0), z, 1.8, 0.3, PINK); for (let i = 0; i < (calm ? 0 : 10); i++) fx.spark(X(0), 0.8, z, R(3), 2 + Math.random() * 3, R(3), 0.12, 0.7, BLOOD[i % 3], 14); fx.stain(X(-0.6), z, 0.5); hit(0.45); }
      if (e.type === 'won') { for (let i = 0; i < 4; i++) fx.wave(x, z, 4 + i * 2, 0.6 + i * 0.12, i % 2 ? '#ffffff' : GOLD, { wait: i * 0.1 }); fx.burst(80, x, 3, z, 11, [...BLOOD, '#ffab2e', '#ffffff'], 0.16, 1.2); fx.plates(20, x, z, 0, 0, '#d9803c', 9); for (let i = 0; i < 8; i++) fx.stain(x + R(3), z + R(2.5), 0.6 + Math.random()); hit(1.2); }
    },
    clear() { fx.clear(); shown = 0; shake = kick = 0; for (const [, o] of things) { scene.remove(o.group); free(o.group); } things.clear(); },
    dispose() { view.clear(); free(scene); },
  };
  return view;
}
