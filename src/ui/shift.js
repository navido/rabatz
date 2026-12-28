// "Last shift": choice of a card, what stands on the screen during a level, and the end that shows where the crew was too weak.
import { CARDS, LEVELS, WEAPONS } from '../shared/shift.js';
import { t } from '../shared/i18n.js';
import { icon } from './icons.js';
import { button, text } from './tools.js';

const tile = (id) => `<button type="button" role="radio" class="fr deck" data-act="card" data-v="${id || ''}"><span class="node">${icon(id || 'arm')}</span><span class="who"><b data-t="shift.card.${id || 'none'}"></b><small data-t="shift.does.${id || 'none'}"></small></span></button>`;
const street = (l, i) => `<button type="button" role="radio" class="fr street" data-act="street" data-v="${i}"><b data-t="shift.level.${l.id}"></b>${icon('check')}</button>`;
export const SHIFT = `<div data-screen="shifthud" hidden><div class="shifttop"><div class="gun"><b data-r="shiftGun"></b><span>${WEAPONS.map(() => '<i></i>').join('')}</span></div><div class="way"><i data-r="shiftWay"></i>${icon('black')}</div></div><button type="button" class="pause" data-act="shiftpause" data-l="pause">${icon('pause')}</button></div>
<div class="screen over" data-screen="shift" hidden><div class="card how shift"><h2 data-t="menu.shift"></h2><div class="streets" role="radiogroup" data-l="shift.levels">${LEVELS.map(street).join('')}</div>
  <div class="roll"><p class="about" data-r="shiftAbout"></p><ul><li data-t="shift.how1"></li><li data-t="shift.how2"></li><li data-t="shift.how3"></li></ul><div class="cards" role="radiogroup" data-l="shift.cards">${[null, ...CARDS].map(tile).join('')}</div></div>
  ${button('shiftgo', 'shift.go', 'go main')}${button('home', 'menu')}</div></div>
<div class="screen over" data-screen="shiftend" hidden><div class="card shift"><h2 data-r="shiftTitle"></h2><p data-r="shiftText"></p><ol class="path" data-r="shiftPath"></ol>
  ${button('shiftnext', 'shift.next', 'go main')}${button('shiftgo', 'shift.again', 'main')}<div class="row">${button('shift', 'shift.other')}${button('home', 'menu')}</div></div></div>`;

const plain = (n) => String(Math.round(n));
// '+15', '−20', '×2' or the word for a faster weapon
export const gateName = (g) => (g.kind === 'add' ? `${g.n < 0 ? '−' : '+'}${Math.abs(g.n)}` : g.kind === 'times' ? `×${g.n}` : t(g.kind === 'power' ? 'shift.power' : 'shift.tempo')) + (g.half ? ' ½' : '');

export function createShiftUI(root, doc) {
  const ref = (n) => root.querySelector(`[data-r="${n}"]`), el = (tag, cls, value) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (value !== undefined) n.textContent = value; return n; };
  const steps = [...root.querySelectorAll('.gun i')], way = root.querySelector('.way');
  let last = null, picked = 0;
  function end({ state: s, plan, spot, next }) {
    const go = root.querySelector('[data-act=shiftnext]'); go.hidden = !next; root.querySelector('[data-screen=shiftend] [data-act=shiftgo]').classList.toggle('go', !next);
    const won = s.phase === 'won', title = ref('shiftTitle'); text(title, t(won ? 'shift.won' : 'shift.lost')); title.className = won ? '' : 'lost';
    text(ref('shiftText'), won ? t('shift.wonText', { n: s.n }) : s.boss ? t('shift.boss', { n: Math.max(1, Math.round(s.left * 100)) }) : t('shift.early'));
    const pairs = plan.script.filter((e) => e.gates);
    ref('shiftPath').replaceChildren(...s.log.map((g, i) => {
      const li = el('li', !won && i === spot ? 'weak' : ''), names = el('span', 'took'), bar = el('span', 'force'), fill = el('i');
      names.append(el('b', '', gateName(g)), el('small', '', t('shift.not', { gate: gateName(pairs[i].gates[1 - g.side]) })));
      fill.style.width = `${Math.min(100, g.force / plan.need[i] * 80).toFixed(0)}%`; bar.append(fill, el('em', '', plain(g.force))); li.append(names, bar);
      if (!won && i === spot) li.append(el('strong', '', t('shift.weak')));
      return li;
    }));
  }
  return {
    pick({ card, level, done }) {
      picked = level; text(ref('shiftAbout'), t(`shift.about.${LEVELS[level].id}`)); for (const n of root.querySelectorAll('.street')) { const i = Number(n.dataset.v); n.setAttribute('aria-checked', String(i === level)); n.classList.toggle('done', done[i]); }
      for (const n of root.querySelectorAll('[data-act=card]')) n.setAttribute('aria-checked', String((n.dataset.v || null) === card)); },
    update(s, plan) {
      text(ref('shiftGun'), t(`shift.w.${WEAPONS[s.tempo].id}`)); steps.forEach((n, i) => n.classList.toggle('on', i <= s.tempo));
      const b = s.boss; way.classList.toggle('boss', !!b); ref('shiftWay').style.transform = `scaleX(${(b ? Math.max(0, b.hp / b.max) : Math.min(1, s.t / plan.script[plan.script.length - 1].t)).toFixed(3)})`;
    },
    end(o) { last = o; end(o); },
    again() { text(ref('shiftAbout'), t(`shift.about.${LEVELS[picked].id}`)); if (last) end(last); }, // after a change of the language
  };
}
