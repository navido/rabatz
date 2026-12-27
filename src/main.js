// Owns the loop and connects sim, view, ui, input, audio and net. See docs/architecture.md.
import { STEP } from './shared/constants.js';
import { inkOn } from './shared/color.js';
import { detectLanguage, setLanguage, t } from './shared/i18n.js';
import { TEAMS, matchTeams } from './shared/teams.js';
import { VERSION } from './shared/version.js';
import { NO_INPUT, cleanInput, createMatch } from './sim/index.js';
import { createView } from './view/index.js';
import { createUI } from './ui/index.js';
import { createInput } from './input/index.js';
import { createAudio } from './audio/index.js';
import { createLink, linkProblem } from './net/link.js';
import { openCamera, qrSvg } from './net/qr.js';
import { drift, pack, unpack } from './net/snapshot.js';

const KEY = 'rabatz-2', params = new URLSearchParams(location.search);
const settings = { sound: true, level: 0, language: detectLanguage() };
try {
  const old = JSON.parse(localStorage.getItem(KEY)) || {};
  if (typeof old.sound === 'boolean') settings.sound = old.sound;
  if ([0, 1, 2].includes(old.level)) settings.level = old.level;
  if (['de', 'en'].includes(old.language)) settings.language = old.language;
} catch { /* private mode or broken data */ }
setLanguage(settings.language);

const root = document.getElementById('ui'), view = createView(document.getElementById('game')), audio = createAudio(), input = createInput(root);
audio.setOn(settings.sound);

// kind: 'demo' behind the menu, 'solo', 'host' and 'guest' = two phones
let kind = 'demo', mode = 'menu', match = null, state = null, rest = 0, sent = 0, manual = false;
let link = null, camera = null, code = '', step = '', far = NO_INPUT, got = 0, ticket = 0;

const humans = () => (kind === 'demo' ? [false, false] : kind === 'solo' ? [true, false] : [true, true]);
const me = () => (kind === 'guest' ? 1 : kind === 'demo' ? null : 0);

function begin(next) {
  kind = next; rest = 0;
  match = kind === 'guest' ? null : createMatch({ seed: Number(params.get('seed')) || (Math.random() * 2 ** 31) | 0, humans: humans(), level: kind === 'demo' ? 1 : settings.level, seconds: Number(params.get('seconds')) || undefined });
  if (match) state = match.state;
  view.setArena({ arena: params.get('arena') || 'dach', teams: matchTeams(params.get('arena') || 'dach') }); view.setCamera({ turned: kind === 'guest' });
  const c = TEAMS[kind === 'guest' ? 1 : 0].color; input.color(c, inkOn(c));
  if (kind !== 'demo') play();
}
function play() { mode = 'match'; ui.show('hud'); input.setEnabled(true); audio.music(true); }
function pause(from) {
  if (mode !== 'match') return;
  mode = 'pause'; input.setEnabled(false); audio.music(false); ui.show('pause');
  if (from !== 'net') link?.send({ t: 'pause' });
}
function resume(from) { if (mode !== 'pause') return; play(); if (from !== 'net') link?.send({ t: 'resume' }); }
function finish() { mode = 'end'; input.setEnabled(false); audio.music(false); ui.end(state, me()); }
function home() { drop(); begin('demo'); mode = 'menu'; input.setEnabled(false); audio.music(false); ui.show('menu'); }
function happen(e) { view.event(e); if (kind === 'demo') return; ui.event(e, me()); audio.event(e); }

// ---- two phones ----
function closeCamera() { camera?.close(); camera = null; }
function drop() { ticket++; closeCamera(); step = ''; const l = link; link = null; if (l) { l.send({ t: 'bye' }); l.close(); } }
function connect(role) {
  drop();
  if (linkProblem()) { ui.link({ text: linkProblem() }); return null; }
  const mine = createLink({
    onOpen() { if (link !== mine) return; closeCamera(); step = ''; mine.send({ t: 'hi', v: VERSION }); },
    onClose(was) { if (link !== mine) return; link = null; home(); ui.link({ warn: was ? 'link.lost' : 'link.failed', pick: true }); mode = 'link'; },
    onMessage(d) { if (link === mine) receive(role, d); },
  });
  link = mine; mode = 'link'; far = NO_INPUT; got = 0; // both count on over a rematch, so late packets of the old match are ignored
  return mine;
}
function receive(role, d) {
  if (d.t === 'hi') {
    if (d.v !== VERSION) { home(); ui.link({ warn: 'link.version', pick: true }); mode = 'link'; return; }
    if (role === 'host') { link.send({ t: 'start' }); begin('host'); }
  } else if (d.t === 'pause') pause('net');
  else if (d.t === 'resume') resume('net');
  else if (d.t === 'bye') link.close();
  else if (role === 'host') {
    if (d.t === 'i') { const i = cleanInput(d); if (i.a >= far.a && i.b >= far.b) far = i; }
    if (d.t === 'again' && mode === 'end') again();
  } else {
    if (d.t === 'start') begin('guest');
    if (d.t === 'e' && kind === 'guest' && Array.isArray(d.l)) for (const e of d.l.slice(0, 40)) if (e && typeof e.type === 'string') happen(e);
    if (d.t === 's' && kind === 'guest' && d.n > got) { const s = unpack(d); if (s) { got = d.n; state = s; if (s.phase === 'end' && mode === 'match') finish(); } }
  }
}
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
  if (kind === 'host') link?.send({ t: 'start' });
  begin(kind);
}

const ui = createUI(root, {
  teams: TEAMS, settings,
  on: {
    solo: () => begin('solo'), link() { drop(); mode = 'link'; const text = linkProblem(); ui.link(text ? { text } : { pick: true }); },
    host, join: () => join(), answer: () => scan('link.scan2', 'answer'), code: take,
    async copy() { try { await navigator.clipboard.writeText(code); ui.copied(); } catch { /* not allowed */ } },
    how: () => ui.show('how'), home, pause: () => pause(), resume: () => resume(), again,
    settings() { audio.setOn(settings.sound); audio.event({ type: 'click' }); try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } },
  },
});
input.onPause = () => pause();

function advance(dt) {
  if (mode === 'pause' || (mode === 'end' && kind !== 'demo')) return;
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
  if (state.phase === 'end') { if (kind === 'demo') begin('demo'); else { if (kind === 'host') for (let i = 0; i < 5; i++) link?.send(pack(state, ++got)); finish(); } }
}
function labels() {
  const team = me(), ball = state.ball.owner !== null && state.controlled[team] === state.ball.owner;
  input.label(t(ball ? 'act.pass' : 'act.switch'), t(ball ? 'act.shoot' : 'act.bump'));
}
function draw(dt) {
  view.render(state, mode === 'pause' ? 0 : dt, { humans: kind === 'solo' ? [true, false] : kind === 'demo' ? [false, false] : [kind === 'host', kind === 'guest'] });
  if (mode === 'match') { ui.update(state, kind === 'guest'); labels(); audio.music(true, state.golden || state.clock < 20); audio.update(); }
}

let before = 0, slow = 0, lowered = params.get('quality') === 'low';
if (lowered) view.lower();
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - before) / 1000; before = now;
  if (manual) return;
  if (!lowered && mode === 'match') { slow = Math.max(0, slow + (real > 1 / 40 && real < 0.3 ? real : -real)); if (slow > 3) { lowered = true; view.lower(); } }
  const dt = Math.min(0.1, real);
  advance(dt); draw(dt);
}
const resize = () => view.resize(window.innerWidth, window.innerHeight);
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

resize(); home();
if (location.hash.length > 10) { const given = location.hash.slice(1); history.replaceState(null, '', location.pathname + location.search); join(given); }
requestAnimationFrame((n) => { before = n; frame(n); });

// For tests and for looking into a running game.
window.__game = {
  get state() { return state; }, get mode() { return mode; }, get kind() { return kind; }, get code() { return code; }, view,
  manual(v) { manual = v; }, run(seconds) { for (let i = 0; i < seconds * 60; i++) advance(STEP + 1e-9); draw(STEP); },
};
document.documentElement.dataset.ready = '1';
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
