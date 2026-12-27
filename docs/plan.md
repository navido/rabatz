# Plan for the goal

How we build [goal.md](goal.md): five arenas, gear, power-ups and unlocking. Status: stages 1 to 3 are built together as version 0.4, the results are at the [end](#results-of-version-04). Stage 0 needs real phones and is still open.

The plan uses the three proposals under "Open questions" in the goal: one set of gear for the whole crew, the computer uses gear from arena 2, nothing is ever taken away. If one of them changes, steps 1.3 and 1.5 change too.

## Overview

| Stage | Version | What players get | Depends on |
|---|---|---|---|
| 0 | 0.1.x | The current game, checked on real iPhones | A decision on hosting |
| 1 | 0.2 | Tour, Dach 44 and Kühlhaus 9, first gear | Stage 0 |
| 2 | 0.3 | Linie 0 and Schmelze | Stage 1 |
| 3 | 0.4 | Kanal X, stars, champion scene, all gear | Stage 2 |

Each stage ends with a release that can be played. The work inside a stage follows the numbers.

## What must change in the code

Today arena, opponent and rules are fixed. These places are affected:

| Today | Later |
|---|---|
| `COILS` and `ITEMS` are constants, `TUNE` is the same for everybody | An arena and two sets of gear go into `createMatch` |
| `TEAMS` holds two fixed crews | One own crew and five opponents |
| `createPlace` builds the roof once | `view.setArena(id)` clears the old arena and builds a new one |
| "Alone" starts a match at once | "Alone" opens the tour, then gear, then the match |
| `start` between two phones carries no data | `start` carries arena, gear and power-ups |

New files:

| File | Content |
|---|---|
| `src/shared/arenas.js` | The five arenas: id, crew, style of play, coils, danger, rewards |
| `src/shared/gear.js` | The nine pieces as numbers, `statsOf(gear)`, `cleanGear(anything)` |
| `src/shared/tour.js` | Progress, stars, what is open: `cleanTour`, `isOpen`, `unlocked`, `recordResult`, `union` |
| `src/sim/dangers.js` | Ice, train, vents and the changing show |
| `src/view/arenas/*.js` | One file per arena. Field, goals and crowd stay shared |
| `scripts/balance.mjs` | Many matches of computer against computer |

## Stage 0: check on real phones

| Step | Work |
|---|---|
| 0.1 | Put the game on an `https` page. Needs the decision below |
| 0.2 | Add `?stats=1`: shows pictures per second and whether the game has lowered its quality |
| 0.3 | Play three matches alone and three with two iPhones. Note speed, readability, thumbs and connection |

**Done when:** the oldest iPhone we want to support holds 50 pictures per second or more, with or without glow, and two iPhones finish a match with a rematch. If it is slower, we fix that first.

## Stage 1: tour, gear and Kühlhaus 9

| Step | Work | Tests |
|---|---|---|
| 1.1 | **Match settings.** `createMatch({ arena, gear, items })`. Without them everything is as today | Match with default settings gives the same result as before for ten seeds |
| 1.2 | **Balance script.** Runs on all processor cores, prints wins, goals and scrapped clones | Same seed gives the same table |
| 1.3 | **Gear in the sim.** `statsOf` replaces direct use of `TUNE` for speed, armour, ram and throw. Kralle and Sprinter | One test per benefit and one per drawback |
| 1.4 | **Ice.** Fixed patches in the arena data. Runners on them use the sliding value of the oil, the ball loses less speed | Slides on ice, not beside it, not with Kralle |
| 1.5 | **Opponents.** Frostbrut with its own names, colours and style. Style changes the numbers in `ai.js`: passes, rams, distance of throws | Frostbrut passes more often than Chromhunde |
| 1.6 | **Power-ups.** Schweißer and Magnet. Only unlocked ones appear | One test per effect, locked ones never appear |
| 1.7 | **Tour and saving.** Own storage key, so sound and language stay. Broken data gives a fresh start | Win opens, defeat takes nothing, broken data, help after two defeats |
| 1.8 | **Screens.** Tour with five arenas, gear with three slots, reward after a win | Browser test: win, reward, next arena open, still open after a reload |
| 1.9 | **Kühlhaus 9 in 3D.** `setArena`, white light, fog, ice, cold breath | Changing the arena 20 times does not use more and more graphics memory |
| 1.10 | **Two phones.** See below | Browser test with two windows and different gear |

**Done when:** all tests pass, the balance goals hold for both arenas and both pieces, and test players find the gear screen without help.

### Two phones from stage 1 on

1. `hi` also sends what this phone has unlocked. Each phone checks the list and builds the union.
2. A lobby follows: the host picks the arena, both pick their gear, both tap "ready".
3. The host sends `start` with arena, both sets of gear and the power-ups. The guest checks every value.
4. The host runs the sim, so dangers are the same on both phones. The snapshot carries their state and the new power-ups.
5. Snapshots must stay below 1,900 characters, the limit in today's test.

Matches between two phones do not count for the tour. Otherwise two friends could unlock everything by letting each other win.

## Stage 2: Linie 0 and Schmelze

| Step | Work | Tests |
|---|---|---|
| 2.1 | **Clock for dangers.** Runs only during play, so a goal never hides a warning. States: quiet, warning, active | Same seed gives the same times, warning always comes first |
| 2.2 | **Train.** Crosses at x = 0. Scraps runners, throws the ball back | Hit on the track, safe beside it, no hit on fresh clones |
| 2.3 | **Vents.** Six fixed places, never at a kick-off position, a printer or a goal area | 30 armour, half with Isolator, once per opening |
| 2.4 | **Computer and dangers.** `go()` walks around them. "Easy" reacts later | On "pro", fewer than 10 % of scrapped clones are the fault of a danger |
| 2.5 | **Rewards.** Isolator, Schiene, Druckwelle, Übertakter | One test per benefit, drawback and effect |
| 2.6 | **Both arenas in 3D**, crews Gleisratten and Schlacke, horn, hiss and lights | Screenshots of warning and danger, checked by a person |

The kick-off takes place at x = 0, exactly on the track. So the train never comes in the first 4 seconds after a kick-off.

**Done when:** all tests pass, the balance goals hold for four arenas, and test players name the danger after 30 seconds without reading a text.

## Stage 3: Kanal X and stars

| Step | Work | Tests |
|---|---|---|
| 3.1 | **Changing show.** Uses ice, train and vents from before, every 30 seconds in an order from the seed | Announcement 5 seconds before, never the same rule twice in a row |
| 3.2 | **Last gear.** Klotz, Stachel, Bulle, Drall, Beben | One test per benefit and drawback |
| 3.3 | **Stars.** Rewards at 6, 8, 10, 12 and 15 | Limits exactly at the number, best win counts |
| 3.4 | **Störsender**, crew Quotenkiller with a strong keeper | Keeper is slower for 5 seconds, then normal again |
| 3.5 | **Kanal X in 3D**, champion scene, black chrome look | Browser test: win the tour, see the scene, look is unlocked |
| 3.6 | **Final balance** over all arenas and all combinations | See below |

Drall needs the most care: the same stick runs and bends the ball. The computer must be able to use it too, otherwise the balance script cannot judge it.

## Gear of the opponents

| Crew | Gear |
|---|---|
| Chromhunde | Standard |
| Frostbrut | Kralle |
| Gleisratten | Sprinter |
| Schlacke | Isolator |
| Quotenkiller | Schiene |

Each piece is already built in the stage where its crew appears.

## Checking the balance

One match of the computer takes about 65 ms today. Based on that, on four processor cores:

| Check | Matches | Time | When |
|---|---|---|---|
| Each piece alone, 5 arenas | 9 x 5 x 400 | about 5 minutes | End of each stage |
| All 63 combinations, one arena | 63 x 400 | about 7 minutes | End of stage 3 |
| Left side against right side | 5 x 1,600 | about 2 minutes | After every new arena |

With 400 matches the result is accurate to about 5 percentage points in either direction. Pieces close to the limits of 40 and 60 % are checked again with 1,600. A draw counts as half a win. The normal test run only plays a few matches, so it stays fast.

These checks compare computer with computer. They do not replace matches with people, because people use Drall and the ram differently.

## For every step

- Test, code and `docs/architecture.md` change together.
- Every text exists in German and English.
- Names, signs, looks and sounds are our own.
- "Reduced motion" also applies to train, vents and show. Nothing flashes fast.
- Warnings use shape and sound, not only colour.

## Decisions needed

| Decision | Needed before | Proposal |
|---|---|---|
| Where does the `https` page live? | Stage 0 | GitHub Pages. A private repository needs a paid plan for it, otherwise the repository must become public |
| Which is the oldest iPhone we support? | Stage 0 | The oldest one among the test players |
| Are the three proposals of the goal accepted? | Step 1.3 | Yes |
| Do matches between two phones count for the tour? | Step 1.10 | No |

## Results of version 0.4

Measured on "pro", computer against computer. All limits of the goal are met.

| Check | Result | Limit |
|---|---|---|
| Left side, 800 matches per arena | 47.1 to 52.6 % | 45 to 55 % |
| Scrapped clones per match | 7.8 to 8.5 | 5 to 20 |
| Scrapped by dangers | at most 1.5 % | below 10 % |
| Single piece of gear, five arenas | 43.6 to 58.8 % | 40 to 60 % |
| Best of the 63 combinations, on the roof | 60.8 % | 65 % |

The highest single piece is Kralle on ice: 58.8 % after 1,600 matches. With only 400 matches it was at 60.0 %.

The crews of the tour play with their own gear and style against a plain crew with standard gear:

| Chromhunde | Frostbrut | Gleisratten | Schlacke | Quotenkiller |
|---|---|---|---|---|
| 50.0 % | 51.1 % | 57.6 % | 66.1 % | 68.6 % |

Frostbrut was measured with 1,600 matches, the others with 400. The second arena is therefore hardly harder than the first. Test players must show if that feels right.

Still open: a test on real phones (stage 0), listening to the sound, and matches with people.
