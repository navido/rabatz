// Draws the dangers of an arena. Kanal X has all three and shows the one that holds now.
import { createIce } from './danger-ice.js';
import { createTrain } from './danger-train.js';
import { createVents } from './danger-vents.js';

const MAKE = { ice: createIce, train: createTrain, vents: createVents };
export function createDangers(root, tools) {
  const { danger } = tools.arena, list = (danger === 'show' ? Object.keys(MAKE) : danger ? [danger] : []).map((k) => ({ k, part: MAKE[k](root, tools) }));
  return {
    // d = state.danger while this danger holds, else null
    update(dt, o) { const d = o.state.danger; for (const { k, part } of list) part.update(dt, d && d.kind === k ? d : null, o); },
    event(e) { for (const { part } of list) part.event?.(e); },
  };
}
