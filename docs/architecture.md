# Architecture

ES modules, bundled by `build.mjs` into one `dist/index.html`. `src/main.js` owns the loop and connects the parts. Parts do not import each other. Everybody may import `src/shared/`.

    input --{x,z,a,b,hold}--> sim --state, events--> view, ui, audio
                               ^ |
                      inputs   | v snapshots, events
                               net <--> other phone

## Space

x: along the field, -27 to 27. z: across, -13 to 13. y: up. Team 0 plays towards +x, team 1 towards -x. Players 0-5 and 6-11, the first of each team is the keeper. The camera stands behind the own team, so both people play upwards on their screen. `turned` = the camera of team 1, used on the phone of the guest.

## Sim

    createMatch({ seed, humans: [bool, bool], level: 0..2, seconds }) -> { state, step(inputs), drainEvents() }

One `step` is 1/60 s. `a` and `b` count the presses of the buttons, so a lost packet never loses a press. `cleanInput` checks everything. `ai.js` moves every player whom no person controls.

Phases: `kickoff` -> `play` -> `goal` -> `kickoff` ... -> `end`. Events: start, pass, shot, catch, steal, dash, slam, smash, shock, ko, printed, wall, bounce, post, save, block, coil, rabatz, hot, itemUp, item, switch, goal, golden, end.

Every runner has `hp` (armour). At 0 the clone is `ko` and `down` counts until the next one is printed. `down > 0` alone means: lies on the floor. Code that looks for a player who can act only has to check `down`.

## Net

- `code.js`: connection data <-> short text. Only known fields in a strict form reach the SDP.
- `link.js`: WebRTC without STUN or TURN, so it works only in the same network. Channel `sure` is ordered, `fast` may lose data.
- `snapshot.js`: state <-> list of numbers. `drift` moves the picture on between two snapshots.
- `qr.js`: draws and reads QR codes.

The phone that invites runs the sim (host). The other one (guest) sends its input 40 times a second and shows snapshots, 30 a second. Messages: `hi` (version), `start`, `e` (events), `s` (snapshot), `i` (input), `pause`, `resume`, `again`, `bye`. The number of a snapshot counts on over a rematch, so late packets of the old match are ignored.

## View

`view.render(state, dt, { humans })`, `view.event(event)`, `view.setCamera({ turned })`. `place.js` builds the roof and the city, `figure.js` the clones, `post.js` the glow. A vertex colour from `glow()` in `geo.js` shines by itself. The movements (`anim*.js`) come from Handball Mega Spiel. With "reduced motion" there is no shaking and no flying parts. A slow device loses shadows and the glow (`lower`).

## Test parameters

`?seed=5`, `?seconds=20`, `?quality=low`. `window.__game` has `state`, `mode`, `manual(true)` and `run(seconds)`.
