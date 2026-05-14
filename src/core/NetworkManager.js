// ===== NetworkManager.js — Stub for future online play =====
// Phase 1: Local-only. This module provides the interface that
// will later be implemented with WebSocket/WebRTC.

export class NetworkManager {
  constructor() {
    this.mode = 'local';  // 'local' | 'host' | 'client'
    this.connected = false;
  }

  /** Check if we're in online mode */
  isOnline() {
    return false;
  }

  /** Future: connect to a room */
  async connect(/* roomCode */) {
    console.warn('[NetworkManager] Online play is not yet implemented.');
    return false;
  }

  /** Future: send local input to remote */
  sendInput(/* playerInput */) {
    // noop
  }

  /** Future: register callback for remote input */
  onRemoteInput(/* callback */) {
    // noop
  }

  /** Future: disconnect */
  disconnect() {
    this.connected = false;
  }
}
