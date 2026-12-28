// Writes roof.json, the matches that golden.test.js compares with. Only after a change of the rules on purpose.
import { writeFileSync } from 'node:fs';
import { createMatch } from '../../../src/sim/index.js';

const list = Array.from({ length: 10 }, (_, i) => {
  const seed = i + 1, m = createMatch({ seed, humans: [false, false], level: seed % 3 }), s = m.state;
  let steps = 0; while (s.phase !== 'end') { m.step(); steps++; }
  return { seed, steps, score: s.score, stats: s.stats, at: s.players.map((p) => +(p.x + p.z * 3).toFixed(6)), ball: +(s.ball.x + s.ball.z).toFixed(6) };
});
writeFileSync(new URL('roof.json', import.meta.url), JSON.stringify(list));
