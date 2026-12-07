type SfxName = 'solder' | 'purchase' | 'order' | 'stage' | 'prestige';

interface SfxNote {
  readonly wave: OscillatorType;
  readonly frequency: number;
  readonly start: number;
  readonly duration: number;
  readonly gain: number;
}

/** Short square/triangle/saw envelopes tuned for an 8-bit workshop feel. */
const SFX_RECIPES: Record<SfxName, readonly SfxNote[]> = {
  solder: [{ wave: 'square', frequency: 880, start: 0, duration: 0.05, gain: 0.18 }],
  purchase: [
    { wave: 'triangle', frequency: 660, start: 0, duration: 0.07, gain: 0.2 },
    { wave: 'triangle', frequency: 990, start: 0.07, duration: 0.09, gain: 0.2 },
  ],
  order: [
    { wave: 'square', frequency: 523.25, start: 0, duration: 0.09, gain: 0.16 },
    { wave: 'square', frequency: 659.25, start: 0.09, duration: 0.09, gain: 0.16 },
    { wave: 'square', frequency: 783.99, start: 0.18, duration: 0.16, gain: 0.16 },
  ],
  stage: [
    { wave: 'triangle', frequency: 392, start: 0, duration: 0.12, gain: 0.18 },
    { wave: 'triangle', frequency: 523.25, start: 0.12, duration: 0.12, gain: 0.18 },
    { wave: 'triangle', frequency: 659.25, start: 0.24, duration: 0.2, gain: 0.18 },
  ],
  prestige: [
    { wave: 'sawtooth', frequency: 220, start: 0, duration: 0.25, gain: 0.14 },
    { wave: 'sawtooth', frequency: 440, start: 0.1, duration: 0.3, gain: 0.14 },
    { wave: 'sawtooth', frequency: 880, start: 0.2, duration: 0.45, gain: 0.14 },
  ],
};

type AudioContextConstructor = new () => AudioContext;

export class SfxPlayer {
  private context: AudioContext | null = null;
  private muted = false;
  private volume = 0.6;

  playSolderClick(): void {
    this.play('solder');
  }

  playPurchase(): void {
    this.play('purchase');
  }

  playOrderClaim(): void {
    this.play('order');
  }

  playStageUnlock(): void {
    this.play('stage');
  }

  playPrestige(): void {
    this.play('prestige');
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    this.volume = Math.min(1, Math.max(0, volume));
  }

  getVolume(): number {
    return this.volume;
  }

  private play(name: SfxName): void {
    if (this.muted || this.volume <= 0) return;

    const context = this.ensureContext();
    if (!context) return;

    try {
      this.schedule(context, name);
    } catch {
      // Audio is cosmetic: a browser quirk must never interrupt gameplay.
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;

    const scope = globalThis as unknown as {
      AudioContext?: AudioContextConstructor;
      webkitAudioContext?: AudioContextConstructor;
    };
    const Constructor = scope.AudioContext ?? scope.webkitAudioContext;
    if (!Constructor) return null;

    try {
      this.context = new Constructor();
    } catch {
      return null;
    }
    return this.context;
  }

  private schedule(context: AudioContext, name: SfxName): void {
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }

    const now = context.currentTime;
    for (const note of SFX_RECIPES[name]) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const start = now + note.start;
      const end = start + note.duration;

      oscillator.type = note.wave;
      oscillator.frequency.setValueAtTime(note.frequency, start);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(this.volume * note.gain, start + 0.005);
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);

      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  }
}
