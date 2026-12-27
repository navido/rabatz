// Lets the computer play against itself on all processor cores and prints who wins. The same seed gives the same table.
//   node scripts/balance.mjs arenas [matches] [level]    wins of the left side, goals, scrapped clones, share of the dangers
//   node scripts/balance.mjs gear [matches] [arena]      every single piece against standard gear, in all arenas or in one. ONLY=klotz,bulle checks some
//   node scripts/balance.mjs sets [matches] [arena]      all 63 combinations of pieces against standard gear
//   node scripts/balance.mjs crews [matches]             the crews of the tour with their gear and style against the plain crew
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { ARENAS, ARENA_IDS } from '../src/shared/arenas.js';
import { GEAR, PIECES, SLOTS } from '../src/shared/gear.js';
import { ALL_ITEMS } from '../src/shared/constants.js';
import { createMatch } from '../src/sim/index.js';

// One job (with gear both sides play the same seed): { arena, gear, n, level, crew }. Sides change after every match, so only the gear counts. The result is seen from the crew with the gear.
export function play({ arena, gear = null, n, level = 1, crew = false, seed = 1 }) {
  const sum = { n, points: 0, left: 0, goals: 0, kos: 0, danger: 0 };
  for (let i = 0; i < n; i++) {
    const side = i % 2, sets = side ? [null, gear] : [gear, null], style = ARENAS.find((a) => a.id === arena).style, styles = crew ? (side ? [{}, style] : [style, {}]) : [{}, {}];
    const m = createMatch({ seed: seed + (gear ? i >> 1 : i) * 7919, humans: [false, false], level, arena, gear: sets, items: ALL_ITEMS, styles }), s = m.state;
    while (s.phase !== 'end') { m.step(); for (const e of m.drainEvents()) if (e.type === 'ko') { sum.kos++; if (e.by) sum.danger++; } }
    const left = s.winner === null ? 0.5 : s.winner === 0 ? 1 : 0;
    sum.left += left; sum.points += side ? 1 - left : left; sum.goals += s.score[0] + s.score[1];
  }
  return sum;
}
async function all(jobs, part = 50) { // spreads small parts over the cores
  const parts = jobs.flatMap((job, j) => Array.from({ length: Math.ceil(job.n / part) }, (_, k) => ({ j, ...job, n: Math.min(part, job.n - k * part), seed: 1 + k * 1000003 })));
  const out = jobs.map(() => ({ n: 0, points: 0, left: 0, goals: 0, kos: 0, danger: 0 })); let next = 0;
  await Promise.all(Array.from({ length: Math.min(parts.length, Number(process.env.CORES) || availableParallelism()) }, () => new Promise((done, bad) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'play' }), give = () => { if (next < parts.length) w.postMessage(parts[next++]); else { w.terminate(); done(); } };
    w.on('message', ({ j, sum }) => { for (const k of Object.keys(sum)) out[j][k] += sum[k]; give(); }); w.on('error', bad); give();
  })));
  return out;
}
const pc = (v) => `${(v * 100).toFixed(1)} %`, sure = (n) => 98 / Math.sqrt(n);
async function main([what = 'arenas', n = '200', extra]) {
  const count = Number(n); let jobs, name, limits = null;
  if (what === 'arenas') { jobs = ARENA_IDS.map((arena) => ({ arena, n: count, level: Number(extra ?? 1) })); name = (j) => j.arena; }
  else if (what === 'crews') { jobs = ARENAS.map((a) => ({ arena: a.id, gear: a.gear, crew: true, n: count })); name = (j) => j.arena; }
  else if (what === 'gear') { jobs = (extra ? [extra] : ARENA_IDS).flatMap((arena) => PIECES.filter((p) => !process.env.ONLY || process.env.ONLY.split(',').includes(p)).map((p) => ({ arena, gear: { [GEAR[p].slot]: p }, n: count }))); name = (j) => `${j.arena} ${Object.values(j.gear)}`; limits = [0.4, 0.6]; }
  else if (what === 'sets') {
    const of = (slot) => [null, ...PIECES.filter((p) => GEAR[p].slot === slot)], sets = of('armour').flatMap((a) => of('arm').flatMap((b) => of('boots').map((c) => ({ [SLOTS[0]]: a, [SLOTS[1]]: b, [SLOTS[2]]: c })))).filter((s) => Object.values(s).some(Boolean));
    jobs = sets.map((gear) => ({ arena: extra || 'dach', gear, n: count })); name = (j) => Object.values(j.gear).map((v) => v || '-').join(' '); limits = [0, 0.65];
  } else throw new Error('arenas, gear, sets or crews');
  const t = Date.now(), out = await all(jobs);
  console.log(`${what}, ${count} matches each, accurate to about ${sure(count).toFixed(1)} points`);
  jobs.map((j, i) => ({ j, o: out[i] })).sort((a, b) => (what === 'sets' ? b.o.points - a.o.points : 0)).forEach(({ j, o }) => {
    const win = o.points / o.n, off = limits && (win < limits[0] || win > limits[1]) ? '  <-- outside' : '';
    console.log(`${name(j).padEnd(28)} wins ${pc(win).padStart(7)}  left ${pc(o.left / o.n).padStart(7)}  goals ${(o.goals / o.n).toFixed(1).padStart(5)}  scrapped ${(o.kos / o.n).toFixed(1).padStart(5)}  by dangers ${pc(o.danger / Math.max(1, o.kos))}${off}`);
  });
  console.log(`${((Date.now() - t) / 1000).toFixed(0)} s`);
}
if (!isMainThread && workerData === 'play') parentPort.on('message', ({ j, ...job }) => parentPort.postMessage({ j, sum: play(job) }));
else if (process.argv[1]?.endsWith('balance.mjs')) await main(process.argv.slice(2));
