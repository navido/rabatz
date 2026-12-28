import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMatch } from '../../src/sim/index.js';

// data/roof.json was written by data/write.mjs in version 0.5, with the larger field. Write it again only when the rules change on purpose.
test('a match with default settings is the same as before', () => {
  for (const old of JSON.parse(readFileSync(new URL('data/roof.json', import.meta.url), 'utf8'))) {
    const m = createMatch({ seed: old.seed, humans: [false, false], level: old.seed % 3 }), s = m.state;
    let steps = 0; while (s.phase !== 'end') { m.step(); steps++; }
    assert.deepEqual({ seed: old.seed, steps, score: s.score, stats: s.stats, at: s.players.map((p) => +(p.x + p.z * 3).toFixed(6)), ball: +(s.ball.x + s.ball.z).toFixed(6) }, old);
  }
});
