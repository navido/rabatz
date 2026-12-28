// All signs of the game as small drawings, 24 x 24, in the colour of the text. Constants only, so they may go through innerHTML.
const F = (d) => `<path fill-rule="evenodd" d="${d}"/>`; // filled
const S = (d, w = 2) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" d="${d}"/>`; // drawn
const BOOT = (x) => `M${x} 3h6v9l6.5 3v5h-12.5z`;

const DRAW = {
  // dangers
  walls: F('M13.5 1 4.5 13.5H10L8.5 23l11-14H14z'),
  ice: S('M12 1.5v21M3 6.8l18 10.4M3 17.2 21 6.8M8.5 3.5 12 6.5l3.5-3M8.5 20.5l3.5-3 3.5 3M3.2 11.2l4.3-1.7-.8-4.6M20.8 12.8l-4.3 1.7.8 4.6M3.2 12.8l4.3 1.7-.8 4.6M20.8 11.2l-4.3-1.7.8-4.6', 1.7),
  train: F('M7 1.5h10l3.5 4V17l-3 3h-11l-3-3V5.5zM6.5 6.5v5h4.7v-5zM12.8 6.5v5h4.7v-5zM6.5 14v2.5h3.2V14zM14.3 14v2.5h3.2V14z') + S('M6.5 20 4 23M17.5 20l2.5 3M9 22h6', 1.7),
  vents: F('M2 16.5h20V22H2zM5 18.4v1.7h3.3v-1.7zM10.3 18.4v1.7h3.4v-1.7zM15.7 18.4v1.7H19v-1.7z') + S('M6.5 14.5c-2.6-3.5 2.4-4.5 0-9M12 14.5c-3-4 3-6 0-12.5M17.5 14.5c-2.6-3.5 2.4-4.5 0-9', 2.3),
  show: S('M2.5 7.5h19v13h-19zM7.5 2l4.5 5.5L16.5 2') + F('M13 9.5 7.5 15h3.7l-.7 3.7 6-5.7h-3.8z'),
  // armour, arm, boots: standard first
  armour: S('M5 4 9 2.8l1 2.4h4l1-2.4L19 4v8.5L16.5 21h-9L5 12.5z', 1.8),
  klotz: F('M1.5 3h6.7l1 3h5.6l1-3h6.7v8.5L19 13.5V21H5v-7.5l-3.5-2zM8 10v2.3h8V10zM8 14.8v2.3h8v-2.3z'),
  stachel: F('M12 .5l2.4 6L20 3l-1.7 6.3L23.5 12l-5.2 2.7L20 21l-5.6-3.5-2.4 6-2.4-6L4 21l1.7-6.3L.5 12l5.2-2.7L4 3l5.6 3.5zM12 9l-3 3 3 3 3-3z'),
  isolator: S('M12 2l8.5 3v7c0 5-4 8-8.5 10-4.5-2-8.5-5-8.5-10V5z') + F('M13.3 5.5 7.5 13h3.7l-1 5.5 6.3-7.8h-3.9z'),
  arm: S('M7.5 21.5V11L9.5 3h5l2 8v10.5zM7.5 15.5h9', 1.8),
  schiene: F('M1.5 6h14v3.7h-14zM1.5 14.3h14V18h-14zM1.5 11h11v2h-11zM16.5 3.5 23.5 12l-7 8.5z'),
  drall: S('M6 19.5C14.5 20 18 15 17 8', 3.2) + F('M11 9.5 16.3 1 23 8.2zM5 16a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z'),
  beben: F('M8.5 1h7v7.5h4.2L12 16.5 4.3 8.5h4.2z') + S('M2 15c4.5 5.5 15.5 5.5 20 0M5 20.5c4 2.7 10 2.7 14 0', 2.2),
  boots: S(BOOT(7), 1.8),
  kralle: F('M6.5 1.5h6v9l7 3V17h-13zM6.5 18.3h3.2L8.1 23.5zM11.3 18.3h3.2l-1.6 5.2zM16.1 18.3h3.4l-1.7 5.2z'),
  sprinter: F(BOOT(10)) + S('M1 6.5h7M3 11.5h5M.5 16.5H8', 2.2),
  bulle: F('M2 2c.8 4.7 3 6 6 6h8c3 0 5.2-1.3 6-6 2.3 6 .5 10-3.7 11.2L16 21.5H8l-2.3-8.3C1.5 12 -.3 8 2 2zM8.5 12l1 2.5h2zM15.5 12l-3 2.5h2z'),
  black: F('M12 2a9 9 0 0 1 9 9v10h-6v-4.5H9V21H3V11a9 9 0 0 1 9-9zM5.8 10v3.3h12.4V10z'),
  // power-ups
  stim: S('M8 2h8M12 2v4M12 18v5', 2.2) + F('M6.5 6h11v12h-11zM9 8.5v1.7h3.5V8.5zM9 12v1.7h3.5V12z'),
  wreck: F('M10 8.5a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM8 11.5a4 4 0 0 0-2 3.5h2a2 2 0 0 1 1.5-2z') + S('M14.5 9.5 17 6.5M18.5 4.7 21 1.7', 3),
  oil: F('M12 1c4.5 6.5 7.5 9.5 7.5 14a7.5 7.5 0 0 1-15 0C4.5 10.5 7.5 7.5 12 1zM7.5 15a4.6 4.6 0 0 0 4 4.7v-2A2.7 2.7 0 0 1 9.4 15z'),
  weld: F('M5 2h14l2 9-4.5 11h-9L3 11zM6.5 7v5h11V7z') + S('M8.5 10.5l3-2M12.5 10.5l3-2', 1.3),
  magnet: F('M3 9.5h5.7V12a3.3 3.3 0 0 0 6.6 0V9.5H21V12.5a9 9 0 0 1-18 0zM3 3h5.7v4.5H3zM15.3 3H21v4.5h-5.7z'),
  wave: F('M12 8.8a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z') + S('M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14z') + S('M12 1.2a10.8 10.8 0 1 1 0 21.6 10.8 10.8 0 0 1 0-21.6z', 1.4),
  over: S('M5.5 5.5h13v13h-13zM9 1.5v4M15 1.5v4M9 18.5v4M15 18.5v4M1.5 9h4M1.5 15h4M18.5 9h4M18.5 15h4') + F('M13 6.5 8 13h3.2l-.8 4.5L16 11h-3.3z'),
  jam: S('M12 12v11M7.3 4.5a6.5 6.5 0 0 0 0 9M16.7 4.5a6.5 6.5 0 0 1 0 9M4 1.5a11 11 0 0 0 0 15M20 1.5a11 11 0 0 1 0 15', 1.8) + F('M12 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z') + S('M3.5 21.5 20.5 2.5', 2.4),
  // cards of "last shift", wreck is above
  bank: S('M2 1.5v21M22 1.5v21', 2.4) + S('M10 22 19 14 5.5 7', 2.2) + F('M5 1.5a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8z'),
  // menu
  star: F('M12 1.2l3.2 7 7.6.8-5.7 5.1 1.6 7.5L12 17.8l-6.7 3.8 1.6-7.5L1.2 9l7.6-.8z'),
  lock: F('M7 10V7a5 5 0 0 1 10 0v3h2.5v12h-15V10zm2.8 0h4.4V7a2.2 2.2 0 0 0-4.4 0zM11 14v4h2v-4z'),
  check: S('M4 12.5l5.5 6L20.5 5', 4), back: S('M15.5 3.5 7 12l8.5 8.5', 3.5), next: S('M8.5 3.5 17 12l-8.5 8.5', 3.5),
  loud: F('M2 8.5h5L13 3v18l-6-5.5H2z') + S('M16 8a5.5 5.5 0 0 1 0 8M18.8 4.8a10 10 0 0 1 0 14.4'), mute: F('M2 8.5h5L13 3v18l-6-5.5H2z') + S('M16 9l6 6M22 9l-6 6', 2.2),
  up: F('M12 4l9 15H3z'), down: F('M12 20 3 5h18z'), pause: F('M6 4h4.5v16H6zM13.5 4H18v16h-4.5z'),
};
export const ICON_IDS = Object.keys(DRAW);
export const icon = (id) => `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${Object.hasOwn(DRAW, id) ? DRAW[id] : ''}</svg>`;
export const dangerIcon = (danger) => danger || 'walls';

export { TINT } from '../shared/arenas.js';
// One picture per arena, only for the cards. Drawn on 200 x 100, the right side matters.
const rows = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const PICTURE = {
  dach: F('M60 100V62h18V44h14v56zM98 100V30h8V12h2v18h16v70zM130 100V52h22v48zM156 100V20h12l10 10v70zM182 100V48h18v52z') + `<g fill="#0a0816" opacity=".75">${rows(6, (i) => `<path d="M103 ${38 + i * 10}h5v4h-5zM113 ${38 + i * 10}h5v4h-5zM161 ${38 + i * 10}h4v4h-4zM169 ${38 + i * 10}h4v4h-4z"/>`)}</g>` + S(rows(9, (i) => `M${70 + i * 16} ${(i * 37) % 60}l-6 20`), 0.9),
  kuehl: F(rows(13, (i) => `M${50 + i * 12} 0h11l-5.5 ${12 + ((i * 29) % 26)}z`)) + S('M84 0v38a7 7 0 1 0 8 7M128 0v30a7 7 0 1 0 8 7M170 0v40a7 7 0 1 0 8 7', 2.6) + F('M76 100l5-34 16-6 9 14 3 26zM120 100l4-44 14-6 12 12 2 38zM162 100l4-30 17-7 10 13v24z'),
  linie: S('M52 100V60a62 56 0 0 1 136 0v40M72 100V64a46 42 0 0 1 96 0v36', 5) + F('M92 98V60l8-14h40l8 14v38zM98 62v14h19V62zM123 62v14h19V62zM98 82v7h11v-7zM131 82v7h11v-7z') + S('M30 100h180', 3),
  schmelze: F('M150 100V22h12v78zM168 100V10h12v90zM186 100V30h12v70zM62 24h48l-7 30H70z') + S('M58 24h56M86 24V0M103 52c10 6 12 20 12 48', 4) + F(rows(11, (i) => `M${96 + ((i * 23) % 46)} ${58 + ((i * 17) % 40)}h3v3h-3z`)),
  kanal: `<g opacity=".4">${F('M70 0 40 100h44zM130 0l-26 100h52zM186 0l-22 100h50z')}</g>` + S('M50 8h150M50 16h150' + rows(10, (i) => `M${52 + i * 15} 8l8 8 7-8`), 1.5) + F('M78 34h44v28H78zM81 37v22h38V37zM132 26h60v40h-60zM136 30v32h52V30z') + F('M96 41v14l12-7zM60 100V86h140v14zM66 86a7 7 0 1 1 14 0zM88 86a7 7 0 1 1 14 0zM112 86a7 7 0 1 1 14 0zM136 86a7 7 0 1 1 14 0zM160 86a7 7 0 1 1 14 0zM182 86a7 7 0 1 1 14 0z') + S('M142 46h10l5-10 8 20 6-10h11', 2.5),
};
export const picture = (arena) => `<svg class="pict" viewBox="40 0 160 100" preserveAspectRatio="xMaxYMid slice" fill="currentColor" aria-hidden="true">${Object.hasOwn(PICTURE, arena) ? PICTURE[arena] : ''}</svg>`;
