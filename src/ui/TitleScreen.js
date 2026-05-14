// ===== TitleScreen.js — Cyber Title Screen =====
import { Container, Text, Graphics, BlurFilter } from 'pixi.js';
import { VIRTUAL_W, VIRTUAL_H } from '../core/State.js';

const FF = '"Orbitron", monospace, sans-serif';

export class TitleScreen {
  constructor() {
    this.container = new Container();
    this.container.zIndex = 200;
    this._time = 0;

    // Dark overlay
    const bg = new Graphics().rect(0, 0, VIRTUAL_W, VIRTUAL_H).fill({ color: 0x000000, alpha: 0.85 });
    this.container.addChild(bg);

    // Decorative laser lines (animated)
    this.decoContainer = new Container();
    this.decoContainer.blendMode = 'add';
    this.container.addChild(this.decoContainer);
    this.decoGraphics = new Graphics();
    this.decoContainer.addChild(this.decoGraphics);

    // Glow for title
    this.titleGlow = new Text({
      text: 'SLIT SHOT',
      style: { fontFamily: FF, fontSize: 140, fontWeight: '900', fill: 0x00ffff, align: 'center' },
    });
    this.titleGlow.anchor.set(0.5);
    this.titleGlow.x = VIRTUAL_W / 2;
    this.titleGlow.y = VIRTUAL_H / 2 - 80;
    this.titleGlow.blendMode = 'add';
    this.titleGlow.alpha = 0.4;
    const blurF = new BlurFilter({ strength: 15, quality: 3 });
    this.titleGlow.filters = [blurF];
    this.container.addChild(this.titleGlow);

    // Main title
    this.titleText = new Text({
      text: 'SLIT SHOT',
      style: { fontFamily: FF, fontSize: 140, fontWeight: '900', fill: 0xffffff, align: 'center',
        dropShadow: { color: 0x00ffff, blur: 30, distance: 0, alpha: 1 } },
    });
    this.titleText.anchor.set(0.5);
    this.titleText.x = VIRTUAL_W / 2;
    this.titleText.y = VIRTUAL_H / 2 - 80;
    this.container.addChild(this.titleText);

    // Subtitle
    this.subText = new Text({
      text: '— REFLEX ORDER —',
      style: { fontFamily: FF, fontSize: 28, fontWeight: '400', fill: 0xff00ff, letterSpacing: 8, align: 'center',
        dropShadow: { color: 0xff00ff, blur: 10, distance: 0, alpha: 0.6 } },
    });
    this.subText.anchor.set(0.5);
    this.subText.x = VIRTUAL_W / 2;
    this.subText.y = VIRTUAL_H / 2 + 10;
    this.container.addChild(this.subText);

    // "TAP TO START"
    this.startText = new Text({
      text: 'TAP TO START',
      style: { fontFamily: FF, fontSize: 24, fontWeight: '400', fill: 0x666666, align: 'center' },
    });
    this.startText.anchor.set(0.5);
    this.startText.x = VIRTUAL_W / 2;
    this.startText.y = VIRTUAL_H / 2 + 160;
    this.container.addChild(this.startText);

    // Controls hint
    this.hintText = new Text({
      text: 'P1: WASD + Q/E  |  P2: ↑↓ + [/]',
      style: { fontFamily: FF, fontSize: 16, fontWeight: '400', fill: 0x444444, align: 'center' },
    });
    this.hintText.anchor.set(0.5);
    this.hintText.x = VIRTUAL_W / 2;
    this.hintText.y = VIRTUAL_H - 60;
    this.container.addChild(this.hintText);
  }

  update(dt) {
    this._time += dt;

    // Pulsing start text
    this.startText.alpha = Math.sin(this._time * 2.5) * 0.35 + 0.65;

    // Title glitch (occasional horizontal shift)
    if (Math.random() < 0.02) {
      this.titleText.x = VIRTUAL_W / 2 + (Math.random() - 0.5) * 6;
      this.titleGlow.x = this.titleText.x;
    } else {
      this.titleText.x += (VIRTUAL_W / 2 - this.titleText.x) * 0.3;
      this.titleGlow.x = this.titleText.x;
    }

    // Decorative bouncing laser lines
    this.decoGraphics.clear();
    const t = this._time;
    for (let i = 0; i < 3; i++) {
      const phase = i * 2.1;
      const y1 = VIRTUAL_H * 0.3 + Math.sin(t * 0.7 + phase) * 200;
      const y2 = VIRTUAL_H * 0.7 + Math.cos(t * 0.5 + phase) * 200;
      const color = i === 0 ? 0x00ffff : i === 1 ? 0xff00ff : 0xffff00;
      this.decoGraphics.moveTo(0, y1).lineTo(VIRTUAL_W, y2)
        .stroke({ color, width: 1, alpha: 0.15 });
    }
  }

  show() { this.container.visible = true; }
  hide() { this.container.visible = false; }
}
