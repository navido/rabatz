// Turns fingers, keys and gamepads into the input of the sim: { x, z, a, b, c, hold }.
const RADIUS = 46, DEAD = 0.18;
const KEYS = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', a: 'KeyF', b: 'KeyG', c: 'KeyH' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', a: 'KeyO', b: 'KeyP', c: 'KeyI' },
];

// Screen direction (x right, y down) -> direction on the field. Up on the screen is the way to the other goal.
// turned: the camera stands behind the other team. "+ 0" keeps -0 out of the data.
export const toField = (x, y, turned) => (turned ? { x: y, z: -x + 0 } : { x: -y + 0, z: x });

export function createInput(root) {
  const doc = root.ownerDocument, win = doc.defaultView, layer = doc.createElement('div');
  layer.className = 'pad-layer'; layer.hidden = true;
  layer.innerHTML = '<button type="button" class="act b"></button><button type="button" class="act a"></button><button type="button" class="act c"></button><div class="stick"><i></i></div>';
  root.appendChild(layer);
  const [bEl, aEl, cEl, stick] = layer.children, knob = stick.firstChild;
  const s = { finger: null, ox: 0, oy: 0, x: 0, y: 0, a: 0, b: 0, c: 0 }, pad = { x: 0, y: 0, a: false, b: false, c: false, start: false }, keys = new Set(), holds = new Set();
  let on = false, onPause = () => {}, label = '';

  const press = (k, id) => { s[k]++; if (k === 'b') holds.add(id); };
  const dropStick = () => { s.finger = null; s.x = s.y = 0; stick.classList.remove('on'); };
  function stickTo(e) {
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
    const l = Math.hypot(dx, dy);
    if (l > RADIUS) { s.ox += dx * (1 - RADIUS / l); s.oy += dy * (1 - RADIUS / l); dx *= RADIUS / l; dy *= RADIUS / l; } // the base follows the thumb
    s.x = dx / RADIUS; s.y = dy / RADIUS;
    stick.style.transform = `translate(${s.ox}px,${s.oy}px)`; knob.style.transform = `translate(${dx}px,${dy}px)`;
  }
  layer.addEventListener('pointerdown', (e) => {
    if (!on) return;
    e.preventDefault();
    const b = e.target.closest('.act');
    try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* there was none */ }
    if (b) { press(b === bEl ? 'b' : b === aEl ? 'a' : 'c', e.pointerId); b.classList.add('on'); return; }
    if (s.finger !== null) return;
    s.finger = e.pointerId; s.ox = e.clientX; s.oy = e.clientY; stick.classList.add('on'); stickTo(e);
  });
  win.addEventListener('pointermove', (e) => { if (s.finger === e.pointerId) stickTo(e); });
  const up = (e) => {
    if (s.finger === e.pointerId) { dropStick(); return; }
    cEl.classList.remove('on'); holds.delete(e.pointerId); if (!holds.size) bEl.classList.remove('on'); aEl.classList.remove('on');
  };
  for (const t of ['pointerup', 'pointercancel']) win.addEventListener(t, up);
  for (const t of ['contextmenu', 'selectstart', 'touchstart', 'touchmove']) layer.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  win.addEventListener('keydown', (e) => {
    if (!on || e.target?.closest?.('input,textarea')) return;
    if (e.code === 'Escape' || e.code === 'Space') { e.preventDefault(); onPause(); return; }
    for (const k of KEYS) {
      if (!Object.values(k).includes(e.code)) continue;
      e.preventDefault(); if (e.repeat) return;
      keys.add(e.code);
      if (e.code === k.a) press('a', e.code);
      if (e.code === k.b) press('b', e.code);
      if (e.code === k.c) press('c', e.code);
    }
  });
  win.addEventListener('keyup', (e) => { keys.delete(e.code); holds.delete(e.code); });
  const clear = () => { keys.clear(); holds.clear(); dropStick(); for (const b of [aEl, bEl, cEl]) b.classList.remove('on'); };
  win.addEventListener('blur', clear);

  function readPad() {
    const p = [...(win.navigator.getGamepads?.() || [])].find((q) => q?.connected);
    pad.x = pad.y = 0; if (!p) return;
    const down = (...list) => list.some((k) => p.buttons[k]?.pressed);
    pad.x = (p.axes[0] || 0) + (down(15) ? 1 : 0) - (down(14) ? 1 : 0); pad.y = (p.axes[1] || 0) + (down(13) ? 1 : 0) - (down(12) ? 1 : 0);
    for (const [k, now] of [['a', down(0, 3)], ['b', down(1, 2, 7)], ['c', down(4, 5, 6)]]) { if (now && !pad[k]) press(k, 'pad'); if (!now && k === 'b') holds.delete('pad'); pad[k] = now; }
    if (down(9) && !pad.start) onPause();
    pad.start = down(9);
  }

  return {
    set onPause(fn) { onPause = fn; },
    setEnabled(v) { on = v; layer.hidden = !v; if (!v) clear(); },
    read(turned = false) {
      if (on) readPad();
      const has = (dir) => KEYS.some((k) => keys.has(k[dir]));
      let x = s.x + pad.x + (has('right') ? 1 : 0) - (has('left') ? 1 : 0), y = s.y + pad.y + (has('down') ? 1 : 0) - (has('up') ? 1 : 0);
      const l = Math.hypot(x, y);
      if (l < DEAD) x = y = 0; else if (l > 1) { x /= l; y /= l; }
      return { ...toField(x, y, turned), a: s.a, b: s.b, c: s.c, hold: holds.size > 0 };
    },
    // names of the buttons: with the ball "pass" and "throw", without it "switch" and "ram", or "save" while a throw flies at the own goal
    label(a, b, c) { if (label === `${a}|${b}|${c}`) return; label = `${a}|${b}|${c}`; aEl.textContent = a; bEl.textContent = b; cEl.textContent = c; },
    tired(v) { cEl.classList.toggle('tired', v); }, // the sprint needs a rest
    color(c, ink) { layer.style.setProperty('--c', c); layer.style.setProperty('--ink', ink); },
  };
}
