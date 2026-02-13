export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.direction = null; // {dx, dy} or null
    this.activeTouchId = null;
    this.dpad = { x: 0, y: 0, size: 0, btnSize: 0 }; // recalculated on resize
    this.keys = {};
    this.shopTap = null; // {x, y} for UI hit testing

    this.recalcLayout();
    this._bindEvents();
  }

  recalcLayout() {
    const margin = 20;
    const btnSize = 70;
    const padSize = btnSize * 3;
    this.dpad = {
      x: margin,
      y: this.canvas.height - padSize - margin,
      size: padSize,
      btnSize: btnSize,
    };
  }

  _bindEvents() {
    // Touch events
    this.canvas.addEventListener('touchstart', e => this._onTouchStart(e), { passive: false });
    this.canvas.addEventListener('touchmove', e => this._onTouchMove(e), { passive: false });
    this.canvas.addEventListener('touchend', e => this._onTouchEnd(e), { passive: false });
    this.canvas.addEventListener('touchcancel', e => this._onTouchEnd(e), { passive: false });

    // Keyboard
    window.addEventListener('keydown', e => {
      this.keys[e.key] = true;
    });
    window.addEventListener('keyup', e => {
      this.keys[e.key] = false;
    });

    // Prevent context menu
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());

    // Mouse fallback for desktop testing
    this.canvas.addEventListener('mousedown', e => this._onMouseDown(e));
    this.canvas.addEventListener('mousemove', e => this._onMouseMove(e));
    this.canvas.addEventListener('mouseup', e => this._onMouseUp(e));
    this._mouseDown = false;
  }

  _onMouseDown(e) {
    this._mouseDown = true;
    const pos = { x: e.clientX, y: e.clientY };
    const dir = this._dpadDirection(pos.x, pos.y);
    if (dir) {
      this.direction = dir;
    } else {
      this.shopTap = pos;
    }
  }

  _onMouseMove(e) {
    if (!this._mouseDown) return;
    const dir = this._dpadDirection(e.clientX, e.clientY);
    if (dir) {
      this.direction = dir;
    }
  }

  _onMouseUp(e) {
    this._mouseDown = false;
    this.direction = null;
  }

  _onTouchStart(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      const dir = this._dpadDirection(touch.clientX, touch.clientY);
      if (dir) {
        this.activeTouchId = touch.identifier;
        this.direction = dir;
      } else {
        // Non-dpad tap (for shop interaction)
        this.shopTap = { x: touch.clientX, y: touch.clientY };
      }
    }
  }

  _onTouchMove(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier === this.activeTouchId) {
        const dir = this._dpadDirection(touch.clientX, touch.clientY);
        if (dir) {
          this.direction = dir;
        }
      }
    }
  }

  _onTouchEnd(e) {
    e.preventDefault();
    for (const touch of e.changedTouches) {
      if (touch.identifier === this.activeTouchId) {
        this.activeTouchId = null;
        this.direction = null;
      }
    }
  }

  // Returns {dx, dy} if touch/pos is on dpad, null otherwise
  _dpadDirection(px, py) {
    const d = this.dpad;
    const rx = px - d.x;
    const ry = py - d.y;
    if (rx < 0 || ry < 0 || rx > d.size || ry > d.size) return null;

    const col = Math.floor(rx / d.btnSize);
    const row = Math.floor(ry / d.btnSize);

    // 3x3 grid: only cardinal directions active
    if (row === 0 && col === 1) return { dx: 0, dy: -1 }; // up
    if (row === 2 && col === 1) return { dx: 0, dy: 1 };  // down
    if (row === 1 && col === 0) return { dx: -1, dy: 0 }; // left
    if (row === 1 && col === 2) return { dx: 1, dy: 0 };  // right

    return null;
  }

  // Unified direction getter (touch or keyboard)
  getDirection() {
    if (this.direction) return this.direction;

    // Keyboard
    const up = this.keys['ArrowUp'] || this.keys['w'] || this.keys['W'];
    const down = this.keys['ArrowDown'] || this.keys['s'] || this.keys['S'];
    const left = this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A'];
    const right = this.keys['ArrowRight'] || this.keys['d'] || this.keys['D'];

    if (up && !down) return { dx: 0, dy: -1 };
    if (down && !up) return { dx: 0, dy: 1 };
    if (left && !right) return { dx: -1, dy: 0 };
    if (right && !left) return { dx: 1, dy: 0 };

    return null;
  }

  // Consume the shop tap (returns and clears)
  consumeShopTap() {
    const tap = this.shopTap;
    this.shopTap = null;
    return tap;
  }
}
