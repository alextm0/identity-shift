export type SoundName = 'kept' | 'dayDone' | 'timerDone';

export interface Note {
  /** Pitch in Hz. */
  frequency: number;
  /** Seconds from the start of the sound. */
  at: number;
  /** Duration of the note in seconds. */
  length: number;
  /** Peak loudness before master gain (0 to 1). */
  level: number;
}

/** Calm tones in F major so every sound belongs to one family. */
export const SOUNDS: Record<SoundName, Note[]> = {
  kept: [
    { frequency: 349.23, at: 0, length: 0.28, level: 0.72 },
    { frequency: 440, at: 0.08, length: 0.38, level: 0.85 },
  ],
  dayDone: [
    { frequency: 349.23, at: 0, length: 0.7, level: 0.65 },
    { frequency: 440, at: 0.13, length: 0.75, level: 0.7 },
    { frequency: 523.25, at: 0.26, length: 0.85, level: 0.78 },
    { frequency: 698.46, at: 0.4, length: 1.15, level: 0.88 },
  ],
  timerDone: [
    { frequency: 880, at: 0, length: 1.1, level: 0.9 },
    { frequency: 698.46, at: 0.95, length: 1.45, level: 0.85 },
  ],
};
