// The own crew and five opponents, all clones. The names of the crews are in i18n.js: team.<id> and short.<id>.
import { arenaOf } from './arenas.js';

const SKIN = ['#c79a7c', '#6b4632', '#9aa3ad', '#a8714f'], CREST = ['horns', 'fin', 'spikes', 'cable'];
// crests: other shapes of helmet for a crew, see view/figure.js
const crew = (list, shift, crests = CREST) => list.map(([name, nr], i) => ({ name, nr, skin: SKIN[(i + shift) % 4], crest: crests[i % crests.length] }));
export const OWN = { id: 'night', color: '#c6ff2e', keeper: '#fff27a', suit: '#4a5a2a', plate: '#8fae3a', players: crew([['Moloch', 1], ['Vex', 13], ['Säge', 44], ['Nadel', 7], ['Ruß', 21], ['Kobalt', 88]], 0) };
export const CREWS = {
  chrome: { id: 'chrome', color: '#ff2e7e', keeper: '#ff9a5c', suit: '#6a2446', plate: '#c43a72', players: crew([['Beton', 1], ['Kralle', 66], ['Doktor', 9], ['Rost', 31], ['Mutter', 5], ['Hydra', 77]], 2) },
  frost: { id: 'frost', color: '#3fd0ff', keeper: '#e4f8ff', suit: '#1f4a6e', plate: '#5fa8d0', players: crew([['Gletscher', 1], ['Splitter', 11], ['Haken', 27], ['Reif', 4], ['Nullgrad', 90], ['Zapfen', 18]], 1, ['spikes', 'fin']) },
  rats: { id: 'rats', color: '#ff8420', keeper: '#ffe08a', suit: '#4c3a26', plate: '#b0762a', players: crew([['Prellbock', 1], ['Weiche', 12], ['Nager', 33], ['Schotter', 6], ['Kurzschluss', 50], ['Pendel', 23]], 3, ['cable', 'horns']) },
  slag: { id: 'slag', color: '#ff4b2b', keeper: '#ffc07a', suit: '#3a2220', plate: '#a8412c', players: crew([['Hochofen', 1], ['Amboss', 80], ['Gussel', 14], ['Schlot', 99], ['Funke', 3], ['Walze', 62]], 2, ['horns', 'spikes']) },
  ratings: { id: 'ratings', color: '#ff2f4f', keeper: '#ffffff', suit: '#5c5f70', plate: '#eceff8', players: crew([['Intendant', 1], ['Applaus', 10], ['Werbepause', 20], ['Skandal', 69], ['Prime', 8], ['Abspann', 36]], 0, ['fin', 'cable']) },
};
// Black chrome: the reward for all stars. It changes nothing but the look.
const black = (t) => ({ ...t, suit: '#15161d', plate: '#2a2d3a', look: 'black' });
// The two teams of a match. looks: [bool, bool], who wears black chrome
export function matchTeams(arena, looks = []) { const pair = [OWN, CREWS[arenaOf(arena).crew]]; return pair.map((t, i) => (looks[i] ? black(t) : t)); }
export const TEAMS = matchTeams('dach');
