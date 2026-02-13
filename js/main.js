import { WORLD, BUILDINGS, STATE, PHYSICS } from './config.js';
import { World } from './world.js';
import { Camera } from './camera.js';
import { Renderer } from './renderer.js';
import { Input } from './input.js';
import { Player, PSTATE } from './player.js';
import { UI } from './ui.js';
import { saveGame, loadGame, clearSave } from './save.js';

// roundRect polyfill for older browsers
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
    const radius = typeof r === 'number' ? r : (r?.[0] ?? 0);
    this.moveTo(x + radius, y);
    this.arcTo(x + w, y, x + w, y + h, radius);
    this.arcTo(x + w, y + h, x, y + h, radius);
    this.arcTo(x, y + h, x, y, radius);
    this.arcTo(x, y, x + w, y, radius);
    this.closePath();
  };
}

// --- Canvas setup ---
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// --- Game objects (declared early so resizeCanvas can reference them) ---
let world, camera, renderer, input, player, ui;
let gameState = STATE.PLAYING;
let lastSaveY = null; // track when to auto-save

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  if (camera) camera.resize(canvas.width, canvas.height);
  if (input) input.recalcLayout();
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function initGame(savedData) {
  const seed = savedData ? savedData.seed : (Date.now() ^ 0xDEAD);
  world = new World(seed);
  camera = new Camera(canvas.width, canvas.height);
  renderer = new Renderer(canvas, ctx);
  input = new Input(canvas);
  player = new Player();
  ui = new UI(canvas, ctx);
  gameState = STATE.PLAYING;
  lastSaveY = 0;

  if (savedData) {
    player.loadState(savedData.player);
    world.applyDeltas(savedData.minedTiles);
  }

  // Snap camera to player
  const ts = WORLD.TILE_SIZE;
  camera.snapTo(player.getCenterX(), player.getCenterY());
}

// Try to load save
const saved = loadGame();
initGame(saved);

// --- Fixed-timestep game loop ---
const TICK_RATE = 1000 / 60; // 60Hz
let accumulator = 0;
let lastTime = performance.now();

function gameLoop(now) {
  requestAnimationFrame(gameLoop);

  const dt = Math.min(now - lastTime, 100); // cap to avoid spiral
  lastTime = now;

  if (gameState === STATE.PLAYING) {
    accumulator += dt;
    while (accumulator >= TICK_RATE) {
      update(TICK_RATE);
      accumulator -= TICK_RATE;
    }
  }

  render();
}

function update(dt) {
  // Read input
  const dir = input.getDirection();

  // Check for building interaction (up press at surface)
  if (dir && dir.dy === -1 && player.isAtSurface() && player.state === PSTATE.IDLE) {
    const bld = getBuildingAt(player.gridX);
    if (bld) {
      openShop(bld);
      return;
    }
  }

  // Player update
  player.handleInput(dir, world, dt);
  const result = player.update(dt, world);

  if (result === 'DEAD') {
    gameState = STATE.GAME_OVER;
    return;
  }

  // Camera follow
  camera.follow(player.getCenterX(), player.getCenterY());

  // Auto-save when returning to surface
  if (player.isAtSurface() && lastSaveY !== 0) {
    saveGame(world, player);
    lastSaveY = 0;
  } else if (!player.isAtSurface()) {
    lastSaveY = player.gridY;
  }
}

function getBuildingAt(gridX) {
  for (const [key, bld] of Object.entries(BUILDINGS)) {
    if (gridX >= bld.xMin && gridX <= bld.xMax) {
      return key;
    }
  }
  return null;
}

function openShop(buildingKey) {
  switch (buildingKey) {
    case 'fuelStation': gameState = STATE.SHOP_FUEL; break;
    case 'upgradeShop': gameState = STATE.SHOP_UPGRADES; break;
    case 'mineralProcessing': gameState = STATE.SHOP_SELL; break;
  }
}

function render() {
  renderer.clear();

  // Landscape warning
  if (renderer.drawLandscapeWarning()) return;

  // World rendering
  renderer.drawSky(camera);
  renderer.drawWorld(world, camera);
  renderer.drawBuildings(camera);
  renderer.drawPlayer(player, camera);
  renderer.drawHUD(player);

  // D-pad
  const activeDir = input.getDirection();
  renderer.drawDpad(input.dpad, activeDir);

  // Building hint when at surface near building
  if (player.isAtSurface()) {
    const bld = getBuildingAt(player.gridX);
    if (bld) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Press UP to enter', canvas.width / 2, 90);
    }
  }

  // Shop overlays
  if (gameState === STATE.SHOP_FUEL) {
    ui.drawFuelShop(player);
    handleShopInput();
  } else if (gameState === STATE.SHOP_UPGRADES) {
    ui.drawUpgradeShop(player);
    handleShopInput();
  } else if (gameState === STATE.SHOP_SELL) {
    ui.drawSellShop(player);
    handleShopInput();
  } else if (gameState === STATE.GAME_OVER) {
    ui.drawGameOver(player);
    handleShopInput();
  }
}

function handleShopInput() {
  const tap = input.consumeShopTap();
  if (!tap) return;

  const action = ui.handleTap(tap.x, tap.y);
  if (!action) return;

  switch (action) {
    case 'close':
      gameState = STATE.PLAYING;
      player.lastDir = null; // prevent immediate re-open
      player.inputRepeatTimer = 300; // cooldown
      break;
    case 'fill_fuel':
      player.fillFuel();
      break;
    case 'repair_hull':
      player.repairHull();
      break;
    case 'sell_all':
      player.sellCargo();
      break;
    case 'new_game':
      clearSave();
      initGame(null);
      break;
    default:
      // Category selection
      if (action.startsWith('cat_')) {
        ui.upgradeCategory = parseInt(action.split('_')[1]);
      }
      // Buy upgrade
      if (action.startsWith('buy_')) {
        const cat = action.split('_')[1];
        player.buyUpgrade(cat);
      }
      break;
  }
}

// --- Start ---
requestAnimationFrame(gameLoop);
