// What stands on the screen during a match: score, bars, running power-ups, the danger and the small map.
import { ICE, TRAIN, VENT, VENTS } from '../shared/arenas.js';
import { FIELD } from '../shared/constants.js';
import { t } from '../shared/i18n.js';
import { icon } from './icons.js';

export const clockText = (s) => { const n = Math.ceil(Math.max(0, s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// key in the state, seconds at the start, sign, bad = this crew suffers from it
const TIMERS = [['stim', 7, 'stim'], ['magnet', 5, 'magnet'], ['over', 7, 'over'], ['oil', 7, 'oil', true], ['jam', 5, 'jam', true]];
// The circle has a length of 100, so the dash is the time that is left in percent.
const ring = (sign, cls = '') => `<div class="tick ${cls}" hidden><svg viewBox="0 0 36 36" aria-hidden="true"><circle class="bed" cx="18" cy="18" r="15.915"/><circle class="left" cx="18" cy="18" r="15.915" stroke-dasharray="100 100"/></svg>${icon(sign)}</div>`;
const set = (side) => `<div class="fx ${side}" data-kit="${side === 'l' ? 0 : 1}">${TIMERS.map(([, , sign, bad]) => ring(sign, bad ? 'bad' : '')).join('')}</div>`;
const DANGERS = ['ice', 'train', 'vents'];
const badge = (name) => `<div class="alarm ${name}" hidden>${DANGERS.map((k) => `<span data-kind="${k}" hidden>${icon(k)}</span>`).join('')}<em></em><b></b></div>`;

export const HUD = `<div data-screen="hud" hidden><div class="volt l" data-kit="0"><i></i><b></b></div><div class="volt r" data-kit="1"><i></i><b></b></div>
  <div class="bar"><div class="tm" data-kit="0" data-short="0"></div><div class="n" data-r="s0">0</div><div class="ck" data-r="clock"></div><div class="n" data-r="s1">0</div><div class="tm" data-kit="1" data-short="1"></div></div>
  ${set('l')}${set('r')}<div class="fx c">${ring('wreck')}</div><div class="alarms">${badge('now')}${badge('soon')}</div>
  <button type="button" class="pause" data-act="pause" data-l="pause">${icon('pause')}</button><canvas class="radar" width="104" height="216"></canvas><div class="msg" hidden></div></div>`;

// What the badges say. now: the rule that holds, soon: the next one on Kanal X. Pure, so it can be tested.
export function alarms(d) {
  if (!d) return { now: null, soon: null };
  const kind = DANGERS.includes(d.kind) ? d.kind : null, hot = kind && (d.phase === 'warn' || (d.phase === 'on' && kind !== 'ice')), show = d.show > 0;
  return {
    now: hot ? { kind, level: d.phase, left: d.phase === 'warn' ? Math.max(1, Math.ceil(d.t)) : null } : kind && show ? { kind, level: 'quiet', left: null } : null,
    soon: show && DANGERS.includes(d.next) ? { kind: d.next, level: 'warn', left: Math.max(1, Math.ceil(d.show)) } : null,
  };
}

export function createHud(root) {
  const $ = (q) => root.querySelector(q), ref = (n) => $(`[data-r="${n}"]`), volt = [...root.querySelectorAll('.volt')];
  const ticks = ['l', 'r'].map((q) => [...$(`.fx.${q}`).children]), wreck = $('.fx.c').firstChild, badges = { now: $('.alarm.now'), soon: $('.alarm.soon') };
  const radar = $('.radar'), g = radar.getContext('2d');
  let shown = {}, teams = null;
  const changed = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };

  // ---- small map of the whole field. turned: team 1 plays upwards ----
  const W = radar.width, H = radar.height, K = (H - 8) / (FIELD.x * 2);
  let u = 1;
  const px = (z) => W / 2 + z * u * K, py = (x) => H / 2 - x * u * K;
  function drawRule(kind, d, alpha) { // alpha < 1: only announced
    const warn = d.phase === 'warn' && alpha === 1, on = d.phase === 'on' && alpha === 1;
    g.globalAlpha = alpha;
    if (kind === 'ice') { g.fillStyle = 'rgba(127,224,255,.5)'; g.strokeStyle = '#c9f4ff'; g.lineWidth = 2; for (const q of ICE) { g.beginPath(); g.ellipse(px(q.z), py(q.x), q.rz * K, q.rx * K, 0, 0, 7); g.fill(); g.stroke(); } }
    if (kind === 'train') {
      const h = TRAIN.half * 2 * K; g.fillStyle = warn || on ? '#ffc53a' : 'rgba(255,197,58,.28)'; g.fillRect(3, H / 2 - h / 2, W - 6, h);
      if (warn) { g.fillStyle = '#1a1408'; for (let i = 0; i < 5; i++) g.fillRect(12 + i * 18, H / 2 - h / 2, 8, h); }
      if (on) { const a = px(d.pos), b = px(d.pos - d.dir * TRAIN.length); g.fillStyle = '#ff2e2e'; g.fillRect(Math.min(a, b), H / 2 - h / 2 - 2, Math.abs(a - b), h + 4); }
    }
    if (kind === 'vents') VENTS.forEach((q, i) => {
      const hot = alpha === 1 && d.mask >> i & 1; g.beginPath(); g.arc(px(q.z), py(q.x), VENT.r * K * (hot ? 1.35 : 0.8), 0, 7);
      if (hot) { g.fillStyle = on ? '#fff0b0' : '#ff7a33'; g.fill(); } else { g.strokeStyle = '#ff7a33'; g.lineWidth = 2; g.stroke(); }
    });
    g.globalAlpha = 1;
  }
  function drawRadar(s, turned) {
    u = turned ? -1 : 1;
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(8,6,20,.72)'; g.fillRect(0, 0, W, H);
    const d = s.danger;
    if (d) { drawRule(d.kind, d, 1); if (d.show > 0 && d.next) drawRule(d.next, d, 0.45); }
    g.strokeStyle = '#8b5cff'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    for (const p of s.players) { if (p.ko) continue; const x = px(p.z), y = py(p.x), q = s.controlled[p.team] === p.id ? 6 : 4; g.fillStyle = teams[p.team].color; g.globalAlpha = p.down > 0 ? 0.4 : 1; g.fillRect(x - q, y - q, q * 2, q * 2); } g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(px(s.ball.z), py(s.ball.x), 6, 0, 7); g.fill();
  }

  function tick(n, key, left, of) { // left in seconds, 0 = off
    const v = left > 0 ? Math.max(1, Math.round(Math.min(1, left / of) * 50) * 2) : 0; // steps of 2 %
    changed(key, v, () => { n.hidden = !v; if (v) { n.querySelector('.left').setAttribute('stroke-dasharray', `${v} 100`); n.classList.toggle('last', left < 1.5); } });
  }
  function sign(name, a) {
    const n = badges[name];
    changed(`${name}k`, a ? `${a.kind} ${a.level}` : '', () => {
      n.hidden = !a; if (!a) return;
      n.className = `alarm ${name} ${a.level}`; for (const q of n.querySelectorAll('[data-kind]')) q.hidden = q.dataset.kind !== a.kind;
      n.querySelector('em').textContent = t(`danger.${a.kind}`);
    });
    changed(`${name}t`, a?.left ?? '', (v) => { n.lastChild.textContent = v; n.lastChild.hidden = v === ''; });
  }
  return {
    setTeams(pair) { teams = pair; shown = {}; }, reset() { shown = {}; },
    update(s, turned) {
      drawRadar(s, turned);
      changed('s0', s.score[0], (v) => { ref('s0').textContent = v; }); changed('s1', s.score[1], (v) => { ref('s1').textContent = v; });
      changed('clock', s.golden ? '★' : clockText(s.clock), (v) => { ref('clock').textContent = v; }); changed('late', s.golden || s.clock <= 10, (v) => ref('clock').classList.toggle('late', v));
      volt.forEach((n, i) => {
        const hot = s.rabatz[i] > 0;
        changed(`f${i}`, Math.round((hot ? s.rabatz[i] / 7 : s.volt[i]) * 100), (v) => { n.firstChild.style.transform = `scaleX(${v / 100})`; });
        changed(`h${i}`, hot, (v) => { n.classList.toggle('on', v); n.lastChild.textContent = v ? t('msg.rabatz') : ''; });
        TIMERS.forEach(([k, of], j) => tick(ticks[i][j], `${k}${i}`, s[k]?.[i] || 0, of));
      });
      tick(wreck, 'wreck', s.wreck || 0, 7);
      const a = alarms(s.danger); sign('now', a.now); sign('soon', a.soon);
    },
  };
}
