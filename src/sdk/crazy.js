// CrazyGames HTML5 SDK v3 wrapper. Every call is guarded so the game also runs locally / without the SDK
// (environment 'disabled' throws on calls, ad blockers can remove the script, etc).
const SDKW = {
  sdk: null,
  env: 'none',
  ready: false,
  muted: false,
  adPlaying: false,
  listeners: [],
  async init() {
    try {
      const C = window.CrazyGames?.SDK;
      if (!C) { this.env = 'none'; return; }
      await C.init();
      this.sdk = C;
      this.env = C.environment;
      this.ready = this.env === 'crazygames' || this.env === 'local';
      if (this.ready) {
        try { this.muted = !!C.game.settings?.muteAudio; } catch (e) {}
        try {
          C.game.addSettingsChangeListener((s) => { this.muted = !!s.muteAudio; this.listeners.forEach((f) => f(s)); });
        } catch (e) {}
      }
    } catch (e) { console.warn('CrazyGames SDK init failed', e); this.ready = false; }
  },
  onSettings(f) { this.listeners.push(f); },
  call(fn) { if (!this.ready) return; try { fn(this.sdk); } catch (e) { console.warn('SDK call failed', e); } },
  loadingStart() { this.call((s) => s.game.loadingStart()); },
  loadingStop() { this.call((s) => s.game.loadingStop()); },
  gameplayStart() { if (this._gp) return; this._gp = true; this.call((s) => s.game.gameplayStart()); },
  gameplayStop() { if (!this._gp) return; this._gp = false; this.call((s) => s.game.gameplayStop()); },
  happytime() { this.call((s) => s.game.happytime()); },
  completion(pct) { this.call((s) => s.game.reportGameCompletedPercentage?.(Math.max(0, Math.min(100, Math.round(pct))))); },
  setContext(ctx) { this.call((s) => s.game.setGameContext?.(ctx)); },
  deviceType() { try { return this.ready ? this.sdk.user.systemInfo.device.type : 'desktop'; } catch (e) { return 'desktop'; } },
  // ads: resolves true only when a rewarded ad finished; game must mute+pause in onStart
  ad(type, { onStart, onEnd } = {}) {
    return new Promise((resolve) => {
      if (!this.ready || this.adPlaying) { resolve(false); return; }
      let started = false;
      try {
        this.sdk.ad.requestAd(type, {
          adStarted: () => { started = true; this.adPlaying = true; onStart && onStart(); },
          adFinished: () => { this.adPlaying = false; if (started) onEnd && onEnd(); resolve(true); },
          adError: (err) => { this.adPlaying = false; if (started) onEnd && onEnd(); console.warn('ad error', err); resolve(false); },
        });
      } catch (e) { this.adPlaying = false; resolve(false); }
    });
  },
  // data module (falls back to localStorage automatically on CrazyGames; we fall back ourselves elsewhere)
  getItem(k) {
    try { if (this.ready && this.sdk.data) return this.sdk.data.getItem(k); } catch (e) {}
    try { return localStorage.getItem(k); } catch (e) { return null; }
  },
  setItem(k, v) {
    try { if (this.ready && this.sdk.data) { this.sdk.data.setItem(k, v); return; } } catch (e) {}
    try { localStorage.setItem(k, v); } catch (e) {}
  },
  removeItem(k) {
    try { if (this.ready && this.sdk.data) { this.sdk.data.removeItem(k); return; } } catch (e) {}
    try { localStorage.removeItem(k); } catch (e) {}
  },
};
export const CG = SDKW;
