// Lumen Maze: every number the game shares, in one place.
// Canvas is a fixed 1280x720 stage; the page scales it to fit the window.

// Logical stage size (the screenshots are 1280x720).
export const STAGE_W = 1280;
export const STAGE_H = 720;

// Maze area on the stage (left) and the side panel (right).
export const MAZE_X = 48;
export const MAZE_Y = 92;
export const MAZE_AREA = 596;
export const PANEL_X = 700;
export const PANEL_W = 532;

// Movement: cells per second, and the player's radius as a fraction of a cell.
export const PLAYER_SPEED = 4.6;
export const PLAYER_RADIUS = 0.3;
// How far the light reaches, in cells: explored cells stay faintly visible.
export const LIGHT_RADIUS = 4.6;
// Fixed simulation step, seconds.
export const STEP = 1 / 60;

// One level: maze size in cells (odd), coins, whether the exit is locked
// behind a key, and how many sentinels patrol it.
export const LEVELS = [
  { name: 'First Light', cols: 13, rows: 13, coins: 5, key: false, sentinels: 0, par: 45 },
  { name: 'Winding Dark', cols: 15, rows: 15, coins: 6, key: false, sentinels: 0, par: 60 },
  { name: 'The Locked Gate', cols: 17, rows: 17, coins: 7, key: true, sentinels: 0, par: 80 },
  { name: 'Sentinel Watch', cols: 19, rows: 19, coins: 8, key: true, sentinels: 1, par: 100 },
  { name: 'Heart of the Maze', cols: 21, rows: 21, coins: 10, key: true, sentinels: 2, par: 130 },
];

// Scoring.
export const COIN_SCORE = 100;
export const KEY_SCORE = 150;
export const CLEAR_SCORE = 500;
export const SPEED_BONUS_PER_SEC = 10;

// Sentinel touch: seconds added to the clock and the player sent home.
export const SENTINEL_PENALTY = 5;

// Colours.
export const COLORS = {
  bg: '#0a0f1e',
  bgGlow: '#101a33',
  floor: '#141d33',
  floorAlt: '#111827',
  wall: '#2dd4bf',
  wallDim: '#155e63',
  wallEdge: '#5eead4',
  player: '#fbbf24',
  playerCore: '#fff7d6',
  exit: '#34d399',
  exitGlow: '#6ee7b7',
  coin: '#facc15',
  key: '#f472b6',
  sentinel: '#f87171',
  text: '#e2e8f0',
  textDim: '#94a3b8',
  textGold: '#fcd34d',
  panel: '#0f172acc',
  panelEdge: '#1e293b',
  fog: 'rgba(4, 7, 16, 0.96)',
};
