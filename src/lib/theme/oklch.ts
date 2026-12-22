/** sRGB channels are 0..255, lightness 0..1, hue in degrees. */
export type Rgb = [number, number, number];

const GAMUT_STEPS = 10;
const FIT_STEPS = 14;
const GAMUT_EPS = 1e-4;

function clamp(v: number, lo: number, hi: number): number {
    return v < lo ? lo : v > hi ? hi : v;
}

export function hexToRgb(hex: string): Rgb {
    const h = hex.replace("#", "");
    const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: Rgb): string {
    const n = rgb.reduce((acc, v) => acc * 256 + Math.round(clamp(v, 0, 255)), 0);
    return `#${n.toString(16).padStart(6, "0").toUpperCase()}`;
}

function toLinear(v: number): number {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function fromLinear(v: number): number {
    const s = clamp(v, 0, 1);
    return 255 * (s <= 0.0031308 ? s * 12.92 : 1.055 * Math.pow(s, 1 / 2.4) - 0.055);
}

// Matrices published by Björn Ottosson: https://bottosson.github.io/posts/oklab/
export function oklabFromRgb(rgb: Rgb): [number, number, number] {
    const r = toLinear(rgb[0]);
    const g = toLinear(rgb[1]);
    const b = toLinear(rgb[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

function oklabToLinear(L: number, a: number, b: number): Rgb {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
}

function inGamut(rgb: Rgb): boolean {
    return rgb.every((v) => v >= -GAMUT_EPS && v <= 1 + GAMUT_EPS);
}

function clipChroma(l: number, c: number, cos: number, sin: number): number {
    if (inGamut(oklabToLinear(l, c * cos, c * sin))) return c;
    let lo = 0;
    let hi = c;
    for (let i = 0; i < GAMUT_STEPS; i++) {
        const mid = (lo + hi) / 2;
        if (inGamut(oklabToLinear(l, mid * cos, mid * sin))) lo = mid;
        else hi = mid;
    }
    return lo;
}

/** Colours outside sRGB keep their lightness and hue and lose chroma. */
export function oklchToRgb(l: number, c: number, hDeg: number): Rgb {
    const L = clamp(l, 0, 1);
    const rad = (hDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const chroma = clipChroma(L, Math.max(0, c), cos, sin);
    const [r, g, b] = oklabToLinear(L, chroma * cos, chroma * sin);
    return [fromLinear(r), fromLinear(g), fromLinear(b)];
}

/** The most chroma sRGB can show at this lightness and hue. */
export function maxChroma(l: number, hDeg: number): number {
    const rad = (hDeg * Math.PI) / 180;
    return clipChroma(l, 0.4, Math.cos(rad), Math.sin(rad));
}

export function colorHueChroma(hex: string): { l: number; c: number; h: number } {
    const [l, a, b] = oklabFromRgb(hexToRgb(hex));
    const h = (Math.atan2(b, a) * 180) / Math.PI;
    return { l, c: Math.hypot(a, b), h: h < 0 ? h + 360 : h };
}

/** WCAG 2 relative luminance. */
export function relativeLuminance(rgb: Rgb): number {
    return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
}

export function luminanceOf(hex: string): number {
    return relativeLuminance(hexToRgb(hex));
}

export function contrastRatio(a: string, b: string): number {
    const la = luminanceOf(a);
    const lb = luminanceOf(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** What the browser shows when `overHex` is painted at `alpha` on `baseHex`. */
export function colorOver(overHex: string, alpha: number, baseHex: string): string {
    const over = hexToRgb(overHex);
    const base = hexToRgb(baseHex);
    return rgbToHex([
        over[0] * alpha + base[0] * (1 - alpha),
        over[1] * alpha + base[1] * (1 - alpha),
        over[2] * alpha + base[2] * (1 - alpha),
    ]);
}

/** The background that is hardest to read on, as a luminance. */
export function hardestLuminance(backgrounds: readonly string[], lighter: boolean): number {
    const values = backgrounds.map(luminanceOf);
    return lighter ? Math.max(...values) : Math.min(...values);
}

export function clearsFloor(hex: string, background: number, minRatio: number, lighter: boolean): boolean {
    const lum = luminanceOf(hex) + 0.05;
    const bg = background + 0.05;
    return (lighter ? lum / bg : bg / lum) >= minRatio;
}

/** `contrastFit` against one background luminance, for callers that fit many colours to the same set. */
export function fitToLuminance(
    l0: number, c: number, hDeg: number, background: number, minRatio: number, lighter: boolean
): { hex: string; l: number } {
    const first = rgbToHex(oklchToRgb(l0, c, hDeg));
    if (clearsFloor(first, background, minRatio, lighter)) return { hex: first, l: l0 };
    let miss = l0;
    let best = lighter ? 1 : 0;
    let hex = lighter ? "#FFFFFF" : "#000000";
    for (let i = 0; i < FIT_STEPS; i++) {
        const mid = (miss + best) / 2;
        const candidate = rgbToHex(oklchToRgb(mid, c, hDeg));
        if (clearsFloor(candidate, background, minRatio, lighter)) {
            best = mid;
            hex = candidate;
        } else {
            miss = mid;
        }
    }
    return { hex, l: best };
}

/**
 * Moves lightness from `l0` (up when `lighter`, else down) just far enough to
 * reach `minRatio` on every background. Returns white or black when nothing can.
 */
export function contrastFit(
    l0: number, c: number, hDeg: number, backgrounds: string[], minRatio: number, lighter: boolean
): { hex: string; l: number } {
    return fitToLuminance(l0, c, hDeg, hardestLuminance(backgrounds, lighter), minRatio, lighter);
}
