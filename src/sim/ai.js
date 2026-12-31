// The computer: all players without a person. It fills p.want and calls shoot, pass and dash of the match.
import { TRAIN, VENT, VENTS } from '../shared/arenas.js';
import { AREA, FIELD, PER_TEAM, SLINGS, STEP, attackDir } from '../shared/constants.js';

export const LEVELS = [ // easy, normal, hard
  { pace: 0.72, dash: 0.4, think: 0.75, shot: 10, power: 0.3, press: 1, late: 1.5, sling: false },
  { pace: 0.85, dash: 0.9, think: 0.55, shot: 11, power: 0.75, press: 1, late: 0.5, sling: true },
  { pace: 0.96, dash: 1.8, think: 0.32, shot: 12.5, power: 1, press: 2, late: 0.2, sling: true },
];
const MATE = { press: 1, pace: 0.95, think: 0.35, late: 0.4 }; // the team-mates of a person

export function go(p, x, z, pace) {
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

// With the ball: two wings, one in front of the goal area and one behind the ball. Everybody takes the place that is nearest, so nobody crosses the field.
function support(m, list, d, Y) {
  const { s } = m, b = s.ball, at = b.owner !== null ? s.players[b.owner] : b, ahead = 6 + Y.wait * 0.6, out = new Map(), far = FIELD.x - AREA - 1.5;
  const wing = FIELD.z - 5, inside = at.z > 0 ? -1 : 1;
  const places = [{ x: at.x * d + ahead, z: inside * wing }, { x: at.x * d + ahead, z: -inside * wing }, { x: at.x * d + ahead + 2, z: inside * 2.5 }, { x: at.x * d - 4, z: at.z * 0.4 + inside * 3 }, { x: at.x * d + 1, z: at.z + inside * 7 }];
  const left = list.slice();
  for (const q of places) {
    if (!left.length) break;
    const x = d * Math.min(far, Math.max(-12, q.x)), cost = (p) => Math.hypot(p.x - x, p.z - q.z) - (p.plan.place === places.indexOf(q) ? 3 : 0);
    const p = left.reduce((u, v) => (cost(v) < cost(u) ? v : u)); left.splice(left.indexOf(p), 1); p.plan.place = places.indexOf(q);
    // away from whoever marks this runner
    let foe = null, near = 3.5; for (const f of m.foes(p)) { const r = Math.hypot(f.x - p.x, f.z - p.z); if (!f.keeper && f.down <= 0 && r < near) { near = r; foe = f; } }
    const sway = Math.sin((s.clock + (p.id % PER_TEAM) * 2.1) * 0.9) * 1.3, off = foe ? (p.z >= foe.z ? 1 : -1) * 2.5 : 0;
    out.set(p, { x: x + sway * 0.5, z: Math.max(1.5 - FIELD.z, Math.min(FIELD.z - 1.5, q.z + sway + off)) });
  }
  return out;
}

// Without the ball everybody gets one opponent, the most dangerous one first. Whoever had this opponent before keeps them if possible.
function mark(m, list, men, ownX) {
  const out = new Map(), left = list.slice();
  for (const q of men.slice().sort((u, v) => Math.hypot(u.x - ownX, u.z) - Math.hypot(v.x - ownX, v.z))) {
    if (!left.length) break;
    const cost = (p) => Math.hypot(p.x - q.x, p.z - q.z) - (p.plan.man === q.id ? 3 : 0), p = left.reduce((u, v) => (cost(v) < cost(u) ? v : u));
    left.splice(left.indexOf(p), 1); p.plan.man = q.id; out.set(p, q);
  }
  return out;
}
// A loose ball: the others stand in a line across the field behind it, in the order in which they already stand.
function line(list, b, d) {
  const n = list.length, wide = FIELD.z - 7, x = d * Math.max(8 - FIELD.x, Math.min(FIELD.x - 14, b.x * d - 7));
  return new Map(list.slice().sort((u, v) => u.z - v.z || u.id - v.id).map((p, i) => [p, { x: x - d * (i % 2) * 3, z: n > 1 ? wide * (2 * i / (n - 1) - 1) : b.z * 0.4 }]));
}
// Between the opponent and the own goal: tight near the goal, further back and closer to the middle while the ball is far away.
function guard(p, man, b, ownX, d, Y, pace) {
  if (!man) { go(p, ownX + d * (AREA + 3), b.z * 0.4, pace); return; } // nobody left: in front of the own goal
  const way = Math.hypot(man.x - ownX, man.z) || 1, far = Math.max(0, Math.min(1, (Math.abs(b.x - ownX) - 18) / 22)), gap = 1.3 + far * 5 + Y.wait * 0.4;
  const k = Math.min(0.8, gap / way);
  go(p, man.x + (ownX - man.x) * k, man.z * (1 - k) * (1 - far * 0.25) + (b.z - man.z) * 0.1, pace);
}

export function think(m) {
  const { s, rng, foes } = m, b = s.ball;
  if (s.phase !== 'play') { for (const p of s.players) p.want.x = p.want.z = 0; return; }
  for (const team of m.teams()) {
    const human = m.humans[team], Y = m.style[team], L = human ? MATE : levelOf(m, team), d = attackDir(team);
    const mine = b.team === team && (b.owner !== null || b.mode === 'pass'), runners = s.players.filter((p) => p.team === team && !p.keeper && p.down <= 0);
    const chasers = runners.slice().sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z));
    const own = (p) => human && s.controlled[team] === p.id, ownX = -d * FIELD.x;
    // Whom the other crew has, or is about to have, at the ball. null = a loose ball
    const holder = b.team !== team ? s.players[b.owner ?? (b.mode === 'pass' ? b.target : null)] ?? null : null;
    const spots = mine ? support(m, runners.filter((p) => p.id !== b.owner && p.id !== b.target && !own(p)), d, Y) : null;
    // One goes at the ball. A strong crew sends two, but only close to its own goal or when it waited for this moment.
    const close = holder && Math.abs(holder.x - ownX) < 22, press = holder ? (close ? L.press : 1) + (Y.wait && holder.x * d < 0 ? 1 : 0) : L.press;
    const men = mine || !holder ? null : mark(m, chasers.slice(press).filter((p) => !own(p)), foes(runners[0] || s.players[team * PER_TEAM]).filter((q) => !q.keeper && q.down <= 0 && q !== holder), ownX);
    const zone = mine || holder ? null : line(chasers.slice(press).filter((p) => !own(p)), b, d);
    for (const p of runners) {
      if (own(p)) continue;
      if (b.owner === p.id) { carry(m, p, L, d); continue; }
      if (b.target === p.id && b.bank) { go(p, b.at.x, b.at.z, 1); continue; }
      if (b.target === p.id) { go(p, b.x + b.vx * 0.25, b.z + b.vz * 0.25, 1); continue; }
      if (mine) { const q = spots.get(p); go(p, q.x, q.z, L.pace); continue; }
      const chases = chasers.indexOf(p) < press;
      if (chases && !holder) { go(p, b.x + b.vx * 0.25, b.z + b.vz * 0.25, L.pace); continue; }
      if (chases && !holder.keeper && !(Y.wait && holder.x * d > 9 - Y.wait)) { // who waits lets the other crew come, then two attack at once
        go(p, holder.x + holder.vx * 0.15, holder.z + holder.vz * 0.15, L.pace);
        const near = Math.hypot(holder.x - p.x, holder.z - p.z);
        if (b.owner === holder.id && near < 2.3 * m.st[team].ram && !human && !risky(m, p.x) && rng.chance(L.dash * STEP)) m.dash(p, holder.x - p.x, holder.z - p.z);
        continue;
      }
      if (!holder) { const q = zone.get(p); go(p, q.x, q.z, L.pace); continue; }
      guard(p, men.get(p), b, ownX, d, Y, L.pace);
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
  const sling = L.sling && Math.abs(p.z) > 8 && SLINGS.find((q) => q.z * p.z > 0 && (q.x - p.x) * d > 0 && (q.x - p.x) * d < 6);
  if (sling) go(p, sling.x, Math.sign(p.z) * (FIELD.z - 0.8), L.pace); else go(p, d * (FIELD.x - AREA - 0.2), Math.max(2.5 - FIELD.z, Math.min(FIELD.z - 2.5, z)), L.pace);
  if (p.plan.wind > 0) { p.plan.wind -= STEP; if (p.plan.wind <= 0) m.shoot(p, p.plan.aim, p.plan.power); return; }
  p.plan.t = (p.plan.t ?? L.think) - STEP;
  if (p.plan.t > 0) return;
  p.plan.t = L.think * rng.range(0.7, 1.3);
  if (dist < L.shot && (nearest > 1.1 || rng.chance(0.5)) && rng.chance(0.75)) {
    const aim = rng.chance(0.6) ? null : rng.range(-1, 1), power = s.over[p.team] > 0 ? 1 : rng.next() * L.power, wait = power * m.TUNE.charge * (m.st[p.team].charge - 1);
    if (wait > 0 && s.over[p.team] <= 0) Object.assign(p.plan, { wind: wait, aim, power }); else m.shoot(p, aim, power); // a piece that charges longer costs the computer time, too
    return;
  }
  if ((nearest < 2 && rng.chance(0.6)) || p.hold > 2.6 / m.style[p.team].pass || rng.chance(0.12 * m.style[p.team].pass) || (m.mates(p).some((q) => q.down <= 0 && (q.x - p.x) * d > 3 && m.openness(q) > 4) && rng.chance(0.25))) m.pass(p); // also when somebody in front is free
}
