/** One active gesture; callers own native button activation and cancellation. */
export class ButtonPress {
  private source: string | null = null;

  begin(source: string, disabled: boolean, repeat = false): boolean {
    if (disabled || repeat || this.source !== null) return false;
    this.source = source;
    return true;
  }

  end(source: string): boolean {
    if (this.source !== source) return false;
    this.source = null;
    return true;
  }

  cancel(): void {
    this.source = null;
  }
}

let context: AudioContext | undefined;

/** Called synchronously inside a user gesture; one context shared by every button. */
export function playButtonPress(): void {
  try {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    context ??= new window.AudioContext();
    const audio = context;
    const play = () => {
      if (audio.state !== 'running') return;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(820, start);
      oscillator.frequency.exponentialRampToValueAtTime(490, start + 0.04);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.055, start + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.04);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start);
      oscillator.stop(start + 0.042);
    };
    if (audio.state === 'suspended') void audio.resume().then(play).catch(() => {});
    else play();
  } catch {
    // Audio is optional: browser policy or device failures must not block an action.
  }
}
