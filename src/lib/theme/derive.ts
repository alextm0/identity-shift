import { THEME_CANVAS_CMAX } from "./harmony";
import {
    clearsFloor, colorHueChroma, colorOver, contrastRatio, fitToLuminance, hardestLuminance, hexToRgb,
    oklabFromRgb, oklchToRgb, rgbToHex,
} from "./oklch";
import { THEME_PRESETS } from "./presets";
import type {
    PresetPalette, ResolvedMode, ResolvedTheme, ThemePresetId, ThemeSeed, ThemeSurfaces, ThemeTokenMap,
} from "./types";

export const THEME_CLEAR_DEFAULT = 0.25;
/** Sheet opacity at the default transparency. */
export const THEME_SHEET_ALPHA = 0.9;

const TEXT = 4.5;
const TEXT_STRONG = 7;
const MARK = 3;

const ALPHA = {
    dark: {
        border: 0.09, borderStrong: 0.17, hover: 0.06, active: 0.11, pressed: 0.15,
        ring: 0.4, neutralRing: 0.3, backdrop: 0.62, accentActive: 0.14,
    },
    light: {
        border: 0.085, borderStrong: 0.16, hover: 0.055, active: 0.095, pressed: 0.13,
        ring: 0.35, neutralRing: 0.24, backdrop: 0.24, accentActive: 0.13,
    },
} as const;

/** A colour before fitting. With `hex` set, that exact value is kept if it clears its floor. */
interface Tone {
    l: number;
    c: number;
    h: number;
    hex?: string;
}

interface Layer {
    hex: string;
    alpha: number;
}

/** Everything a theme decides for itself. `assemble` turns it into tokens that meet the floors. */
interface ThemeRecipe {
    mode: ResolvedMode;
    surfaces: ThemeSurfaces;
    washA: string;
    washB: string;
    frameAlpha: number;
    sheetAlpha: number;
    grainOpacity: number;
    /** Body text is fitted to levels below this one. */
    textLevels: number;
    /** Selected rows are expected on levels below this one. */
    selectedLevels: number;
    ink: Tone;
    inkSecondary: Tone;
    inkMuted: Tone;
    accent: Tone;
    statusActive: Tone;
    statusWaiting: Tone;
    statusDanger: Tone;
    link: Tone;
    /** Hue for the fourth chart series. */
    extra: Tone;
    line: string;
    selectsWithAccent: boolean;
    /** Neutral has no accent, so its focus ring comes from lines and muted ink. */
    hasAccent: boolean;
    tooltip?: { bg: string; fg: string };
}

function clamp01(v: number): number {
    return Math.min(1, Math.max(0, v));
}

export function frameAlphaForClear(clear: number): number {
    return 0.97 - 0.57 * clamp01(clear);
}

export function grainStrengthFor(grain: number, dark: boolean): number {
    return clamp01(grain) * (dark ? 0.1 : 0.08);
}

/** A clearer frame gets a denser sheet, so the page never lets more through than at the default. */
function sheetAlphaFor(frameAlpha: number): number {
    const leak = (1 - THEME_SHEET_ALPHA) * (1 - frameAlphaForClear(THEME_CLEAR_DEFAULT));
    return Math.max(THEME_SHEET_ALPHA, 1 - leak / (1 - frameAlpha));
}

function tone(hex: string): Tone {
    return { ...colorHueChroma(hex), hex };
}

function rgba({ hex, alpha }: Layer): string {
    return `rgba(${hexToRgb(hex).join(", ")}, ${alpha})`;
}

function difference(a: string, b: string): number {
    const [l1, a1, b1] = oklabFromRgb(hexToRgb(a));
    const [l2, a2, b2] = oklabFromRgb(hexToRgb(b));
    return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

const CHART_DIFFERENCE = 0.1;
const CHART_CHROMA = 0.12;
const HUE_TURNS = [30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180];

/** Fits each series colour, turning its hue when it would look like an earlier series. */
function chartColors(tones: readonly Tone[], fit: (t: Tone) => string): ResolvedTheme["charts"] {
    const out: string[] = [];
    for (const t of tones) {
        const distance = (hex: string) => Math.min(...out.map((other) => difference(hex, other)));
        let best = fit(t);
        let bestDistance = distance(best);
        for (const turn of HUE_TURNS) {
            if (bestDistance >= CHART_DIFFERENCE) break;
            const hex = fit({ l: t.l, c: Math.max(t.c, CHART_CHROMA), h: t.h + turn });
            const d = distance(hex);
            if (d > bestDistance) {
                best = hex;
                bestDistance = d;
            }
        }
        out.push(best);
    }
    return [out[0], out[1], out[2], out[3]];
}

/** Label for a solid status fill: the theme's own light or dark when readable, else plain black or white. */
function labelOn(fill: string, own: string): string {
    const options = [own, "#FFFFFF", "#000000"];
    return options.find((hex) => contrastRatio(hex, fill) >= TEXT) ?? options[2];
}

function assemble(r: ThemeRecipe): ResolvedTheme {
    const dark = r.mode === "dark";
    const alpha = ALPHA[r.mode];
    const { surfaces } = r;

    const fitTo = (t: Tone, background: number, floor: number): Tone & { hex: string } => {
        if (t.hex && clearsFloor(t.hex, background, floor, dark)) return { ...t, hex: t.hex };
        const { hex, l } = fitToLuminance(t.l, t.c, t.h, background, floor, dark);
        return { ...t, hex, l };
    };
    const hardest = (backgrounds: readonly string[]) => hardestLuminance(backgrounds, dark);

    // The frame is level 0 painted over a wash that blends from A to B.
    const washes = r.washA === r.washB ? [r.washA] : [r.washA, r.washB, colorOver(r.washA, 0.5, r.washB)];
    const frames = washes.map((wash) => colorOver(surfaces[0], r.frameAlpha, wash));
    const low = hardest([...surfaces.slice(0, 3), ...frames]);
    const upTo3 = hardest([...surfaces.slice(0, 4), ...frames]);
    const upTo5 = hardest([...surfaces.slice(0, 6), ...frames]);

    const primaryFg = dark ? surfaces[0] : "#FFFFFF";
    const accent = fitTo(fitTo(r.accent, hardest([primaryFg]), TEXT), low, MARK);

    const active: Layer = r.selectsWithAccent
        ? { hex: accent.hex, alpha: alpha.accentActive }
        : { hex: r.line, alpha: alpha.active };
    const selectedOn = (levels: number) =>
        [...surfaces.slice(0, levels), ...frames].map((bg) => colorOver(active.hex, active.alpha, bg));
    const text = hardest([...surfaces.slice(0, r.textLevels), ...frames, ...selectedOn(r.selectedLevels)]);
    const statusText = hardest([...surfaces.slice(0, 6), ...frames, ...selectedOn(3)]);

    const ink = fitTo(r.ink, text, TEXT_STRONG).hex;
    const inkMuted = fitTo(r.inkMuted, text, TEXT);
    const statusActive = fitTo(r.statusActive, low, MARK);
    const statusWaiting = fitTo(r.statusWaiting, low, MARK);
    const statusDanger = fitTo(r.statusDanger, low, MARK);
    const ownLabel = dark ? surfaces[0] : "#FFFFFF";
    const line = (a: number) => rgba({ hex: r.line, alpha: a });

    return {
        mode: r.mode,
        surfaces,
        ink,
        inkSecondary: fitTo(r.inkSecondary, text, TEXT).hex,
        inkMuted: inkMuted.hex,
        border: line(alpha.border),
        borderStrong: line(alpha.borderStrong),
        fillHover: line(alpha.hover),
        fillActive: rgba(active),
        fillPressed: line(alpha.pressed),
        primaryBg: accent.hex,
        primaryFg,
        focusRing: r.hasAccent ? rgba({ hex: accent.hex, alpha: alpha.ring }) : line(alpha.neutralRing),
        focusRingSolid: fitTo(r.hasAccent ? accent : inkMuted, upTo5, MARK).hex,
        backdrop: rgba({ hex: "#000000", alpha: alpha.backdrop }),
        tooltipBg: r.tooltip?.bg ?? surfaces[3],
        tooltipFg: r.tooltip?.fg ?? ink,
        statusActive: statusActive.hex,
        statusWaiting: statusWaiting.hex,
        statusDanger: statusDanger.hex,
        statusActiveInk: fitTo(statusActive, statusText, TEXT).hex,
        statusWaitingInk: fitTo(statusWaiting, statusText, TEXT).hex,
        statusDangerInk: fitTo(statusDanger, statusText, TEXT).hex,
        statusActiveFg: labelOn(statusActive.hex, ownLabel),
        statusDangerFg: labelOn(statusDanger.hex, ownLabel),
        link: fitTo(r.link, upTo5, TEXT).hex,
        charts: chartColors(
            [accent, r.statusActive, r.statusWaiting, r.extra], (t) => fitTo(t, upTo3, MARK).hex
        ),
        grainOpacity: r.grainOpacity,
        frameAlpha: r.frameAlpha,
        sheetAlpha: r.sheetAlpha,
        washA: r.washA,
        washB: r.washB,
    };
}

function buildPreset(preset: ThemePresetId, dark: boolean, tintSurfaces: boolean): ResolvedTheme {
    const mode = dark ? "dark" : "light";
    const neutral = THEME_PRESETS.neutral[mode];
    const own = THEME_PRESETS[preset][mode];
    const base: PresetPalette = tintSurfaces ? own : neutral;
    return assemble({
        mode,
        surfaces: base.surfaces,
        washA: base.surfaces[0],
        washB: base.surfaces[0],
        frameAlpha: 1,
        sheetAlpha: 1,
        grainOpacity: 0,
        textLevels: 6,
        selectedLevels: 3,
        ink: tone(base.ink),
        inkSecondary: tone(base.inkSecondary),
        inkMuted: tone(base.inkMuted),
        accent: tone(own.accent),
        statusActive: tone(own.statusActive),
        statusWaiting: tone(own.statusWaiting),
        statusDanger: tone(own.statusDanger),
        link: tone(own.link),
        extra: tone(neutral.link),
        line: base.line,
        selectsWithAccent: !tintSurfaces,
        hasAccent: preset !== "neutral",
        tooltip: preset === "neutral" || !tintSurfaces ? { bg: base.tooltipBg, fg: base.tooltipFg } : undefined,
    });
}

const presetCache = new Map<string, ResolvedTheme>();

/**
 * With `tintSurfaces` off a preset only brings its accent and status colours.
 * The same input always returns the same object.
 */
export function resolvePresetTheme(preset: ThemePresetId, dark: boolean, tintSurfaces: boolean): ResolvedTheme {
    const tinted = tintSurfaces || preset === "neutral";
    const key = `${preset}|${dark}|${tinted}`;
    let theme = presetCache.get(key);
    if (!theme) {
        theme = buildPreset(preset, dark, tinted);
        presetCache.set(key, theme);
    }
    return theme;
}

const LADDER = {
    dark: THEME_PRESETS.neutral.dark.surfaces.map((hex) => colorHueChroma(hex).l),
    light: THEME_PRESETS.neutral.light.surfaces.map((hex) => colorHueChroma(hex).l),
};

const CUSTOM = {
    dark: {
        tint: 0.3, shift: 0.035, washTint: 0.6, washShift: 0.03,
        accentL: 0.8, ink: [0.955, 0.82, 0.7], status: [0.8, 0.83, 0.72], extraL: 0.76,
    },
    light: {
        tint: 0.24, shift: -0.05, washTint: 0.5, washShift: -0.02,
        accentL: 0.54, ink: [0.24, 0.42, 0.52], status: [0.53, 0.55, 0.53], extraL: 0.55,
    },
} as const;

const GREY_CHROMA = 0.03;
const LINK_HUE = 255;

export function deriveCustomTheme(seed: ThemeSeed, dark: boolean): ResolvedTheme {
    const mode = dark ? "dark" : "light";
    const k = CUSTOM[mode];
    const ladder = LADDER[mode];
    const dots = seed.pts.slice(0, seed.count).map(([x, y]) => ({ h: x * 360, c: (1 - y) * THEME_CANVAS_CMAX }));
    const lead = dots[0];
    const second = dots[1] ?? lead;
    const intensity = clamp01(seed.intensity);

    const strength = (c: number) => intensity * Math.min(1, c / 0.1);
    const surface = (level: number, dot: typeof lead) => rgbToHex(oklchToRgb(
        ladder[level] + k.shift * strength(dot.c), Math.min(dot.c, 0.2) * intensity * k.tint, dot.h
    ));
    const wash = (dot: typeof lead) => rgbToHex(oklchToRgb(
        ladder[0] + (k.shift + k.washShift) * strength(dot.c), Math.min(dot.c, 0.2) * intensity * k.washTint, dot.h
    ));

    const inkChroma = Math.min(lead.c, 0.2) * 0.07 * intensity;
    const inkTone = (l: number): Tone => ({ l, c: inkChroma, h: lead.h });
    const accent: Tone = { l: k.accentL, c: Math.min(lead.c, 0.22), h: lead.h };
    const frameAlpha = frameAlphaForClear(seed.clear);

    return assemble({
        mode,
        surfaces: [
            surface(0, second), surface(1, lead), surface(2, lead), surface(3, lead),
            surface(4, lead), surface(5, lead), surface(6, lead), surface(7, lead),
        ],
        washA: wash(lead),
        washB: wash(second),
        frameAlpha,
        sheetAlpha: sheetAlphaFor(frameAlpha),
        grainOpacity: grainStrengthFor(seed.grain, dark),
        textLevels: 8,
        selectedLevels: 6,
        ink: inkTone(k.ink[0]),
        inkSecondary: inkTone(k.ink[1]),
        inkMuted: inkTone(k.ink[2]),
        accent,
        statusActive: { l: k.status[0], c: 0.16, h: 150 },
        statusWaiting: { l: k.status[1], c: 0.15, h: 75 },
        statusDanger: { l: k.status[2], c: 0.16, h: 25 },
        link: lead.c < GREY_CHROMA ? { l: accent.l, c: 0.14, h: LINK_HUE } : accent,
        extra: { l: k.extraL, c: 0.13, h: dots.length > 1 ? dots[dots.length - 1].h : lead.h + 180 },
        line: rgbToHex(oklchToRgb(k.ink[0], inkChroma, lead.h)),
        selectsWithAccent: false,
        hasAccent: true,
    });
}

const customCache = new WeakMap<ThemeSeed, Partial<Record<ResolvedMode, ResolvedTheme>>>();

/** `deriveCustomTheme` that returns the same object while the seed object is the same. */
export function resolveCustomTheme(seed: ThemeSeed, dark: boolean): ResolvedTheme {
    const mode = dark ? "dark" : "light";
    const entry = customCache.get(seed) ?? {};
    const theme = entry[mode] ?? deriveCustomTheme(seed, dark);
    entry[mode] = theme;
    customCache.set(seed, entry);
    return theme;
}

export function themeToCssVars(theme: ResolvedTheme): ThemeTokenMap {
    const { surfaces: s, charts } = theme;
    return {
        "--surface-0": s[0],
        "--surface-1": s[1],
        "--surface-2": s[2],
        "--surface-3": s[3],
        "--surface-4": s[4],
        "--surface-5": s[5],
        "--surface-6": s[6],
        "--surface-7": s[7],
        "--ink": theme.ink,
        "--ink-secondary": theme.inkSecondary,
        "--ink-muted": theme.inkMuted,
        "--border": theme.border,
        "--border-strong": theme.borderStrong,
        "--fill-hover": theme.fillHover,
        "--fill-active": theme.fillActive,
        "--fill-pressed": theme.fillPressed,
        "--primary-bg": theme.primaryBg,
        "--primary-fg": theme.primaryFg,
        "--focus-ring": theme.focusRing,
        "--focus-ring-solid": theme.focusRingSolid,
        "--backdrop": theme.backdrop,
        "--tooltip-bg": theme.tooltipBg,
        "--tooltip-fg": theme.tooltipFg,
        "--status-active": theme.statusActive,
        "--status-waiting": theme.statusWaiting,
        "--status-danger": theme.statusDanger,
        "--status-active-ink": theme.statusActiveInk,
        "--status-waiting-ink": theme.statusWaitingInk,
        "--status-danger-ink": theme.statusDangerInk,
        "--status-active-fg": theme.statusActiveFg,
        "--status-danger-fg": theme.statusDangerFg,
        "--link": theme.link,
        "--chart-1": charts[0],
        "--chart-2": charts[1],
        "--chart-3": charts[2],
        "--chart-4": charts[3],
        "--grain-opacity": theme.grainOpacity.toFixed(3),
        "--frame-alpha": theme.frameAlpha.toFixed(3),
        "--wash-a": theme.washA,
        "--wash-b": theme.washB,
    };
}
