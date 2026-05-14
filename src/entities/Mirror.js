// ===== Mirror.js — Mirror Entity =====
// Short reflective line segment with 3-second lifespan, placement animation, and decay.

import { Graphics, Container, BlurFilter } from 'pixi.js';
import { CONFIG } from '../core/State.js';

export class Mirror {
  /**
   * @param {number} x - virtual X position (center)
   * @param {number} y - virtual Y position (center)
   * @param {number} angle - degrees (45 or 135)
   * @param {number} ownerId - player index (0 or 1)
   * @param {number} color - hex color matching owner
   */
  constructor(x, y, angle, ownerId, color) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.ownerId = ownerId;
    this.color = color;
    this.length = CONFIG.MIRROR_LENGTH;
    this.lifetime = CONFIG.MIRROR_LIFETIME;
    this.elapsed = 0;
    this.alive = true;
    this.spawnProgress = 0; // 0 → 1 for spawn animation

    // PixiJS display
    this.container = new Container();

    // Glow layer
    this.glowGraphics = new Graphics();
    this.glowGraphics.blendMode = 'add';
    const blur = new BlurFilter({ strength: 8, quality: 2 });
    this.glowGraphics.filters = [blur];
    this.glowGraphics.alpha = 0.5;
    this.container.addChild(this.glowGraphics);

    // Main mirror line
    this.mainGraphics = new Graphics();
    this.mainGraphics.blendMode = 'add';
    this.container.addChild(this.mainGraphics);

    // Core bright line
    this.coreGraphics = new Graphics();
    this.coreGraphics.blendMode = 'add';
    this.container.addChild(this.coreGraphics);

    this.container.x = x;
    this.container.y = y;

    this.draw();
  }

  /** Draw the mirror line */
  draw() {
    const halfLen = (this.length / 2) * this.spawnProgress;
    const rad = (this.angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const x1 = -cos * halfLen;
    const y1 = -sin * halfLen;
    const x2 = cos * halfLen;
    const y2 = sin * halfLen;

    // Remaining life ratio
    const lifeRatio = Math.max(0, 1 - this.elapsed / this.lifetime);
    const flickering = lifeRatio < 0.33;
    const flickerAlpha = flickering
      ? (Math.sin(this.elapsed * 25) * 0.5 + 0.5) * 0.7 + 0.3
      : 1.0;

    // Main line
    this.mainGraphics.clear();
    this.mainGraphics
      .moveTo(x1, y1)
      .lineTo(x2, y2)
      .stroke({ color: this.color, width: 4, alpha: flickerAlpha * 0.9 });

    // End caps (small diamonds)
    const capSize = 4 * this.spawnProgress;
    this.mainGraphics
      .star(x1, y1, 4, capSize, capSize * 0.5)
      .fill({ color: this.color, alpha: flickerAlpha * 0.8 });
    this.mainGraphics
      .star(x2, y2, 4, capSize, capSize * 0.5)
      .fill({ color: this.color, alpha: flickerAlpha * 0.8 });

    // Glow line (wider)
    this.glowGraphics.clear();
    this.glowGraphics
      .moveTo(x1, y1)
      .lineTo(x2, y2)
      .stroke({ color: this.color, width: 12, alpha: flickerAlpha * 0.6 });

    // Core line (thin white center)
    this.coreGraphics.clear();
    this.coreGraphics
      .moveTo(x1, y1)
      .lineTo(x2, y2)
      .stroke({ color: 0xffffff, width: 1.5, alpha: flickerAlpha * 0.7 });
  }

  /** Get segment data for laser collision */
  getSegment() {
    if (!this.alive || this.spawnProgress < 0.5) return null;
    const halfLen = (this.length / 2) * this.spawnProgress;
    const rad = (this.angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      x1: this.x - cos * halfLen,
      y1: this.y - sin * halfLen,
      x2: this.x + cos * halfLen,
      y2: this.y + sin * halfLen,
      ownerId: this.ownerId,
    };
  }

  /** Update every frame */
  update(dt) {
    if (!this.alive) return;

    this.elapsed += dt;

    // Spawn animation (0.15s ease-out)
    if (this.spawnProgress < 1) {
      this.spawnProgress = Math.min(1, this.spawnProgress + dt / 0.15);
    }

    // Check lifetime
    if (this.elapsed >= this.lifetime) {
      this.alive = false;
      return;
    }

    this.draw();
  }

  /** Get death position for particle emission */
  getDeathParticleData() {
    const halfLen = this.length / 2;
    const rad = (this.angle * Math.PI) / 180;
    return {
      x: this.x,
      y: this.y,
      angle: this.angle,
      color: this.color,
      length: this.length,
      cos: Math.cos(rad),
      sin: Math.sin(rad),
      halfLen,
    };
  }
}
