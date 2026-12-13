// Maze generation (recursive backtracker) and grid pathfinding.
// A maze is cols x rows cells; walls live between cells.
// walls[y][x] is a bitmask: 1 = north, 2 = east, 4 = south, 8 = west.
import { shuffle, randInt } from './random.js';

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
const DIRS = [
  { dx: 0, dy: -1, bit: N, opp: S },
  { dx: 1, dy: 0, bit: E, opp: W },
  { dx: 0, dy: 1, bit: S, opp: N },
  { dx: -1, dy: 0, bit: W, opp: E },
];

/** Build a perfect maze (every cell reachable, no loops) with a seeded rng. */
export function generateMaze(cols, rows, rng) {
  const walls = Array.from({ length: rows }, () => new Array(cols).fill(N | E | S | W));
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [{ x: 0, y: 0 }];
  visited[0][0] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = shuffle(
      rng,
      DIRS.filter((d) => {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited[ny][nx];
      }),
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[0];
    const nx = cur.x + d.dx;
    const ny = cur.y + d.dy;
    walls[cur.y][cur.x] &= ~d.bit;
    walls[ny][nx] &= ~d.opp;
    visited[ny][nx] = true;
    stack.push({ x: nx, y: ny });
  }
  // Knock a few extra doors so the maze has loops and alternate routes.
  const extra = Math.floor((cols * rows) / 18);
  for (let i = 0; i < extra; i += 1) {
    const x = randInt(rng, cols - 1);
    const y = randInt(rng, rows);
    if (walls[y][x] & E) {
      walls[y][x] &= ~E;
      walls[y][x + 1] &= ~W;
    }
  }
  return walls;
}

/** Whether a wall blocks moving from cell (x, y) in direction bit. */
export function hasWall(walls, x, y, bit) {
  return (walls[y][x] & bit) !== 0;
}

/** Neighbours of a cell you can walk to (no wall between). */
export function openNeighbours(walls, cols, rows, x, y) {
  const out = [];
  for (const d of DIRS) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
    if ((walls[y][x] & d.bit) === 0) out.push({ x: nx, y: ny });
  }
  return out;
}

/**
 * Breadth-first distances from (sx, sy) over open cells.
 * Returns a rows x cols grid of distances, -1 where unreachable.
 */
export function bfsDistances(walls, cols, rows, sx, sy) {
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  dist[sy][sx] = 0;
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const nb of openNeighbours(walls, cols, rows, cur.x, cur.y)) {
      if (dist[nb.y][nb.x] < 0) {
        dist[nb.y][nb.x] = dist[cur.y][cur.x] + 1;
        queue.push(nb);
      }
    }
  }
  return dist;
}

/**
 * Shortest open path from (sx, sy) to (tx, ty) as a list of cells, start
 * included, target last; empty when there is none.
 */
export function bfsPath(walls, cols, rows, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  seen[sy][sx] = true;
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const nb of openNeighbours(walls, cols, rows, cur.x, cur.y)) {
      if (seen[nb.y][nb.x]) continue;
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

/** The cell farthest (by walk distance) from (sx, sy). */
export function farthestCell(walls, cols, rows, sx, sy) {
  const dist = bfsDistances(walls, cols, rows, sx, sy);
  let best = { x: sx, y: sy };
  let bestD = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (dist[y][x] > bestD) {
        bestD = dist[y][x];
        best = { x, y };
      }
    }
  }
  return best;
}

/** All dead ends (cells with a single open neighbour), shuffled. */
export function deadEnds(walls, cols, rows, rng) {
  const out = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (openNeighbours(walls, cols, rows, x, y).length === 1) out.push({ x, y });
    }
  }
  return shuffle(rng, out);
}
