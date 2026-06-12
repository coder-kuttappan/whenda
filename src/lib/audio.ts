export type CueSound = "soft" | "warn" | "urgent" | "chime" | "nudge" | "alarm";

/**
 * Web Audio beeps, synthesized — no audio files. The AudioContext can only be
 * created/resumed after a user gesture, so we hook the first interaction.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private _muted: boolean;

  constructor() {
    this._muted = localStorage.getItem("whenda.muted") === "true";
    const activate = () => {
      void this.getCtx();
    };
    ["click", "touchstart", "keydown"].forEach((ev) =>
      document.addEventListener(ev, activate, { once: true }),
    );
  }

  private async getCtx(): Promise<AudioContext> {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    return this.ctx;
  }

  private tone(ctx: AudioContext, freq: number, at: number, dur: number, peak: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + dur);
  }

  async play(sound: CueSound): Promise<void> {
    if (this._muted) return;
    try {
      const ctx = await this.getCtx();
      const t = ctx.currentTime;
      switch (sound) {
        case "soft": // gentle single note — 10 min warning
          this.tone(ctx, 660, t, 0.5, 0.15);
          break;
        case "warn": // two notes — 5 min warning
          this.tone(ctx, 660, t, 0.3, 0.2);
          this.tone(ctx, 660, t + 0.4, 0.3, 0.2);
          break;
        case "urgent": // short insistent blip — final countdown
          this.tone(ctx, 880, t, 0.15, 0.25);
          break;
        case "chime": // pleasant descending chime — time's up
          this.tone(ctx, 880, t, 0.4, 0.3);
          this.tone(ctx, 660, t + 0.25, 0.4, 0.3);
          this.tone(ctx, 520, t + 0.5, 0.7, 0.3);
          break;
        case "nudge": // overtime reminder — insistent double knock
          this.tone(ctx, 440, t, 0.2, 0.35);
          this.tone(ctx, 440, t + 0.28, 0.2, 0.35);
          break;
        case "alarm": // deep overtime — three rising beeps
          this.tone(ctx, 880, t, 0.15, 0.4);
          this.tone(ctx, 990, t + 0.2, 0.15, 0.4);
          this.tone(ctx, 1100, t + 0.4, 0.25, 0.4);
          break;
      }
    } catch {
      // Audio unavailable (no gesture yet) — notifications still cover us.
    }
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    localStorage.setItem("whenda.muted", String(this._muted));
    return this._muted;
  }

  get muted(): boolean {
    return this._muted;
  }
}

export const audio = new AudioManager();
