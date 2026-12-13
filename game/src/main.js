// Lumen Maze: bootstrap, game loop, screens and best times.
// Play it: open index.html in a desktop browser (or `node serve.ts` and
// open http://localhost:8080). Screenshots: ?shot=start|play|key|end&seed=7
// stages a deterministic scene from the real rules.
import { LEVELS, STAGE_H, STAGE_W, STEP } from './config.js';
import { World, EVENT_COIN, EVENT_KEY, EVENT_SENTINEL, EVENT_WIN } from './world.js';
import { Input } from './input.js';
import { Renderer, formatTime } from './render.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'lumen-maze-best-v1';

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Best times are a bonus: the game plays on without them.
  }
}

function newWorld(levelIndex, seed) {
  return new World(levelIndex, seed);
}

const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const renderer = new Renderer();
const sfx = new Sfx();

/** Fit the 1280x720 stage into the window, keeping its aspect. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  canvas.style.width = `${Math.floor(STAGE_W * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// App state. `now` is milliseconds, used by pulsing animations.
let s;
if (shotName) {
  s = stageShot(shotName, seed);
  s.now = 12000; // fixed, so the same seed always renders the same frame
  s.seed = seed;
  renderer.render(ctx, s);
  document.title = `Lumen Maze — shot ${shotName}`;
  window.__game = s;
} else {
  s = {
    world: newWorld(0, seed),
    screen: 'title',
    levelIndex: 0,
    totalScore: 0,
    best: loadBest(),
    muted: false,
    seed,
    now: 0,
  };
  s.sfx = sfx;
  startLoop();
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function toMazeCell(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) / (rect.width / STAGE_W);
  const sy = (clientY - rect.top) / (rect.height / STAGE_H);
  const w = s.world;
  const size = w.cell * Math.max(w.cols, w.rows);
  const ox = 48 + (596 - w.cell * w.cols) / 2;
  const oy = 92 + (596 - size) / 2;
  const mx = sx - ox;
  const my = sy - oy;
  if (mx < 0 || my < 0 || mx >= w.cell * w.cols || my >= w.cell * w.rows) return null;
  return { x: Math.floor(mx / w.cell), y: Math.floor(my / w.cell) };
}

const input = new Input(canvas, toMazeCell);

function startLevel(levelIndex) {
  s.levelIndex = levelIndex;
  s.world = newWorld(levelIndex, s.seed + levelIndex * 131);
  s.screen = 'play';
  announce(`Level ${levelIndex + 1}: ${LEVELS[levelIndex].name}. Find the exit.`);
}

function startLoop() {
  let last = performance.now();
  let acc = 0;
  function frame(nowMs) {
    s.now = nowMs;
    const dt = Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    sfx.unlock();
    for (const action of input.drainActions()) {
      if (typeof action === 'string') handleAction(action);
      else if (action.type === 'goto') handleGoto(action.cell);
    }
    if (s.screen === 'play') {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const events = s.world.step(STEP, input.moveVector());
        if (events & EVENT_COIN) sfx.coin();
        if (events & EVENT_KEY) sfx.key();
        if (events & EVENT_SENTINEL) sfx.bump();
        if (events & EVENT_WIN) {
          const w = s.world;
          const prev = s.best[s.levelIndex];
          if (!prev || w.winTime < prev) {
            s.best[s.levelIndex] = Math.round(w.winTime * 10) / 10;
            saveBest(s.best);
          }
          s.screen = 'win';
          sfx.win();
          announce(`Level complete in ${formatTime(w.winTime)}.`);
        }
      }
    }
    renderer.render(ctx, s);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function handleAction(action) {
  if (action === 'mute') {
    s.muted = !s.muted;
    sfx.muted = s.muted;
    return;
  }
  if (action === 'pause') {
    if (s.screen === 'play') s.screen = 'paused';
    else if (s.screen === 'paused') s.screen = 'play';
    return;
  }
  if (action === 'restart') {
    if (s.screen === 'play' || s.screen === 'paused' || s.screen === 'win') {
      startLevel(s.levelIndex);
    }
    return;
  }
  if (action === 'confirm') {
    if (s.screen === 'title') startLevel(0);
    else if (s.screen === 'win') {
      s.totalScore += s.world.score;
      if (s.levelIndex + 1 >= LEVELS.length) {
        s.totalScore = 0;
        s.world = newWorld(0, s.seed);
        s.levelIndex = 0;
        s.screen = 'title';
      } else {
        startLevel(s.levelIndex + 1);
      }
    }
    return;
  }
  if (action === 'next' && s.screen === 'win') handleAction('confirm');
}

function handleGoto(cell) {
  if (s.screen === 'title') {
    startLevel(0);
    return;
  }
  if (s.screen === 'win') {
    handleAction('confirm');
    return;
  }
  if (s.screen === 'play') s.world.setAutoTarget(cell);
}

window.__game = s;
