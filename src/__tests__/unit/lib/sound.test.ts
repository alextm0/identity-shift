import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tone } from '@/lib/sound/sounds';

type FakeState = AudioContextState | 'interrupted';

interface ParamCall {
  op: 'set' | 'linear' | 'exp';
  value: number;
  time: number;
}

class FakeAudioParam {
  value = 0;
  calls: ParamCall[] = [];

  setValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ op: 'set', value, time });
    return this;
  }

  linearRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ op: 'linear', value, time });
    return this;
  }

  exponentialRampToValueAtTime(value: number, time: number) {
    this.value = value;
    this.calls.push({ op: 'exp', value, time });
    return this;
  }
}

class FakeNode {
  connections: unknown[] = [];

  connect(target: unknown) {
    this.connections.push(target);
    return target;
  }

  disconnect() {
    this.connections = [];
  }
}

class FakeGainNode extends FakeNode {
  gain = new FakeAudioParam();
}

class FakeBiquadFilterNode extends FakeNode {
  type: BiquadFilterType = 'lowpass';
  frequency = new FakeAudioParam();
  Q = new FakeAudioParam();
}

class FakeOscillatorNode extends FakeNode {
  type: OscillatorType = 'sine';
  frequency = new FakeAudioParam();
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(when = 0) {
    this.startedAt = when;
  }

  stop(when = 0) {
    this.stoppedAt = when;
  }
}

interface FakeContextOptions {
  state?: FakeState;
  resumeImpl?: (ctx: FakeAudioContext) => Promise<void>;
}

const createdContexts: FakeAudioContext[] = [];
let nextContextOptions: FakeContextOptions = {};

class FakeAudioContext {
  state: FakeState;
  currentTime = 10;
  destination = { kind: 'destination' };
  oscillators: FakeOscillatorNode[] = [];
  gains: FakeGainNode[] = [];
  filters: FakeBiquadFilterNode[] = [];
  resumeCalls = 0;
  private resumeImpl: (ctx: FakeAudioContext) => Promise<void>;

  constructor() {
    this.state = nextContextOptions.state ?? 'running';
    this.resumeImpl =
      nextContextOptions.resumeImpl ??
      (async (ctx) => {
        ctx.state = 'running';
      });
    createdContexts.push(this);
  }

  createOscillator() {
    const osc = new FakeOscillatorNode();
    this.oscillators.push(osc);
    return osc;
  }

  createGain() {
    const gain = new FakeGainNode();
    this.gains.push(gain);
    return gain;
  }

  createBiquadFilter() {
    const filter = new FakeBiquadFilterNode();
    this.filters.push(filter);
    return filter;
  }

  close() {
    this.state = 'closed';
    return Promise.resolve();
  }

  resume() {
    this.resumeCalls += 1;
    return this.resumeImpl(this);
  }
}

const originalAudioContext = Object.getOwnPropertyDescriptor(window, 'AudioContext');
const originalWebkitAudioContext = Object.getOwnPropertyDescriptor(window, 'webkitAudioContext');
const originalAudioSession = Object.getOwnPropertyDescriptor(navigator, 'audioSession');

function installFakeAudioContext(options: FakeContextOptions = {}) {
  nextContextOptions = options;
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    writable: true,
    value: FakeAudioContext,
  });
  Object.defineProperty(window, 'webkitAudioContext', {
    configurable: true,
    writable: true,
    value: undefined,
  });
}

function restoreDescriptor(target: object, key: string, descriptor?: PropertyDescriptor) {
  if (descriptor) {
    Object.defineProperty(target, key, descriptor);
  } else {
    delete (target as Record<string, unknown>)[key];
  }
}

beforeEach(() => {
  vi.resetModules();
  createdContexts.length = 0;
  nextContextOptions = {};
  installFakeAudioContext();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  restoreDescriptor(window, 'AudioContext', originalAudioContext);
  restoreDescriptor(window, 'webkitAudioContext', originalWebkitAudioContext);
  restoreDescriptor(navigator, 'audioSession', originalAudioSession);
});

describe('sound player', () => {
  it('creates nothing when imported', async () => {
    await import('@/lib/sound/player');
    expect(createdContexts).toHaveLength(0);
  });

  it('reuses a single AudioContext across prepareSound and playSound calls', async () => {
    const { prepareSound, playSound } = await import('@/lib/sound/player');
    prepareSound();
    playSound('soft');
    playSound('rise');
    playSound('chime');
    expect(createdContexts).toHaveLength(1);
  });

  it.each(['suspended', 'interrupted'] as const)('opens a context that is %s in the tap that prepares', async (state) => {
    installFakeAudioContext({ state });
    const { prepareSound } = await import('@/lib/sound/player');
    prepareSound();
    expect(createdContexts[0].resumeCalls).toBe(1);
  });

  describe('after the page was in the background', () => {
    const tapIs = (isActive: boolean) => Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive } });
    const goAway = () => {
      const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      hidden.mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    afterEach(() => restoreDescriptor(navigator, 'userActivation'));

    it('starts over in the next tap, and only once', async () => {
      const { playSound } = await import('@/lib/sound/player');
      playSound('soft');
      goAway();
      tapIs(true);
      playSound('soft');
      playSound('soft');
      expect(createdContexts.map((ctx) => ctx.state)).toEqual(['closed', 'running']);
      expect(createdContexts[1].oscillators.length).toBeGreaterThan(0);
    });

    it('keeps the open one when there is no tap, so a timer can still ring', async () => {
      const { prepareSound, playSound } = await import('@/lib/sound/player');
      prepareSound();
      goAway();
      tapIs(false);
      playSound('chime');
      expect(createdContexts).toHaveLength(1);
      expect(createdContexts[0].oscillators.length).toBeGreaterThan(0);
    });
  });

  it('leaves nothing connected once a sound has ended', async () => {
    const { playSound } = await import('@/lib/sound/player');
    playSound('rise');
    const [{ oscillators, gains }] = createdContexts;
    for (const osc of oscillators) osc.onended?.();
    expect(oscillators.every((osc) => osc.connections.length === 0)).toBe(true);
    // Only the shared master gain stays
    expect(gains.filter((gain) => gain.connections.length > 0)).toHaveLength(1);
  });

  it('sets navigator.audioSession.type to ambient when present', async () => {
    const audioSession = { type: 'playback' };
    Object.defineProperty(navigator, 'audioSession', {
      configurable: true,
      writable: true,
      value: audioSession,
    });

    const { prepareSound } = await import('@/lib/sound/player');
    prepareSound();
    expect(audioSession.type).toBe('ambient');
  });

  it('schedules soft-attacked, stopped oscillators through one low-pass filter and quiet master gain', async () => {
    const { TONES } = await import('@/lib/sound/sounds');
    const names: Tone[] = ['soft', 'rise', 'chime'];

    for (const name of names) {
      vi.resetModules();
      createdContexts.length = 0;
      const freshPlayer = await import('@/lib/sound/player');
      freshPlayer.playSound(name);

      const ctx = createdContexts[0];
      expect(ctx.filters).toHaveLength(1);
      const filter = ctx.filters[0];
      expect(filter.type).toBe('lowpass');
      expect(filter.frequency.value).toBeGreaterThanOrEqual(2000);
      expect(filter.frequency.value).toBeLessThanOrEqual(2800);

      // Filter must connect to a single shared master gain which connects to destination
      expect(filter.connections).toHaveLength(1);
      const master = filter.connections[0] as FakeGainNode;
      expect(master).toBeInstanceOf(FakeGainNode);
      expect(master.connections).toContain(ctx.destination);

      // Every note has oscillators, all started and stopped after start
      const noteCount = TONES[name].notes.length;
      expect(ctx.oscillators.length).toBeGreaterThanOrEqual(noteCount * 2);
      for (const osc of ctx.oscillators) {
        expect(osc.startedAt).not.toBeNull();
        expect(osc.stoppedAt).not.toBeNull();
        expect(osc.stoppedAt!).toBeGreaterThan(osc.startedAt!);
      }

      // Note envelopes connect directly to the shared filter and obey attack >= 12 ms + exp fall
      const envelopes = ctx.gains.filter((g) => g.connections.includes(filter));
      expect(envelopes).toHaveLength(noteCount);
      for (const env of envelopes) {
        const start = env.gain.calls.find((c) => c.op === 'set');
        const attack = env.gain.calls.find((c) => c.op === 'linear' && c.value > 0);
        const decay = env.gain.calls.find((c) => c.op === 'exp');
        expect(start?.value).toBe(0);
        expect(attack).toBeDefined();
        expect(decay).toBeDefined();
        expect(attack!.time - start!.time).toBeGreaterThanOrEqual(0.012);
        expect(decay!.value).toBeGreaterThan(0);
        expect(decay!.time).toBeGreaterThan(attack!.time);
      }

      // Loudest simultaneous moment across notes (including overtone gain) stays under 0.25 full scale
      const envelopeAt = (env: FakeGainNode, t: number) => {
        const start = env.gain.calls.find((c) => c.op === 'set')!;
        const attack = env.gain.calls.find((c) => c.op === 'linear' && c.value > 0)!;
        const decay = env.gain.calls.find((c) => c.op === 'exp')!;
        if (t <= start.time || t >= decay.time) return 0;
        if (t <= attack.time) return attack.value * ((t - start.time) / (attack.time - start.time));
        const ratio = (t - attack.time) / (decay.time - attack.time);
        return attack.value * (decay.value / attack.value) ** ratio;
      };
      const overtoneGains = ctx.gains.filter((g) => g !== master && !envelopes.includes(g));
      const maxOvertoneFactor = overtoneGains.length > 0 ? Math.max(...overtoneGains.map((g) => g.gain.value)) : 0;
      const sampleTimes = envelopes.map((env) => env.gain.calls.find((c) => c.op === 'linear' && c.value > 0)!.time);
      const worstCasePeak = Math.max(
        ...sampleTimes.map(
          (t) => envelopes.reduce((sum, env) => sum + envelopeAt(env, t), 0) * (1 + maxOvertoneFactor) * master.gain.value,
        ),
      );
      expect(worstCasePeak).toBeLessThan(0.25);
    }
  });

  it.each(['suspended', 'interrupted'] as const)(
    'resumes a %s context before scheduling notes',
    async (initialState) => {
      let resolveResume!: () => void;
      installFakeAudioContext({
        state: initialState,
        resumeImpl: (ctx) =>
          new Promise<void>((resolve) => {
            resolveResume = () => {
              ctx.state = 'running';
              resolve();
            };
          }),
      });

      const { playSound } = await import('@/lib/sound/player');
      playSound('soft');

      const ctx = createdContexts[0];
      expect(ctx.resumeCalls).toBe(1);
      expect(ctx.oscillators).toHaveLength(0);

      resolveResume();
      await Promise.resolve();
      await Promise.resolve();

      expect(ctx.oscillators.length).toBeGreaterThan(0);
    },
  );

  it('drops the sound when the context does not resume within about half a second', async () => {
    vi.useFakeTimers();
    let resolveResume!: () => void;
    installFakeAudioContext({
      state: 'suspended',
      resumeImpl: (ctx) =>
        new Promise<void>((resolve) => {
          resolveResume = () => {
            ctx.state = 'running';
            resolve();
          };
        }),
    });

    const { playSound } = await import('@/lib/sound/player');
    playSound('soft');

    const ctx = createdContexts[0];
    expect(ctx.oscillators).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(600);
    resolveResume();
    await vi.runAllTicks();
    await Promise.resolve();
    await Promise.resolve();

    expect(ctx.oscillators).toHaveLength(0);
  });

  it('never throws or logs when Web Audio is missing, constructor throws, or resume rejects', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    // 1. Missing AudioContext
    Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: undefined });
    Object.defineProperty(window, 'webkitAudioContext', { configurable: true, writable: true, value: undefined });
    let player = await import('@/lib/sound/player');
    expect(() => player.prepareSound()).not.toThrow();
    expect(() => player.playSound('soft')).not.toThrow();

    // 2. Throwing constructor
    vi.resetModules();
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: class ThrowingContext {
        constructor() {
          throw new Error('blocked');
        }
      },
    });
    player = await import('@/lib/sound/player');
    expect(() => player.prepareSound()).not.toThrow();
    expect(() => player.playSound('rise')).not.toThrow();

    // 3. Rejected resume()
    vi.resetModules();
    installFakeAudioContext({
      state: 'suspended',
      resumeImpl: () => Promise.reject(new Error('not allowed')),
    });
    player = await import('@/lib/sound/player');
    expect(() => player.prepareSound()).not.toThrow();
    expect(() => player.playSound('chime')).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('sound data limits', () => {
  it('keeps the first sound of each action within duration and pitch limits', async () => {
    const { TONES } = await import('@/lib/sound/sounds');
    const names: Tone[] = ['soft', 'rise', 'chime'];

    for (const name of names) {
      const notes = TONES[name].notes;
      expect(notes.length).toBeGreaterThan(0);
      for (const note of notes) {
        expect(note.frequency).toBeGreaterThan(0);
        expect(note.at).toBeGreaterThanOrEqual(0);
        expect(note.length).toBeGreaterThan(0.012);
        expect(note.level).toBeGreaterThan(0);
        expect(note.level).toBeLessThanOrEqual(1);
      }
    }

    const total = (name: Tone) => Math.max(...TONES[name].notes.map((n) => n.at + n.length));

    // kept: at most 0.6 s, 1-2 notes, 300-700 Hz
    expect(TONES.soft.notes.length).toBeGreaterThanOrEqual(1);
    expect(TONES.soft.notes.length).toBeLessThanOrEqual(2);
    expect(total('soft')).toBeLessThanOrEqual(0.6);
    for (const note of TONES.soft.notes) {
      expect(note.frequency).toBeGreaterThanOrEqual(300);
      expect(note.frequency).toBeLessThanOrEqual(700);
    }

    // dayDone: at most 1.8 s, 3-4 rising notes
    expect(TONES.rise.notes.length).toBeGreaterThanOrEqual(3);
    expect(TONES.rise.notes.length).toBeLessThanOrEqual(4);
    expect(total('rise')).toBeLessThanOrEqual(1.8);
    for (let i = 1; i < TONES.rise.notes.length; i += 1) {
      expect(TONES.rise.notes[i].frequency).toBeGreaterThan(TONES.rise.notes[i - 1].frequency);
      expect(TONES.rise.notes[i].at).toBeGreaterThan(TONES.rise.notes[i - 1].at);
    }

    // timerDone: at most 2.6 s, 2 spaced bell-like strokes distinct from kept/dayDone
    expect(TONES.chime.notes).toHaveLength(2);
    expect(total('chime')).toBeLessThanOrEqual(2.6);
    expect(TONES.chime.notes[1].at - TONES.chime.notes[0].at).toBeGreaterThanOrEqual(0.5);
    expect(TONES.chime.notes).not.toEqual(TONES.soft.notes);
    expect(TONES.chime.notes).not.toEqual(TONES.rise.notes);
  });
});

describe('the sounds to choose from', () => {
  it('has only playable notes, within three seconds', async () => {
    const { TONES } = await import('@/lib/sound/sounds');
    for (const [name, { notes }] of Object.entries(TONES)) {
      if (name === 'none') continue;
      expect(notes.length, name).toBeGreaterThan(0);
      for (const note of notes) {
        expect(note.level, name).toBeLessThanOrEqual(1);
        expect(note.frequency, name).toBeGreaterThan(0);
        expect(note.at + note.length, name).toBeLessThanOrEqual(3);
      }
    }
  });

  it('is what was chosen, and silence when sounds are off or none was chosen', async () => {
    const { DEFAULT_TONES, toneFor } = await import('@/lib/sound/sounds');
    const tones = { ...DEFAULT_TONES, kept: 'bell' as const };
    expect(toneFor({ sounds: true, tones }, 'kept')).toBe('bell');
    expect(toneFor({ sounds: true, tones }, 'takenBack')).toBe('none');
    expect(toneFor({ sounds: false, tones }, 'kept')).toBe('none');
    const { playSound } = await import('@/lib/sound/player');
    const before = createdContexts.length;
    playSound('none');
    expect(createdContexts).toHaveLength(before);
  });
});
