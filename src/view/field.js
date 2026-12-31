// The shapes of a field: floor, goals, walls, catapults, coils and seats. place.js builds the match from them, city-roof.js the
// same field in small on the roof of Dach 44. So both always look alike. Metres.
import * as THREE from 'three';
import { AREA, FAR, FIELD, GOAL, SLING, SLINGS } from '../shared/constants.js';
import { canvasTexture, glow, linear } from './geo.js';
import { dice } from './tools.js';

const PX = 56;
export const NET = 1.15; // how deep a goal is
// The short walls beside a goal: z of the posts, and the panes between them. Four parts of about 3 metres became five with the wider field
const FROM = 2.9, PARTS = Math.round((FIELD.z - FROM) / 3.2);
export const PANE = (FIELD.z - FROM) / PARTS;
const bothSides = (n, at) => Array.from({ length: n }, (_, i) => FROM + (i + at) * PANE).flatMap((z) => [-z, z]);
export const endPosts = bothSides(PARTS, 0), endPanes = bothSides(PARTS, 0.5);
export const coilPlaces = (coils) => coils.map((d) => [d.x, 0, d.z + Math.sign(d.z) * 1.25]);

// Two pictures of the floor: the ground, and the lines that shine. A theme can bring its own ground with
// surface(g, tools), add marks with floor(g, tools) and light with shine(g, tools).
// size: 1 for a match, less for the small copy in the city.
export function floorPictures(teams, T, size = 1) {
  const W = FIELD.x * 2 * PX, H = FIELD.z * 2 * PX, X = (x) => (x + FIELD.x) * PX, Z = (z) => (z + FIELD.z) * PX, r = dice(77), picture = (draw) => canvasTexture(Math.round(W * size), Math.round(H * size), (g) => { g.scale(size, size); draw(g); });
  const base = picture((g) => {
    g.fillStyle = T.base; g.fillRect(0, 0, W, H);
    if (T.surface) T.surface(g, { W, H, X, Z, PX, r }); else {
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,10,.13)' : 'rgba(150,160,210,.05)'; const s = 10 + r() * 90; g.beginPath(); g.ellipse(r() * W, r() * H, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 5; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * W / 6, 0); g.lineTo(i * W / 6, H); g.stroke(); } for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * H / 4); g.lineTo(W, i * H / 4); g.stroke(); }
    g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.7)'; for (let i = 0; i < 26; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 80; y += (r() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); }
    }
    g.save(); g.translate(X(0), Z(0)); g.rotate(Math.PI / 2 - 0.05); g.font = `900 ${PX * 4.2}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = T.paint; g.fillText(T.word, 0, 0); g.restore(); // old paint
    T.floor?.(g, { W, H, X, Z, PX, r }); // what only this arena has on its floor
  });
  const lines = picture((g) => {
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
// The shining posts and nets of both goals. paint changes a colour before it is used
export function nets(b, teams, paint = (c) => c) {
  const h = GOAL.height, d = NET;
  for (const s of [-1, 1]) {
    const x = s * FIELD.x, w = GOAL.half + 0.09, c = linear(teams[s < 0 ? 0 : 1].color), post = c.clone().lerp(new THREE.Color('#fff'), 0.12).multiplyScalar(1.7), net = c.clone().multiplyScalar(0.42);
    for (const e of [-1, 1]) b.box(0.12, h, 0.12, { color: paint(post), at: [x - s * 0.15, h / 2, e * w] });
    b.box(0.12, 0.12, w * 2, { color: paint(post), at: [x - s * 0.15, h + 0.16, 0] }); b.box(0.12, 0.04, w * 2, { color: paint(post), at: [x, 0.03, 0] });
    for (let i = 0; i <= 12; i++) { const z = -GOAL.half + i * GOAL.half / 6; b.add(new THREE.BoxGeometry(0.035, h, 0.035, 1, 8, 1), { color: paint(net), at: [x + s * d, h / 2, z] }); b.box(d, 0.03, 0.03, { color: paint(net), at: [x + s * d / 2, h, z] }); }
    for (let i = 0; i <= 6; i++) { const y = i * h / 6; b.add(new THREE.BoxGeometry(0.035, 0.035, GOAL.half * 2, 1, 1, 14), { color: paint(net), at: [x + s * d, y, 0] }); for (const e of [-1, 1]) b.box(d, 0.03, 0.03, { color: paint(net), at: [x + s * d / 2, y, e * GOAL.half] }); }
    for (let i = 1; i < 4; i++) for (const e of [-1, 1]) b.box(0.03, h, 0.03, { color: paint(net), at: [x + s * d * i / 4, h / 2, e * GOAL.half] });
  }
}

// Everything around the field that does not move: ground, stands, goals, masts, the base of the walls, catapults, hatch. T: theme of the arena
export function fixtures(b, T) {
  b.box(FIELD.x * 2 + 16, 1.4, FIELD.z * 2 + 17, { color: T.ground, at: [0, -0.75, 0] }); // the roof
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) b.box(FIELD.x * 2 + 14, 0.5, 1.15, { color: T.stand, at: [0, i * 0.5 - 0.1, z * (FIELD.z + 3 + i * 1.15)] });
  for (const s of [-1, 1]) { b.box(FIELD.x * 2 + 16, 0.08, 0.08, { color: glow(T.wall, 1.2), at: [0, 0, s * (FIELD.z + 8.45)] }); b.box(0.08, 0.08, FIELD.z * 2 + 17, { color: glow(T.wall, 1.2), at: [s * (FIELD.x + 7.95), 0, 0] }); }
  goal(b, -1); goal(b, 1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // lamp masts
    b.box(0.3, 7, 0.3, { color: '#262b3b', at: [sx * (FIELD.x + 2.4), 3.4, sz * (FIELD.z + 2.2)] }); b.box(1.8, 0.7, 0.3, { color: glow(T.lamp, 1.3), at: [sx * (FIELD.x + 2.2), 7, sz * (FIELD.z + 2)], rot: [sz * 0.7, 0, 0] });
  }
  // a base below the electric wall
  for (const s of [-1, 1]) { const gap = T.gate || 0, w = FIELD.x + 0.3 - gap; for (const e of [-1, 1]) b.box(w, 0.28, 0.35, { color: '#2a2f41', at: [e * (gap + w / 2), 0.14, s * (FIELD.z + 0.2)] }); for (const e of [-1, 1]) b.box(0.35, 0.28, FIELD.z - GOAL.half - 0.2, { color: '#2a2f41', at: [s * (FIELD.x + 0.2), 0.14, e * (FIELD.z + GOAL.half + 0.2) / 2] }); }
  const posts = []; for (let i = 0; i <= FIELD.x * 2 / 3; i++) for (const s of [-1, 1]) posts.push([-FIELD.x + i * 3, s * (FIELD.z + 0.2)]); for (const s of [-1, 1]) for (const z of endPosts) posts.push([s * (FIELD.x + 0.2), z]);
  for (const [x, z] of posts) { if (Math.abs(x) < (T.gate || 0)) continue; // the train needs this way
    b.box(0.16, 1.15, 0.16, { color: '#3a4056', at: [x, 0.55, z] }); b.box(0.18, 0.1, 0.18, { color: glow(T.post, 1.4), at: [x, 1.15, z] }); }
  // the catapults: a shining plate on the floor with arrows both ways, and a rail on the wall
  for (const { x, z } of SLINGS) {
    const s = Math.sign(z), c = glow('#2ff5d8', 1.1), at = z - s * SLING.reach / 2;
    b.box(SLING.half * 2, 0.03, SLING.reach, { color: '#0c3b3a', at: [x, 0.02, at] }); for (const e of [-1, 1]) b.box(SLING.half * 2, 0.05, 0.08, { color: c, at: [x, 0.03, at + e * SLING.reach / 2] });
    for (const e of [-1, 1]) for (const k of [0.35, 0.85]) for (const q of [-1, 1]) b.box(0.5, 0.05, 0.1, { color: c, at: [x + e * k, 0.04, at + q * 0.17], rot: [0, e * q * 0.75, 0] });
    b.box(SLING.half * 2, 0.22, 0.22, { color: c, at: [x, 0.9, z + s * 0.1] }); for (const e of [-1, 1]) b.box(0.3, 1.3, 0.4, { color: '#2a2f41', at: [x + e * SLING.half, 0.65, z + s * 0.15] });
  }
  // the hatch in the middle that shoots the ball up at a kick-off
  b.add(new THREE.CylinderGeometry(0.95, 1.05, 0.05, 20), { color: '#1b1f2e', at: [0, 0.02, 0] }); b.add(new THREE.TorusGeometry(0.95, 0.05, 6, 28), { color: glow('#ffffff', 0.9), at: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 3; i++) b.box(0.8, 0.03, 0.05, { color: glow(T.post, 0.9), at: [Math.cos(i * 2.0944) * 0.42, 0.055, -Math.sin(i * 2.0944) * 0.42], rot: [0, i * 2.0944, 0] });
}
// One coil around 0, 0
export function coil(b, T) {
  b.add(new THREE.CylinderGeometry(0.75, 0.95, 0.5, 8), { color: '#2b3040', at: [0, 0.25, 0] }); b.add(new THREE.CylinderGeometry(0.28, 0.4, 2.2, 8), { color: '#454c63', at: [0, 1.4, 0] });
  for (let i = 0; i < 4; i++) b.box(0.16, 0.3, 0.16, { color: glow(T.post, 0.9), at: [Math.cos(i * Math.PI / 2 + 0.785) * 0.82, 0.42, Math.sin(i * Math.PI / 2 + 0.785) * 0.82] });
  for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(0.62 - i * 0.06, 0.09, 6, 18), { color: i % 2 ? '#b06a35' : glow(T.post, 1.1), at: [0, 0.75 + i * 0.35, 0], rot: [Math.PI / 2, 0, 0] });
  b.ball(0.42, { color: glow(T.post, 1.6), at: [0, 2.75, 0] }, 12, 9);
}
// Where the crowd stands: [x, y, z, turn]
export function seats(r) {
  const spots = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let i = 0; i < (FIELD.x * 2 + 3.8) / 1.12; i++) if (r() < 0.86) spots.push([-FIELD.x - 2 + i * 1.12 + r() * 0.4, k * 0.5 + 0.12, s * (FIELD.z + 3 + k * 1.15), s > 0 ? Math.PI : 0]);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = 0; i < FIELD.z * 2 / 1.12; i++) if (r() < 0.86) spots.push([s * (FIELD.x + 3.5 + k * 1.2), 0, -FIELD.z + i * 1.12 + r() * 0.4, -s * Math.PI / 2]);
  return spots;
}
