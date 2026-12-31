# Rabatz

Illegal clone handball in five arenas of a neon city. Five runners and a keeper per crew, electric walls, no referee. For adults: there is blood.

- **Alone** on a tour against five crews: easy, pro or bloodbath. A 3D map of the city leads to the arenas, and a helicopter flies you in
- **Last shift** (prototype): one thumb pushes the crew behind a barricade. It throws by itself, gates make it larger or faster, up to a ball railgun. Three levels, each with its own foes, dangers and boss
- **Two phones** in the same Wi-Fi or hotspot, directly connected with two QR codes, without a server

Hold the phone upright. You always play upwards, also on the second phone. A match takes about three minutes.

## Rules

- At the start the ball shoots up in the middle. Whoever catches it has it. After a goal the crew that let it in has the kick-off.
- Run straight ahead and you get faster, most of all with the ball. The turquoise slings at the side throw you along the field.
- Point the stick at a side wall at an angle and pass: the ball bounces to a mate.
- The ball overheats after 4 seconds in one hand.
- Only a jump leads into the goal area. A goal from behind the dashed line counts 2.
- A ram knocks an opponent down and costs armour. Whoever flies into the wall gets a shock.
- A fully charged throw knocks down everybody in its way.
- Without armour a clone is scrap. The printer sends a new one after 6 seconds, until then the crew is one short.
- Hits, passes, saves and above all the six coils fill your bar. A full bar means 7 seconds of Rabatz: faster, harder, unstoppable.
- Holograms hold power-ups: a stim, a wrecking ball, oil for the other crew, and five more to unlock.
- Every arena has one danger of its own: ice, a train, fire from the floor, or a show that changes the rule.
- A win opens the next arena, a power-up and a piece of gear. Stars unlock the rest. Nothing is ever taken away.
- After a draw the next goal wins.

## Controls

| | Move and aim | Pass / switch | Throw / ram |
|---|---|---|---|
| Touch | left thumb, anywhere | dark button | bright button, hold for power |
| Keyboard | WASD or arrows | F or O | G or P |
| Bluetooth controller | stick | bottom button | right or left button |

## Run it

    npm ci
    npm run dev      # http://localhost:8080
    npm test

Phones allow the camera only on `https` pages. Without a camera, send the code as text ("copy code", "paste code").

## Why no direct Bluetooth between phones?

Safari on the iPhone does not give web pages access to Bluetooth. WebRTC in the same Wi-Fi or hotspot needs no server either. A later native app could use Bluetooth itself.

## Credits

Code: MIT. The skeleton and its movements come from Handball Mega Spiel by the same owner. Libraries: three.js (MIT), qrcode-generator (MIT), jsQR (Apache 2.0). Recordings: CC0, see `src/audio/samples/CREDITS.md`.
