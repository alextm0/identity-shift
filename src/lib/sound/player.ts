import { TONES, type Note, type Tone } from './sounds';

type ContextState = AudioContextState | 'interrupted';
type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};
type AudioNavigator = Navigator & {
  audioSession?: { type: string };
};

const LOWPASS_HZ = 2400;
const MASTER_GAIN = 0.18;
const OVERTONE_RATIO = 2;
const OVERTONE_GAIN = 0.2;
const ATTACK_SECONDS = 0.015;
const START_LEAD = 0.005;
const END_GAIN = 0.0001;
const STOP_TAIL = 0.015;
const RESUME_DEADLINE_MS = 500;

let audio: { ctx: AudioContext; input: BiquadFilterNode } | null = null;
/** The page was in the background since the sound was set up. */
let stale = false;
let watching = false;

function watchBackground(): void {
  if (watching) return;
  watching = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stale = true;
  });
}

function setAmbientSession(): void {
  try {
    const nav = navigator as AudioNavigator;
    if (nav.audioSession) {
      nav.audioSession.type = 'ambient';
    }
  } catch {
    // Ignore when audioSession is unsupported or read-only.
  }
}

function getAudio(): { ctx: AudioContext; input: BiquadFilterNode } | null {
  if (typeof window === 'undefined') return null;
  // An app on the iPhone's Home Screen can stay silent after it was in the background (WebKit bug 291892).
  // Only a tap may open sound there, so only a tap starts over.
  if (audio && stale && navigator.userActivation?.isActive !== false) {
    void audio.ctx.close().catch(() => {});
    audio = null;
  }
  if (audio && (audio.ctx.state as ContextState) !== 'closed') return audio;

  stale = false;
  watchBackground();
  setAmbientSession();

  const win = window as AudioWindow;
  const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtx) return null;

  const ctx = new AudioCtx();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = LOWPASS_HZ;

  const master = ctx.createGain();
  master.gain.value = MASTER_GAIN;

  filter.connect(master);
  master.connect(ctx.destination);

  audio = { ctx, input: filter };
  return audio;
}

function scheduleSound(ctx: AudioContext, dest: AudioNode, name: Tone): void {
  try {
    const base = ctx.currentTime + START_LEAD;
    for (const note of TONES[name].notes as Note[]) {
      const start = base + note.at;
      const peakAt = start + ATTACK_SECONDS;
      const end = Math.max(peakAt + 0.01, start + note.length);
      const stopAt = end + STOP_TAIL;
      const peak = Math.max(END_GAIN, note.level);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(peak, peakAt);
      env.gain.exponentialRampToValueAtTime(END_GAIN, end);
      env.gain.linearRampToValueAtTime(0, stopAt);
      env.connect(dest);

      const fundamental = ctx.createOscillator();
      fundamental.type = note.wave ?? 'sine';
      fundamental.frequency.setValueAtTime(note.frequency, start);
      fundamental.connect(env);

      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      const ratio = note.overtone ?? OVERTONE_RATIO;
      overtone.frequency.setValueAtTime(note.frequency * ratio, start);
      if (note.to) {
        fundamental.frequency.exponentialRampToValueAtTime(note.to, end);
        overtone.frequency.exponentialRampToValueAtTime(note.to * ratio, end);
      }
      const overtoneGain = ctx.createGain();
      overtoneGain.gain.value = OVERTONE_GAIN;
      overtone.connect(overtoneGain);
      overtoneGain.connect(env);

      fundamental.onended = () => {
        try {
          fundamental.disconnect();
          overtone.disconnect();
          overtoneGain.disconnect();
          env.disconnect();
        } catch {
          // Ignore teardown errors.
        }
      };

      fundamental.start(start);
      overtone.start(start);
      fundamental.stop(stopAt);
      overtone.stop(stopAt);
    }
  } catch {
    // Silence on scheduling failure.
  }
}

/** Creates and resumes the shared AudioContext during a user gesture for later playback. */
export function prepareSound(): void {
  try {
    const current = getAudio();
    if (!current) return;
    const state = current.ctx.state as ContextState;
    if (state === 'suspended' || state === 'interrupted') {
      void Promise.resolve(current.ctx.resume()).catch(() => {});
    }
  } catch {
    // Silence when Web Audio is unavailable or blocked.
  }
}

/** Plays a soft sound by name. Drops the sound if a suspended context does not resume quickly. */
export function playSound(name: Tone): void {
  if (name === 'none') return;
  try {
    const current = getAudio();
    if (!current) return;
    const state = current.ctx.state as ContextState;

    if (state === 'running') {
      scheduleSound(current.ctx, current.input, name);
      return;
    }

    if (state === 'suspended' || state === 'interrupted') {
      const requestedAt = Date.now();
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
      }, RESUME_DEADLINE_MS);

      void Promise.resolve(current.ctx.resume()).then(
        () => {
          clearTimeout(timer);
          if (expired || Date.now() - requestedAt > RESUME_DEADLINE_MS) return;
          if ((current.ctx.state as ContextState) !== 'running') return;
          scheduleSound(current.ctx, current.input, name);
        },
        () => {
          clearTimeout(timer);
        },
      );
    }
  } catch {
    // Silence when Web Audio is unavailable or blocked.
  }
}
