// Keyboard (WASD / arrows) and mouse (click a cell to walk there).
// Exposes the current movement vector and one-shot actions the main loop drains.
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export class Input {
  constructor(canvas, toMazeCell) {
    this.held = new Set();
    this.actions = [];
    this.toMazeCell = toMazeCell; // (clientX, clientY) -> maze cell or null
    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (KEYMAP[e.code]) {
        if (!e.repeat) this.held.add(KEYMAP[e.code]);
        return;
      }
      if (e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space') this.actions.push('confirm');
      else if (e.code === 'KeyR') this.actions.push('restart');
      else if (e.code === 'KeyP' || e.code === 'Escape') this.actions.push('pause');
      else if (e.code === 'KeyM') this.actions.push('mute');
      else if (e.code === 'KeyN') this.actions.push('next');
    };
    this.onKeyUp = (e) => {
      if (KEYMAP[e.code]) this.held.delete(KEYMAP[e.code]);
    };
    this.onPointerDown = (e) => {
      const cell = this.toMazeCell(e.clientX, e.clientY);
      if (cell) this.actions.push({ type: 'goto', cell });
    };
    this.onBlur = () => this.held.clear();
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas = canvas;
  }

  /** Movement vector from held keys, each component in [-1, 1]. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held.has('left')) x -= 1;
    if (this.held.has('right')) x += 1;
    if (this.held.has('up')) y -= 1;
    if (this.held.has('down')) y += 1;
    return { x, y };
  }

  /** Drain one-shot actions queued since the last call. */
  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
  }
}
