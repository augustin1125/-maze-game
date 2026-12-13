// Lumen Maze: every pixel the player sees — maze, fog of war, minimap,
// HUD, title and victory screens. Canvas 2D only, no images, no network.
import { COLORS, LEVELS, MAZE_AREA, MAZE_X, MAZE_Y, PANEL_W, PANEL_X, STAGE_H, STAGE_W } from './config.js';
import { E, N, S, W } from './maze.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif';

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Renderer {
  constructor() {
    this.fog = document.createElement('canvas');
    this.fogCtx = this.fog.getContext('2d');
    this.fogKey = '';
  }

  render(ctx, s) {
    const w = s.world;
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    // Backdrop: deep navy with a soft radial glow.
    const bg = ctx.createRadialGradient(STAGE_W / 2, STAGE_H / 2, 80, STAGE_W / 2, STAGE_H / 2, 760);
    bg.addColorStop(0, COLORS.bgGlow);
    bg.addColorStop(1, COLORS.bg);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    this.drawTopBar(ctx, s);
    this.drawMaze(ctx, w, s.now);
    this.drawPanel(ctx, s);
    this.drawBottomBar(ctx, s);
    if (s.screen === 'title') this.drawTitle(ctx, s);
    else if (s.screen === 'win') this.drawWin(ctx, s);
    else if (s.screen === 'paused') this.drawPaused(ctx);
    if (w.flash > 0) {
      ctx.fillStyle = `rgba(248, 113, 113, ${(w.flash * 0.5).toFixed(3)})`;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
  }

  drawTopBar(ctx, s) {
    const w = s.world;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.textGold;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('✦ LUMEN MAZE', 48, 36);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(`Level ${s.levelIndex + 1} · ${w.level.name}`, STAGE_W / 2, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = w.started && !w.won ? COLORS.text : COLORS.textDim;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(`⏱ ${formatTime(w.time)}`, STAGE_W - 48, 36);
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(48, 64);
    ctx.lineTo(STAGE_W - 48, 64);
    ctx.stroke();
  }

  mazeOrigin(w) {
    const size = w.cell * Math.max(w.cols, w.rows);
    return { x: MAZE_X + (MAZE_AREA - w.cell * w.cols) / 2, y: MAZE_Y + (MAZE_AREA - size) / 2 };
  }

  drawMaze(ctx, w, now) {
    const o = this.mazeOrigin(w);
    const cell = w.cell;
    ctx.save();
    ctx.translate(o.x, o.y);
    // Floor: checkerboard with a deterministic speckle.
    for (let y = 0; y < w.rows; y += 1) {
      for (let x = 0; x < w.cols; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
        ctx.fillRect(x * cell, y * cell, cell, cell);
        if (hash2(x, y) > 0.72) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
          const px = x * cell + cell * (0.25 + hash2(y, x) * 0.5);
          const py = y * cell + cell * (0.25 + hash2(x + 9, y + 3) * 0.5);
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1, cell * 0.03), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Walls: glowing teal bars along the cell edges that have them.
    const t = Math.max(2.5, cell * 0.1);
    ctx.lineCap = 'round';
    const wallSeg = (x1, y1, x2, y2, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    for (let y = 0; y < w.rows; y += 1) {
      for (let x = 0; x < w.cols; x += 1) {
        const walls = w.walls[y][x];
        if (walls & N) wallSeg(x * cell, y * cell, (x + 1) * cell, y * cell, COLORS.wallDim, t + 2);
        if (walls & W) wallSeg(x * cell, y * cell, x * cell, (y + 1) * cell, COLORS.wallDim, t + 2);
        if (y === w.rows - 1 && walls & S) wallSeg(x * cell, (y + 1) * cell, (x + 1) * cell, (y + 1) * cell, COLORS.wallDim, t + 2);
        if (x === w.cols - 1 && walls & E) wallSeg((x + 1) * cell, y * cell, (x + 1) * cell, (y + 1) * cell, COLORS.wallDim, t + 2);
      }
    }
    for (let y = 0; y < w.rows; y += 1) {
      for (let x = 0; x < w.cols; x += 1) {
        const walls = w.walls[y][x];
        if (walls & N) wallSeg(x * cell, y * cell, (x + 1) * cell, y * cell, COLORS.wall, t);
        if (walls & W) wallSeg(x * cell, y * cell, x * cell, (y + 1) * cell, COLORS.wall, t);
        if (y === w.rows - 1 && walls & S) wallSeg(x * cell, (y + 1) * cell, (x + 1) * cell, (y + 1) * cell, COLORS.wall, t);
        if (x === w.cols - 1 && walls & E) wallSeg((x + 1) * cell, y * cell, (x + 1) * cell, (y + 1) * cell, COLORS.wall, t);
      }
    }
    this.drawExit(ctx, w, now);
    this.drawCoins(ctx, w, now);
    if (w.key) this.drawKey(ctx, w, now);
    this.drawSentinels(ctx, w, now);
    this.drawFog(ctx, w);
    this.drawPlayer(ctx, w, now);
    this.drawParticles(ctx, w);
    ctx.restore();
  }

  drawExit(ctx, w, now) {
    const c = w.centreOf(w.exit);
    const cell = w.cell;
    const pulse = 1 + Math.sin(now / 380) * 0.08;
    const r = cell * 0.3 * pulse;
    const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cell * 0.9);
    glow.addColorStop(0, w.exitOpen ? 'rgba(52, 211, 153, 0.55)' : 'rgba(148, 163, 184, 0.30)');
    glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - cell, c.y - cell, cell * 2, cell * 2);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(now / 900);
    ctx.strokeStyle = w.exitOpen ? COLORS.exit : '#64748b';
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-now / 450);
    ctx.strokeStyle = w.exitOpen ? COLORS.exitGlow : '#475569';
    ctx.lineWidth = Math.max(1.5, cell * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = w.exitOpen ? '#a7f3d0' : '#94a3b8';
    ctx.font = `700 ${Math.max(11, cell * 0.24)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(w.exitOpen ? 'EXIT' : 'LOCKED', c.x, c.y - cell * 0.52);
  }

  drawCoins(ctx, w, now) {
    for (const coin of w.coins) {
      if (coin.taken) continue;
      const c = w.centreOf(coin);
      const bob = Math.sin(now / 300 + coin.x * 1.3 + coin.y) * w.cell * 0.05;
      const r = w.cell * 0.16;
      const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, r * 2.6);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.5)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(c.x - r * 3, c.y + bob - r * 3, r * 6, r * 6);
      ctx.fillStyle = COLORS.coin;
      ctx.beginPath();
      ctx.arc(c.x, c.y + bob, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(c.x - r * 0.3, c.y + bob - r * 0.3, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawKey(ctx, w, now) {
    const k = w.key;
    if (!k || k.taken) return;
    const c = w.centreOf(k);
    const bob = Math.sin(now / 260) * w.cell * 0.06;
    const r = w.cell * 0.2;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, r * 3);
    glow.addColorStop(0, 'rgba(244, 114, 182, 0.55)');
    glow.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - r * 3, c.y + bob - r * 3, r * 6, r * 6);
    ctx.strokeStyle = COLORS.key;
    ctx.fillStyle = COLORS.key;
    ctx.lineWidth = Math.max(2, w.cell * 0.07);
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.x + r * 0.4, c.y + bob + r * 0.3);
    ctx.lineTo(c.x + r * 1.1, c.y + bob + r * 0.9);
    ctx.lineTo(c.x + r * 0.8, c.y + bob + r * 0.9);
    ctx.lineTo(c.x + r * 0.65, c.y + bob + r * 0.55);
    ctx.lineTo(c.x + r * 0.45, c.y + bob + r * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  drawSentinels(ctx, w, now) {
    for (const s of w.sentinels) {
      // Faint patrol path, only where the player has explored.
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.20)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      s.path.forEach((cell, i) => {
        if (!w.explored[cell.y * w.cols + cell.x]) return;
        const c = w.centreOf(cell);
        if (i === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      const pulse = 1 + Math.sin(now / 240) * 0.12;
      const r = w.cell * 0.26 * pulse;
      const glow = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, r * 3);
      glow.addColorStop(0, 'rgba(248, 113, 113, 0.55)');
      glow.addColorStop(1, 'rgba(248, 113, 113, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(s.x - r * 3, s.y - r * 3, r * 6, r * 6);
      ctx.fillStyle = COLORS.sentinel;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - r);
      ctx.lineTo(s.x + r * 0.85, s.y + r * 0.7);
      ctx.lineTo(s.x - r * 0.85, s.y + r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s.x, s.y - r * 0.1, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFog(ctx, w) {
    const size = w.cell * Math.max(w.cols, w.rows);
    const key = `${w.cols}x${w.rows}x${w.cell}`;
    if (this.fogKey !== key) {
      this.fog.width = Math.ceil(w.cell * w.cols);
      this.fog.height = Math.ceil(w.cell * w.rows);
      this.fogKey = key;
    }
    const f = this.fogCtx;
    f.clearRect(0, 0, this.fog.width, this.fog.height);
    f.globalCompositeOperation = 'source-over';
    f.fillStyle = COLORS.fog;
    f.fillRect(0, 0, this.fog.width, this.fog.height);
    // Explored but out of the light: half the fog lifts, so the layout stays readable.
    f.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < w.rows; y += 1) {
      for (let x = 0; x < w.cols; x += 1) {
        if (w.explored[y * w.cols + x]) {
          f.fillStyle = 'rgba(0,0,0,0.55)';
          f.fillRect(x * w.cell, y * w.cell, w.cell, w.cell);
        }
      }
    }
    // The light itself: a soft radial hole around the player.
    const vis = w.visibleSet();
    void vis;
    const g = f.createRadialGradient(w.player.x, w.player.y, w.cell * 0.8, w.player.x, w.player.y, w.cell * 4.6);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = g;
    f.fillRect(w.player.x - w.cell * 5, w.player.y - w.cell * 5, w.cell * 10, w.cell * 10);
    ctx.drawImage(this.fog, 0, 0);
    // The exit's beacon shines faintly through the fog, so it stays findable.
    const e = w.centreOf(w.exit);
    const beacon = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, w.cell * 1.6);
    beacon.addColorStop(0, w.exitOpen ? 'rgba(52, 211, 153, 0.20)' : 'rgba(148, 163, 184, 0.10)');
    beacon.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = beacon;
    ctx.fillRect(e.x - w.cell * 2, e.y - w.cell * 2, w.cell * 4, w.cell * 4);
    void size;
  }

  drawPlayer(ctx, w, now) {
    const p = w.player;
    const r = w.radius;
    const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 3.2);
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.18)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - r * 3.5, p.y - r * 3.5, r * 7, r * 7);
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.playerCore;
    ctx.beginPath();
    ctx.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    // Eyes: the wisp looks where it is going.
    ctx.fillStyle = '#451a03';
    const look = 0.18;
    ctx.beginPath();
    ctx.arc(p.x - r * 0.3, p.y - r * 0.1 + look * 0, r * 0.14, 0, Math.PI * 2);
    ctx.arc(p.x + r * 0.3, p.y - r * 0.1, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    void now;
  }

  drawParticles(ctx, w) {
    for (const p of w.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPanel(ctx, s) {
    const w = s.world;
    const x = PANEL_X;
    let y = 92;
    ctx.textBaseline = 'alphabetic';
    // Minimap card.
    const mapSize = 236;
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, x, y, PANEL_W, mapSize + 96, 16);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('MAP — FILLS AS YOU EXPLORE', x + 20, y + 28);
    this.drawMinimap(ctx, w, x + 20, y + 44, mapSize);
    // Exit / key status under the map.
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = w.exitOpen ? COLORS.exit : COLORS.textGold;
    ctx.fillText(w.exitOpen ? '⬢ EXIT OPEN — go to the green portal' : '⬢ EXIT LOCKED — find the pink key', x + 20, y + mapSize + 72);
    y += mapSize + 116;
    // Stats card.
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, x, y, PANEL_W, 148, 16);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.stroke();
    const best = s.best[s.levelIndex];
    const stats = [
      ['COINS', `${w.coinsGot} / ${w.coins.length}`],
      ['SCORE', `${s.totalScore + w.score}`],
      ['BEST TIME', best ? formatTime(best) : '—'],
      ['EXPLORED', `${Math.round((w.exploredCount() / (w.cols * w.rows)) * 100)}%`],
    ];
    ctx.font = `600 15px ${FONT}`;
    stats.forEach(([label, value], i) => {
      const sx = x + 24 + (i % 2) * 260;
      const sy = y + 40 + Math.floor(i / 2) * 58;
      ctx.fillStyle = COLORS.textDim;
      ctx.textAlign = 'left';
      ctx.fillText(label, sx, sy);
      ctx.fillStyle = COLORS.text;
      ctx.font = `700 26px ${FONT}`;
      ctx.fillText(value, sx, sy + 30);
      ctx.font = `600 15px ${FONT}`;
    });
    y += 168;
    // Message + controls.
    if (w.messageT > 0 && w.message) {
      ctx.fillStyle = COLORS.textGold;
      ctx.font = `600 18px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(w.message, x + 4, y + 16);
    }
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `500 15px ${FONT}`;
    ctx.fillText('Move  WASD / arrows · Click a cell to walk there', x + 4, y + 44);
    ctx.fillText('R restart level · P pause · M sound ' + (s.muted ? '(muted)' : '(on)'), x + 4, y + 68);
  }

  drawMinimap(ctx, w, x, y, size) {
    const cell = size / Math.max(w.cols, w.rows);
    const ox = x + (size - cell * w.cols) / 2;
    const oy = y + (size - cell * w.rows) / 2;
    ctx.save();
    ctx.fillStyle = '#04070f';
    ctx.fillRect(ox - 4, oy - 4, cell * w.cols + 8, cell * w.rows + 8);
    for (let cy = 0; cy < w.rows; cy += 1) {
      for (let cx = 0; cx < w.cols; cx += 1) {
        if (!w.explored[cy * w.cols + cx]) continue;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
      }
    }
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 1;
    for (let cy = 0; cy < w.rows; cy += 1) {
      for (let cx = 0; cx < w.cols; cx += 1) {
        if (!w.explored[cy * w.cols + cx]) continue;
        const walls = w.walls[cy][cx];
        if (walls & N) {
          ctx.beginPath();
          ctx.moveTo(ox + cx * cell, oy + cy * cell);
          ctx.lineTo(ox + (cx + 1) * cell, oy + cy * cell);
          ctx.stroke();
        }
        if (walls & W) {
          ctx.beginPath();
          ctx.moveTo(ox + cx * cell, oy + cy * cell);
          ctx.lineTo(ox + cx * cell, oy + (cy + 1) * cell);
          ctx.stroke();
        }
      }
    }
    // Exit marker: always shown, so the way out is marked.
    const e = { x: ox + (w.exit.x + 0.5) * cell, y: oy + (w.exit.y + 0.5) * cell };
    ctx.fillStyle = w.exitOpen ? COLORS.exit : COLORS.textGold;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y - cell * 0.7);
    ctx.lineTo(e.x + cell * 0.7, e.y);
    ctx.lineTo(e.x, e.y + cell * 0.7);
    ctx.lineTo(e.x - cell * 0.7, e.y);
    ctx.closePath();
    ctx.fill();
    if (w.key && !w.key.taken) {
      ctx.fillStyle = COLORS.key;
      ctx.beginPath();
      ctx.arc(ox + (w.key.x + 0.5) * cell, oy + (w.key.y + 0.5) * cell, Math.max(2.5, cell * 0.32), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of w.sentinels) {
      ctx.fillStyle = COLORS.sentinel;
      ctx.beginPath();
      ctx.arc(ox + (s.x / w.cell) * cell, oy + (s.y / w.cell) * cell, Math.max(2.5, cell * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
    // Player dot, pulsing.
    const p = { x: ox + (w.player.x / w.cell) * cell, y: oy + (w.player.y / w.cell) * cell };
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBottomBar(ctx, s) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `500 14px ${FONT}`;
    const w = s.world;
    const hint = s.screen === 'play'
      ? 'Follow the light · collect coins · reach the green EXIT before the clock runs out'
      : 'Lumen Maze — an original maze game · offline, no network requests';
    ctx.fillText(hint, STAGE_W / 2, STAGE_H - 16);
    void w;
  }

  drawTitle(ctx, s) {
    // The title block sits over the maze (left), clear of the side panel.
    const cx = MAZE_X + MAZE_AREA / 2;
    ctx.fillStyle = 'rgba(4, 7, 16, 0.66)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textGold;
    ctx.font = `800 62px ${FONT}`;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.55)';
    ctx.shadowBlur = 34;
    ctx.fillText('LUMEN MAZE', cx, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.text;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText('A maze you can see · A way out worth finding', cx, 305);
    ctx.fillText('A map that fills as you go', cx, 335);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('Carry your light through 5 mazes — coins, keys, sentinels.', cx, 375);
    const best = s.best[0];
    ctx.fillStyle = best ? COLORS.exit : COLORS.textDim;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(best ? `Best time, Level 1: ${formatTime(best)} — can you beat it?` : 'No best times yet — set the first one.', cx, 415);
    const pulse = 0.65 + Math.sin(s.now / 320) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.textGold;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('▶  PRESS ENTER OR CLICK TO BEGIN', cx, 480);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `500 14px ${FONT}`;
    ctx.fillText('WASD / arrows · click a cell to walk · R restart · P pause · M sound', cx, 520);
    void s;
  }

  drawWin(ctx, s) {
    const w = s.world;
    ctx.fillStyle = 'rgba(4, 7, 16, 0.74)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    const pw = 560;
    const ph = 380;
    const px = (STAGE_W - pw) / 2;
    const py = (STAGE_H - ph) / 2;
    ctx.fillStyle = '#0d1526f2';
    roundRect(ctx, px, py, pw, ph, 20);
    ctx.fill();
    ctx.strokeStyle = COLORS.exit;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.exit;
    ctx.font = `800 44px ${FONT}`;
    ctx.shadowColor = 'rgba(52, 211, 153, 0.5)';
    ctx.shadowBlur = 24;
    ctx.fillText(s.levelIndex + 1 >= LEVELS.length ? 'YOU ESCAPED!' : 'LEVEL COMPLETE!', STAGE_W / 2, py + 78);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 22px ${FONT}`;
    const rows = [
      ['Time', formatTime(w.winTime)],
      ['Best time', s.best[s.levelIndex] ? formatTime(s.best[s.levelIndex]) : formatTime(w.winTime)],
      ['Coins', `${w.coinsGot} / ${w.coins.length}`],
      ['Score', `${s.totalScore + w.score}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = py + 132 + i * 40;
      ctx.textAlign = 'left';
      ctx.fillStyle = COLORS.textDim;
      ctx.fillText(label, px + 70, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.text;
      ctx.fillText(value, px + pw - 70, y);
    });
    const pulse = 0.65 + Math.sin(s.now / 320) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = COLORS.textGold;
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      s.levelIndex + 1 >= LEVELS.length ? 'ENTER — play again from Level 1' : 'ENTER — next level · R — replay this one',
      STAGE_W / 2,
      py + ph - 36,
    );
    ctx.globalAlpha = 1;
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.6)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText('PAUSED', STAGE_W / 2, STAGE_H / 2 - 8);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText('Press P to resume', STAGE_W / 2, STAGE_H / 2 + 36);
  }
}
