// One thumb that pushes the crew to the left and right, anywhere on the screen. Also keys and a gamepad.
import { ROAD } from '../shared/shift.js';

const KEYS = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }, PACE = 12;
const WAY = 11.6 * 1.25; // the whole width of the screen moves the crew a little further than the road is wide

export function createSlide(root) {
  const doc = root.ownerDocument, win = doc.defaultView, layer = doc.createElement('div'), keys = new Set();
  let on = false, finger = null, last = 0, x = 0, start = false, onPause = () => {};
  layer.className = 'pad-layer'; layer.dataset.slide = ''; layer.hidden = true; root.appendChild(layer);
  const add = (v) => { x = Math.max(-ROAD.half, Math.min(ROAD.half, x + v)); };
  layer.addEventListener('pointerdown', (e) => { if (!on || finger !== null) return; e.preventDefault(); finger = e.pointerId; last = e.clientX; });
  win.addEventListener('pointermove', (e) => { if (finger !== e.pointerId) return; add((e.clientX - last) / Math.min(win.innerWidth, win.innerHeight * 0.6) * WAY); last = e.clientX; });
  for (const t of ['pointerup', 'pointercancel']) win.addEventListener(t, (e) => { if (finger === e.pointerId) finger = null; });
  for (const t of ['contextmenu', 'selectstart', 'touchstart', 'touchmove']) layer.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  win.addEventListener('keydown', (e) => {
    if (!on) return;
    if (e.code === 'Escape' || e.code === 'Space') { e.preventDefault(); onPause(); } else if (Object.hasOwn(KEYS, e.code)) { e.preventDefault(); keys.add(e.code); }
  });
  win.addEventListener('keyup', (e) => keys.delete(e.code));
  const clear = () => { keys.clear(); finger = null; }; win.addEventListener('blur', clear);
  return {
    set onPause(fn) { onPause = fn; },
    setEnabled(v) { on = v; layer.hidden = !v; if (!v) clear(); },
    reset() { x = 0; },
    read(dt) {
      let way = 0; for (const k of keys) way += KEYS[k];
      const p = on ? [...(win.navigator.getGamepads?.() || [])].find((q) => q?.connected) : null;
      if (p) { const a = p.axes[0] || 0; if (Math.abs(a) > 0.18) way += a; if (p.buttons[14]?.pressed) way--; if (p.buttons[15]?.pressed) way++; if (p.buttons[9]?.pressed && !start) onPause(); start = !!p.buttons[9]?.pressed; }
      add(Math.max(-1, Math.min(1, way)) * PACE * dt); return { x };
    },
  };
}
