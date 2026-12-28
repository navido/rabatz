// The state of the match as a small list for the other phone. The other side checks every value.
import { KINDS, TRAIN } from '../shared/arenas.js';
import { ALL_ITEMS, ARMOUR, PER_TEAM, PLAYERS } from '../shared/constants.js';

const ANIMS = ['idle', 'run', 'dribble', 'pass', 'shoot', 'jumpshot', 'tackle', 'save', 'cheer', 'sad', 'down'];
const PHASES = ['kickoff', 'play', 'goal', 'end'], MODES = ['held', 'loose', 'pass', 'shot'];
const r = (v) => Math.round(v * 100) / 100;
const DANGER = ['quiet', 'warn', 'on'];
const PLAYER = 16;

export function pack(s, n) {
  const b = s.ball, d = s.danger;
  return {
    t: 's', n,
    m: [PHASES.indexOf(s.phase), r(s.clock), s.golden ? 1 : 0, ...s.score, ...s.volt.map(r), ...s.rabatz.map(r), ...s.stim.map(r), ...s.oil.map(r), r(s.wreck), ...s.controlled, ...s.charge.map(r), s.winner ?? -1, ...s.magnet.map(r), ...s.over.map(r), ...s.jam.map(r), r(s.players[1].max), r(s.players[PER_TEAM + 1].max)],
    d: d ? [KINDS.indexOf(d.kind), DANGER.indexOf(d.phase), r(d.t), d.mask, r(d.pos), d.dir, KINDS.indexOf(d.next), r(d.show)] : 0,
    b: [r(b.x), r(b.y), r(b.z), r(b.vx), r(b.vy), r(b.vz), b.owner ?? -1, MODES.indexOf(b.mode), b.team ?? -1, b.target ?? -1],
    p: s.players.flatMap((p) => [r(p.x), r(p.y), r(p.z), r(p.vx), r(p.vz), r(p.face), ANIMS.indexOf(p.anim), r(p.animT), p.side || 0, r(p.down), r(p.safe), r(p.hold), p.dash > 0 ? 1 : 0, Math.round(p.hp), p.ko ? 1 : 0, p.sling > 0 ? 2 : r(p.run)]),
    i: s.item ? [ALL_ITEMS.indexOf(s.item.kind), r(s.item.x), r(s.item.z), r(s.item.t)] : 0,
    w: s.stats.flatMap((q) => [q.slams, q.kos, q.saves, q.coils]),
  };
}

// Nothing in a match is ever this large. Larger numbers would break the picture for good.
const numbers = (list, n) => Array.isArray(list) && list.length === n && list.every((v) => Number.isFinite(v) && Math.abs(v) < 1e4);
const id = (v) => (Number.isInteger(v) && v >= 0 && v < PLAYERS ? v : null), team = (v) => (v === 0 || v === 1 ? v : null);

const danger = (d) => ({ kind: KINDS[d[0]] ?? null, phase: DANGER[d[1]] || 'quiet', t: d[2], mask: d[3] & 63, pos: d[4], dir: d[5] < 0 ? -1 : 1, next: KINDS[d[6]] ?? null, show: d[7] });

// null when something is wrong
export function unpack(d) {
  if (!d || !numbers(d.m, 27) || !numbers(d.b, 10) || !numbers(d.p, PLAYER * PLAYERS) || !numbers(d.w, 8) || (d.i && !numbers(d.i, 4)) || (d.d && !numbers(d.d, 8))) return null;
  const m = d.m, b = d.b, pair = (i) => [m[i], m[i + 1]], stats = (i) => ({ slams: d.w[i], kos: d.w[i + 1], saves: d.w[i + 2], coils: d.w[i + 3] });
  return {
    phase: PHASES[m[0]] || 'play', clock: m[1], golden: !!m[2], score: pair(3), volt: pair(5), rabatz: pair(7), stim: pair(9), oil: pair(11), wreck: m[13],
    controlled: [id(m[14]) ?? 1, id(m[15]) ?? PER_TEAM + 1], charge: pair(16), winner: team(m[18]), magnet: pair(19), over: pair(21), jam: pair(23), danger: d.d ? danger(d.d) : null,
    ball: { x: b[0], y: b[1], z: b[2], vx: b[3], vy: b[4], vz: b[5], owner: id(b[6]), mode: MODES[b[7]] || 'loose', team: team(b[8]), target: id(b[9]) },
    players: Array.from({ length: PLAYERS }, (_, i) => {
      const p = d.p.slice(i * PLAYER, (i + 1) * PLAYER);
      return { id: i, team: i < PER_TEAM ? 0 : 1, keeper: i % PER_TEAM === 0, x: p[0], y: p[1], z: p[2], vx: p[3], vz: p[4], face: p[5], anim: ANIMS[p[6]] || 'idle', animT: p[7], side: p[8], down: p[9], safe: p[10], hold: p[11], dash: p[12], hp: p[13], max: Math.max(1, m[i < PER_TEAM ? 25 : 26]) || ARMOUR, ko: !!p[14], sling: p[15] === 2 ? 1 : 0, run: p[15] === 2 ? 0 : Math.max(0, Math.min(1, p[15])) };
    }),
    item: d.i ? { kind: ALL_ITEMS[d.i[0]] || ALL_ITEMS[0], x: d.i[1], z: d.i[2], t: d.i[3] } : null,
    stats: [stats(0), stats(4)],
  };
}

// Between two snapshots everything goes on in a straight line.
export function drift(s, dt) {
  for (const p of s.players) { if (s.phase === 'play') { p.x += p.vx * dt; p.z += p.vz * dt; } p.animT += dt; }
  const b = s.ball;
  if (b.owner === null && s.phase !== 'kickoff') { b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.max(0.16, b.y + b.vy * dt); if (b.y > 0.17) b.vy -= 11 * dt; }
  const d = s.danger;
  if (d && (s.phase === 'play' || d.phase === 'on')) { d.t = Math.max(0, d.t - dt); if (d.show > 0) d.show = Math.max(0.01, d.show - dt); if (d.kind === 'train' && d.phase === 'on') d.pos += d.dir * TRAIN.speed * dt; }
}
