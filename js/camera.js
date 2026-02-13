import { WORLD } from './config.js';

export class Camera {
  constructor(canvasWidth, canvasHeight) {
    this.x = 0; // world pixel coordinates (top-left of viewport)
    this.y = 0;
    this.w = canvasWidth;
    this.h = canvasHeight;
    this.lerpSpeed = 0.12;
  }

  resize(canvasWidth, canvasHeight) {
    this.w = canvasWidth;
    this.h = canvasHeight;
  }

  // Follow target with lerp (targetX/Y in world pixels, centered)
  follow(targetX, targetY) {
    const goalX = targetX - this.w / 2;
    const goalY = targetY - this.h / 2;

    this.x += (goalX - this.x) * this.lerpSpeed;
    this.y += (goalY - this.y) * this.lerpSpeed;

    this.clamp();
  }

  // Snap camera to target immediately (no lerp)
  snapTo(targetX, targetY) {
    this.x = targetX - this.w / 2;
    this.y = targetY - this.h / 2;
    this.clamp();
  }

  clamp() {
    const ts = WORLD.TILE_SIZE;
    const worldPixelW = WORLD.WIDTH * ts;
    // Sky extends above, so min Y can be negative
    const minY = -WORLD.SKY_ROWS * ts;
    const maxY = WORLD.DEPTH * ts - this.h;

    this.x = Math.max(0, Math.min(this.x, worldPixelW - this.w));
    this.y = Math.max(minY, Math.min(this.y, maxY));
  }

  // Convert world pixel to screen pixel
  worldToScreen(wx, wy) {
    return { x: wx - this.x, y: wy - this.y };
  }

  // Convert screen pixel to world pixel
  screenToWorld(sx, sy) {
    return { x: sx + this.x, y: sy + this.y };
  }

  // Get visible tile range (in internal row/col, including sky offset)
  getVisibleTileRange() {
    const ts = WORLD.TILE_SIZE;
    // Camera y=0 corresponds to world y=0 (surface), but tiles are stored with sky offset
    // World pixel y = (worldRow - SKY_ROWS) * ts, so worldRow = y/ts + SKY_ROWS
    const startCol = Math.max(0, Math.floor(this.x / ts));
    const endCol = Math.min(WORLD.WIDTH - 1, Math.ceil((this.x + this.w) / ts));
    const startRow = Math.max(0, Math.floor(this.y / ts) + WORLD.SKY_ROWS);
    const endRow = Math.min(WORLD.SKY_ROWS + WORLD.DEPTH - 1, Math.ceil((this.y + this.h) / ts) + WORLD.SKY_ROWS);

    return { startCol, endCol, startRow, endRow };
  }
}
