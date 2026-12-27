// The tour: five arenas as a route from the bottom to the top. The arena to play next is the big card, one tap goes on.
import { ARENAS, ARENA_IDS, arenaOf } from '../shared/arenas.js';
import { t } from '../shared/i18n.js';
import { MAX_STARS, STAR_PRIZES, isHelped, isOpen, stars } from '../shared/tour.js';
import { TINT, dangerIcon, icon, picture } from './icons.js';
import { LEVELS, iconButton, starRow, text } from './tools.js';

export const prizeIcon = (p) => (p.look ? 'black' : p.gear);
export const prizeKey = (p) => (p.look ? 'look.black' : `gear.${p.gear}`);
// "2 more for Bull", or that nothing is left
export function starsLeft(n) { const p = STAR_PRIZES.find((q) => n < q.stars); return p ? t('tour.left', { n: `${p.stars - n} ★`, prize: t(prizeKey(p)) }) : t('tour.all'); }
// Which arena comes next: the first one that is not won, later the first one where this level still brings a star.
export function nextArena(tour, level) {
  const open = tour.best.findIndex((n) => !n), more = tour.best.findIndex((n) => n < level + 1);
  return ARENA_IDS[open >= 0 ? open : more >= 0 ? more : ARENA_IDS.length - 1];
}

const stop = (a, i) => `<li data-stop="${a.id}" style="--a:${TINT[a.id]};--i:${i}"><button type="button" class="stop fr" data-act="arena" data-v="${a.id}">${picture(a.id)}
  <span class="node">${icon(dangerIcon(a.danger))}</span>
  <span class="who"><b data-t="arena.${a.id}"></b><small></small></span>
  <span class="tease"><em data-t="tour.first"></em><span>${icon(a.power)}<i data-t="power.${a.power}"></i></span><span>${icon(a.prize)}<i data-t="gear.${a.prize}"></i></span></span>
  ${starRow()}<span class="shut">${icon('lock')}</span><span class="call"><i data-t="tour.go"></i>${icon('next')}</span></button></li>`;

export const TOUR = `<div class="screen deck tour" data-screen="tour" hidden>
  <header>${iconButton('home', 'back', 'back')}<h2 data-t="tour"></h2><span class="tally">${icon('star')}<b data-r="tourStars"></b></span></header>
  <div class="prizes"><p data-r="tourLeft"></p><div class="track" aria-hidden="true"><i></i>${STAR_PRIZES.map((p) => `<span style="left:${p.stars / MAX_STARS * 100}%">${icon(prizeIcon(p))}<b>${p.stars}</b></span>`).join('')}</div></div>
  <div class="roll"><ol class="route">${ARENAS.map(stop).join('')}</ol></div>
  <footer>${LEVELS}</footer></div>`;

export function createTour(root) {
  const $ = (q) => root.querySelector(q), stops = [...root.querySelectorAll('[data-stop]')], roll = $('.tour .roll');
  const marks = [...root.querySelectorAll('.track span')];
  return {
    render({ tour, level }, first) {
      const n = stars(tour), next = nextArena(tour, level);
      text($('[data-r=tourStars]'), `${n}/${MAX_STARS}`); text($('[data-r=tourLeft]'), starsLeft(n));
      $('.track i').style.transform = `scaleX(${n / MAX_STARS})`;
      marks.forEach((m, i) => { m.classList.toggle('got', n >= STAR_PRIZES[i].stars); });
      let big = null;
      stops.forEach((li, i) => {
        const { id, crew } = ARENAS[i], open = isOpen(tour, id), won = tour.best[i], b = li.firstChild, row = b.querySelector('.stars');
        li.className = `${!open ? 'closed' : won ? 'won' : 'open'}${id === next ? ' next' : ''}`; if (id === next) big = li;
        b.disabled = !open; if (id === next) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        text(b.querySelector('small'), !open ? t('tour.closed', { arena: t(`arena.${ARENA_IDS[i - 1]}`) }) : t(`team.${crew}`) + (isHelped(tour, id) ? ` · ${t('tour.weak')}` : ''));
        row.dataset.n = won; row.setAttribute('aria-label', t('tour.stars', { n: won, max: 3 }));
      });
      if (first && big) roll.scrollTop = big.offsetTop - (roll.clientHeight - big.offsetHeight) / 2;
    },
  };
}
export const arenaName = (id) => t(`arena.${arenaOf(id).id}`);
