// Tile type enum
export const TILE = Object.freeze({
  AIR:        0,
  DIRT:       1,
  DIRT_MED:   2,
  DIRT_HARD:  3,
  DIRT_VHARD: 4,
  ROCK:       5,
  // Minerals 10-19
  IRONIUM:    10,
  BRONZIUM:   11,
  SILVERIUM:  12,
  GOLDIUM:    13,
  PLATINIUM:  14,
  EINSTEINIUM:15,
  EMERALD:    16,
  RUBY:       17,
  DIAMOND:    18,
  AMAZONITE:  19,
});

// Mineral data keyed by tile type
export const MINERALS = Object.freeze({
  [TILE.IRONIUM]:     { name: 'Ironium',     value: 30,      weight: 1, color: '#8B7355', depthMin: 1,   depthMax: 80,  rarity: 0.08, drillReq: 1 },
  [TILE.BRONZIUM]:    { name: 'Bronzium',    value: 60,      weight: 1, color: '#CD7F32', depthMin: 1,   depthMax: 100, rarity: 0.06, drillReq: 1 },
  [TILE.SILVERIUM]:   { name: 'Silverium',   value: 100,     weight: 2, color: '#C0C0C0', depthMin: 50,  depthMax: 200, rarity: 0.05, drillReq: 2 },
  [TILE.GOLDIUM]:     { name: 'Goldium',     value: 250,     weight: 2, color: '#FFD700', depthMin: 50,  depthMax: 250, rarity: 0.04, drillReq: 3 },
  [TILE.PLATINIUM]:   { name: 'Platinium',   value: 750,     weight: 3, color: '#E5E4E2', depthMin: 150, depthMax: 350, rarity: 0.03, drillReq: 4 },
  [TILE.EINSTEINIUM]: { name: 'Einsteinium', value: 2000,    weight: 3, color: '#7DF9FF', depthMin: 150, depthMax: 400, rarity: 0.025, drillReq: 5 },
  [TILE.EMERALD]:     { name: 'Emerald',     value: 5000,    weight: 4, color: '#50C878', depthMin: 300, depthMax: 470, rarity: 0.02, drillReq: 6 },
  [TILE.RUBY]:        { name: 'Ruby',        value: 20000,   weight: 4, color: '#E0115F', depthMin: 300, depthMax: 480, rarity: 0.015, drillReq: 7 },
  [TILE.DIAMOND]:     { name: 'Diamond',     value: 100000,  weight: 5, color: '#B9F2FF', depthMin: 450, depthMax: 500, rarity: 0.008, drillReq: 8 },
  [TILE.AMAZONITE]:   { name: 'Amazonite',   value: 500000,  weight: 5, color: '#00C4B0', depthMin: 470, depthMax: 500, rarity: 0.004, drillReq: 9 },
});

// Terrain hardness: drill level required and drill time in ms
export const TERRAIN = Object.freeze({
  [TILE.DIRT]:       { drillReq: 1, drillTime: 200 },
  [TILE.DIRT_MED]:   { drillReq: 2, drillTime: 350 },
  [TILE.DIRT_HARD]:  { drillReq: 4, drillTime: 500 },
  [TILE.DIRT_VHARD]: { drillReq: 6, drillTime: 650 },
  [TILE.ROCK]:       { drillReq: 99, drillTime: 9999 }, // unbreakable
});

// Returns terrain data for a tile type (dirt or mineral embedded in dirt)
export function getTerrainData(tileType) {
  if (tileType >= 10 && tileType <= 19) {
    const mineral = MINERALS[tileType];
    // Mineral drill time based on surrounding dirt hardness + mineral difficulty
    return { drillReq: mineral.drillReq, drillTime: 200 + mineral.drillReq * 50 };
  }
  return TERRAIN[tileType] || null;
}

// Dirt colors by type (base color, darkens with depth in renderer)
export const DIRT_COLORS = Object.freeze({
  [TILE.DIRT]:       '#8B6914',
  [TILE.DIRT_MED]:   '#6B4F12',
  [TILE.DIRT_HARD]:  '#4A3510',
  [TILE.DIRT_VHARD]: '#2E200A',
});

// Upgrade definitions: 10 tiers each
function makeTiers(baseCost, costMult, baseVal, valMult, labels) {
  const tiers = [];
  for (let i = 0; i < 10; i++) {
    tiers.push({
      level: i + 1,
      cost: Math.round(baseCost * Math.pow(costMult, i)),
      value: Math.round(baseVal + valMult * i),
      label: labels[i] || `Tier ${i + 1}`,
    });
  }
  return Object.freeze(tiers);
}

export const UPGRADES = Object.freeze({
  drill: Object.freeze([
    { level: 1, cost: 0,     value: 1, label: 'Basic Drill' },
    { level: 2, cost: 200,   value: 2, label: 'Iron Drill' },
    { level: 3, cost: 800,   value: 3, label: 'Steel Drill' },
    { level: 4, cost: 2500,  value: 4, label: 'Titanium Drill' },
    { level: 5, cost: 8000,  value: 5, label: 'Diamond Drill' },
    { level: 6, cost: 25000, value: 6, label: 'Plasma Drill' },
    { level: 7, cost: 75000, value: 7, label: 'Laser Drill' },
    { level: 8, cost: 200000,value: 8, label: 'Quantum Drill' },
    { level: 9, cost: 500000,value: 9, label: 'Neutron Drill' },
    { level: 10,cost:1500000,value: 10,label: 'Antimatter Drill' },
  ]),
  hull: Object.freeze([
    { level: 1, cost: 0,      value: 100, label: 'Basic Hull' },
    { level: 2, cost: 300,    value: 150, label: 'Reinforced Hull' },
    { level: 3, cost: 1000,   value: 200, label: 'Steel Hull' },
    { level: 4, cost: 3000,   value: 275, label: 'Titanium Hull' },
    { level: 5, cost: 10000,  value: 350, label: 'Composite Hull' },
    { level: 6, cost: 30000,  value: 450, label: 'Nano Hull' },
    { level: 7, cost: 80000,  value: 575, label: 'Carbon Hull' },
    { level: 8, cost: 250000, value: 700, label: 'Diamond Hull' },
    { level: 9, cost: 600000, value: 850, label: 'Quantum Hull' },
    { level: 10,cost:1800000, value: 1000,label: 'Indestructible Hull' },
  ]),
  fuel: Object.freeze([
    { level: 1, cost: 0,      value: 50,  label: 'Basic Tank' },
    { level: 2, cost: 250,    value: 80,  label: 'Medium Tank' },
    { level: 3, cost: 900,    value: 120, label: 'Large Tank' },
    { level: 4, cost: 2800,   value: 170, label: 'Huge Tank' },
    { level: 5, cost: 9000,   value: 230, label: 'Mega Tank' },
    { level: 6, cost: 28000,  value: 300, label: 'Giga Tank' },
    { level: 7, cost: 70000,  value: 400, label: 'Tera Tank' },
    { level: 8, cost: 220000, value: 520, label: 'Peta Tank' },
    { level: 9, cost: 550000, value: 680, label: 'Exa Tank' },
    { level: 10,cost:1600000, value: 900, label: 'Infinite Tank' },
  ]),
  cargo: Object.freeze([
    { level: 1, cost: 0,      value: 10, label: 'Basic Bay' },
    { level: 2, cost: 200,    value: 15, label: 'Medium Bay' },
    { level: 3, cost: 750,    value: 22, label: 'Large Bay' },
    { level: 4, cost: 2500,   value: 30, label: 'Huge Bay' },
    { level: 5, cost: 7500,   value: 40, label: 'Mega Bay' },
    { level: 6, cost: 22000,  value: 55, label: 'Giga Bay' },
    { level: 7, cost: 65000,  value: 75, label: 'Tera Bay' },
    { level: 8, cost: 200000, value: 100,label: 'Peta Bay' },
    { level: 9, cost: 500000, value: 135,label: 'Exa Bay' },
    { level: 10,cost:1400000, value: 180,label: 'Infinite Bay' },
  ]),
  radiator: Object.freeze([
    { level: 1, cost: 0,      value: 100, label: 'Basic Radiator' },
    { level: 2, cost: 350,    value: 150, label: 'Copper Radiator' },
    { level: 3, cost: 1200,   value: 210, label: 'Silver Radiator' },
    { level: 4, cost: 3500,   value: 280, label: 'Gold Radiator' },
    { level: 5, cost: 12000,  value: 350, label: 'Platinum Radiator' },
    { level: 6, cost: 35000,  value: 400, label: 'Diamond Radiator' },
    { level: 7, cost: 90000,  value: 440, label: 'Plasma Radiator' },
    { level: 8, cost: 280000, value: 475, label: 'Quantum Radiator' },
    { level: 9, cost: 650000, value: 500, label: 'Neutron Radiator' },
    { level: 10,cost:2000000, value: 520, label: 'Absolute Zero' },
  ]),
});

// World dimensions
export const WORLD = Object.freeze({
  WIDTH: 60,
  DEPTH: 500,
  TILE_SIZE: 32,
  SKY_ROWS: 8, // rows of sky above ground for flying
});

// Building x-ranges on surface (tile coordinates)
export const BUILDINGS = Object.freeze({
  fuelStation:        { xMin: 5,  xMax: 14, label: 'FUEL', color: '#E74C3C' },
  upgradeShop:        { xMin: 22, xMax: 37, label: 'UPGRADES', color: '#3498DB' },
  mineralProcessing:  { xMin: 44, xMax: 55, label: 'SELL MINERALS', color: '#2ECC71' },
});

// Game states
export const STATE = Object.freeze({
  PLAYING:   0,
  SHOP_FUEL: 1,
  SHOP_UPGRADES: 2,
  SHOP_SELL: 3,
  GAME_OVER: 4,
});

// Physics / balance constants
export const PHYSICS = Object.freeze({
  MOVE_TIME: 150,        // ms to move one tile
  DRILL_EXTRA: 0,        // extra ms added to drill (on top of terrain drillTime)
  FALL_SPEED: 100,       // ms per tile when falling
  FLY_UP_FUEL: 2,        // fuel per tile flying up
  MOVE_FUEL: 1,          // fuel per tile moving
  DRILL_FUEL: 1.5,       // fuel per tile drilling
  FALL_DAMAGE_PER_TILE: 15, // damage per tile fallen beyond 1
  HEAT_DAMAGE_PER_SEC: 5,   // hull damage per second when overheated
  FUEL_COST_PER_UNIT: 0.5,  // cost to refuel per unit
  INPUT_REPEAT_DELAY: 80,   // ms delay for input repeat after tile arrival
  STARTING_MONEY: 20,
  GRAVITY_DELAY: 80,     // ms before gravity kicks in after arriving at empty tile
});
