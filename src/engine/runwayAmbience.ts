/**
 * Pure Web Audio API Runway Ambience Synthesizer (Zero external assets, zero copyright issues).
 * Synthesizes a whisper-soft, hypnotic Paris Fashion Week ambient pad that subtly shifts
 * harmonic color based on the garment's mood/palette.
 */
class RunwayAmbienceEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private oscs: OscillatorNode[] = [];
  private isPlaying = false;

  private getChordFrequencies(hex: string): number[] {
    const clean = hex.replace('#', '');
    const r = clean.length === 6 ? parseInt(clean.slice(0, 2), 16) : 30;
    const g = clean.length === 6 ? parseInt(clean.slice(2, 4), 16) : 58;
    const b = clean.length === 6 ? parseInt(clean.slice(4, 6), 16) : 61;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Dark avant-garde looks -> deep architectural D minor 9 drone
    if (lum < 0.25) return [110.0, 164.81, 220.0, 261.63];
    // Warm crimson/earth -> poetic C minor / Fm9
    if (r > b + 35) return [130.81, 196.0, 233.08, 293.66];
    // Airy ivory / linen / oat -> serene F major 9 gallery shimmer
    if (lum > 0.62) return [174.61, 220.0, 261.63, 329.63];
    // Rain-night teal / indigo / plum -> misty A minor 9
    return [110.0, 164.81, 196.0, 246.94];
  }

  public start(primaryHex: string): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (this.isPlaying) {
      this.morphToHex(primaryHex);
      return true;
    }

    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.045, now + 1.4);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.setValueAtTime(0.9, now);

    filter.connect(master);
    master.connect(this.ctx.destination);

    const freqs = this.getChordFrequencies(primaryHex);
    const oscs: OscillatorNode[] = [];

    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1.5) * 4.5, now);

      const voiceGain = this.ctx!.createGain();
      voiceGain.gain.setValueAtTime(idx === 0 ? 0.45 : 0.18, now);
      osc.connect(voiceGain);
      voiceGain.connect(filter);
      osc.start(now);
      oscs.push(osc);
    });

    this.masterGain = master;
    this.filter = filter;
    this.oscs = oscs;
    this.isPlaying = true;
    return true;
  }

  public morphToHex(primaryHex: string): void {
    if (!this.isPlaying || !this.ctx || this.oscs.length === 0) return;
    const now = this.ctx.currentTime;
    const freqs = this.getChordFrequencies(primaryHex);
    this.oscs.forEach((osc, idx) => {
      const target = freqs[idx] ?? freqs[0];
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.exponentialRampToValueAtTime(target, now + 1.1);
    });
    if (this.filter) {
      this.filter.frequency.cancelScheduledValues(now);
      this.filter.frequency.setTargetAtTime(480 + (freqs[0] - 110) * 2, now, 0.5);
    }
  }

  public stop(): void {
    if (!this.isPlaying || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      } catch {
        // ignore
      }
    }
    const oldOscs = this.oscs;
    this.oscs = [];
    this.isPlaying = false;
    window.setTimeout(() => {
      oldOscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // ignore
        }
      });
    }, 520);
  }
}

export const runwayAmbience = new RunwayAmbienceEngine();
