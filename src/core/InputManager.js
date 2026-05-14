// ===== InputManager.js — Split-Screen Touch & Keyboard Input =====
// Identifies P1 (left half) vs P2 (right half) by touch position.
// Also supports keyboard for PC dev/play.

import { VIRTUAL_W, VIRTUAL_H } from './State.js';

/** Per-player input snapshot */
class PlayerInput {
  constructor() {
    this.moveY = 0;            // -1.0 to 1.0 normalized vertical drag
    this.tapPosition = null;   // { x, y } in virtual coords, or null
    this.isDragging = false;
    this._dragStartY = 0;
    this._dragCurrentY = 0;
    this._rawY = 0;            // raw virtual Y for absolute positioning
  }
}

export class InputManager {
  constructor() {
    /** @type {PlayerInput[]} */
    this.players = [new PlayerInput(), new PlayerInput()];

    // Track active pointers → player mapping
    /** @type {Map<number, {playerId: number, startX: number, startY: number, currentX: number, currentY: number, isTap: boolean}>} */
    this._pointers = new Map();

    // Keyboard state
    this._keys = new Set();

    // Transform info (set by resize)
    this._canvasRect = { x: 0, y: 0, w: 1920, h: 1080 };
    this._scaleX = 1;
    this._scaleY = 1;
    this._offsetX = 0;
    this._offsetY = 0;

    this._tapThreshold = 15; // max movement to count as tap (screen px)
  }

  /** Bind to the canvas element */
  bind(canvas) {
    this._canvas = canvas;

    // Pointer events (unified touch + mouse)
    canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e), { passive: false });
    canvas.addEventListener('pointermove', (e) => this._onPointerMove(e), { passive: false });
    canvas.addEventListener('pointerup', (e) => this._onPointerUp(e), { passive: false });
    canvas.addEventListener('pointercancel', (e) => this._onPointerUp(e), { passive: false });

    // Prevent context menu
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Keyboard
    window.addEventListener('keydown', (e) => {
      this._keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this._keys.delete(e.code);
    });
  }

  /** Update canvas transform info (call on resize) */
  updateTransform(canvasRect, scale, offsetX, offsetY) {
    this._canvasRect = canvasRect;
    this._scaleX = scale;
    this._scaleY = scale;
    this._offsetX = offsetX;
    this._offsetY = offsetY;
  }

  /** Convert screen coordinates to virtual canvas coordinates */
  _screenToVirtual(screenX, screenY) {
    const rect = this._canvas.getBoundingClientRect();
    const localX = screenX - rect.left;
    const localY = screenY - rect.top;
    return {
      x: (localX - this._offsetX) / this._scaleX,
      y: (localY - this._offsetY) / this._scaleY,
    };
  }

  /** Determine which player a virtual X coordinate belongs to */
  _getPlayerId(virtualX) {
    return virtualX < VIRTUAL_W / 2 ? 0 : 1;
  }

  _onPointerDown(e) {
    e.preventDefault();
    const vPos = this._screenToVirtual(e.clientX, e.clientY);
    const playerId = this._getPlayerId(vPos.x);

    this._pointers.set(e.pointerId, {
      playerId,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      virtualX: vPos.x,
      virtualY: vPos.y,
      isTap: true,
    });

    // Set drag state
    const input = this.players[playerId];
    input.isDragging = true;
    input._rawY = vPos.y;
    input._dragStartY = vPos.y;
    input._dragCurrentY = vPos.y;
  }

  _onPointerMove(e) {
    e.preventDefault();
    const ptr = this._pointers.get(e.pointerId);
    if (!ptr) return;

    ptr.currentX = e.clientX;
    ptr.currentY = e.clientY;

    const vPos = this._screenToVirtual(e.clientX, e.clientY);
    ptr.virtualX = vPos.x;
    ptr.virtualY = vPos.y;

    // Check if moved enough to not be a tap
    const dx = e.clientX - ptr.startX;
    const dy = e.clientY - ptr.startY;
    if (Math.sqrt(dx * dx + dy * dy) > this._tapThreshold) {
      ptr.isTap = false;
    }

    // Update drag
    const input = this.players[ptr.playerId];
    input._rawY = vPos.y;
    input._dragCurrentY = vPos.y;
  }

  _onPointerUp(e) {
    e.preventDefault();
    const ptr = this._pointers.get(e.pointerId);
    if (!ptr) return;

    // If it was a tap (minimal movement), register as mirror placement
    if (ptr.isTap) {
      const input = this.players[ptr.playerId];
      input.tapPosition = { x: ptr.virtualX, y: ptr.virtualY };
    }

    // Clear drag state
    const input = this.players[ptr.playerId];
    input.isDragging = false;

    this._pointers.delete(e.pointerId);
  }

  /** Process keyboard input into PlayerInput (call every frame) */
  _processKeyboard() {
    // P1: WASD for movement, Q/E for mirrors
    const p1 = this.players[0];
    if (this._keys.has('KeyW')) p1.moveY = -1;
    else if (this._keys.has('KeyS')) p1.moveY = 1;
    else if (!p1.isDragging) p1.moveY = 0;

    if (this._keys.has('KeyQ')) {
      // Place mirror at 45° near player
      p1.tapPosition = { x: 300, y: p1._rawY - 80, angle: 45 };
      this._keys.delete('KeyQ');
    }
    if (this._keys.has('KeyE')) {
      // Place mirror at 135° near player
      p1.tapPosition = { x: 300, y: p1._rawY + 80, angle: 135 };
      this._keys.delete('KeyE');
    }

    // P2: Arrow keys for movement, Numpad1/3 or [/] for mirrors
    const p2 = this.players[1];
    if (this._keys.has('ArrowUp')) p2.moveY = -1;
    else if (this._keys.has('ArrowDown')) p2.moveY = 1;
    else if (!p2.isDragging) p2.moveY = 0;

    if (this._keys.has('BracketLeft') || this._keys.has('Numpad1')) {
      p2.tapPosition = { x: VIRTUAL_W - 300, y: p2._rawY - 80, angle: 45 };
      this._keys.delete('BracketLeft');
      this._keys.delete('Numpad1');
    }
    if (this._keys.has('BracketRight') || this._keys.has('Numpad3')) {
      p2.tapPosition = { x: VIRTUAL_W - 300, y: p2._rawY + 80, angle: 135 };
      this._keys.delete('BracketRight');
      this._keys.delete('Numpad3');
    }
  }

  /** Main update — call once per frame before game logic */
  update() {
    // Process active pointer drags into moveY
    for (const [, ptr] of this._pointers) {
      const input = this.players[ptr.playerId];
      // Use absolute virtual Y position for player positioning
      input._rawY = ptr.virtualY;
      // Calculate relative movement from drag
      const dragDelta = ptr.virtualY - ptr.startY;
      input.moveY = Math.max(-1, Math.min(1, dragDelta / 200));
    }

    this._processKeyboard();
  }

  /** Clear per-frame events (call at end of frame) */
  clearFrameEvents() {
    for (const p of this.players) {
      p.tapPosition = null;
    }
  }

  /** Get the raw virtual Y for absolute player positioning */
  getRawY(playerId) {
    return this.players[playerId]._rawY;
  }
}
