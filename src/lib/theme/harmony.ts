import { maxChroma } from "./oklch";
import type { ThemeHarmony, ThemePoint, ThemeSeed } from "./types";

/** Lightness at which the editor canvas shows its colours. */
export const THEME_CANVAS_L = 0.72;
/** Chroma at the top edge of the canvas. */
export const THEME_CANVAS_CMAX = 0.24;

const VIVID_LEAD = 0.45;
const GAMUT_SHARE = 0.9;

type NamedHarmony = Exclude<ThemeHarmony, "free">;

const NAMED: readonly NamedHarmony[] = ["analogous", "complementary", "split", "triadic"];
const ANGLES: Record<NamedHarmony, number> = { analogous: 30, complementary: 180, split: 150, triadic: 120 };
const CHROMA_SHARE: Record<NamedHarmony, number> = { analogous: 1, complementary: 0.8, split: 0.8, triadic: 0.85 };

export function wrapTurn(turn: number): number {
    return turn - Math.floor(turn);
}

/** Hue offset of each dot from the lead, in turns. The lead is the first entry. `free` has none. */
export function harmonyOffsets(harmony: ThemeHarmony, count: number, mirror: boolean): number[] {
    if (harmony === "free") return [];
    const degrees = harmony === "complementary" && count > 2 ? ANGLES.split : ANGLES[harmony];
    const turn = ((mirror ? -1 : 1) * degrees) / 360;
    return [0, turn, -turn].slice(0, count);
}

/** Places the second and third dot relative to the lead. */
export function applyHarmony(seed: ThemeSeed): ThemeSeed {
    const { harmony, count, mirror } = seed;
    if (harmony === "free" || count < 2) return seed;
    const [x, y] = seed.pts[0];
    const chroma = (1 - y) * THEME_CANVAS_CMAX * CHROMA_SHARE[harmony];
    const pts = harmonyOffsets(harmony, count, mirror).map((offset, i): ThemePoint => {
        if (i === 0) return seed.pts[0];
        const hue = wrapTurn(x + offset);
        const shown = Math.min(chroma, maxChroma(THEME_CANVAS_L, hue * 360) * GAMUT_SHARE);
        return [hue, 1 - shown / THEME_CANVAS_CMAX];
    });
    return { ...seed, pts };
}

function turnDistance(a: number, b: number): number {
    const d = wrapTurn(a - b);
    return Math.min(d, 1 - d);
}

/** The named harmony closest to where dot `pointIndex` (1 or 2) was dropped, `offsetTurn` from the lead. */
export function snapHarmony(
    count: number, pointIndex: number, offsetTurn: number
): { harmony: ThemeHarmony; mirror: boolean } {
    let best: { harmony: ThemeHarmony; mirror: boolean } = { harmony: "free", mirror: false };
    let bestDistance = Infinity;
    for (const harmony of NAMED) {
        // With three dots complementary and split are the same shape.
        if (harmony === "complementary" && count > 2) continue;
        for (const mirror of [false, true]) {
            const target = harmonyOffsets(harmony, count, mirror)[pointIndex];
            if (target === undefined) continue;
            const distance = turnDistance(offsetTurn, target);
            if (distance < bestDistance - 1e-9) {
                best = { harmony, mirror };
                bestDistance = distance;
            }
        }
    }
    return best;
}

export function defaultHarmonyForAdd(seed: ThemeSeed, nextCount: number): ThemeHarmony {
    if (seed.harmony === "triadic") return "triadic";
    if (1 - seed.pts[0][1] < VIVID_LEAD - 1e-9) return "analogous";
    return nextCount > 2 ? "split" : "complementary";
}

/** One word per 30 degrees of hue, starting at pink. */
export const THEME_WORDS = {
    vivid: ["Peony", "Ember", "Tangerine", "Marigold", "Lime", "Fern", "Jade", "Reef", "Kingfisher", "Cobalt", "Violet", "Fuchsia"],
    soft: ["Blush", "Clay", "Apricot", "Honey", "Olive", "Moss", "Sage", "Lagoon", "Bluebell", "Iris", "Lilac", "Mallow"],
    grey: ["Shell", "Umber", "Sand", "Linen", "Lichen", "Stone", "Spruce", "Pewter", "Slate", "Steel", "Heather", "Thistle"],
    light: ["petal", "dawn", "peach", "straw", "meadow", "leaf", "mint", "fog", "sky", "haze", "orchid", "blossom"],
    dark: ["wine", "coal", "rust", "brass", "thicket", "forest", "depths", "current", "tide", "midnight", "dusk", "berry"],
} as const;

function hueBucket(x: number): number {
    return Math.round(x * 12) % 12;
}

export function autoThemeName(seed: ThemeSeed): string {
    const [x, y] = seed.pts[0];
    const vividness = 1 - y;
    const tier = vividness >= 0.6 ? "vivid" : vividness >= 0.3 ? "soft" : "grey";
    const first = THEME_WORDS[tier][hueBucket(x)];
    if (seed.count < 2) return first;
    const second = seed.mode === "dark" ? THEME_WORDS.dark : THEME_WORDS.light;
    return `${first} ${second[hueBucket(seed.pts[1][0])]}`;
}

/** True for an empty name or a numbered one like "Theme 3". */
export function isPlaceholderThemeName(name: string): boolean {
    return /^(theme \d+)?$/i.test(name.trim());
}
