import { TILE, MINERALS, UPGRADES, WORLD, PHYSICS, getTerrainData } from './config.js';

export const PSTATE = Object.freeze({
  IDLE: 0,
  MOVING: 1,
  DRILLING: 2,
  FALLING: 3,
});

export class Player {
  constructor() {
    this.gridX = Math.floor(WORLD.WIDTH / 2); // tile position
    this.gridY = 0;  // world row (0 = surface)
    this.pixelX = 0; // interpolated pixel position
    this.pixelY = 0;

    this.state = PSTATE.IDLE;
    this.moveTimer = 0;
    this.moveDuration = 0;
    this.moveFromX = 0;
    this.moveFromY = 0;
    this.moveToX = 0;
    this.moveToY = 0;

    this.money = PHYSICS.STARTING_MONEY;
    this.hp = 100;
    this.fuel = 50;
    this.cargo = []; // [{tileType, name, value, weight}]
    this.cargoWeight = 0;

    this.upgrades = {
      drill: 0,    // index into UPGRADES arrays (0-based)
      hull: 0,
      fuel: 0,
      cargo: 0,
      radiator: 0,
    };

    this.fallDistance = 0;
    this.maxDepthReached = 0;
    this.heatTimer = 0;
    this.inputRepeatTimer = 0;
    this.lastDir = null;
    this.facingDir = 0; // -1 left, 0 neutral, 1 right

    this._syncPixelPos();
  }

  // Current stats from upgrades
  get drillLevel() { return UPGRADES.drill[this.upgrades.drill].value; }
  get maxHp() { return UPGRADES.hull[this.upgrades.hull].value; }
  get maxFuel() { return UPGRADES.fuel[this.upgrades.fuel].value; }
  get maxCargo() { return UPGRADES.cargo[this.upgrades.cargo].value; }
  get safeDepth() { return UPGRADES.radiator[this.upgrades.radiator].value; }

  _syncPixelPos() {
    const ts = WORLD.TILE_SIZE;
    this.pixelX = this.gridX * ts;
    this.pixelY = this.gridY * ts;
  }

  // Get center pixel position in world coords
  getCenterX() { return this.pixelX + WORLD.TILE_SIZE / 2; }
  getCenterY() { return this.pixelY + WORLD.TILE_SIZE / 2; }

  handleInput(dir, world, dt) {
    if (this.state !== PSTATE.IDLE) return;

    // Input repeat logic
    if (dir) {
      if (this.lastDir && dir.dx === this.lastDir.dx && dir.dy === this.lastDir.dy) {
        this.inputRepeatTimer -= dt;
        if (this.inputRepeatTimer > 0) return;
      }
      this.lastDir = dir;
      this.inputRepeatTimer = PHYSICS.INPUT_REPEAT_DELAY;
    } else {
      this.lastDir = null;
      this.inputRepeatTimer = 0;
      return;
    }

    const nx = this.gridX + dir.dx;
    const ny = this.gridY + dir.dy;

    // Update facing direction
    if (dir.dx !== 0) this.facingDir = dir.dx;

    // Check bounds (allow sky movement)
    if (nx < 0 || nx >= WORLD.WIDTH) return;
    if (ny < -WORLD.SKY_ROWS) return;
    if (ny >= WORLD.DEPTH) return;

    const targetTile = world.getTile(nx, ny);

    // Moving up costs extra fuel (flying)
    if (dir.dy < 0) {
      if (this.fuel < PHYSICS.FLY_UP_FUEL) return; // not enough fuel
      if (targetTile !== TILE.AIR) return; // can only fly up through air
      this._startMove(nx, ny, PHYSICS.MOVE_TIME);
      this.fuel -= PHYSICS.FLY_UP_FUEL;
      return;
    }

    // Moving sideways or down
    if (targetTile === TILE.AIR) {
      if (this.fuel < PHYSICS.MOVE_FUEL) return;
      this._startMove(nx, ny, PHYSICS.MOVE_TIME);
      this.fuel -= PHYSICS.MOVE_FUEL;
      return;
    }

    // Drilling (only down and sideways, not up)
    if (targetTile !== TILE.ROCK) {
      const terrain = getTerrainData(targetTile);
      if (terrain && this.drillLevel >= terrain.drillReq) {
        if (this.fuel < PHYSICS.DRILL_FUEL) return;

        // Check cargo for minerals
        if (targetTile >= 10 && targetTile <= 19) {
          const mineral = MINERALS[targetTile];
          if (mineral && this.cargoWeight + mineral.weight > this.maxCargo) {
            return; // cargo full
          }
        }

        this._startDrill(nx, ny, terrain.drillTime, targetTile, world);
        this.fuel -= PHYSICS.DRILL_FUEL;
        return;
      }
    }
  }

  _startMove(tx, ty, duration) {
    this.state = PSTATE.MOVING;
    this.moveFromX = this.gridX;
    this.moveFromY = this.gridY;
    this.moveToX = tx;
    this.moveToY = ty;
    this.moveDuration = duration;
    this.moveTimer = 0;
  }

  _startDrill(tx, ty, duration, tileType, world) {
    this.state = PSTATE.DRILLING;
    this.moveFromX = this.gridX;
    this.moveFromY = this.gridY;
    this.moveToX = tx;
    this.moveToY = ty;
    this.moveDuration = duration;
    this.moveTimer = 0;
    this._drillTileType = tileType;
    this._drillWorld = world;
  }

  _startFall() {
    // Check tile below
    this.state = PSTATE.FALLING;
    this.moveFromX = this.gridX;
    this.moveFromY = this.gridY;
    this.moveToX = this.gridX;
    this.moveToY = this.gridY + 1;
    this.moveDuration = PHYSICS.FALL_SPEED;
    this.moveTimer = 0;
  }

  update(dt, world) {
    if (this.hp <= 0) return 'DEAD';
    if (this.fuel <= 0 && this.gridY > 0) return 'DEAD';

    // Heat damage
    if (this.gridY > this.safeDepth) {
      this.heatTimer += dt;
      if (this.heatTimer >= 1000) {
        this.heatTimer -= 1000;
        const hullResist = this.upgrades.hull * 0.05;
        this.hp -= PHYSICS.HEAT_DAMAGE_PER_SEC * (1 - hullResist);
        if (this.hp <= 0) { this.hp = 0; return 'DEAD'; }
      }
    } else {
      this.heatTimer = 0;
    }

    if (this.state === PSTATE.IDLE) {
      // Check gravity
      if (this.gridY < WORLD.DEPTH - 1) {
        const below = world.getTile(this.gridX, this.gridY + 1);
        if (below === TILE.AIR) {
          this._startFall();
        } else {
          // Landing - apply fall damage
          if (this.fallDistance > 1) {
            const hullResist = this.upgrades.hull * 0.05;
            const dmg = (this.fallDistance - 1) * PHYSICS.FALL_DAMAGE_PER_TILE * (1 - hullResist);
            this.hp -= dmg;
            if (this.hp <= 0) { this.hp = 0; return 'DEAD'; }
          }
          this.fallDistance = 0;
        }
      } else {
        if (this.fallDistance > 1) {
          const hullResist = this.upgrades.hull * 0.05;
          const dmg = (this.fallDistance - 1) * PHYSICS.FALL_DAMAGE_PER_TILE * (1 - hullResist);
          this.hp -= dmg;
          if (this.hp <= 0) { this.hp = 0; return 'DEAD'; }
        }
        this.fallDistance = 0;
      }

      // Track max depth
      if (this.gridY > this.maxDepthReached) {
        this.maxDepthReached = this.gridY;
      }

      return null;
    }

    // Animate movement/drill/fall
    this.moveTimer += dt;
    const t = Math.min(1, this.moveTimer / this.moveDuration);
    const ts = WORLD.TILE_SIZE;

    this.pixelX = this.moveFromX * ts + (this.moveToX - this.moveFromX) * ts * t;
    this.pixelY = this.moveFromY * ts + (this.moveToY - this.moveFromY) * ts * t;

    if (t >= 1) {
      // Arrival
      this.gridX = this.moveToX;
      this.gridY = this.moveToY;
      this._syncPixelPos();

      if (this.state === PSTATE.DRILLING) {
        // Destroy the tile, collect mineral
        const tileType = this._drillTileType;
        this._drillWorld.setTile(this.moveToX, this.moveToY, TILE.AIR);

        if (tileType >= 10 && tileType <= 19) {
          const mineral = MINERALS[tileType];
          if (mineral && this.cargoWeight + mineral.weight <= this.maxCargo) {
            this.cargo.push({
              tileType,
              name: mineral.name,
              value: mineral.value,
              weight: mineral.weight,
            });
            this.cargoWeight += mineral.weight;
          }
        }
        this.fallDistance = 0;
      }

      if (this.state === PSTATE.FALLING) {
        this.fallDistance++;
      } else {
        this.fallDistance = 0;
      }

      this.state = PSTATE.IDLE;
    }

    return null;
  }

  // Check if player is at surface level
  isAtSurface() {
    return this.gridY <= 0;
  }

  // Sell all cargo
  sellCargo() {
    let total = 0;
    for (const item of this.cargo) {
      total += item.value;
    }
    this.money += total;
    this.cargo = [];
    this.cargoWeight = 0;
    return total;
  }

  // Buy upgrade (returns true if successful)
  buyUpgrade(category) {
    const currentLevel = this.upgrades[category];
    if (currentLevel >= 9) return false; // max level
    const nextTier = UPGRADES[category][currentLevel + 1];
    if (this.money < nextTier.cost) return false;
    this.money -= nextTier.cost;
    this.upgrades[category] = currentLevel + 1;

    // Apply immediate effects
    if (category === 'hull') {
      this.hp = this.maxHp; // restore HP on hull upgrade
    }
    if (category === 'fuel') {
      this.fuel = this.maxFuel; // fill tank on fuel upgrade
    }
    return true;
  }

  // Fill fuel (returns cost)
  fillFuel() {
    const needed = this.maxFuel - this.fuel;
    if (needed <= 0) return 0;
    const cost = Math.ceil(needed * PHYSICS.FUEL_COST_PER_UNIT);
    if (this.money < cost) {
      // Buy as much as possible
      const affordable = Math.floor(this.money / PHYSICS.FUEL_COST_PER_UNIT);
      if (affordable <= 0) return 0;
      this.fuel += affordable;
      const partialCost = Math.ceil(affordable * PHYSICS.FUEL_COST_PER_UNIT);
      this.money -= partialCost;
      return partialCost;
    }
    this.money -= cost;
    this.fuel = this.maxFuel;
    return cost;
  }

  // Repair hull
  repairHull() {
    const needed = this.maxHp - this.hp;
    if (needed <= 0) return 0;
    const cost = Math.ceil(needed * 0.3);
    if (this.money < cost) return 0;
    this.money -= cost;
    this.hp = this.maxHp;
    return cost;
  }

  // Load from save data
  loadState(data) {
    this.money = data.money;
    this.gridX = data.gridX;
    this.gridY = data.gridY;
    this.hp = data.hp;
    this.fuel = data.fuel;
    this.cargo = data.cargo || [];
    this.cargoWeight = this.cargo.reduce((sum, c) => sum + c.weight, 0);
    this.upgrades = { ...data.upgrades };
    this.maxDepthReached = data.maxDepthReached || 0;
    this._syncPixelPos();
  }
}
