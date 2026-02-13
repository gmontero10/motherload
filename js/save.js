const SAVE_KEY = 'motherload_save';
const SAVE_VERSION = 1;

export function saveGame(world, player) {
  const data = {
    version: SAVE_VERSION,
    seed: world.seed,
    player: {
      money: player.money,
      gridX: player.gridX,
      gridY: player.gridY,
      hp: player.hp,
      fuel: player.fuel,
      cargo: player.cargo.slice(),
      upgrades: { ...player.upgrades },
      maxDepthReached: player.maxDepthReached,
    },
    minedTiles: world.getDeltas(),
  };

  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('Save failed:', e);
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.version !== SAVE_VERSION) return null;
    return data;
  } catch (e) {
    console.warn('Load failed:', e);
    return null;
  }
}

export function clearSave() {
  localStorage.removeItem(SAVE_KEY);
}

export function hasSave() {
  return localStorage.getItem(SAVE_KEY) !== null;
}
