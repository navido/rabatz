// Every player moves a little differently. Stable per id, so people can recognise their players.
const part = (id, k) => { const v = (id + 1) * k; return v - Math.floor(v); }; // spreads neighbours far apart
const between = (a, b, v) => a + (b - a) * v;

export const IDLES = 4;
const STYLES = Array.from({ length: 14 }, (_, id) => ({
  stride: between(0.9, 1.08, part(id, 0.618034)), // long or short steps
  tempo: between(0.86, 1.16, part(id, 0.754878)), // speed of everything that is not a step
  elbow: between(-0.3, 0.25, part(id, 0.569840)), // + = straighter arms
  swing: between(0.75, 1.15, part(id, 0.819173)), // how far the arms swing
  wide: between(0.08, 0.32, part(id, 0.671044)), // arms close to the body or not
  knees: between(0.8, 1.2, part(id, 0.549700)), // how high the feet come up
  lean: between(-0.04, 0.07, part(id, 0.450466)), // upright or leaning forward
  bounce: between(0.5, 1.5, part(id, 0.856674)),
  offset: part(id, 0.618034) * Math.PI * 2, // nobody moves in step with a neighbour
  idle: (id * 3 + (id > 6 ? 1 : 0)) % IDLES,
  foot: id % 2 ? 1 : -1, // the foot in front when braking
}));
export const styleOf = (id) => STYLES[(((Number.isFinite(id) ? Math.floor(id) : 0) % 14) + 14) % 14];

export const CHEERS = ['fists', 'pump', 'plane', 'clap', 'dance'];
// goals = all goals of the match so far. Neighbours differ, and a player shows something else after the next goal.
export function cheerOf(id, goals) {
  const n = id * 2 + Math.floor(id / 7) + goals * 3;
  return ((Math.floor(Number.isFinite(n) ? n : 0) % CHEERS.length) + CHEERS.length) % CHEERS.length;
}
