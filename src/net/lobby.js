// What two people choose before a match. Pure: main.js sends and shows it. Everything from the other phone is checked.
import { cleanGear } from '../shared/gear.js';
import { cleanUnlocked, union } from '../shared/tour.js';

// own: unlocked() of this phone. mine: last choice { gear, look }
export function createLobby({ host, own, mine }) {
  const l = { host, all: cleanUnlocked(own), arena: 'dach', me: { gear: mine.gear, look: mine.look, ready: false }, other: { gear: cleanGear(null), look: false, ready: false } };
  const limit = (p) => { p.gear = cleanGear(p.gear, l.all.gear); p.look = p.look === true && l.all.look; };
  return {
    state: l,
    hello(anything) { l.all = union(l.all, anything); limit(l.me); }, // the list of the other phone
    choose(o) { Object.assign(l.me, { gear: o.gear, look: o.look, ready: false }); limit(l.me); },
    // Another arena changes what is ahead, so both have to say again that they are ready.
    place(id) { if (host && l.all.arenas.includes(id) && id !== l.arena) { l.arena = id; l.me.ready = l.other.ready = false; } },
    ready(v) { l.me.ready = v === true; },
    pick: () => ({ t: 'pick', arena: l.arena, gear: l.me.gear, look: l.me.look, ready: l.me.ready }),
    // A choice of the other phone. Only the host picks the arena. A guest that is ready for another arena is not ready.
    receive(d) {
      l.other = { gear: d?.gear, look: d?.look, ready: d?.ready === true }; limit(l.other);
      if (!host && l.all.arenas.includes(d?.arena) && d.arena !== l.arena) { l.arena = d.arena; l.me.ready = false; }
      if (host && d?.arena !== l.arena) l.other.ready = false;
    },
    get go() { return host && l.me.ready && l.other.ready; },
    // The host decides, the guest checks: { arena, gear: [host, guest], looks: [host, guest] }
    start: () => ({ t: 'start', arena: l.arena, gear: [l.me.gear, l.other.gear], looks: [l.me.look, l.other.look] }),
    started(d) {
      const two = (v) => (Array.isArray(v) ? v : []);
      return { arena: l.all.arenas.includes(d?.arena) ? d.arena : 'dach', gear: [0, 1].map((i) => cleanGear(two(d?.gear)[i], l.all.gear)), looks: [0, 1].map((i) => two(d?.looks)[i] === true && l.all.look) };
    },
    after() { l.me.ready = l.other.ready = false; },
  };
}
