import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ARENAS, KINDS } from '../../src/shared/arenas.js';
import { ALL_ITEMS } from '../../src/shared/constants.js';
import { GEAR, PIECES, SLOTS } from '../../src/shared/gear.js';
import { TEXTS, setLanguage, t } from '../../src/shared/i18n.js';
import { CREWS, OWN, TEAMS, matchTeams } from '../../src/shared/teams.js';
import { STAR_PRIZES, cleanTour } from '../../src/shared/tour.js';
import { gearText, wayTo } from '../../src/ui/gear.js';
import { alarms } from '../../src/ui/hud.js';
import { ICON_IDS, TINT, dangerIcon, icon } from '../../src/ui/icons.js';
import { messageFor } from '../../src/ui/message.js';
import { nextArena, prizeIcon, prizeKey, starsLeft } from '../../src/ui/tour.js';

const has = (k) => { for (const l of ['de', 'en']) assert.ok(k in TEXTS[l], `${l} ${k}`); };
const tour = (...best) => cleanTour({ best });

test('every arena, crew, piece and power-up has its texts and its sign', () => {
  for (const a of ARENAS) { has(`arena.${a.id}`); has(`rule.${a.id}`); has(`danger.${dangerIcon(a.danger)}`); assert.ok(ICON_IDS.includes(dangerIcon(a.danger))); assert.ok(TINT[a.id]); }
  for (const { id } of [OWN, ...Object.values(CREWS)]) { has(`team.${id}`); has(`short.${id}`); for (const l of ['de', 'en']) assert.ok(TEXTS[l][`short.${id}`].length <= 6); }
  for (const id of PIECES) { for (const k of ['gear', 'up', 'down']) has(`${k}.${id}`); assert.ok(ICON_IDS.includes(id)); assert.ok(wayTo(id), id); }
  for (const id of ALL_ITEMS) { for (const k of ['power', 'does', 'item']) has(`${k}.${id}`); assert.ok(ICON_IDS.includes(id)); }
  for (const s of SLOTS) { has(`slot.${s}`); assert.ok(ICON_IDS.includes(s)); }
  for (const p of STAR_PRIZES) { has(prizeKey(p)); assert.ok(ICON_IDS.includes(prizeIcon(p))); }
});
test('every key and every sign that the screens name exists', () => {
  const dir = new URL('../../src/ui/', import.meta.url), code = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const keys = [...code.matchAll(/data-[tlp]="([\w.]+)"|\bt\('([\w.]+)'/g)].map((m) => m[1] || m[2]).filter((k) => !k.endsWith('.'));
  assert.ok(keys.length > 40); for (const k of keys) has(k);
  for (const [, id] of code.matchAll(/\bicon\('(\w+)'\)/g)) assert.ok(ICON_IDS.includes(id), id);
  assert.doesNotMatch(icon('__proto__'), /path|undefined/);
});
test('the tour leads to the first arena that is not won, later to missing stars', () => {
  assert.equal(nextArena(tour(), 0), 'dach'); assert.equal(nextArena(tour(1), 2), 'kuehl'); assert.equal(nextArena(tour(1, 2, 1, 3), 0), 'kanal');
  assert.equal(nextArena(tour(2, 3, 1, 3, 1), 1), 'linie'); assert.equal(nextArena(tour(3, 3, 3, 3, 3), 2), 'kanal');
});
test('the next reward for stars is named', () => {
  setLanguage('en');
  assert.equal(starsLeft(0), '6 ★ more for Block'); assert.equal(starsLeft(6), '2 ★ more for Bull'); assert.equal(starsLeft(14), '1 ★ more for Black chrome'); assert.equal(starsLeft(15), t('tour.all'));
  assert.equal(wayTo('kralle'), 'Win in Dach 44'); assert.equal(wayTo('drall'), 'From 12 stars'); setLanguage('de');
});
test('the danger display warns, counts and announces the next rule', () => {
  const none = { now: null, soon: null }, d = { kind: 'train', phase: 'warn', t: 2.2, mask: 0, show: 0, next: null };
  for (const v of [undefined, null, {}, { ...d, phase: 'quiet' }, { ...d, kind: 'ice', phase: 'on' }]) assert.deepEqual(alarms(v), none);
  assert.deepEqual(alarms(d).now, { kind: 'train', level: 'warn', left: 3 }); assert.deepEqual(alarms({ ...d, phase: 'on' }).now, { kind: 'train', level: 'on', left: null });
  assert.deepEqual(alarms({ ...d, kind: 'ice', phase: 'on', show: 4.1, next: 'vents' }), { now: { kind: 'ice', level: 'quiet', left: null }, soon: { kind: 'vents', level: 'warn', left: 5 } });
  assert.deepEqual(alarms({ kind: null, phase: 'quiet', t: 0, show: 3, next: '__proto__' }), none);
});
test('messages of dangers and new power-ups', () => {
  const say = (e, me = 0, teams = TEAMS) => messageFor(e, me, teams), text = TEXTS.de; setLanguage('de');
  for (const k of ['oil', 'magnet', 'wave', 'jam']) { assert.equal(say({ type: 'item', kind: k, team: 0 }).text, text[`item.${k}`]); assert.equal(say({ type: 'item', kind: k, team: 1 }).text, text[`item.${k}Us`]); }
  assert.equal(say({ type: 'item', kind: 'over', team: 1 }, 0, matchTeams('kanal')).sub, 'Quotenkiller'); assert.equal(say({ type: 'item', kind: 'weld', team: 0 }).sub, undefined);
  assert.equal(say({ type: 'warn', kind: 'train' }).text, 'Zug kommt!'); assert.equal(say({ type: 'warn', kind: 'vents', mask: 3 }), null);
  assert.equal(say({ type: 'show', kind: 'ice' }).text, 'Gleich: Eis'); for (const type of ['show', 'rule']) assert.equal(say({ type, kind: 'constructor' }), null);
  for (const kind of KINDS.slice(1)) assert.ok(say({ type: 'rule', kind }).text);
  assert.equal(say({ type: 'ko', player: 7, by: 'train' }).text, text['msg.koTrain']); assert.equal(say({ type: 'ko', player: 7 }).sub, 'Kralle');
  assert.equal(say({ type: 'scald', player: 7 }), null); assert.equal(say({ type: 'scald', player: 1 }).sub, 'Vex'); assert.equal(say({ type: 'rabatz', team: 1 }, 0, matchTeams('kuehl')).sub, 'Frostbrut');
});
test('the numbers in the gear texts are the ones of the game', () => {
  for (const l of ['de', 'en']) { setLanguage(l); for (const id of PIECES) for (const way of ['up', 'down']) assert.doesNotMatch(gearText(way, id), /NaN|undefined|\{| 0 %|^ ?%|^0/, `${l} ${way} ${id}`); }
  setLanguage('en'); assert.equal(gearText('up', 'klotz'), `${Math.round((GEAR.klotz.armour - 1) * 100)} % more armour`); assert.equal(gearText('up', 'stachel'), `Whoever rams you loses ${GEAR.stachel.spikes} armour`); setLanguage('de');
});
