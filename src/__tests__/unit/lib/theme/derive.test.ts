import { describe, it, expect } from 'vitest';
import {
  THEME_CLEAR_DEFAULT,
  THEME_SHEET_ALPHA,
  deriveCustomTheme,
  frameAlphaForClear,
  grainStrengthFor,
  resolvePresetTheme,
  themeToCssVars,
} from '@/lib/theme/derive';
import { colorOver, contrastRatio, hexToRgb, oklabFromRgb } from '@/lib/theme/oklch';
import {
  THEME_PRESETS,
  THEME_PRESET_IDS,
  THEME_PRESET_SEEDS,
  sanitizeSeed,
  seedDefault,
  seedFromPreset,
} from '@/lib/theme/presets';
import type { ResolvedTheme, ThemePoint, ThemeSeed } from '@/lib/theme/types';

const HEX = /^#[0-9A-F]{6}$/;
const RGBA = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/;

const TOKENS = [
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `--surface-${i}`),
  '--ink', '--ink-secondary', '--ink-muted',
  '--border', '--border-strong', '--fill-hover', '--fill-active', '--fill-pressed',
  '--primary-bg', '--primary-fg', '--focus-ring', '--focus-ring-solid', '--backdrop',
  '--tooltip-bg', '--tooltip-fg',
  '--status-active', '--status-waiting', '--status-danger',
  '--status-active-ink', '--status-waiting-ink', '--status-danger-ink',
  '--status-active-fg', '--status-danger-fg',
  '--link', '--chart-1', '--chart-2', '--chart-3', '--chart-4',
  '--grain-opacity', '--frame-alpha', '--wash-a', '--wash-b',
];
const TRANSLUCENT = ['--border', '--border-strong', '--fill-hover', '--fill-active', '--fill-pressed', '--focus-ring', '--backdrop'];
const NUMBERS = ['--grain-opacity', '--frame-alpha'];

function paint(css: string, base: string): string {
  const m = RGBA.exec(css);
  if (!m) throw new Error(`not a translucent colour: ${css}`);
  const hex = `#${m.slice(1, 4).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
  return colorOver(hex, Number(m[4]), base);
}

function difference(a: string, b: string): number {
  const [l1, a1, b1] = oklabFromRgb(hexToRgb(a));
  const [l2, a2, b2] = oklabFromRgb(hexToRgb(b));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** Lists every floor a theme misses. One `expect` per theme keeps the sweep fast. */
function misses(t: ResolvedTheme, textLevels: number): string[] {
  const out: string[] = [];
  const frames = [t.washA, t.washB].map((wash) => colorOver(t.surfaces[0], t.frameAlpha, wash));
  const low = [...t.surfaces.slice(0, 3), ...frames];
  const selected = low.map((bg) => paint(t.fillActive, bg));
  const text = [...t.surfaces.slice(0, textLevels), ...frames, ...selected];
  const statusText = [...t.surfaces.slice(0, 6), ...frames, ...selected];
  const upTo5 = [...t.surfaces.slice(0, 6), ...frames];
  const upTo3 = [...t.surfaces.slice(0, 4), ...frames];
  const check = (name: string, fg: string, bgs: string[], floor: number) => {
    for (const bg of bgs) {
      const ratio = contrastRatio(fg, bg);
      if (ratio < floor) out.push(`${name} ${fg} on ${bg}: ${ratio.toFixed(2)} < ${floor}`);
    }
  };
  check('ink', t.ink, text, 7);
  check('inkSecondary', t.inkSecondary, text, 4.5);
  check('inkMuted', t.inkMuted, text, 4.5);
  check('primaryFg', t.primaryFg, [t.primaryBg], 4.5);
  check('primaryBg', t.primaryBg, low, 3);
  check('statusActive', t.statusActive, low, 3);
  check('statusWaiting', t.statusWaiting, low, 3);
  check('statusDanger', t.statusDanger, low, 3);
  check('statusActiveInk', t.statusActiveInk, statusText, 4.5);
  check('statusWaitingInk', t.statusWaitingInk, statusText, 4.5);
  check('statusDangerInk', t.statusDangerInk, statusText, 4.5);
  check('statusActiveFg', t.statusActiveFg, [t.statusActive], 4.5);
  check('statusDangerFg', t.statusDangerFg, [t.statusDanger], 4.5);
  check('focusRingSolid', t.focusRingSolid, upTo5, 3);
  check('link', t.link, upTo5, 4.5);
  check('tooltipFg', t.tooltipFg, [t.tooltipBg], 7);
  t.charts.forEach((c, i) => check(`chart${i + 1}`, c, upTo3, 3));
  t.charts.forEach((a, i) =>
    t.charts.slice(i + 1).forEach((b, j) => {
      const d = difference(a, b);
      if (d < 0.09) out.push(`chart${i + 1} ${a} looks like chart${i + j + 2} ${b}: ${d.toFixed(3)}`);
    })
  );
  const leak = (1 - t.sheetAlpha) * (1 - t.frameAlpha);
  const allowed = (1 - THEME_SHEET_ALPHA) * (1 - frameAlphaForClear(THEME_CLEAR_DEFAULT));
  if (leak > allowed + 1e-4) out.push(`sheet leak ${leak} > ${allowed}`);
  return out;
}

const presetCases = THEME_PRESET_IDS.flatMap((id) =>
  [true, false].flatMap((dark) => [true, false].map((tint) => [id, dark, tint] as const))
);

describe('presets', () => {
  it.each(presetCases)('%s dark=%s tint=%s meets every floor', (id, dark, tint) => {
    expect(misses(resolvePresetTheme(id, dark, tint), 6)).toEqual([]);
  });

  it.each(presetCases)('%s dark=%s tint=%s has a complete variable map', (id, dark, tint) => {
    const vars: Record<string, string> = themeToCssVars(resolvePresetTheme(id, dark, tint));
    expect(Object.keys(vars).sort()).toEqual([...TOKENS].sort());
    for (const [name, value] of Object.entries(vars)) {
      if (NUMBERS.includes(name)) expect(Number(value)).not.toBeNaN();
      else expect(value, name).toMatch(TRANSLUCENT.includes(name) ? RGBA : HEX);
    }
  });

  it('returns neutral as designed unless a floor is missed', () => {
    const dark = resolvePresetTheme('neutral', true, true);
    expect(dark).toMatchObject({
      surfaces: ['#0F0F10', '#161617', '#1E1E20', '#252528', '#2C2C30', '#1B1B1D', '#343438', '#404045'],
      ink: '#F5F5F7',
      inkSecondary: '#BDBDC2',
      border: 'rgba(255, 255, 255, 0.09)',
      borderStrong: 'rgba(255, 255, 255, 0.17)',
      fillHover: 'rgba(255, 255, 255, 0.06)',
      fillActive: 'rgba(255, 255, 255, 0.11)',
      fillPressed: 'rgba(255, 255, 255, 0.15)',
      primaryBg: '#F5F5F7',
      primaryFg: '#0F0F10',
      focusRing: 'rgba(255, 255, 255, 0.3)',
      backdrop: 'rgba(0, 0, 0, 0.62)',
      tooltipBg: '#2A2A2E',
      tooltipFg: '#F5F5F7',
      statusActive: '#4ADE80',
      statusWaiting: '#FBBF24',
      statusDanger: '#F87171',
      link: '#75B8FC',
    });
    const light = resolvePresetTheme('neutral', false, true);
    expect(light).toMatchObject({
      surfaces: ['#F2F2F4', '#FFFFFF', '#F7F7F9', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF'],
      ink: '#111111',
      inkSecondary: '#48484D',
      border: 'rgba(0, 0, 0, 0.085)',
      borderStrong: 'rgba(0, 0, 0, 0.16)',
      fillHover: 'rgba(0, 0, 0, 0.055)',
      fillActive: 'rgba(0, 0, 0, 0.095)',
      fillPressed: 'rgba(0, 0, 0, 0.13)',
      primaryBg: '#171717',
      primaryFg: '#FFFFFF',
      focusRing: 'rgba(0, 0, 0, 0.24)',
      backdrop: 'rgba(0, 0, 0, 0.24)',
      tooltipBg: '#171717',
      tooltipFg: '#FAFAFA',
      statusActive: '#15803D',
      statusWaiting: '#B45309',
      statusDanger: '#DC2626',
    });
    // The designed muted ink is just short of 4.5:1 on a selected row, in both modes.
    expect(dark.inkMuted).not.toBe('#8E8E93');
    expect(difference(dark.inkMuted, '#8E8E93')).toBeLessThan(0.06);
    expect(contrastRatio('#63636A', paint(light.fillActive, light.surfaces[0]))).toBeLessThan(4.5);
    expect(difference(light.inkMuted, '#63636A')).toBeLessThan(0.02);
  });

  it('gives the page no visible wash', () => {
    for (const [id, dark, tint] of presetCases) {
      const t = resolvePresetTheme(id, dark, tint);
      expect([t.washA, t.washB, t.grainOpacity]).toEqual([t.surfaces[0], t.surfaces[0], 0]);
    }
  });

  it('without tint keeps neutral surfaces and ink with the preset accent', () => {
    const plain = resolvePresetTheme('nord', true, false);
    expect(plain.surfaces).toEqual(resolvePresetTheme('neutral', true, true).surfaces);
    expect(plain.ink).toBe('#F5F5F7');
    expect(plain.primaryBg).toBe('#88C0D0');
    expect(plain.fillActive).toBe('rgba(136, 192, 208, 0.14)');
    expect(resolvePresetTheme('neutral', true, false)).toBe(resolvePresetTheme('neutral', true, true));
  });

  it('returns the same object for the same input', () => {
    expect(resolvePresetTheme('nord', true, true)).toBe(resolvePresetTheme('nord', true, true));
  });

  it('keeps the community palettes authentic in the source table', () => {
    expect(THEME_PRESETS.gruvbox.light.surfaces).toEqual(
      ['#E8D8B0', '#FBF1C7', '#FBF6DC', '#FDF9E8', '#FDF9E8', '#F6ECC9', '#FDF9E8', '#FDF9E8']
    );
    expect(THEME_PRESETS['rose-pine'].dark.accent).toBe('#EBBCBA');
    expect(THEME_PRESETS.catppuccin.light.accent).toBe('#7287FD');
  });
});

describe('custom themes', () => {
  const sweep = function* (): Generator<[string, ThemeSeed, boolean]> {
    for (let hue = 0; hue < 360; hue += 30) {
      for (const y of [0, 1]) {
        for (const intensity of [0, 0.55, 1]) {
          for (const clear of [0, 0.5, 1]) {
            for (const dark of [true, false]) {
              for (const count of [1, 2]) {
                const pts: ThemePoint[] = [[hue / 360, y], [((hue + 180) % 360) / 360, y]];
                const seed = { ...seedDefault(), pts: pts.slice(0, count), count, intensity, clear };
                yield [`hue ${hue} y ${y} i ${intensity} clear ${clear} dark ${dark} dots ${count}`, seed, dark];
              }
            }
          }
        }
      }
    }
  };

  it('meets every floor at the extremes', () => {
    const failed: string[] = [];
    for (const [label, seed, dark] of sweep()) {
      for (const miss of misses(deriveCustomTheme(seed, dark), 8)) failed.push(`${label}: ${miss}`);
    }
    expect(failed).toEqual([]);
  });

  it('takes the hue of the sheet from the first dot and the frame from the second', () => {
    const hueOf = (hex: string) => {
      const [, a, b] = oklabFromRgb(hexToRgb(hex));
      return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    };
    const t = deriveCustomTheme({ ...seedDefault(), pts: [[30 / 360, 0], [250 / 360, 0]], count: 2, intensity: 1 }, true);
    expect(Math.abs(hueOf(t.surfaces[2]) - 30)).toBeLessThan(8);
    expect(Math.abs(hueOf(t.surfaces[0]) - 250)).toBeLessThan(8);
    expect(Math.abs(hueOf(t.washA) - 30)).toBeLessThan(8);
    expect(Math.abs(hueOf(t.washB) - 250)).toBeLessThan(8);
  });

  it('is neutral when the dots are grey', () => {
    const t = deriveCustomTheme({ ...seedDefault(), pts: [[0.4, 1]], intensity: 1 }, true);
    for (const hex of [...t.surfaces, t.ink, t.primaryBg]) {
      const [r, g, b] = hexToRgb(hex);
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(1);
    }
  });

  it('is fast enough to derive while dragging', () => {
    const seed = seedDefault();
    for (let i = 0; i < 100; i++) deriveCustomTheme(seed, i % 2 === 0);
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      deriveCustomTheme({ ...seed, pts: [[i / 100, 0]], intensity: 1 }, i % 2 === 0);
    }
    expect((performance.now() - start) / 100).toBeLessThan(2);
  });
});

describe('frame and grain', () => {
  it('follows the design formulas', () => {
    expect(frameAlphaForClear(0)).toBeCloseTo(0.97, 10);
    expect(frameAlphaForClear(1)).toBeCloseTo(0.4, 10);
    expect(frameAlphaForClear(4)).toBeCloseTo(0.4, 10);
    expect(grainStrengthFor(0.5, true)).toBeCloseTo(0.05, 10);
    expect(grainStrengthFor(0.5, false)).toBeCloseTo(0.04, 10);
  });
});

describe('seeds', () => {
  it('starts a new theme with the design defaults', () => {
    expect(seedDefault()).toMatchObject({ intensity: 0.55, grain: 0.3, clear: 0.3, count: 1 });
  });

  it('builds a valid seed from every preset', () => {
    THEME_PRESET_IDS.forEach((id, i) => {
      for (const mode of ['dark', 'light', 'auto'] as const) {
        const seed = seedFromPreset(i, mode);
        expect(seed.mode).toBe(mode);
        expect(sanitizeSeed(seed)).toEqual(seed);
      }
      expect(seedFromPreset(i, 'light').pts).toEqual(THEME_PRESET_SEEDS[id].light.pts);
    });
    expect(seedFromPreset(99, 'dark')).toEqual({ ...seedDefault(), mode: 'dark' });
  });

  it('repairs broken seeds', () => {
    const broken = {
      mode: 'dusk', pts: [[1.25, -3], [NaN, 'x']], count: 9, intensity: 4, grain: NaN, harmony: 'odd',
    } as unknown as ThemeSeed;
    expect(sanitizeSeed(broken)).toEqual({
      ...seedDefault(), pts: [[0.25, 0], [seedDefault().pts[0][0], seedDefault().pts[0][1]]], count: 2, intensity: 1,
    });
    expect(sanitizeSeed(null as unknown as ThemeSeed)).toEqual(seedDefault());
    const extra = sanitizeSeed({ ...seedDefault(), pts: [[0.1, 0.1], [0.2, 0.2], [0.3, 0.3]], count: 1 });
    expect(extra.pts).toEqual([[0.1, 0.1]]);
  });
});
