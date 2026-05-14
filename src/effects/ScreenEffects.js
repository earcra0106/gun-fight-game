// ===== ScreenEffects.js — Full-Screen Visual Effects =====
// Screen shake, flash, slow-motion, "God Hand" zoom.

import { Graphics } from 'pixi.js';
import { GameState, VIRTUAL_W, VIRTUAL_H } from '../core/State.js';

export class ScreenEffects {
  /**
   * @param {import('pixi.js').Container} gameContainer - the main game stage
   */
  constructor(gameContainer) {
    this.gameContainer = gameContainer;
    this._baseX = 0;
    this._baseY = 0;
    this._baseScale = 1;

    // Flash overlay (white rectangle covering the entire virtual canvas)
    this.flashOverlay = new Graphics();
    this.flashOverlay.blendMode = 'add';
    this.flashOverlay.zIndex = 999;
    this.flashOverlay
      .rect(0, 0, VIRTUAL_W, VIRTUAL_H)
      .fill({ color: 0xffffff, alpha: 1 });
    this.flashOverlay.alpha = 0;
    // Will be added to stage by main.js
  }

  /** Set base position (used by resize logic) */
  setBase(x, y, scale) {
    this._baseX = x;
    this._baseY = y;
    this._baseScale = scale;
  }

  /** Update every frame */
  update(dt) {
    const shake = GameState.screenShake;
    const flash = GameState.flash;

    // Screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (shake.intensity > 0 && shake.duration > 0) {
      const progress = shake.elapsed / shake.duration;
      const decay = 1 - progress;
      const intensity = shake.intensity * decay;
      shakeX = (Math.random() - 0.5) * 2 * intensity;
      shakeY = (Math.random() - 0.5) * 2 * intensity;
    }

    this.gameContainer.x = this._baseX + shakeX;
    this.gameContainer.y = this._baseY + shakeY;

    // Zoom effect (for God Hand)
    const targetZoom = GameState.timeScale < 0.5 ? 1.03 : 1.0;
    const currentScale = this.gameContainer.scale.x / this._baseScale;
    const newScale = currentScale + (targetZoom - currentScale) * 0.1;
    this.gameContainer.scale.set(this._baseScale * newScale);

    // Flash overlay
    this.flashOverlay.alpha = flash.alpha;
  }
}
