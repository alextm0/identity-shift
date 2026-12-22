import {
    THEME_CANVAS_CMAX, THEME_CANVAS_L, applyHarmony, defaultHarmonyForAdd, harmonyOffsets, snapHarmony, wrapTurn,
} from '@/lib/theme/harmony';
import { oklchToRgb, rgbToHex } from '@/lib/theme/oklch';
import { THEME_PRESET_IDS, seedDefault, seedFromPreset } from '@/lib/theme/presets';
import { selectedCustomTheme } from '@/lib/theme/storage';
import type { ThemeHarmony, ThemePoint, ThemePreferences, ThemeSeed } from '@/lib/theme/types';

export const MAX_DOTS = 3;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A new theme starts from the look on screen. Neutral has no colour to start from. */
export function startSeed(prefs: ThemePreferences): ThemeSeed {
    const custom = selectedCustomTheme(prefs);
    if (custom) return custom.seed;
    if (prefs.preset === 'neutral') return { ...seedDefault(), mode: prefs.mode };
    return seedFromPreset(THEME_PRESET_IDS.indexOf(prefs.preset), prefs.mode);
}

export function pointColor([x, y]: ThemePoint): string {
    return rgbToHex(oklchToRgb(THEME_CANVAS_L, (1 - y) * THEME_CANVAS_CMAX, x * 360));
}

export function addDot(seed: ThemeSeed): ThemeSeed {
    if (seed.count >= MAX_DOTS) return seed;
    const count = seed.count + 1;
    const pts = [...seed.pts.slice(0, seed.count), seed.pts[0]];
    return applyHarmony({ ...seed, count, pts, harmony: defaultHarmonyForAdd(seed, count) });
}

export function removeDot(seed: ThemeSeed): ThemeSeed {
    if (seed.count < 2) return seed;
    const count = seed.count - 1;
    return applyHarmony({
        ...seed, count, pts: seed.pts.slice(0, count), harmony: count === 1 ? 'free' : seed.harmony,
    });
}

/** The lead takes the others along. Any other dot stays where it is put, and picks the harmony it is closest to. */
export function moveDot(seed: ThemeSeed, index: number, [x, y]: ThemePoint): ThemeSeed {
    const point: ThemePoint = [clamp(x), clamp(y)];
    const place = (from: ThemeSeed): ThemeSeed => ({ ...from, pts: from.pts.map((p, i) => (i === index ? point : p)) });
    if (index === 0) return applyHarmony(place(seed));
    return place(applyHarmony({ ...seed, ...snapHarmony(seed.count, index, wrapTurn(point[0] - seed.pts[0][0])) }));
}

const NAMED: readonly ThemeHarmony[] = ['analogous', 'complementary', 'split', 'triadic'];

/** An arrow key moves the lead a little, and any other dot to the next place that fits the lead. */
export function nudgeDot(seed: ThemeSeed, index: number, dx: number, dy: number): ThemeSeed {
    const [x, y] = seed.pts[index];
    if (index === 0) return moveDot(seed, 0, [dx === 0 ? x : wrapTurn(x + dx), y + dy]);

    const forward = dx > 0 || dy < 0;
    const now = wrapTurn(x - seed.pts[0][0]);
    const away = (offset: number) => wrapTurn(forward ? offset - now : now - offset);
    const next = NAMED
        .flatMap((harmony) => [false, true].map((mirror) => harmonyOffsets(harmony, seed.count, mirror)[index]))
        .map(wrapTurn)
        .filter((offset) => away(offset) > 1e-6 && away(offset) < 1 - 1e-6)
        .reduce((best, offset) => (away(offset) < away(best) ? offset : best));
    return applyHarmony({ ...seed, ...snapHarmony(seed.count, index, next) });
}
