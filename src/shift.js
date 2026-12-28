// Runs "last shift": connects its sim with view, ui, input and audio. main.js decides when it is on.
import { STEP } from './shared/constants.js';
import { cleanCard } from './shared/shift.js';
import { t } from './shared/i18n.js';
import { createShift, weakSpot } from './sim/shift.js';

// Sounds of the other game that fit. gap: seconds until the same sound may come again
const SOUND = {
  throw: (e) => (e.tempo > 1 ? [{ type: 'shot', power: 1 }, 0.24] : [{ type: 'pass' }, 0.2]), ko: (e) => (e.kind === 'heavy' ? [{ type: 'ko' }, 0.2] : [{ type: 'slam' }, 0.14]), leak: () => [{ type: 'smash' }, 0.15],
  charge: () => [{ type: 'catch' }, 0.09], gate: (e) => [{ type: e.good ? 'coil' : 'shock' }, 0], weapon: (e) => [{ type: e.tempo > 1 ? 'rabatz' : 'launch' }, 0], boss: () => [{ type: 'warn', kind: 'train' }, 0],
  crack: () => [{ type: 'block' }, 0.12], ping: () => [{ type: 'bounce' }, 0.15], open: () => [{ type: 'reward' }, 0], plate: () => [{ type: 'smash' }, 0], won: () => [{ type: 'champion' }, 0], lost: () => [{ type: 'end' }, 0],
};

export function createShiftGame({ ui, view, audio, slide, buzz }) {
  let on = false, playing = false, game = null, card = null, rest = 0, over = 0, clock = 0, last = {};
  function sound(e) {
    const make = Object.hasOwn(SOUND, e.type) ? SOUND[e.type](e) : null; if (!make) return;
    const [out, gap] = make; if (clock - (last[out.type] ?? -9) < gap) return;
    last[out.type] = clock; audio.event({ ...out, x: 0, z: (e.x || 0) * 3 });
  }
  function happen(e) {
    view.shiftEvent(e); sound(e);
    if (e.type === 'weapon') ui.say({ text: t(e.tempo > 1 ? 'shift.rail' : 'shift.sling'), sub: t('shift.faster'), ms: 1500, rank: 2, small: e.tempo < 2 });
    if (e.type === 'boss') ui.say({ text: t('shift.bossIn'), ms: 1600, rank: 3, alarm: true });
    if (e.type === 'open') ui.say({ text: t(`shift.gift.${e.gift}`), ms: 1100, rank: 1, small: true });
    if (e.type === 'leak') buzz(25); else if (e.type === 'plate' || e.type === 'weapon') buzz(45);
    if (e.type === 'won' || e.type === 'lost') { over = e.type === 'won' ? 1.8 : 0.9; slide.setEnabled(false); buzz([40, 40, 90]); }
  }
  const api = {
    get on() { return on; }, get playing() { return playing; }, get state() { return game?.state; },
    open() { on = true; playing = false; game = createShift({ card }); view.shift(true); audio.place('menu'); audio.music(true); slide.setEnabled(false); ui.shift(card); },
    choose(v) { card = cleanCard(v); ui.shift(card); },
    start() { game = createShift({ card }); rest = over = clock = 0; last = {}; on = playing = true; view.shift(true); slide.reset(); slide.setEnabled(true); audio.unlock(); audio.place('schmelze'); audio.music(true); ui.show('shifthud'); },
    pause() { if (!playing || over > 0) return; playing = false; slide.setEnabled(false); audio.music(false); ui.show('pause'); },
    resume() { if (!on || playing || game.state.phase !== 'play') return; playing = true; slide.setEnabled(true); audio.music(true); ui.show('shifthud'); },
    close() { on = playing = false; slide.setEnabled(false); view.shift(false); },
    advance(dt) {
      if (!playing) return;
      const s = game.state; clock += dt;
      if (s.phase !== 'play') { over -= dt; if (over <= 0) { playing = false; audio.place('menu'); audio.music(true); ui.shiftEnd({ state: s, plan: game.plan, spot: weakSpot(s.log, game.plan) }); } return; }
      const aim = slide.read(dt); rest += dt;
      while (rest >= STEP) { rest -= STEP; game.step(aim); for (const e of game.drainEvents()) happen(e); }
    },
    draw(dt) { view.renderShift(game.state, playing ? dt : 0); if (playing) { ui.shiftUpdate(game.state, game.plan); audio.music(true, !!game.state.boss); } audio.update(); },
  };
  slide.onPause = () => api.pause();
  return api;
}
