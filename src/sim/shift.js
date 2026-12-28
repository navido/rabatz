// The match of "last shift". Same rules as the other sim: no page, no clock, no chance of its own. The same level and the same
// commands always give the same end. See docs/architecture.md.
import { STEP } from '../shared/constants.js';
import { CARD, FOES, GIFT, GUARD, LEVELS, MAX_CLONES, ROAD, START, SWAP, THROW, TRAIN, WEAPONS, cleanCard, forceOf } from '../shared/shift.js';
import { createRng } from './rng.js';

const MOVE = 15;          // how fast the crew slides
const PLATES = 5;         // pieces of armour that the boss loses
const BOSS = { r: 2.4, from: 40, end: 1.5 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const streamsOf = (n) => (n < 25 ? 3 : n < 70 ? 5 : 7);         // balls side by side
export const widthOf = (n) => Math.min(1.7, 0.45 + Math.sqrt(n) * 0.11); // half of the width of the crew
// x: where the crew shall go. Everything else is thrown away
// The gate on this side of the road
export const gateIndex = (row, x) => (x < 0 ? 0 : 1) ^ (row.turn > 0.5 ? 1 : 0);
export const cleanAim = (v) => (Number.isFinite(v?.x) ? clamp(v.x, -ROAD.half, ROAD.half) : null);

export function createShift({ level = 0, card = null } = {}) {
  const plan = LEVELS[level] || LEVELS[0], rng = createRng(plan.seed), dt = STEP;
  const state = {
    phase: 'play', t: 0, x: 0, v: 0, ice: !!plan.ice, n: START, power: 1, tempo: 0, card: cleanCard(card), // phase: play -> won | lost
    balls: [], foes: [], rows: [], boxes: [], stones: [], train: null, boss: null,
    log: [], kos: 0, left: null, // left: share of the boss that was still there, or 1 when it never came
  };
  let events = [], next = 0, reload = 0.4, volley = 0, id = 0, minions = 0, stone = 0; const seen = new Set();
  const say = (type, more) => events.push({ type, ...more });

  // the first of its kind in this level gets a word on the screen
  function news(what) { if (!seen.has(what)) { seen.add(what); say('news', { what }); } }
  function lose(by) { if (state.phase !== 'play') return; state.phase = 'lost'; state.left = state.boss ? clamp(state.boss.hp / state.boss.max, 0, 1) : 1; say('lost', { by }); }
  function hurt(n, x) { state.n = Math.max(0, state.n - n); say('leak', { x, n }); if (state.n <= 0) lose('crew'); }
  function wave(kind, n, hp, bite, d = ROAD.far, gift = 0) {
    if (['shield', 'twin', 'thrower', 'gold'].includes(kind)) news(kind);
    const f = FOES[kind], row = kind === 'heavy' ? 3 : kind === 'twin' ? 4 : 6, half = ROAD.half - f.r - 0.2;
    for (let i = 0; i < n; i++) {
      const k = i % row, many = Math.min(row, n - (i - k));
      state.foes.push({ id: ++id, kind, x: clamp((many > 1 ? (k / (many - 1)) * 2 - 1 : 0) * half * 0.92 + rng.range(-0.35, 0.35), -half, half), d: d + Math.floor(i / row) * 1.7 + rng.range(0, 0.9), hp, max: hp, bite, hit: 0, shield: f.shield || 0, gift, wait: 0.6 + i * 0.5 });
    }
  }
  function happen(e) {
    if (e.wave) wave(e.wave, e.n, e.hp, e.bite, ROAD.far, e.gift);
    if (e.train) { state.train = { d: e.train, phase: 'warn', t: TRAIN.warn, dir: rng.sign() }; say('train', { d: e.train }); }
    if (e.gates) state.rows.push({ id: ++id, d: ROAD.far, swap: !!e.swap, turn: 0, gates: e.gates.map((g) => ({ ...g, start: g.n, got: 0 })) });
    if (e.box) state.boxes.push({ id: ++id, kind: e.box, x: e.x, d: ROAD.far, gift: e.gift, hits: e.box === 'bank' ? 10 : 2 });
    if (e.boss) { state.boss = { x: 0, d: BOSS.from, hp: e.boss, max: e.boss, speed: e.speed, plates: PLATES, minions: e.minions, t: 0, kind: e.kind, closed: false, bite: e.bite || 0 }; minions = 2; stone = 1.5; say('boss'); }
  }

  // ---- gates ----
  const rises = (g) => g.kind === 'add' && g.n < g.max;
  function charge(g, x, d, force) {
    g.got += force; const more = Math.floor(g.got / g.per); if (!more) return;
    g.got -= more * g.per; g.n = Math.min(g.max, g.n + more); say('charge', { x, d });
  }
  function take(row) {
    const side = gateIndex(row, state.x), g = row.gates[side], was = state.n;
    if (g.kind === 'add') state.n += g.n; else if (g.kind === 'times') state.n = Math.round(state.n * g.n); else if (g.kind === 'power') state.power *= 1.5; else faster();
    if (g.half) state.n = Math.max(1, Math.ceil(state.n / 2));
    state.n = clamp(state.n, 0, MAX_CLONES);
    state.log.push({ side, kind: g.kind, n: g.n, half: !!g.half, start: g.start, clones: state.n, force: forceOf(state) });
    say('gate', { x: state.x < 0 ? -ROAD.half / 2 : ROAD.half / 2, good: g.kind === 'tempo' || state.n >= was });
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
  function scrap(f, more) {
    state.kos++; say('ko', { x: f.x, d: f.d, kind: f.kind, ...more });
    if (f.gift) { state.n = Math.min(MAX_CLONES, state.n + f.gift); say('gold', { x: f.x, d: f.d, n: f.gift }); }
    if (f.kind === 'twin') for (const q of [-1, 1]) born.push({ id: ++id, kind: 'runner', x: clamp(f.x + q * 0.9, -4.4, 4.4), d: f.d + 0.4, hp: f.max * 0.35, max: f.max * 0.35, bite: Math.max(1, Math.floor(f.bite / 2)), hit: 0, shield: 0, gift: 0, wait: 0 });
  }
  function toss(x, d, aim, bite) { state.stones.push({ x, d, vx: (aim - x) / (d / THROW.speed), bite }); say('toss', { x, d }); }
  const list = [], born = [];
  // Moves one ball. Returns false when it is used up
  function fly(b) {
    const from = b.d; b.d += b.v * dt; b.x += b.vx * dt;
    if (Math.abs(b.x) > ROAD.half - 0.1) { b.x = Math.sign(b.x) * (ROAD.half - 0.1); b.vx *= -1; say('bounce', { x: b.x, d: b.d }); }
    const T = state.train; if (T?.phase === 'on' && from < T.d + TRAIN.half && b.d > T.d - TRAIN.half) return false;
    list.length = 0;
    const meets = (d, speed) => d <= b.d && d + speed * dt >= from;
    for (const f of state.foes) if (f.hp > 0 && Math.abs(f.x - b.x) < FOES[f.kind].r + b.r && meets(f.d, f.kind === 'thrower' && f.d <= THROW.stop ? 0 : FOES[f.kind].speed)) list.push({ d: f.d, f });
    for (const r of state.rows) if (!b.big && meets(r.d, ROAD.gate) && rises(r.gates[gateIndex(r, b.x)])) list.push({ d: r.d, g: r.gates[gateIndex(r, b.x)] });
    for (const q of state.boxes) if (q.hits > 0 && Math.abs(q.x - b.x) < 1 + b.r && meets(q.d, ROAD.gate)) list.push({ d: q.d, q });
    const boss = state.boss; if (boss && boss.hp > 0 && Math.abs(boss.x - b.x) < BOSS.r + b.r && b.d >= boss.d - 0.8 && from <= boss.d + 1) list.push({ d: boss.d, boss });
    if (list.length > 1) list.sort((a, c) => a.d - c.d);
    for (const { f, g, q, boss: o } of list) {
      if (f) {
        if (f.shield > 0 && !b.big && b.vx === 0) { f.shield = Math.max(0, f.shield - (b.pierce ? 3 : 1)); say(f.shield ? 'ping' : 'crack', { x: b.x, d: f.d }); return false; }
        const used = Math.min(f.hp, b.force); f.hp -= b.force; f.hit = 0.1;
        if (f.hp <= 0) scrap(f, { big: b.big });
        if (b.big) continue;
        b.force -= used; if (!b.pierce || b.force < 0.01) return false;
      } else if (g) { charge(g, b.x, b.d, b.force); return false; }
      else if (q) {
        const right = q.kind === 'bank' ? b.vx !== 0 : b.big;
        if (right) { q.hits--; say('crack', { x: q.x, d: q.d }); if (!q.hits) open(q); } else say('ping', { x: b.x, d: q.d });
        if (!b.big) return false;
      } else {
        if (o.closed) say('ping', { x: b.x, d: o.d - 1.5 });
        o.hp -= b.force * (o.closed ? GUARD.through : 1); say('hit', { x: b.x, d: o.d, big: b.big });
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
    if (state.ice) { // runs on for a moment, so it has to be stopped early
      const want = x === null ? 0 : clamp((x - state.x) * 5, -MOVE, MOVE); state.v += (want - state.v) * dt * 4.5; state.x += state.v * dt; if (Math.abs(state.x) > edge) { state.x = Math.sign(state.x) * edge; state.v = 0; }
    } else if (x !== null) state.x = clamp(state.x + clamp(x - state.x, -MOVE * dt, MOVE * dt), -edge, edge);
    while (next < plan.script.length && plan.script[next].t <= state.t) happen(plan.script[next++]);

    reload -= dt; if (reload <= 0) { reload += 1 / WEAPONS[state.tempo].rate; shoot(); }
    for (const f of state.foes) {
      const waits = f.kind === 'thrower' && f.d <= THROW.stop; if (!waits) f.d -= FOES[f.kind].speed * dt; f.hit = Math.max(0, f.hit - dt);
      if (f.kind === 'gold') f.x = Math.sin(f.d * 0.42 + f.id) * 3.9;
      if (waits) { f.wait -= dt; if (f.wait <= 0) { f.wait += THROW.every; toss(f.x, f.d, state.x, f.bite); } }
    }
    const T = state.train;
    if (T) {
      T.t -= dt; if (T.t <= 0) { if (T.phase === 'warn') { T.phase = 'on'; T.t = TRAIN.on; say('trainIn', { d: T.d }); } else state.train = null; }
      if (T.phase === 'on') { for (const f of state.foes) if (f.hp > 0 && Math.abs(f.d - T.d) < TRAIN.half + 0.3) { f.hp = 0; scrap(f, { by: 'train' }); } state.stones = state.stones.filter((q) => Math.abs(q.d - T.d) > TRAIN.half); }
    }
    for (const r of state.rows) { r.d -= ROAD.gate * dt; if (r.swap) { if (r.d < SWAP.from) news('swap'); r.turn = clamp((SWAP.from - r.d) / (SWAP.from - SWAP.to), 0, 1); } }
    for (const q of state.boxes) q.d -= ROAD.gate * dt;
    const b = state.boss;
    if (b) {
      b.t += dt; b.d -= b.speed * dt; b.x = Math.sin(b.t * 0.75) * (ROAD.half - BOSS.r);
      if (b.kind === 'guard') { const was = b.closed; b.closed = b.t % (GUARD.open + GUARD.closed) > GUARD.open; if (b.closed && !was) { news('guard'); say('guard', { x: b.x, d: b.d }); } }
      if (b.kind === 'thrower') { stone -= dt; if (stone <= 0) { stone += 2.4; const side = state.x > 0 ? -1 : 1; toss(b.x, b.d, state.x, b.bite); toss(b.x, b.d, state.x + side * 2.6, b.bite); } }
      minions -= dt; if (minions <= 0) { minions += b.minions.every; wave('runner', b.minions.n, b.minions.hp, b.minions.bite, b.d + 1); }
    }
    state.balls = state.balls.filter(fly); if (born.length) state.foes.push(...born.splice(0));
    for (const r of state.rows) if (r.d <= 0 && state.phase === 'play') take(r);
    for (const f of state.foes) if (f.hp > 0 && f.d <= 0 && state.phase === 'play') { f.hp = 0; if (f.bite) hurt(f.bite, f.x); }
    for (const q of state.stones) { q.d -= THROW.speed * dt; q.x += q.vx * dt; if (q.d <= 0) { if (Math.abs(q.x - state.x) < widthOf(state.n) * 0.8 + THROW.r) hurt(q.bite, q.x); else say('miss', { x: q.x }); } }
    state.stones = state.stones.filter((q) => q.d > 0);
    if (b && b.d <= BOSS.end) lose('boss');
    state.foes = state.foes.filter((f) => f.hp > 0); state.rows = state.rows.filter((r) => r.d > 0); state.boxes = state.boxes.filter((q) => q.d > 0 && q.hits > 0);
  }
  return { state, plan, step, drainEvents() { const e = events; events = []; return e; } };
}

// Where the crew fell behind the most: the pair of gates after which its force was the smallest part of what the ways that win have there.
export function weakSpot(log, plan) { let spot = null, low = Infinity; log.forEach((g, i) => { const part = g.force / plan.need[i]; if (part < low) { low = part; spot = i; } }); return spot; }
