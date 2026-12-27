// The end of a match: score, stars, and what the win has brought. Also the champion scene after Kanal X.
import { ARENA_IDS, arenaOf } from '../shared/arenas.js';
import { t } from '../shared/i18n.js';
import { MAX_STARS, stars } from '../shared/tour.js';
import { gearText } from './gear.js';
import { TINT, icon, picture } from './icons.js';
import { arenaName, starsLeft } from './tour.js';
import { button, starRow, text } from './tools.js';

export const END = `<div class="screen over" data-screen="end" hidden><div class="card end"><div class="roll">
  <h2 data-r="title"></h2><div class="big" data-r="score"></div>
  <div class="earned" data-r="earned">${starRow('large')}<p data-r="earnedText"></p></div><p class="calmly" data-r="helped" data-t="end.helped"></p>
  <ul class="loot" data-r="loot"></ul><div class="stats" data-r="stats"></div></div>
  <footer><button type="button" class="go main" data-act="next"><span data-r="nextText"></span>${icon('next')}</button>
  <div class="row">${button('again', 'again', '')}${button('tour', 'tour')}${button('change', 'change')}${button('home', 'menu')}</div></footer></div></div>`;
export const CHAMPION = `<div class="screen champion" data-screen="champion" hidden><h2 class="logo"><span data-t="champ.title"></span><small data-t="champ.sub"></small></h2>
  <div class="tally">${icon('star')}<b data-r="champStars"></b></div><p data-r="champMore"></p>${button('crowned', 'champ.go', 'go main')}</div>`;

export function createEnd(root, doc) {
  const $ = (q) => root.querySelector(q), ref = (n) => $(`[data-r="${n}"]`), again = $('.end [data-act=again]');
  const el = (tag, cls, value) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (value !== undefined) n.textContent = value; return n; };
  // sign: id of icons.js. arena: shows its picture
  function reward(kind, sign, name, line, arena) {
    const li = el('li', `fr${arena ? ' place-won' : ''}`), node = el('span', 'node'), who = el('span', 'who');
    if (arena) { li.style.setProperty('--a', TINT[arena]); li.insertAdjacentHTML('afterbegin', picture(arena)); }
    node.innerHTML = icon(sign); who.append(el('em', '', t(kind)), el('b', '', name), el('small', '', line)); li.append(node, who);
    return li;
  }
  return {
    render(s, me, result, teams) {
      const w = s.winner, won = me !== null && w === me, { news = null, tour = null, next = null } = result || {};
      const title = ref('title'); title.textContent = w === null ? t('end.draw') : me === null ? t('end.team', { team: t(`team.${teams[w].id}`) }) : t(won ? 'end.win' : 'end.loss');
      title.className = w !== null && me !== null && !won ? 'lost' : '';
      ref('score').replaceChildren(...[0, 1].map((i) => { const n = el('span', '', s.score[i]); n.style.color = teams[i].color; return n; }).flatMap((n, i) => (i ? [' : ', n] : [n])));
      ref('stats').replaceChildren(...['slams', 'kos', 'saves', 'coils'].flatMap((k) => [s.stats[0][k], t(`stat.${k}`), s.stats[1][k]]).map((v) => el('span', '', v)));

      const best = tour ? tour.best[ARENA_IDS.indexOf(result.arena)] || 0 : 0, more = news?.stars || 0, row = $('.earned .stars');
      ref('earned').hidden = !(won && tour); row.dataset.n = best; row.setAttribute('aria-label', t('tour.stars', { n: best, max: 3 }));
      [...row.children].forEach((n, i) => { n.classList.toggle('fly', i < best && i >= best - more); n.style.setProperty('--i', i - (best - more)); });
      if (tour) text(ref('earnedText'), !more && best < 3 ? t('end.best') : `${stars(tour)}/${MAX_STARS} ★ · ${starsLeft(stars(tour))}`);
      ref('helped').hidden = !(result?.helped && !won);
      const list = news ? [
        ...news.items.map((k) => reward('end.item', k, t(`power.${k}`), t(`does.${k}`))), ...news.gear.map((k) => reward('end.gear', k, t(`gear.${k}`), gearText('up', k))),
        ...(news.look ? [reward('end.look', 'black', t('look.black'), t('look.blackUp'))] : []),
        ...news.arenas.map((k) => reward('end.open', arenaOf(k).danger || 'walls', arenaName(k), t(`rule.${k}`), k)),
      ] : [];
      list.forEach((n, i) => n.style.setProperty('--i', i + more)); ref('loot').replaceChildren(...list); ref('loot').hidden = !list.length;
      const go = $('[data-act=next]'); go.hidden = !next; if (next) text(ref('nextText'), t('end.next', { arena: arenaName(next) }));
      again.className = next ? '' : 'go'; $('.end [data-act=tour]').hidden = !result; $('.end [data-act=change]').hidden = !!result; $('.end .roll').scrollTop = 0;
    },
    champion({ stars: n = 0 } = {}) { text(ref('champStars'), `${n}/${MAX_STARS}`); text(ref('champMore'), n < MAX_STARS ? t('champ.more', { n: MAX_STARS - n }) : t('champ.all')); },
  };
}
