// The place of a match: floor, goals, electric walls, coils and crowd are the same everywhere, only their colours change.
// What stands around them comes from arenas/*.js, the dangers on the field from danger-*.js. dispose() frees everything.
import * as THREE from 'three';
import { AREA, FAR, FIELD, GOAL, SLING, SLINGS } from '../shared/constants.js';
import { Builder, canvasTexture, glow, glowing, linear } from './geo.js';
import { LOOKS } from './arenas/index.js';
import { dice, free } from './tools.js';
import { createDangers } from './dangers.js';
import { shader } from './effects.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TINT = new THREE.Color();
const PX = 56;

// Two pictures of the floor: the ground, and the lines that shine. A theme can bring its own ground with
// surface(g, tools), add marks with floor(g, tools) and light with shine(g, tools).
function floorPictures(teams, T) {
  const W = FIELD.x * 2 * PX, H = FIELD.z * 2 * PX, X = (x) => (x + FIELD.x) * PX, Z = (z) => (z + FIELD.z) * PX, r = dice(77);
  const base = canvasTexture(W, H, (g) => {
    g.fillStyle = T.base; g.fillRect(0, 0, W, H);
    if (T.surface) T.surface(g, { W, H, X, Z, PX, r }); else {
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,10,.13)' : 'rgba(150,160,210,.05)'; const s = 10 + r() * 90; g.beginPath(); g.ellipse(r() * W, r() * H, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 5; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * W / 6, 0); g.lineTo(i * W / 6, H); g.stroke(); } for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke(); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.7)'; for (let i = 0; i < 26; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); }
    }
    g.save(); g.translate(X(0), Z(0)); g.rotate(Math.PI / 2 - 0.05); g.font = `900 ${PX * 4.2}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = T.paint; g.fillText(T.word, 0, 0); g.restore(); // old paint
    T.floor?.(g, { W, H, X, Z, PX, r }); // what only this arena has on its floor
  });
  const lines = canvasTexture(W, H, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // triangles instead of squares: the net of the power grid below the roof
    const a = PX * 2, h = a * 0.866; g.strokeStyle = T.grid; g.lineWidth = 3.5;
    for (let y = -h; y < H + h; y += h) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let x = -H; x < W + H; x += a) for (const d of [1, -1]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + d * H / 1.732, H); g.stroke(); }
    T.shine?.(g, { W, H, X, Z, PX, r });
    const neon = (c, w, draw) => { for (const [k, o] of [[4, 0.12], [2, 0.3], [1, 1]]) { g.strokeStyle = c; g.globalAlpha = o; g.lineWidth = w * k; draw(); g.stroke(); } g.globalAlpha = 1; };
    for (const s of [-1, 1]) {
      const c = teams[s < 0 ? 0 : 1].color, from = s < 0 ? -Math.PI / 2 : Math.PI / 2, arc = (rad) => () => { g.beginPath(); g.arc(X(s * FIELD.x), Z(0), rad * PX, from, from + Math.PI); };
      g.fillStyle = c; g.globalAlpha = 0.1; arc(AREA)(); g.fill(); g.globalAlpha = 1;
      g.save(); arc(AREA)(); g.clip(); g.strokeStyle = c; g.globalAlpha = 0.22; g.lineWidth = 9; for (let k = -20; k < 34; k++) { g.beginPath(); g.moveTo(X(s * FIELD.x) + (k - 14) * 48, Z(-7)); g.lineTo(X(s * FIELD.x) + k * 48, Z(7)); g.stroke(); } g.restore(); g.globalAlpha = 1;
      neon(c, 7, arc(AREA)); g.setLineDash([46, 34]); neon(T.post, 5, arc(FAR)); g.setLineDash([]);
    }
    neon(T.wall, 6, () => { g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), H); });
    neon(T.wall, 6, () => { g.beginPath(); for (let i = 0; i <= 3; i++) g.lineTo(X(0) + Math.sin(i * 2.0944) * PX * 2.4, Z(0) - Math.cos(i * 2.0944) * PX * 2.4); g.closePath(); });
  });
  return { base, lines };
}


function goal(b, s) {
  const x = s * FIELD.x, w = GOAL.half + 0.14;
  for (const e of [-1, 1]) { b.box(0.28, GOAL.height + 0.3, 0.28, { color: '#2b3040', at: [x, GOAL.height / 2 + 0.1, e * w] }); b.box(1.3, 0.12, 0.12, { color: '#2b3040', at: [x + s * 0.65, 0.06, e * w] }); b.box(0.1, 1.9, 0.1, { color: '#2b3040', at: [x + s * 0.72, 1.5, e * w], rot: [0, 0, s * 0.75] }); }
  b.box(0.28, 0.28, w * 2 + 0.28, { color: '#2b3040', at: [x, GOAL.height + 0.2, 0] });
}
// The shining parts of both goals in one mesh. A goal pushes its net out where the ball went in, then it swings back.
function goalLights(teams) {
  const b = new Builder(), hits = [new THREE.Vector4(), new THREE.Vector4()], h = GOAL.height, d = 1.15;
  for (const s of [-1, 1]) {
    const x = s * FIELD.x, w = GOAL.half + 0.09, c = linear(teams[s < 0 ? 0 : 1].color), post = c.clone().lerp(new THREE.Color('#fff'), 0.12).multiplyScalar(1.7), net = c.clone().multiplyScalar(0.42);
    for (const e of [-1, 1]) b.box(0.12, h, 0.12, { color: post, at: [x - s * 0.15, h / 2, e * w] });
    b.box(0.12, 0.12, w * 2, { color: post, at: [x - s * 0.15, h + 0.16, 0] }); b.box(0.12, 0.04, w * 2, { color: post, at: [x, 0.03, 0] });
    for (let i = 0; i <= 12; i++) { const z = -GOAL.half + i * GOAL.half / 6; b.add(new THREE.BoxGeometry(0.035, h, 0.035, 1, 8, 1), { color: net, at: [x + s * d, h / 2, z] }); b.box(d, 0.03, 0.03, { color: net, at: [x + s * d / 2, h, z] }); }
    for (let i = 0; i <= 6; i++) { const y = i * h / 6; b.add(new THREE.BoxGeometry(0.035, 0.035, GOAL.half * 2, 1, 1, 14), { color: net, at: [x + s * d, y, 0] }); for (const e of [-1, 1]) b.box(d, 0.03, 0.03, { color: net, at: [x + s * d / 2, y, e * GOAL.half] }); }
    for (let i = 1; i < 4; i++) for (const e of [-1, 1]) b.box(0.03, h, 0.03, { color: net, at: [x + s * d * i / 4, h / 2, e * GOAL.half] });
  }
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (q) => {
    q.uniforms.hits = { value: hits };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 hits[2];') // z, y, push, light
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 hit = position.x < 0. ? hits[0] : hits[1]; float deep = smoothstep(${(FIELD.x + 0.1).toFixed(2)}, ${(FIELD.x + d).toFixed(2)}, abs(position.x)), far = length(position.zy - hit.xy);
        transformed.x += sign(position.x) * deep * hit.z * exp(-far * far * .55) * 1.5; vColor *= 1. + hit.w * (.6 + 2.4 * exp(-far * far * .5));`);
  };
  return { mesh: new THREE.Mesh(b.build(), material), hits };
}

// The current in the walls: threads of light that wander, and flare up when somebody touches the wall. list: [x, z, width, turn, y, height]
function current(list, color, idle) {
  const g = new THREE.PlaneGeometry(1, 1), n = list.length, flare = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('flare', flare); // how bright now, and how bright without a touch
  const material = shader(`attribute vec2 flare; varying vec2 v, f; varying float at; void main() { v = uv; f = flare; vec4 p = instanceMatrix * vec4(position, 1.); at = p.x + p.z * 1.7; gl_Position = projectionMatrix * modelViewMatrix * p; }`, `
    uniform vec3 tone; uniform float time; varying vec2 v, f; varying float at;
    float wave(float x, float t) { return sin(x * 2.3 + t * 3.1) * .5 + sin(x * 5.9 - t * 4.7) * .3 + sin(x * 13.7 + t * 9.) * .2; }
    void main() {
      float edge = smoothstep(0., .05, v.x) * smoothstep(1., .95, v.x), a = abs(v.y - .5 - wave(at, time) * .3), b = abs(v.y - .5 - wave(at * 1.7 + 9., -time * .8) * .36);
      float line = .035 / (a + .03) + .022 / (b + .03) * (.5 + f.x), rim = smoothstep(.12, 0., v.y) + smoothstep(.9, 1., v.y);
      float o = (.13 + line * .3 + rim * .25) * f.y + f.x * (.4 + line * .9 + rim * .5); o *= mix(edge, smoothstep(.5, .1, length(v - .5)), step(f.y, .001));
      gl_FragColor = vec4(mix(tone, vec3(1.), clamp(f.x * line * .5, 0., .85)) * o, 0.);
    }`, { tone: { value: color } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(g, material, n); mesh.frustumCulled = false; mesh.renderOrder = 6;
  list.forEach(([x, z, w, turn, y, h], i) => { mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.set(w, h, 1))); flare.setXY(i, 0, i < idle ? 1 : 0); });
  return { mesh, flare };
}

export function createPlace(scene, teams, arena) {
  const { theme: T, build } = LOOKS[arena.id], COILS = arena.coils, root = new THREE.Group(); scene.add(root);
  const VIOLET = T.wall, AMBER = T.post, ICE = T.lamp;
  const solid = () => glowing(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333344 }));
  const { base, lines } = floorPictures(teams, T);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.x * 2, FIELD.z * 2), new THREE.MeshPhongMaterial({ map: base, emissiveMap: lines, emissive: '#ffffff', shininess: 70, specular: T.gloss ?? 0x33334c }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);

  const b = new Builder();
  b.box(FIELD.x * 2 + 16, 1.4, FIELD.z * 2 + 17, { color: T.ground, at: [0, -0.75, 0] }); // the roof
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) b.box(FIELD.x * 2 + 14, 0.5, 1.15, { color: T.stand, at: [0, i * 0.5 - 0.1, z * (FIELD.z + 3 + i * 1.15)] });
  for (const s of [-1, 1]) { b.box(FIELD.x * 2 + 16, 0.08, 0.08, { color: glow(VIOLET, 1.2), at: [0, 0, s * (FIELD.z + 8.45)] }); b.box(0.08, 0.08, FIELD.z * 2 + 17, { color: glow(VIOLET, 1.2), at: [s * (FIELD.x + 7.95), 0, 0] }); }
  goal(b, -1); goal(b, 1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // lamp masts
    b.box(0.3, 7, 0.3, { color: '#262b3b', at: [sx * (FIELD.x + 2.4), 3.4, sz * (FIELD.z + 2.2)] }); b.box(1.8, 0.7, 0.3, { color: glow(ICE, 1.3), at: [sx * (FIELD.x + 2.2), 7, sz * (FIELD.z + 2)], rot: [sz * 0.7, 0, 0] });
  }
  // a base below the electric wall
  for (const s of [-1, 1]) { const gap = T.gate || 0, w = FIELD.x + 0.3 - gap; for (const e of [-1, 1]) b.box(w, 0.28, 0.35, { color: '#2a2f41', at: [e * (gap + w / 2), 0.14, s * (FIELD.z + 0.2)] }); for (const e of [-1, 1]) b.box(0.35, 0.28, FIELD.z - GOAL.half - 0.2, { color: '#2a2f41', at: [s * (FIELD.x + 0.2), 0.14, e * (FIELD.z + GOAL.half + 0.2) / 2] }); }
  const posts = []; for (let i = 0; i <= FIELD.x * 2 / 3; i++) for (const s of [-1, 1]) posts.push([-FIELD.x + i * 3, s * (FIELD.z + 0.2)]); for (const s of [-1, 1]) for (const z of [-12.5, -9.3, -6.1, -2.9, 2.9, 6.1, 9.3, 12.5]) posts.push([s * (FIELD.x + 0.2), z]);
  for (const [x, z] of posts) { if (Math.abs(x) < (T.gate || 0)) continue; // the train needs this way
    b.box(0.16, 1.15, 0.16, { color: '#3a4056', at: [x, 0.55, z] }); b.box(0.18, 0.1, 0.18, { color: glow(AMBER, 1.4), at: [x, 1.15, z] }); }
  // the catapults: a shining plate on the floor with arrows both ways, and a rail on the wall
  for (const { x, z } of SLINGS) {
    const s = Math.sign(z), c = glow('#2ff5d8', 1.1), at = z - s * SLING.reach / 2;
    b.box(SLING.half * 2, 0.03, SLING.reach, { color: '#0c3b3a', at: [x, 0.02, at] }); for (const e of [-1, 1]) b.box(SLING.half * 2, 0.05, 0.08, { color: c, at: [x, 0.03, at + e * SLING.reach / 2] });
    for (const e of [-1, 1]) for (const k of [0.35, 0.85]) for (const q of [-1, 1]) b.box(0.5, 0.05, 0.1, { color: c, at: [x + e * k, 0.04, at + q * 0.17], rot: [0, e * q * 0.75, 0] });
    b.box(SLING.half * 2, 0.22, 0.22, { color: c, at: [x, 0.9, z + s * 0.1] }); for (const e of [-1, 1]) b.box(0.3, 1.3, 0.4, { color: '#2a2f41', at: [x + e * SLING.half, 0.65, z + s * 0.15] });
  }
  // the hatch in the middle that shoots the ball up at a kick-off
  b.add(new THREE.CylinderGeometry(0.95, 1.05, 0.05, 20), { color: '#1b1f2e', at: [0, 0.02, 0] }); b.add(new THREE.TorusGeometry(0.95, 0.05, 6, 28), { color: glow('#ffffff', 0.9), at: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) b.box(0.8, 0.03, 0.05, { color: glow(AMBER, 0.9), at: [Math.cos(i * 2.0944) * 0.42, 0.055, -Math.sin(i * 2.0944) * 0.42], rot: [0, i * 2.0944, 0] });
  const still = new THREE.Mesh(b.build(), solid()); still.receiveShadow = true; root.add(still);
  const goals = goalLights(teams); root.add(goals.mesh); const push = [9, 9]; // seconds since the last goal

  const panes = [];
  for (const s of [-1, 1]) { for (let i = 0; i < FIELD.x * 2 / 3; i++) panes.push([-FIELD.x + 1.5 + i * 3, s * (FIELD.z + 0.2), 2.9, 0, 0.7, 0.85]); for (const z of [-14.2, -10.9, -7.7, -4.5, 4.5, 7.7, 10.9, 14.2]) panes.push([s * (FIELD.x + 0.2), z, 3.2, Math.PI / 2, 0.7, 0.85]); }
  const walls = panes.length, coilAt = COILS.map((d) => [d.x, 0, d.z + Math.sign(d.z) * 1.25]);
  for (const [x, , z] of coilAt) panes.push([x, z, 5, Math.PI / 2, 2.6, 4.6]); // the lightning around a coil, only after a hit
  const { mesh: power, flare } = current(panes, new THREE.Vector3(...new THREE.Color(VIOLET).toArray()), walls), hot = flare.array; root.add(power);

  const q = new Builder();
  q.add(new THREE.CylinderGeometry(0.75, 0.95, 0.5, 8), { color: '#2b3040', at: [0, 0.25, 0] }); q.add(new THREE.CylinderGeometry(0.28, 0.4, 2.2, 8), { color: '#454c63', at: [0, 1.4, 0] });
  for (let i = 0; i < 4; i++) q.box(0.16, 0.3, 0.16, { color: glow(AMBER, 0.9), at: [Math.cos(i * Math.PI / 2 + 0.785) * 0.82, 0.42, Math.sin(i * Math.PI / 2 + 0.785) * 0.82] });
  for (let i = 0; i < 5; i++) q.add(new THREE.TorusGeometry(0.62 - i * 0.06, 0.09, 6, 18), { color: i % 2 ? '#b06a35' : glow(AMBER, 1.1), at: [0, 0.75 + i * 0.35, 0], rot: [Math.PI / 2, 0, 0] });
  q.ball(0.42, { color: glow(AMBER, 1.6), at: [0, 2.75, 0] }, 12, 9);
  const coils = new THREE.InstancedMesh(q.build(), solid(), COILS.length), coilHit = COILS.map(() => 0); coils.frustumCulled = false; root.add(coils);
  const setCoil = (i, c) => { coils.setMatrixAt(i, M.compose(P.fromArray(coilAt[i]), Q.identity(), S.set(1 + c * 0.12, 1 + Math.sin(c * 20) * c * 0.08, 1 + c * 0.12))); coils.setColorAt(i, TINT.setScalar(1 + c * 0.5)); };
  COILS.forEach((_, i) => setCoil(i, 0));

  // the crowd: hoods and glowing visors
  const bodies = new Builder(), eyes = new Builder(); bodies.add(new THREE.CylinderGeometry(0.2, 0.36, 0.85, 7), { color: '#262b45', at: [0, 0.42, 0] }); bodies.ball(0.21, { color: '#343a5c', at: [0, 1.0, 0], scale: [1, 1.1, 1] }, 8, 6);
  bodies.box(0.62, 0.2, 0.3, { color: '#2e3454', at: [0, 0.74, 0] }); for (const e of [-1, 1]) bodies.box(0.11, 0.62, 0.11, { color: '#3d446b', at: [e * 0.3, 1.12, 0.05], rot: [0, 0, -e * 0.25] }); // the arms are below the shoulders until they cheer
  eyes.box(0.32, 0.08, 0.1, { color: '#ffffff', at: [0, 1.03, 0.17] }); eyes.box(0.07, 0.2, 0.28, { color: '#ffffff', at: [0, 1.27, -0.02] });
  const spots = [], r = dice(31);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let i = 0; i < 57; i++) if (r() < 0.86) spots.push([-FIELD.x - 2 + i * 1.12 + r() * 0.4, k * 0.5 + 0.12, s * (FIELD.z + 3 + k * 1.15), s > 0 ? Math.PI : 0]);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < 29; i++) if (r() < 0.86) spots.push([s * (FIELD.x + 3.5 + k * 1.2), 0, -FIELD.z + i * 1.12 + r() * 0.4, -s * Math.PI / 2]);
  // they jump in the graphics chip, so the matrices stay as they are
  const beat = { time: { value: 0 }, joy: { value: 0 }, still: { value: 0 } }, jump = (material) => {
    material.onBeforeCompile = (k) => {
      Object.assign(k.uniforms, beat);
      k.vertexShader = k.vertexShader.replace('#include <common>', '#include <common>\nuniform float time, joy, still;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float who = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.17), up = abs(sin(time * (2.4 + who * 1.5) + who * 40.)) * (1. - still);
          transformed.y += up * (.05 + joy * .5); if (abs(position.x) > .2 && position.y > .82 && position.y < 1.6) transformed.y -= (1. - clamp(joy * 1.6 + up * .25 - who * .5, 0., 1.)) * .55;`);
    }; return material;
  };
  const crowd = new THREE.InstancedMesh(bodies.build(), jump(new THREE.MeshLambertMaterial({ vertexColors: true })), spots.length), visors = new THREE.InstancedMesh(eyes.build(), jump(new THREE.MeshBasicMaterial()), spots.length);
  const tints = [teams[0].color, teams[1].color, ...T.visors].map(linear); spots.forEach((_, i) => { visors.setColorAt(i, tints[Math.floor(r() * 5)]); crowd.setColorAt(i, TINT.setScalar(0.75 + r() * 0.7)); }); crowd.frustumCulled = visors.frustumCulled = false; root.add(crowd, visors);

  const around = build({ root, teams, arena, theme: T, solid, r, spots }), dangers = createDangers(root, { arena, teams, theme: T, solid });
  // an arena can move people or take them away: build() may change "spots", but not add any
  crowd.count = visors.count = Math.min(crowd.count, spots.length); for (let i = 0; i < crowd.count; i++) { const [x, y, z, turn] = spots[i]; M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.set(1, 1, 1)); crowd.setMatrixAt(i, M); visors.setMatrixAt(i, M); }

  let clock = 0, joy = 0, ballZ = 0, ballY = 1;
  return {
    hit(x, z) { for (let i = 0; i < walls; i++) if (Math.hypot(panes[i][0] - x, panes[i][1] - z) < 2.1) hot[i * 2] = 1; },
    coil(i) { if (COILS[i]) { coilHit[i] = 1; hot[(walls + i) * 2] = 1; this.hit(COILS[i].x, COILS[i].z); } },
    cheer(v) { joy = Math.max(joy, v); },
    event(e) {
      if (e.type === 'goal') { const i = e.team === 0 ? 1 : 0; push[i] = 0; goals.hits[i].set(Math.max(-2, Math.min(2, ballZ)), Math.max(0.5, Math.min(1.9, ballY)), 0, 0); }
      around?.event?.(e); dangers.event(e);
    },
    // o: { calm, low, state }
    update(dt, o) {
      const { calm } = o;
      clock += dt; joy = Math.max(0, joy - dt * 0.4);
      beat.time.value = clock; beat.joy.value = joy; beat.still.value = calm ? 1 : 0; power.material.uniforms.time.value = calm ? 0 : clock;
      for (let i = 0; i < panes.length; i++) hot[i * 2] = Math.max(0, hot[i * 2] - dt * 2.4); flare.needsUpdate = true;
      coilHit.forEach((c, i) => { if (c > 0) { setCoil(i, coilHit[i] = Math.max(0, c - dt * 1.8)); coils.instanceMatrix.needsUpdate = coils.instanceColor.needsUpdate = true; } });
      const b = o.state?.ball; if (b && Number.isFinite(b.z) && Number.isFinite(b.y)) { ballZ = b.z; ballY = b.y; }
      for (const i of [0, 1]) if (push[i] < 3) { const t = push[i] += dt; goals.hits[i].z = Math.exp(-t * 2.6) * (calm ? Math.min(1, t * 14) : Math.sin(Math.min(1.571, t * 22)) * Math.cos(Math.max(0, t - 0.07) * 9)); goals.hits[i].w = Math.exp(-t * 1.6) * Math.min(1, t * 12); }
      around?.update?.(dt, { ...o, clock, joy }); dangers.update(dt, { ...o, clock });
    },
    dispose() { scene.remove(root); free(root); },
  };
}
