import { TILE, MINERALS, WORLD } from './config.js';

// Mulberry32 seeded PRNG
function mulberry32(seed) {
  let s = seed | 0;
  return function() {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.width = WORLD.WIDTH;
    this.depth = WORLD.DEPTH;
    this.totalRows = WORLD.SKY_ROWS + this.depth; // sky rows + underground
    this.tiles = new Uint8Array(this.width * this.totalRows);
    this.minedTiles = new Set(); // track "x,y" strings for save
    this.generate();
  }

  generate() {
    const rng = mulberry32(this.seed);
    const w = this.width;
    const skyRows = WORLD.SKY_ROWS;

    // Fill sky rows with air
    for (let y = 0; y < skyRows; y++) {
      for (let x = 0; x < w; x++) {
        this.tiles[y * w + x] = TILE.AIR;
      }
    }

    // Fill underground
    for (let y = 0; y < this.depth; y++) {
      const row = y + skyRows; // actual array row
      for (let x = 0; x < w; x++) {
        // Rock borders
        if (x === 0 || x === w - 1) {
          this.tiles[row * w + x] = TILE.ROCK;
          continue;
        }

        // Surface row is air (y=0 underground = row skyRows)
        if (y === 0) {
          this.tiles[row * w + x] = TILE.AIR;
          continue;
        }

        // Determine dirt type by depth
        let dirtType;
        if (y < 100) dirtType = TILE.DIRT;
        else if (y < 200) dirtType = TILE.DIRT_MED;
        else if (y < 350) dirtType = TILE.DIRT_HARD;
        else dirtType = TILE.DIRT_VHARD;

        // Try to place a mineral
        let placed = false;
        for (const [tileType, mineral] of Object.entries(MINERALS)) {
          const tid = Number(tileType);
          if (y >= mineral.depthMin && y <= mineral.depthMax) {
            if (rng() < mineral.rarity) {
              this.tiles[row * w + x] = tid;
              placed = true;
              break;
            }
          }
        }

        if (!placed) {
          this.tiles[row * w + x] = dirtType;
        }
      }
    }

    // Rock bottom border
    const bottomRow = skyRows + this.depth - 1;
    for (let x = 0; x < w; x++) {
      this.tiles[bottomRow * w + x] = TILE.ROCK;
    }

    // Cave pockets
    const numCaves = 40 + Math.floor(rng() * 30);
    for (let c = 0; c < numCaves; c++) {
      const cx = 2 + Math.floor(rng() * (w - 4));
      const cy = skyRows + 5 + Math.floor(rng() * (this.depth - 15));
      const size = 1 + Math.floor(rng() * 3);
      for (let dy = -size; dy <= size; dy++) {
        for (let dx = -size; dx <= size; dx++) {
          if (dx * dx + dy * dy <= size * size + 1) {
            const tx = cx + dx;
            const ty = cy + dy;
            if (tx > 0 && tx < w - 1 && ty > skyRows + 1 && ty < skyRows + this.depth - 1) {
              this.tiles[ty * w + tx] = TILE.AIR;
            }
          }
        }
      }
    }
  }

  // Get tile at world coordinates (x = column, y = depth row where 0 = surface)
  // We store with sky offset internally
  getTile(x, y) {
    const row = y + WORLD.SKY_ROWS;
    if (x < 0 || x >= this.width || row < 0 || row >= this.totalRows) return TILE.ROCK;
    return this.tiles[row * this.width + x];
  }

  // Set tile using world coordinates
  setTile(x, y, type) {
    const row = y + WORLD.SKY_ROWS;
    if (x < 0 || x >= this.width || row < 0 || row >= this.totalRows) return;
    this.tiles[row * this.width + x] = type;
    this.minedTiles.add(`${x},${y}`);
  }

  // Get raw tile by internal row (for rendering)
  getRawTile(col, row) {
    if (col < 0 || col >= this.width || row < 0 || row >= this.totalRows) return TILE.ROCK;
    return this.tiles[row * this.width + col];
  }

  // Check if tile can be mined with given drill level
  isMineable(x, y, drillLevel) {
    const tile = this.getTile(x, y);
    if (tile === TILE.AIR) return false;
    if (tile === TILE.ROCK) return false;

    if (tile >= 10 && tile <= 19) {
      const mineral = MINERALS[tile];
      return mineral && drillLevel >= mineral.drillReq;
    }

    const { DIRT, DIRT_MED, DIRT_HARD, DIRT_VHARD } = TILE;
    const reqs = { [DIRT]: 1, [DIRT_MED]: 2, [DIRT_HARD]: 4, [DIRT_VHARD]: 6 };
    return drillLevel >= (reqs[tile] || 99);
  }

  // Apply mined tile deltas from save
  applyDeltas(deltas) {
    for (const [x, y, type] of deltas) {
      const row = y + WORLD.SKY_ROWS;
      if (row >= 0 && row < this.totalRows && x >= 0 && x < this.width) {
        this.tiles[row * this.width + x] = type;
        this.minedTiles.add(`${x},${y}`);
      }
    }
  }

  // Get deltas for saving
  getDeltas() {
    const deltas = [];
    for (const key of this.minedTiles) {
      const [x, y] = key.split(',').map(Number);
      const tile = this.getTile(x, y);
      deltas.push([x, y, tile]);
    }
    return deltas;
  }
}
