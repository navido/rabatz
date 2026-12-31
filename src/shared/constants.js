// Shared by all parts. Units: metres and seconds. See docs/architecture.md.
export const STEP = 1 / 60;
export const FIELD = { x: 33, z: 18 };          // half length and half width, the electric walls stand there
export const GOAL = { half: 2.5, height: 2.3 }; // half width and height of the opening
export const AREA = 6.5;                        // radius of the goal area
export const FAR = 12.5;                        // a goal from further away counts twice
export const WINDUP = 0.2;                      // seconds from the start of a throw until the ball is gone
export const HOT = 4;                           // seconds a player may hold the ball
export const MATCH_SECONDS = 150;
export const GOLDEN_SECONDS = 45;               // extra time after a draw
export const COILS = [-15, 0, 15].flatMap((x) => [{ x, z: -FIELD.z }, { x, z: FIELD.z }]);
export const COIL_REACH = 1.5;
export const BANK = 0.8;                       // how much of its speed the ball keeps at a side wall
export const SLINGS = [-4, 4].flatMap((x) => [{ x, z: -FIELD.z }, { x, z: FIELD.z }]); // catapults in the side walls, the same after a turn by 180 degrees
export const SLING = { half: 1.3, reach: 1.3 }; // half length along the wall, distance from the wall
export const ITEMS = ['stim', 'wreck', 'oil'];   // power-ups that are there from the start
export const ALL_ITEMS = [...ITEMS, 'weld', 'magnet', 'wave', 'over', 'jam']; // the others are rewards of the tour
export const PER_TEAM = 6;                      // 0 = keeper, then five runners
export const PLAYERS = PER_TEAM * 2;
export const LEFT = 0, RIGHT = 1;               // team 0 plays towards +x, team 1 towards -x
export const attackDir = (team) => (team === LEFT ? 1 : -1);
export const teamOf = (id) => (id < PER_TEAM ? LEFT : RIGHT);
export const ARMOUR = 100;                      // of a fresh clone
export const PRINT = 6;                         // seconds until the next clone is printed
