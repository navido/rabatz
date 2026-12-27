import { AREA, FIELD, PER_TEAM, STEP } from '../../src/shared/constants.js';
import { NO_INPUT, createMatch } from '../../src/sim/index.js';

export const FOE = PER_TEAM + 1; // the first runner of the other team
export const input = (o) => ({ ...NO_INPUT, ...o });
export const run = (m, seconds, a = NO_INPUT, b = NO_INPUT) => { const l = []; for (let t = 0; t < seconds - 1e-9; t += STEP) { m.step([a, b]); l.push(...m.drainEvents()); } return l; };
export function playing(o = {}) { // everybody except the ones a test moves stands far away and has no part in it
  const m = createMatch({ seed: 3, humans: [true, true], ...o });
  while (m.state.phase !== 'play') m.step([NO_INPUT, NO_INPUT]);
  for (const p of m.state.players) if (!p.keeper) { p.x = p.team ? 17 : -17; p.z = -12 + (p.id % PER_TEAM) * 0.9; }
  m.drainEvents(); m.state.nextItem = 999;
  return m;
}
export function hand(m, id, x, z) { const s = m.state, p = s.players[id]; p.x = x; p.z = z; Object.assign(s.ball, { owner: id, mode: 'held', team: p.team }); s.controlled[p.team] = id; p.hold = 0; return p; }
export function put(m, id, x, z, more = {}) { return Object.assign(m.state.players[id], { x, z, vx: 0, vz: 0, safe: 0, ...more }); }
export const shotAt = (m, o) => Object.assign(m.state.ball, { owner: null, mode: 'shot', team: 0, from: 1, power: 1, tried: [], curl: 0, x: 1.5, y: 1.2, z: 0, vx: 22, vy: 1, vz: 0, ...o });
export { AREA, FIELD };
