// The match. No DOM, no clock, no Math.random: the same seed and the same inputs give the same match.
//
// input of a team: { x, z, a, b, hold }
//   x, z  direction of the stick, length up to 1
//   a, b  how often the button was pressed so far. A counter survives lost network packets, a single "pressed" would not
//   hold  the B button is down
import {
  ARMOUR, AREA, BANK, COIL_REACH, FAR, FIELD, GOAL, GOLDEN_SECONDS, HOT, ITEMS, LEFT, MATCH_SECONDS, PER_TEAM, PRINT, RIGHT, SLING, SLINGS, STEP, WINDUP, attackDir, teamOf,
} from '../shared/constants.js';
import { PLAIN_STYLE, VENT, arenaOf } from '../shared/arenas.js';
import { statsOf } from '../shared/gear.js';
import { createRng } from './rng.js';
import { createDangers } from './dangers.js';
import { go, think } from './ai.js';

export const TUNE = {
  run: 8, carry: 7.4, accel: 40, slide: 6, ice: 13, dash: 15, dashTime: 0.24, dashRest: 0.95, reach: 0.95,
  down: 1.0, safe: 1.5, passSpeed: 23, shotMin: 20, shotMax: 34, charge: 0.7, gravity: 11,
  catch: 0.75, jumpTime: 0.55, volt: 7, itemTime: 7, keeperHold: 1.8,
  slam: 45, slamHot: 80, shock: 28, hit: 40, hard: 0.72, heal: 1.5,
  runUp: 1.1, fast: 0.12, fastBall: 0.3, slingTime: 1.1, sling: 12, slingRun: 1.35, launch: 11,
  respect: 1, magnetTime: 5, pull: 60, jamTime: 5, wave: 6, airTime: 0.8, quakeHit: 10,
};
export const NO_INPUT = Object.freeze({ x: 0, z: 0, a: 0, b: 0, hold: false });
const FARBANK = FIELD.z * 1.55; // longest way of a pass over a side wall. It grows with the width of the field
const AWAY = 6; // metres between the middle and the first opponent when a crew has the kick-off
const START = [[1.2 - FIELD.x, 0], [-3.4, 0], [-6, -7.5], [-6, 7.5], [-13, -3.7], [-13, 3.7]];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v) => (Number.isFinite(v) ? v : 0);

// Inputs may come from another phone, so nothing here is trusted.
export function cleanInput(i) {
  let x = clamp(num(i?.x), -1, 1), z = clamp(num(i?.z), -1, 1);
  const l = Math.hypot(x, z);
  if (l > 1) { x /= l; z /= l; }
  return { x, z, a: Math.max(0, Math.floor(num(i?.a))), b: Math.max(0, Math.floor(num(i?.b))), hold: i?.hold === true };
}

// humans: [bool, bool], who has a person at the controls. level 0..2: strength of the computer. arena: id, gear: [set, set],
// items: power-ups that may appear, weak: [bool, bool] = a crew that is a little weaker, styles: how the computer plays, by default like the crew of the arena
export function createMatch({ seed = 1, humans = [true, false], level = 0, seconds = MATCH_SECONDS, arena, gear = [], items: kinds = ITEMS, weak = [], styles } = {}) {
  const rng = createRng(seed), place = arenaOf(arena), COILS = place.coils, st = [statsOf(gear[0]), statsOf(gear[1])];
  const style = [0, 1].map((i) => ({ ...PLAIN_STYLE, ...(styles ? styles[i] : i === 1 && !humans[1] ? place.style : null) }));
  let events = [];
  const say = (type, more) => events.push({ type, ...more });

  const players = [];
  for (let id = 0; id < PER_TEAM * 2; id++) {
    const team = teamOf(id), d = attackDir(team), [x, z] = START[id % PER_TEAM];
    const max = ARMOUR * st[team].armour;
    players.push({
      id, team, keeper: id % PER_TEAM === 0, x: x * d, z: z * d, y: 0, vx: 0, vz: 0, face: d * Math.PI / 2, anim: 'idle', animT: 0,
      down: 0, safe: 0, dash: 0, rest: 0, run: 0, sling: 0, dx: d, dz: 0, jump: 0, act: null, hold: 0, block: 0, hp: max, max, air: 0, fresh: 0, ko: false, shocked: false, want: { x: 0, z: 0 }, plan: {},
    });
  }
  const s = {
    phase: 'kickoff', t: 1.2, clock: seconds, golden: false, goldenT: 0, score: [0, 0], players,
    ball: { x: 0, y: 0.16, z: 0, vx: 0, vy: 0, vz: 0, owner: null, mode: 'loose', from: null, team: null, target: null, far: false, power: 0, bank: 0, at: null },
    volt: [0, 0], rabatz: [0, 0], stim: [0, 0], oil: [0, 0], magnet: [0, 0], over: [0, 0], jam: [0, 0], wreck: 0, danger: null, item: null, nextItem: 6,
    controlled: [1, PER_TEAM + 1], charge: [0, 0], winner: null, stats: [{ slams: 0, kos: 0, saves: 0, coils: 0 }, { slams: 0, kos: 0, saves: 0, coils: 0 }],
  };
  const seen = [{ a: null, b: null }, { a: null, b: null }];
  const b = s.ball;
  const mates = (p) => players.filter((q) => q.team === p.team && q !== p && !q.keeper);
  const foes = (p) => players.filter((q) => q.team !== p.team);
  const ownGoal = (team) => -attackDir(team) * FIELD.x;
  const canAct = (p) => p.down <= 0 && !p.act && p.jump <= 0 && p.dash <= 0;
  const openness = (q) => foes(q).reduce((l, f) => (f.keeper || f.down > 0 ? l : Math.min(l, Math.hypot(f.x - q.x, f.z - q.z))), 5); // metres to the nearest opponent, 5 = free
  const goalDist = (p, team) => Math.hypot(p.x - attackDir(team) * FIELD.x, p.z);
  // Who is asked first has a small advantage, for example at a catch. So the crews take turns from step to step. Without an arena everything is exactly as in 0.1.
  const back = [...players.slice(PER_TEAM), ...players.slice(0, PER_TEAM)], fair = arena !== undefined;
  let swap = false, launched = false, starter = null; // launched: the ball from the hatch is still free. starter: the crew that has the next kick-off, null = the hatch
  const inTurn = () => (swap ? back : players), teams = () => (swap ? [1, 0] : [0, 1]);
  const turned = (id) => (id + PER_TEAM) % (PER_TEAM * 2);
  const m = { s, rng, teams, level, humans, foes, mates, goalDist, canAct, openness, shoot, pass, dash, TUNE, st, style, weak };
  const dangers = createDangers(s, place.danger, rng, { say, scrap: (p, by) => hurt(p, Infinity, p.down > 0 ? 1 - p.team : null, by), launch });

  function fill(team, amount) {
    if (s.rabatz[team] > 0) return;
    s.volt[team] = Math.min(1, s.volt[team] + amount);
    if (s.volt[team] >= 1) { s.volt[team] = 0; s.rabatz[team] = TUNE.volt; say('rabatz', { team }); }
  }
  // Whoever runs straight ahead gets faster, most of all with the ball. A sharp turn, a stop or a fall costs the run-up.
  const hurry = (p) => (p.sling > 0 ? TUNE.slingRun : 1 + p.run * (b.owner === p.id ? TUNE.fastBall : TUNE.fast));
  const speedOf = (p) => (b.owner === p.id ? TUNE.carry : TUNE.run) * (s.rabatz[p.team] > 0 ? 1.18 : 1) * (s.stim[p.team] > 0 ? 1.25 : 1) * hurry(p) * st[p.team].speed;
  const gripOf = (p) => (st[p.team].grip ? TUNE.accel : s.oil[p.team] > 0 ? TUNE.slide : dangers.icy(p.x, p.z) ? TUNE.ice : TUNE.accel);

  function setAnim(p, anim) { if (p.anim !== anim) { p.anim = anim; p.animT = 0; } }
  function give(p) {
    const old = b.from, passed = b.mode === 'pass' && old !== null && old !== p.id && teamOf(old) === p.team;
    const banked = passed && b.bank === 2;
    const stolen = b.team !== null && b.team !== p.team;
    Object.assign(b, { owner: p.id, mode: 'held', team: p.team, target: null, bank: 0, vx: 0, vy: 0, vz: 0 });
    p.hold = 0; p.plan.wind = 0; launched = false;
    say('catch', { player: p.id });
    if (passed && !p.keeper) fill(p.team, banked ? 0.12 : 0.05);
    if (banked) say('bank', { player: p.id });
    if (stolen && !p.keeper) say('steal', { team: p.team, player: p.id });
    s.charge[p.team] = 0;
    s.controlled[p.team] = p.id;
    if (stolen) pickNearest(1 - p.team);
  }
  function release(p, mode) {
    Object.assign(b, { owner: null, mode, from: p.id, team: p.team, target: null, bank: 0 });
    b.x = p.x + Math.sin(p.face) * 0.4; b.z = p.z + Math.cos(p.face) * 0.4; b.y = p.y + 1.7;
    p.block = 0.3; p.hold = 0;
  }
  function popOut(p, power = 3) { // the ball jumps out of the hands
    release(p, 'loose');
    const a = rng.range(0, Math.PI * 2);
    b.vx = Math.cos(a) * power; b.vz = Math.sin(a) * power; b.vy = 5; b.target = null;
    p.block = 0.8; p.act = null; s.charge[p.team] = 0;
  }
  function pickNearest(team) {
    let best = null, near = Infinity;
    for (const p of players) {
      if (p.team !== team || p.keeper || p.down > 0) continue;
      const d = Math.hypot(p.x - b.x, p.z - b.z);
      if (d < near) { near = d; best = p; }
    }
    if (best) s.controlled[team] = best.id;
  }

  const EDGE = FIELD.z - 0.16;
  // The way across the field of a ball that goes from z over a side wall to z2. Behind the wall it is slower, so this part counts longer.
  const overWall = (z, z2, side) => side * ((EDGE - side * z) + (EDGE - side * z2) / BANK);
  // x, z: direction of the stick. A mate in this direction gets the ball, otherwise it flies freely, for example at a coil.
  // A mate can also get it over a side wall: with the stick towards the wall, or when somebody stands in the direct way.
  function pass(p, x = 0, z = 0) {
    if (b.owner !== p.id || !canAct(p)) return false;
    const aimed = Math.hypot(x, z) > 0.35;
    let to = null, best = -Infinity, wall = 0;
    for (const q of mates(p)) {
      if (q.down > 0) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
      let score = -d * 0.08 + dx * attackDir(p.team) * 0.05;
      if (aimed) { const c = (dx * x + dz * z) / (d * Math.hypot(x, z)); if (c < 0.72) continue; score += c * 4; }
      if (!aimed) score += openness(q) * 0.25;
      for (const f of foes(p)) { // somebody in the way
        const u = clamp(((f.x - p.x) * dx + (f.z - p.z) * dz) / (d * d), 0, 1), off = Math.hypot(p.x + dx * u - f.x, p.z + dz * u - f.z);
        if (off < 1.1) score -= aimed ? 0.3 : 1.2;
      }
      if (score > best) { best = score; to = q; wall = 0; }
    }
    for (const q of mates(p)) for (const side of [-1, 1]) {
      if (q.down > 0) continue;
      const dx = q.x - p.x, dz = overWall(p.z, q.z, side), d = Math.hypot(dx, dz);
      if (d > FARBANK || Math.abs(dx) < 2) continue;
      let score = -d * 0.08 + dx * attackDir(p.team) * 0.05 - (aimed ? 0.5 : 0.6 - openness(q) * 0.25);
      if (aimed) { const c = (dx * x + dz * z) / (d * Math.hypot(x, z)); if (c < 0.85) continue; score += c * 4; }
      if (score > best) { best = score; to = q; wall = side; }
    }
    if (!to && !aimed) return false;
    const speed = TUNE.passSpeed;
    let dx = x, dz = z, d = 13;
    if (to) {
      const t = Math.hypot(to.x - p.x, wall ? overWall(p.z, to.z, wall) : to.z - p.z) / speed; // where the mate will be
      dx = to.x + to.vx * t * 0.8 - p.x; dz = to.z + to.vz * t * 0.8; dz = wall ? overWall(p.z, clamp(dz, -EDGE, EDGE), wall) : dz - p.z; d = Math.hypot(dx, dz) || 1;
    }
    const l = Math.hypot(dx, dz) || 1;
    p.face = Math.atan2(dx, dz);
    release(p, 'pass');
    b.vx = dx / l * speed; b.vz = dz / l * speed; b.bank = wall ? 1 : 0;
    b.at = wall ? { x: p.x + dx, z: clamp(to.z + to.vz * l / speed * 0.8, -EDGE, EDGE) } : null; // where the mate meets it
    b.vy = TUNE.gravity * (d / speed) / 2 - 0.35 / Math.max(0.2, d / speed);
    if (to) { b.target = to.id; if (!to.keeper) s.controlled[p.team] = to.id; }
    p.act = { type: 'pass', t: 0 }; setAnim(p, 'pass'); p.animT = 0;
    say('pass', { player: p.id });
    return true;
  }

  // aim -1..1: side of the goal, or null = away from the keeper. power 0..1
  function shoot(p, aim, power) {
    if (b.owner !== p.id || !canAct(p) || p.keeper) return false;
    const jump = goalDist(p, p.team) < AREA + 3.5;
    p.act = { type: 'shoot', t: 0, aim, power: clamp(num(power), 0, 1) };
    p.face = Math.atan2(attackDir(p.team) * FIELD.x - p.x, -p.z);
    if (jump) { p.jump = TUNE.jumpTime; p.vx = Math.sin(p.face) * 6.5; p.vz = Math.cos(p.face) * 6.5; }
    setAnim(p, jump ? 'jumpshot' : 'shoot'); p.animT = 0;
    return true;
  }
  function letFly(p) {
    const G = st[p.team], { aim, power } = p.act, d = attackDir(p.team), gx = d * FIELD.x, keeper = players[(1 - p.team) * PER_TEAM];
    const side = aim === null ? (keeper.z > 0 ? -1 : 1) * 0.75 : clamp(aim, -1, 1);
    const far = goalDist(p, p.team) > FAR;
    release(p, 'shot');
    b.far = far; b.power = s.wreck > 0 ? 1.4 : power;
    const z = side * (GOAL.half - 0.35) + rng.noise(0.12 + power * 0.16 + goalDist(p, p.team) * 0.014) * G.spread, h = rng.range(0.35, 1.7);
    const speed = (TUNE.shotMin + (TUNE.shotMax * G.hardShot - TUNE.shotMin) * power) * (s.rabatz[p.team] > 0 ? 1.2 : 1);
    const dx = gx - b.x, dz = z - b.z, t = Math.max(0.08, Math.hypot(dx, dz) / speed);
    b.vx = dx / t; b.vz = dz / t; b.vy = (h - b.y) / t + TUNE.gravity * t / 2;
    b.tried = []; b.curl = 0;
    if (G.bend && !humans[p.team]) { b.curl = z > keeper.z ? 1 : -1; b.vz -= b.curl * G.bend * t / 2; } // the computer throws past the goal and bends the ball back
    const read = keeper.plan.read = clamp((t - 0.3) / 0.4, 0, 1); // the keeper does not read every shot, but the longer it flies, the better
    keeper.plan.guess = z - (b.curl * Math.min(1.5, G.bend * t * t * 0.25) - rng.noise(0.5 + power * 0.35)) * (1 - read * 0.9);
    keeper.plan.wait = 0.09 + rng.next() * 0.08;
    say('shot', { player: p.id, power, far });
  }
  function dash(p, x, z) {
    if (!canAct(p) || p.rest > 0 || p.keeper || b.owner === p.id) return false;
    const l = Math.hypot(x, z);
    p.dx = l > 0.2 ? x / l : Math.sin(p.face); p.dz = l > 0.2 ? z / l : Math.cos(p.face);
    p.dash = TUNE.dashTime * st[p.team].ram; p.rest = TUNE.dashRest * st[p.team].rest; p.face = Math.atan2(p.dx, p.dz);
    setAnim(p, 'tackle'); p.animT = 0;
    say('dash', { player: p.id });
    return true;
  }

  // A catapult in the wall throws a runner along the field: the way they run, or forward.
  function sling(p) {
    if (p.keeper || p.down > 0 || p.jump > 0 || p.dash > 0 || p.sling > 0.3 || s.phase !== 'play' || FIELD.z - Math.abs(p.z) > SLING.reach) return;
    if (!SLINGS.some((q) => q.z * p.z > 0 && Math.abs(q.x - p.x) < SLING.half)) return;
    const way = Math.abs(p.want.x) > 0.3 ? Math.sign(p.want.x) : attackDir(p.team);
    p.sling = TUNE.slingTime; p.vx = way * TUNE.sling; p.vz = 0;
    say('sling', { player: p.id, x: p.x, z: p.z });
  }

  // Takes armour away. At zero the clone is scrap: the body is gone and a new one is being printed.
  function hurt(p, amount, team, by) {
    if (p.ko || p.keeper) return;
    p.hp = Math.max(0, p.hp - amount);
    if (p.hp > 0) return;
    if (b.owner === p.id) popOut(p, 4);
    p.ko = true; p.down = PRINT; p.safe = PRINT + TUNE.safe; p.act = null; p.dash = 0; p.jump = 0; p.air = 0;
    if (team !== null && team !== p.team) { s.stats[team].kos++; fill(team, 0.25); }
    say('ko', { player: p.id, x: p.x, z: p.z, vx: p.vx, vz: p.vz, ...(by && { by }) });
    if (s.controlled[p.team] === p.id) pickNearest(p.team);
  }
  function printed(p) {
    const d = attackDir(p.team);
    Object.assign(p, { ko: false, hp: p.max, fresh: TUNE.safe, x: -d * (FIELD.x - 8), z: (p.id % 2 ? 1 : -1) * (FIELD.z - 1.2), y: 0, vx: 0, vz: 0, safe: TUNE.safe, block: 0, shocked: false });
    setAnim(p, 'idle'); say('printed', { player: p.id, x: p.x, z: p.z });
  }

  // Down on the floor and pushed away. fx, fz: speed
  function fell(p, fx, fz) {
    p.down = TUNE.down; p.safe = TUNE.down + TUNE.safe; p.act = null; p.dash = 0; p.jump = 0; p.shocked = false;
    p.vx = fx; p.vz = fz; p.face = Math.atan2(-fx, -fz); setAnim(p, 'down'); p.animT = 0;
  }
  function next(p) { if (s.controlled[p.team] === p.id && humans[p.team]) pickNearest(p.team); }
  function launch(p) { // a vent throws a runner up
    if (s.rabatz[p.team] > 0) return;
    const credit = p.down > 0 ? 1 - p.team : null; // who rams somebody onto a vent gets the point
    if (b.owner === p.id) popOut(p, 4);
    const a = rng.range(0, Math.PI * 2);
    fell(p, Math.cos(a) * 5, Math.sin(a) * 5); p.air = TUNE.airTime; p.down += 0.3; p.safe += 0.3;
    say('scald', { player: p.id, x: p.x, z: p.z });
    hurt(p, VENT.damage * st[p.team].shock, credit, 'vent'); next(p);
  }
  // Everybody of the other team within r falls away from this place.
  function blast(x, z, r, team, amount, but) {
    for (const q of players) {
      if (q.team === team || q.keeper || q.ko || q.down > 0 || q.safe > 0 || q === but || s.rabatz[q.team] > 0) continue;
      const dx = q.x - x, dz = q.z - z, l = Math.hypot(dx, dz) || 1;
      if (l > r) continue;
      if (b.owner === q.id) popOut(q, 4);
      fell(q, dx / l * 9, dz / l * 9); if (amount) hurt(q, amount, team); next(q);
    }
  }

  function knock(p, by, amount = TUNE.slam) {
    const had = b.owner === p.id, dx = p.x - by.x, dz = p.z - by.z, l = Math.hypot(dx, dz) || 1;
    if (had) popOut(p, 4);
    p.down = TUNE.down; p.safe = TUNE.down + TUNE.safe; p.act = null; p.dash = 0;
    p.vx = (dx / l * 0.5 + by.dx * 0.5) * 13; p.vz = (dz / l * 0.5 + by.dz * 0.5) * 13;
    p.face = Math.atan2(-p.vx, -p.vz);
    p.shocked = false; p.jump = 0; setAnim(p, 'down'); p.animT = 0;
    by.dash = 0; by.vx *= 0.2; by.vz *= 0.2; by.block = 0;
    s.stats[by.team].slams++;
    fill(by.team, had ? 0.12 : 0.04);
    say('slam', { player: p.id, by: by.id, had, x: p.x, z: p.z });
    hurt(p, s.rabatz[by.team] > 0 ? TUNE.slamHot : amount, by.team);
    next(p);
    const { spikes } = st[p.team]; if (spikes) { say('spike', { player: by.id, x: p.x, z: p.z }); hurt(by, spikes, p.team); }
  }

  function control(team, raw) {
    const input = cleanInput(raw), last = seen[team], p = players[s.controlled[team]];
    if (last.a === null) { last.a = input.a; last.b = input.b; } // presses from before the match do not count
    const a = input.a > last.a, bb = input.b > last.b;
    last.a = Math.max(last.a, input.a); last.b = Math.max(last.b, input.b);
    p.want.x = input.x; p.want.z = input.z;
    if (b.mode === 'pass' && b.bank && b.target === p.id) go(p, b.at.x, b.at.z, 1); // the stick still points at the wall, so the mate finds the ball alone
    if (s.phase !== 'play') { s.charge[team] = 0; return; }
    if (b.mode === 'shot' && b.team === team) b.vz += input.z * st[team].bend * STEP; // Drall: the stick bends the ball
    if (b.owner === p.id) {
      if (a) { s.charge[team] = 0; pass(p, input.x, input.z); return; }
      if (p.keeper) { if (bb) pass(p, input.x, input.z); return; }
      if (bb) s.charge[team] = s.over[team] > 0 ? 1 : 0.001;
      if (s.charge[team] > 0) {
        if (input.hold) s.charge[team] = Math.min(1, s.charge[team] + STEP / (TUNE.charge * st[team].charge));
        if (!input.hold) { const c = s.charge[team]; s.charge[team] = 0; shoot(p, Math.abs(input.z) > 0.3 ? input.z : null, c); }
      }
      return;
    }
    s.charge[team] = 0;
    if (bb) dash(p, input.x, input.z);
    if (a) { // the next best runner
      const list = players.filter((q) => q.team === team && !q.keeper && q !== p && q.down <= 0).sort((u, v) => Math.hypot(u.x - b.x, u.z - b.z) - Math.hypot(v.x - b.x, v.z - b.z));
      if (list[0]) { p.want.x = p.want.z = 0; s.controlled[team] = list[0].id; say('switch', { team, player: list[0].id }); }
    }
  }

  function movePlayer(p) {
    for (const k of ['down', 'safe', 'rest', 'block', 'air', 'fresh', 'sling']) if (p[k] > 0) p[k] = Math.max(0, p[k] - STEP);
    p.animT += STEP;
    if (p.ko) { if (p.down <= 0) printed(p); return; }
    if (p.down <= 0) p.hp = Math.min(p.max, p.hp + TUNE.heal * STEP);
    { // the run-up
      const v = Math.hypot(p.vx, p.vz), w = Math.hypot(p.want.x, p.want.z), free = p.down <= 0 && p.dash <= 0 && !p.act && p.jump <= 0;
      const straight = free && w > 0.6 && v > 3.5 && (p.vx * p.want.x + p.vz * p.want.z) / (v * w) > 0.92;
      p.run = straight ? Math.min(1, p.run + STEP / TUNE.runUp) : p.jump > 0 ? p.run : Math.max(0, p.run - STEP / 0.2);
      if (p.down > 0) p.sling = 0;
    }
    if (p.act) {
      p.act.t += STEP;
      if (p.act.type === 'shoot' && !p.act.done && p.act.t >= WINDUP) { p.act.done = true; if (b.owner === p.id) letFly(p); }
      if (p.act.t > (p.act.type === 'pass' ? 0.25 : 0.42)) p.act = null;
    }
    if (p.jump > 0) {
      p.jump = Math.max(0, p.jump - STEP);
      const q = 1 - p.jump / TUNE.jumpTime; p.y = 4 * 0.85 * q * (1 - q);
    } else if (p.air > 0) { const q = 1 - p.air / TUNE.airTime; p.y = 4 * 2.4 * q * (1 - q); } else p.y = 0;
    if (p.keeper) { moveKeeper(p); }
    else if (p.down > 0) { const k = Math.exp(-STEP * (dangers.icy(p.x, p.z) ? 1.6 : 4)); p.vx *= k; p.vz *= k; }
    else if (p.dash > 0) { p.dash -= STEP; p.vx = p.dx * TUNE.dash; p.vz = p.dz * TUNE.dash; }
    else if (p.jump <= 0) {
      const v = speedOf(p) * (p.act ? 0.35 : 1), wx = p.want.x * v, wz = p.want.z * v;
      const grip = gripOf(p), dx = wx - p.vx, dz = wz - p.vz, l = Math.hypot(dx, dz), step = grip * STEP;
      const k = l <= step ? 1 : step / l;
      p.vx += dx * k; p.vz += dz * k;
      if (!p.act && Math.hypot(p.want.x, p.want.z) > 0.15) p.face = Math.atan2(p.want.x, p.want.z);
      else if (!p.act && b.owner !== p.id) p.face = Math.atan2(b.x - p.x, b.z - p.z);
    }
    p.x += p.vx * STEP; p.z += p.vz * STEP;
    sling(p);
    // the walls throw everybody back
    const ex = FIELD.x - 0.45, ez = FIELD.z - 0.45;
    if (Math.abs(p.x) > ex) { p.x = Math.sign(p.x) * ex; p.vx *= -0.7; shock(p); }
    if (Math.abs(p.z) > ez) { p.z = Math.sign(p.z) * ez; p.vz *= -0.7; shock(p); }
    if (!p.keeper && p.jump <= 0) for (const g of [-1, 1]) { // nobody runs into a goal area, only a jump leads there
      const dx = p.x - g * FIELD.x, dz = p.z, d = Math.hypot(dx, dz);
      if (d < AREA) { const into = Math.max(0, -(p.vx * dx + p.vz * dz) / (d || 1)), k = Math.min(AREA - d, (7 + into) * STEP) / (d || 1); /* however fast somebody runs */ p.x += (d ? dx : -g) * k; p.z += dz * k; }
    }
    if (p.down <= 0 && !p.act && p.dash <= 0 && p.jump <= 0 && p.anim !== 'save') setAnim(p, s.phase === 'play' || s.phase === 'kickoff' ? (Math.hypot(p.vx, p.vz) > 0.6 ? (b.owner === p.id ? 'dribble' : 'run') : 'idle') : p.anim);
  }

  // Whoever is thrown into the wall gets the current.
  function shock(p) {
    if (p.down <= 0 || p.shocked || p.keeper) return;
    p.shocked = true; p.down = Math.max(p.down, 0.7);
    say('shock', { player: p.id, x: p.x, z: p.z });
    hurt(p, TUNE.shock * st[p.team].shock, 1 - p.team);
  }

  function moveKeeper(p) {
    const g = ownGoal(p.team), d = attackDir(p.team), shot = b.mode === 'shot' && b.team !== p.team && b.vx * d < 0;
    let z = clamp(b.z * 0.28, -GOAL.half + 0.35, GOAL.half - 0.35), v = 4.6;
    if (shot) {
      p.plan.wait -= STEP;
      if (p.plan.wait > 0) z = p.z; else { z = clamp(num(p.plan.guess), -GOAL.half, GOAL.half); v = 7.5; if (p.anim !== 'save' && Math.abs(z - p.z) > 0.25) { setAnim(p, 'save'); p.side = Math.sign(z - p.z); } }
    } else if (p.anim === 'save' && p.animT > 0.6) { setAnim(p, 'idle'); p.side = 0; }
    let x = g + d * 1.1, w = 3;
    // A ball that lies in the goal area belongs to the keeper, nobody else can walk there. Version 0.1 left it alone.
    if (fair && s.phase === 'play' && b.owner === null && b.mode === 'loose' && Math.hypot(b.x - g, b.z) < AREA + 0.3 && Math.hypot(b.vx, b.vz) < 7) { x = b.x; z = b.z; v = w = 5.5; }
    if (s.jam[p.team] > 0) v *= 0.5;
    const dz = clamp(z - p.z, -v * STEP, v * STEP);
    p.vz = dz / STEP; p.vx = clamp((x - p.x) * 5, -w, w);
    p.face = Math.atan2(b.x - p.x, b.z - p.z);
    if (b.owner === p.id) p.face = d * Math.PI / 2;
  }

  function collide() {
    for (const p of inTurn()) for (const q of inTurn()) {
      if ((swap ? turned(p.id) >= turned(q.id) : p.id >= q.id) || p.keeper || q.keeper || p.ko || q.ko) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01;
      if (p.team !== q.team && d < TUNE.reach && s.phase === 'play') {
        const hits = (u, w) => u.dash > 0 && w.safe <= 0 && w.down <= 0 && w.jump <= 0 && !(s.rabatz[w.team] > 0 && s.rabatz[u.team] <= 0);
        const pq = hits(p, q), qp = hits(q, p);
        if (pq && !(qp && rng.chance(0.5))) { knock(q, p); continue; }
        if (qp) { knock(p, q); continue; }
        // a bounce off somebody who cannot fall
        if (p.dash > 0 || q.dash > 0) { const u = p.dash > 0 ? p : q; u.dash = 0; u.vx *= -0.5; u.vz *= -0.5; }
      }
      if (d < 0.72 && p.jump <= 0 && q.jump <= 0) { const k = (0.72 - d) / d / 2; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; }
    }
  }

  function moveBall() {
    if (b.owner !== null) {
      const p = players[b.owner];
      b.x = p.x + Math.sin(p.face) * 0.35; b.z = p.z + Math.cos(p.face) * 0.35; b.y = p.y + 1; b.vx = p.vx; b.vz = p.vz; b.vy = 0;
      if (s.phase !== 'play') return;
      p.hold += STEP;
      if (s.over[p.team] > 0) p.hold = Math.min(p.hold, HOT * 0.45); // afterwards the usual warning comes first
      if (p.keeper) { if (p.hold > TUNE.keeperHold && !pass(p)) pass(p, attackDir(p.team), 0); } else if (p.hold > HOT && !p.act && s.over[p.team] <= 0) { popOut(p, 3); say('hot', { player: p.id }); }
      return;
    }
    const oldX = b.x, icy = dangers.icy(b.x, b.z);
    if (b.mode === 'loose' && s.phase === 'play') attract();
    if (b.mode === 'shot' && b.curl) b.vz += b.curl * st[b.team].bend * STEP;
    b.vy -= TUNE.gravity * STEP;
    b.x += b.vx * STEP; b.y += b.vy * STEP; b.z += b.vz * STEP;
    const r = s.wreck > 0 ? 0.45 : 0.16;
    if (b.y < r) {
      b.y = r;
      if (b.vy < -1.5) { say('bounce', { x: b.x, z: b.z }); b.vy *= -0.62; } else b.vy = 0;
      b.vx *= icy ? 0.96 : 0.86; b.vz *= icy ? 0.96 : 0.86;
      if (b.mode === 'pass') { b.mode = 'loose'; b.target = null; }
    }
    if (b.vy === 0) { const k = Math.exp(-STEP * (icy ? 0.15 : 0.9)); b.vx *= k; b.vz *= k; }
    if (Math.abs(b.z) > FIELD.z - r) {
      const side = Math.sign(b.z), v = Math.abs(b.vz);
      b.z = side * (FIELD.z - r); b.vz *= -BANK;
      const bank = b.mode === 'pass' && b.bank === 1; if (bank) b.bank = 2; // a pass over the wall flies on to its mate
      const coil = COILS.findIndex((q) => q.z * side > 0 && Math.abs(q.x - b.x) < COIL_REACH + r - 0.16);
      if (coil >= 0 && v > 4 && s.phase === 'play' && b.team !== null) { s.stats[b.team].coils++; say('coil', { coil, team: b.team }); fill(b.team, 0.3); if (!bank) { b.vz *= 1.25; b.vy = 4; } } else if (v > 2) say('wall', { x: b.x, z: b.z });
      if (b.mode !== 'shot' && !bank) { b.mode = 'loose'; b.target = null; }
    }
    // the ball from the hatch falls between two runners, so chance decides who is asked first
    if (s.phase === 'play') for (const p of launched ? (rng.chance(0.5) ? back : players) : inTurn()) if (tryCatch(p, oldX)) return;
    if (Math.abs(b.x) > FIELD.x - r) {
      const g = Math.sign(b.x), inside = Math.abs(b.z) < GOAL.half && b.y < GOAL.height;
      if (inside && s.phase === 'play') { goal(g > 0 ? LEFT : RIGHT); return; }
      if (inside) { b.vx *= 0.2; b.x = clamp(b.x, -FIELD.x - 0.9, FIELD.x + 0.9); return; }
      const post = Math.abs(Math.abs(b.z) - GOAL.half) < 0.3 && b.y < GOAL.height + 0.3;
      say(post ? 'post' : 'wall', { x: b.x, z: b.z });
      b.x = g * (FIELD.x - r); b.vx *= -0.75; b.mode = 'loose'; b.target = null;
    }
  }

  function attract() { // Magnet: a loose ball flies to the nearest runner of this crew
    if (s.magnet[0] <= 0 && s.magnet[1] <= 0) return;
    let to = null, near = Infinity;
    for (const p of players) { if (s.magnet[p.team] <= 0 || p.keeper || p.down > 0) continue; const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < near) { near = d; to = p; } }
    if (!to) return;
    const k = Math.exp(-STEP * 5); b.vx = b.vx * k + (to.x - b.x) / (near || 1) * TUNE.pull * STEP; b.vz = b.vz * k + (to.z - b.z) / (near || 1) * TUNE.pull * STEP; b.vy = (1 - b.y) * 6; // it hovers, on the floor it would stop
  }

  function tryCatch(p, oldX) {
    if (p.down > 0 || p.block > 0 || p.act) return false;
    const speed = Math.hypot(b.vx, b.vz), big = s.wreck > 0 ? 0.25 : 0;
    if (p.keeper) {
      const foe = b.mode === 'shot' && b.team !== p.team;
      if (!foe) { if (Math.hypot(b.x - p.x, b.z - p.z) < 1 + big && b.y < 2.3) { give(p); return true; } return false; }
      if (b.tried.includes(p.id) || (oldX - p.x) * (b.x - p.x) > 0) return false; // only when the ball passes
      b.tried.push(p.id);
      const off = Math.abs(b.z - p.z);
      const read = num(p.plan.read), body = off < 0.45 && b.y < 2 && s.wreck <= 0, sure = rng.chance(clamp((1.2 - speed / 52 - off * 0.45) * style[p.team].keeper * (weak[p.team] ? 0.85 : 1) + read * 0.6, 0.1, 0.92 + read * 0.06));
      if (off > 0.95 + big * 0.4 || !(body || sure)) return false; // nothing but the wrecking ball flies through the body
      s.stats[p.team].saves++; setAnim(p, 'save');
      say('save', { player: p.id, x: b.x, y: b.y, z: b.z });
      fill(p.team, 0.12);
      if (speed < 25) { give(p); return true; }
      b.mode = 'loose'; b.vx *= -0.35; b.vz = (rng.sign() * 3) + b.vz * 0.3; b.vy = 4; b.team = p.team; p.block = 0.4;
      return true;
    }
    if (Math.hypot(b.x - p.x, b.z - p.z) > (b.team !== null && b.team !== p.team && b.mode === 'pass' ? 0.55 : TUNE.catch) + big + (b.target === p.id ? 0.35 : 0) || b.y > p.y + 2.2) return false;
    if (b.mode === 'shot') {
      if (b.team === p.team || b.tried.includes(p.id)) return false;
      b.tried.push(p.id);
      if (b.power >= TUNE.hard && p.safe <= 0 && s.rabatz[p.team] <= 0) { // a hard throw goes through people
        const by = b.from, l = Math.hypot(b.vx, b.vz) || 1;
        p.down = TUNE.down; p.safe = TUNE.down + TUNE.safe; p.dash = 0; p.act = null; p.shocked = false; p.vx = b.vx / l * 9; p.vz = b.vz / l * 9; p.face = Math.atan2(-p.vx, -p.vz);
        setAnim(p, 'down'); p.animT = 0; b.vx *= 0.8; b.vz *= 0.8; b.power *= 0.6;
        say('smash', { player: p.id, by, x: b.x, y: b.y, z: b.z });
        hurt(p, TUNE.hit * (s.wreck > 0 ? 2 : 1), b.team);
        if (st[b.team].quake) { say('quake', { player: p.id, x: p.x, z: p.z }); blast(p.x, p.z, st[b.team].quake, b.team, TUNE.quakeHit, p); }
        return false;
      }
      if (!rng.chance(0.38)) return false;
      say('block', { player: p.id, x: b.x, y: b.y, z: b.z });
      b.mode = 'loose'; b.vx *= -0.3; b.vz += rng.range(-4, 4); b.vy = 5; b.team = p.team; p.block = 0.25;
      return true;
    }
    if (p.dash > 0 && b.mode === 'pass' && b.team !== p.team && speed > 14) p.dash = 0;
    give(p);
    return true;
  }

  function goal(team) {
    const points = b.mode === 'shot' && b.far && b.team === team ? 2 : 1;
    s.score[team] += points; starter = 1 - team; s.phase = 'goal'; s.t = 2.4; s.charge = [0, 0];
    const scorer = b.from !== null && teamOf(b.from) === team ? b.from : null;
    say('goal', { team, points, player: scorer });
    for (const p of players) { p.act = null; p.dash = 0; p.want.x = p.want.z = 0; if (p.down <= 0) { setAnim(p, p.team === team ? 'cheer' : 'sad'); } }
    if (s.golden) s.winner = team;
    b.team = null; b.mode = 'loose';
  }
  function kickoff() { // after a goal: the crew that let it in gets the ball in the middle. Only the first ball of a match comes out of the hatch
    s.phase = 'kickoff'; s.t = 1;
    for (const p of players) {
      const d = attackDir(p.team), [x, z] = START[p.id % PER_TEAM];
      Object.assign(p, { x: x * d, z: z * d, y: 0, vx: 0, vz: 0, face: d * Math.PI / 2, down: 0, safe: 0, dash: 0, rest: 0, run: 0, sling: 0, jump: 0, act: null, hold: 0, block: 0, plan: {}, shocked: false, hp: p.ko ? p.max : p.hp, ko: false, air: 0, fresh: 0 });
      setAnim(p, 'idle');
    }
    Object.assign(b, { x: 0, y: 0.16, z: 0, vx: 0, vy: 0, vz: 0, owner: null, mode: 'loose', from: null, team: null, target: null, far: false, bank: 0 });
    dangers.kickoff();
    s.controlled = [1, PER_TEAM + 1];
    const p = players[starter * PER_TEAM + 1], foe = players[(1 - starter) * PER_TEAM + 1];
    p.x = -attackDir(starter) * 0.35; foe.x = attackDir(starter) * AWAY; // the ball lies exactly in the middle, see moveBall()
    Object.assign(b, { owner: p.id, mode: 'held', team: starter }); launched = false; moveBall();
  }

  function items() {
    if (s.item) {
      s.item.t += STEP;
      for (const p of inTurn()) {
        if (p.keeper || p.down > 0 || Math.hypot(p.x - s.item.x, p.z - s.item.z) > 0.95) continue;
        const { kind } = s.item, T = TUNE.itemTime;
        if (kind === 'stim') s.stim[p.team] = T;
        else if (kind === 'oil') s.oil[1 - p.team] = T;
        else if (kind === 'wreck') s.wreck = T;
        else if (kind === 'magnet') s.magnet[p.team] = TUNE.magnetTime;
        else if (kind === 'over') s.over[p.team] = T;
        else if (kind === 'jam') s.jam[1 - p.team] = TUNE.jamTime;
        else if (kind === 'weld') for (const q of players) { if (q.team === p.team) { q.hp = q.max; if (q.ko) q.down = 0; } }
        say('item', { kind, team: p.team, player: p.id, x: s.item.x, z: s.item.z });
        if (kind === 'wave') blast(p.x, p.z, TUNE.wave, p.team, 0);
        s.item = null; s.nextItem = rng.range(7, 12);
        return;
      }
      if (s.item.t > 10) { s.item = null; s.nextItem = 4; }
      return;
    }
    s.nextItem -= STEP;
    if (s.nextItem <= 0) { s.item = { kind: rng.pick(kinds), x: rng.range(14 - FIELD.x, FIELD.x - 14), z: rng.range(5 - FIELD.z, FIELD.z - 5), t: 0 }; say('itemUp', { kind: s.item.kind }); }
  }

  function finish() {
    s.phase = 'end';
    s.winner = s.score[0] === s.score[1] ? null : s.score[0] > s.score[1] ? 0 : 1;
    for (const p of players) { p.vx = p.vz = p.air = 0; p.ko = false; p.want.x = p.want.z = 0; p.act = null; p.dash = p.down = 0; setAnim(p, s.winner === null || p.team === s.winner ? 'cheer' : 'sad'); }
    say('end', { winner: s.winner });
  }

  function step(inputs = []) {
    if (s.phase === 'end') { for (const p of players) p.animT += STEP; return; }
    if (s.phase === 'kickoff') { s.t -= STEP; if (s.t <= 0) { s.phase = 'play'; say('start', {}); if (b.owner === null) { b.vy = TUNE.launch; b.vx = rng.noise(0.6); b.vz = rng.noise(1.4); say('launch', {}); launched = true; } else players[b.owner].safe = TUNE.respect; } }
    if (s.phase === 'goal') { s.t -= STEP; if (s.t <= 0) { if (s.winner !== null || (!s.golden && s.clock <= 0 && s.score[0] !== s.score[1])) finish(); else kickoff(); if (s.phase === 'end') return; } }
    for (const team of [0, 1]) for (const k of ['rabatz', 'stim', 'oil', 'magnet', 'over', 'jam']) s[k][team] = Math.max(0, s[k][team] - STEP);
    s.wreck = Math.max(0, s.wreck - STEP);
    if (fair) swap = !swap;
    think(m);
    for (const team of teams()) if (humans[team]) control(team, inputs[team]);
    if (s.phase === 'play') items();
    dangers.step();
    if (s.phase !== 'kickoff') { for (const p of inTurn()) movePlayer(p); collide(); moveBall(); } else { for (const p of players) p.animT += STEP; if (b.owner !== null) moveBall(); }
    if (s.phase !== 'play') return;
    if (s.golden) { s.goldenT += STEP; if (s.goldenT > GOLDEN_SECONDS) finish(); return; }
    s.clock = Math.max(0, s.clock - STEP);
    if (s.clock <= 0 && b.mode !== 'shot') { // a throw in the air may still count
      if (s.score[0] !== s.score[1]) finish(); else { s.golden = true; say('golden', {}); }
    }
  }

  return { state: s, step, drainEvents() { const l = events; events = []; return l; } };
}
