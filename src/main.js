// Owns the loop and connects sim, view, ui, input, audio and net. See docs/architecture.md.
import './shared/old.js';
import { STEP } from './shared/constants.js';
import { inkOn } from './shared/color.js';
import { detectLanguage, setLanguage, t } from './shared/i18n.js';
import { ARENA_IDS, arenaOf } from './shared/arenas.js';
import { INTRO } from './shared/intro.js';
import { NO_GEAR, cleanGear } from './shared/gear.js';
import { matchTeams } from './shared/teams.js';
import { cleanTour, isHelped, isOpen, recordResult, stars, unlocked } from './shared/tour.js';
import { VERSION } from './shared/version.js';
import { NO_INPUT, cleanInput, createMatch } from './sim/index.js';
import { nextArena } from './ui/tour.js';
import { createView } from './view/index.js';
import { createUI } from './ui/index.js';
import { createInput } from './input/index.js';
import { createSlide } from './input/slide.js';
import { createShiftGame } from './shift.js';
import { createAudio } from './audio/index.js';
import { createLink, linkProblem } from './net/link.js';
import { createLobby } from './net/lobby.js';
import { openCamera, qrSvg } from './net/qr.js';
import { drift, pack, unpack } from './net/snapshot.js';

const KEY = 'rabatz-2', TOUR = 'rabatz-tour', NO_WIN = { stars: 0, arenas: [], items: [], gear: [], look: false, champion: false }, params = new URLSearchParams(location.search);
const settings = { sound: true, level: 0, language: detectLanguage() };
try {
  const old = JSON.parse(localStorage.getItem(KEY)) || {};
  if (typeof old.sound === 'boolean') settings.sound = old.sound;
  if ([0, 1, 2].includes(old.level)) settings.level = old.level;
  if (['de', 'en'].includes(old.language)) settings.language = old.language;
} catch { /* private mode or broken data */ }
setLanguage(settings.language);
// The progress has its own place, so broken data costs nobody the settings.
let tour = cleanTour(null);
try { tour = cleanTour(JSON.parse(localStorage.getItem(TOUR))); } catch { /* private mode or broken data */ }
const save = () => { try { localStorage.setItem(TOUR, JSON.stringify(tour)); } catch { /* private mode */ } };

const root = document.getElementById('ui'), view = createView(document.getElementById('game')), audio = createAudio(), input = createInput(root), slide = createSlide(root);
audio.setOn(settings.sound);

// kind: 'demo' behind the menu, 'solo', 'host' and 'guest' = two phones
let kind = 'demo', mode = 'menu', match = null, state = null, rest = 0, sent = 0, manual = false;
let fresh = []; // gear that was won since the game was opened
let setup = null, arena = 'dach', sight = 'dach', staged = null, lobby = null, result = null; // setup: what the running match was started with
let link = null, camera = null, code = '', step = '', far = NO_INPUT, got = 0, ticket = 0;

const humans = () => (kind === 'demo' ? [false, false] : kind === 'solo' ? [true, false] : [true, true]);
const crewGear = (id) => ({ ...NO_GEAR, ...arenaOf(id).gear });
const me = () => (kind === 'guest' ? 1 : kind === 'demo' ? null : 0);

// what: { arena, gear: [set, set], looks: [bool, bool], items, weak }
function begin(next, what) {
  kind = next; rest = 0; setup = what; slowly = still = 0;
  match = kind === 'guest' ? null : createMatch({ ...what, seed: Number(params.get('seed')) || (Math.random() * 2 ** 31) | 0, humans: humans(), level: kind === 'demo' ? 1 : settings.level, seconds: Number(params.get('seconds')) || undefined });
  if (match) state = match.state;
  stage(null); dress(what); view.setCamera({ turned: kind === 'guest' });
  if (kind === 'solo' && what.flight) takeOff(); else if (kind !== 'demo') play();
}
function dress(what, swapped = false) {
  const pair = matchTeams(what.arena, what.looks), gear = what.gear || [], turn = (l) => (swapped ? [l[1], l[0]] : l);
  view.setArena({ arena: what.arena, teams: turn(pair), gear: turn([gear[0] || NO_GEAR, gear[1] || NO_GEAR]) }); ui.setTeams(pair);
  const c = pair[kind === 'guest' ? 1 : 0].color; input.color(c, inkOn(c));
}
function stage(name) { staged = name; view.stage(name); }
// ---- the city: the map of the tour, and the flight into the arena before a match alone ----
const map = () => ({ open: ARENA_IDS.map((id) => isOpen(tour, id)), won: tour.best.map((n) => n > 0), chosen: sight, color: matchTeams(sight)[0].color, box: ui.sight });
function showTour() { ui.tour({ tour, level: settings.level, chosen: sight }); view.map(map()); draw(0); } // draws at once, so the markers stand on their places
function takeOff() { // '?flight=0' leaves it out, for tests
  if (params.get('flight') === '0') { play(); return; }
  mode = 'flight'; sight = setup.arena; input.setEnabled(false); audio.unlock(); audio.place(setup.arena); audio.music(true); view.fly({ ...map(), box: null }); ui.flight(setup.arena);
}
function land() { if (mode !== 'flight') return; view.fly(null); audio.rotor(0); play(); }
function play() { mode = 'match'; ui.show('hud'); input.setEnabled(true); audio.place(setup.arena); audio.music(true); if (document.hidden) pause(); }
function quiet() { input.setEnabled(false); audio.place('menu'); audio.music(true); } // the calm tune of all screens without a match

// ---- alone: tour -> gear -> match -> result -> gear of the next arena ----
const alone = (id) => ({ arena: id, gear: [tour.gear, crewGear(id)], looks: [tour.look, false], items: unlocked(tour).items, weak: [false, isHelped(tour, id)] });
function openTour() { const c = lastOpen(); if (setup.arena !== c || kind !== 'demo') begin('demo', alone(c)); mode = 'tour'; quiet(); sight = nextArena(tour, settings.level); stage('map'); showTour(); }
const lastOpen = () => ARENA_IDS.filter((id) => isOpen(tour, id)).pop();
function openGear(id) {
  if (!isOpen(tour, id)) return;
  arena = id; if (kind !== 'demo' || setup.arena !== id) begin('demo', alone(id));
  mode = 'gear'; quiet(); stage('gear'); showGear();
}
function showGear() {
  if (lobby) { const l = lobby.state; ui.gear({ arena: l.arena, gear: l.me.gear, look: l.me.look, unlocked: l.all, lobby: { host: l.host, arenas: l.all.arenas, ready: l.me.ready, other: { gear: l.other.gear, ready: l.other.ready } } }); } else ui.gear({ arena, gear: tour.gear, look: tour.look, unlocked: unlocked(tour), fresh, lobby: null });
}
function wear({ gear, look }) {
  const has = unlocked(tour);
  // In a lobby there may be pieces of the other phone. They are worn there, but not kept.
  if (!lobby) { tour = { ...tour, gear: cleanGear(gear, has.gear), look: look === true && has.look }; save(); setup = alone(arena); dress(setup); showGear(); return; }
  lobby.choose({ gear, look }); changed();
}
function pause(from) {
  if (shift.on) { shift.pause(); return; }
  if (mode !== 'match') return;
  mode = 'pause'; input.setEnabled(false); audio.music(false); ui.show('pause'); buzz(0);
  if (from !== 'net') link?.send({ t: 'pause' });
}
function resume(from) { if (shift.on) { shift.resume(); return; } if (mode !== 'pause') return; if (match) match.state.charge = [0, 0]; /* no thumb is on the button any more, so nobody throws */ play(); if (from !== 'net') link?.send({ t: 'resume' }); }
function finish() {
  mode = 'end'; quiet();
  if (kind !== 'solo') { ui.end(state, me(), null); return; }
  const won = state.winner === null ? null : state.winner === 0, before = tour, done = recordResult(tour, { arena: setup.arena, level: settings.level, won });
  tour = done.tour; save(); fresh = [...fresh, ...done.news.gear];
  const after = ARENA_IDS[ARENA_IDS.indexOf(setup.arena) + 1];
  result = { arena: setup.arena, level: settings.level, tour, news: isOpen(before, setup.arena) ? done.news : NO_WIN, next: won && after && isOpen(tour, after) ? after : null, helped: won === false && isHelped(tour, setup.arena) };
  if (done.news.champion) { stage('champion'); audio.event({ type: 'champion' }); ui.champion({ stars: stars(tour) }); } else showEnd();
}
function showEnd() { const { news } = result; if (news.gear.length || news.items.length) audio.event({ type: 'reward' }); else if (news.stars) audio.event({ type: 'star' }); ui.end(state, me(), result); }
function home() { shift.close(); drop(); begin('demo', alone(lastOpen())); mode = 'menu'; quiet(); ui.menu({ stars: stars(tour) }); }

// Hard hits stop the picture for a moment, a goal is seen slowly. Only alone: two phones have to keep the same time.
let still = 0, slowly = 0;
const HOLD = { slam: 0.03, smash: 0.06, ko: 0.09 }, BUZZ = { slam: 20, smash: 35, ko: 60, goal: [40, 40, 90], shock: 30, rabatz: [20, 30, 20], coil: 15 };
function buzz(v) { try { navigator.vibrate?.(v); } catch { /* not allowed */ } }
function happen(e) {
  view.event(e); if (kind === 'demo') return;
  ui.event(e, me()); audio.event(e); if (settings.sound && Object.hasOwn(BUZZ, e.type)) buzz(BUZZ[e.type]);
  if (kind === 'solo' && !view.calm) { if (Object.hasOwn(HOLD, e.type)) still = Math.max(still, HOLD[e.type]); if (e.type === 'goal') slowly = state.winner === null ? 0.55 : 1.1; }
}
function tempo(dt) { // how much of this moment the match gets
  if (still > 0) { still -= dt; return dt * 0.06; }
  if (slowly > 0) { slowly -= dt; return dt * 0.35; }
  return dt;
}

// ---- two phones ----
function closeCamera() { camera?.close(); camera = null; }
function drop() { ticket++; closeCamera(); step = ''; lobby = null; const l = link; link = null; if (l) { l.send({ t: 'bye' }); l.close(); } }
function connect(role) {
  drop();
  if (linkProblem()) { ui.link({ text: linkProblem() }); return null; }
  const mine = createLink({
    onOpen() { if (link !== mine) return; closeCamera(); step = ''; mine.send({ t: 'hi', v: VERSION, has: unlocked(tour) }); },
    onClose(was) { if (link !== mine) return; link = null; home(); ui.link({ warn: was ? 'link.lost' : 'link.failed', pick: true }); mode = 'link'; },
    onMessage(d) { if (link === mine) receive(role, d); },
  });
  link = mine; mode = 'link'; far = NO_INPUT; got = 0; // both count on over a rematch, so late packets of the old match are ignored
  return mine;
}
function receive(role, d) {
  if (d.t === 'hi') {
    if (lobby) return;
    if (d.v !== VERSION) { home(); ui.link({ warn: 'link.version', pick: true }); mode = 'link'; return; }
    lobby = createLobby({ host: role === 'host', own: unlocked(tour), mine: tour }); lobby.hello(d.has); openLobby();
  } else if (d.t === 'bye') link.close();
  else if (!lobby) return;
  else if (d.t === 'pick') { if (mode === 'lobby') { const was = lobby.state.arena; lobby.receive(d); if (was !== lobby.state.arena) changed(); else { showGear(); go(); } }
  } else if (d.t === 'lobby') { if (mode === 'end' || kind === 'guest') openLobby(); } else if (d.t === 'pause') pause('net');
  else if (d.t === 'resume') resume('net');
  else if (role === 'host') {
    if (d.t === 'i') { const i = cleanInput(d); if (i.a >= far.a && i.b >= far.b) far = i; }
    if (d.t === 'again' && mode === 'end') again();
  } else {
    if (d.t === 'start') begin('guest', lobby.started(d));
    if (d.t === 'e' && kind === 'guest' && Array.isArray(d.l)) for (const e of d.l.slice(0, 40)) if (e && typeof e.type === 'string') happen(e);
    if (d.t === 's' && kind === 'guest' && d.n > got) { const s = unpack(d); if (s) { got = d.n; state = s; if (s.phase === 'end' && (mode === 'match' || mode === 'pause')) finish(); } }
  }
}
// Both choose gear, the host also the arena. When both are ready, the host starts.
function openLobby() { lobby.after(); mode = 'lobby'; begin('demo', { arena: lobby.state.arena }); mode = 'lobby'; quiet(); changed(); }
function changed() {
  const l = lobby.state, g = [l.me.gear, l.other.gear], looks = [l.me.look, l.other.look];
  setup = { arena: l.arena, gear: l.host ? g : [g[1], g[0]], looks: l.host ? looks : [looks[1], looks[0]] };
  dress(setup, !l.host); if (staged !== 'gear') stage('gear'); showGear(); link?.send(lobby.pick()); go();
}
function go() { if (!lobby.go) return; const d = lobby.start(); link.send(d); begin('host', { ...lobby.started(d), items: lobby.state.all.items }); }
async function scan(text, next) {
  step = next;
  const now = ticket;
  ui.link({ text, camera: true, paste: true });
  camera = camera || await openCamera(ui.video);
  if (now !== ticket || step !== next) { if (now !== ticket) closeCamera(); return; }
  if (!camera) { ui.link({ text, warn: 'link.noCamera', paste: true }); return; }
  camera.read(take);
}
async function host() {
  const l = connect('host'); if (!l) return;
  const now = ticket;
  ui.link({ text: 'link.wait' });
  camera = await openCamera(ui.video); // asked first: with the permission the code holds real addresses
  if (now !== ticket) { closeCamera(); return; }
  try { code = await l.invite(); } catch { if (now === ticket) ui.link({ text: 'link.none' }); return; }
  if (now !== ticket) return;
  // On a normal web address the code is a link, so the camera app of the other phone can open it too.
  const text = location.protocol === 'https:' ? `${location.origin}${location.pathname}#${code}` : code;
  ui.link({ text: 'link.show1', qr: qrSvg(text), answer: true, copy: true });
}
async function join(given) {
  const l = connect('guest'); if (!l) return;
  await scan('link.scan1', 'join');
  if (given && link === l) take(given);
}
let busy = false;
async function take(text) {
  if (busy || !link) return;
  busy = true;
  const l = link, now = ticket;
  try {
    if (step === 'join') {
      const answer = await l.join(text);
      if (now !== ticket) return;
      if (!answer) { ui.warn('link.bad'); return; }
      step = ''; closeCamera(); code = answer; ui.link({ text: 'link.show2', qr: qrSvg(answer), copy: true });
    } else if (step === 'answer') {
      if (!await l.accept(text)) { if (now === ticket) ui.warn('link.bad'); return; }
      if (now !== ticket) return;
      step = ''; closeCamera(); if (mode === 'link') ui.link({ text: 'link.wait' });
      setTimeout(() => { if (link === l && !l.open) l.close(); }, 20000);
    }
  } catch { if (now === ticket) ui.warn('link.bad'); } finally { busy = false; }
}
function again() {
  if (kind === 'guest') { link?.send({ t: 'again' }); return; }
  if (kind === 'host') link?.send(lobby.start());
  begin(kind, kind === 'solo' ? alone(setup.arena) : setup);
}

const ui = createUI(root, {
  teams: matchTeams('dach'), settings,
  on: {
    solo: () => openTour(), tour: () => openTour(), arena: (id) => openGear(id), wear, fight: () => begin('solo', { ...alone(arena), flight: true }), land,
    spot(id) { sight = id; audio.event({ type: 'click' }); showTour(); },
    next: () => openGear(result?.next || arena), crowned() { stage(null); showEnd(); },
    place(id) { if (lobby) { lobby.place(id); changed(); } }, ready(v) { if (lobby) { lobby.ready(v); changed(); } },
    change() { if (!lobby) return; link?.send({ t: 'lobby' }); openLobby(); }, // other gear or arena before the next match of two phones
    link() { drop(); mode = 'link'; quiet(); const text = linkProblem(); ui.link(text ? { text } : { pick: true }); },
    host, join: () => join(), answer: () => scan('link.scan2', 'answer'), code: take,
    async copy() { try { await navigator.clipboard.writeText(code); ui.copied(); } catch { /* not allowed */ } },
    shift() { drop(); mode = 'shift'; input.setEnabled(false); shift.open(); }, card: (v) => { shift.choose(v); audio.event({ type: 'click' }); }, shiftgo: () => shift.start(), shiftpause: () => pause(), street: (v) => { shift.level(Number(v)); audio.event({ type: 'click' }); }, shiftnext: () => shift.next(),
    how: () => ui.show('how'), home, pause: () => pause(), resume: () => resume(), again,
    settings() { audio.setOn(settings.sound); audio.event({ type: 'click' }); try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } },
  },
});
input.onPause = () => pause();
// "Last shift" is a game of its own. While it is on, the match behind the menu stands still.
const shift = createShiftGame({ ui, view, audio, slide, buzz: (v) => { if (settings.sound) buzz(v); } });

function advance(dt) {
  if (shift.on) { shift.advance(dt); return; }
  if (mode === 'flight' || mode === 'pause' || (mode === 'end' && kind !== 'demo') || staged) return;
  if (kind === 'guest') {
    if (!state) return;
    drift(state, dt);
    rest += dt; if (rest >= 1 / 40) { rest = 0; link?.sendFast({ t: 'i', ...input.read(true) }); }
    return;
  }
  rest += dt;
  const list = [];
  const inputs = kind === 'demo' ? [] : [input.read(), far];
  while (rest >= STEP) { rest -= STEP; match.step(inputs); sent++; for (const e of match.drainEvents()) { list.push(e); happen(e); } }
  if (kind === 'host' && link) { if (list.length) link.send({ t: 'e', l: list }); if (sent >= 2) { sent = 0; link.sendFast(pack(state, ++got)); } }
  if (state.phase === 'end') { if (kind === 'demo') begin('demo', setup); else { if (kind === 'host') for (let i = 0; i < 5; i++) link?.send(pack(state, ++got)); finish(); } }
}
function labels() {
  const team = me(), ball = state.ball.owner !== null && state.controlled[team] === state.ball.owner;
  input.label(t(ball ? 'act.pass' : 'act.switch'), t(ball ? 'act.shoot' : 'act.bump'));
}
function draw(dt) {
  if (shift.on) { shift.draw(dt); return; }
  view.render(state, mode === 'pause' ? 0 : dt, { humans: kind === 'solo' ? [true, false] : kind === 'demo' ? [false, false] : [kind === 'host', kind === 'guest'] });
  if (mode === 'tour') ui.spots(view.spots);
  if (mode === 'flight') { const f = view.flight; ui.fly(f.t); audio.rotor(document.hidden ? 0 : view.calm ? 0 : f.t < INTRO.inside ? 1 : Math.max(0, 0.45 * (1 - (f.t - INTRO.inside) / 3))); if (f.done) land(); }
  if (mode === 'match') { ui.update(state, kind === 'guest'); labels(); audio.music(true, state.golden || state.clock < 20); audio.update(state, me()); } else audio.update();
}

let before = 0, slow = 0, late = 0, lowered = params.get('quality') === 'low';
if (lowered) for (let i = 0; i < 3 && view.lower(); i++);
const meter = params.has('stats') ? document.body.appendChild(document.createElement('pre')) : null;
if (meter) meter.style.cssText = 'position:fixed;left:4px;bottom:4px;margin:0;padding:2px 5px;background:#000a;color:#fff;font:11px/1.3 monospace;pointer-events:none;z-index:99';
let pictures = 0, since = 0, worst = 0, steps = 0;
function measure(real) { // ?stats=1: pictures per second, the slowest one, draw calls, how often the quality was lowered
  pictures++; since += real; worst = Math.max(worst, real);
  if (since >= 1) { meter.textContent = `${(pictures / since).toFixed(0)}/s  max ${(worst * 1000).toFixed(0)} ms  calls ${view.calls}  low ${lowered ? 'all' : steps}`; pictures = since = worst = 0; }
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - before) / 1000; before = now;
  if (meter && real > 0) measure(real);
  if (manual) return;
  if (!lowered && (mode === 'match' || shift.playing)) { slow = Math.max(0, slow + (real > 1 / 40 && real < 0.3 ? real : -real)); if (slow > 3) { slow = 0; steps++; lowered = !view.lower(); } }
  if (mode === 'flight') { late = Math.max(0, late + (real > 1 / 40 && real < 0.3 ? real : -real)); if (late > 0.7) view.dry(); }
  const dt = mode === 'match' ? tempo(Math.min(0.1, real)) : Math.min(0.1, real);
  advance(dt); draw(dt);
}
const resize = () => { view.resize(window.innerWidth, window.innerHeight); if (mode === 'tour') view.map(map()); };
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

resize(); home();
if (ARENA_IDS.includes(params.get('arena'))) begin('solo', alone(params.get('arena'))); // for tests: also an arena that is still closed
if (location.hash.length > 10) { const given = location.hash.slice(1); history.replaceState(null, '', location.pathname + location.search); join(given); }
requestAnimationFrame((n) => { before = n; frame(n); });

// For tests and for looking into a running game.
window.__game = {
  get state() { return state; }, get mode() { return mode; }, get kind() { return kind; }, get code() { return code; }, get tour() { return tour; }, get lobby() { return lobby?.state; }, get shift() { return shift.state; }, view,
  manual(v) { manual = v; }, run(seconds) { for (let i = 0; i < seconds * 60; i++) advance(STEP + 1e-9); draw(STEP); },
};
document.documentElement.dataset.ready = '1';
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
