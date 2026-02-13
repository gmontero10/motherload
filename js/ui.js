import { UPGRADES, PHYSICS, STATE, MINERALS } from './config.js';

export class UI {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.buttons = []; // [{x, y, w, h, action, label}]
    this.scrollY = 0;
    this.upgradeCategory = 0; // 0-4 index into categories
  }

  // Hit test a tap position against current buttons
  handleTap(tapX, tapY) {
    for (const btn of this.buttons) {
      if (tapX >= btn.x && tapX <= btn.x + btn.w &&
          tapY >= btn.y && tapY <= btn.y + btn.h) {
        return btn.action;
      }
    }
    return null;
  }

  drawFuelShop(player) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.buttons = [];

    this._drawOverlayBg();

    const panelX = 20;
    const panelY = 60;
    const panelW = w - 40;

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL STATION', w / 2, panelY + 10);

    let y = panelY + 50;

    // Fuel gauge
    ctx.font = '16px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3498DB';
    ctx.fillText(`Fuel: ${Math.ceil(player.fuel)} / ${player.maxFuel}`, panelX + 10, y);
    y += 30;

    // Fuel bar
    const barW = panelW - 20;
    ctx.fillStyle = '#333';
    ctx.fillRect(panelX + 10, y, barW, 20);
    ctx.fillStyle = '#3498DB';
    ctx.fillRect(panelX + 10, y, barW * (player.fuel / player.maxFuel), 20);
    ctx.strokeStyle = '#666';
    ctx.strokeRect(panelX + 10, y, barW, 20);
    y += 40;

    // Fill up button
    const needed = player.maxFuel - player.fuel;
    const cost = Math.ceil(needed * PHYSICS.FUEL_COST_PER_UNIT);
    if (needed > 0) {
      this._drawButton(panelX + 10, y, panelW - 20, 50,
        `Fill Up - $${cost}`, 'fill_fuel',
        player.money >= cost ? '#2ECC71' : '#666');
      y += 65;
    }

    // Repair button
    const hpNeeded = player.maxHp - player.hp;
    if (hpNeeded > 0) {
      const repairCost = Math.ceil(hpNeeded * 0.3);
      this._drawButton(panelX + 10, y, panelW - 20, 50,
        `Repair Hull - $${repairCost}`, 'repair_hull',
        player.money >= repairCost ? '#E67E22' : '#666');
      y += 65;
    }

    y += 10;
    ctx.fillStyle = '#FFD700';
    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Money: $${player.money.toLocaleString()}`, w / 2, y);

    // Close button
    this._drawCloseButton();
  }

  drawUpgradeShop(player) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.buttons = [];

    this._drawOverlayBg();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('UPGRADE SHOP', w / 2, 70);

    const categories = ['drill', 'hull', 'fuel', 'cargo', 'radiator'];
    const catLabels = ['Drill', 'Hull', 'Fuel Tank', 'Cargo Bay', 'Radiator'];

    // Category tabs
    const tabW = (w - 40) / categories.length;
    const tabY = 95;
    for (let i = 0; i < categories.length; i++) {
      const tx = 20 + i * tabW;
      const isActive = i === this.upgradeCategory;
      this._drawButton(tx, tabY, tabW - 4, 32,
        catLabels[i], `cat_${i}`,
        isActive ? '#3498DB' : '#555', 12);
    }

    // Current upgrade info
    const cat = categories[this.upgradeCategory];
    const currentLevel = player.upgrades[cat];
    const currentTier = UPGRADES[cat][currentLevel];
    const nextTier = currentLevel < 9 ? UPGRADES[cat][currentLevel + 1] : null;

    let y = 145;
    const px = 30;

    ctx.fillStyle = '#fff';
    ctx.font = '15px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Current: ${currentTier.label}`, px, y);
    y += 22;
    ctx.fillStyle = '#aaa';
    ctx.fillText(`Level ${currentTier.level}/10 - Value: ${currentTier.value}`, px, y);
    y += 35;

    if (nextTier) {
      ctx.fillStyle = '#FFD700';
      ctx.font = '15px monospace';
      ctx.fillText(`Next: ${nextTier.label}`, px, y);
      y += 22;
      ctx.fillStyle = '#aaa';
      ctx.fillText(`Level ${nextTier.level}/10 - Value: ${nextTier.value}`, px, y);
      y += 35;

      this._drawButton(px, y, w - px * 2, 50,
        `Buy - $${nextTier.cost.toLocaleString()}`, `buy_${cat}`,
        player.money >= nextTier.cost ? '#2ECC71' : '#666');
    } else {
      ctx.fillStyle = '#2ECC71';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('MAX LEVEL!', px, y);
    }

    // Money display
    ctx.fillStyle = '#FFD700';
    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Money: $${player.money.toLocaleString()}`, w / 2, h - 100);

    this._drawCloseButton();
  }

  drawSellShop(player) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.buttons = [];

    this._drawOverlayBg();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MINERAL PROCESSING', w / 2, 70);

    let y = 100;
    const px = 30;

    if (player.cargo.length === 0) {
      ctx.fillStyle = '#aaa';
      ctx.font = '15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('No minerals to sell', w / 2, y + 30);
    } else {
      // Tally minerals by type
      const tally = {};
      let totalValue = 0;
      for (const item of player.cargo) {
        if (!tally[item.name]) {
          tally[item.name] = { count: 0, value: 0, color: MINERALS[item.tileType]?.color || '#fff' };
        }
        tally[item.name].count++;
        tally[item.name].value += item.value;
        totalValue += item.value;
      }

      ctx.font = '14px monospace';
      ctx.textAlign = 'left';
      for (const [name, info] of Object.entries(tally)) {
        ctx.fillStyle = info.color;
        ctx.fillRect(px, y - 4, 12, 12);
        ctx.fillStyle = '#fff';
        ctx.fillText(`${name} x${info.count}`, px + 20, y + 4);
        ctx.textAlign = 'right';
        ctx.fillText(`$${info.value.toLocaleString()}`, w - px, y + 4);
        ctx.textAlign = 'left';
        y += 22;
      }

      y += 15;
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Total: $${totalValue.toLocaleString()}`, w / 2, y);
      y += 35;

      this._drawButton(px, y, w - px * 2, 50,
        `Sell All - $${totalValue.toLocaleString()}`, 'sell_all', '#2ECC71');
    }

    // Money display
    ctx.fillStyle = '#FFD700';
    ctx.font = '16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Money: $${player.money.toLocaleString()}`, w / 2, h - 100);

    this._drawCloseButton();
  }

  drawGameOver(player) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.buttons = [];

    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#E74C3C';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', w / 2, h / 2 - 80);

    ctx.fillStyle = '#fff';
    ctx.font = '16px monospace';
    ctx.fillText(`Max Depth: ${player.maxDepthReached}ft`, w / 2, h / 2 - 30);
    ctx.fillText(`Money Earned: $${player.money.toLocaleString()}`, w / 2, h / 2);

    const reason = player.hp <= 0 ? 'Hull destroyed!' : 'Out of fuel!';
    ctx.fillStyle = '#E74C3C';
    ctx.fillText(reason, w / 2, h / 2 + 30);

    this._drawButton(w / 2 - 80, h / 2 + 70, 160, 50,
      'New Game', 'new_game', '#3498DB');
  }

  _drawOverlayBg() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  _drawButton(x, y, w, h, label, action, color, fontSize) {
    const ctx = this.ctx;
    ctx.fillStyle = color || '#3498DB';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.font = `bold ${fontSize || 15}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);

    this.buttons.push({ x, y, w, h, action, label });
  }

  _drawCloseButton() {
    const w = this.canvas.width;
    this._drawButton(w / 2 - 60, this.canvas.height - 65, 120, 40,
      'Close', 'close', '#E74C3C');
  }
}
