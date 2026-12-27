import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack } from '../../src/net/code.js';
import * as snap from '../../src/net/snapshot.js';
import { ARENAS } from '../../src/shared/arenas.js';
import { ALL_ITEMS } from '../../src/shared/constants.js';
import { createMatch } from '../../src/sim/index.js';

const FP = Array.from({ length: 32 }, (_, i) => (i + 16).toString(16).toUpperCase()).join(':');
const SDP = ['v=0', 'a=candidate:1 1 udp 2122260223 192.168.1.23 54321 typ host', 'a=candidate:2 1 udp 2122260223 1b2c3d4e-1111-2222-3333-444455556666.local 5000 typ host', 'a=candidate:3 1 tcp 1518280447 192.168.1.23 9 typ host tcptype active',
  'a=ice-ufrag:abCD', 'a=ice-pwd:abcdefghijklmnopqrstuvwx', `a=fingerprint:sha-256 ${FP}`, ''].join('\r\n');

test('a code holds everything and is short', () => {
  const code = pack('offer', SDP), sdp = unpack('offer', code);
  assert.ok(code.length < 220); assert.match(sdp, /192\.168\.1\.23 54321/); assert.match(sdp, /\.local 5000/); assert.ok(sdp.includes(FP)); assert.match(sdp, /a=setup:actpass/); assert.doesNotMatch(sdp, /tcp /);
  assert.equal(unpack('offer', `https://example.org/rabatz/#${code}`), sdp); // from the camera app
});

test('wrong or evil codes are refused', () => {
  const code = pack('offer', SDP);
  for (const bad of ['', null, 'hello', unpack('offer', code), code.replace('R1O', 'R1A'), code.replace('abCD', 'ab\r\na=x'), code.replace('54321', '99999'), code.replace('192.168.1.23', 'evil.example.org'), `${code}~x`, code + '1'.repeat(700)]) assert.equal(unpack('offer', bad), null, String(bad).slice(0, 40));
});

for (const { id: arena } of ARENAS) test(`a snapshot brings the whole picture to the other phone: ${arena}`, () => {
  const m = createMatch({ seed: 6, humans: [false, false], level: 2, arena, items: ALL_ITEMS, gear: [{ armour: 'klotz' }, null] });
  for (let i = 0; i < 2400; i++) {
    m.step(); if (i % 40) continue;
    const d = JSON.parse(JSON.stringify(snap.pack(m.state, i))), s = snap.unpack(d);
    assert.ok(s, `step ${i}`); assert.ok(JSON.stringify(d).length < 1900);
    assert.equal(s.danger?.kind, m.state.danger?.kind); assert.equal(s.danger?.phase, m.state.danger?.phase); assert.equal(s.players[1].max, m.state.players[1].max); assert.equal(s.item?.kind, m.state.item?.kind);
    assert.deepEqual(s.score, m.state.score); assert.equal(s.phase, m.state.phase); assert.equal(s.ball.owner, m.state.ball.owner);
    s.players.forEach((p, k) => { assert.ok(Math.abs(p.x - m.state.players[k].x) < 0.01); assert.equal(p.anim, m.state.players[k].anim); });
  }
});

test('a broken snapshot is ignored', () => {
  const d = snap.pack(createMatch().state, 1);
  for (const bad of [null, {}, { ...d, p: d.p.slice(1) }, { ...d, m: d.m.map(String) }, { ...d, b: 'x' }, { ...d, i: [1] }, { ...d, d: [1] }, { ...d, d: 'x' }, { ...d, b: d.b.map((v, i) => (i === 3 ? 1e308 : v)) }]) assert.equal(snap.unpack(bad), null);
  assert.equal(snap.unpack({ ...d, b: d.b.map((v, i) => (i === 6 ? 99 : v)) }).ball.owner, null);
});
