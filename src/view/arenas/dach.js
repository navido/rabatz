// Dach 44: a roof at night, a city in the rain.
import * as THREE from 'three';
import { FIELD } from '../../shared/constants.js';
import { canvasTexture } from '../geo.js';
import { dice, sign } from '../tools.js';

const AMBER = '#ffab2e';
const facade = () => canvasTexture(256, 512, (g) => {
  const r = dice(5); g.fillStyle = '#05060d'; g.fillRect(0, 0, 256, 512);
  for (let y = 6; y < 512; y += 14) for (let x = 6; x < 256; x += 12) if (r() < 0.32) { g.fillStyle = ['#ffcf7a', '#7fd6ff', '#ff6fb0', '#8f7dff', '#fff1c9'][Math.floor(r() * 5)]; g.globalAlpha = 0.25 + r() * 0.75; g.fillRect(x, y, 7, 7); }
  g.globalAlpha = 1;
});

export default {
  theme: {
    back: '#0a0816', fog: ['#1a1038', 40, 95], hemi: ['#b4c0ff', '#6a3a78', 1.05], sun: ['#e6ecff', 1.25],
    base: '#262a3b', paint: 'rgba(255,255,255,.13)', word: 'RABATZ', grid: '#3a2c9c', wall: '#8b5cff', post: AMBER, lamp: '#bfe9ff', ground: '#141623', stand: '#1b1e2d', visors: [AMBER, '#bfe9ff', '#8b5cff'],
  },
  build({ root, teams, r }) {
    // the city far below and around
    const windows = facade(); windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
    const wall = new THREE.MeshBasicMaterial({ map: windows });
    for (let i = 0; i < 44; i++) { const a = i * 0.1428 * Math.PI * 1.01, far = 46 + (i % 4) * 9 + r() * 5, w = 5 + r() * 6, h = 24 + r() * 26; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), wall); m.position.set(Math.cos(a) * far * 1.15, -20 + r() * 12 - (Math.abs(Math.sin(a)) < 0.4 ? 0 : 6), Math.sin(a) * far); root.add(m); }
    // the signs stand behind both goals, so both teams see them upright
    for (const e of [-1, 1]) for (const [text, small, color, z] of [['KLONFIX', 'NEU IN 6 SEKUNDEN', teams[1].color, -9], ['RABATZ', 'DACH 44 / JEDE NACHT', AMBER, 0], ['NUDEL+', 'HEISS. BILLIG. FRAG NICHT.', teams[0].color, 9]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ map: sign(text, color, small) })); m.position.set(e * (FIELD.x + 6.6), 2.6, e * z); m.rotation.order = 'YXZ'; m.rotation.y = -e * Math.PI / 2; m.rotation.x = -0.85; root.add(m);
    }
    // rain: thin lines that fall again and again
    const N = 650, drops = new Float32Array(N * 6), fall = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (r() - 0.5) * 70, y = r() * 20, z = (r() - 0.5) * 36; drops.set([x, y, z, x + 0.05, y + 0.7, z], i * 6); fall[i] = 19 + r() * 9; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(drops, 3).setUsage(THREE.DynamicDrawUsage)); const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#7f92d6', transparent: true, opacity: 0.32 })); rain.frustumCulled = false; root.add(rain);
    return {
      update(dt) {
        for (let i = 0; i < N; i++) { const k = i * 6; let y = drops[k + 1] - fall[i] * dt; if (y < 0) y += 20; drops[k + 1] = y; drops[k + 4] = y + 0.7; } rg.attributes.position.needsUpdate = true;
      },
    };
  },
};
