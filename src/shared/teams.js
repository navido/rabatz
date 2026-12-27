// Two crews of clones. The names of the crews are in i18n.js.
const SKIN = ['#c79a7c', '#6b4632', '#9aa3ad', '#a8714f'], CREST = ['horns', 'fin', 'spikes', 'cable'];
const crew = (list, shift) => list.map(([name, nr], i) => ({ name, nr, skin: SKIN[(i + shift) % 4], crest: CREST[i % 4] }));
export const TEAMS = [
  { id: 'night', color: '#c6ff2e', keeper: '#fff27a', suit: '#4a5a2a', plate: '#8fae3a', players: crew([['Moloch', 1], ['Vex', 13], ['Säge', 44], ['Nadel', 7], ['Ruß', 21], ['Kobalt', 88]], 0) },
  { id: 'chrome', color: '#ff2e7e', keeper: '#ff9a5c', suit: '#6a2446', plate: '#c43a72', players: crew([['Beton', 1], ['Kralle', 66], ['Doktor', 9], ['Rost', 31], ['Mutter', 5], ['Hydra', 77]], 2) },
];
