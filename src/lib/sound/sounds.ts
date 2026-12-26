/** What the app can answer with a sound. */
export const SOUND_ACTIONS = ['kept', 'takenBack', 'dayDone', 'timerDone'] as const;
export type SoundAction = (typeof SOUND_ACTIONS)[number];

export interface Note {
  /** Pitch in Hz. */
  frequency: number;
  /** Where the pitch goes while it sounds. Without it, it stays. */
  to?: number;
  /** Seconds from the start of the sound. */
  at: number;
  /** Duration of the note in seconds. */
  length: number;
  /** Peak loudness before master gain (0 to 1). */
  level: number;
  /** Sine is round, triangle is a little brighter. */
  wave?: 'sine' | 'triangle';
  /** The second pitch that gives it its colour, as a multiple of the first. 2 is warm, uneven ones ring like metal or wood. */
  overtone?: number;
}

// Calm tones in F major, so every sound belongs to one family
const F4 = 349.23, A4 = 440, C5 = 523.25, D5 = 587.33, F5 = 698.46, G5 = 783.99, A5 = 880, C6 = 1046.5, F6 = 1396.91;

/** One note after another, `step` seconds apart. */
const run = (pitches: number[], step: number, note: Omit<Note, 'frequency' | 'at'>): Note[] =>
  pitches.map((frequency, i) => ({ ...note, frequency, at: i * step }));

/** Every sound by its name. "none" is silence. */
export const TONES = {
  soft: {
    label: 'Soft',
    notes: [{ frequency: F4, at: 0, length: 0.28, level: 0.72 }, { frequency: A4, at: 0.08, length: 0.38, level: 0.85 }],
  },
  pop: { label: 'Pop', notes: [{ frequency: 300, to: 720, at: 0, length: 0.11, level: 1 }] },
  wood: { label: 'Wood', notes: run([C5, F5], 0.09, { length: 0.16, level: 1, wave: 'triangle', overtone: 3.93 }) },
  drop: { label: 'Drop', notes: [{ frequency: 1250, to: 520, at: 0, length: 0.14, level: 0.8 }, { frequency: 900, to: 1500, at: 0.1, length: 0.1, level: 0.5 }] },
  spark: { label: 'Spark', notes: run([A5, C6, F6], 0.055, { length: 0.22, level: 0.6 }) },
  bell: { label: 'Bell', notes: [{ frequency: A5, at: 0, length: 0.9, level: 0.8, overtone: 2.76 }] },
  sink: { label: 'Sink', notes: [{ frequency: A4, at: 0, length: 0.2, level: 0.6 }, { frequency: F4, at: 0.09, length: 0.3, level: 0.6 }] },
  whoosh: { label: 'Whoosh', notes: [{ frequency: 620, to: 210, at: 0, length: 0.2, level: 0.8 }] },
  tick: { label: 'Tick', notes: [{ frequency: G5, at: 0, length: 0.06, level: 0.8, wave: 'triangle' }] },
  rise: {
    label: 'Rise',
    notes: [
      { frequency: F4, at: 0, length: 0.7, level: 0.65 },
      { frequency: A4, at: 0.13, length: 0.75, level: 0.7 },
      { frequency: C5, at: 0.26, length: 0.85, level: 0.78 },
      { frequency: F5, at: 0.4, length: 1.15, level: 0.88 },
    ],
  },
  fanfare: { label: 'Fanfare', notes: [...run([C5, C5, C5], 0.13, { length: 0.16, level: 0.7, wave: 'triangle' }), { frequency: F5, at: 0.42, length: 0.9, level: 0.9, wave: 'triangle' }, { frequency: A5, at: 0.42, length: 0.9, level: 0.45 }] },
  harp: { label: 'Harp', notes: run([F4, A4, C5, D5, F5, A5, C6], 0.07, { length: 0.9, level: 0.5 }) },
  sunset: { label: 'Sunset', notes: [F4, A4, C5, G5].map((frequency, i) => ({ frequency, at: i * 0.02, length: 1.9, level: 0.45 })) },
  chime: {
    label: 'Chime',
    notes: [{ frequency: A5, at: 0, length: 1.1, level: 0.9 }, { frequency: F5, at: 0.95, length: 1.45, level: 0.85 }],
  },
  gong: { label: 'Gong', notes: [{ frequency: 174.61, at: 0, length: 2.4, level: 1, overtone: 2.4 }, { frequency: F4, at: 0.01, length: 1.6, level: 0.4, overtone: 1.51 }] },
  pulse: { label: 'Pulse', notes: [0, 0.6].flatMap((from) => run([A5, A5, A5], 0.14, { length: 0.12, level: 0.8 }).map((note) => ({ ...note, at: note.at + from }))) },
  birds: { label: 'Birds', notes: [0, 0.22, 0.7, 0.92].map((at, i) => ({ frequency: i % 2 ? 1700 : 1400, to: i % 2 ? 1300 : 2000, at, length: 0.16, level: 0.7 })) },
  none: { label: 'None', notes: [] },
} satisfies Record<string, { label: string; notes: Note[] }>;
export type Tone = keyof typeof TONES;

/** What can be chosen for each, the usual one first. */
export const CHOICES: Record<SoundAction, readonly [Tone, ...Tone[]]> = {
  kept: ['soft', 'pop', 'wood', 'drop', 'spark', 'bell', 'none'],
  takenBack: ['none', 'sink', 'whoosh', 'tick'],
  dayDone: ['rise', 'fanfare', 'harp', 'sunset', 'none'],
  timerDone: ['chime', 'bell', 'gong', 'pulse', 'birds', 'none'],
};

export type Tones = Record<SoundAction, Tone>;
export const DEFAULT_TONES = Object.fromEntries(SOUND_ACTIONS.map((action) => [action, CHOICES[action][0]])) as Tones;

/** The sound for something that happened, silence when sounds are off. */
export const toneFor = ({ sounds, tones }: { sounds: boolean; tones: Tones }, action: SoundAction): Tone =>
  (sounds ? tones[action] : 'none');
