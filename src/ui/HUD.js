// ===== HUD.js — In-Game HUD =====
import { Container, Text, Graphics } from 'pixi.js';
import { GameState, VIRTUAL_W, VIRTUAL_H } from '../core/State.js';

const FF = '"Orbitron", monospace, sans-serif';

export class HUD {
  constructor() {
    this.container = new Container();
    this.container.zIndex = 100;

    this.centerText = this._makeText('', 120, 0xffffff, 0x00ffff);
    this.centerText.x = VIRTUAL_W / 2;
    this.centerText.y = VIRTUAL_H / 2;
    this.container.addChild(this.centerText);

    this.hitText = this._makeText('HIT!', 160, 0xff3333, 0xff0000);
    this.hitText.x = VIRTUAL_W / 2;
    this.hitText.y = VIRTUAL_H / 2;
    this.container.addChild(this.hitText);

    this.godHandText = this._makeText('✦ GOD HAND ✦', 80, 0xffdd00, 0xff8800);
    this.godHandText.x = VIRTUAL_W / 2;
    this.godHandText.y = VIRTUAL_H / 2 - 120;
    this.container.addChild(this.godHandText);

    // Result overlay
    this.resultContainer = new Container();
    this.resultContainer.visible = false;
    this.container.addChild(this.resultContainer);

    const bg = new Graphics().rect(0, 0, VIRTUAL_W, VIRTUAL_H).fill({ color: 0x000000, alpha: 0.7 });
    this.resultContainer.addChild(bg);

    this.resultText = this._makeText('', 100, 0xffffff, 0x00ffff);
    this.resultText.x = VIRTUAL_W / 2;
    this.resultText.y = VIRTUAL_H / 2 - 40;
    this.resultContainer.addChild(this.resultText);

    this.restartText = new Text({ text: 'TAP TO RESTART', style: { fontFamily: FF, fontSize: 30, fill: 0x888888, align: 'center' } });
    this.restartText.anchor.set(0.5);
    this.restartText.x = VIRTUAL_W / 2;
    this.restartText.y = VIRTUAL_H / 2 + 80;
    this.resultContainer.addChild(this.restartText);

    this._countdownLast = -1;
    this._hitTimer = 0;
    this._godHandTimer = 0;
    this._time = 0;
  }

  _makeText(str, size, fill, shadowColor) {
    const t = new Text({ text: str, style: { fontFamily: FF, fontSize: size, fontWeight: '900', fill, align: 'center', dropShadow: { color: shadowColor, blur: 20, distance: 0, alpha: 0.8 } } });
    t.anchor.set(0.5);
    t.alpha = 0;
    t.blendMode = 'add';
    return t;
  }

  showGodHand() { this._godHandTimer = 2.0; }
  showHit() { this._hitTimer = 1.5; }

  update(dt) {
    this._time += dt;
    const phase = GameState.phase;

    if (phase === 'READY') {
      const n = Math.ceil(GameState.readyTimer);
      if (n !== this._countdownLast && n > 0) {
        this._countdownLast = n;
        this.centerText.text = n.toString();
        this.centerText.alpha = 1;
        this.centerText.scale.set(1.5);
      } else if (n <= 0) {
        this.centerText.text = 'SLIT!';
        this.centerText.alpha = 1;
        this.centerText.scale.set(1.8);
        this.centerText.style.fill = 0x00ffff;
      }
      if (this.centerText.scale.x > 1) this.centerText.scale.set(Math.max(1, this.centerText.scale.x - dt * 3));
    } else if (phase === 'PLAYING') {
      if (this.centerText.alpha > 0) { this.centerText.alpha -= dt * 3; this.centerText.style.fill = 0xffffff; }
      this._countdownLast = -1;
    }

    if (this._hitTimer > 0) {
      this._hitTimer -= dt;
      this.hitText.alpha = Math.min(1, this._hitTimer * 2);
      this.hitText.x = VIRTUAL_W / 2 + (Math.random() - 0.5) * 8;
      this.hitText.y = VIRTUAL_H / 2 + (Math.random() - 0.5) * 8;
    } else { this.hitText.alpha = 0; }

    if (this._godHandTimer > 0) {
      this._godHandTimer -= dt;
      this.godHandText.alpha = Math.min(1, this._godHandTimer);
      this.godHandText.scale.set(1 + Math.sin(this._time * 10) * 0.05);
    } else { this.godHandText.alpha = 0; }

    if (phase === 'RESULT') {
      this.resultContainer.visible = true;
      const w = GameState.matchWinner;
      const c = [0x00ffff, 0xff00ff][w];
      this.resultText.text = `P${w + 1} WINS`;
      this.resultText.style.fill = c;
      this.restartText.alpha = Math.sin(this._time * 3) * 0.3 + 0.7;
    } else { this.resultContainer.visible = false; }
  }
}
