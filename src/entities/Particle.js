// ===== Particle.js — Additive-Blended Particle System =====
// Object-pooled particles for reflections, explosions, mirror death, laser trails.

import { Graphics, Container } from 'pixi.js';

const MAX_PARTICLES = 300;

/** Single particle data (no class overhead — pure struct) */
function createParticleData() {
  return {
    active: false,
    x: 0, y: 0,
    vx: 0, vy: 0,
    life: 0,     // remaining life in seconds
    maxLife: 0,
    size: 2,
    color: 0xffffff,
    alpha: 1,
    friction: 0.98,
    gravity: 0,
  };
}

export class ParticleSystem {
  constructor() {
    this.container = new Container();
    this.container.blendMode = 'add';

    /** @type {ReturnType<typeof createParticleData>[]} */
    this.pool = [];
    /** @type {Graphics[]} */
    this.graphics = [];

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push(createParticleData());
      const g = new Graphics();
      g.visible = false;
      g.blendMode = 'add';
      this.container.addChild(g);
      this.graphics.push(g);
    }
  }

  /** Get next available particle slot */
  _acquire() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.pool[i].active) return i;
    }
    // Overwrite oldest (index 0 heuristic)
    return 0;
  }

  /**
   * Emit particles at a point.
   * @param {string} type - 'reflect' | 'destroy' | 'hit' | 'trail'
   * @param {number} x
   * @param {number} y
   * @param {number} color
   * @param {object} [opts] - extra options per type
   */
  emit(type, x, y, color, opts = {}) {
    switch (type) {
      case 'reflect':
        this._emitReflect(x, y, color, opts);
        break;
      case 'destroy':
        this._emitDestroy(x, y, color, opts);
        break;
      case 'hit':
        this._emitHit(x, y, color);
        break;
      case 'trail':
        this._emitTrail(x, y, color);
        break;
    }
  }

  _emitReflect(x, y, color, opts) {
    const count = 6 + (opts.reflections || 0) * 2;
    for (let i = 0; i < count; i++) {
      const idx = this._acquire();
      const p = this.pool[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = Math.random() * Math.PI * 2;
      const speed = 100 + Math.random() * 300;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 0.3 + Math.random() * 0.3;
      p.maxLife = p.life;
      p.size = 1.5 + Math.random() * 2.5;
      p.color = color;
      p.alpha = 1;
      p.friction = 0.92;
      p.gravity = 0;
    }
  }

  _emitDestroy(x, y, color, opts) {
    const count = 12;
    const angle = ((opts.angle || 45) * Math.PI) / 180;
    for (let i = 0; i < count; i++) {
      const idx = this._acquire();
      const p = this.pool[idx];
      p.active = true;
      // Spread along the mirror line
      const t = (Math.random() - 0.5) * (opts.length || 120);
      p.x = x + Math.cos(angle) * t;
      p.y = y + Math.sin(angle) * t;
      const ejectAngle = angle + Math.PI / 2 + (Math.random() - 0.5) * 1.0;
      const speed = 50 + Math.random() * 200;
      p.vx = Math.cos(ejectAngle) * speed;
      p.vy = Math.sin(ejectAngle) * speed;
      p.life = 0.4 + Math.random() * 0.4;
      p.maxLife = p.life;
      p.size = 2 + Math.random() * 3;
      p.color = color;
      p.alpha = 1;
      p.friction = 0.95;
      p.gravity = 80;
    }
  }

  _emitHit(x, y, color) {
    const count = 40;
    for (let i = 0; i < count; i++) {
      const idx = this._acquire();
      const p = this.pool[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = Math.random() * Math.PI * 2;
      const speed = 200 + Math.random() * 600;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 0.5 + Math.random() * 0.8;
      p.maxLife = p.life;
      p.size = 2 + Math.random() * 5;
      p.color = i % 3 === 0 ? 0xffffff : color;
      p.alpha = 1;
      p.friction = 0.96;
      p.gravity = 50;
    }
  }

  _emitTrail(x, y, color) {
    const idx = this._acquire();
    const p = this.pool[idx];
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 4;
    p.y = y + (Math.random() - 0.5) * 4;
    p.vx = (Math.random() - 0.5) * 20;
    p.vy = (Math.random() - 0.5) * 20;
    p.life = 0.2 + Math.random() * 0.3;
    p.maxLife = p.life;
    p.size = 1 + Math.random() * 1.5;
    p.color = color;
    p.alpha = 0.6;
    p.friction = 0.99;
    p.gravity = 0;
  }

  /** Update all particles */
  update(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      const g = this.graphics[i];

      if (!p.active) {
        g.visible = false;
        continue;
      }

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        g.visible = false;
        continue;
      }

      // Physics
      p.vx *= p.friction;
      p.vy *= p.friction;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Fade
      const lifeRatio = p.life / p.maxLife;
      const alpha = p.alpha * lifeRatio;
      const size = p.size * (0.5 + lifeRatio * 0.5);

      // Draw
      g.visible = true;
      g.clear();
      g.circle(0, 0, size)
        .fill({ color: p.color, alpha });
      g.x = p.x;
      g.y = p.y;
    }
  }
}
