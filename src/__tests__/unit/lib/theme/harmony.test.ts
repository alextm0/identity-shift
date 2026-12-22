import { describe, it, expect } from 'vitest';
import {
  THEME_CANVAS_CMAX,
  THEME_CANVAS_L,
  THEME_WORDS,
  applyHarmony,
  autoThemeName,
  defaultHarmonyForAdd,
  harmonyOffsets,
  isPlaceholderThemeName,
  snapHarmony,
} from '@/lib/theme/harmony';
import { maxChroma } from '@/lib/theme/oklch';
import { seedDefault } from '@/lib/theme/presets';
import type { ThemeHarmony, ThemePoint, ThemeSeed } from '@/lib/theme/types';

const DEG = 1 / 360;

function seed(over: Partial<ThemeSeed> & { pts: ThemePoint[] }): ThemeSeed {
  return { ...seedDefault(), count: over.pts.length, ...over };
}

describe('harmonyOffsets', () => {
  const cases: [ThemeHarmony, number, number[]][] = [
    ['analogous', 2, [0, 30]],
    ['analogous', 3, [0, 30, -30]],
    ['complementary', 2, [0, 180]],
    ['complementary', 3, [0, 150, -150]],
    ['split', 2, [0, 150]],
    ['split', 3, [0, 150, -150]],
    ['triadic', 2, [0, 120]],
    ['triadic', 3, [0, 120, -120]],
  ];

  it.each(cases)('%s with %i dots', (harmony, count, degrees) => {
    const plain = harmonyOffsets(harmony, count, false);
    const mirrored = harmonyOffsets(harmony, count, true);
    expect(plain).toHaveLength(count);
    degrees.forEach((deg, i) => {
      expect(plain[i]).toBeCloseTo(deg * DEG, 10);
      expect(mirrored[i]).toBeCloseTo(-deg * DEG, 10);
    });
  });

  it('has nothing to say about free dots', () => {
    expect(harmonyOffsets('free', 3, false)).toEqual([]);
  });
});

describe('applyHarmony', () => {
  it('leaves free and single-dot seeds untouched', () => {
    const free = seed({ pts: [[0.1, 0.2], [0.9, 0.9]], harmony: 'free' });
    expect(applyHarmony(free)).toBe(free);
    const single = seed({ pts: [[0.1, 0.2]], harmony: 'triadic' });
    expect(applyHarmony(single)).toBe(single);
  });

  it('wraps around the hue circle', () => {
    const { pts } = applyHarmony(seed({ pts: [[0.98, 0.5], [0, 0], [0, 0]], harmony: 'analogous' }));
    expect(pts[0]).toEqual([0.98, 0.5]);
    expect(pts[1][0]).toBeCloseTo(0.98 + 30 * DEG - 1, 10);
    expect(pts[2][0]).toBeCloseTo(0.98 - 30 * DEG, 10);
  });

  it('rotates with the lead dot', () => {
    const at = (x: number) => applyHarmony(seed({ pts: [[x, 0.5], [0, 0]], harmony: 'split' })).pts[1][0];
    expect(at(0.3) - at(0.1)).toBeCloseTo(0.2, 10);
  });

  it('scales chroma by harmony and keeps it inside 90% of sRGB', () => {
    const chroma = (p: ThemePoint) => (1 - p[1]) * THEME_CANVAS_CMAX;
    const second = (harmony: ThemeHarmony, y: number) =>
      applyHarmony(seed({ pts: [[0.1, y], [0, 0]], harmony })).pts[1];
    const lead = 0.2 * THEME_CANVAS_CMAX;
    expect(chroma(second('analogous', 0.8))).toBeCloseTo(lead, 6);
    expect(chroma(second('triadic', 0.8))).toBeCloseTo(lead * 0.85, 6);
    expect(chroma(second('split', 0.8))).toBeCloseTo(lead * 0.8, 6);
    for (const harmony of ['analogous', 'complementary', 'split', 'triadic'] as const) {
      const p = second(harmony, 0);
      expect(chroma(p)).toBeLessThanOrEqual(maxChroma(THEME_CANVAS_L, p[0] * 360) * 0.9 + 1e-9);
    }
  });
});

describe('snapHarmony', () => {
  it('finds the nearest harmony and side for two dots', () => {
    expect(snapHarmony(2, 1, 25 * DEG)).toEqual({ harmony: 'analogous', mirror: false });
    expect(snapHarmony(2, 1, -25 * DEG)).toEqual({ harmony: 'analogous', mirror: true });
    expect(snapHarmony(2, 1, 172 * DEG)).toEqual({ harmony: 'complementary', mirror: false });
    expect(snapHarmony(2, 1, -155 * DEG)).toEqual({ harmony: 'split', mirror: true });
    expect(snapHarmony(2, 1, 1 + 118 * DEG)).toEqual({ harmony: 'triadic', mirror: false });
  });

  it('never picks complementary with three dots', () => {
    expect(snapHarmony(3, 1, 179 * DEG)).toEqual({ harmony: 'split', mirror: false });
    expect(snapHarmony(3, 2, -120 * DEG)).toEqual({ harmony: 'triadic', mirror: false });
    expect(snapHarmony(3, 2, 30 * DEG)).toEqual({ harmony: 'analogous', mirror: true });
  });

  it('agrees with the offsets it snaps to', () => {
    for (const harmony of ['analogous', 'split', 'triadic'] as const) {
      for (const mirror of [false, true]) {
        const offsets = harmonyOffsets(harmony, 3, mirror);
        for (const i of [1, 2]) expect(snapHarmony(3, i, offsets[i])).toEqual({ harmony, mirror });
      }
    }
  });
});

describe('defaultHarmonyForAdd', () => {
  it('contrasts a vivid lead and stays close to a muted one', () => {
    const vivid = seed({ pts: [[0.2, 0.55]] });
    const muted = seed({ pts: [[0.2, 0.56]] });
    expect(defaultHarmonyForAdd(vivid, 2)).toBe('complementary');
    expect(defaultHarmonyForAdd(vivid, 3)).toBe('split');
    expect(defaultHarmonyForAdd(muted, 2)).toBe('analogous');
    expect(defaultHarmonyForAdd(muted, 3)).toBe('analogous');
  });

  it('keeps a triadic theme triadic', () => {
    expect(defaultHarmonyForAdd(seed({ pts: [[0.2, 0.9], [0.5, 0.9]], harmony: 'triadic' }), 3)).toBe('triadic');
  });
});

describe('autoThemeName', () => {
  it('names a theme after its dots and mode', () => {
    expect(autoThemeName(seed({ pts: [[5 / 12, 0.5]] }))).toBe('Moss');
    const two: ThemePoint[] = [[5 / 12, 0.5], [7 / 12, 0.6]];
    expect(autoThemeName(seed({ pts: two, mode: 'light' }))).toBe('Moss fog');
    expect(autoThemeName(seed({ pts: two, mode: 'dark' }))).toBe('Moss current');
    expect(autoThemeName(seed({ pts: [[1 / 12, 0.1], [7 / 12, 0.6]], mode: 'dark' }))).toBe('Ember current');
  });

  it('wraps the last half bucket back to the first', () => {
    expect(autoThemeName(seed({ pts: [[0.99, 0.5]] }))).toBe(autoThemeName(seed({ pts: [[0, 0.5]] })));
  });

  it('has twelve sentence-case words per list and never repeats a word in a name', () => {
    const first = [THEME_WORDS.vivid, THEME_WORDS.soft, THEME_WORDS.grey];
    const second = [THEME_WORDS.light, THEME_WORDS.dark];
    for (const list of [...first, ...second]) expect(new Set(list).size).toBe(12);
    const seconds = new Set(second.flat());
    for (const word of first.flat()) {
      expect(word).toMatch(/^[A-Z][a-z]+$/);
      expect(seconds.has(word.toLowerCase())).toBe(false);
    }
    expect(new Set(first.flat()).size).toBe(36);
  });
});

describe('isPlaceholderThemeName', () => {
  it('spots generated names only', () => {
    for (const name of ['Theme 3', 'theme 12', '', '  ']) expect(isPlaceholderThemeName(name)).toBe(true);
    for (const name of ['Dusk', 'Theme night', 'Theme 3b', 'My theme 3']) {
      expect(isPlaceholderThemeName(name)).toBe(false);
    }
  });
});
