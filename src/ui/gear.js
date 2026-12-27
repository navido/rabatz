// The gear screen. It covers the lower part only: above it the view shows a clone in this gear.
// Every tile exists all the time and only changes its state, so nothing flickers and the scroll position stays.
import { ARENAS, arenaOf } from '../shared/arenas.js';
import { GEAR, PIECES, SLOTS, cleanGear } from '../shared/gear.js';
import { t } from '../shared/i18n.js';
import { STAR_PRIZES } from '../shared/tour.js';
import { TINT, dangerIcon, icon } from './icons.js';
import { arenaName } from './tour.js';
import { draw, iconButton, text } from './tools.js';

// The piece that helps against the rule or the crew of an arena
const TIP = { kuehl: 'kralle', linie: 'sprinter', schmelze: 'isolator', kanal: 'schiene' };
const nameOf = (id) => t(id ? `gear.${id}` : 'gear.none');
// Benefit (up) or drawback (down) with the real numbers: a factor of 1.4 or 0.6 is written as 40 %
const percent = (id) => Object.fromEntries(Object.entries(GEAR[id]).map(([k, v]) => [k, k === 'spikes' ? v : Math.round(Math.abs(v - 1) * 100)]));
export const gearText = (way, id) => t(`${way}.${id}`, percent(id));
// How a closed piece can be won
export function wayTo(id) {
  const a = ARENAS.find((q) => q.prize === id), p = STAR_PRIZES.find((q) => q.gear === id);
  return a ? t('wear.win', { arena: arenaName(a.id) }) : p ? t('wear.stars', { n: p.stars }) : '';
}
const wayShort = (id) => { const p = STAR_PRIZES.find((q) => q.gear === id); return p ? `${p.stars} ★` : arenaName(ARENAS.find((q) => q.prize === id)?.id); };

const tile = (slot, id) => `<button type="button" class="tile fr" role="radio" data-act="wear" data-slot="${slot}" data-v="${id}">${icon(id || slot)}<span class="name"></span><span class="way"></span><span class="tag"></span></button>`;
export const GEAR_SCREEN = `<div class="screen wear" data-screen="gear" hidden><div class="locker">
  <header><span class="node" data-r="gearDanger"></span><div class="who"><h2 data-r="gearArena"></h2><p data-r="gearRule"></p></div>
    <div class="foe" data-r="foe"><em data-t="wear.foe"></em><b data-r="foeName"></b><span data-r="foeGear"></span></div>
    <div class="foe" data-r="mate" aria-live="polite"><em data-t="wear.other"></em><b data-r="mateReady"></b><span class="set">${SLOTS.map((s) => `<i data-mate="${s}">${icon(s)}</i>`).join('')}</span></div></header>
  <div class="places" role="radiogroup" data-l="wear.place">${ARENAS.map((a) => `<button type="button" role="radio" class="place" style="--a:${TINT[a.id]}" data-act="place" data-v="${a.id}" data-l="arena.${a.id}">${icon(dangerIcon(a.danger))}</button>`).join('')}</div>
  <div class="roll slots">${SLOTS.map((s) => `<div class="slot" role="radiogroup" data-l="slot.${s}"><h3 data-t="slot.${s}"></h3><div>${['', ...PIECES.filter((p) => GEAR[p].slot === s)].map((p) => tile(s, p)).join('')}</div></div>`).join('')}</div>
  <div class="tell" aria-live="polite"><p><b data-r="tellName"></b> <span data-r="tellWay"></span></p><p class="plus">${icon('up')}<span data-r="tellUp"></span></p><p class="minus">${icon('down')}<span data-r="tellDown"></span></p></div>
  <footer>${iconButton('tour', 'back', 'back', 'leave')}<button type="button" class="icon" role="switch" data-act="look" data-l="look.black">${icon('black')}</button>
    <button type="button" class="go main" data-act="fight" data-t="wear.fight"></button><button type="button" class="go main" data-act="ready"><span class="ok">${icon('check')}</span><span data-r="readyText"></span></button></footer></div></div>`;

export function createGear(root, on) {
  const $ = (q) => root.querySelector(q), ref = (n) => $(`[data-r="${n}"]`), box = $('.wear'), leave = $('.wear .leave');
  const tiles = [...root.querySelectorAll('.tile')], places = [...root.querySelectorAll('.place')], slots = $('.slots');
  const seen = new Set();
  let o = null, gear = cleanGear(null), look = false, focus = ''; // focus = the piece the text is about

  function render() {
    const arena = arenaOf(o.arena), { lobby } = o, has = o.unlocked, tip = TIP[arena.id];
    box.style.setProperty('--a', TINT[arena.id]); box.classList.toggle('lobby', !!lobby);
    draw(ref('gearDanger'), dangerIcon(arena.danger)); text(ref('gearArena'), arenaName(arena.id)); text(ref('gearRule'), t(`rule.${arena.id}`));
    ref('foe').hidden = !!lobby; ref('mate').hidden = !lobby; $('.places').hidden = !lobby?.host;
    if (!lobby) {
      const piece = SLOTS.map((s) => arena.gear[s]).find(Boolean) || null;
      text(ref('foeName'), t(`team.${arena.crew}`)); ref('foeGear').hidden = !piece;
      if (piece) { ref('foeGear').innerHTML = icon(piece); ref('foeGear').append(nameOf(piece)); }
    } else {
      const other = cleanGear(lobby.other?.gear);
      for (const n of root.querySelectorAll('[data-mate]')) { const s = n.dataset.mate; draw(n, other[s] || s); n.classList.toggle('has', !!other[s]); n.title = nameOf(other[s]); }
      text(ref('mateReady'), t(lobby.other?.ready ? 'wear.ready' : 'wear.picks')); ref('mate').classList.toggle('set-go', !!lobby.other?.ready);
      for (const n of places) { const v = n.dataset.v; n.disabled = !(lobby.arenas || []).includes(v); n.setAttribute('aria-checked', String(v === arena.id)); }
    }
    for (const n of tiles) {
      const { slot, v } = n.dataset, open = !v || has.gear.includes(v), worn = (gear[slot] || '') === v;
      n.setAttribute('aria-checked', String(worn)); n.setAttribute('aria-disabled', String(!open)); n.classList.toggle('shut', !open); n.classList.toggle('look-at', v !== '' && v === focus);
      const [, name, way, tag] = n.children, fresh = open && (o.fresh || []).includes(v) && !seen.has(v);
      text(name, nameOf(v)); text(way, open ? '' : wayShort(v));
      text(tag, fresh ? t('wear.new') : open && v && v === tip && !worn ? t('wear.tip') : ''); tag.className = `tag ${fresh ? 'new' : ''}`;
    }
    const open = !focus || has.gear.includes(focus);
    text(ref('tellName'), nameOf(focus)); text(ref('tellWay'), open ? '' : wayTo(focus));
    text(ref('tellUp'), focus ? gearText('up', focus) : t('gear.noneUp')); text(ref('tellDown'), focus ? gearText('down', focus) : ''); $('.tell').classList.toggle('plain', !focus);
    leave.dataset.act = lobby ? 'home' : 'tour';
    const l = $('[data-act=look]'); l.hidden = !has.look; l.setAttribute('aria-checked', String(look));
    $('[data-act=fight]').hidden = !!lobby; const r = $('[data-act=ready]'); r.hidden = !lobby; r.setAttribute('aria-pressed', String(!!lobby?.ready));
    text(ref('readyText'), t(lobby?.ready && !lobby.other?.ready ? 'wear.wait' : 'wear.ready'));
  }
  return {
    get inLobby() { return !!o?.lobby; },
    render(next, first) {
      o = next; const was = o.unlocked.gear; gear = cleanGear(o.gear, was); look = !!o.look && o.unlocked.look;
      if (first) {
        const fresh = (o.fresh || []).find((p) => was.includes(p) && !seen.has(p)), tip = TIP[o.arena];
        focus = fresh || (was.includes(tip) ? tip : '') || SLOTS.map((s) => gear[s]).find(Boolean) || ''; slots.scrollTop = 0;
      }
      render();
    },
    // true = this tap belonged to the gear screen
    tap(act, n) {
      if (act === 'wear') {
        const { slot, v } = n.dataset; focus = v; seen.add(v);
        if (n.getAttribute('aria-disabled') !== 'true') { gear = { ...gear, [slot]: v || null }; render(); on.wear?.({ gear: { ...gear }, look }); } else render();
      } else if (act === 'look') { look = !look; render(); on.wear?.({ gear: { ...gear }, look }); } else if (act === 'ready') on.ready?.(!o.lobby?.ready); else return false;
      return true;
    },
    again() { if (o) render(); },
  };
}
