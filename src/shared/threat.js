// Is there a throw at the goal of this team that its keeper can still save? The sim asks before a dive, the label of the button asks, too.
// It only uses what a snapshot also holds, so host and guest see the same.
import { PER_TEAM, attackDir } from './constants.js';

const NEAR = 2.5; // so close to the thrower the button still rams
export function canSave(s, team) {
  const b = s.ball, me = s.players[s.controlled[team]];
  if (s.phase !== 'play') return false;
  if (b.mode === 'shot') return b.owner === null && b.team === 1 - team && b.vx * attackDir(team) < 0 && (b.x - s.players[team * PER_TEAM].x) * attackDir(team) > 0;
  const p = b.owner === null ? null : s.players[b.owner];
  return !!p && p.team !== team && (p.anim === 'shoot' || p.anim === 'jumpshot') && !(me && me.down <= 0 && Math.hypot(me.x - p.x, me.z - p.z) < NEAR);
}
