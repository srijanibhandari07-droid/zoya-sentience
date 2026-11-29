export type SingingStyle = 'pop' | 'lullaby' | 'lofi' | 'upbeat' | 'acoustic' | 'birthday';

const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
};

function noteToFrequency(note: string): number {
  const match = note.trim().toUpperCase().match(/^([A-G][#B]?)(-?\d)$/);
  if (!match) return 440;
  const pitch = match[1];
  const octave = parseInt(match[2], 10);
  const semitone = NOTE_OFFSETS[pitch] ?? 0;
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const STYLE_PRESETS: Record<SingingStyle, { melody: string[]; chords: string[][]; defaultBpm: number }> = {
  pop: {
    defaultBpm: 104,
    melody: ['E4', 'G4', 'A4', 'G4', 'D4', 'G4', 'B4', 'G4', 'E4', 'A4', 'C5', 'A4', 'F4', 'A4', 'C5', 'A4'],
    chords: [
      ['C3', 'E3', 'G3', 'B3'],
      ['G3', 'B3', 'D4'],
      ['A3', 'C4', 'E4', 'G4'],
      ['F3', 'A3', 'C4', 'E4'],
    ],
  },
  lullaby: {
    defaultBpm: 72,
    melody: ['E4', 'E4', 'G4', 'E4', 'E4', 'G4', 'E4', 'G4', 'C5', 'B4', 'A4', 'A4', 'G4', 'F4', 'E4', 'D4'],
    chords: [
      ['C3', 'G3', 'E4'],
      ['C3', 'G3', 'E4'],
      ['F3', 'C4', 'A4'],
      ['G3', 'D4', 'B4'],
    ],
  },
  lofi: {
    defaultBpm: 80,
    melody: ['A4', 'G4', 'E4', 'C4', 'G4', 'E4', 'D4', 'B3', 'F4', 'E4', 'D4', 'A3', 'E4', 'G4', 'B4', 'C5'],
    chords: [
      ['F3', 'A3', 'C4', 'E4'],
      ['E3', 'G3', 'B3', 'D4'],
      ['D3', 'F3', 'A3', 'C4'],
      ['C3', 'E3', 'G3', 'B3'],
    ],
  },
  upbeat: {
    defaultBpm: 120,
    melody: ['C4', 'E4', 'G4', 'A4', 'C5', 'A4', 'G4', 'E4', 'D4', 'F4', 'A4', 'G4', 'E4', 'G4', 'C5', 'G4'],
    chords: [
      ['C3', 'E3', 'G3'],
      ['A3', 'C4', 'E4'],
      ['F3', 'A3', 'C4'],
      ['G3', 'B3', 'D4'],
    ],
  },
  acoustic: {
    defaultBpm: 92,
    melody: ['G4', 'B4', 'D5', 'B4', 'E4', 'G4', 'B4', 'G4', 'C4', 'E4', 'G4', 'E4', 'D4', 'F#4', 'A4', 'F#4'],
    chords: [
      ['G3', 'B3', 'D4'],
      ['E3', 'G3', 'B3'],
      ['C3', 'E3', 'G3'],
      ['D3', 'F#3', 'A3'],
    ],
  },
  birthday: {
    defaultBpm: 100,
    melody: ['G4', 'G4', 'A4', 'G4', 'C5', 'B4', 'G4', 'G4', 'A4', 'G4', 'D5', 'C5', 'G4', 'G4', 'G5', 'E5'],
    chords: [
      ['C3', 'E3', 'G3'],
      ['G3', 'B3', 'D4'],
      ['G3', 'B3', 'D4'],
      ['C3', 'E3', 'G3'],
    ],
  },
};

export class SingingSynth {
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private activeOscillators: Set<OscillatorNode> = new Set();
  private isPlaying: boolean = false;
  private onStateChange?: (playing: boolean) => void;

  constructor(onStateChange?: (playing: boolean) => void) {
    this.onStateChange = onStateChange;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;
      this.audioCtx = new AudioContextClass();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = 0.65;

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2100;
      filter.Q.value = 0.7;

      this.masterGain.connect(filter);
      filter.connect(this.audioCtx.destination);
    }

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private triggerTone(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ): void {
    if (!this.audioCtx || !this.masterGain) return;

    const osc = this.audioCtx.createOscillator();
    const env = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(this.masterGain);

    this.activeOscillators.add(osc);
    osc.onended = () => {
      this.activeOscillators.delete(osc);
      osc.disconnect();
      env.disconnect();
    };

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playAccompaniment(options: {
    style?: SingingStyle;
    tempo?: number;
    customMelody?: string;
    durationSeconds?: number;
  }): void {
    this.stop();

    const ctx = this.ensureContext();
    if (!ctx) return;

    const style: SingingStyle = options.style && STYLE_PRESETS[options.style] ? options.style : 'pop';
    const preset = STYLE_PRESETS[style];
    const bpm = Math.min(150, Math.max(55, options.tempo || preset.defaultBpm));
    const beatSec = 60 / bpm;

    const parsedCustom = options.customMelody
      ? options.customMelody
          .split(/[\s,;|]+/)
          .map((n) => n.trim())
          .filter((n) => /^[A-Ga-g][#bB]?-?\d$/.test(n))
      : [];

    const melody = parsedCustom.length >= 2 ? parsedCustom : preset.melody;
    const chords = preset.chords;

    let step = 0;
    const totalDurationMs = Math.min(35000, Math.max(8000, (options.durationSeconds || 16) * 1000));
    const startedAt = Date.now();

    this.isPlaying = true;
    this.onStateChange?.(true);

    const scheduleStep = () => {
      if (!this.isPlaying || !this.audioCtx) return;
      if (Date.now() - startedAt >= totalDurationMs) {
        this.stop();
        return;
      }

      const now = this.audioCtx.currentTime + 0.02;
      const note = melody[step % melody.length];
      const freq = noteToFrequency(note);

      // Warm melodic lead (sine + soft triangle overtone)
      this.triggerTone(freq, now, beatSec * 0.9, 0.085, 'sine');
      this.triggerTone(freq * 2, now, beatSec * 0.45, 0.018, 'triangle');

      // Warm backing chord every 4 beats
      if (step % 4 === 0) {
        const chord = chords[Math.floor(step / 4) % chords.length];
        for (const chordNote of chord) {
          this.triggerTone(noteToFrequency(chordNote), now, beatSec * 3.8, 0.032, 'triangle');
        }
      }

      step++;
      this.loopTimer = window.setTimeout(scheduleStep, beatSec * 1000);
    };

    scheduleStep();
  }

  public stop(): void {
    const wasPlaying = this.isPlaying;
    this.isPlaying = false;

    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }

    for (const osc of this.activeOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped oscillators
      }
    }
    this.activeOscillators.clear();

    if (wasPlaying) {
      this.onStateChange?.(false);
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public close(): void {
    this.stop();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}

export const singingSynth = new SingingSynth();
