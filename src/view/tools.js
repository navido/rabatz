// Small helpers for everything around the field.
import { canvasTexture } from './geo.js';

// Chance that is the same every time
export const dice = (seed) => { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; };
// A shining sign with one big word and a small line
export const sign = (text, color, small) => canvasTexture(512, 192, (g) => {
  g.fillStyle = '#07060f'; g.fillRect(0, 0, 512, 192); g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(10, 10, 492, 172);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Arial Black",Impact,sans-serif'; g.fillText(text, 256, small ? 80 : 100, 460);
  if (small) { g.font = '700 32px "Courier New",monospace'; g.fillText(small, 256, 148, 460); }
});

// Gives the graphics memory of everything below this node back.
export function free(node) {
  node.traverse((o) => {
    o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose();
    for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) u.value.dispose(); m.dispose(); }
  });
}
