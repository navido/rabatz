// The match of "last shift". Same rules as the other sim: no page, no clock, no chance of its own. The same level and the same
// commands always give the same end. See docs/architecture.md.
import { STEP } from '../shared/constants.js';
import { CARD, FOES, GIFT, LEVELS, MAX_CLONES, ROAD, START, WEAPONS, cleanCard, forceOf } from '../shared/shift.js';
import { createRng } from './rng.js';

const MOVE = 15;          // how fast the crew slides
const PLATES = 5;         // pieces of armour that the boss loses
const BOSS = { r: 2.4, from: 40, end: 1.5 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const streamsOf = (n) => (n < 25 ? 3 : n < 70 ? 5 : 7);         // balls side by side
export const widthOf = (n) => Math.min(1.7, 0.45 + Math.sqrt(n) * 0.11); // half of the width of the crew
// x: where the crew shall go. Everything else is thrown away
export const cleanAim = (v) => (Number.isFinite(v?.x) ? clamp(v.x, -ROAD.half, ROAD.half) : null);

export function createShift({ level = 0, card = null } = {}) {
  const plan = LEVELS[level] || LEVELS[0], rng = createRng(plan.seed), dt = STEP;
  const state = {
    phase: 'play', t: 0, x: 0, n: START, power: 1, tempo: 0, card: cleanCard(card), // phase: play -> won | lost
    balls: [], foes: [], rows: [], boxes: [], boss: null,
    log: [], kos: 0, left: null, // left: share of the boss that was still there, or 1 when it never came
  };
  let events = [], next = 0, reload = 0.4, volley = 0, id = 0, minions = 0;
  const say = (type, more) => events.push({ type, ...more });

  function lose(by) { if (state.phase !== 'play') return; state.phase = 'lost'; state.left = state.boss ? clamp(state.boss.hp / state.boss.max, 0, 1) : 1; say('lost', { by }); }
  function hurt(n, x) { state.n = Math.max(0, state.n - n); say('leak', { x, n }); if (state.n <= 0) lose('crew'); }
  function wave(kind, n, hp, bite, d = ROAD.far) {
    const f = FOES[kind], row = kind === 'heavy' ? 3 : 6, half = ROAD.half - f.r - 0.2;
    for (let i = 0; i < n; i++) {
      const k = i % row, many = Math.min(row, n - (i - k));
      state.foes.push({ id: ++id, kind, x: clamp((many > 1 ? (k / (many - 1)) * 2 - 1 : 0) * half * 0.92 + rng.range(-0.35, 0.35), -half, half), d: d + Math.floor(i / row) * 1.7 + rng.range(0, 0.9), hp, max: hp, bite, hit: 0 });
    }
  }
  function happen(e) {
    if (e.wave) wave(e.wave, e.n, e.hp, e.bite);
    if (e.gates) state.rows.push({ id: ++id, d: ROAD.far, gates: e.gates.map((g) => ({ ...g, start: g.n, got: 0 })) });
    if (e.box) state.boxes.push({ id: ++id, kind: e.box, x: e.x, d: ROAD.far, gift: e.gift, hits: e.box === 'bank' ? 10 : 2 });
    if (e.boss) { state.boss = { x: 0, d: BOSS.from, hp: e.boss, max: e.boss, speed: e.speed, plates: PLATES, minions: e.minions, t: 0 }; minions = 2; say('boss'); }
  }

  // ---- gates ----
  const rises = (g) => g.kind === 'add' && g.n < g.max;
  function charge(g, x, d, force) {
    g.got += force; const more = Math.floor(g.got / g.per); if (!more) return;
    g.got -= more * g.per; g.n = Math.min(g.max, g.n + more); say('charge', { x, d });
  }
  function take(row) {
    const side = state.x < 0 ? 0 : 1, g = row.gates[side], was = state.n;
    if (g.kind === 'add') state.n += g.n; else if (g.kind === 'times') state.n = Math.round(state.n * g.n); else faster();
    state.n = clamp(state.n, 0, MAX_CLONES);
    state.log.push({ side, kind: g.kind, n: g.n, start: g.start, clones: state.n, force: forceOf(state) });
    say('gate', { x: side ? ROAD.half / 2 : -ROAD.half / 2, good: g.kind === 'tempo' || state.n >= was });
    if (state.n <= 0) lose('crew');
  }
  function faster() { if (state.tempo < WEAPONS.length - 1) { state.tempo++; say('weapon', { tempo: state.tempo }); } else state.power *= 1.5; }
  function open(b) { say('open', { x: b.x, d: b.d, gift: b.gift }); if (b.gift === 'clones') state.n = Math.min(MAX_CLONES, state.n + GIFT.clones); else state.power *= GIFT.power; }

  // ---- balls ----
  function shoot() {
    const w = WEAPONS[state.tempo], s = streamsOf(state.n), half = widthOf(state.n), all = state.n * state.power * w.hit;
    volley++;
    const ball = (x, vx, force, more) => state.balls.push({ x, d: 0.6, vx, v: w.speed, force, pierce: w.pierce, big: false, r: 0.16, ...more });
    for (let i = 0; i < s; i++) ball(state.x + ((i / (s - 1)) * 2 - 1) * half, 0, all / s);
    if (state.card === 'bank') for (const q of [-1, 1]) ball(state.x + q * half, q * w.speed * CARD.bank.angle, all * CARD.bank.share / 2, { v: w.speed * 0.8 });
    // a fast weapon throws more often, so its wrecking balls stay as rare in seconds
    if (state.card === 'wreck' && volley % Math.round(CARD.wreck.every * w.rate / 2) === 0) ball(state.x, 0, all * CARD.wreck.force, { v: 24, big: true, r: CARD.wreck.r });
    say('throw', { x: state.x, tempo: state.tempo });
  }
  const list = [];
  // Moves one ball. Returns false when it is used up
  function fly(b) {
    const from = b.d; b.d += b.v * dt; b.x += b.vx * dt;
    if (Math.abs(b.x) > ROAD.half - 0.1) { b.x = Math.sign(b.x) * (ROAD.half - 0.1); b.vx *= -1; say('bounce', { x: b.x, d: b.d }); }
    list.length = 0;
    const meets = (d, speed) => d <= b.d && d + speed * dt >= from;
    for (const f of state.foes) if (f.hp > 0 && Math.abs(f.x - b.x) < FOES[f.kind].r + b.r && meets(f.d, FOES[f.kind].speed)) list.push({ d: f.d, f });
    for (const r of state.rows) if (!b.big && meets(r.d, ROAD.gate) && rises(r.gates[b.x < 0 ? 0 : 1])) list.push({ d: r.d, g: r.gates[b.x < 0 ? 0 : 1] });
    for (const q of state.boxes) if (q.hits > 0 && Math.abs(q.x - b.x) < 1 + b.r && meets(q.d, ROAD.gate)) list.push({ d: q.d, q });
    const boss = state.boss; if (boss && boss.hp > 0 && Math.abs(boss.x - b.x) < BOSS.r + b.r && b.d >= boss.d - 0.8 && from <= boss.d + 1) list.push({ d: boss.d, boss });
    if (list.length > 1) list.sort((a, c) => a.d - c.d);
    for (const { f, g, q, boss: o } of list) {
      if (f) {
        const used = Math.min(f.hp, b.force); f.hp -= b.force; f.hit = 0.1;
        if (f.hp <= 0) { state.kos++; say('ko', { x: f.x, d: f.d, kind: f.kind, big: b.big }); }
        if (b.big) continue;
        b.force -= used; if (!b.pierce || b.force < 0.01) return false;
      } else if (g) { charge(g, b.x, b.d, b.force); return false; }
      else if (q) {
        const right = q.kind === 'bank' ? b.vx !== 0 : b.big;
        if (right) { q.hits--; say('crack', { x: q.x, d: q.d }); if (!q.hits) open(q); } else say('ping', { x: b.x, d: q.d });
        if (!b.big) return false;
      } else {
        o.hp -= b.force; say('hit', { x: b.x, d: o.d, big: b.big });
        const plates = Math.ceil(clamp(o.hp / o.max, 0, 1) * (PLATES + 1)) - 1;
        while (o.plates > Math.max(0, plates)) { o.plates--; say('plate', { x: o.x, d: o.d }); }
        if (o.hp <= 0 && state.phase === 'play') { state.phase = 'won'; state.left = 0; say('won', { x: o.x, d: o.d }); }
        return false;
      }
    }
    return b.d < ROAD.far + 1;
  }

  function step(aim) {
    if (state.phase !== 'play') return;
    state.t += dt;
    const x = cleanAim(aim), edge = ROAD.half - widthOf(state.n);
    if (x !== null) state.x = clamp(state.x + clamp(x - state.x, -MOVE * dt, MOVE * dt), -edge, edge);
    while (next < plan.script.length && plan.script[next].t <= state.t) happen(plan.script[next++]);

    reload -= dt; if (reload <= 0) { reload += 1 / WEAPONS[state.tempo].rate; shoot(); }
    for (const f of state.foes) { f.d -= FOES[f.kind].speed * dt; f.hit = Math.max(0, f.hit - dt); }
    for (const r of state.rows) r.d -= ROAD.gate * dt;
    for (const q of state.boxes) q.d -= ROAD.gate * dt;
    const b = state.boss;
    if (b) {
      b.t += dt; b.d -= b.speed * dt; b.x = Math.sin(b.t * 0.75) * (ROAD.half - BOSS.r);
      minions -= dt; if (minions <= 0) { minions += b.minions.every; wave('runner', b.minions.n, b.minions.hp, b.minions.bite, b.d + 1); }
    }
    state.balls = state.balls.filter(fly);
    for (const r of state.rows) if (r.d <= 0 && state.phase === 'play') take(r);
    for (const f of state.foes) if (f.hp > 0 && f.d <= 0 && state.phase === 'play') { f.hp = 0; hurt(f.bite, f.x); }
    if (b && b.d <= BOSS.end) lose('boss');
    state.foes = state.foes.filter((f) => f.hp > 0); state.rows = state.rows.filter((r) => r.d > 0); state.boxes = state.boxes.filter((q) => q.d > 0 && q.hits > 0);
  }
  return { state, plan, step, drainEvents() { const e = events; events = []; return e; } };
}

// Where the crew fell behind the most: the pair of gates after which its force was the smallest part of what the ways that win have there.
export function weakSpot(log, plan) { let spot = null, low = Infinity; log.forEach((g, i) => { const part = g.force / plan.need[i]; if (part < low) { low = part; spot = i; } }); return spot; }
