// All sounds of the match and the menu as recipes. `s` is one voice, its pitch already differs a little from the last time.
//   s.tone(f, seconds, { to, v, type, at, a })  s.hiss(seconds, { f, to, v, q, at, a })  s.hit(drum, { v, rate, at })
//   s.play(recording, { v, rate, at }) -> false if it is missing   s.roar(seconds, { v, rate, at, a }) the crowd   s.sweep(from, to, seconds) moves the voice
// g: loudness of the whole recipe. p: weight, light sounds give way when too many play. max: how many of this kind at once. gap: seconds between two of them.
// duck: how much the music steps back. joy: how much the crowd likes it. tuned: no change of pitch. bus: 'crowd' or 'effects'.
const { random } = Math;
const num = (v, low, high, other) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : other); // events may come from the other phone
const half = (n) => 2 ** (n / 12);

// Brass of our own: two bent saws and a triangle. list: half tones above A, one after the other. An entry may be a chord.
function brass(s, list, { step = 0.11, v = 0.1, len = 0.2, at = 0, key = 220, hold = 0.5 } = {}) {
  list.forEach((entry, i) => {
    if (entry === null) return;
    const chord = [].concat(entry), d = i === list.length - 1 ? hold : len, w = v / Math.sqrt(chord.length);
    for (const n of chord) { const f = key * half(n), t = at + i * step; s.tone(f * 0.996, d, { type: 'sawtooth', v: w * 0.5, at: t, a: 0.012 }); s.tone(f * 1.004, d, { type: 'sawtooth', v: w * 0.5, at: t, a: 0.012 }); s.tone(f / 2, d, { type: 'triangle', v: w * 1.2, at: t }); }
  });
}
const bells = (s, list, { step = 0.07, v = 0.08, at = 0, key = 880, len = 0.5 } = {}) => list.forEach((n, i) => { const f = key * half(n), t = at + i * step; s.tone(f, len, { v, at: t }); s.tone(f * 2.76, len * 0.4, { v: v * 0.3, at: t }); });
const claps = (s, n, from, to, v = 0.3) => { for (let i = 0; i < n; i++) { const o = { v: v * (0.5 + random() * 0.5), rate: 0.85 + random() * 0.35, at: from + random() * (to - from) }; if (!s.play(i % 2 ? 'clap1' : 'clap2', o)) s.hit('clap', o); } };
const fans = (s, n, at) => { for (let i = 0; i < n; i++) { const f = 1700 + random() * 700, t = at + random() * 0.7; s.tone(f, 0.16, { to: f * 1.35, v: 0.022, at: t, a: 0.03 }); s.tone(f * 1.3, 0.3, { to: f * 0.8, v: 0.022, at: t + 0.17, a: 0.02 }); } };
const crunch = (s, v, at = 0) => { s.hiss(0.09, { f: 1900, to: 500, v, q: 1.6, at }); s.hiss(0.05, { f: 4300, v: v * 0.7, at: at + 0.015 }); };

const items = {
  stim: (s) => { s.tone(330, 0.35, { to: 1320, v: 0.09, type: 'sawtooth' }); for (let i = 0; i < 5; i++) s.tone(660 + i * 110, 0.06, { v: 0.08, type: 'square', at: i * 0.055 }); },
  wreck: (s) => { s.hit('heavy', { v: 0.5, rate: 0.8 }); s.hit('anvil', { v: 0.22, rate: 0.55, at: 0.05 }); s.tone(70, 0.5, { to: 140, v: 0.16, type: 'sawtooth' }); },
  oil: (s) => { for (let i = 0; i < 6; i++) s.tone(170 + random() * 220, 0.13, { to: 420 + random() * 260, v: 0.13, at: i * 0.07 + random() * 0.03 }); s.hiss(0.45, { f: 500, to: 220, v: 0.3, q: 1.5 }); },
  weld: (s) => { for (let i = 0; i < 9; i++) s.hiss(0.04, { f: 3200 + random() * 3000, v: 0.26, at: i * 0.045 + random() * 0.02 }); s.tone(120, 0.42, { type: 'sawtooth', v: 0.1 }); bells(s, [0, 7, 12], { at: 0.4, v: 0.07 }); },
  magnet: (s) => { for (let i = 0; i < 4; i++) s.tone(110, 0.2, { to: 330, v: 0.13, type: 'triangle', at: i * 0.12, a: 0.06 }); s.tone(55, 0.6, { v: 0.16, type: 'sawtooth', a: 0.2 }); },
  wave: (s) => { s.hiss(0.16, { f: 300, to: 3000, v: 0.2, a: 0.12 }); s.hit('heavy', { v: 0.75, rate: 0.9, at: 0.14 }); s.hiss(0.7, { f: 2400, to: 120, v: 0.45, q: 0.5, at: 0.14 }); },
  over: (s) => { s.tone(140, 0.5, { to: 1100, v: 0.08, type: 'square', a: 0.05 }); s.tone(143, 0.5, { to: 1130, v: 0.08, type: 'sawtooth', a: 0.05 }); s.hiss(0.12, { f: 5000, v: 0.25, at: 0.46 }); s.tone(1760, 0.2, { v: 0.07, at: 0.48 }); },
  jam: (s) => { for (let i = 0; i < 9; i++) s.tone(260 + random() * 1500, 0.045, { type: 'square', v: 0.07, at: i * 0.05 }); s.hiss(0.45, { f: 2600, to: 900, v: 0.25, q: 4 }); s.tone(420, 0.35, { to: 90, v: 0.09, type: 'sawtooth', at: 0.3 }); },
};

// The rules of Kanal X sound the same when they are announced and when they start.
const rules = {
  ice: (s, at) => { for (const [i, r] of [1, 1.26, 1.5, 2].entries()) s.hit('glass', { v: 0.2, rate: r, at: at + i * 0.07 }); },
  train: (s, at) => { for (const d of [0, 0.09, 0.26, 0.35]) s.hit('rail', { v: 0.3, at: at + d }); s.tone(311, 0.4, { type: 'sawtooth', v: 0.05, at, a: 0.03 }); s.tone(370, 0.4, { type: 'sawtooth', v: 0.05, at, a: 0.03 }); },
  vents: (s, at) => { s.hiss(0.5, { f: 500, to: 3200, v: 0.32, at, a: 0.2 }); },
};
const ruleOf = (e) => (Object.hasOwn(rules, e.kind) ? rules[e.kind] : null);

export const SOUNDS = {
  // ---- match ----
  start: { g: 0.7, p: 3, max: 1, run: (s) => { if (!s.play('whistle', { v: 0.5 })) s.tone(2300, 0.25, { v: 0.06 }); } },
  pass: { g: 2.6, p: 1, max: 2, run: (s) => { s.hiss(0.14, { f: 600, to: 1700, v: 0.22 }); s.tone(260, 0.06, { to: 180, v: 0.08 }); } },
  shot: { g: 1.5, p: 2, max: 2, run: (s, e) => { const w = num(e.power, 0, 1, 0.5); s.hiss(0.26, { f: 400, to: 2400 + 1400 * w, v: 0.32 + 0.2 * w }); s.tone(160 + 70 * w, 0.14, { to: 55, v: 0.3 + 0.2 * w }); if (w > 0.7) s.hit('slab', { v: 0.24, rate: 1.4 }); } },
  catch: { g: 2.2, p: 1, max: 2, run: (s) => { s.tone(240, 0.07, { to: 130, v: 0.22 }); s.hiss(0.035, { f: 1300, v: 0.24 }); } },
  steal: { g: 2, p: 2, max: 2, run: (s) => { s.hiss(0.1, { f: 2600, to: 900, v: 0.2 }); s.tone(520, 0.09, { to: 780, v: 0.09, type: 'triangle', at: 0.03 }); } },
  dash: { g: 2, p: 1, max: 2, run: (s) => { s.hiss(0.2, { f: 300, to: 1100, v: 0.26, a: 0.04 }); } },
  slam: { g: 1.35, p: 3, max: 3, gap: 0.05, duck: 0.25, joy: 0.12, run: (s) => { s.tone(150, 0.22, { to: 38, v: 0.5 }); s.hit('slab', { v: 0.42, rate: 0.95 }); crunch(s, 0.32); } },
  smash: { g: 1.05, p: 4, max: 3, gap: 0.05, duck: 0.4, joy: 0.2, run: (s) => { s.tone(210, 0.32, { to: 34, v: 0.4 }); s.hit('heavy', { v: 0.36, rate: 1.15 }); s.hit('anvil', { v: 0.16, rate: 0.7 }); s.hit('slab', { v: 0.5 }); crunch(s, 0.8); } },
  ko: {
    g: 0.95, p: 5, max: 3, gap: 0.06, duck: 0.5, joy: 0.45,
    run(s, e) {
      s.hit('heavy', { v: 0.42, rate: 0.85 }); s.hiss(0.5, { f: 1900, to: 260, v: 0.65 }); crunch(s, 0.8, 0.02); s.hit('slab', { v: 0.55, rate: 0.8 });
      for (let i = 0; i < 6; i++) { if (i % 2) s.hit('rail', { v: 0.1, rate: 0.9 + random(), at: 0.14 + random() * 0.5 }); else s.tone(700 + random() * 1600, 0.1, { type: 'triangle', v: 0.05, at: 0.12 + random() * 0.5 }); } // parts fall down
      if (e.by === 'train') { s.hit('anvil', { v: 0.45, rate: 0.42 }); s.hit('slab', { v: 0.5, rate: 0.6, at: 0.03 }); s.tone(311, 0.35, { to: 240, type: 'sawtooth', v: 0.1 }); }
      if (e.by === 'vent') { s.hiss(0.8, { f: 260, to: 1300, v: 0.5, q: 0.5, a: 0.03 }); s.tone(75, 0.5, { to: 40, v: 0.3 }); }
      s.roar(1.4, { v: 0.35, rate: 1.05, at: 0.1, a: 0.15 });
    },
  },
  launch: { g: 1, p: 3, max: 1, run: (s) => { s.hit('heavy', { v: 0.35, rate: 1.3 }); s.tone(120, 0.45, { to: 620, type: 'triangle', v: 0.2 }); s.hiss(0.4, { f: 700, to: 3600, v: 0.26 }); } },
  bank: { g: 1.4, p: 2, max: 1, joy: 0.1, tuned: true, run: (s) => bells(s, [7, 12], { v: 0.06, key: 660, step: 0.06, len: 0.3 }) },
  sling: { g: 1.2, p: 3, max: 2, joy: 0.1, run: (s) => { s.tone(160, 0.28, { to: 760, type: 'sawtooth', v: 0.14 }); s.hiss(0.25, { f: 1200, to: 4200, v: 0.26 }); s.hit('slab', { v: 0.22, rate: 1.5 }); } },
  shock: { g: 1, p: 3, max: 2, joy: 0.12, run: (s) => { for (let i = 0; i < 6; i++) s.hiss(0.035, { f: 3000 + random() * 2500, v: 0.42, at: i * 0.05 }); s.tone(100, 0.32, { type: 'sawtooth', v: 0.18 }); s.tone(1500, 0.1, { to: 300, type: 'square', v: 0.05 }); } },
  printed: { g: 1.6, p: 1, max: 1, run: (s) => { for (let i = 0; i < 5; i++) s.tone(300 + i * 90, 0.05, { type: 'square', v: 0.04, at: i * 0.05 }); s.hiss(0.22, { f: 2200, to: 4200, v: 0.08, at: 0.02 }); } },
  wall: { g: 2.2, p: 1, max: 2, gap: 0.06, run: (s) => { s.hiss(0.09, { f: 3400, v: 0.26 }); s.tone(100, 0.14, { type: 'sawtooth', v: 0.12 }); } },
  bounce: { g: 2.2, p: 0, max: 2, gap: 0.06, run: (s) => { s.tone(180, 0.09, { to: 80, v: 0.24 }); s.hiss(0.02, { f: 1500, v: 0.12 }); } },
  post: { g: 0.8, p: 3, max: 2, duck: 0.2, joy: 0.25, run: (s) => { s.hit('anvil', { v: 0.3, rate: 0.62 }); s.tone(420, 0.35, { type: 'triangle', v: 0.15 }); s.roar(0.9, { v: 0.3, rate: 0.8, a: 0.08 }); } },
  save: { g: 1, p: 4, max: 2, duck: 0.25, joy: 0.35, run: (s) => { s.hiss(0.09, { f: 1400, v: 0.42 }); s.hit('slab', { v: 0.36, rate: 1.2 }); s.tone(200, 0.12, { to: 80, v: 0.28 }); s.roar(1, { v: 0.35, rate: 1, at: 0.06, a: 0.1 }); claps(s, 4, 0.2, 0.9); } },
  block: { g: 1.7, p: 3, max: 2, run: (s) => { s.hiss(0.08, { f: 900, v: 0.4 }); s.tone(180, 0.12, { to: 80, v: 0.3 }); s.hit('rim', { v: 0.2, rate: 0.6 }); } },
  coil: { g: 0.8, p: 3, max: 2, duck: 0.2, joy: 0.15, run: (s) => { if (!s.play('drum', { v: 0.8, rate: 1.1 })) s.hit('heavy', { v: 0.5 }); s.hiss(0.35, { f: 3200, to: 900, v: 0.24 }); s.tone(110, 0.4, { to: 660, v: 0.1, type: 'sawtooth' }); } },
  rabatz: { g: 0.85, p: 5, max: 1, duck: 0.35, joy: 0.4, tuned: true, run: (s) => { brass(s, [0, 3, 7, 10, 12, [12, 15, 19]], { step: 0.075, v: 0.13 }); for (let i = 0; i < 5; i++) if (!s.play('drum', { v: 0.6, rate: 1.2, at: i * 0.1 })) s.hit('tom', { v: 0.4, at: i * 0.1 }); s.hiss(0.6, { f: 400, to: 5000, v: 0.16, a: 0.4 }); } },
  hot: { g: 1.3, p: 2, max: 1, run: (s) => { s.hiss(0.45, { f: 2500, to: 600, v: 0.32 }); s.tone(700, 0.28, { to: 200, v: 0.14, type: 'triangle' }); } },
  itemUp: { g: 1, p: 1, max: 1, tuned: true, run: (s) => bells(s, [0, 7], { v: 0.075, step: 0.09, key: 660, len: 0.35 }) },
  item: { g: 0.95, p: 4, max: 2, duck: 0.15, tuned: true, run: (s, e) => { (Object.hasOwn(items, e.kind) ? items[e.kind] : items.stim)(s); bells(s, [0, 3, 7], { v: 0.05, key: 880, step: 0.05 }); } },
  switch: { g: 3, p: 0, max: 1, bus: 'effects', run: (s) => s.tone(700, 0.05, { to: 900, v: 0.07 }) },
  goal: {
    g: 0.8, p: 6, max: 1, duck: 0.6, joy: 1, tuned: true,
    run(s, e) {
      s.hit('heavy', { v: 0.5 }); s.hit('crash', { v: 0.2 });
      brass(s, e.points > 1 ? [0, 7, 12, 7, 12, [12, 16, 19]] : [0, 7, 12, [12, 16, 19]], { v: 0.15, hold: 0.8 });
      s.roar(2.4, { v: 0.75, rate: 1.1, a: 0.12 }); claps(s, 10, 0.3, 1.9); fans(s, 4, 0.4);
    },
  },
  golden: { g: 0.8, p: 6, max: 1, duck: 0.4, joy: 0.4, tuned: true, run: (s) => { s.play('whistle', { v: 0.5 }); brass(s, [12, 11, [12, 15, 19]], { step: 0.16, at: 0.25, v: 0.14, hold: 0.7 }); s.hit('heavy', { v: 0.4, at: 0.57 }); } },
  end: { g: 0.8, p: 7, max: 1, duck: 0.6, joy: 1, tuned: true, run: (s) => { if (!s.play('whistleLong', { v: 0.5 })) s.tone(2300, 0.8, { v: 0.06 }); brass(s, [0, 4, 7, 12, 7, [12, 16, 19]], { step: 0.15, at: 0.5, v: 0.14, hold: 1.1 }); s.roar(3, { v: 0.6, rate: 1.05, a: 0.3 }); claps(s, 12, 0.6, 2.6); fans(s, 3, 0.8); } },

  // ---- dangers ----
  warn: {
    g: 0.9, p: 6, max: 1, world: true, tuned: true,
    run(s, e) {
      if (e.kind !== 'train') { s.hiss(0.9, { f: 700, to: 3400, v: 0.13, q: 1.2, a: 0.75 }); s.tone(90, 0.9, { to: 150, v: 0.05, type: 'triangle', a: 0.7 }); return; }
      for (const [at, d, v] of [[0, 0.5, 0.13], [0.65, 1.1, 0.16]]) for (const f of [311, 370, 466]) { s.tone(f, d, { type: 'sawtooth', v: v * 0.42, at, a: 0.05, flat: true }); s.tone(f * 1.006, d, { type: 'square', v: v * 0.2, at, a: 0.05, flat: true }); }
      for (const [f, v] of [[2370, 0.022], [3140, 0.016], [4480, 0.012]]) for (let i = 0; i < 6; i++) s.tone(f * (1 + i * 0.006), 0.55, { v: v * (0.4 + i * 0.22), at: i * 0.48, a: 0.24 }); // the rails sing
      s.hiss(3, { f: 140, to: 420, v: 0.5, q: 0.6, a: 2.6 });
      for (let i = 0; i < 7; i++) s.hit('rail', { v: 0.03 + i * 0.022, at: 1.2 + i * 0.25, rate: 0.8 });
    },
  },
  train: {
    g: 0.85, p: 6, max: 1, world: true, duck: 0.55, joy: 0.3, tuned: true,
    run(s, e) {
      const way = e.dir < 0 ? -1 : 1; s.sweep(-0.95 * way, 0.95 * way, 1.2);
      // Doppler: everything falls while the train passes
      for (const f of [311, 370, 466]) s.tone(f * 1.22, 1.3, { to: f * 0.8, bend: 0.45, type: 'sawtooth', v: 0.085, a: 0.12, flat: true });
      s.hiss(1.4, { f: 900, to: 220, v: 0.8, q: 0.4, a: 0.3 }); s.hiss(1.2, { f: 4200, to: 1700, v: 0.2, q: 1.5, a: 0.4 });
      s.tone(62, 1.3, { to: 42, v: 0.4, a: 0.2 });
      for (let i = 0; i < 6; i++) for (const d of [0, 0.07]) s.hit('rail', { v: 0.34 - Math.abs(i - 2.2) * 0.05, rate: 1.1 - i * 0.07, at: 0.1 + i * 0.2 + d });
    },
  },
  vent: { g: 0.6, p: 3, max: 1, world: true, run: (s) => { s.hit('heavy', { v: 0.24, rate: 1.2 }); s.hiss(0.75, { f: 1000, to: 420, v: 0.4, q: 0.5, a: 0.03 }); s.hiss(0.5, { f: 4500, to: 2200, v: 0.1, q: 0.8 }); } },
  scald: { g: 1.1, p: 4, max: 2, duck: 0.2, joy: 0.2, run: (s) => { s.hiss(0.55, { f: 5200, to: 1800, v: 0.36, q: 0.8 }); s.tone(220, 0.4, { to: 640, v: 0.16, type: 'triangle' }); s.hit('slab', { v: 0.32, rate: 0.85 }); } },
  show: { p: 6, max: 1, world: true, duck: 0.35, joy: 0.2, tuned: true, run: (s, e) => { brass(s, [[0, 4, 7], null, [0, 4, 7], [2, 5, 9], null, [4, 7, 12]], { step: 0.115, v: 0.15, len: 0.14, hold: 0.5, key: 233.08 }); bells(s, [12, 16, 19, 24], { at: 0.6, key: 932.3, v: 0.05 }); ruleOf(e)?.(s, 0.95); } },
  rule: { g: 0.8, p: 6, max: 1, world: true, duck: 0.35, tuned: true, run: (s, e) => { s.hit('heavy', { v: 0.45 }); s.tone(466, 0.7, { type: 'square', v: 0.07, flat: true }); s.tone(349, 0.7, { type: 'sawtooth', v: 0.08, flat: true }); ruleOf(e)?.(s, 0.12); } },
  // ---- gear ----
  quake: { g: 0.85, p: 4, max: 2, duck: 0.35, joy: 0.15, run: (s) => { s.hit('heavy', { v: 0.5, rate: 0.65 }); s.hit('slab', { v: 0.4, rate: 0.5 }); s.tone(80, 0.8, { to: 34, v: 0.3 }); s.hiss(0.7, { f: 1100, to: 240, v: 0.75, q: 0.6 }); for (let i = 0; i < 5; i++) s.hiss(0.04, { f: 700 + random() * 900, v: 0.24, at: 0.15 + random() * 0.45 }); } },
  spike: { g: 1.7, p: 3, max: 2, run: (s) => { s.hit('anvil', { v: 0.24, rate: 1.7 }); s.tone(2900, 0.16, { to: 2100, v: 0.06, type: 'triangle' }); s.hiss(0.07, { f: 2800, v: 0.35 }); } },

  // ---- menu ----
  click: { g: 2.2, p: 2, max: 2, bus: 'effects', tuned: true, run: (s) => { s.tone(520, 0.06, { to: 760, v: 0.12, type: 'triangle' }); s.hiss(0.02, { f: 3000, v: 0.08 }); } },
  star: { g: 0.9, p: 4, max: 5, tuned: true, run: (s, e) => { const n = [0, 4, 7, 12, 16][Math.floor(num(e.n, 0, 4, 0))]; bells(s, [n, n + 12], { v: 0.12, key: 880, step: 0.06, len: 0.7 }); s.hiss(0.3, { f: 5000, to: 8000, v: 0.08 }); } },
  reward: { p: 5, max: 1, duck: 0.3, tuned: true, run: (s) => { s.hit('slab', { v: 0.3, rate: 0.7 }); brass(s, [0, 7, [12, 15, 19]], { step: 0.13, v: 0.12, hold: 0.7 }); bells(s, [12, 15, 19, 24, 27], { at: 0.3, v: 0.05 }); } },
  champion: {
    g: 0.75, p: 7, max: 1, duck: 0.7, joy: 1, tuned: true,
    run(s) { // the motif of all tunes, in major
      brass(s, [[0, 7, 12], null, null, [4, 7, 16], null, null, [2, 9, 14], null, [0, 7, 12], null, [5, 9, 17], null, [7, 11, 19], null, [7, 12, 16, 24]], { step: 0.15, v: 0.2, len: 0.32, hold: 1.7 });
      for (const at of [0, 0.45, 0.9, 1.2, 1.5, 1.8, 2.1]) s.hit('heavy', { v: 0.4, at });
      for (let i = 0; i < 8; i++) s.hit('snare', { v: 0.08 + i * 0.03, at: 1.5 + i * 0.075 });
      s.hit('crash', { v: 0.3, at: 2.1 }); bells(s, [12, 16, 19, 24, 28, 31], { at: 2.15, v: 0.045 });
      s.roar(3.6, { v: 0.6, rate: 1.1, at: 0.3, a: 1.4 }); claps(s, 14, 1.8, 3.6); fans(s, 5, 2.1);
    },
  },
};
export const SILENT = []; // events without a sound. Name them here on purpose, the test compares this list with the documentation
