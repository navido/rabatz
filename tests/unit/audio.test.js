import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAudio } from '../../src/audio/index.js';
import { SILENT, SOUNDS } from '../../src/audio/effects.js';
import { DRUMS, drum } from '../../src/audio/kit.js';
import { BARS, CHORDS, SONGS, readStep } from '../../src/audio/songs.js';
import { ARENA_IDS } from '../../src/shared/arenas.js';
import { ALL_ITEMS } from '../../src/shared/constants.js';

// A sound card without sound: counts what is started, the clock stands still until the test moves it.
function fakeCard() {
  const card = { now: 0, started: 0, sources: new Set(), state: 'running' };
  const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : (...a) => { for (const x of a) assert.ok(Number.isFinite(x), `${String(k)}(${a})`); }), set(o, k, v) { assert.ok(Number.isFinite(v)); o[k] = v; return true; } });
  const node = (source) => {
    const n = { connect() {}, disconnect() {}, onended: null };
    for (const k of ['gain', 'frequency', 'detune', 'Q', 'pan', 'delayTime', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = param();
    if (source) Object.assign(n, { until: Infinity, start(at = card.now) { assert.ok(Number.isFinite(at)); card.started++; card.sources.add(n); if (n.buffer && !n.loop) n.until = Math.min(n.until, at + n.buffer.duration / (n.playbackRate.value || 1)); }, stop(at = card.now) { assert.ok(Number.isFinite(at)); n.until = at; } });
    return n;
  };
  class Context {
    constructor() { return new Proxy(this, { get: (o, k) => (k in o ? o[k] : k.startsWith?.('create') ? () => node(/Oscillator|BufferSource/.test(k)) : undefined) }); }
    get state() { return card.state; }
    get currentTime() { return card.now; }
    get sampleRate() { return 8000; }
    createBuffer(n, size, rate) { const d = Array.from({ length: n }, () => new Float32Array(size)); return { duration: size / rate, getChannelData: (i) => d[i] }; }
    resume() { card.state = 'running'; return Promise.resolve(); }
    suspend() { card.state = 'suspended'; return Promise.resolve(); }
  }
  card.run = (seconds) => { card.now += seconds; for (const n of card.sources) if (n.until <= card.now) { card.sources.delete(n); n.onended?.(); } };
  card.window = { AudioContext: Context, navigator: {}, addEventListener() {}, document: { hidden: false, addEventListener(type, f) { card.visible = f; } } };
  return card;
}
function withCard(work) { const card = fakeCard(); globalThis.window = card.window; try { const audio = createAudio(); audio.unlock(); work(audio, card); } finally { delete globalThis.window; } }
const state = (more) => ({ phase: 'play', charge: [0, 0], rabatz: [0, 0], danger: null, ...more });

test('every event of the documentation has a sound or is silent on purpose', () => {
  const text = readFileSync(new URL('../../docs/architecture.md', import.meta.url), 'utf8');
  const line = text.match(/^Events: (.*?)\. From/m)[1].split(', '), table = [...text.matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]);
  assert.ok(line.length >= 20 && table.length >= 8);
  for (const name of [...line, ...table, 'click', 'star', 'reward', 'champion']) assert.ok(Object.hasOwn(SOUNDS, name) !== SILENT.includes(name), name);
});
test('all patterns are complete and every arena has its own tune of at least 16 bars', () => {
  for (const id of [...ARENA_IDS, 'menu']) {
    const s = SONGS[id]; assert.ok(s && BARS[id] >= 16, id);
    for (const name of [...Object.keys(s.mix), ...Object.keys(s.rage)]) assert.ok(DRUMS[name] && s.mix[name] > 0, `${id} ${name}`);
    for (const r of Object.values(s.rage)) assert.equal(r.length, 16);
    for (const p of s.sections) {
      for (const c of p.chords) assert.ok(CHORDS[c], `${id} ${c}`);
      for (const [name, list] of Object.entries({ ...p.drums, ...Object.fromEntries(Object.entries(p.fill || {}).map(([k, v]) => [`${k} `, [v]])) })) { assert.ok(name.trim() in s.mix, `${id} ${name}`); for (const row of list) if (row) assert.equal(row.length, 16, `${id} ${name}`); }
      for (const part of ['bass', 'lead', 'arp', 'stab']) for (const row of p[part] || []) { if (!row) continue; assert.ok(s.voices[part], `${id} ${part}`); assert.equal(row.length, 16, `${id} ${part}`); for (const n of row) assert.ok(n === null || Number.isInteger(n), `${id} ${part}`); }
    }
    for (let bar = 0; bar < BARS[id]; bar++) { let n = 0; for (let i = 0; i < 16; i++) readStep(s, bar * 16 + i, false, () => n++); assert.ok(n >= 6, `${id} bar ${bar} is nearly empty`); }
  }
  assert.equal(new Set(ARENA_IDS.map((id) => SONGS[id])).size, ARENA_IDS.length);
});
test('drums are finite, full and end softly', () => { for (const name of Object.keys(DRUMS)) { const d = drum(name, 22050); assert.ok(d.every(Number.isFinite), name); assert.ok(Math.abs(Math.max(...d.map(Math.abs)) - 1) < 1e-3, name); assert.ok(Math.abs(d[d.length - 1]) < 0.05, name); } });
test('without a sound card every call does nothing', () => {
  const a = createAudio(); a.unlock(); a.place('kuehl'); a.music(true, true); a.update(); a.update(state(), 0); a.event({ type: 'goal' }); a.setOn(false); a.setOn(true); a.music(false);
});
test('strange events from the other phone do no harm', () => withCard((audio, card) => {
  for (const e of [null, {}, { type: '__proto__' }, { type: 'constructor' }, { type: 'item', kind: 'toString' }, { type: 'show', kind: '__proto__' }]) audio.event(e);
  for (const type of Object.keys(SOUNDS)) { audio.event({ type, x: NaN, z: 'left', power: {}, dir: '?', n: Infinity, points: [], kind: 7 }); card.run(5); }
  for (const kind of ALL_ITEMS) { const n = card.started; audio.event({ type: 'item', kind }); assert.ok(card.started > n, kind); card.run(5); }
}));
test('many hits in a row do not pile up', () => withCard((audio, card) => {
  let most = 0;
  for (let i = 0; i < 400; i++) { audio.event({ type: ['slam', 'smash', 'ko', 'goal'][i % 4], z: 5 }); card.run(1 / 60); most = Math.max(most, card.sources.size); }
  assert.ok(most < 220, `${most} sources`); card.run(6); assert.equal(card.sources.size, 0);
}));
test('music and charge stop with the pause, and nothing is planned while the page is hidden', () => withCard((audio, card) => {
  const frames = (n, s) => { for (let i = 0; i < n; i++) { audio.update(s, 0); card.run(1 / 60); } };
  audio.place('linie'); audio.music(true); frames(60, state({ charge: [0.4, 0], danger: { kind: 'train', phase: 'warn' } }));
  assert.ok(card.started > 40);
  audio.music(false); card.run(5); assert.equal(card.sources.size, 0, 'silent after the pause');
  const n = card.started; frames(60, state({ charge: [0.4, 0] })); assert.equal(card.started, n);
  audio.music(true); frames(5, state()); assert.ok(card.started > n);
  card.window.document.hidden = true; card.visible(); const m = card.started; frames(30, state()); assert.equal(card.started, m);
  card.window.document.hidden = false; card.visible(); frames(10, state()); assert.ok(card.started > m);
  audio.setOn(false); const k = card.started; frames(30, state()); audio.event({ type: 'goal' }); assert.equal(card.started, k);
}));
test('the end of a match is faster and Rabatz brings more drums', () => {
  const count = (hurry, s) => { let n; withCard((audio, card) => { audio.place('kanal'); audio.music(true, hurry); for (let i = 0; i < 300; i++) { audio.update(s, 0); card.run(1 / 60); } n = card.started; }); return n; };
  const plain = count(false, state()); assert.ok(count(true, state()) > plain * 1.05); assert.ok(count(false, state({ rabatz: [3, 0] })) > plain * 1.05);
});
