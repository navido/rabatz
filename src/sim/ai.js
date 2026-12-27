// The computer: all players without a person. It fills p.want and calls shoot, pass and dash of the match.
import { AREA, FIELD, PER_TEAM, STEP, attackDir } from '../shared/constants.js';

export const LEVELS = [ // easy, normal, hard
  { pace: 0.72, dash: 0.4, think: 0.75, shot: 10, power: 0.3, press: 1 },
  { pace: 0.85, dash: 0.9, think: 0.55, shot: 11, power: 0.75, press: 1 },
  { pace: 0.96, dash: 1.8, think: 0.32, shot: 12.5, power: 1, press: 2 },
];
const MATE = { pace: 0.95, think: 0.35 }; // the team-mates of a person

function go(p, x, z, pace) {
  // around the goal areas, not into them
  for (const g of [-1, 1]) { const dx = x - g * FIELD.x, d = Math.hypot(dx, z), r = AREA + 0.25; if (d < r) { x = g * FIELD.x + (d ? dx / d : -g) * r; z = d ? z / d * r : 0; } }
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), k = d < 0.25 ? 0 : Math.min(1, d / 1.2) * pace / d;
  p.want.x = dx * k; p.want.z = dz * k;
}

export function think(m) {
  const { s, rng, foes } = m, b = s.ball;
  if (s.phase !== 'play') { for (const p of s.players) p.want.x = p.want.z = 0; return; }
  for (const team of [0, 1]) {
    const human = m.humans[team], L = human ? MATE : LEVELS[m.level] || LEVELS[0], d = attackDir(team);
    const mine = b.team === team && (b.owner !== null || b.mode === 'pass'), runners = s.players.filter((p) => p.team === team && !p.keeper && p.down <= 0);
    const chasers = runners.slice().sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z));
    const lanes = [-8.5, 8.5, 0, -4.5, 4.5];
    let lane = 0;
    for (const p of runners) {
      if (human && s.controlled[team] === p.id) continue;
      const n = p.id % PER_TEAM - 1;
      if (b.owner === p.id) { carry(m, p, L, d); continue; }
      if (b.target === p.id) { go(p, b.x + b.vx * 0.25, b.z + b.vz * 0.25, 1); continue; }
      if (mine) { // free yourself: one on each wing, one in the middle
        const holder = b.owner !== null ? s.players[b.owner] : p, turn = lane++, z = lanes[(turn + (holder.z > 0 ? 0 : 1)) % 5], ahead = turn < 3 ? 6 : -3; // three go forward, one stays behind
        const sway = Math.sin((s.clock + n * 2.1) * 0.9) * 1.3;
        go(p, d * Math.min(FIELD.x - AREA - 1.5, Math.max(-9, holder.x * d + ahead)) + sway * 0.5, z + sway, L.pace);
        continue;
      }
      const place = chasers.indexOf(p), press = human ? 1 : L.press;
      if (b.owner === null && place < 2) { go(p, b.x + b.vx * 0.25, b.z + b.vz * 0.25, L.pace); continue; }
      const holder = b.owner !== null ? s.players[b.owner] : null;
      if (holder && !holder.keeper && place < press) {
        go(p, holder.x + holder.vx * 0.15, holder.z + holder.vz * 0.15, L.pace);
        const near = Math.hypot(holder.x - p.x, holder.z - p.z);
        if (near < 2.3 && !human && rng.chance(L.dash * STEP)) m.dash(p, holder.x - p.x, holder.z - p.z);
        continue;
      }
      // between the own goal and an opponent
      const foe = foes(p).filter((q) => !q.keeper)[n], q = 0.35;
      go(p, foe.x + (-d * FIELD.x - foe.x) * q, foe.z * (1 - q * 0.8), L.pace);
    }
  }
}

function carry(m, p, L, d) {
  const { s, rng, foes, goalDist } = m, dist = goalDist(p, p.team);
  let nearest = 99, threat = null;
  for (const f of foes(p)) { if (f.keeper || f.down > 0) continue; const q = Math.hypot(f.x - p.x, f.z - p.z); if (q < nearest) { nearest = q; threat = f; } }
  // runs at the goal and gets out of the way
  let z = p.z * 0.75;
  if (threat && nearest < 4 && (threat.x - p.x) * d > -0.5) z += (p.z >= threat.z ? 1 : -1) * 3.4;
  go(p, d * (FIELD.x - AREA - 0.2), Math.max(-11, Math.min(11, z)), L.pace);
  p.plan.t = (p.plan.t ?? L.think) - STEP;
  if (p.plan.t > 0) return;
  p.plan.t = L.think * rng.range(0.7, 1.3);
  if (dist < L.shot && (nearest > 1.1 || rng.chance(0.5)) && rng.chance(0.75)) { m.shoot(p, rng.chance(0.6) ? null : rng.range(-1, 1), rng.next() * L.power); return; }
  if ((nearest < 2 && rng.chance(0.6)) || p.hold > 2.6 || rng.chance(0.12)) m.pass(p);
}
