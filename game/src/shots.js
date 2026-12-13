// Screenshot scenes behind ?shot=start|play|key|end.
// Each one plays the real rules forward from a fresh world for a fixed number
// of steps, steered by a simple autopilot (BFS to the nearest coin, the key,
// or the nearest unexplored frontier), so the frame is what a short game
// really looks like — and the same seed always gives the same frame.
import { STEP } from './config.js';
import { World, EVENT_WIN } from './world.js';
import { openNeighbours } from './maze.js';

/** BFS path that never steps on the exit cell (so a staged scene cannot win by accident). */
function pathAvoidingExit(world, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const { cols, rows, walls, exit } = world;
  const prev = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  seen[sy][sx] = true;
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const nb of openNeighbours(walls, cols, rows, cur.x, cur.y)) {
      if (seen[nb.y][nb.x]) continue;
      if (nb.x === exit.x && nb.y === exit.y) continue;
      seen[nb.y][nb.x] = true;
      prev[nb.y][nb.x] = cur;
      if (nb.x === tx && nb.y === ty) {
        const path = [{ x: tx, y: ty }];
        let at = cur;
        while (at !== null) {
          path.push(at);
          at = prev[at.y][at.x];
        }
        return path.reverse();
      }
      queue.push(nb);
    }
  }
  return [];
}

/** Distance (BFS steps, exit cell blocked) from the player to a cell, or Infinity. */
function distanceTo(world, tx, ty) {
  const pc = world.cellOf(world.player.x, world.player.y);
  const path = pathAvoidingExit(world, pc.x, pc.y, tx, ty);
  return path.length === 0 ? Infinity : path.length - 1;
}

function nearestFrontierCells(world, limit) {
  // Explored cells that touch an unexplored one: exploring them fills the
  // map, which is what the screenshots must show. Nearest first.
  const pc = world.cellOf(world.player.x, world.player.y);
  const out = [];
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      if (x === pc.x && y === pc.y) continue;
      if (!world.explored[y * world.cols + x]) continue;
      const touchesDark = openNeighbours(world.walls, world.cols, world.rows, x, y).some(
        (nb) => !world.explored[nb.y * world.cols + nb.x],
      );
      if (!touchesDark) continue;
      const d = distanceTo(world, x, y);
      if (Number.isFinite(d)) out.push({ cell: { x, y }, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, limit).map((o) => o.cell);
}

/**
 * The autopilot's candidates, nearest first: the key, then coins, then the
 * nearest frontier cells, then (only when winning is wanted) the exit.
 * A candidate counts only when a path to it exists that never steps on the
 * exit cell, so a staged scene cannot win by accident.
 */
function candidates(world, allowExit) {
  const pc = world.cellOf(world.player.x, world.player.y);
  const list = [];
  if (world.key && !world.key.taken) list.push(world.key);
  for (const coin of world.coins) {
    if (!coin.taken) list.push(coin);
  }
  const ranked = list
    .filter((c) => !(c.x === pc.x && c.y === pc.y))
    .map((c) => ({ cell: c, d: distanceTo(world, c.x, c.y) }))
    .filter((o) => Number.isFinite(o.d))
    .sort((a, b) => a.d - b.d)
    .map((o) => o.cell);
  ranked.push(...nearestFrontierCells(world, 5));
  if (allowExit) ranked.push(world.exit);
  return ranked;
}

/** Steer one fixed step: keep an auto-path, or pick a new target. */
function autopilotStep(world, allowExit) {
  if (world.autoPath && world.autoPath.length > 0) return;
  const pc = world.cellOf(world.player.x, world.player.y);
  for (const target of candidates(world, allowExit)) {
    if (allowExit && target === world.exit) {
      world.setAutoTarget(target);
      return;
    }
    const path = pathAvoidingExit(world, pc.x, pc.y, target.x, target.y);
    if (path.length > 1) {
      world.autoPath = path.slice(1);
      return;
    }
  }
}

function runFor(world, seconds, allowExit) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.won) break;
    autopilotStep(world, allowExit);
    if (world.step(STEP, { x: 0, y: 0 }) & EVENT_WIN) break;
  }
}

/**
 * Stage a named scene and return the app state to render.
 * start: title over a briefly explored level 1.
 * play: mid-game on level 2, map half filled, timer running.
 * key: level 4, key collected, exit open, a sentinel on patrol.
 * end: level 1 played to the exit, victory screen.
 */
export function stageShot(name, seed) {
  if (name === 'play') {
    const world = new World(1, seed);
    runFor(world, 22, false);
    return { world, screen: 'play', levelIndex: 1, totalScore: 0, best: {}, muted: true };
  }
  if (name === 'key') {
    const world = new World(3, seed);
    runFor(world, 34, false);
    return { world, screen: 'play', levelIndex: 3, totalScore: 0, best: {}, muted: true };
  }
  if (name === 'end') {
    const world = new World(0, seed);
    runFor(world, 300, true);
    return { world, screen: world.won ? 'win' : 'play', levelIndex: 0, totalScore: 0, best: {}, muted: true };
  }
  const world = new World(0, seed);
  runFor(world, 4, false);
  return { world, screen: 'title', levelIndex: 0, totalScore: 0, best: {}, muted: true };
}
