// Drums and beds as lists of numbers, made once and played often. A buffer costs the phone much less than a handful of oscillators.
const TAU = Math.PI * 2;
// Always the same chance, so every phone sounds alike
export function noise(seed = 1) { let a = seed | 0; return () => { a = (a * 1664525 + 1013904223) | 0; return a / 2 ** 31; }; }
const metal = (t, f, parts) => parts.reduce((sum, [ratio, v, fade]) => sum + v * Math.sin(TAU * f * ratio * t) * Math.exp(-fade * t), 0);
const drop = (t, low, more, fast) => Math.sin(TAU * (low * t + more / fast * (1 - Math.exp(-fast * t)))); // a tone that falls to `low`

// [seconds, (t, white noise, bright noise, dull noise) => sample]
export const DRUMS = {
  kick: [0.3, (t, n) => drop(t, 48, 190, 32) * Math.exp(-11 * t) + n * 0.35 * Math.exp(-260 * t)],
  soft: [0.26, (t) => drop(t, 52, 90, 30) * Math.exp(-13 * t)],
  heavy: [0.6, (t, n, h, l) => Math.tanh(2.2 * drop(t, 40, 170, 22) * Math.exp(-5.5 * t)) + l * 0.7 * Math.exp(-30 * t) + n * 0.4 * Math.exp(-200 * t)],
  snare: [0.24, (t, n, h) => 0.55 * drop(t, 185, 90, 40) * Math.exp(-22 * t) + (h * 0.7 + n * 0.3) * Math.exp(-17 * t)],
  slab: [0.42, (t, n, h, l) => 0.6 * drop(t, 130, 110, 30) * Math.exp(-13 * t) + (h * 0.35 + n * 0.5 + l * 0.5) * Math.exp(-9 * t)],
  clap: [0.22, (t, n, h) => (h * 0.6 + n * 0.4) * (t < 0.03 ? Math.exp(-190 * (t % 0.011)) : Math.exp(-24 * (t - 0.03)))],
  hat: [0.06, (t, n, h) => h * Math.exp(-75 * t)],
  open: [0.26, (t, n, h) => h * Math.exp(-14 * t)],
  rim: [0.06, (t, n) => Math.sin(TAU * 1720 * t) * Math.exp(-90 * t) + 0.5 * Math.sin(TAU * 640 * t) * Math.exp(-70 * t) + n * 0.2 * Math.exp(-300 * t)],
  tom: [0.38, (t, n) => drop(t, 105, 80, 14) * Math.exp(-9 * t) + n * 0.12 * Math.exp(-60 * t)],
  rail: [0.2, (t, n) => metal(t, 610, [[1, 0.6, 26], [2.32, 0.5, 34], [4.25, 0.35, 46], [6.63, 0.2, 60]]) + n * 0.5 * Math.exp(-170 * t) + 0.6 * drop(t, 90, 60, 40) * Math.exp(-30 * t)],
  anvil: [0.9, (t, n) => metal(t, 742, [[1, 0.5, 6], [1.51, 0.35, 7], [2.76, 0.5, 8], [5.4, 0.3, 12], [8.9, 0.15, 20]]) + n * 0.5 * Math.exp(-220 * t)],
  glass: [0.7, (t) => metal(t, 2093, [[1, 0.6, 8], [2.41, 0.3, 12], [4.13, 0.16, 18]])],
  crash: [1.5, (t, n, h) => (h * 0.8 + n * 0.2) * Math.exp(-3.4 * t) + 0.08 * metal(t, 3170, [[1, 1, 4], [1.34, 1, 4], [1.72, 1, 5]])],
};

export function drum(name, rate) {
  const [seconds, make] = DRUMS[name], out = new Float32Array(Math.ceil(seconds * rate)), next = noise(name.length * 7919 + name.charCodeAt(0));
  let before = 0, dull = 0, top = 0;
  for (let i = 0; i < out.length; i++) {
    const n = next(), end = Math.min(1, (out.length - i) / (rate * 0.012));
    dull += (n - dull) * 0.06;
    out[i] = make(i / rate, n, (n - before) * 0.6, dull * 3) * end; before = n;
    top = Math.max(top, Math.abs(out[i]));
  }
  for (let i = 0; i < out.length; i++) out[i] /= top;
  return out;
}

// Many voices far away: four bands of noise, each with its own slow ups and downs. The end is blended into the beginning.
export function crowd(rate, seconds, seed) {
  const size = Math.floor(rate * seconds), blend = Math.floor(rate * 0.5), raw = new Float32Array(size + blend), next = noise(seed);
  for (const [f, v, speed] of [[330, 0.8, 3], [620, 1, 5], [1050, 0.7, 7], [1900, 0.28, 9]]) {
    const w = 2 * Math.sin(Math.PI * f / rate), hold = Math.floor(rate / speed);
    let low = 0, band = 0, level = 0.5, goal = 0.5;
    for (let i = 0; i < raw.length; i++) {
      if (i % hold === 0) goal = 0.35 + 0.65 * Math.abs(next());
      level += (goal - level) * 6 / hold;
      low += w * band; band += w * (next() - low - 0.35 * band); // a small state variable filter
      raw[i] += band * level * v;
    }
  }
  const out = raw.slice(0, size); let sum = 0;
  for (let i = 0; i < blend; i++) { const k = i / blend; out[i] = raw[i] * Math.sqrt(k) + raw[size + i] * Math.sqrt(1 - k); }
  for (const x of out) sum += x * x;
  const scale = 0.2 / Math.sqrt(sum / size);
  for (let i = 0; i < size; i++) out[i] = Math.max(-1, Math.min(1, out[i] * scale));
  return out;
}

// The echo of a room. bright 0..1: ice and steel throw the high notes back, a roof does not.
export function room(rate, seconds, bright, seed) {
  const out = new Float32Array(Math.ceil(rate * seconds)), next = noise(seed), k = 0.12 + 0.75 * bright;
  let soft = 0;
  for (let i = 0; i < out.length; i++) { const t = i / out.length; soft += (next() - soft) * k * (1 - 0.6 * t); out[i] = soft * (1 - t) ** 3.2; }
  return out;
}
