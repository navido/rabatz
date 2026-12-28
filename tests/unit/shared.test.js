import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TEXTS, detectLanguage, setLanguage } from '../../src/shared/i18n.js';
import { TEAMS } from '../../src/shared/teams.js';
import { clockText, messageFor } from '../../src/ui/index.js';
import { toField } from '../../src/input/index.js';

test('both languages have the same keys and variables', () => {
  assert.deepEqual(Object.keys(TEXTS.de).sort(), Object.keys(TEXTS.en).sort());
  const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
  for (const k of Object.keys(TEXTS.de)) assert.deepEqual(vars(TEXTS.de[k]), vars(TEXTS.en[k]), k);
  assert.equal(detectLanguage('en-US'), 'en'); assert.equal(detectLanguage('fr'), 'de');
});
test('every text key in the code exists', () => {
  const ui = readdirSync(new URL('../../src/ui/', import.meta.url)).map((f) => `src/ui/${f}`), code = [...ui, 'src/main.js', 'src/shift.js', 'src/view/shift.js'].map((f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')).join('\n');
  const used = [...code.matchAll(/['"]((?:menu|act|msg|end|stat|link|pause|tour|wear|champ|how|item|shift)\.\w+)['"]/g)].map((m) => m[1]);
  assert.ok(used.length > 25); for (const k of used) assert.ok(k in TEXTS.de, k);
});
test('the sim uses no clock, no chance and no page', () => {
  const dir = new URL('../../src/sim/', import.meta.url);
  for (const f of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*/g, ''), /Math\.random|Date\.|performance|document|window/, f);
});
test('up on the screen is the way to the other goal, for both people', () => { assert.deepEqual(toField(0.5, -1, false), { x: 1, z: 0.5 }); assert.deepEqual(toField(0.5, -1, true), { x: -1, z: -0.5 }); });
test('clock and messages', () => {
  setLanguage('de');
  assert.equal(clockText(119.2), '2:00'); assert.equal(clockText(9), '0:09');
  assert.equal(messageFor({ type: 'goal', team: 0, points: 2, player: 1 }, 0, TEAMS).sub, 'Vex trifft!');
  assert.equal(messageFor({ type: 'item', kind: 'oil', team: 0 }, 1, TEAMS).text, TEXTS.de['item.oilUs']);
  assert.equal(messageFor({ type: 'nothing' }, 0, TEAMS), null); assert.equal(messageFor({ type: 'item', kind: '__proto__' }, 0, TEAMS), null);
});
