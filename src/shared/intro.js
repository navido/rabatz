// The helicopter flight before a match, in seconds. The view flies, the ui shows the texts, main starts the match.
export const INTRO = { inside: 6.4, seconds: 10.6, calm: 3 }; // inside: from the city into the arena. calm: length of the still picture with reduced motion

// What the ui shows at time t. At the end nothing hides the field. wipe: -1..1 while a band hides the way through the wall, otherwise null.
export function introStage(t) {
  const wipe = (t - INTRO.inside) / 0.45;
  return { card: t < INTRO.inside ? 'place' : t < INTRO.seconds - 1.3 ? 'crews' : null, wipe: Math.abs(wipe) < 1 ? wipe : null };
}
