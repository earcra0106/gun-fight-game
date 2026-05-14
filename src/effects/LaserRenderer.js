// ===== LaserRenderer.js — High-Quality Laser Beam Drawing =====
// Multi-layer additive lines with reflection-based escalation.

import { Graphics, Container, BlurFilter } from 'pixi.js';
import { CONFIG } from '../core/State.js';

export class LaserRenderer {
  constructor() {
    this.container = new Container();

    // Glow layer (wide, blurred)
    this.glowGraphics = new Graphics();
    this.glowGraphics.blendMode = 'add';
    const blur = new BlurFilter({ strength: 6, quality: 2 });
    this.glowGraphics.filters = [blur];
    this.glowGraphics.alpha = 0.4;
    this.container.addChild(this.glowGraphics);

    // Main beam
    this.mainGraphics = new Graphics();
    this.mainGraphics.blendMode = 'add';
    this.container.addChild(this.mainGraphics);

    // Core (thin white center)
    this.coreGraphics = new Graphics();
    this.coreGraphics.blendMode = 'add';
    this.container.addChild(this.coreGraphics);

    this._pulseTime = 0;
  }

  /**
   * Draw laser paths for both players.
   * @param {object[]} laserPaths - array of { points, hitPlayer, reflections, color }
   * @param {number} time - elapsed game time for animation
   */
  draw(laserPaths, time) {
    this._pulseTime = time;

    this.glowGraphics.clear();
    this.mainGraphics.clear();
    this.coreGraphics.clear();

    for (const path of laserPaths) {
      if (!path || path.points.length < 2) continue;
      this._drawPath(path);
    }
  }

  _drawPath(path) {
    const { points, reflections, color } = path;
    const pulse = Math.sin(this._pulseTime * 15) * 0.15 + 1;

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];

      // Escalation factor based on segment's reflection depth
      const depth = i; // how many reflections deep this segment is
      const escalation = 1 + depth * 0.15;
      const intensityBoost = Math.min(2.0, escalation);

      // Base widths
      const glowWidth = (CONFIG.LASER_BASE_WIDTH * 6 + depth * 3) * pulse;
      const mainWidth = (CONFIG.LASER_BASE_WIDTH + depth * 0.8) * pulse;
      const coreWidth = (1.5 + depth * 0.3) * pulse;

      // Color shift toward white with more reflections
      const whiteShift = Math.min(1, depth / 8);
      const segColor = lerpColor(color, 0xffffff, whiteShift * 0.5);
      const segAlpha = Math.min(1, 0.7 + depth * 0.05);

      // Glow
      this.glowGraphics
        .moveTo(p0.x, p0.y)
        .lineTo(p1.x, p1.y)
        .stroke({ color, width: glowWidth, alpha: 0.3 * intensityBoost });

      // Main beam
      this.mainGraphics
        .moveTo(p0.x, p0.y)
        .lineTo(p1.x, p1.y)
        .stroke({ color: segColor, width: mainWidth, alpha: segAlpha });

      // Core
      this.coreGraphics
        .moveTo(p0.x, p0.y)
        .lineTo(p1.x, p1.y)
        .stroke({ color: 0xffffff, width: coreWidth, alpha: 0.8 });
    }

    // Draw reflection points (bright dots at bounce locations)
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i];
      const dotSize = 3 + i * 0.5;
      this.mainGraphics
        .circle(p.x, p.y, dotSize)
        .fill({ color: 0xffffff, alpha: 0.9 });
    }
  }
}

/** Linearly interpolate between two hex colors */
function lerpColor(c1, c2, t) {
  const r1 = (c1 >> 16) & 0xff, g1 = (c1 >> 8) & 0xff, b1 = c1 & 0xff;
  const r2 = (c2 >> 16) & 0xff, g2 = (c2 >> 8) & 0xff, b2 = c2 & 0xff;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}
