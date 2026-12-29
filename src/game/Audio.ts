export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;

  public muted = false;
  public volume = 0.5;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
    if (this.muted) {
      this.stopMusic();
    }
  }

  public playJump(): void {
    this.playTone(260, 520, 0.12, 'square', 0.15);
  }

  public playCollect(): void {
    this.playTone(523.25, 783.99, 0.14, 'triangle', 0.2);
  }

  public playDelivery(): void {
    this.playTone(440, 880, 0.22, 'sine', 0.25);
  }

  public playDrop(): void {
    this.playTone(220, 110, 0.18, 'sawtooth', 0.18);
  }

  public startMusic(): void {
    if (this.muted || this.musicTimer !== null) return;
    const notes = [110, 110, 146.83, 130.81, 110, 110, 164.81, 146.83];
    this.musicTimer = window.setInterval(() => {
      if (this.muted) return;
      const freq = notes[this.step % notes.length];
      this.playTone(freq, freq, 0.18, 'triangle', 0.08);
      this.step += 1;
    }, 260);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainLevel: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration);
  }
}
