// ===== State.js — Global Game State Manager =====
// Reactive game state: stocks, positions, timescale, screen effects.

/** Virtual canvas dimensions (all logic uses this coordinate space) */
export const VIRTUAL_W = 1920;
export const VIRTUAL_H = 1080;

/** Game configuration constants */
export const CONFIG = {
  PLAYER_SPEED: 600,           // px/sec in virtual coords
  PLAYER_SIZE: 40,             // half-size of the diamond shape
  PLAYER_HIT_RADIUS: 30,      // hit-detection radius
  MAX_STOCKS: 3,
  MAX_MIRRORS: 3,              // per player
  MIRROR_LIFETIME: 3.0,        // seconds
  MIRROR_LENGTH: 120,          // px in virtual coords
  LASER_MAX_BOUNCES: 10,
  LASER_BASE_WIDTH: 4,
  GODHAND_THRESHOLD: 5,        // reflections for "God Hand" flash
  PLAYER_MARGIN: 100,          // distance from screen edge
};

/** Create a fresh player state */
function makePlayer(index) {
  const isP1 = index === 0;
  return {
    index,
    stocks: CONFIG.MAX_STOCKS,
    x: isP1 ? CONFIG.PLAYER_MARGIN : VIRTUAL_W - CONFIG.PLAYER_MARGIN,
    y: isP1 ? VIRTUAL_H * 0.35 : VIRTUAL_H * 0.65,
    color: isP1 ? 0x00ffff : 0xff00ff,       // cyan / magenta
    colorHex: isP1 ? '#00ffff' : '#ff00ff',
    direction: isP1 ? 1 : -1,                 // laser shoots right / left
    mirrors: [],                                // active Mirror entities
    invincible: 0,                              // invincibility timer (seconds)
    score: 0,
  };
}

/** The single source of truth for game state */
export const GameState = {
  phase: 'TITLE',   // 'TITLE' | 'READY' | 'PLAYING' | 'HIT_PAUSE' | 'ROUND_END' | 'RESULT'
  players: [makePlayer(0), makePlayer(1)],
  timeScale: 1.0,
  screenShake: { intensity: 0, duration: 0, elapsed: 0 },
  flash: { alpha: 0, decay: 0 },
  reflectionCounts: [0, 0],   // per-player reflection count this frame
  roundWinner: -1,
  matchWinner: -1,
  hitPauseTimer: 0,
  readyTimer: 0,
};

/** Reset for a new round (keep scores) */
export function resetRound() {
  GameState.phase = 'READY';
  GameState.readyTimer = 3.0;   // 3-second countdown
  GameState.timeScale = 1.0;
  GameState.screenShake = { intensity: 0, duration: 0, elapsed: 0 };
  GameState.flash = { alpha: 0, decay: 0 };
  GameState.reflectionCounts = [0, 0];
  GameState.roundWinner = -1;
  GameState.hitPauseTimer = 0;

  for (let i = 0; i < 2; i++) {
    const p = GameState.players[i];
    p.x = i === 0 ? CONFIG.PLAYER_MARGIN : VIRTUAL_W - CONFIG.PLAYER_MARGIN;
    p.y = i === 0 ? VIRTUAL_H * 0.35 : VIRTUAL_H * 0.65;
    p.mirrors = [];
    p.invincible = 1.0; // brief invincibility on round start
  }
}

/** Full match reset */
export function resetMatch() {
  GameState.players = [makePlayer(0), makePlayer(1)];
  GameState.matchWinner = -1;
  resetRound();
}

/** Trigger hit on a player */
export function triggerHit(playerIndex, reflectionCount) {
  const p = GameState.players[playerIndex];
  if (p.invincible > 0) return false;

  p.stocks -= 1;
  p.invincible = 2.0;  // 2 seconds of invincibility after respawn
  GameState.roundWinner = playerIndex === 0 ? 1 : 0;

  // Check for match end
  if (p.stocks <= 0) {
    GameState.matchWinner = GameState.roundWinner;
    GameState.phase = 'RESULT';
  } else {
    GameState.phase = 'HIT_PAUSE';
    GameState.hitPauseTimer = 2.0;
  }

  // God Hand check
  const isGodHand = reflectionCount >= CONFIG.GODHAND_THRESHOLD;
  if (isGodHand) {
    triggerSlowMotion(1.5, 0.05);
    triggerFlash(1.0, 0.4);
    triggerScreenShake(30, 1.5);
  } else {
    triggerSlowMotion(0.8, 0.2);
    triggerFlash(0.6, 0.8);
    triggerScreenShake(15, 0.5);
  }

  return true;
}

/** Start slow motion */
export function triggerSlowMotion(duration, scale) {
  GameState.timeScale = scale;
  // Will be restored by update logic
  GameState._slowRestore = { timer: duration, targetScale: 1.0 };
}

/** Trigger screen flash */
export function triggerFlash(alpha, decay) {
  GameState.flash.alpha = alpha;
  GameState.flash.decay = decay;
}

/** Trigger screen shake */
export function triggerScreenShake(intensity, duration) {
  GameState.screenShake.intensity = intensity;
  GameState.screenShake.duration = duration;
  GameState.screenShake.elapsed = 0;
}

/** Update state timers (called every frame with raw delta) */
export function updateState(rawDelta) {
  // Slow motion restoration
  if (GameState._slowRestore) {
    GameState._slowRestore.timer -= rawDelta;
    if (GameState._slowRestore.timer <= 0) {
      GameState.timeScale = 1.0;
      GameState._slowRestore = null;
    }
  }

  const dt = rawDelta * GameState.timeScale;

  // Screen shake decay
  if (GameState.screenShake.duration > 0) {
    GameState.screenShake.elapsed += rawDelta;
    if (GameState.screenShake.elapsed >= GameState.screenShake.duration) {
      GameState.screenShake.intensity = 0;
      GameState.screenShake.duration = 0;
    }
  }

  // Flash decay
  if (GameState.flash.alpha > 0) {
    GameState.flash.alpha -= GameState.flash.decay * rawDelta;
    if (GameState.flash.alpha < 0) GameState.flash.alpha = 0;
  }

  // Invincibility timers
  for (const p of GameState.players) {
    if (p.invincible > 0) {
      p.invincible -= rawDelta;
      if (p.invincible < 0) p.invincible = 0;
    }
  }

  // Hit pause countdown
  if (GameState.phase === 'HIT_PAUSE') {
    GameState.hitPauseTimer -= rawDelta;
    if (GameState.hitPauseTimer <= 0) {
      resetRound();
    }
  }

  // Ready countdown
  if (GameState.phase === 'READY') {
    GameState.readyTimer -= rawDelta;
    if (GameState.readyTimer <= 0) {
      GameState.phase = 'PLAYING';
    }
  }

  return dt;
}
