// Ice, train, vents and the changing show. The clock runs only during play, so a goal never hides a warning.
// tools: { say, scrap(player, by), launch(player), foul(player) } = what a danger may do to a runner. See docs/architecture.md.
import { SHOW, TRAIN, VENT, VENTS, onIce } from '../shared/arenas.js';
import { STEP } from '../shared/constants.js';

const PASSING = (TRAIN.from * 2 + TRAIN.length) / TRAIN.speed; // seconds from the first to the last coach
export function createDangers(s, danger, rng, { say, scrap, launch }) {
  if (!danger) return { step() {}, kickoff() {}, icy: () => false };
  const show = danger === 'show', b = s.ball;
  const d = s.danger = { kind: null, phase: 'quiet', t: 0, mask: 0, pos: 0, dir: 1, next: null, show: 0 };
  let left = show ? SHOW.tell + 1.5 : Infinity, since = 0, pair = 0;
  const quiet = (t) => { d.phase = 'quiet'; d.t = t; d.mask = 0; };
  function begin(kind) {
    d.kind = kind; pair = 0;
    if (kind === 'ice') { d.phase = 'on'; d.t = 0; d.mask = 0; } else quiet(kind === 'train' ? (show ? 3 : 9) : 1.5);
  }
  if (!show) begin(danger);

  function train(playing) {
    if (d.phase === 'on') {
      d.pos += d.dir * TRAIN.speed * STEP;
      const tail = d.pos - d.dir * TRAIN.length, from = Math.min(d.pos, tail), to = Math.max(d.pos, tail);
      for (const p of s.players) if (!p.keeper && !p.ko && p.fresh <= 0 && Math.abs(p.x) < TRAIN.half + 0.25 && p.z > from - 0.3 && p.z < to + 0.3) { p.vx = Math.sign(p.x || 1) * 4; p.vz = d.dir * 16; scrap(p, 'train'); }
      if (b.owner === null && Math.abs(b.x) < TRAIN.half + 0.2 && b.y < 3 && b.z > from && b.z < to) { // back to where it came from
        const side = b.vx ? -Math.sign(b.vx) : Math.sign(b.x) || 1;
        b.x = side * (TRAIN.half + 0.2); b.vx = side * Math.max(12, Math.abs(b.vx) * 0.8); b.vy = 4; b.vz += d.dir * 3; b.mode = 'loose'; b.target = null; say('wall', { x: b.x, z: b.z });
      }
      if (d.dir * tail > TRAIN.from) quiet(show ? 8 : TRAIN.every - TRAIN.warn - PASSING + rng.range(-3, 3));
      return;
    }
    if (!playing) return;
    d.t -= STEP;
    if (d.phase === 'warn') { if (d.t <= 0) { d.phase = 'on'; d.t = PASSING; say('train', { dir: d.dir }); } return; }
    if (d.t <= 0 && since >= TRAIN.calm - TRAIN.warn && left > TRAIN.warn + PASSING) { d.phase = 'warn'; d.t = TRAIN.warn; d.dir = rng.sign(); d.pos = -d.dir * TRAIN.from; say('warn', { kind: 'train', dir: d.dir, mask: 0 }); }
  }
  let burnt = [], blown = false;
  function vents() {
    d.t -= STEP;
    if (d.phase === 'quiet') { if (d.t <= 0 && left > VENT.warn + VENT.open) { d.phase = 'warn'; d.t = VENT.warn; d.mask = 3 << pair * 2; pair = (pair + 1) % (VENTS.length / 2); say('warn', { kind: 'vents', mask: d.mask, dir: 1 }); } return; }
    if (d.phase === 'warn') { if (d.t > 0) return; d.phase = 'on'; d.t = VENT.open; burnt = []; blown = false; say('vent', { mask: d.mask }); }
    VENTS.forEach((v, i) => {
      if (!(d.mask >> i & 1)) return;
      for (const p of s.players) if (!p.keeper && !p.ko && p.fresh <= 0 && !burnt.includes(p.id) && Math.hypot(p.x - v.x, p.z - v.z) < VENT.r) { burnt.push(p.id); launch(p); }
      if (!blown && b.owner === null && b.y < 1.5 && Math.hypot(b.x - v.x, b.z - v.z) < VENT.r) { blown = true; b.vy = 10; b.mode = 'loose'; b.target = null; }
    });
    if (d.t <= 0) quiet(VENT.pause);
  }
  return {
    icy: (x, z) => d.kind === 'ice' && onIce(x, z),
    step() {
      const playing = s.phase === 'play';
      if (d.kind === 'train') train(playing); // a train that drives goes on after a goal
      if (!playing) return;
      since += STEP;
      if (d.kind === 'vents') vents();
      if (!show) return;
      left -= STEP;
      if (d.next === null && left <= SHOW.tell) { d.next = rng.pick(SHOW.rules.filter((k) => k !== d.kind)); say('show', { kind: d.next }); }
      d.show = left <= SHOW.tell ? Math.max(0.01, left) : 0;
      if (left <= 0) { left = SHOW.every; begin(d.next); d.next = null; d.show = 0; say('rule', { kind: d.kind }); }
    },
    kickoff() { // everybody stands somewhere else now, so a warning starts again from its beginning
      since = 0;
      if (d.kind === 'train') { if (d.phase !== 'quiet') quiet(d.phase === 'warn' ? 0 : show ? 8 : TRAIN.every - TRAIN.warn); } else if (d.kind === 'vents') quiet(Math.max(1.5, d.t));
    },
  };
}
