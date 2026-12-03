// Synthétiseur audio léger via Web Audio API (zéro fichier externe, désactivable à tout moment).

class CasinoAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = "sine", volume = 0.08, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.tone(540, 0.06, "triangle", 0.05);
  }

  public playBet(): void {
    this.tone(330, 0.08, "triangle", 0.07, 0);
    this.tone(440, 0.09, "triangle", 0.06, 0.05);
  }

  public playReelTick(): void {
    this.tone(720, 0.035, "square", 0.03);
  }

  public playCardDeal(): void {
    this.tone(280, 0.05, "sine", 0.05);
    this.tone(420, 0.05, "triangle", 0.04, 0.03);
  }

  public playWheelTick(): void {
    this.tone(880, 0.025, "triangle", 0.035);
  }

  public playWin(jackpot = false): void {
    const notes = jackpot ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, jackpot ? 0.24 : 0.16, "triangle", 0.09, idx * 0.085);
    });
  }

  public playLose(): void {
    this.tone(310, 0.16, "sawtooth", 0.045, 0);
    this.tone(220, 0.25, "sawtooth", 0.045, 0.14);
  }
}

export const casinoAudio = new CasinoAudioEngine();
