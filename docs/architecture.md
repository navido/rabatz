# Architecture

ES modules, bundled by `build.mjs` into one `dist/index.html`. `src/main.js` owns the loop and connects the parts. Parts do not import each other. Everybody may import `src/shared/`.

    input --{x,z,a,b,hold}--> sim --state, events--> view, ui, audio
                               ^ |
                      inputs   | v snapshots, events
                               net <--> other phone

## Space

x: along the field, -30 to 30. z: across, -16 to 16. y: up. Team 0 plays towards +x, team 1 towards -x. Players 0-5 and 6-11, the first of each team is the keeper. The camera stands behind the own team, so both people play upwards on their screen. `turned` = the camera of team 1, used on the phone of the guest.

## Shared data

- `arenas.js`: the five arenas (crew, style of play, coils, danger, rewards) and the places of ice, track and vents. Everything is the same after a turn by 180 degrees.
- `gear.js`: nine pieces as numbers. `statsOf(gear)`, `cleanGear(anything, allowed)`. A set is `{ armour, arm, boots }`, `null` = standard.
- `tour.js`: progress. `cleanTour`, `isOpen`, `isHelped`, `unlocked`, `recordResult`, and for two phones `cleanUnlocked` and `union`. Pure functions, `main.js` saves.
- `teams.js`: the own crew and five opponents. `matchTeams(arena, looks)` gives the pair of a match.

## Sim

    createMatch({ seed, humans: [bool, bool], level: 0..2, seconds, arena, gear: [set, set], items: [ids], weak: [bool, bool] }) -> { state, step(inputs), drainEvents() }

A match with default settings must stay the same from change to change (`tests/unit/golden.test.js`). Whoever changes the rules on purpose writes the data again with `node tests/unit/data/write.mjs`. `weak` = this crew is a little weaker, after two defeats of the person. With an `arena` the crews take turns in who is asked first, so no side has an advantage, and the keeper fetches a ball that lies in the goal area.

One `step` is 1/60 s. `a` and `b` count the presses of the buttons, so a lost packet never loses a press. `cleanInput` checks everything. `ai.js` moves every player whom no person controls. One runner goes at the ball, the others mark one opponent each: close to the own goal tight, far away from it as a zone further back. With the ball everybody takes the nearest free place and gets away from the marker. `dangers.js` runs ice, train, vents and the changing show.

Phases: `kickoff` -> `play` -> `goal` -> `kickoff` ... -> `end`.

Kick-off: the middle shoots the ball up, nobody owns it (`launch`). `run` of a runner (0 to 1) is the run-up: straight ahead they get faster, most of all with the ball. The `SLINGS` in the side walls throw a runner along the field, `sling` counts the seconds. A pass over a side wall has `ball.bank` 1 before the wall and 2 after it, and `bank` is said when the mate catches it.

Events: start, launch, pass, bank, sling, shot, catch, steal, dash, slam, smash, shock, ko, printed, wall, bounce, post, save, block, coil, rabatz, hot, itemUp, item, switch, goal, golden, end. From the dangers and the gear:

| Event | Fields | When |
|---|---|---|
| `warn` | kind `train` or `vents`, mask, dir | A danger is announced |
| `train` | dir | The train drives in |
| `vent` | mask | Vents open |
| `scald` | player, x, z | A vent throws a runner up |
| `show` | kind | Kanal X announces the next rule, 5 seconds before |
| `rule` | kind | The new rule holds now |
| `quake` | player, x, z | Beben shakes the floor around a hit |
| `spike` | player, x, z | Stachel hurts the runner who rammed |

`ko` has `by: 'train'` or `'vent'` when a danger did it.

Every runner has `hp` (armour, up to `max`). At 0 the clone is `ko` and `down` counts until the next one is printed. `down > 0` alone means: lies on the floor. Code that looks for a player who can act only has to check `down`.

Timers per team in seconds: `rabatz`, `stim`, `oil` (this team slides), `magnet`, `over`, `jam` (the keeper of this team is slow). `wreck` holds for the ball.

`state.danger` is `null` on Dach 44, else `{ kind, phase, t, mask, pos, dir, next, show }`, see `shared/arenas.js`. Its clock only runs during play. A kick-off starts a warning again from its beginning. A train that is already driving goes on after a goal.

## Net

- `code.js`: connection data <-> short text. Only known fields in a strict form reach the SDP.
- `link.js`: WebRTC without STUN or TURN, so it works only in the same network. Channel `sure` is ordered, `fast` may lose data.
- `snapshot.js`: state <-> list of numbers. `drift` moves the picture on between two snapshots.
- `lobby.js`: what both people have chosen before a match. Checks every value from the other phone.
- `qr.js`: draws and reads QR codes.

The phone that invites runs the sim (host). The other one (guest) sends its input 40 times a second and shows snapshots, 30 a second. Messages: `hi` (version, unlocked), `pick` (arena, gear, look, ready), `start` (arena, gear, looks), `e` (events), `s` (snapshot), `i` (input), `pause`, `resume`, `again`, `lobby` (back to the choice of gear), `bye`. The number of a snapshot counts on over a rematch, so late packets of the old match are ignored.

After `hi` both phones know the union of what is unlocked. The host picks the arena, both pick gear, and the match starts when both are ready. These matches do not count for the tour.

## View

`view.setArena({ arena, teams, gear })`, `view.render(state, dt, { humans })`, `view.event(event)`, `view.setCamera({ turned })`, `view.stage(null | 'gear' | 'champion')`. `gear` shows one own clone from close up in the upper part of the screen, `champion` the own crew with its prize.

`place.js` builds field, goals, walls, coils and crowd in the colours of the arena. `arenas/<id>.js` exports `{ theme, build(tools) }`: the theme holds the colours and may paint on the floor (`surface` or `floor`, `shine` = the part that glows), set its `gloss` and leave a `gate` open for the train. `build` adds what stands around the field to `tools.root` and returns `{ update(dt, { calm, low, state, clock, joy }), event(e) }`. `danger-ice.js`, `danger-train.js` and `danger-vents.js` draw the dangers, `update(dt, danger | null, { calm, low, state, clock })`. `effects.js` has mist, smoke, fire, sparks, rain and signs with one draw call each. `build` may take places out of `spots` (the crowd), but not add any. `setArena` disposes everything below `root`, so nothing else may hold on to graphics memory.

`figure.js` builds the clones, `figure-gear.js` what they wear, `bones.js` their skeleton, `fx.js` rings, trails and sparks, `holo.js` the power-ups, `stage.js` the two scenes without a match, `post.js` the glow. A vertex colour from `glow()` in `geo.js` shines by itself. The movements (`anim*.js`) come from Handball Mega Spiel. With "reduced motion" (`calm`) there is no shaking and no flying parts. `lower()` makes the picture cheaper in two steps: first without shadows, then without the glow and with fewer pixels. It returns true while there is a next step. `view.calls` counts the draw calls of a whole picture.

## UI

`ui.show(name)`, `ui.menu({ stars })`, `ui.tour(o)`, `ui.gear(o)`, `ui.end(state, me, result)`, `ui.champion(o)`, `ui.link(o)`, `ui.update(state, turned)`, `ui.event(event, me)`, `ui.setTeams(pair)`. The UI never changes the progress. It calls `on.<action>()`, `main.js` decides.

    ui.tour({ tour, level })                       on.arena(id), on.home(), settings.level through on.settings()
    ui.gear({ arena, gear, look, unlocked, fresh, lobby })  on.wear({ gear, look }), on.fight(), on.tour()
        lobby: null, or { host, arenas, ready, other: { gear, ready } } -> on.place(id), on.ready(bool), on.home()
    ui.end(state, me, result)                      on.again(), on.next(), on.tour(), on.home()
        fresh: pieces that get the tag "new"
        result: null (two phones, with on.change() back to the lobby), or { arena, level, tour, news, next: arena id | null, helped }
    ui.champion({ stars })                         on.crowned()

## Audio

`audio.event(event)`, `audio.place(arena | 'menu')` picks the tune, `audio.music(playing, hurry)`, `audio.update(state, me)` lets music and crowd follow the match. Also plays `click`, `star`, `reward` and `champion` for the UI. An event needs an entry in `SOUNDS` or `SILENT`. Everything except five short recordings is made in the browser.

## Feel

`main.js` stops the match for a moment after hard hits and slows it down after a goal, only when one person plays alone and without "reduced motion". The sim does not know about it. Phones that can vibrate do so.

## Test parameters

`?seed=5`, `?seconds=20`, `?quality=low`, `?arena=kuehl` (starts "alone" there at once, even when it is closed), `?stats=1` (pictures per second). `window.__game` has `state`, `mode`, `manual(true)` and `run(seconds)`. `node scripts/balance.mjs` lets the computer play against itself.
