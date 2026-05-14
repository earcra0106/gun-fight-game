// ===== main.js — SLIT SHOT Game Orchestrator =====
import './styles.css';
import { Application, Container } from 'pixi.js';
import { AdvancedBloomFilter } from 'pixi-filters';
import { GameState, VIRTUAL_W, VIRTUAL_H, CONFIG, updateState, resetMatch, resetRound, triggerHit } from './core/State.js';
import { InputManager } from './core/InputManager.js';
import { castLaser, mirrorToSegment } from './core/LaserLogic.js';
import { Player } from './entities/Player.js';
import { Mirror } from './entities/Mirror.js';
import { ParticleSystem } from './entities/Particle.js';
import { LaserRenderer } from './effects/LaserRenderer.js';
import { ScreenEffects } from './effects/ScreenEffects.js';
import { BackgroundEffect } from './effects/BackgroundEffect.js';
import { HUD } from './ui/HUD.js';
import { TitleScreen } from './ui/TitleScreen.js';
import { SoundManager } from './audio/SoundManager.js';

// ── Bootstrap ──
(async () => {
  const app = new Application();
  await app.init({
    width: VIRTUAL_W,
    height: VIRTUAL_H,
    backgroundColor: 0x000000,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });

  const container = document.getElementById('game-container');
  container.appendChild(app.canvas);

  // ── Game Container (for scaling & shake) ──
  const gameContainer = new Container();
  gameContainer.sortableChildren = true;
  app.stage.addChild(gameContainer);

  // ── Game Content Layer (bloom applied here only) ──
  const gameLayer = new Container();
  gameLayer.sortableChildren = true;
  gameLayer.zIndex = 0;
  gameContainer.addChild(gameLayer);

  // ── UI Layer (no bloom — renders crisp) ──
  const uiLayer = new Container();
  uiLayer.sortableChildren = true;
  uiLayer.zIndex = 500;
  gameContainer.addChild(uiLayer);

  // ── Bloom Post-Processing (game layer only) ──
  try {
    const bloom = new AdvancedBloomFilter({
      threshold: 0.5,
      bloomScale: 0.5,
      brightness: 1.0,
      blur: 6,
      quality: 3,
    });
    gameLayer.filters = [bloom];
  } catch (e) {
    console.warn('[SLIT SHOT] Bloom filter unavailable:', e);
  }

  // ── Systems ──
  const inputManager = new InputManager();
  inputManager.bind(app.canvas);

  const soundManager = new SoundManager();
  const particleSystem = new ParticleSystem();
  const laserRenderer = new LaserRenderer();
  const screenEffects = new ScreenEffects(gameContainer);
  const background = new BackgroundEffect();
  const hud = new HUD();
  const titleScreen = new TitleScreen();

  // ── Players ──
  const players = [
    new Player(GameState.players[0]),
    new Player(GameState.players[1]),
  ];

  // ── Responsive Resize (MUST be after systems are created) ──
  let scale = 1, offsetX = 0, offsetY = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    app.renderer.resize(w, h);

    const scaleX = w / VIRTUAL_W;
    const scaleY = h / VIRTUAL_H;
    scale = Math.min(scaleX, scaleY);
    offsetX = (w - VIRTUAL_W * scale) / 2;
    offsetY = (h - VIRTUAL_H * scale) / 2;

    gameContainer.scale.set(scale);
    gameContainer.x = offsetX;
    gameContainer.y = offsetY;

    inputManager.updateTransform(
      { x: 0, y: 0, w, h },
      scale, offsetX, offsetY
    );
    screenEffects.setBase(offsetX, offsetY, scale);
  }

  window.addEventListener('resize', resize);
  resize();

  // ── Scene Graph ──
  // Game content (gets bloom)
  gameLayer.addChild(background.container);      // z: 0
  const mirrorContainer = new Container();
  mirrorContainer.zIndex = 10;
  gameLayer.addChild(mirrorContainer);
  gameLayer.addChild(laserRenderer.container);    // z: 20
  laserRenderer.container.zIndex = 20;
  for (const p of players) {
    p.container.zIndex = 30;
    gameLayer.addChild(p.container);
  }
  particleSystem.container.zIndex = 40;
  gameLayer.addChild(particleSystem.container);
  screenEffects.flashOverlay.zIndex = 50;
  gameLayer.addChild(screenEffects.flashOverlay);
  // UI (no bloom — crisp text)
  hud.container.zIndex = 60;
  uiLayer.addChild(hud.container);
  titleScreen.container.zIndex = 200;
  uiLayer.addChild(titleScreen.container);

  // ── Active Mirrors ──
  /** @type {Mirror[]} */
  let activeMirrors = [];

  // ── Unlock audio on first touch ──
  function unlockAudio() {
    soundManager.unlock();
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  }
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  // ── Title → Game Transition ──
  function startGame() {
    soundManager.unlock();
    titleScreen.hide();
    resetMatch();
    GameState.phase = 'READY';
    GameState.readyTimer = 3.0;
  }

  // Listen for taps on title/result screens
  app.canvas.addEventListener('pointerdown', () => {
    if (GameState.phase === 'TITLE') startGame();
    else if (GameState.phase === 'RESULT') startGame();
  });

  // Also keyboard
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      if (GameState.phase === 'TITLE') startGame();
      else if (GameState.phase === 'RESULT') startGame();
    }
  });

  // ── Game Time ──
  let gameTime = 0;
  let lastCountdown = -1;

  // ── Main Game Loop ──
  app.ticker.add((ticker) => {
    const rawDelta = ticker.deltaMS / 1000; // seconds
    const dt = updateState(rawDelta);
    gameTime += dt;

    // ── Input ──
    inputManager.update();

    // ── Title Screen ──
    if (GameState.phase === 'TITLE') {
      titleScreen.show();
      titleScreen.update(rawDelta);
      background.update(rawDelta);
      return;
    }
    titleScreen.hide();

    // ── Ready Countdown ──
    if (GameState.phase === 'READY') {
      const n = Math.ceil(GameState.readyTimer);
      if (n !== lastCountdown && n > 0) {
        lastCountdown = n;
        soundManager.playCountdown(n === 1);
      } else if (n <= 0 && lastCountdown !== 0) {
        lastCountdown = 0;
        soundManager.playCountdown(true);
      }
    }

    // ── Mirror Management (only during PLAYING) ──
    if (GameState.phase === 'PLAYING') {
      for (let pi = 0; pi < 2; pi++) {
        const input = inputManager.players[pi];
        const pState = GameState.players[pi];

        if (input.tapPosition) {
          // Determine angle: default to 45°, or use angle from keyboard
          let angle = input.tapPosition.angle || 45;

          // Enforce own-side constraint
          const midX = VIRTUAL_W / 2;
          let tx = input.tapPosition.x;
          if (pi === 0 && tx > midX) tx = midX - 10;
          if (pi === 1 && tx < midX) tx = midX + 10;

          // Enforce max mirrors
          if (pState.mirrors.length >= CONFIG.MAX_MIRRORS) {
            const oldest = pState.mirrors.shift();
            oldest.alive = false;
            particleSystem.emit('destroy', oldest.x, oldest.y, oldest.color, { angle: oldest.angle, length: oldest.length });
            soundManager.playMirrorBreak();
          }

          const mirror = new Mirror(tx, input.tapPosition.y, angle, pi, pState.color);
          activeMirrors.push(mirror);
          pState.mirrors.push(mirror);
          mirrorContainer.addChild(mirror.container);
          soundManager.playMirrorPlace();
        }
      }
    }

    // ── Update Mirrors ──
    for (let i = activeMirrors.length - 1; i >= 0; i--) {
      const m = activeMirrors[i];
      m.update(dt);
      if (!m.alive) {
        mirrorContainer.removeChild(m.container);
        m.container.destroy({ children: true });
        // Remove from player's mirrors array
        const pMirrors = GameState.players[m.ownerId].mirrors;
        const idx = pMirrors.indexOf(m);
        if (idx !== -1) pMirrors.splice(idx, 1);
        // Emit destruction particles
        particleSystem.emit('destroy', m.x, m.y, m.color, { angle: m.angle, length: m.length });
        soundManager.playMirrorBreak();
        activeMirrors.splice(i, 1);
      }
    }

    // ── Update Players ──
    for (const p of players) {
      p.update(dt, inputManager);
    }

    // ── Laser Casting ──
    const mirrorSegments = activeMirrors
      .map(m => m.getSegment())
      .filter(s => s !== null);

    const hitBoxes = players.map(p => p.getHitBox());
    const laserPaths = [];
    let totalReflections = 0;

    if (GameState.phase === 'PLAYING' || GameState.phase === 'HIT_PAUSE') {
      for (let pi = 0; pi < 2; pi++) {
        const origin = players[pi].getLaserOrigin();
        const dir = players[pi].getLaserDirection();
        const result = castLaser(origin, dir, mirrorSegments, hitBoxes, pi);
        result.color = GameState.players[pi].color;
        laserPaths.push(result);
        GameState.reflectionCounts[pi] = result.reflections;
        totalReflections += result.reflections;

        // Emit trail particles along laser path
        for (let si = 0; si < result.points.length - 1; si++) {
          if (Math.random() < 0.3) {
            const p0 = result.points[si];
            const p1 = result.points[si + 1];
            const t = Math.random();
            particleSystem.emit('trail',
              p0.x + (p1.x - p0.x) * t,
              p0.y + (p1.y - p0.y) * t,
              GameState.players[pi].color
            );
          }
        }

        // Emit reflection particles at bounce points
        for (let ri = 1; ri < result.points.length - 1; ri++) {
          if (Math.random() < 0.5) {
            particleSystem.emit('reflect', result.points[ri].x, result.points[ri].y,
              GameState.players[pi].color, { reflections: ri });
          }
        }

        // Check for player hit
        if (result.hitPlayer !== null && GameState.phase === 'PLAYING') {
          const hitP = result.hitPlayer;
          const reflCount = result.reflections;
          const didHit = triggerHit(hitP, reflCount);
          if (didHit) {
            const hp = GameState.players[hitP];
            particleSystem.emit('hit', hp.x, hp.y, hp.color);
            soundManager.playHit();
            hud.showHit();

            if (reflCount >= CONFIG.GODHAND_THRESHOLD) {
              hud.showGodHand();
              soundManager.playGodHand();
            }

            // Play reflection sounds for the final chain
            for (let r = 0; r < Math.min(reflCount, 8); r++) {
              setTimeout(() => soundManager.playReflect(r), r * 50);
            }
          }
        }
      }
    }

    // ── Render ──
    laserRenderer.draw(laserPaths, gameTime);
    background.setReactivity(totalReflections);
    background.update(dt);
    particleSystem.update(dt);
    screenEffects.update(rawDelta);
    hud.update(rawDelta);

    // ── Cleanup ──
    inputManager.clearFrameEvents();

    // ── Reset mirrors on round reset ──
    if (GameState.phase === 'READY' && activeMirrors.length > 0) {
      for (const m of activeMirrors) {
        mirrorContainer.removeChild(m.container);
        m.container.destroy({ children: true });
      }
      activeMirrors = [];
    }
  });

  // ── Start ──
  GameState.phase = 'TITLE';
  resize();
})();
