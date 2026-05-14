// ===== Player.js — Player Entity =====
// Neon diamond shape with glow, movement, and laser origin.

import { Graphics, Container, BlurFilter } from 'pixi.js';
import { CONFIG, VIRTUAL_H } from '../core/State.js';

export class Player {
  /**
   * @param {object} playerState - reference to GameState.players[i]
   */
  constructor(playerState) {
    this.state = playerState;
    this.container = new Container();

    // Glow layer (blurred duplicate behind main shape)
    this.glowGraphics = new Graphics();
    this.glowGraphics.blendMode = 'add';
    const blur = new BlurFilter({ strength: 12, quality: 3 });
    this.glowGraphics.filters = [blur];
    this.glowGraphics.alpha = 0.6;
    this.container.addChild(this.glowGraphics);

    // Main diamond shape
    this.mainGraphics = new Graphics();
    this.mainGraphics.blendMode = 'add';
    this.container.addChild(this.mainGraphics);

    // Core (bright center)
    this.coreGraphics = new Graphics();
    this.coreGraphics.blendMode = 'add';
    this.container.addChild(this.coreGraphics);

    // Stock indicators
    this.stockContainer = new Container();
    this.container.addChild(this.stockContainer);

    this._lastStocks = -1;
    this._invFlicker = 0;

    this.drawShape();
  }

  /** Draw the diamond shape */
  drawShape() {
    const s = CONFIG.PLAYER_SIZE;
    const color = this.state.color;
    const dir = this.state.direction;

    // Main diamond — elongated in facing direction
    this.mainGraphics.clear();
    this.mainGraphics
      .moveTo(s * 1.5 * dir, 0)           // tip (facing direction)
      .lineTo(0, -s * 0.7)                // top
      .lineTo(-s * 0.8 * dir, 0)          // back
      .lineTo(0, s * 0.7)                 // bottom
      .closePath()
      .fill({ color, alpha: 0.3 })
      .stroke({ color, width: 2.5, alpha: 1 });

    // Glow diamond (larger, blurred)
    this.glowGraphics.clear();
    const gs = s * 1.3;
    this.glowGraphics
      .moveTo(gs * 1.5 * dir, 0)
      .lineTo(0, -gs * 0.7)
      .lineTo(-gs * 0.8 * dir, 0)
      .lineTo(0, gs * 0.7)
      .closePath()
      .fill({ color, alpha: 0.5 });

    // Core (small bright center)
    this.coreGraphics.clear();
    this.coreGraphics
      .circle(0, 0, 4)
      .fill({ color: 0xffffff, alpha: 0.9 });
  }

  /** Update stock indicator dots */
  updateStockDisplay() {
    if (this._lastStocks === this.state.stocks) return;
    this._lastStocks = this.state.stocks;

    this.stockContainer.removeChildren();

    const dotSize = 6;
    const spacing = 18;
    const dir = this.state.direction;
    const startX = -dir * 50;

    for (let i = 0; i < this.state.stocks; i++) {
      const dot = new Graphics();
      dot
        .rect(-dotSize / 2, -dotSize / 2, dotSize, dotSize)
        .fill({ color: this.state.color, alpha: 0.9 });
      dot.rotation = Math.PI / 4; // rotate to diamond shape
      dot.x = startX;
      dot.y = -40 + i * spacing;
      dot.blendMode = 'add';
      this.stockContainer.addChild(dot);
    }
  }

  /** Get the laser emission point (tip of diamond) */
  getLaserOrigin() {
    return {
      x: this.state.x + CONFIG.PLAYER_SIZE * 1.5 * this.state.direction,
      y: this.state.y,
    };
  }

  /** Get laser direction (horizontal) */
  getLaserDirection() {
    return { x: this.state.direction, y: 0 };
  }

  /** Get hitbox for laser collision */
  getHitBox() {
    return {
      x: this.state.x,
      y: this.state.y,
      radius: CONFIG.PLAYER_HIT_RADIUS,
      index: this.state.index,
    };
  }

  /** Update every frame */
  update(dt, inputManager) {
    const input = inputManager.players[this.state.index];
    const speed = CONFIG.PLAYER_SPEED;

    // Movement — use absolute positioning from touch, or keyboard moveY
    if (input.isDragging) {
      // Absolute Y positioning from touch
      const targetY = inputManager.getRawY(this.state.index);
      if (targetY > 0) {
        this.state.y = Math.max(CONFIG.PLAYER_SIZE, Math.min(VIRTUAL_H - CONFIG.PLAYER_SIZE, targetY));
      }
    } else if (Math.abs(input.moveY) > 0.1) {
      // Keyboard: relative movement
      this.state.y += input.moveY * speed * dt;
      this.state.y = Math.max(CONFIG.PLAYER_SIZE, Math.min(VIRTUAL_H - CONFIG.PLAYER_SIZE, this.state.y));
    }

    // Invincibility flicker
    this._invFlicker += dt * 20;
    if (this.state.invincible > 0) {
      this.container.alpha = Math.sin(this._invFlicker * Math.PI) > 0 ? 0.9 : 0.2;
    } else {
      this.container.alpha = 1;
    }

    // Update position
    this.container.x = this.state.x;
    this.container.y = this.state.y;

    // Update stocks
    this.updateStockDisplay();
  }
}
