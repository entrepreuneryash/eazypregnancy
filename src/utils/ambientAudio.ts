/**
 * Subtle user-initiated Web Audio ambient tone generator for the vertical Reels player.
 * Produces a gentle calming sine/harmonic swell without relying on external audio URLs.
 */

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private oscA: OscillatorNode | null = null;
  private oscB: OscillatorNode | null = null;
  private gain: GainNode | null = null;

  start(freqHz: number) {
    this.stop();
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 0.6);

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(freqHz, ctx.currentTime);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(freqHz * 1.5, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, ctx.currentTime);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      oscA.start();
      oscB.start();

      this.ctx = ctx;
      this.oscA = oscA;
      this.oscB = oscB;
      this.gain = gain;
    } catch {
      // Ignore audio autoplay blocks gracefully
    }
  }

  stop() {
    try {
      if (this.gain && this.ctx) {
        const now = this.ctx.currentTime;
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setValueAtTime(Math.max(0.0001, this.gain.gain.value), now);
        this.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      }
      if (this.oscA) {
        this.oscA.stop(this.ctx ? this.ctx.currentTime + 0.28 : 0);
        this.oscA.disconnect();
      }
      if (this.oscB) {
        this.oscB.stop(this.ctx ? this.ctx.currentTime + 0.28 : 0);
        this.oscB.disconnect();
      }
      if (this.ctx) {
        const closingCtx = this.ctx;
        window.setTimeout(() => {
          closingCtx.close().catch(() => {});
        }, 320);
      }
    } catch {
      // Ignore teardown errors
    } finally {
      this.ctx = null;
      this.oscA = null;
      this.oscB = null;
      this.gain = null;
    }
  }
}

export const ambientSound = new AmbientSoundEngine();
