// The computer: all players without a person. It fills p.want and calls shoot, pass and dash of the match.
import { TRAIN, VENT, VENTS } from '../shared/arenas.js';
import { AREA, FIELD, PER_TEAM, SLINGS, STEP, attackDir } from '../shared/constants.js';

export const LEVELS = [ // easy, normal, hard
  { pace: 0.72, dash: 0.4, think: 0.75, shot: 10, power: 0.3, press: 1, late: 1.5, sprint: 0, bank: 0 },
  { pace: 0.85, dash: 0.9, think: 0.55, shot: 11, power: 0.75, press: 1, late: 0.5, sprint: 0.3, bank: 0.25 },
  { pace: 0.96, dash: 1.8, think: 0.32, shot: 12.5, power: 1, press: 2, late: 0.2, sprint: 0.6, bank: 0.35 },
];
const MATE = { pace: 0.95, think: 0.35, late: 0.4, sprint: 0, bank: 0 }; // the team-mates of a person

function go(p, x, z, pace) {
  // around the goal areas, not into them
  for (const g of [-1, 1]) { const dx = x - g * FIELD.x, d = Math.hypot(dx, z), r = AREA + 0.25; if (d < r) { x = g * FIELD.x + (d ? dx / d : -g) * r; z = d ? z / d * r : 0; } }
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), k = d < 0.25 ? 0 : Math.min(1, d / 1.2) * pace / d;
  p.want.x = dx * k; p.want.z = dz * k;
}

// The strength of a crew: level, its style, and a little less when it is weak.
function levelOf(m, team) {
  const L = LEVELS[m.level] || LEVELS[0], Y = m.style[team], w = m.weak[team] ? 1 : 0;
  return { ...L, pace: Math.min(1, L.pace * Y.pace * (1 - w * 0.07)), dash: L.dash * Y.dash * (1 - w * 0.4), think: L.think * (1 + w * 0.35), shot: L.shot * Y.shot, power: Math.min(1, L.power * Y.power) };
}

// Gets off the track and off the vents in time. late = seconds until the computer reacts to a warning.
function avoid(m, p, late) {
  const D = m.s.danger;
  if (!D || D.phase === 'quiet' || p.down > 0) return;
  if (D.kind === 'train') {
    if (D.phase === 'warn' && D.t > TRAIN.warn - late) return;
    const edge = TRAIN.half + 0.9, side = Math.sign(p.x) || -attackDir(p.team);
    if (Math.abs(p.x) < edge) { p.want.x = side; p.want.z *= 0.2; } else if (Math.abs(p.x) < edge + 1.6 && p.want.x * side < 0) p.want.x = 0;
  } else if (D.kind === 'vents') {
    if (D.phase === 'warn' && D.t > VENT.warn - late) return;
    VENTS.forEach((v, i) => {
      const dx = p.x - v.x, dz = p.z - v.z, r = Math.hypot(dx, dz) || 0.01, edge = VENT.r + 0.5;
      if (!(D.mask >> i & 1) || r > edge + 0.9) return;
      const ux = dx / r, uz = dz / r, to = p.want.x * ux + p.want.z * uz;
      if (r < edge) { p.want.x = ux; p.want.z = uz; } else if (to < 0) { p.want.x -= ux * to; p.want.z -= uz * to; } // along the edge
    });
  }
}
// Nobody rams across a track or a vent that is about to hurt.
const risky = (m, x) => { const D = m.s.danger; return !!D && D.kind === 'train' && D.phase !== 'quiet' && Math.abs(x) < TRAIN.half + 3.5; };

export function think(m) {
  const { s, rng, foes } = m, b = s.ball;
  if (s.phase !== 'play') { for (const p of s.players) p.want.x = p.want.z = 0; return; }
  for (const team of m.teams()) {
    const human = m.humans[team], Y = m.style[team], L = human ? MATE : levelOf(m, team), d = attackDir(team);
    const mine = b.team === team && (b.owner !== null || b.mode === 'pass'), runners = s.players.filter((p) => p.team === team && !p.keeper && p.down <= 0);
    const chasers = runners.slice().sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z));
    const lanes = [-10, 10, 0, -5, 5];
    let lane = 0;
    for (const p of runners) {
      if (human && s.controlled[team] === p.id) continue;
      const n = p.id % PER_TEAM - 1;
      if (b.owner === p.id) { carry(m, p, L, d); continue; }
      if (b.target === p.id) { go(p, b.x + b.vx * 0.25, b.z + b.vz * 0.25, 1); continue; }
      if (mine) { // free yourself: one on each wing, one in the middle
        const holder = b.owner !== null ? s.players[b.owner] : p, turn = lane++, z = lanes[(turn + (holder.z > 0 ? 0 : 1)) % 5], ahead = turn < 3 ? 6 + Y.wait * 0.6 : -3; // three go forward, one stays behind
        const sway = Math.sin((s.clock + n * 2.1) * 0.9) * 1.3;
        go(p, d * Math.min(FIELD.x - AREA - 1.5, Math.max(-9, holder.x * d + ahead)) + sway * 0.5, z + sway, L.pace);
        continue;
      }
      const place = chasers.indexOf(p), press = human ? 1 : L.press;
      if (b.owner === null && place < 2) { go(p, b.x + b.vx * 0.25, b.z + b.vz * 0.25, L.pace); continue; }
      const holder = b.owner !== null ? s.players[b.owner] : null;
      if (holder && !holder.keeper && place < press + (Y.wait && holder.x * d < 0 ? 1 : 0) && !(Y.wait && holder.x * d > 9 - Y.wait)) { // who waits lets the other crew come, then two attack at once
        go(p, holder.x + holder.vx * 0.15, holder.z + holder.vz * 0.15, L.pace);
        const near = Math.hypot(holder.x - p.x, holder.z - p.z);
        if (near < 2.3 * m.st[team].ram && !human && !risky(m, p.x) && rng.chance(L.dash * STEP)) m.dash(p, holder.x - p.x, holder.z - p.z);
        continue;
      }
      // between the own goal and an opponent
      const foe = foes(p).filter((q) => !q.keeper)[n], q = 0.35 + Y.wait * 0.02;
      go(p, foe.x + (-d * FIELD.x - foe.x) * q, foe.z * (1 - q * 0.8), L.pace);
    }
    for (const p of runners) if (!(human && s.controlled[team] === p.id)) avoid(m, p, L.late);
  }
}

function carry(m, p, L, d) {
  const { s, rng, foes, goalDist } = m, dist = goalDist(p, p.team);
  let nearest = 99, threat = null;
  for (const f of foes(p)) { if (f.keeper || f.down > 0) continue; const q = Math.hypot(f.x - p.x, f.z - p.z); if (q < nearest) { nearest = q; threat = f; } }
  // runs at the goal and gets out of the way
  let z = p.z * 0.75;
  if (threat && nearest < 4 && (threat.x - p.x) * d > -0.5) z += (p.z >= threat.z ? 1 : -1) * 3.4;
  // a catapult just ahead on the wing is worth the way
  const sling = L.sprint > 0 && Math.abs(p.z) > 8 && SLINGS.find((q) => q.z * p.z > 0 && (q.x - p.x) * d > 0 && (q.x - p.x) * d < 6);
  if (sling) go(p, sling.x, Math.sign(p.z) * (FIELD.z - 0.8), L.pace); else go(p, d * (FIELD.x - AREA - 0.2), Math.max(-12.5, Math.min(12.5, z)), L.pace);
  if (p.plan.wind > 0) { p.plan.wind -= STEP; if (p.plan.wind <= 0) m.shoot(p, p.plan.aim, p.plan.power, p.plan.bank); return; }
  p.plan.t = (p.plan.t ?? L.think) - STEP;
  if (p.plan.t > 0) return;
  p.plan.t = L.think * rng.range(0.7, 1.3);
  if ((dist > 12 || nearest < 3) && rng.chance(L.sprint)) m.sprint(p);
  if (dist < L.shot * (Math.abs(p.z) > 11 && L.bank ? 1.3 : 1) && (nearest > 1.1 || rng.chance(0.5)) && rng.chance(0.75)) {
    const aim = rng.chance(0.6) ? null : rng.range(-1, 1), power = s.over[p.team] > 0 ? 1 : rng.next() * L.power, bank = Math.abs(p.z) > 10.5 && rng.chance(L.bank), wait = power * m.TUNE.charge * (m.st[p.team].charge - 1);
    if (wait > 0 && s.over[p.team] <= 0) Object.assign(p.plan, { wind: wait, aim, power, bank }); else m.shoot(p, aim, power, bank); // a piece that charges longer costs the computer time, too
    return;
  }
  if ((nearest < 2 && rng.chance(0.6)) || p.hold > 2.6 / m.style[p.team].pass || rng.chance(0.12 * m.style[p.team].pass)) m.pass(p);
}
