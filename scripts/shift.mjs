// Plays the levels of "last shift" in all ways and prints which ones win.
//   node scripts/shift.mjs [card] [level]     card: bank, wreck or none. level: id
import { fileURLToPath } from 'node:url';
import { LEVELS, ROAD, cleanCard } from '../src/shared/shift.js';
import { createShift, widthOf } from '../src/sim/shift.js';
import { createRng } from '../src/sim/rng.js';

// A player made of simple rules. way: '01101' = left or right for every pair of gates. lag: seconds between two looks, miss: how badly it aims.
export function play({ level = 0, card = null, way, lag = 0.25, miss = 0.3, seed = 1 }) {
  const m = createShift({ level, card }), s = m.state, rng = createRng(seed); let wait = 0, x = 0;
  while (s.phase === 'play' && s.t < 200) {
    wait -= 1 / 60;
    if (wait <= 0) {
      wait = lag;
      const row = s.rows[0], side = row ? Number(way[s.log.length]) : 0, goal = row && ((side ^ (row.swap && row.d < 31 ? 1 : 0)) ? 2.5 : -2.5), near = s.foes.reduce((a, f) => (!a || f.d < a.d ? f : a), null), stone = s.stones.find((q) => q.d < 9);
      const box = card && s.boxes.find((b) => b.kind === card && b.d < 30), g = row?.gates[side];
      if (row && row.d < ROAD.gate * 1.2) x = goal;                                                     // through the gate
      else if (near && near.d < 13) x = near.x;                                                          // whoever is close
      else if (box) x = card === 'bank' ? 0 : box.x;
      else if (g?.kind === 'add' && g.n < g.max && row.d < 32) x = goal;                     // raises the gate
      else if (near) x = near.x; else if (s.boss) x = s.boss.x;
      if (stone && !(row && row.d < 5)) { const at = stone.x - stone.d * -stone.vx / 11, far = widthOf(s.n) + 0.7; if (Math.abs(at - x) < far) x = at > 0 ? at - far : at + far; } // steps aside
      x += rng.range(-miss, miss);
    }
    m.step({ x }); m.drainEvents();
  }
  return { won: s.phase === 'won', left: s.left, t: s.t, n: s.n, force: s.log.map((g) => Math.round(g.force)), log: s.log };
}
export const pairs = (level = 0) => LEVELS[level].script.filter((e) => e.gates).length;
export const ways = (level = 0) => Array.from({ length: 2 ** pairs(level) }, (_, i) => i.toString(2).padStart(pairs(level), '0'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const card = cleanCard(process.argv[2]);
  LEVELS.forEach((plan, level) => {
    if (process.argv[3] && process.argv[3] !== plan.id) return;
    const all = ways(level).map((way) => ({ way, runs: [1, 2, 3, 4].map((seed) => play({ level, card, way, seed })) }));
    console.log(`${plan.id}, card ${card || 'none'}. 0 = left gate, 1 = right gate`);
    for (const { way, runs } of all) { const r = runs[0]; console.log(`${way}  wins ${runs.filter((q) => q.won).length}/4  boss left ${(r.left * 100).toFixed(0).padStart(3)} %  ${r.t.toFixed(0)} s  clones ${String(r.n).padStart(3)}  force ${r.force.join(' ')}`); }
    const good = all.filter((a) => a.runs.every((r) => r.won)), sure = good.flatMap((a) => a.runs);
    console.log(`${good.length} of ${all.length} ways win every time`);
    if (good.length) console.log(`need: [${plan.need.map((_, i) => Math.round(sure.reduce((a, r) => a + r.force[i], 0) / sure.length)).join(', ')}]`);
  });
}
