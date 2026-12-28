// Linie 0: a closed metro station with tiles and yellow warning lights.
import * as THREE from 'three';
import { FIELD } from '../../shared/constants.js';
import { clearGate } from '../danger-train.js';
import { Builder, canvasTexture, glow, linear } from '../geo.js';
import { dice, sign } from '../tools.js';

const YELLOW = '#ffd22e', GREEN = '#38e0a0', CREAM = '#fff2c0';
const LINES = ['#c0483a', '#3f9fb8', '#d8d2b0', '#38a878']; // colours of the old lines, all a little dirty

// The badge of the station: a leaning 0 in a sign with a bite taken out of it
function badge(g, x, y, s, line, fill) {
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath();
  for (const [i, [a, b]] of [[-1, -0.55], [-0.6, -1], [0.45, -1], [0.55, -0.72], [0.74, -0.78], [0.76, -0.55], [1, -0.45], [1, 0.55], [0.6, 1], [-1, 1]].entries()) g[i ? 'lineTo' : 'moveTo'](a, b);
  g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = line; g.lineWidth = 0.1; g.stroke();
  g.lineWidth = 0.26; g.beginPath(); g.ellipse(0, 0.04, 0.36, 0.6, 0.28, 0, 7); g.stroke(); g.restore();
}
// The map of all lines. Line 0 is crossed out.
const net = () => canvasTexture(1024, 384, (g) => {
  g.fillStyle = '#d9d4bd'; g.fillRect(0, 0, 1024, 384); const r = dice(12); for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.6 ? 'rgba(60,50,30,.1)' : 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(r() * 1024, r() * 384, r() * 50, r() * 30, 0, 0, 7); g.fill(); }
  g.lineWidth = 15; g.lineJoin = 'round'; const way = (c, p) => { g.strokeStyle = c; g.beginPath(); for (const q of p) g.lineTo(...q); g.stroke(); g.lineWidth = 5; for (const [x, y] of p) { g.fillStyle = '#fff'; g.strokeStyle = '#191a18'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.stroke(); } g.lineWidth = 15; };
  way('#c0483a', [[60, 320], [220, 320], [340, 200], [620, 200], [760, 60], [960, 60]]); way('#2f87a2', [[60, 80], [240, 80], [480, 320], [720, 320], [820, 220], [980, 220]]); way('#2d9466', [[160, 30], [160, 200], [300, 340], [900, 340]]);
  way('#d6a414', [[340, 360], [340, 200], [470, 70], [560, 70]]); g.lineWidth = 12; g.strokeStyle = '#191a18'; for (const [x, y] of [[405, 135], [340, 285], [520, 70]]) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x - 20, y - 20 * s); g.lineTo(x + 20, y + 20 * s); g.stroke(); }
  badge(g, 640, 82, 52, '#191a18', YELLOW); g.strokeStyle = '#191a18'; g.lineWidth = 14; g.strokeRect(7, 7, 1010, 370);
});

function floor(g, { W, H, X, Z, PX, r }) {
  const T = PX, pick = ['#4c5245', '#454b40', '#525849', '#4a4f46', '#3f453b'];
  for (let x = 0; x < W; x += T) for (let y = 0; y < H; y += T) { // tiles of one metre
    const q = r(), dark = ((x / T | 0) + (y / T | 0)) % 2; g.globalAlpha = dark ? 0.75 : 0.95; g.fillStyle = q < 0.03 ? '#171a16' : pick[Math.floor(r() * 5)]; g.fillRect(x + 1.5, y + 1.5, T - 3, T - 3);
    g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,225,.08)'; g.fillRect(x + 1.5, y + 1.5, T - 3, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 1.5, y + T - 5, T - 3, 3);
    if (q > 0.93) { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + r() * T, y); g.lineTo(x + T * (0.3 + r() * 0.4), y + T * (0.3 + r() * 0.4)); g.lineTo(x + T, y + r() * T); g.stroke(); }
  }
  for (const s of [-1, 1]) { // bands of green mosaic along both walls
    for (let x = 0; x < W; x += 14) for (let k = 0; k < 4; k++) { g.fillStyle = ['#1f5a47', '#2a6f58', '#184838', '#8a8a6c'][Math.floor(r() * 3.25)]; g.fillRect(x + 1, Z(s * (FIELD.z - 1.1)) - 28 + k * 14 + 1, 12, 12); }
    // studs that feet can feel, in front of the edge of the platform
    g.fillStyle = '#5f5c4c'; g.fillRect(X(s * 3) - 22, 0, 44, H); g.fillStyle = '#3f3c31'; for (let y = 6; y < H; y += 14) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(X(s * 3) - 14 + k * 14, y, 4, 0, 7); g.fill(); }
  }
  // the map of the lines runs through the floor as inlaid bands
  g.lineJoin = 'round'; g.globalAlpha = 0.42;
  const band = (c, p) => { for (const s of [-1, 1]) { g.strokeStyle = c; g.lineWidth = 17; g.beginPath(); for (const [x, z] of p) g.lineTo(X(x * s), Z(z * s)); g.stroke(); g.fillStyle = '#d8d6c4'; g.strokeStyle = '#191b18'; g.lineWidth = 6; for (const [x, z] of p.slice(1, -1)) { g.beginPath(); g.arc(X(x * s), Z(z * s), 15, 0, 7); g.fill(); g.stroke(); } } };
  band(LINES[0], [[3.5, -7], [8, -7], [11, -4], [20, -4], [24, -8], [FIELD.x, -8]]); band(LINES[1], [[3.5, 8], [7, 8], [12, 3], [17, 3], [22, 8], [FIELD.x, 8]]); band(LINES[2], [[3.5, -10], [14, -10], [18, -6], [18, 4], [13, 9], [5, 9]]);
  g.globalAlpha = 1;
  for (const s of [-1, 1]) { // name of the station, upright for the team that defends this half
    g.save(); g.translate(X(s * 10), Z(0)); g.rotate(s < 0 ? Math.PI / 2 : -Math.PI / 2); g.globalAlpha = 0.5; badge(g, -PX * 5, 0, PX * 1.35, '#e6c14a'); g.font = `900 ${PX * 2.5}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e6c14a'; g.fillText('LINIE 0', PX * 1.6, 0, PX * 9.5);
    g.globalAlpha = 0.3; g.font = `700 ${PX * 0.62}px "Courier New",monospace`; g.fillStyle = '#e8e4cf'; g.fillText('ENDSTATION. HIER STEIGT KEINER AUS.', PX * 0, PX * 2, PX * 13); g.restore();
  }
  for (let i = 0; i < 1100; i++) { g.fillStyle = r() < 0.8 ? 'rgba(14,13,9,.15)' : 'rgba(190,175,130,.06)'; const s = 5 + r() * 70; g.beginPath(); g.ellipse(r() * W, r() * H, s, s * 0.5, r() * 3, 0, 7); g.fill(); } // dirt
  for (let i = 0; i < 90; i++) { g.save(); g.translate(r() * W, r() * H); g.rotate(r() * 6); g.fillStyle = ['#b9b29a', '#8d4438', '#5f7f7a', '#c9c3a8'][i % 4]; g.globalAlpha = 0.5; g.fillRect(0, 0, 5 + r() * 15, 4 + r() * 8); g.restore(); } // old tickets
  // the lamps leave pools of warm light, the corners stay dark
  const pool = (x, z, s, c) => { const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), s * PX); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); };
  g.globalCompositeOperation = 'soft-light'; for (const x of [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5]) for (const z of [-9, 9]) pool(x, z, 6.5, 'rgba(255,236,170,.85)');
  g.globalCompositeOperation = 'source-over'; for (const x of [-18, -9, 9, 18]) for (const z of [-12, 0, 12]) pool(x, z, 4.5, 'rgba(4,6,4,.3)');
}

export default {
  theme: {
    back: '#0b0d0c', fog: ['#1b211b', 48, 112], hemi: ['#e4eed8', '#4a4a38', 1.05], sun: ['#fff0cc', 1.2],
    base: '#262a23', paint: 'rgba(0,0,0,0)', word: '', grid: '#0d1411', wall: GREEN, post: YELLOW, lamp: CREAM, ground: '#171a17', stand: '#23271f', visors: [YELLOW, GREEN, CREAM],
    gate: 2.4, gloss: 0x08080a, floor, // gate: the wall is open here for the train
  },
  build({ root, solid, r, spots }) {
    clearGate(spots);
    const b = new Builder(), X = FIELD.x, Z = FIELD.z;
    const free = (x, s) => Math.abs(x) > 4 && ![-16, -7, 8].some((c) => Math.abs(x - c * s) < 1.7);
    for (const s of [-1, 1]) {
      for (const x of [-26, -20.5, -12, -4.6, 4.6, 12, 20.5, 26]) if (free(x, s)) { // tiled pillars between the wall and the stands
        const z = s * (Z + 1.55); b.box(1, 5.4, 1, { color: '#8f957f', at: [x, 2.7, z] }); b.box(1.1, 1.3, 1.1, { color: '#1f5a47', at: [x, 0.65, z] }); b.box(1.14, 0.12, 1.14, { color: '#d9d4bd', at: [x, 1.36, z] });
        for (let i = 0; i < 4; i++) b.box(1.08, 0.16, 1.08, { color: i % 2 ? '#15150f' : '#d6a414', at: [x, 2 + i * 0.16, z] });
        b.box(1.5, 0.35, 1.5, { color: '#5c6354', at: [x, 5.5, z] }); b.box(0.5, 0.12, 2.2, { color: '#24271f', at: [x, 5.75, z - s * 1] }); b.box(0.42, 0.1, 1.5, { color: glow(CREAM, 1.5), at: [x, 5.66, z - s * 1.4] });
      }
      for (const x of [-22, 13, 17]) if (free(x, s)) { // benches
        const z = s * (Z + 1.5); for (let k = 0; k < 3; k++) b.box(2.6, 0.08, 0.2, { color: '#8a5a32', at: [x * s, 0.5, z - 0.25 + k * 0.25] }); for (const e of [-1, 1]) b.box(0.12, 0.5, 0.7, { color: '#2b2f29', at: [x * s + e, 0.25, z] }); }
      // behind the stands: the wall of the tunnel
      b.box(X * 2 + 16, 6, 0.6, { color: '#3b4238', at: [0, 2, s * (Z + 8.3)] }); b.box(X * 2 + 16, 0.5, 0.7, { color: '#1f5a47', at: [0, 3.6, s * (Z + 8.25)] });
      // behind the goals: gates for tickets, machines, the back wall
      for (let i = 0; i < 9; i++) {
        const z = (i - 4) * 2.35, x = s * (X + 2.35); b.box(1.5, 1, 0.42, { color: '#6f766c', at: [x, 0.5, z] }); b.box(1.56, 0.1, 0.48, { color: '#aeb5a6', at: [x, 1.03, z] }); b.box(0.5, 0.03, 0.2, { color: glow(i % 3 ? GREEN : '#ff4a3a', 1.3), at: [x - s * 0.4, 1.1, z] });
        if (i < 8) for (const k of [-1, 1]) b.box(0.08, 0.7, 0.72, { color: '#c9a21e', at: [x + s * 0.3, 0.65, z + 1.18 + k * 0.42], rot: [0, k * s * (r() < 0.3 ? 1.1 : 0.25), 0] });
      }
      b.box(0.6, 5, Z * 2 + 17, { color: '#4a5246', at: [s * (X + 8.3), 1.6, 0] });
      for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const z = e * (12.4 + i * 1.6), x = s * (X + 6.8); b.box(1, 2.2, 1.3, { color: i ? '#8a3a30' : '#2c5f78', at: [x, 1.1, z] }); b.box(0.5, 0.05, 1, { color: glow(i ? YELLOW : '#9fe4ff', 0.9), at: [x - s * 0.2, 2.23, z] }); b.box(0.05, 0.8, 0.9, { color: glow(i ? YELLOW : '#9fe4ff', 0.7), at: [x - s * 0.52, 1.4, z] }); }
    }
    const hall = new THREE.Mesh(b.build(), solid()); hall.receiveShadow = true; root.add(hall);

    const board = canvasTexture(1024, 384, (g) => { g.fillStyle = '#10140f'; g.fillRect(0, 0, 1024, 384); g.strokeStyle = YELLOW; g.lineWidth = 12; g.strokeRect(14, 14, 996, 356); badge(g, 190, 192, 118, '#10140f', YELLOW); g.fillStyle = YELLOW; g.textBaseline = 'middle'; g.font = '900 150px "Arial Black",Impact,sans-serif'; g.fillText('LINIE 0', 350, 160, 620); g.fillStyle = '#e8e4cf'; g.font = '700 48px "Courier New",monospace'; g.fillText('FÄHRT NICHT. FÄHRT DOCH.', 354, 290, 610); });
    const exit = sign('NOTAUSGANG', GREEN, 'ZUGEMAUERT SEIT 2061'), plan = net();
    for (const e of [-1, 1]) for (const [map, z, w, h] of [[board, 0, 9, 3.4], [plan, -8.6, 7.4, 2.8], [exit, 8.6, 7, 2.6]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: map === plan ? '#a8a898' : '#ffffff' })); m.position.set(e * (X + 6.2), 2.9, e * z); m.rotation.order = 'YXZ'; m.rotation.y = -e * Math.PI / 2; m.rotation.x = -0.85; root.add(m); }

    // dust in the light of the lamps: open cones that fade out towards the floor
    const p = [], c = [], ix = [], col = linear('#ffe9ae'), N = 14;
    for (const s of [-1, 1]) for (const x of [-20.5, -12, -4.6, 4.6, 12, 20.5]) { const k = p.length / 3; for (let i = 0; i <= N; i++) for (const [q, y, rad, z] of [[1, 5.6, 0.35, Z + 0.2], [0, 0.05, 3.1, Z - 2.6]]) { const a = i / N * Math.PI * 2; p.push(x + Math.cos(a) * rad, y, s * (z + Math.sin(a) * rad)); c.push(col.r * q, col.g * q, col.b * q); } for (let i = 0; i < N; i++) { const a = k + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); cg.setIndex(ix);
    const cones = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); root.add(cones);
    const D = 260, at = new Float32Array(D * 3); for (let i = 0; i < D; i++) at.set([(r() - 0.5) * 56, 0.5 + r() * 9, (r() - 0.5) * 30], i * 3);
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(at, 3)); const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: linear('#ffe9ae'), size: 0.09, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); root.add(dust);
    let wind = 0;
    return {
      event(e) { if (e.type === 'train') wind = e.dir < 0 ? -1 : 1; },
      update(dt, { calm, low, clock }) { // the whole cloud drifts, so no point has to move alone
        cones.visible = dust.visible = !low; wind *= Math.exp(-dt * 0.9); if (calm) return;
        dust.position.set(Math.sin(clock * 0.13) * 1.6, Math.sin(clock * 0.21) * 0.5, Math.cos(clock * 0.17) * 1.6 + wind * 5);
      },
    };
  },
};
