# Goal

Rabatz is a brutal arena sport for adults, played upright on a phone. Version 0.1 has one arena and one opponent. The next step is a tour through five arenas, with gear and power-ups to unlock.

**The tour is a success if test players start the next arena without being asked, and change their gear on their own within five matches.**

Status: built in version 0.4. The check on real iPhones and the matches with test players are still open.

| Topic | Decision |
|---|---|
| Model | The world trip of Handball Mega Spiel: a win opens the next place, stars show the difficulty, nothing is ever taken away |
| Arenas | Five. Same field, goals and controls. Each has its own look, its own opponent and **one** rule of its own |
| Gear | Three slots: armour, arm, boots. The whole crew wears the same. Every piece has a benefit and a drawback |
| Power-ups | Eight instead of three. They appear as holograms on the field, and both crews can take them |
| Unlocking | By wins and stars only. No money, no shop, no random rewards |
| Match length | About three minutes, as now |
| Two phones | Both people choose from everything that at least one of the two phones has unlocked |
| Saving | On the device only |

## Five arenas

| # | Arena | Look | Own rule | Opponent and style |
|---|---|---|---|---|
| 1 | **Dach 44** | Roof at night, rain, violet neon | None. Electric walls and six coils, as today | Chromhunde: balanced |
| 2 | **Kühlhaus 9** | Frozen meat store, white light, fog, ice blue | Three fixed ice patches. Runners slide there, and the ball rolls faster | Frostbrut: fast, many passes |
| 3 | **Linie 0** | Closed metro station, tiles, yellow warning lights | A train crosses the centre line about every 25 seconds. Lights and a horn warn 3 seconds before. Whoever stands there is scrap | Gleisratten: wait, then counter-attack |
| 4 | **Schmelze** | Steelworks, orange glow, sparks, black smoke | Six floor vents open in a fixed rhythm. They glow first, then throw runners up and cost 30 armour | Schlacke: slow, heavy, many rams |
| 5 | **Kanal X** | TV studio, huge screens, live audience, red and white | The show changes the rule every 30 seconds: ice, train or vents. The screens announce it 5 seconds before | Quotenkiller: hard throws, strong keeper |

- A new player must understand the rule of an arena within the first 30 seconds, without reading a text.
- Dangers hit both crews in the same way. The computer sees them coming and avoids them, less well on "easy".
- Crew colours, goal areas and ball stay easy to see in every arena.

## Gear

A crew starts with standard gear in all three slots. Nine pieces can be unlocked. The numbers come from many matches of computer against computer. Speed counts far more than expected: 8 % more speed alone won 70 % of the matches.

| Slot | Piece | Benefit | Drawback |
|---|---|---|---|
| Armour | **Klotz** | 50 % more armour | 3 % slower |
| Armour | **Stachel** | Whoever rams you loses 15 armour | 20 % less armour |
| Armour | **Isolator** | Half damage from walls and vents | 15 % less armour |
| Arm | **Schiene** | Full throws are 20 % faster | Charging takes 40 % longer |
| Arm | **Drall** | The stick bends the ball in the air | Full throws are 15 % slower |
| Arm | **Beben** | A hard hit also knocks down everybody within 2 metres | Throws are less accurate |
| Boots | **Kralle** | No sliding on ice and oil | Shorter ram |
| Boots | **Sprinter** | 3 % faster | 50 % longer wait between two rams |
| Boots | **Bulle** | The ram reaches 40 % further | 2 % slower |

Every piece changes how the clones look, so the opponent can see what is coming. The gear screen comes before the match and shows one short sentence for each piece.

## Power-ups

| Power-up | Effect | Available |
|---|---|---|
| **Stim** | Crew is faster for 7 seconds | From the start |
| **Abrissball** | Large ball that hits harder for 7 seconds | From the start |
| **Öl** | Opponents slide for 7 seconds | From the start |
| **Schweißer** | Full armour, and scrapped clones return at once | After arena 1 |
| **Magnet** | Loose balls fly to your crew for 5 seconds | After arena 2 |
| **Druckwelle** | Knocks down all opponents within 6 metres at once | After arena 3 |
| **Übertakter** | Throws charge at once and the ball does not overheat for 7 seconds | After arena 4 |
| **Störsender** | The other keeper has half speed for 5 seconds | After arena 5 |

There is never more than one hologram on the field. Its shape and colour show what is inside.

## Unlocking

The first win in an arena opens the next one, and gives one power-up and one piece of gear. The first four pieces help in the arena that follows.

| First win in | Opens | Power-up | Gear |
|---|---|---|---|
| Dach 44 | Kühlhaus 9 | Schweißer | Kralle, against the ice |
| Kühlhaus 9 | Linie 0 | Magnet | Sprinter, to get off the track |
| Linie 0 | Schmelze | Druckwelle | Isolator, against the vents |
| Schmelze | Kanal X | Übertakter | Schiene, against the strong keeper |
| Kanal X | End of the tour, champion scene | Störsender | Beben |

Stars bring people back to arenas they have already won. The best win counts: easy 1, pro 2, bloodbath 3. That makes 15 at most.

| Stars | Reward |
|---|---|
| 6 | Klotz |
| 8 | Bulle |
| 10 | Stachel |
| 12 | Drall |
| 15 | Black chrome look for the whole crew, without any effect on play |

After two defeats in a row in an arena, its crew gets a little weaker until the next win.

## Balance

These goals can be measured with many matches of computer against computer:

- A crew with any single piece of gear wins 40 to 60 % of its matches against the same crew with standard gear.
- No combination of three pieces wins more than 65 %.
- Both sides of every arena win equally often, within 5 percentage points.
- On "pro", a match in every arena has 5 to 20 scrapped clones.

## Not part of this goal

- Money, shop, levels for single players, random rewards
- More than two people, or matches over the internet
- Different field sizes
- Own crews with names and crests. This may be a later step

## Stages

Each stage can be played and tested on its own.

1. **Two arenas and gear:** arena choice, saving, Kühlhaus 9, Kralle and Sprinter, Schweißer and Magnet. Both rewards of Kühlhaus 9 are included, although Linie 0 is still closed.
2. **Linie 0 and Schmelze:** train, vents, their crews and rewards.
3. **Kanal X and stars:** changing rules, champion scene, the remaining gear and the star rewards.

## Risks

- **Too much at once.** Danger, hologram, Rabatz and ten runners share a small screen. If test players miss warnings, the dangers become rarer.
- **Speed.** The game has not been tested on a real iPhone yet. This must happen before stage 1, because fog, smoke and screens cost more.
- **Two phones.** Arena, gear and dangers must be the same on both phones. The connection has only been tested between two browser windows so far.
- **Gear without a choice.** If everybody always takes the same piece, its drawback is too small.

## Open questions

| Question | Proposal |
|---|---|
| Does the whole crew wear the same gear, or each runner their own? | The whole crew. Quicker to choose and easier to recognise |
| Does the computer use gear too? | Yes, from arena 2, one piece that fits its style |
| Is losing an arena on "bloodbath" allowed to cost something? | No. Nothing is ever taken away |
