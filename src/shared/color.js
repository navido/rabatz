// Small colour helpers for UI and view. Colours are '#rrggbb'.
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// 0 = black, 1 = white
export function brightness(hex) {
  const lin = channels(hex).map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

// Dark or white text, whichever is easier to read on this colour.
export const inkOn = (hex) => (1.05 / (brightness(hex) + 0.05) >= 4 ? '#ffffff' : '#101a42');

// Visible difference of two colours, 0 to about 765 ("redmean").
export function colorDistance(a, b) {
  const p = channels(a), q = channels(b), mean = (p[0] + q[0]) / 2;
  const [r, g, u] = p.map((v, i) => v - q[i]);
  return Math.sqrt((2 + mean / 256) * r * r + 4 * g * g + (2 + (255 - mean) / 256) * u * u);
}
// People must tell two teams apart at a glance.
export const tooClose = (a, b, limit = 200) => colorDistance(a, b) < limit;
