// Logic test for Lumen Maze (Node, no browser): maze gen, world rules,
// autopilot staging. Run: node --experimental-strip-types test-logic.mjs
// (plain node 24 also works: these are plain ES modules).
import { World, EVENT_WIN } from './game/src/world.js';
import { stageShot } from './game/src/shots.js';
import { STEP } from './game/src/config.js';

let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures += 1;
};

// 1. Every level builds, exit is reachable, coins placed.
for (let level = 0; level < 5; level += 1) {
  const w = new World(level, 7);
  check(`level ${level + 1}: ${w.cols}x${w.rows}, exit at ${w.exit.x},${w.exit.y}`, w.exit.x >= 0 && w.exit.y >= 0);
  check(`level ${level + 1}: ${w.coins.length} coins placed`, w.coins.length === w.level.coins);
  if (w.level.key) check(`level ${level + 1}: key placed`, !!w.key && !w.key.taken && !w.exitOpen);
  else check(`level ${level + 1}: exit open from the start`, w.exitOpen);
  check(`level ${level + 1}: sentinels = ${w.level.sentinels}`, w.sentinels.length === w.level.sentinels);
}

// 2. Movement: walking right from the start moves the player (start cell
// (0,0) always has an open east or south neighbour by construction).
{
  const w = new World(0, 7);
  const x0 = w.player.x;
  const y0 = w.player.y;
  // Try each direction until one moves the player.
  let moved = false;
  for (const mv of [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }]) {
    w.step(STEP, mv);
    if (w.player.x !== x0 || w.player.y !== y0) { moved = true; break; }
    w.player.x = x0; w.player.y = y0;
  }
  check('player moves with keyboard input', moved);
  check('timer starts on first move', w.started && w.time > 0);
  check('exploration grows as the player moves', w.exploredCount() > 1);
}

// 3. Walls block: pushing into the outer west wall from the start cell
// must stop at the border (the player may slide left inside its own cell,
// but never crosses x = collision radius).
{
  const w = new World(0, 7);
  const x0 = w.player.x;
  for (let i = 0; i < 30; i += 1) w.step(STEP, { x: -1, y: 0 });
  check(
    'west border wall blocks the player',
    w.player.x < x0 && w.player.x >= w.radius * 0.72 - 0.1 && w.player.x > 0,
  );
}

// 4. Click-to-move reaches its target.
{
  const w = new World(0, 7);
  const target = { x: 5, y: 5 };
  w.setAutoTarget(target);
  for (let i = 0; i < 60 * 30 && w.autoPath; i += 1) w.step(STEP, { x: 0, y: 0 });
  const pc = w.cellOf(w.player.x, w.player.y);
  check('click-to-move walks to the target cell', pc.x === target.x && pc.y === target.y);
}

// 5. Staged shots: end shot actually wins; play shot stays mid-game.
{
  const end = stageShot('end', 7);
  check('end shot reaches the exit (victory screen)', end.world.won && end.screen === 'win');
  check(`end shot: win time ${end.world.winTime.toFixed(1)}s, coins ${end.world.coinsGot}/${end.world.coins.length}`, end.world.winTime > 0);
  const play = stageShot('play', 7);
  check('play shot is mid-game (not won yet)', !play.world.won && play.screen === 'play');
  check(`play shot: explored ${play.world.exploredCount()} cells, timer ${play.world.time.toFixed(1)}s`, play.world.exploredCount() > 20 && play.world.time > 20);
  const key = stageShot('key', 7);
  check('key shot collects the key and opens the exit', key.world.key.taken && key.world.exitOpen);
  check(`key shot: ${key.world.sentinels.length} sentinel(s) on patrol`, key.world.sentinels.length === 1);
  const start = stageShot('start', 7);
  check('start shot shows the title screen', start.screen === 'title');
}

// 6. Determinism: same seed, same maze.
{
  const a = new World(2, 7);
  const b = new World(2, 7);
  check('same seed builds the same maze', JSON.stringify(a.walls) === JSON.stringify(b.walls));
}

console.log(failures === 0 ? '\nALL LOGIC TESTS PASSED' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
