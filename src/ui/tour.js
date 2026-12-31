// The tour: a map of the city with five arenas, and a card for the chosen one. The 3D map behind it is the view (view/city.js).
import { ARENAS, ARENA_IDS, TINT, arenaOf } from '../shared/arenas.js';
import { t } from '../shared/i18n.js';
import { MAX_STARS, STAR_PRIZES, isHelped, isOpen, stars } from '../shared/tour.js';
import { dangerIcon, icon, picture } from './icons.js';
import { LEVELS, draw, iconButton, starRow, text } from './tools.js';

export const prizeIcon = (p) => (p.look ? 'black' : p.gear);
export const prizeKey = (p) => (p.look ? 'look.black' : `gear.${p.gear}`);
// "2 more for Bull", or that nothing is left
export function starsLeft(n) { const p = STAR_PRIZES.find((q) => n < q.stars); return p ? t('tour.left', { n: `${p.stars - n} ★`, prize: t(prizeKey(p)) }) : t('tour.all'); }
// Which arena comes next: the first one that is not won, later the first one where this level still brings a star.
export function nextArena(tour, level) {
  const open = tour.best.findIndex((n) => !n), more = tour.best.findIndex((n) => n < level + 1);
  return ARENA_IDS[open >= 0 ? open : more >= 0 ? more : ARENA_IDS.length - 1];
}

const spot = (a) => `<button type="button" class="spot" role="radio" data-act="spot" data-v="${a.id}" style="--a:${TINT[a.id]}"><span class="node">${icon(dangerIcon(a.danger))}</span>${starRow()}<span class="shut">${icon('lock')}</span></button>`;
export const TOUR = `<div class="screen tour" data-screen="tour" hidden>
  <header>${iconButton('home', 'back', 'back')}<h2 data-t="tour"></h2><span class="tally">${icon('star')}<b data-r="tourStars"></b></span></header>
  <div class="prizes"><p data-r="tourLeft"></p><div class="track" aria-hidden="true"><i></i>${STAR_PRIZES.map((p) => `<span style="left:${p.stars / MAX_STARS * 100}%">${icon(prizeIcon(p))}<b>${p.stars}</b></span>`).join('')}</div></div>
  <div class="sight"></div>
  <div class="spots" role="radiogroup" data-l="tour.map">${ARENAS.map(spot).join('')}</div>
  <section class="site fr"><span class="art"></span>
    <div class="line"><span class="node" data-r="siteSign"></span><span class="who"><b data-r="siteName"></b><small data-r="siteCrew"></small></span>${starRow()}</div>
    <p data-r="siteRule"></p>
    <div class="deal"><div class="loot2"><em data-t="tour.first"></em><span data-r="sitePower"></span><span data-r="sitePrize"></span></div><button type="button" class="go" data-act="arena"><i data-t="tour.go"></i>${icon('next')}</button></div></section>
  <footer>${LEVELS}</footer></div>`;

export function createTour(root) {
  const $ = (q) => root.querySelector(q), ref = (n) => $(`[data-r=${n}]`), site = $('.site'), spots = Object.fromEntries([...root.querySelectorAll('.spot')].map((b) => [b.dataset.v, b]));
  const marks = [...root.querySelectorAll('.track span')], go = $('.site .go');
  const rate = (node, n) => { node.dataset.n = n; node.setAttribute('aria-label', t('tour.stars', { n, max: 3 })); };
  let shown = '';
  return {
    // chosen: the arena on the card. A closed one can be looked at too, but not played.
    render({ tour, chosen }) {
      const n = stars(tour), i = ARENA_IDS.indexOf(chosen), a = arenaOf(chosen), open = isOpen(tour, a.id), won = tour.best[i];
      text(ref('tourStars'), `${n}/${MAX_STARS}`); text(ref('tourLeft'), starsLeft(n));
      $('.track i').style.transform = `scaleX(${n / MAX_STARS})`;
      marks.forEach((m, k) => { m.classList.toggle('got', n >= STAR_PRIZES[k].stars); });
      ARENAS.forEach(({ id }, k) => {
        const b = spots[id], free = isOpen(tour, id), best = tour.best[k]; b.className = `spot ${!free ? 'closed' : best ? 'won' : 'open'}`;
        b.setAttribute('aria-checked', String(id === chosen)); b.setAttribute('aria-label', `${arenaName(id)}, ${free ? t('tour.stars', { n: best, max: 3 }) : t('tour.closed', { arena: arenaName(ARENA_IDS[k - 1]) })}`); b.querySelector('.stars').dataset.n = best;
      });
      site.style.setProperty('--a', TINT[a.id]); site.classList.toggle('closed', !open); site.classList.toggle('won', won > 0);
      text(ref('siteName'), arenaName(a.id)); text(ref('siteCrew'), t(`team.${a.crew}`) + (isHelped(tour, a.id) ? ` · ${t('tour.weak')}` : ''));
      text(ref('siteRule'), open ? t(`rule.${a.id}`) : t('tour.closed', { arena: arenaName(ARENA_IDS[i - 1]) }));
      draw(ref('siteSign'), open ? dangerIcon(a.danger) : 'lock'); rate(site.querySelector('.stars'), won);
      for (const [r, id, key] of [['sitePower', a.power, 'power'], ['sitePrize', a.prize, 'gear']]) { const s = ref(r); if (s.dataset.id !== id) { s.dataset.id = id; s.innerHTML = `${icon(id)}<i></i>`; } text(s.lastChild, t(`${key}.${id}`)); }
      go.dataset.v = a.id; go.disabled = !open;
      if (shown !== a.id) { shown = a.id; $('.site .art').innerHTML = picture(a.id); site.classList.remove('turn'); void site.offsetWidth; site.classList.add('turn'); }
    },
    // The part of the screen that is free for the map, in CSS pixels
    get sight() { const r = $('.sight').getBoundingClientRect(); return { left: r.left + 6, right: r.right - 6, top: r.top + 4, bottom: r.bottom - 10 }; },
    // Where the markers stand: view.spots. Only touches the page when one has moved
    move(list) { for (const { id, x, y } of list) { const b = spots[id], to = `translate(${Math.round(x)}px,${Math.round(y)}px)`; if (b.dataset.to !== to) { b.dataset.to = to; b.style.transform = to; } } },
  };
}
export const arenaName = (id) => t(`arena.${arenaOf(id).id}`);
