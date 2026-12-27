// Menu, score, messages, cards and the screen that connects two phones. Plain DOM. Texts only from i18n.js.
import { FIELD, PER_TEAM } from '../shared/constants.js';
import { getLanguage, setLanguage, t } from '../shared/i18n.js';
import { inkOn } from '../shared/color.js';
import { VERSION } from '../shared/version.js';
import { CSS } from './css.js';

export const clockText = (s) => { const n = Math.ceil(Math.max(0, s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// Message for an event, or null. me: 0 or 1 = the person's team, null = nobody plays
export function messageFor(e, me, teams) {
  const player = Number.isInteger(e.player) ? teams[e.player < PER_TEAM ? 0 : 1]?.players[e.player % PER_TEAM] : null;
  switch (e.type) {
    case 'goal': return { text: t(e.points > 1 ? 'msg.goal2' : 'msg.goal'), sub: player ? t('msg.by', { name: player.name }) : t(`team.${e.team === 1 ? 1 : 0}`), ms: 2100, rank: 3 };
    case 'golden': return { text: t('msg.golden'), ms: 2000, rank: 3 };
    case 'rabatz': return { text: t('msg.rabatz'), sub: t(`team.${e.team === 1 ? 1 : 0}`), ms: 1300, rank: 2 };
    case 'item': return ['stim', 'wreck', 'oil'].includes(e.kind) ? { text: t(e.kind === 'oil' && me !== null && e.team !== me ? 'item.oilUs' : `item.${e.kind}`), ms: 1300, rank: 1, small: true } : null;
    case 'hot': return { text: t('msg.hot'), ms: 900, rank: 1, small: true };
    case 'ko': return { text: t('msg.ko'), sub: player?.name, ms: 1000, rank: 2, small: true };
    case 'shock': return { text: t('msg.shock'), ms: 700, rank: 1, small: true };
    case 'save': return { text: t('msg.save'), ms: 800, rank: 1, small: true };
    case 'start': return { text: t('msg.start'), ms: 600, rank: 0, small: true };
    default: return null;
  }
}

export function createUI(root, { teams, settings, on }) {
  const doc = root.ownerDocument, style = doc.createElement('style');
  style.textContent = CSS; doc.head.appendChild(style);
  const b = (act, key, cls = '') => `<button type="button" class="${cls}" data-act="${act}" data-t="${key}"></button>`;
  const seg = (act, list, key) => `<div class="seg" role="radiogroup" data-l="${key}">${list.map(([v, x]) => `<button type="button" role="radio" data-act="${act}" data-v="${v}" ${x.startsWith('level') ? `data-t="${x}"` : ''}>${x.startsWith('level') ? '' : x}</button>`).join('')}</div>`;
  const mode = (act, key, cls) => `<button type="button" class="${cls}" data-act="${act}"><span data-t="${key}"></span><small data-t="${key}Sub"></small></button>`;
  const wrap = doc.createElement('div');
  wrap.innerHTML = `
<div data-screen="hud" hidden><div class="volt l" data-kit="0"><i></i><b></b></div><div class="volt r" data-kit="1"><i></i><b></b></div>
  <div class="bar"><div class="tm" data-kit="0" data-t="short.0"></div><div class="n" data-r="s0">0</div><div class="ck" data-r="clock"></div><div class="n" data-r="s1">0</div><div class="tm" data-kit="1" data-t="short.1"></div></div>
  <button type="button" class="pause" data-act="pause" data-l="pause">❚❚</button><canvas class="radar" width="104" height="216"></canvas><div class="msg" hidden></div></div>
<div class="screen menu" data-screen="menu" hidden><h1 class="logo"><span data-t="title"></span><small data-t="sub"></small></h1>
  <div class="row modes">${mode('solo', 'menu.solo', 'go')}${mode('link', 'menu.link', '')}</div>
  <div class="row">${seg('level', [[0, 'level.0'], [1, 'level.1'], [2, 'level.2']], 'level')}${b('how', 'menu.how')}</div>
  <div class="corner"><button type="button" data-act="sound" data-l="sound"></button>${seg('language', [['de', 'DE'], ['en', 'EN']], 'language')}</div><small class="version">v${VERSION}</small></div>
<div class="screen over" data-screen="how" hidden><div class="card"><h2 data-t="menu.how"></h2><ul>${['move', 'pass', 'shoot', 'bump', 'hot', 'far', 'coil', 'pads', 'keys'].map((k) => `<li data-t="how.${k}"></li>`).join('')}</ul>${b('home', 'back', 'go')}</div></div>
<div class="screen over" data-screen="pause" hidden><div class="card"><h2 data-t="pause"></h2><div class="row">${b('resume', 'pause.go', 'go')}${b('home', 'menu')}<button type="button" data-act="sound" data-l="sound"></button></div></div></div>
<div class="screen over" data-screen="end" hidden><div class="card"><h2 data-r="title"></h2><div class="big" data-r="score"></div><div class="stats" data-r="stats"></div><div class="row">${b('again', 'again', 'go')}${b('home', 'menu')}</div></div></div>
<div class="screen over" data-screen="link" hidden><div class="card link"><div class="pic" data-r="pic"><video playsinline muted hidden></video><div data-r="qr"></div></div>
  <div class="side"><p data-r="text"></p><p class="warn" data-r="warn" role="alert"></p><div class="row" data-r="pick">${b('host', 'link.host', 'go')}${b('join', 'link.join', 'go')}</div>
  ${b('answer', 'link.next', 'go')}${b('copy', 'link.copy')}<input data-r="paste" autocomplete="off" autocapitalize="off" spellcheck="false" data-p="link.paste">${b('home', 'back')}</div></div></div>
<div class="turn" data-t="rotate"></div>`;
  while (wrap.firstChild) root.appendChild(wrap.firstChild);
  const $ = (q) => root.querySelector(q), all = (q) => root.querySelectorAll(q), ref = (n) => $(`[data-r="${n}"]`);
  const screens = Object.fromEntries([...all('[data-screen]')].map((n) => [n.dataset.screen, n]));
  const msg = $('.msg'), volt = all('.volt'), video = $('video');
  let shown = {}, timer = 0, rank = -1, linkText = null, last = null;
  const changed = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };

  for (const n of all('[data-kit]')) { const c = teams[n.dataset.kit].color; n.style.setProperty('--c', c); n.style.setProperty('--ink', inkOn(c)); }
  function texts() {
    doc.documentElement.lang = getLanguage();
    for (const n of all('[data-t]')) n.textContent = t(n.dataset.t);
    for (const n of all('[data-l]')) n.setAttribute('aria-label', t(n.dataset.l));
    for (const n of all('[data-p]')) { n.placeholder = t(n.dataset.p); n.setAttribute('aria-label', t(n.dataset.p)); }
    for (const n of all('[data-act=sound]')) { n.textContent = settings.sound ? '♪ ON' : '♪ OFF'; n.setAttribute('aria-pressed', String(settings.sound)); }
    for (const [act, v] of [['level', settings.level], ['language', getLanguage()]]) for (const n of all(`[data-act=${act}]`)) n.setAttribute('aria-checked', String(n.dataset.v === String(v)));
    shown = {};
  }
  function show(name) { for (const [k, n] of Object.entries(screens)) n.hidden = !(k === name || (k === 'hud' && name === 'pause')); if (name !== 'hud') msg.hidden = true; }

  root.addEventListener('click', (e) => {
    const n = e.target.closest('button[data-act]');
    if (!n) return;
    const { act, v } = n.dataset;
    if (act === 'level') settings.level = Number(v);
    if (act === 'language') { settings.language = v; setLanguage(v); }
    if (act === 'sound') settings.sound = !settings.sound;
    if (['level', 'language', 'sound'].includes(act)) { texts(); on.settings(); } else on[act]?.();
  });
  ref('paste').addEventListener('input', (e) => { const v = e.target.value.trim(); if (v.includes('~')) on.code(v); });

  // small map of the whole field. turned: team 1 plays upwards
  const radar = $('.radar'), g = radar.getContext('2d');
  function drawRadar(s, turned) {
    const w = radar.width, h = radar.height, k = (h - 8) / (FIELD.x * 2), at = (p) => { const u = turned ? -1 : 1; return [w / 2 + p.z * u * k, h / 2 - p.x * u * k]; };
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(8,6,20,.72)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8b5cff'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    for (const p of s.players) { if (p.ko) continue; const [x, y] = at(p), mine = s.controlled[p.team] === p.id; g.fillStyle = teams[p.team].color; g.globalAlpha = p.down > 0 ? 0.4 : 1; const q = mine ? 6 : 4; g.fillRect(x - q, y - q, q * 2, q * 2); } g.globalAlpha = 1;
    const [x, y] = at(s.ball); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }

  const api = {
    video, show, texts,
    // step: what the screen that connects two phones shows. qr = ready SVG from net/qr.js
    link({ text = 'link.intro', warn = '', qr = '', camera = false, pick = false, answer = false, copy = false, paste = false }) {
      linkText = null; show('link');
      ref('text').textContent = t(text); ref('warn').textContent = warn ? t(warn) : '';
      ref('qr').innerHTML = qr; ref('qr').hidden = !qr; video.hidden = !camera; ref('pic').hidden = !qr && !camera;
      ref('pick').hidden = !pick; $('[data-act=answer]').hidden = !answer; $('[data-act=copy]').hidden = !copy; $('[data-act=copy]').textContent = t('link.copy');
      ref('paste').hidden = !paste; ref('paste').value = '';
    },
    warn(key) { if (linkText !== key) { linkText = key; ref('warn').textContent = key ? t(key) : ''; } },
    copied() { $('[data-act=copy]').textContent = t('link.copied'); },
    update(s, turned) {
      drawRadar(s, turned);
      changed('s0', s.score[0], (v) => { ref('s0').textContent = v; }); changed('s1', s.score[1], (v) => { ref('s1').textContent = v; });
      changed('clock', s.golden ? '★' : clockText(s.clock), (v) => { ref('clock').textContent = v; }); changed('late', s.golden || s.clock <= 10, (v) => ref('clock').classList.toggle('late', v));
      volt.forEach((n, i) => {
        const hot = s.rabatz[i] > 0;
        changed(`f${i}`, Math.round((hot ? s.rabatz[i] / 7 : s.volt[i]) * 100), (v) => { n.firstChild.style.transform = `scaleX(${v / 100})`; });
        changed(`h${i}`, hot, (v) => { n.classList.toggle('on', v); n.lastChild.textContent = v ? t('msg.rabatz') : ''; });
      });
    },
    event(e, me) {
      const m = messageFor(e, me, teams);
      if (!m || (m.rank < rank && !msg.hidden)) return;
      clearTimeout(timer); rank = m.rank;
      msg.textContent = m.text; if (m.sub) { const q = doc.createElement('small'); q.textContent = m.sub; msg.appendChild(q); }
      msg.className = `msg ${m.small ? 'small' : ''}`; msg.hidden = false; void msg.offsetWidth; msg.classList.add('pop');
      timer = setTimeout(() => { msg.hidden = true; rank = -1; }, m.ms);
    },
    end(s, me) {
      last = s;
      const w = s.winner;
      ref('title').textContent = w === null ? t('end.draw') : me === null ? t('end.team', { team: t(`team.${w}`) }) : t(w === me ? 'end.win' : 'end.loss');
      ref('score').textContent = `${s.score[0]} : ${s.score[1]}`;
      ref('stats').replaceChildren(...['slams', 'kos', 'saves', 'coils'].flatMap((k) => [last.stats[0][k], t(`stat.${k}`), last.stats[1][k]]).map((v) => { const n = doc.createElement('span'); n.textContent = v; return n; }));
      show('end');
    },
  };
  texts();
  return api;
}
