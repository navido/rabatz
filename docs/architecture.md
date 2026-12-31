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

The keeper: a throw at the body never flies through, only the wrecking ball does. At the edge of the reach chance decides. The longer a throw flies (`plan.read`, 0 to 1), the better the keeper reads it, so goals from far away are rare (`tests/unit/keeper.test.js`).

A match with default settings must stay the same from change to change (`tests/unit/golden.test.js`). Whoever changes the rules on purpose writes the data again with `node tests/unit/data/write.mjs`. `weak` = this crew is a little weaker, after two defeats of the person. With an `arena` the crews take turns in who is asked first, so no side has an advantage, and the keeper fetches a ball that lies in the goal area.

One `step` is 1/60 s. `a` and `b` count the presses of the buttons, so a lost packet never loses a press. `cleanInput` checks everything. `ai.js` moves every player whom no person controls. One runner goes at the ball, the others mark one opponent each: close to the own goal tight, far away from it as a zone further back. With the ball everybody takes the nearest free place and gets away from the marker. `dangers.js` runs ice, train, vents and the changing show.

Phases: `kickoff` -> `play` -> `goal` -> `kickoff` ... -> `end`.

Kick-off: at the start of a match the middle shoots the ball up, nobody owns it (`launch`). After a goal the crew that let it in has the ball in the middle, also in extra time, and the first opponent stands 6 metres away. For one second nobody can ram the player with the ball. Then there is no `launch`. `run` of a runner (0 to 1) is the run-up: straight ahead they get faster, most of all with the ball. The `SLINGS` in the side walls throw a runner along the field, `sling` counts the seconds. A pass over a side wall has `ball.bank` 1 before the wall and 2 after it, and `bank` is said when the mate catches it.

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

`place.js` builds field, goals, walls, coils and crowd in the colours of the arena. Their shapes and the pictures of the floor are in `field.js`, because the city shows the same field again. `arenas/<id>.js` exports `{ theme, build(tools) }`: the theme holds the colours and may paint on the floor (`surface` or `floor`, `shine` = the part that glows), set its `gloss` and leave a `gate` open for the train. `build` adds what stands around the field to `tools.root` and returns `{ update(dt, { calm, low, state, clock, joy }), event(e) }`. `danger-ice.js`, `danger-train.js` and `danger-vents.js` draw the dangers, `update(dt, danger | null, { calm, low, state, clock })`. `effects.js` has mist, smoke, fire, sparks, rain and signs with one draw call each. `build` may take places out of `spots` (the crowd), but not add any. `setArena` disposes everything below `root`, so nothing else may hold on to graphics memory.

`figure.js` builds the clones, `figure-gear.js` what they wear, `bones.js` their skeleton, `fx.js` rings, trails and sparks, `holo.js` the power-ups, `stage.js` the two scenes without a match, `post.js` the glow. A vertex colour from `glow()` in `geo.js` shines by itself. The movements (`anim*.js`) come from Handball Mega Spiel. With "reduced motion" (`calm`) there is no shaking and no flying parts. `lower()` makes the picture cheaper in two steps: first without shadows, then without the glow and with fewer pixels. It returns true while there is a next step. `view.calls` counts the draw calls of a whole picture.

No new shaders during a match, they stop a phone for seconds. `warm()` in `view/index.js` draws every new scene once with all its hidden parts, so create materials when the arena is built, not later. `lower()` leaves the materials alone, it only empties the shadows. `view.shaders` counts them.

### City map and flight

The tour starts on a 3D map of the neon city. The same city is the outside of all arenas in the flight before a match alone. The idea comes from the world map and the TV intro of Handball Mega Spiel, the city is our own.

| File | What |
|---|---|
| `shared/intro.js` | times of the flight, `introStage(t) -> { card: 'place' or 'crews' or null, wipe: -1..1 or null }` |
| `view/city-plan.js` | places of arenas, houses, river and line. No three.js |
| `view/city-props.js`, `view/city-tower.js` | one building per arena, train, helicopter. The tower of Dach 44 has a file of its own |
| `view/city-roof.js` | the field of Dach 44 in small on its tower, from the same code as the match (`field.js`, `arenas/dach.js`). Crowd and clones included |
| `view/city-show.js` | what moves at the arenas: lifts, gates, train steam, molten metal, the eye of Kanal X. `GATES` says when a gate opens |
| `view/city.js` | scene, shaders, camera of the map. Houses are one draw call, the shader draws their windows |
| `view/city-life.js` | screens with adverts and flying cars, one draw call each |
| `view/flight.js` | the path: `outside(arena, t)` in the city, `inside(arena, t)` over the field up to the match camera. No three.js |

    view.stage('map'); view.map({ open: [5 x bool], won: [5 x bool], chosen: arena, color, box: ui.sight })
    view.spots                        // [{ id, x, y }] in CSS pixels, main gives them to ui.spots()
    view.fly({ ...like map() }), view.flight -> { t, done } | null, view.fly(null)

- The camera of the map finds the nearest place that shows all five arenas and their markers with the stars in the free part of the screen (`box`), and goes up to 12 % further away.
- The match exists during the flight, but it does not run. `main.js` starts it at the end or after a tap. A rematch and two phones have no flight.
- Every arena has a way of its own, a list of points in `flight.js`. The flight to Dach 44 ends exactly where the flight inside begins (`ROOF` in `city-plan.js` holds height and scale), so the small field turns into the real one. Whoever changes the roof or the field changes both at once.
- In `city-show.js`, "always" is also on the map and "near" only in the flight to this arena. Lights of a closed arena are dim.
- With reduced motion there is one still picture for three seconds instead of the flight, `STILL` says which.
- `riverX()` stands in `city-plan.js` and again in the shader of the ground. Change both.
- The flight has more light than the map: `mist` switches on the glow in the damp air. `city.reflect()` draws the city a second time for the wet streets. After the first `lower()` there is no reflection, and `view.dry()` switches it off when the flight is slow. The match keeps its quality.
- The lens of the flight is wide (`WIDE`) and closes to the lens of the match.
- Tests check that the path never touches a house, a screen or a building of an arena.

## UI

`ui.show(name)`, `ui.menu({ stars })`, `ui.tour(o)`, `ui.gear(o)`, `ui.end(state, me, result)`, `ui.champion(o)`, `ui.link(o)`, `ui.update(state, turned)`, `ui.event(event, me)`, `ui.setTeams(pair)`. The UI never changes the progress. It calls `on.<action>()`, `main.js` decides.

    ui.tour({ tour, level, chosen })               on.spot(id) chooses on the map, on.arena(id) goes on, on.home(), settings.level through on.settings()
    ui.sight, ui.spots(view.spots)                 the free part of the screen for the map, moves the markers
    ui.flight(arena), ui.fly(seconds)              texts over the flight. on.land() = a tap
    ui.gear({ arena, gear, look, unlocked, fresh, lobby })  on.wear({ gear, look }), on.fight(), on.tour()
        lobby: null, or { host, arenas, ready, other: { gear, ready } } -> on.place(id), on.ready(bool), on.home()
    ui.end(state, me, result)                      on.again(), on.next(), on.tour(), on.home()
        fresh: pieces that get the tag "new"
        result: null (two phones, with on.change() back to the lobby), or { arena, level, tour, news, next: arena id | null, helped }
    ui.champion({ stars })                         on.crowned()

## Audio

`audio.event(event)`, `audio.place(arena | 'menu')` picks the tune, `audio.music(playing, hurry)`, `audio.update(state, me)` lets music and crowd follow the match. `audio.rotor(0..1)` is the helicopter of the flight. Also plays `click`, `star`, `reward` and `champion` for the UI. An event needs an entry in `SOUNDS` or `SILENT`. Everything except five short recordings is made in the browser.

## Feel

`main.js` stops the match for a moment after hard hits and slows it down after a goal, only when one person plays alone and without "reduced motion". The sim does not know about it. Phones that can vibrate do so.

## Last shift

A second game in the same program, a prototype with three levels: alley, cold store and line 0. All of them are open. `src/shift.js` connects its parts, `main.js` only switches it on. While it is on, the match stands still.

| File | What |
|---|---|
| `shared/shift.js` | levels, weapons, cards. Only data |
| `sim/shift.js` | `createShift({ level, card }) -> { state, plan, step({ x }), drainEvents() }`, `weakSpot(log, plan)` |
| `view/shift.js` | a scene of its own: `view.shift(level id or null)`, `view.renderShift(state, dt)`, `view.shiftEvent(e)` |
| `ui/shift.js` | choice of a card, score, end with the gates |
| `input/slide.js` | one thumb, keys or a gamepad -> `x` |
| `scripts/shift.mjs` | plays a level in all ways |

`d` is the way in front of the barricade (0 to 44), `x` is across (-5 to 5). The view turns them into its own x (`d - 22`) and z. The crew throws by itself. Gates come in pairs, and the crew takes the one it stands in front of. A gate with `per` rises when balls hit it, and stops them until it is full. Faster throws change the weapon: hand, sling, railgun. Balls of the railgun fly on through several foes.

The critical path: `need` holds the usual force after each pair of gates on the ways that win. The end marks the pair where the crew was furthest below it. Every level has to pass `tests/unit/shift.test.js`: without a card at least three ways win and at most a quarter of them, standing still loses, and each card opens more ways. After a change of a level run `node scripts/shift.mjs [card] [level]` and copy `need`.

What makes the levels different, all of it is data in `LEVELS`:

| Part | What |
|---|---|
| Foes | `shield` (takes hits from the front), `twin` (breaks into two), `thrower` (stops and throws stones, a red ring shows where they land), `gold` (brings clones) |
| Gates | `swap: true` changes their sides on the way, `half: true` costs half of the crew, `power` makes every ball stronger |
| Road | `ice: true` lets the crew slide, `train` crosses after a warning, scraps everybody there and stops the balls |
| Boss | `plain`, `guard` (closes a shield again and again), `thrower` (throws two stones) |

The log of a run names the gate, not the side of the road. `gateIndex(row, x)` knows both. Which levels were won stands in the storage under `rabatz-shift`.

Things that happen: news (first of its kind in a level), gold, toss, miss, train, trainIn, guard, throw, bounce, ko, leak, charge, gate, weapon, crack, ping, open, boss, hit, plate, won, lost. `src/shift.js` gives them sounds of the match.

## Test parameters

`?seed=5`, `?seconds=20`, `?quality=low`, `?flight=0` (no flight before a match), `?arena=kuehl` (starts "alone" there at once, even when it is closed), `?stats=1` (pictures per second). `window.__game` has `state`, `mode`, `manual(true)` and `run(seconds)`. `node scripts/balance.mjs` lets the computer play against itself.
