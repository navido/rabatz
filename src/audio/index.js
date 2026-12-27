// Sound with the Web Audio API, no network. Five short CC0 recordings, everything else is made here. Without AudioContext all calls do nothing.
const SAMPLES = typeof __SAMPLES__ === 'undefined' ? {} : __SAMPLES__;
// The own tune, sixteen steps per bar, as half tones above the key note. null = rest.
export const BASS = [0, 0, null, 0, 0, null, 3, null, 0, 0, null, 0, -2, null, 1, null];
export const LEAD = [[12, null, null, 15, null, null, 13, null, null, null, 12, null, 8, null, null, null], [7, null, null, null, 8, null, null, 10, null, null, null, null, 13, null, 12, null]];
const KEYS = [0, 0, -4, 1]; // the key note moves every two bars

export function createAudio() {
  const win = globalThis.window;
  let ctx = null, master = null, noiseBuffer = null, on = true, music = false, fast = false, next = 0, beat = 0;
  const buffers = {};
  function unlock() {
    const AC = win?.AudioContext || win?.webkitAudioContext;
    if (!on || !AC) return;
    if (!ctx) {
      try { if (win.navigator.audioSession) win.navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
      try { ctx = new AC(); } catch { return; }
      master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14;
      master.gain.value = 1.3; master.connect(comp); comp.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      for (const [k, v] of Object.entries(SAMPLES)) {
        try { ctx.decodeAudioData(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)).buffer, (b) => { buffers[k] = b; }, () => {})?.catch?.(() => {}); } catch { /* synthetic sound */ }
      }
    }
    if (ctx.state !== 'running' && !win.document.hidden) ctx.resume()?.catch?.(() => {});
  }
  for (const t of ['pointerup', 'touchend', 'keydown']) win?.addEventListener(t, unlock, { capture: true, passive: true });
  win?.document.addEventListener('visibilitychange', () => { if (!ctx) return; if (win.document.hidden) ctx.suspend()?.catch?.(() => {}); else unlock(); });

  const ready = () => ctx && on && ctx.state === 'running';
  function env(v, d, at) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + d); g.connect(master); return g; }
  function tone(f, d, { to, v = 0.12, type = 'sine', at = 0 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    o.connect(env(v, d, t)); o.start(t); o.stop(t + d + 0.05);
  }
  function hiss(d, { f = 1200, to, v = 0.12, q = 0.8, at = 0 } = {}) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), k = ctx.createBiquadFilter();
    s.buffer = noiseBuffer; k.type = 'bandpass'; k.Q.value = q; k.frequency.setValueAtTime(f, t); if (to) k.frequency.exponentialRampToValueAtTime(to, t + d);
    s.connect(k); k.connect(env(v, d, t)); s.start(t, Math.random() * 0.3); s.stop(t + d + 0.05);
  }
  function play(name, v = 0.5, rate = 1, at = 0) {
    if (!buffers[name]) return false;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[name]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(master); s.start(ctx.currentTime + at);
    return true;
  }
  const cheer = (v) => { hiss(1.6, { f: 800, to: 1300, v: 0.22 * v, q: 0.5 }); for (let i = 0; i < 10 * v; i++) play(i % 2 ? 'clap1' : 'clap2', 0.35, 0.9 + Math.random() * 0.3, 0.2 + Math.random() * 1.2); };
  const horn = (list, step = 0.11, v = 0.1) => list.forEach((n, i) => { tone(131 * 2 ** (n / 12), 0.22, { type: 'sawtooth', v: v * 0.6, at: i * step }); tone(262 * 2 ** (n / 12), 0.2, { type: 'triangle', v, at: i * step }); });
  const sounds = {
    start: () => { if (!play('whistle', 0.5)) tone(2300, 0.25, { v: 0.06 }); },
    pass: () => hiss(0.13, { f: 600, to: 1500 }),
    shot: (e) => { hiss(0.25, { f: 400, to: 2600, v: 0.25 }); tone(150 + 60 * (e.power || 0), 0.12, { to: 60, v: 0.2 }); },
    catch: () => tone(230, 0.07, { to: 130, v: 0.16 }),
    dash: () => hiss(0.18, { f: 300, to: 900, v: 0.14 }),
    slam: () => { tone(140, 0.22, { to: 38, v: 0.5 }); hiss(0.12, { f: 380, v: 0.5 }); hiss(0.05, { f: 2600, v: 0.25, at: 0.02 }); },
    smash: () => { tone(200, 0.3, { to: 35, v: 0.55 }); hiss(0.16, { f: 900, to: 200, v: 0.55 }); hiss(0.07, { f: 4200, v: 0.3 }); },
    ko: () => { tone(90, 0.6, { to: 28, v: 0.6 }); hiss(0.5, { f: 1500, to: 160, v: 0.5 }); for (let i = 0; i < 6; i++) tone(700 + Math.random() * 1600, 0.12, { type: 'triangle', v: 0.06, at: 0.12 + Math.random() * 0.5 }); cheer(0.7); },
    shock: () => { for (let i = 0; i < 6; i++) hiss(0.035, { f: 3000 + Math.random() * 2500, v: 0.4, at: i * 0.05 }); tone(100, 0.32, { type: 'sawtooth', v: 0.16 }); },
    printed: () => { for (let i = 0; i < 5; i++) tone(300 + i * 90, 0.05, { type: 'square', v: 0.03, at: i * 0.05 }); },
    wall: () => { hiss(0.09, { f: 3400, v: 0.2 }); tone(100, 0.12, { type: 'sawtooth', v: 0.07 }); },
    bounce: () => tone(170, 0.08, { to: 80, v: 0.13 }),
    post: () => { tone(420, 0.3, { type: 'triangle', v: 0.15 }); tone(633, 0.25, { type: 'triangle', v: 0.08 }); },
    save: () => { hiss(0.09, { f: 1400, v: 0.35 }); tone(200, 0.12, { to: 80, v: 0.25 }); cheer(0.4); },
    block: () => { hiss(0.08, { f: 900, v: 0.3 }); tone(180, 0.1, { to: 80, v: 0.2 }); },
    coil: () => { if (!play('drum', 1.1, 1.1)) tone(95, 0.6, { to: 55, v: 0.5 }); hiss(0.35, { f: 3200, to: 900, v: 0.22 }); tone(110, 0.4, { to: 440, v: 0.09, type: 'sawtooth' }); },
    rabatz: () => { horn([0, 4, 7, 9, 12, 16], 0.07); for (let i = 0; i < 4; i++) play('drum', 0.8, 1.2, i * 0.12); },
    hot: () => { hiss(0.4, { f: 2500, to: 600, v: 0.25 }); tone(700, 0.25, { to: 200, v: 0.1, type: 'triangle' }); },
    itemUp: () => tone(500, 0.2, { to: 1000, v: 0.06 }),
    item: () => horn([7, 12, 16], 0.06, 0.07),
    switch: () => tone(700, 0.05, { v: 0.05 }),
    goal: (e) => { horn(e.points > 1 ? [0, 7, 12, 7, 12, 16] : [0, 7, 12, 16]); cheer(1); },
    golden: () => { play('whistle', 0.5); horn([12, 11, 12], 0.14); },
    end: () => { if (!play('whistleLong', 0.5)) tone(2300, 0.8, { v: 0.06 }); horn([0, 4, 7, 12, 7, 12], 0.15); cheer(1); },
    click: () => tone(520, 0.05, { to: 760, v: 0.07, type: 'triangle' }),
  };
  return {
    unlock,
    setOn(v) { on = v; if (master) master.gain.value = v ? 1.3 : 0; if (v) unlock(); },
    event(e) { if (ready() && Object.hasOwn(sounds, e.type)) sounds[e.type](e); },
    music(playing, hurry = false) { if (playing && !music) next = 0; music = playing; fast = hurry; },
    update() { // plans the next notes a little ahead
      if (!ready() || !music) return;
      const t = ctx.currentTime;
      if (next < t) next = t + 0.05;
      while (next < t + 0.2) {
        const i = beat % 16, bar = Math.floor(beat / 16), key = 55 * 2 ** (KEYS[Math.floor(bar / 2) % 4] / 12), at = next - t, low = BASS[i], high = bar % 4 > 1 ? LEAD[bar % 2][i] : null;
        if (low !== null) { tone(key * 2 ** (low / 12), 0.13, { type: 'sawtooth', v: 0.07, at }); tone(key * 2 ** (low / 12) * 1.006, 0.13, { type: 'square', v: 0.035, at }); }
        if (high !== null) { tone(key * 4 * 2 ** (high / 12), 0.3, { type: 'sawtooth', v: 0.016, at }); tone(key * 4.03 * 2 ** (high / 12), 0.3, { type: 'sawtooth', v: 0.016, at }); }
        if (i % 4 === 0) tone(120, 0.14, { to: 40, v: 0.26, at }); // kick
        if (i % 8 === 4) hiss(0.13, { f: 1700, v: 0.14, at });
        if (i % 2) hiss(0.03, { f: 8000, v: 0.03, at });
        next += fast ? 0.108 : 0.125; beat++;
      }
    },
  };
}
