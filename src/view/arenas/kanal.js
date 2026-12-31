// Kanal X: a TV studio with huge screens and a live audience, red and white. The show runs on every screen.
import * as THREE from 'three';
import { FIELD } from '../../shared/constants.js';
import { SHOW } from '../../shared/arenas.js';
import { t } from '../../shared/i18n.js';
import { clearGate, keepSpots } from '../danger-train.js';
import { Builder, canvasTexture, clamp, glow, linear } from '../geo.js';
import { sign } from '../tools.js';

const RED = '#ff2f4f', WHITE = '#ffffff', GOLD = '#ffcf3a', TAU = Math.PI * 2;
const TINT = { ice: '#7fe3ff', train: '#ffc21f', vents: '#ff8a2a' };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), FLAT = new THREE.Quaternion();

// Each rule is one shape. s = half of the size
const ICON = {
  ice(g) { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.92); for (const [y, l] of [[-0.42, 0.24], [-0.68, 0.22]]) { g.moveTo(-l, y - l); g.lineTo(0, y); g.lineTo(l, y - l); } g.stroke(); g.restore(); } },
  train(g, back) {
    g.beginPath(); g.moveTo(-0.62, 0.52); g.lineTo(-0.62, -0.5); g.quadraticCurveTo(-0.6, -0.88, -0.24, -0.9); g.lineTo(0.24, -0.9); g.quadraticCurveTo(0.6, -0.88, 0.62, -0.5); g.lineTo(0.62, 0.52); g.closePath(); g.fill();
    const c = g.fillStyle; g.fillStyle = back; g.fillRect(-0.44, -0.62, 0.88, 0.46); for (const e of [-1, 1]) { g.beginPath(); g.arc(e * 0.34, 0.2, 0.13, 0, 7); g.fill(); } g.fillStyle = c;
    for (const e of [-1, 1]) { g.beginPath(); g.moveTo(e * 0.38, 0.6); g.lineTo(e * 0.7, 0.96); g.stroke(); } g.beginPath(); g.moveTo(-0.5, 0.78); g.lineTo(0.5, 0.78); g.stroke();
  },
  vents(g) { for (const [x, h] of [[-0.52, 0.85], [0, 1.2], [0.52, 0.85]]) { g.beginPath(); g.moveTo(x, 0.42 - h * 1.1); g.bezierCurveTo(x + 0.32, 0.42 - h * 0.6, x + 0.3, 0.42, x, 0.42); g.bezierCurveTo(x - 0.3, 0.42, x - 0.3, 0.42 - h * 0.45, x - 0.06, 0.42 - h * 0.62); g.closePath(); g.fill(); } g.fillRect(-0.85, 0.6, 1.7, 0.15); g.fillRect(-0.6, 0.83, 1.2, 0.12); },
  // the channel: an X of two blades in a picture tube
  logo(g, back, color) { g.lineWidth = 0.1; g.beginPath(); g.moveTo(-0.95, -0.72); g.quadraticCurveTo(0, -0.92, 0.95, -0.72); g.quadraticCurveTo(1.06, 0, 0.95, 0.72); g.quadraticCurveTo(0, 0.92, -0.95, 0.72); g.quadraticCurveTo(-1.06, 0, -0.95, -0.72); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-0.62, -0.55); g.lineTo(-0.2, -0.55); g.lineTo(0.62, 0.55); g.lineTo(0.2, 0.55); g.fill(); g.fillStyle = color || RED; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0.62 * s, -0.55 * s); g.lineTo(0.24 * s, -0.55 * s); g.lineTo(0.05 * s, -0.24 * s); g.lineTo(0.25 * s, 0.02 * s); g.fill(); } },
};
function icon(g, name, x, y, s, color, back = '#000', second) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = g.strokeStyle = color; g.lineWidth = 0.15; g.lineCap = 'round'; g.lineJoin = 'round'; ICON[name](g, back, second); g.restore(); }

function floor(g, { W, H, X, Z, PX, r }) {
  g.fillStyle = '#25242e'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(X(0), Z(0)); // rays from the middle, like the start of a show
  for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#3a1826' : '#262531'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, W, i * TAU / 40, (i + 1) * TAU / 40 + 0.002); g.fill(); }
  for (const [rad, w, c] of [[4.4, 0.9, '#17161d'], [4.4, 0.12, '#b9b9c6'], [9.4, 0.5, '#1b1a22'], [9.4, 0.07, '#8e2438'], [15, 1.4, '#1d1b25'], [15.75, 0.08, '#a9a9b8'], [14.25, 0.08, '#8e2438'], [21, 0.4, '#1b1a22']]) { g.strokeStyle = c; g.lineWidth = w * PX; g.beginPath(); g.arc(0, 0, rad * PX, 0, 7); g.stroke(); }
  g.fillStyle = '#8f8fa0'; for (let i = 0; i < 96; i++) { g.save(); g.rotate(i * TAU / 96); g.fillRect(15 * PX - 3, -9, 6, 18); g.restore(); } // the rail for the cameras
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; for (let x = 0; x <= W; x += PX * 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = PX * 2; y < H; y += PX * 3.14) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (const s of [-1, 1]) { // badge and name, upright for the team that defends this half
    g.save(); g.translate(X(s * 7.4), Z(0)); g.rotate(s < 0 ? Math.PI / 2 : -Math.PI / 2);
    g.globalAlpha = 0.4; icon(g, 'logo', -PX * 4.4, 0, PX * 1.55, '#d9d9e4', '#000', '#c02a44'); g.font = `900 ${PX * 2.1}px "Arial Black",Impact,sans-serif`; g.textBaseline = 'middle'; g.fillStyle = '#d9d9e4'; g.fillText('KANAL X', -PX * 2.3, PX * 0.1, PX * 8.6); g.restore();
    for (let i = 0; i < 22; i++) { g.globalAlpha = 0.6; g.fillStyle = i % 2 ? '#c9c9d6' : '#8e2438'; g.fillRect(X(-FIELD.x) + i * W / 22, Z(s * (FIELD.z - 0.4)) - 12, W / 22, 24); g.globalAlpha = 1; }
  }
  g.lineWidth = 7; g.globalAlpha = 0.55; for (let i = 0; i < 34; i++) { g.save(); g.translate(r() * W, r() * H); g.rotate(r() * 6); g.strokeStyle = ['#e6e6ee', '#d0384f', '#39b7d8', '#e0b52f'][i % 4]; g.beginPath(); if (i % 3) { g.moveTo(-14, 0); g.lineTo(14, 0); g.moveTo(0, 0); g.lineTo(0, 17); } else { g.moveTo(-12, -12); g.lineTo(12, 12); g.moveTo(12, -12); g.lineTo(-12, 12); } g.stroke(); g.restore(); } g.globalAlpha = 1; // marks of tape: "stand here"
  g.strokeStyle = 'rgba(5,5,9,.75)'; g.lineWidth = 6; for (let i = 0; i < 7; i++) { let x = r() * W, y = r() < 0.5 ? 0 : H, a = y ? -1.57 : 1.57; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (r() - 0.5) * 0.8; x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); } g.stroke(); } // cables
  for (let i = 0; i < 420; i++) { g.fillStyle = r() < 0.6 ? 'rgba(0,0,0,.16)' : 'rgba(210,210,240,.05)'; const s = 5 + r() * 60; g.beginPath(); g.ellipse(r() * W, r() * H, s, s * 0.2, r() * 3, 0, 7); g.fill(); }
}

export default {
  theme: {
    back: '#0a060a', fog: ['#1a0d17', 52, 116], hemi: ['#f2f2ff', '#6a3040', 1.05], sun: ['#ffffff', 1.25],
    base: '#25242e', paint: 'rgba(0,0,0,0)', word: '', grid: '#1d0f18', wall: '#e8e8ff', post: GOLD, lamp: WHITE, ground: '#16121a', stand: '#241c28', visors: [WHITE, RED, GOLD],
    gate: 2.4, gloss: 0x08080a, floor,
  },
  build({ root, teams, arena, solid, spots }) {
    clearGate(spots); keepSpots(spots, (x, z) => Math.abs(x) < FIELD.x + 2 || Math.abs(z) > 8.2); // here is the big screen
    const word = (key, other) => { const s = t(key); return s === key ? other : s; };
    const FX = FIELD.x, FZ = FIELD.z, crew = teams.map((q) => word(`short.${q.id}`, q.id.toUpperCase()));

    // ---- what the screens show: one picture for all, drawn again only after a change ----
    let turned = false, seen = '', cheer = 0, wait = 0, last = 0;
    const W = 1024, H = 640, art = canvasTexture(W, H, (g) => g.fillRect(0, 0, W, H)), g = art.image.getContext('2d'); art.generateMipmaps = false; art.minFilter = THREE.LinearFilter;
    // regions: 0-400 the screens behind the goals, below that two tiles for the monitors along the walls
    const cell = (i, draw, back) => { g.save(); g.beginPath(); g.rect(i * 224, 412, 224, 224); g.clip(); g.fillStyle = back; g.fillRect(i * 224, 412, 224, 224); g.translate(i * 224 + 112, 524); if (turned) g.rotate(Math.PI); draw(); g.restore(); };
    const big = (s, x, y, size, color, max, align = 'center') => { g.font = `900 ${size}px "Arial Black",Impact,sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y, max); };
    function paint(state, rule, next, left) {
      const c = next ? TINT[next] : '#fff'; g.globalAlpha = 1; g.fillStyle = '#0d0a12'; g.fillRect(0, 0, W, 400);
      if (next) { // the next rule: shape, number, a bar with five parts
        g.fillStyle = c; g.globalAlpha = 0.16; for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 110, 400); g.lineTo(i * 110 + 55, 400); g.lineTo(i * 110 + 255, 0); g.lineTo(i * 110 + 200, 0); g.fill(); } g.globalAlpha = 1;
        icon(g, next, 300, 178, 135, c, '#0d0a12'); big(String(left), 720, 185, 300, '#fff', 400); for (let i = 0; i < SHOW.tell; i++) { g.fillStyle = i < left ? c : '#2b2633'; g.fillRect(52 + i * 186, 345, 172, 34); }
      } else {
        g.fillStyle = '#4a1322'; g.beginPath(); g.moveTo(0, 0); g.lineTo(330, 0); g.lineTo(250, 400); g.lineTo(0, 400); g.fill(); icon(g, 'logo', 142, 165, 100, '#fff'); g.fillStyle = RED; g.beginPath(); g.arc(70, 340, 13, 0, 7); g.fill(); big('LIVE', 172, 342, 50, '#fff');
        const goal = cheer > 0; if (goal) { g.fillStyle = teams[last].color; g.globalAlpha = 0.35; g.fillRect(330, 0, 694, 400); g.globalAlpha = 1; }
        big(crew[0], 500, 70, 62, teams[0].color, 280); big(crew[1], 850, 70, 62, teams[1].color, 280); big(`${state.score[0]} : ${state.score[1]}`, 675, 195, 170, '#fff', 560);
        if (rule) { icon(g, rule, 430, 330, 48, TINT[rule], goal ? '#333' : '#0d0a12'); big(word(`danger.${rule}`, ''), 510, 335, 64, TINT[rule], 480, 'left'); }
      }
      const k = next || rule; cell(0, () => { if (k) icon(g, k, 0, 0, next ? 86 : 76, TINT[k], next ? '#2a2530' : '#100d15'); else icon(g, 'logo', 0, 0, 80, '#fff'); if (next) { g.strokeStyle = TINT[k]; g.lineWidth = 12; g.strokeRect(-104, -104, 208, 208); } }, next ? '#2a2530' : '#100d15');
      cell(1, () => { if (next) big(String(left), 0, 8, 200, '#fff'); else icon(g, 'logo', 0, 0, 80, '#fff'); }, '#100d15');
      art.needsUpdate = true;
    }
    const region = (geo, x, y, w, h) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / W, 1 - (y + (1 - uv.getY(i)) * h) / H); return geo; };
    const glass = new THREE.MeshBasicMaterial({ map: art, fog: false }), many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; root.add(m); return m; };

    // ---- everything that stands still ----
    const b = new Builder();
    for (const e of [-1, 1]) {
      const m = new THREE.Mesh(region(new THREE.PlaneGeometry(14.4, 5.62), 0, 0, W, 400), glass); m.position.set(e * (FX + 4.7), 2.5, 0); m.rotation.order = 'YXZ'; m.rotation.y = -e * Math.PI / 2; m.rotation.x = -0.85; root.add(m);
      b.box(0.35, 6.3, 15.2, { color: '#1b1920', at: [e * (FX + 4.92), 2.3, 0], rot: [0, 0, -e * 0.85] }); for (const s of [-1, 1]) { b.box(0.5, 6.3, 0.2, { color: glow(RED, 1.1), at: [e * (FX + 4.8), 2.45, s * 7.6], rot: [0, 0, -e * 0.85] }); }
      for (const s of [-1, 1]) { // cameras beside the goals, they look at the field
        const x = e * (FX + 1.9), z = s * 8.6; for (let i = 0; i < 3; i++) b.box(0.09, 1.5, 0.09, { color: '#3a3843', at: [x + Math.cos(i * 2.1) * 0.35, 0.7, z + Math.sin(i * 2.1) * 0.35], rot: [Math.sin(i * 2.1) * -0.45, 0, Math.cos(i * 2.1) * 0.45] });
        b.box(1.2, 0.55, 0.5, { color: '#d9d9e2', at: [x, 1.7, z] }); b.box(0.5, 0.6, 0.55, { color: RED, at: [x + e * 0.4, 1.72, z] }); b.add(new THREE.CylinderGeometry(0.2, 0.28, 0.5, 10), { color: '#17161c', at: [x - e * 0.8, 1.7, z], rot: [0, 0, Math.PI / 2] }); b.box(0.16, 0.12, 0.16, { color: glow('#ff2020', 1.8), at: [x, 2.05, z] });
        b.box(0.5, 0.16, 5.4, { color: '#3a3843', at: [e * (FX + 1.4), 0.08, s * 9.5] }); for (let i = 0; i < 6; i++) b.box(0.42, 0.42, 0.42, { color: i % 2 ? glow(WHITE, 1) : glow(RED, 1), at: [e * (FX + 1.4), 0.32, s * (7.2 + i * 0.9)], rot: [0, 0, e * 0.5] }); // lamps in a row
      }
    }
    for (const s of [-1, 1]) { // the rig above the stands, with lamps, and curtains behind them
      for (const y of [8.6, 9.3]) b.box(FX * 2 + 12, 0.12, 0.12, { color: '#4a4854', at: [0, y, s * (FZ + 5.4)] }); for (let x = -FX; x <= FX; x += 3) { b.box(0.08, 0.8, 0.08, { color: '#4a4854', at: [x, 8.95, s * (FZ + 5.4)], rot: [0, 0, 0.6] }); if (x % 6 === 0) { b.add(new THREE.CylinderGeometry(0.28, 0.4, 0.7, 10), { color: '#24232b', at: [x, 8.3, s * (FZ + 5.1)], rot: [s * 0.6, 0, 0] }); b.ball(0.3, { color: glow(x % 12 ? RED : WHITE, 1.6), at: [x, 8, s * (FZ + 4.9)], scale: [1, 0.5, 1] }, 10, 6); } }
      for (let i = 0; i < (FX * 2 + 6) / 1.52; i++) b.box(1.5, 7, 0.5, { color: i % 2 ? '#5e1424' : '#7c1c30', at: [-FX - 2.6 + i * 1.52, 2.6, s * (FZ + 8.5 + (i % 2) * 0.25)] });
    }
    const set = new THREE.Mesh(b.build(), solid()); set.receiveShadow = true; root.add(set);
    const air = sign('ON AIR', RED, 'KANAL X / ALLES IST ECHT'), clap = sign('APPLAUS', WHITE, 'JETZT. ODER KELLER.');
    for (const e of [-1, 1]) for (const [map, z] of [[air, -11.3], [clap, 11.3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.25), new THREE.MeshBasicMaterial({ map, fog: false })); m.position.set(e * (FX + 6.6), 2.6, e * z); m.rotation.order = 'YXZ'; m.rotation.y = -e * Math.PI / 2; m.rotation.x = -0.85; root.add(m); }

    // small monitors along both walls: always one with the shape and one with the number
    const at = []; for (const s of [-1, 1]) for (let i = 0; i < (FX * 2 - 2) / 2.2; i++) { const x = 1.4 - FX + i * 2.2; if (Math.abs(x) > 3.9 && !arena.coils.some((c) => c.z * s > 0 && Math.abs(x - c.x) < 1.9) && Math.abs(x - 12.6 * s) > 1.2) at.push([x, s]); }
    const flat = () => new THREE.PlaneGeometry(1.62, 1.62).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), tiles = [0, 1].map((k) => many(region(flat(), k * 224, 412, 224, 224), glass, at.length));
    const box = new Builder(); tiles.forEach((m) => { m.count = 0; }); at.forEach(([x, s], i) => { const m = tiles[i % 2]; m.setMatrixAt(m.count++, M.compose(P.set(x, 0.62, s * (FZ + 1.42)), Q.setFromAxisAngle(D.set(1, 0, 0), -s * 0.22), S.set(1, 1, 1))); box.box(1.8, 0.4, 1.8, { color: '#201e27', at: [x, 0.38, s * (FZ + 1.42)], rot: [-s * 0.22, 0, 0] }); }); root.add(new THREE.Mesh(box.build(), solid()));
    tiles[0].onBeforeRender = (_, __, cam) => { turned = cam.matrixWorld.elements[8] > 0; }; // which team looks at it? Then the shapes stand upright for it

    // ---- the announcement on the floor, drawn by a projector ----
    const film = canvasTexture(512, 512, (q) => q.fillRect(0, 0, 512, 512)), f = film.image.getContext('2d'); let filmed = '';
    function project(next, left) {
      const c = TINT[next]; f.setTransform(1, 0, 0, 1, 0, 0); f.fillStyle = '#000'; f.fillRect(0, 0, 512, 512); f.translate(256, 256); if (turned) f.rotate(Math.PI);
      f.lineWidth = 26; for (let i = 0; i < SHOW.tell; i++) { f.strokeStyle = i < left ? c : '#241d14'; f.beginPath(); f.arc(0, 0, 232, -Math.PI / 2 + i * TAU / 5 + 0.06, -Math.PI / 2 + (i + 1) * TAU / 5 - 0.06); f.stroke(); } // one part of the ring goes out every second
      icon(f, next, 0, -52, 118, c); f.font = '900 150px "Arial Black",Impact,sans-serif'; f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillStyle = '#fff'; f.fillText(String(left), 0, 142);
      film.needsUpdate = true;
    }
    const show = many(new THREE.PlaneGeometry(7.4, 7.4).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: film, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), 3);
    [-14, 0, 14].forEach((x, i) => show.setMatrixAt(i, M.makeTranslation(x, 0.027, 0))); show.visible = false;

    // ---- light that wanders over the floor, slowly ----
    const soft = canvasTexture(128, 128, (q) => { const k = q.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, '#fff'); k.addColorStop(0.72, '#999'); k.addColorStop(0.86, '#222'); k.addColorStop(1, '#000'); q.fillStyle = k; q.fillRect(0, 0, 128, 128); }), glare = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, ...o });
    const N = 6, pools = many(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glare({ map: soft, opacity: 0.13 }), N), cg = new THREE.CylinderGeometry(0.12, 1, 1, 18, 1, true).translate(0, -0.5, 0), fade = []; for (let i = 0; i < cg.attributes.position.count; i++) { const v = cg.attributes.position.getY(i) > -0.5 ? 1 : 0.05; fade.push(v, v, v); } cg.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
    const beams = many(cg, glare({ vertexColors: true, opacity: 0.05, side: THREE.DoubleSide }), N); for (let i = 0; i < N; i++) for (const m of [pools, beams]) m.setColorAt(i, linear(i % 3 === 1 ? '#ff6a80' : '#f4f4ff'));

    // ---- two cranes, their cameras follow the ball ----
    const cranes = [1, -1].map((s) => {
      const base = new THREE.Group(), q = new Builder(), foot = new Builder(); base.position.set(12.6 * s, 0, s * (FZ + 1.5)); root.add(base);
      foot.box(1.5, 0.35, 1.3, { color: '#2a2832', at: [0, 0.2, 0] }); foot.add(new THREE.CylinderGeometry(0.2, 0.3, 3.4, 8), { color: '#d9d9e2', at: [0, 1.9, 0] }); base.add(new THREE.Mesh(foot.build(), solid()));
      for (const y of [0, 0.32]) q.box(0.09, 0.09, 7, { color: '#d9d9e2', at: [0, y, 2.3] }); for (let i = 0; i < 9; i++) q.box(0.05, 0.45, 0.05, { color: '#a8a8b6', at: [0, 0.16, -1 + i * 0.8], rot: [i % 2 ? 0.9 : -0.9, 0, 0] }); q.box(0.6, 0.6, 0.7, { color: '#24232b', at: [0, 0.1, -1.5] });
      q.box(0.55, 0.5, 1.1, { color: RED, at: [0, -0.35, 6] }); q.add(new THREE.CylinderGeometry(0.17, 0.25, 0.5, 10), { color: '#121118', at: [0, -0.45, 6.75], rot: [Math.PI / 2 + 0.2, 0, 0] }); q.box(0.16, 0.1, 0.16, { color: glow('#ff2020', 1.8), at: [0, -0.05, 6.2] });
      const arm = new THREE.Mesh(q.build(), solid()); arm.castShadow = true; arm.position.y = 3.6; arm.rotation.order = 'YXZ'; arm.rotation.set(-0.12, s > 0 ? Math.PI : 0, 0); base.add(arm); return { arm, s };
    });

    return {
      event(e) { if (e.type === 'goal') { cheer = 2.5; last = e.team === 1 ? 1 : 0; seen = ''; } },
      update(dt, { state, calm, low, clock }) {
        const d = state.danger, next = d && d.show > 0 && d.show <= SHOW.tell && ICON[d.next] ? d.next : null, left = next ? Math.max(1, Math.ceil(d.show)) : 0, rule = d && TINT[d.kind] ? d.kind : null;
        if (cheer > 0 && (cheer -= dt) <= 0) seen = '';
        wait -= dt; const now = `${rule}|${next}|${left}|${state.score}|${turned}`; if (now !== seen && wait <= 0) { seen = now; wait = 0.12; paint(state, rule, next, left); }
        const mat = show.material; mat.opacity += ((next ? 0.6 : 0) - mat.opacity) * (1 - Math.exp(-dt * 6)); show.visible = mat.opacity > 0.01; const text = `${next}|${left}|${turned}`; if (next && text !== filmed) { filmed = text; project(next, left); }
        beams.visible = !low; const T = calm ? 0 : clock;
        for (let i = 0; i < N; i++) {
          const s = i % 2 ? 1 : -1, x = -22 + i * 8.8, tx = x + Math.sin(T * 0.23 + i * 1.7) * 7, tz = Math.cos(T * 0.31 + i * 2.3) * 8 - s * 1.5; pools.setMatrixAt(i, M.compose(P.set(tx, 0.022 + i * 0.0004, tz), FLAT, S.set(2.3, 1, 2.5)));
          if (!low) { P.set(x, 8.2, s * (FZ + 4.9)); D.set(tx, 0, tz).sub(P); const l = D.length(); beams.setMatrixAt(i, M.compose(P, Q.setFromUnitVectors(DOWN, D.divideScalar(l)), S.set(2.3, l, 2.3))); }
        }
        pools.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = true;
        for (const { arm, s } of cranes) { const turn = calm ? 0 : Math.atan2(-s * (state.ball.x - 12.6 * s), Math.max(1, FZ + 1.5 - s * state.ball.z)), want = (s > 0 ? Math.PI : 0) + clamp(turn, -1, 1); arm.rotation.y += (want - arm.rotation.y) * (1 - Math.exp(-dt * 0.9)); }
      },
    };
  },
};
