// Lumen Maze: the world — one level's maze, player, coins, key, sentinels,
// fog-of-war exploration, timer and score. Pure logic, no drawing, no DOM.
import {
  CLEAR_SCORE,
  COIN_SCORE,
  KEY_SCORE,
  LIGHT_RADIUS,
  LEVELS,
  MAZE_AREA,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SENTINEL_PENALTY,
  SPEED_BONUS_PER_SEC,
} from './config.js';
import { mulberry32, randInt } from './random.js';
import { bfsDistances, bfsPath, deadEnds, farthestCell, generateMaze, hasWall, openNeighbours, N, E, S, W } from './maze.js';

export const EVENT_NONE = 0;
export const EVENT_COIN = 1;
export const EVENT_KEY = 2;
export const EVENT_WIN = 4;
export const EVENT_SENTINEL = 8;
export const EVENT_START = 16;

const SENTINEL_SPEED = 2.3; // cells per second along its patrol path

export class World {
  constructor(levelIndex, seed) {
    this.levelIndex = levelIndex;
    this.level = LEVELS[levelIndex];
    this.seed = seed;
    this.cols = this.level.cols;
    this.rows = this.level.rows;
    this.cell = MAZE_AREA / Math.max(this.cols, this.rows);
    this.rng = mulberry32((seed + levelIndex * 7919) >>> 0);
    this.walls = generateMaze(this.cols, this.rows, this.rng);
    this.start = { x: 0, y: 0 };
    this.exit = farthestCell(this.walls, this.cols, this.rows, 0, 0);
    this.exitOpen = !this.level.key;
    this.player = { x: this.cell / 2, y: this.cell / 2 };
    this.radius = this.cell * PLAYER_RADIUS;
    this.explored = new Uint8Array(this.cols * this.rows);
    this.coins = this.placeCoins();
    this.key = this.level.key ? this.placeKey() : null;
    this.sentinels = this.placeSentinels();
    this.autoPath = null; // click-to-move: remaining cells to walk, centres
    this.time = 0;
    this.started = false;
    this.won = false;
    this.winTime = 0;
    this.score = 0;
    this.coinsGot = 0;
    this.particles = [];
    this.flash = 0;
    this.message = '';
    this.messageT = 0;
    this.markExplored();
  }

  placeCoins() {
    const spots = deadEnds(this.walls, this.cols, this.rows, this.rng).filter(
      (c) => !(c.x === 0 && c.y === 0) && !(c.x === this.exit.x && c.y === this.exit.y),
    );
    const coins = [];
    const need = this.level.coins;
    for (let i = 0; i < need && i < spots.length; i += 1) {
      coins.push({ x: spots[i].x, y: spots[i].y, taken: false });
    }
    // A maze this small always has enough dead ends, but never leave it short.
    let guard = 0;
    while (coins.length < need && guard < 500) {
      guard += 1;
      const x = randInt(this.rng, this.cols);
      const y = randInt(this.rng, this.rows);
      if ((x === 0 && y === 0) || (x === this.exit.x && y === this.exit.y)) continue;
      if (coins.some((c) => c.x === x && c.y === y)) continue;
      coins.push({ x, y, taken: false });
    }
    return coins;
  }

  placeKey() {
    const dist = bfsDistances(this.walls, this.cols, this.rows, 0, 0);
    let best = null;
    let bestD = -1;
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        if (x === this.exit.x && y === this.exit.y) continue;
        if (dist[y][x] > bestD && dist[y][x] > 0) {
          bestD = dist[y][x];
          best = { x, y };
        }
      }
    }
    // The key sits at the second-farthest spot, not on the exit itself.
    const d2 = bfsDistances(this.walls, this.cols, this.rows, this.exit.x, this.exit.y);
    let key = best;
    let keyD = -1;
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        if (x === 0 && y === 0) continue;
        if (x === this.exit.x && y === this.exit.y) continue;
        if (d2[y][x] > keyD) {
          keyD = d2[y][x];
          key = { x, y };
        }
      }
    }
    return { ...key, taken: false };
  }

  placeSentinels() {
    const out = [];
    for (let i = 0; i < this.level.sentinels; i += 1) {
      const a = { x: randInt(this.rng, this.cols), y: randInt(this.rng, this.rows) };
      const b = farthestCell(this.walls, this.cols, this.rows, a.x, a.y);
      const path = bfsPath(this.walls, this.cols, this.rows, a.x, a.y, b.x, b.y);
      if (path.length < 4) continue;
      out.push({ path, seg: 0, t: 0, dir: 1, x: (a.x + 0.5) * this.cell, y: (a.y + 0.5) * this.cell });
    }
    return out;
  }

  cellOf(px, py) {
    return { x: Math.floor(px / this.cell), y: Math.floor(py / this.cell) };
  }

  centreOf(cell) {
    return { x: (cell.x + 0.5) * this.cell, y: (cell.y + 0.5) * this.cell };
  }

  markExplored() {
    const pc = this.cellOf(this.player.x, this.player.y);
    const r = LIGHT_RADIUS;
    for (let y = Math.max(0, Math.floor(pc.y - r)); y <= Math.min(this.rows - 1, Math.ceil(pc.y + r)); y += 1) {
      for (let x = Math.max(0, Math.floor(pc.x - r)); x <= Math.min(this.cols - 1, Math.ceil(pc.x + r)); x += 1) {
        const dx = x + 0.5 - (pc.x + 0.5);
        const dy = y + 0.5 - (pc.y + 0.5);
        if (dx * dx + dy * dy <= r * r) this.explored[y * this.cols + x] = 1;
      }
    }
  }

  exploredCount() {
    let n = 0;
    for (let i = 0; i < this.explored.length; i += 1) n += this.explored[i];
    return n;
  }

  /** Click-to-move: walk the shortest open path to a cell. */
  setAutoTarget(cell) {
    const pc = this.cellOf(this.player.x, this.player.y);
    const path = bfsPath(this.walls, this.cols, this.rows, pc.x, pc.y, cell.x, cell.y);
    this.autoPath = path.length > 1 ? path.slice(1) : null;
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.4 + this.rng() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.5 + this.rng() * 0.4,
        max: 0.9,
        color,
        size: 2 + this.rng() * 3,
      });
    }
  }

  say(text, seconds = 2.2) {
    this.message = text;
    this.messageT = seconds;
  }

  /** One fixed step. `move` is {x, y} in [-1, 1] (keyboard), ignored while auto-walking. Returns an event bitmask. */
  step(dt, move) {
    let events = EVENT_NONE;
    if (this.won) {
      this.updateParticles(dt);
      return events;
    }
    // Auto-walk follows its path one axis at a time (corridors are axis
    // aligned, so this never wedges the player into a corner); any keyboard
    // input cancels it.
    let mx = move.x;
    let my = move.y;
    if (this.autoPath && this.autoPath.length > 0) {
      if (mx !== 0 || my !== 0) {
        this.autoPath = null;
      } else {
        const target = this.centreOf(this.autoPath[0]);
        const dx = target.x - this.player.x;
        const dy = target.y - this.player.y;
        if (Math.abs(dx) <= 3 && Math.abs(dy) <= 3) {
          this.autoPath.shift();
        } else if (Math.abs(dx) > Math.abs(dy)) {
          mx = Math.sign(dx);
          my = 0;
        } else {
          mx = 0;
          my = Math.sign(dy);
        }
      }
    } else if (this.autoPath) {
      this.autoPath = null;
    }
    const moving = mx !== 0 || my !== 0;
    if (moving && !this.started) {
      this.started = true;
      events |= EVENT_START;
    }
    if (moving) {
      const len = Math.hypot(mx, my) || 1;
      const speed = PLAYER_SPEED * this.cell;
      this.movePlayer((mx / len) * speed * dt, 0);
      this.movePlayer(0, (my / len) * speed * dt);
      this.markExplored();
    }
    if (this.started) this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.flash > 0) this.flash -= dt;

    // Coins.
    const pc = this.cellOf(this.player.x, this.player.y);
    for (const coin of this.coins) {
      if (coin.taken) continue;
      const c = this.centreOf(coin);
      if (Math.hypot(c.x - this.player.x, c.y - this.player.y) < this.cell * 0.45) {
        coin.taken = true;
        this.coinsGot += 1;
        this.score += COIN_SCORE;
        this.burst(c.x, c.y, '#facc15', 12, 90);
        events |= EVENT_COIN;
      }
    }
    // Key.
    if (this.key && !this.key.taken) {
      const c = this.centreOf(this.key);
      if (Math.hypot(c.x - this.player.x, c.y - this.player.y) < this.cell * 0.45) {
        this.key.taken = true;
        this.exitOpen = true;
        this.score += KEY_SCORE;
        this.burst(c.x, c.y, '#f472b6', 16, 110);
        this.say('Key found — the exit is open!');
        events |= EVENT_KEY;
      }
    }
    // Sentinels patrol, and touching one sends the player home.
    for (const s of this.sentinels) this.stepSentinel(s, dt);
    for (const s of this.sentinels) {
      if (Math.hypot(s.x - this.player.x, s.y - this.player.y) < this.cell * 0.55) {
        this.player.x = this.cell / 2;
        this.player.y = this.cell / 2;
        this.autoPath = null;
        this.time += SENTINEL_PENALTY;
        this.flash = 0.45;
        this.burst(this.player.x, this.player.y, '#f87171', 18, 130);
        this.say(`Caught by a sentinel! +${SENTINEL_PENALTY}s`);
        events |= EVENT_SENTINEL;
        break;
      }
    }
    // Exit.
    const e = this.centreOf(this.exit);
    if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < this.cell * 0.42) {
      if (!this.exitOpen) {
        this.say('The exit is locked — find the key first!');
      } else {
        this.won = true;
        this.winTime = this.time;
        const speedBonus = Math.max(0, Math.round((this.level.par - this.time) * SPEED_BONUS_PER_SEC));
        this.score += CLEAR_SCORE + speedBonus;
        this.burst(e.x, e.y, '#34d399', 26, 150);
        this.burst(e.x, e.y, '#fcd34d', 14, 110);
        events |= EVENT_WIN;
      }
    }
    this.updateParticles(dt);
    return events;
  }

  stepSentinel(s, dt) {
    if (s.path.length < 2) return;
    const speed = SENTINEL_SPEED * this.cell;
    let remain = speed * dt;
    while (remain > 0) {
      const from = s.path[s.seg];
      const to = s.path[s.seg + s.dir];
      if (!to) {
        s.dir *= -1;
        continue;
      }
      const a = this.centreOf(from);
      const b = this.centreOf(to);
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      const done = segLen * s.t;
      const next = done + remain;
      if (next >= segLen) {
        remain = next - segLen;
        s.seg += s.dir;
        s.t = 0;
        if (s.seg + s.dir < 0 || s.seg + s.dir >= s.path.length) s.dir *= -1;
      } else {
        s.t = next / segLen;
        remain = 0;
      }
    }
    const from = s.path[s.seg];
    const to = s.path[s.seg + s.dir] ?? from;
    const a = this.centreOf(from);
    const b = this.centreOf(to);
    s.x = a.x + (b.x - a.x) * s.t;
    s.y = a.y + (b.y - a.y) * s.t;
  }

  /** Circle-vs-maze-walls: move one axis, clamp at any wall the circle meets.
   *  The collision circle is a little smaller than the drawn orb, so the
   *  player slides along walls instead of wedging into corners. For each
   *  direction the check is the wall the leading edge is about to cross:
   *  the east wall of the column the right edge is in, the west wall of
   *  the column the left edge is in, and likewise for the rows. */
  movePlayer(dx, dy) {
    const r = this.radius * 0.72;
    const w = this.cols * this.cell;
    const h = this.rows * this.cell;
    if (dx !== 0) {
      let nx = this.player.x + dx;
      const top = this.player.y - r;
      const bottom = this.player.y + r;
      const row0 = Math.max(0, Math.floor(top / this.cell));
      const row1 = Math.min(this.rows - 1, Math.floor(bottom / this.cell));
      if (dx > 0) {
        const edge = nx + r;
        const col = Math.floor(edge / this.cell);
        if (col >= this.cols) {
          nx = w - r - 0.01;
        } else {
          for (let y = row0; y <= row1; y += 1) {
            if (hasWall(this.walls, col, y, E)) {
              nx = Math.min(nx, (col + 1) * this.cell - r - 0.01);
              break;
            }
          }
        }
      } else {
        const edge = nx - r;
        const col = Math.floor(edge / this.cell);
        if (col < 0) {
          nx = r + 0.01;
        } else if (col > 0) {
          for (let y = row0; y <= row1; y += 1) {
            if (hasWall(this.walls, col - 1, y, E)) {
              nx = Math.max(nx, col * this.cell + r + 0.01);
              break;
            }
          }
        }
      }
      this.player.x = nx;
    }
    if (dy !== 0) {
      let ny = this.player.y + dy;
      const left = this.player.x - r;
      const right = this.player.x + r;
      const col0 = Math.max(0, Math.floor(left / this.cell));
      const col1 = Math.min(this.cols - 1, Math.floor(right / this.cell));
      if (dy > 0) {
        const edge = ny + r;
        const row = Math.floor(edge / this.cell);
        if (row >= this.rows) {
          ny = h - r - 0.01;
        } else {
          for (let x = col0; x <= col1; x += 1) {
            if (hasWall(this.walls, x, row, S)) {
              ny = Math.min(ny, (row + 1) * this.cell - r - 0.01);
              break;
            }
          }
        }
      } else {
        const edge = ny - r;
        const row = Math.floor(edge / this.cell);
        if (row < 0) {
          ny = r + 0.01;
        } else if (row > 0) {
          for (let x = col0; x <= col1; x += 1) {
            if (hasWall(this.walls, x, row - 1, S)) {
              ny = Math.max(ny, row * this.cell + r + 0.01);
              break;
            }
          }
        }
      }
      this.player.y = ny;
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** Cells the player can see right now (for the light radius). */
  visibleSet() {
    const pc = this.cellOf(this.player.x, this.player.y);
    const out = new Set();
    const r = LIGHT_RADIUS;
    for (let y = Math.max(0, Math.floor(pc.y - r)); y <= Math.min(this.rows - 1, Math.ceil(pc.y + r)); y += 1) {
      for (let x = Math.max(0, Math.floor(pc.x - r)); x <= Math.min(this.cols - 1, Math.ceil(pc.x + r)); x += 1) {
        const dx = x + 0.5 - (pc.x + 0.5);
        const dy = y + 0.5 - (pc.y + 0.5);
        if (dx * dx + dy * dy <= r * r) out.add(y * this.cols + x);
      }
    }
    return out;
  }
}
