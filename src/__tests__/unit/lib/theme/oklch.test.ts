import { describe, it, expect } from 'vitest';
import {
  colorHueChroma,
  colorOver,
  contrastFit,
  contrastRatio,
  hexToRgb,
  maxChroma,
  oklabFromRgb,
  oklchToRgb,
  relativeLuminance,
  rgbToHex,
} from '@/lib/theme/oklch';

describe('hex and rgb', () => {
  it('converts both ways', () => {
    expect(hexToRgb('#FF8000')).toEqual([255, 128, 0]);
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(rgbToHex([255, 128, 0])).toBe('#FF8000');
  });

  it('rounds and clamps channels', () => {
    expect(rgbToHex([300, -4, 127.6])).toBe('#FF0080');
  });
});

describe('oklch', () => {
  it('matches the published Oklab reference for white and red', () => {
    const [wl, wa, wb] = oklabFromRgb([255, 255, 255]);
    expect(wl).toBeCloseTo(1, 4);
    expect(wa).toBeCloseTo(0, 4);
    expect(wb).toBeCloseTo(0, 4);
    const [l, a, b] = oklabFromRgb([255, 0, 0]);
    expect(l).toBeCloseTo(0.628, 3);
    expect(a).toBeCloseTo(0.2249, 3);
    expect(b).toBeCloseTo(0.1258, 3);
  });

  it('round-trips a colour through lightness, chroma and hue', () => {
    for (const hex of ['#B4637A', '#88C0D0', '#D79921', '#7287FD', '#1E1E20']) {
      const { l, c, h } = colorHueChroma(hex);
      expect(rgbToHex(oklchToRgb(l, c, h))).toBe(hex);
    }
  });

  it('reduces chroma, not hue, when a colour is outside sRGB', () => {
    const { c, h, l } = colorHueChroma(rgbToHex(oklchToRgb(0.72, 0.4, 150)));
    expect(c).toBeLessThan(0.4);
    expect(c).toBeCloseTo(maxChroma(0.72, 150), 2);
    expect(h).toBeCloseTo(150, 0);
    expect(l).toBeCloseTo(0.72, 2);
  });

  it('stays inside sRGB at the lightness limits', () => {
    expect(rgbToHex(oklchToRgb(1, 0.2, 30))).toBe('#FFFFFF');
    expect(rgbToHex(oklchToRgb(0, 0.2, 30))).toBe('#000000');
  });
});

describe('contrast', () => {
  it('follows WCAG 2', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBe(21);
    expect(contrastRatio('#000000', '#FFFFFF')).toBe(21);
    for (const hex of ['#FFFFFF', '#8E8E93', '#000000']) expect(contrastRatio(hex, hex)).toBe(1);
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 10);
  });

  it('composites a translucent colour', () => {
    expect(colorOver('#FFFFFF', 0, '#102030')).toBe('#102030');
    expect(colorOver('#FFFFFF', 1, '#102030')).toBe('#FFFFFF');
    expect(colorOver('#FFFFFF', 0.5, '#000000')).toBe('#808080');
  });

  it('fits lightness to every floor against all backgrounds', () => {
    const dark = ['#0F0F10', '#252528', '#404045'];
    const light = ['#F2F2F4', '#FFFFFF', '#E8D8B0'];
    for (const ratio of [7, 4.5, 3]) {
      for (let hue = 0; hue < 360; hue += 45) {
        const up = contrastFit(0.4, 0.15, hue, dark, ratio, true).hex;
        for (const bg of dark) expect(contrastRatio(up, bg)).toBeGreaterThanOrEqual(ratio);
        const down = contrastFit(0.9, 0.15, hue, light, ratio, false).hex;
        for (const bg of light) expect(contrastRatio(down, bg)).toBeGreaterThanOrEqual(ratio);
      }
    }
  });

  it('keeps a lightness that already passes and moves others as little as possible', () => {
    expect(contrastFit(0.95, 0, 0, ['#000000'], 4.5, true).l).toBe(0.95);
    const { hex } = contrastFit(0.2, 0, 0, ['#000000'], 4.5, true);
    expect(contrastRatio(hex, '#000000')).toBeLessThan(4.6);
  });

  it('returns the lightness limit when no colour can reach the floor', () => {
    expect(contrastFit(0.5, 0, 0, ['#808080'], 7, true).hex).toBe('#FFFFFF');
    expect(contrastFit(0.5, 0, 0, ['#808080'], 7, false).hex).toBe('#000000');
  });
});
