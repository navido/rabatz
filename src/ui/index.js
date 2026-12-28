// Menu, tour, gear, score, messages, cards and the screen that connects two phones. Plain DOM. Texts only from i18n.js.
import { inkOn } from '../shared/color.js';
import { ALL_ITEMS } from '../shared/constants.js';
import { getLanguage, setLanguage, t } from '../shared/i18n.js';
import { MAX_STARS } from '../shared/tour.js';
import { VERSION } from '../shared/version.js';
import { CSS } from './css.js';
import { SCREENS } from './css-screens.js';
import { CHAMPION, END, createEnd } from './end.js';
import { FLIGHT, createFlight } from './flight.js';
import { GEAR_SCREEN, createGear } from './gear.js';
import { HUD, createHud } from './hud.js';
import { icon } from './icons.js';
import { SHIFT, createShiftUI } from './shift.js';
import { messageFor } from './message.js';
import { button, text } from './tools.js';
import { TOUR, createTour } from './tour.js';

export { clockText } from './hud.js';
export { messageFor };

const HOW = [['move'], ['run'], ['launch'], ['pass'], ['bank'], ['shoot'], ['bump'], ['hot'], ['far'], ['sling'], ['coil'], ['pads'], ['tour'], ['keys']];
const mode = (act, key, cls, more = '') => `<button type="button" class="${cls}" data-act="${act}"><span><b data-t="${key}"></b><small data-t="${key}Sub"></small></span>${more}${icon('next')}</button>`;
const sound = '<button type="button" class="icon" data-act="sound" data-l="sound"></button>';
const PAGE = `${HUD}
<div class="screen menu" data-screen="menu" hidden><h1 class="logo"><span data-t="title"></span><small data-t="sub"></small></h1>
  <div class="modes">${mode('solo', 'menu.solo', 'go', `<span class="tally" hidden>${icon('star')}<b data-r="menuStars"></b></span>`)}${mode('shift', 'menu.shift', '')}${mode('link', 'menu.link', '')}</div>
  <div class="row">${button('how', 'menu.how')}</div>
  <div class="corner">${sound}<div class="seg" role="radiogroup" data-l="language">${['de', 'en'].map((v) => `<button type="button" role="radio" data-act="language" data-v="${v}">${v.toUpperCase()}</button>`).join('')}</div></div><small class="version">v${VERSION}</small></div>
${TOUR}${FLIGHT}${GEAR_SCREEN}${SHIFT}
<div class="screen over" data-screen="how" hidden><div class="card how"><h2 data-t="menu.how"></h2><div class="roll"><ul>${HOW.map(([k]) => `<li data-t="how.${k}"></li>`).join('')}</ul>
  <h3 data-t="how.power"></h3><p data-t="how.powerSub"></p><ul class="powers">${ALL_ITEMS.map((k) => `<li><span class="node">${icon(k)}</span><span><b data-t="power.${k}"></b><small data-t="does.${k}"></small></span></li>`).join('')}</ul></div>${button('home', 'back', 'go main')}</div></div>
<div class="screen over" data-screen="pause" hidden><div class="card"><h2 data-t="pause"></h2>${button('resume', 'pause.go', 'go main')}<div class="row">${button('home', 'menu')}${sound}</div></div></div>
${END}${CHAMPION}
<div class="screen over" data-screen="link" hidden><div class="card link"><div class="pic" data-r="pic"><video playsinline muted hidden></video><div data-r="qr"></div></div>
  <div class="side"><p data-r="text"></p><p class="warn" data-r="warn" role="alert"></p><div class="row" data-r="pick">${button('host', 'link.host', 'go')}${button('join', 'link.join', 'go')}</div>
  ${button('answer', 'link.next', 'go')}${button('copy', 'link.copy')}<input data-r="paste" autocomplete="off" autocapitalize="off" spellcheck="false" data-p="link.paste">${button('home', 'back')}</div></div></div>
<div class="turn" data-t="rotate"></div>`;

export function createUI(root, { teams, settings, on }) {
  const doc = root.ownerDocument, style = doc.createElement('style'), wrap = doc.createElement('div');
  style.textContent = CSS + SCREENS; doc.head.appendChild(style);
  wrap.innerHTML = PAGE; while (wrap.firstChild) root.appendChild(wrap.firstChild);
  const $ = (q) => root.querySelector(q), all = (q) => root.querySelectorAll(q), ref = (n) => $(`[data-r="${n}"]`);
  const screens = Object.fromEntries([...all('[data-screen]')].map((n) => [n.dataset.screen, n]));
  const msg = $('.msg'), video = $('video'), hud = createHud(root), tour = createTour(root), flight = createFlight(root), gear = createGear(root, on), end = createEnd(root, doc), shift = createShiftUI(root, doc);
  let timer = 0, rank = -1, linkText = null, now = '', field = 'hud', lastTour = null;
  for (const n of Object.values(screens)) n.tabIndex = -1;

  function texts() {
    doc.documentElement.lang = getLanguage();
    for (const n of all('[data-t]')) n.textContent = t(n.dataset.t);
    for (const n of all('[data-l]')) n.setAttribute('aria-label', t(n.dataset.l));
    for (const n of all('[data-p]')) { n.placeholder = t(n.dataset.p); n.setAttribute('aria-label', t(n.dataset.p)); }
    for (const n of all('[data-act=sound]')) { n.innerHTML = icon(settings.sound ? 'loud' : 'mute'); n.setAttribute('aria-pressed', String(settings.sound)); }
    for (const [act, v] of [['level', settings.level], ['language', getLanguage()]]) for (const n of all(`[data-act=${act}]`)) n.setAttribute('aria-checked', String(n.dataset.v === String(v)));
    for (const n of all('[data-short]')) n.textContent = t(`short.${teams[n.dataset.short].id}`);
    if (lastTour) { lastTour.level = settings.level; tour.render(lastTour); }
    gear.again(); hud.reset(); shift.again();
  }
  function show(name) {
    const other = now !== name; now = name; if (['hud', 'shifthud'].includes(name)) field = name; // stays behind the pause
    for (const [k, n] of Object.entries(screens)) n.hidden = !(k === name || (k === field && name === 'pause'));
    if (name !== field) { msg.hidden = true; rank = -1; if (other) screens[name]?.focus({ preventScroll: true }); }
    return other;
  }
  function setTeams(pair) {
    teams = pair; hud.setTeams(pair);
    for (const n of all('[data-kit]')) { const c = teams[n.dataset.kit].color; n.style.setProperty('--c', c); n.style.setProperty('--ink', inkOn(c)); }
    for (const n of all('[data-short]')) n.textContent = t(`short.${teams[n.dataset.short].id}`);
  }

  root.addEventListener('click', (e) => {
    const n = e.target.closest('button[data-act]');
    if (!n) return;
    const { act, v } = n.dataset;
    if (act === 'level') settings.level = Number(v);
    if (act === 'language') { settings.language = v; setLanguage(v); }
    if (act === 'sound') settings.sound = !settings.sound;
    if (['level', 'language', 'sound'].includes(act)) { texts(); on.settings(); } else if (!gear.tap(act, n)) on[act]?.(v);
  });
  doc.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (now === 'flight') on.land(); else if (['how', 'tour', 'shift', 'shiftend'].includes(now)) on.home(); else if (now === 'gear' && !gear.inLobby) on.tour?.();
  });
  ref('paste').addEventListener('input', (e) => { const v = e.target.value.trim(); if (v.includes('~')) on.code(v); });

  function say(m) {
    if (!m || (m.rank < rank && !msg.hidden)) return;
    clearTimeout(timer); rank = m.rank;
    msg.textContent = m.text; if (m.sub) { const q = doc.createElement('small'); q.textContent = m.sub; msg.appendChild(q); }
    msg.className = `msg ${m.small ? 'small' : ''} ${m.alarm ? 'alert' : ''}`; msg.hidden = false; void msg.offsetWidth; msg.classList.add('pop');
    timer = setTimeout(() => { msg.hidden = true; rank = -1; }, m.ms);
  }
  const api = {
    say, shift(card) { shift.pick(card); show('shift'); }, shiftUpdate: shift.update, shiftEnd(o) { shift.end(o); show('shiftend'); },
    video, show, texts, setTeams,
    menu({ stars = 0 } = {}) { const n = $('.menu .tally'); n.hidden = !stars; text(ref('menuStars'), `${stars}/${MAX_STARS}`); show('menu'); },
    tour(o) { show('tour'); lastTour = { ...o }; tour.render(lastTour); },
    get sight() { return tour.sight; }, // the free part of the tour screen, for the map
    spots: tour.move,
    flight(arena) { flight.open(arena, teams); show('flight'); },
    fly: flight.update, // seconds of the flight
    gear(o) { gear.render(o, show('gear')); },
    champion(o) { end.champion(o); show('champion'); },
    // step: what the screen that connects two phones shows. qr = ready SVG from net/qr.js
    link({ text: key = 'link.intro', warn = '', qr = '', camera = false, pick = false, answer = false, copy = false, paste = false }) {
      linkText = null; show('link');
      ref('text').textContent = t(key); ref('warn').textContent = warn ? t(warn) : '';
      ref('qr').innerHTML = qr; ref('qr').hidden = !qr; video.hidden = !camera; ref('pic').hidden = !qr && !camera;
      ref('pick').hidden = !pick; $('[data-act=answer]').hidden = !answer; $('[data-act=copy]').hidden = !copy; $('[data-act=copy]').textContent = t('link.copy');
      ref('paste').hidden = !paste; ref('paste').value = '';
    },
    warn(key) { if (linkText !== key) { linkText = key; ref('warn').textContent = key ? t(key) : ''; } },
    copied() { $('[data-act=copy]').textContent = t('link.copied'); },
    update: hud.update,
    event(e, me) { say(messageFor(e, me, teams)); },
    end(s, me, result = null) { end.render(s, me, result, teams); show('end'); },
  };
  setTeams(teams); texts();
  return api;
}
