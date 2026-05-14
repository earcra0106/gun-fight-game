// ===== BackgroundEffect.js — Cyber Void Background =====
// Subtle grid, drifting star particles, center divider line.

import { Graphics, Container } from 'pixi.js';
import { VIRTUAL_W, VIRTUAL_H } from '../core/State.js';

export class BackgroundEffect {
  constructor() {
    this.container = new Container();

    // Grid
    this.gridGraphics = new Graphics();
    this.container.addChild(this.gridGraphics);

    // Center divider
    this.dividerGraphics = new Graphics();
    this.dividerGraphics.blendMode = 'add';
    this.container.addChild(this.dividerGraphics);

    // Star particles
    this.starsContainer = new Container();
    this.container.addChild(this.starsContainer);

    /** @type {{ x: number, y: number, vx: number, vy: number, size: number, alpha: number, graphics: Graphics }[]} */
    this.stars = [];

    this._drawGrid();
    this._drawDivider();
    this._createStars();

    this._time = 0;
    this._reactivity = 0; // reacts to laser reflections
  }

  _drawGrid() {
    const g = this.gridGraphics;
    g.clear();
    const spacing = 80;
    const alpha = 0.025;

    // Vertical lines
    for (let x = 0; x <= VIRTUAL_W; x += spacing) {
      g.moveTo(x, 0).lineTo(x, VIRTUAL_H).stroke({ color: 0x00ffff, width: 0.5, alpha });
    }
    // Horizontal lines
    for (let y = 0; y <= VIRTUAL_H; y += spacing) {
      g.moveTo(0, y).lineTo(VIRTUAL_W, y).stroke({ color: 0x00ffff, width: 0.5, alpha });
    }
  }

  _drawDivider() {
    const g = this.dividerGraphics;
    g.clear();
    const cx = VIRTUAL_W / 2;
    const dashLen = 20;
    const gapLen = 15;

    for (let y = 0; y < VIRTUAL_H; y += dashLen + gapLen) {
      g.moveTo(cx, y).lineTo(cx, Math.min(y + dashLen, VIRTUAL_H))
        .stroke({ color: 0x334455, width: 1.5, alpha: 0.3 });
    }
  }

  _createStars() {
    const count = 60;
    for (let i = 0; i < count; i++) {
      const g = new Graphics();
      const size = 0.5 + Math.random() * 1.5;
      const alpha = 0.1 + Math.random() * 0.3;
      g.circle(0, 0, size).fill({ color: 0xffffff, alpha });
      g.blendMode = 'add';

      const star = {
        x: Math.random() * VIRTUAL_W,
        y: Math.random() * VIRTUAL_H,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 3,
        size,
        alpha,
        graphics: g,
      };

      g.x = star.x;
      g.y = star.y;
      this.starsContainer.addChild(g);
      this.stars.push(star);
    }
  }

  /** Notify of laser reflections (makes background pulse) */
  setReactivity(reflectionCount) {
    this._reactivity = Math.min(1, reflectionCount * 0.1);
  }

  /** Update every frame */
  update(dt) {
    this._time += dt;

    // Animate stars
    for (const star of this.stars) {
      star.x += star.vx * dt;
      star.y += star.vy * dt;

      // Wrap around
      if (star.x < 0) star.x += VIRTUAL_W;
      if (star.x > VIRTUAL_W) star.x -= VIRTUAL_W;
      if (star.y < 0) star.y += VIRTUAL_H;
      if (star.y > VIRTUAL_H) star.y -= VIRTUAL_H;

      star.graphics.x = star.x;
      star.graphics.y = star.y;
    }

    // Grid reactivity (subtle brightness pulse)
    const gridAlpha = 0.025 + this._reactivity * 0.03;
    this.gridGraphics.alpha = gridAlpha + Math.sin(this._time * 2) * 0.005;

    // Divider pulse
    this.dividerGraphics.alpha = 0.3 + this._reactivity * 0.2 + Math.sin(this._time * 3) * 0.05;

    // Decay reactivity
    this._reactivity *= 0.95;
  }
}
