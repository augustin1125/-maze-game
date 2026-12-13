// Tiny synthesized sound effects (WebAudio, no audio files, no network).
// The context starts on the first user gesture; M toggles mute.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Call from a user gesture (or any interaction) to unlock audio. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  coin() {
    this.tone(880, 0.12, 'sine', 0.1);
    this.tone(1318, 0.16, 'sine', 0.08, 0.05);
  }

  key() {
    this.tone(523, 0.14, 'triangle', 0.1);
    this.tone(659, 0.14, 'triangle', 0.1, 0.07);
    this.tone(784, 0.22, 'triangle', 0.1, 0.14);
  }

  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.11, i * 0.09));
  }

  bump() {
    this.tone(160, 0.1, 'sine', 0.07);
  }
}
