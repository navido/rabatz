// The big words over a match. Few and short: small things never push a big one away.
import { ALL_ITEMS, PER_TEAM } from '../shared/constants.js';
import { t } from '../shared/i18n.js';

const HURTS = ['oil', 'magnet', 'wave', 'jam']; // these have an own text for the crew that suffers
const RULES = ['ice', 'train', 'vents'];

// Message for an event, or null. me: 0 or 1 = the person's team, null = nobody plays
export function messageFor(e, me, teams) {
  const side = Number.isInteger(e.player) ? (e.player < PER_TEAM ? 0 : 1) : null, player = side === null ? null : teams[side]?.players[e.player % PER_TEAM];
  const crew = () => t(`team.${teams[e.team === 1 ? 1 : 0].id}`), rule = RULES.includes(e.kind);
  switch (e.type) {
    case 'goal': return { text: e.bank === true ? t('msg.bank', { n: e.points === 3 ? 3 : 2 }) : t(e.points > 1 ? 'msg.goal2' : 'msg.goal'), sub: player ? t('msg.by', { name: player.name }) : crew(), ms: 2100, rank: 3 };
    case 'golden': return { text: t('msg.golden'), ms: 2000, rank: 3 };
    case 'rabatz': return { text: t('msg.rabatz'), sub: crew(), ms: 1300, rank: 2 };
    case 'item': {
      if (!ALL_ITEMS.includes(e.kind)) return null;
      const theirs = me !== null && e.team !== me, hurts = HURTS.includes(e.kind);
      return { text: t(theirs && hurts ? `item.${e.kind}Us` : `item.${e.kind}`), sub: theirs && !hurts ? crew() : undefined, ms: 1300, rank: 1, small: true };
    }
    case 'warn': return e.kind === 'train' ? { text: t('msg.train'), ms: 1600, rank: 2, small: true, alarm: true } : null; // vents come every few seconds
    case 'show': return rule ? { text: t('danger.next', { kind: t(`danger.${e.kind}`) }), ms: 1600, rank: 2, small: true, alarm: true } : null;
    case 'rule': return rule ? { text: `${t(`danger.${e.kind}`)}!`, ms: 1200, rank: 2, small: true, alarm: true } : null;
    case 'scald': return side === me ? { text: t('msg.scald'), sub: player?.name, ms: 800, rank: 1, small: true } : null;
    case 'hot': return { text: t('msg.hot'), ms: 900, rank: 1, small: true };
    case 'ko': return { text: t(e.by === 'train' ? 'msg.koTrain' : e.by === 'vent' ? 'msg.koVent' : 'msg.ko'), sub: player?.name, ms: 1000, rank: 2, small: true };
    case 'shock': return { text: t('msg.shock'), ms: 700, rank: 1, small: true };
    case 'save': return { text: t('msg.save'), ms: 800, rank: 1, small: true };
    case 'start': return { text: t('msg.start'), ms: 600, rank: 0, small: true };
    default: return null;
  }
}
