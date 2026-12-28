// The texts over the flight before a match: first the arena, then both crews. A tap anywhere starts the match.
import { arenaOf } from '../shared/arenas.js';
import { t } from '../shared/i18n.js';
import { introStage } from '../shared/intro.js';
import { TINT, dangerIcon, icon } from './icons.js';
import { draw, text } from './tools.js';

export const FLIGHT = `<div class="screen flight" data-screen="flight" hidden><div class="band" hidden></div>
  <div class="plate" data-card="place"><span class="node" data-r="flySign"></span><b data-r="flyName"></b><small data-r="flyRule"></small></div>
  <div class="plate versus" data-card="crews" hidden><b data-kit="0" data-r="fly0"></b><i data-t="fly.versus"></i><b data-kit="1" data-r="fly1"></b></div>
  <button type="button" class="land" data-act="land" data-l="fly.skip"><span><i data-t="fly.skip"></i>${icon('next')}</span></button></div>`;

export function createFlight(root) {
  const $ = (q) => root.querySelector(q), node = $('[data-screen=flight]'), band = node.querySelector('.band'), cards = [...node.querySelectorAll('[data-card]')];
  return {
    open(arena, pair) {
      node.style.setProperty('--a', TINT[arena]); draw($('[data-r=flySign]'), dangerIcon(arenaOf(arena).danger)); text($('[data-r=flyName]'), t(`arena.${arena}`)); text($('[data-r=flyRule]'), t(`rule.${arena}`));
      pair.forEach((q, i) => text($(`[data-r=fly${i}]`), t(`team.${q.id}`))); this.update(0);
    },
    update(time) {
      const { card, wipe } = introStage(time);
      for (const n of cards) if (n.hidden !== (n.dataset.card !== card)) n.hidden = n.dataset.card !== card;
      band.hidden = wipe === null; if (wipe !== null) band.style.transform = `translateX(${(wipe * -160).toFixed(1)}%) skewX(-14deg)`;
    },
  };
}
