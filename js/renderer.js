import { TILE, MINERALS, DIRT_COLORS, WORLD, BUILDINGS, UPGRADES } from './config.js';

export class Renderer {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawSky(camera) {
    const ctx = this.ctx;
    const ts = WORLD.TILE_SIZE;
    // Sky starts above surface (world y < 0 means sky)
    // Surface is at world pixel y = 0
    const surfaceScreenY = -camera.y;

    // Sky gradient
    const skyBottom = Math.min(surfaceScreenY, this.canvas.height);
    if (skyBottom > 0) {
      const grad = ctx.createLinearGradient(0, 0, 0, skyBottom);
      grad.addColorStop(0, '#1a0a2e');
      grad.addColorStop(0.5, '#4a1942');
      grad.addColorStop(1, '#c84b31');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.canvas.width, skyBottom);
    }

    // Ground surface line
    if (surfaceScreenY >= 0 && surfaceScreenY < this.canvas.height) {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(0, surfaceScreenY, this.canvas.width, 2);
    }

    // Below-ground background (deep brown)
    if (surfaceScreenY < this.canvas.height) {
      const bgTop = Math.max(0, surfaceScreenY);
      ctx.fillStyle = '#1a0e05';
      ctx.fillRect(0, bgTop, this.canvas.width, this.canvas.height - bgTop);
    }
  }

  drawWorld(world, camera) {
    const ctx = this.ctx;
    const ts = WORLD.TILE_SIZE;
    const { startCol, endCol, startRow, endRow } = camera.getVisibleTileRange();

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const tile = world.getRawTile(col, row);
        if (tile === TILE.AIR) continue;

        // World pixel position: col * ts, (row - SKY_ROWS) * ts
        const wx = col * ts;
        const wy = (row - WORLD.SKY_ROWS) * ts;
        const sx = wx - camera.x;
        const sy = wy - camera.y;

        if (tile === TILE.ROCK) {
          ctx.fillStyle = '#444';
          ctx.fillRect(sx, sy, ts, ts);
          // Rock texture lines
          ctx.fillStyle = '#333';
          ctx.fillRect(sx + 2, sy + 4, ts - 4, 2);
          ctx.fillRect(sx + 6, sy + 12, ts - 8, 2);
          ctx.fillRect(sx + 3, sy + 22, ts - 6, 2);
          continue;
        }

        // Dirt types - darken with depth
        const worldDepth = row - WORLD.SKY_ROWS;
        const depthDarken = Math.min(0.4, worldDepth / WORLD.DEPTH * 0.5);

        if (tile >= TILE.DIRT && tile <= TILE.DIRT_VHARD) {
          const baseColor = DIRT_COLORS[tile] || '#8B6914';
          ctx.fillStyle = this._darkenColor(baseColor, depthDarken);
          ctx.fillRect(sx, sy, ts, ts);
          // Subtle dirt texture
          ctx.fillStyle = this._darkenColor(baseColor, depthDarken + 0.1);
          const hash = (col * 7 + row * 13) & 0xFF;
          if (hash & 1) ctx.fillRect(sx + 4, sy + 6, 3, 2);
          if (hash & 2) ctx.fillRect(sx + 14, sy + 18, 4, 2);
          if (hash & 4) ctx.fillRect(sx + 8, sy + 26, 3, 2);
          continue;
        }

        // Minerals: dirt background + colored mineral shape
        if (tile >= 10 && tile <= 19) {
          const mineral = MINERALS[tile];
          if (!mineral) continue;

          // Draw dirt background based on depth
          let dirtType = TILE.DIRT;
          if (worldDepth >= 350) dirtType = TILE.DIRT_VHARD;
          else if (worldDepth >= 200) dirtType = TILE.DIRT_HARD;
          else if (worldDepth >= 100) dirtType = TILE.DIRT_MED;
          const dirtColor = DIRT_COLORS[dirtType] || '#8B6914';
          ctx.fillStyle = this._darkenColor(dirtColor, depthDarken);
          ctx.fillRect(sx, sy, ts, ts);

          // Draw mineral as colored inner shape
          const pad = 6;
          ctx.fillStyle = mineral.color;
          ctx.fillRect(sx + pad, sy + pad, ts - pad * 2, ts - pad * 2);

          // Sparkle/highlight
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.fillRect(sx + pad + 2, sy + pad + 2, 4, 4);
          continue;
        }
      }
    }
  }

  drawBuildings(camera) {
    const ctx = this.ctx;
    const ts = WORLD.TILE_SIZE;

    for (const [key, bld] of Object.entries(BUILDINGS)) {
      const wx = bld.xMin * ts;
      const wy = -ts * 2; // buildings sit above surface
      const bw = (bld.xMax - bld.xMin) * ts;
      const bh = ts * 2;

      const sx = wx - camera.x;
      const sy = wy - camera.y;

      // Only draw if visible
      if (sx + bw < 0 || sx > this.canvas.width) continue;
      if (sy + bh < 0 || sy > this.canvas.height) continue;

      ctx.fillStyle = bld.color;
      ctx.fillRect(sx, sy, bw, bh);

      // Border
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, sy, bw, bh);

      // Label
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bld.label, sx + bw / 2, sy + bh / 2);
    }
  }

  drawPlayer(player, camera) {
    const ctx = this.ctx;
    const ts = WORLD.TILE_SIZE;

    const sx = player.pixelX - camera.x;
    const sy = player.pixelY - camera.y;

    // Body
    ctx.fillStyle = '#E8A317';
    ctx.fillRect(sx + 4, sy + 4, ts - 8, ts - 8);

    // Cockpit
    ctx.fillStyle = '#6FB1E0';
    ctx.fillRect(sx + 10, sy + 6, ts - 20, 8);

    // Drill (bottom)
    ctx.fillStyle = '#888';
    ctx.fillRect(sx + 12, sy + ts - 8, ts - 24, 6);

    // Treads
    ctx.fillStyle = '#555';
    ctx.fillRect(sx + 2, sy + ts - 6, 8, 4);
    ctx.fillRect(sx + ts - 10, sy + ts - 6, 8, 4);

    // Direction indicator
    if (player.facingDir !== 0) {
      ctx.fillStyle = '#ccc';
      const indicatorX = player.facingDir > 0 ? sx + ts - 6 : sx + 2;
      ctx.fillRect(indicatorX, sy + 12, 4, 8);
    }
  }

  drawHUD(player) {
    const ctx = this.ctx;
    const w = this.canvas.width;

    // HUD background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, w, 80);

    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const margin = 8;
    let y = 6;

    // Money
    ctx.fillStyle = '#FFD700';
    ctx.fillText(`$${player.money.toLocaleString()}`, margin, y);

    // Depth
    ctx.fillStyle = '#aaa';
    const depthText = `Depth: ${Math.max(0, player.gridY)}ft`;
    ctx.textAlign = 'right';
    ctx.fillText(depthText, w - margin, y);

    y += 18;

    // HP bar
    ctx.textAlign = 'left';
    const barW = Math.min(140, (w - 20) / 2 - 10);
    this._drawBar(margin, y, barW, 12, player.hp / player.maxHp, '#E74C3C', `HP: ${Math.ceil(player.hp)}/${player.maxHp}`);

    // Fuel bar
    this._drawBar(margin, y + 17, barW, 12, player.fuel / player.maxFuel, '#3498DB', `Fuel: ${Math.ceil(player.fuel)}/${player.maxFuel}`);

    // Cargo bar
    const cargoX = margin + barW + 15;
    this._drawBar(cargoX, y, barW, 12, player.cargoWeight / player.maxCargo, '#2ECC71', `Cargo: ${player.cargoWeight}/${player.maxCargo}`);

    // Drill level
    ctx.fillStyle = '#ccc';
    ctx.font = '11px monospace';
    ctx.fillText(`Drill Lv${player.drillLevel}`, cargoX, y + 17);
  }

  _drawBar(x, y, w, h, ratio, color, label) {
    const ctx = this.ctx;
    ratio = Math.max(0, Math.min(1, ratio));

    ctx.fillStyle = '#333';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * ratio, h);
    ctx.strokeStyle = '#666';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#fff';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, x + 3, y + 1);
  }

  drawDpad(dpad, activeDir) {
    const ctx = this.ctx;
    const { x, y, size, btnSize } = dpad;

    const buttons = [
      { col: 1, row: 0, label: '\u25B2', dx: 0, dy: -1 },   // up
      { col: 0, row: 1, label: '\u25C0', dx: -1, dy: 0 },    // left
      { col: 2, row: 1, label: '\u25B6', dx: 1, dy: 0 },     // right
      { col: 1, row: 2, label: '\u25BC', dx: 0, dy: 1 },     // down
    ];

    for (const btn of buttons) {
      const bx = x + btn.col * btnSize;
      const by = y + btn.row * btnSize;

      const isActive = activeDir && activeDir.dx === btn.dx && activeDir.dy === btn.dy;

      ctx.fillStyle = isActive ? 'rgba(255, 255, 255, 0.4)' : 'rgba(255, 255, 255, 0.15)';
      ctx.beginPath();
      ctx.roundRect(bx + 3, by + 3, btnSize - 6, btnSize - 6, 8);
      ctx.fill();

      ctx.fillStyle = isActive ? '#fff' : 'rgba(255, 255, 255, 0.6)';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, bx + btnSize / 2, by + btnSize / 2);
    }
  }

  drawLandscapeWarning() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (w > h * 1.3) {
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Please rotate to portrait', w / 2, h / 2 - 15);
      ctx.font = '14px monospace';
      ctx.fillText('for the best experience', w / 2, h / 2 + 15);
      return true;
    }
    return false;
  }

  _darkenColor(hex, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const factor = 1 - amount;
    const nr = Math.round(r * factor);
    const ng = Math.round(g * factor);
    const nb = Math.round(b * factor);
    return `rgb(${nr},${ng},${nb})`;
  }
}
