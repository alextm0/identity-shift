import { THEME_CANVAS_CMAX, wrapTurn } from "./harmony";
import { colorHueChroma } from "./oklch";
import type {
    PresetPalette, ThemeHarmony, ThemeMode, ThemePoint, ThemePresetId, ThemeSeed, ThemeSurfaces,
} from "./types";

type CommunitySurfaces = readonly [s0: string, s1: string, s2: string, s3: string, s5: string];

const DANGER = { dark: "#F87171", light: "#DC2626" };

/** Community palettes define five surfaces; levels 4, 6 and 7 reuse level 3. */
function community(
    [s0, s1, s2, s3, s5]: CommunitySurfaces,
    [ink, inkSecondary, inkMuted]: readonly [string, string, string],
    [accent, statusActive, statusWaiting]: readonly [string, string, string],
    statusDanger: string
): PresetPalette {
    return {
        surfaces: [s0, s1, s2, s3, s3, s5, s3, s3],
        ink, inkSecondary, inkMuted, accent, statusActive, statusWaiting, statusDanger,
        link: accent,
        line: ink,
        tooltipBg: s3,
        tooltipFg: ink,
    };
}

/**
 * The palettes as designed. `resolvePresetTheme` may shift a lightness where a
 * value misses its contrast floor.
 */
export const THEME_PRESETS: Record<
    ThemePresetId, { id: ThemePresetId; name: string; dark: PresetPalette; light: PresetPalette }
> = {
    dusk: {
        id: "dusk",
        name: "Dusk",
        dark: community(
            ["#0F0B1E", "#151029", "#1F1938", "#292247", "#1B1532"],
            ["#F4F2FD", "#C3BDE2", "#9D96C2"], ["#A78BFA", "#4ADE80", "#FBBF24"], DANGER.dark
        ),
        light: community(
            ["#E8E4F8", "#FBFAFF", "#F3F0FD", "#FFFFFF", "#FFFFFF"],
            ["#1C1637", "#494268", "#635C84"], ["#6D3BE0", "#15803D", "#B45309"], DANGER.light
        ),
    },
    neutral: {
        id: "neutral",
        name: "Neutral",
        dark: {
            surfaces: ["#0F0F10", "#161617", "#1E1E20", "#252528", "#2C2C30", "#1B1B1D", "#343438", "#404045"],
            ink: "#F5F5F7", inkSecondary: "#BDBDC2", inkMuted: "#8E8E93",
            accent: "#F5F5F7", statusActive: "#4ADE80", statusWaiting: "#FBBF24", statusDanger: DANGER.dark,
            link: "#75B8FC", line: "#FFFFFF", tooltipBg: "#2A2A2E", tooltipFg: "#F5F5F7",
        },
        light: {
            surfaces: ["#F2F2F4", "#FFFFFF", "#F7F7F9", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF"],
            ink: "#111111", inkSecondary: "#48484D", inkMuted: "#63636A",
            accent: "#171717", statusActive: "#15803D", statusWaiting: "#B45309", statusDanger: DANGER.light,
            link: "#1F70DB", line: "#000000", tooltipBg: "#171717", tooltipFg: "#FAFAFA",
        },
    },
    "rose-pine": {
        id: "rose-pine",
        name: "Rosé Pine",
        dark: community(
            ["#13111D", "#191724", "#211F30", "#28253A", "#1E1C2C"],
            ["#E6E4F7", "#B6B2CE", "#8E89A8"], ["#EBBCBA", "#9CCFD8", "#F6C177"], DANGER.dark
        ),
        light: community(
            ["#EFE6DE", "#FAF4ED", "#FFFAF3", "#FFFAF3", "#FAF4ED"],
            ["#454063", "#5B5678", "#696484"], ["#B4637A", "#286983", "#EA9D34"], DANGER.light
        ),
    },
    catppuccin: {
        id: "catppuccin",
        name: "Catppuccin",
        dark: community(
            ["#13131E", "#1A1B29", "#242537", "#2D2E42", "#202132"],
            ["#D6DEF8", "#AEB6D4", "#8A90AA"], ["#B4BEFE", "#A6E3A1", "#F9E2AF"], DANGER.dark
        ),
        light: community(
            ["#E4E7EE", "#EFF1F5", "#F8F9FB", "#FFFFFF", "#F6F7FA"],
            ["#3A3D54", "#51546C", "#61657C"], ["#7287FD", "#40A02B", "#DF8E1D"], DANGER.light
        ),
    },
    "tokyo-night": {
        id: "tokyo-night",
        name: "Tokyo Night",
        dark: community(
            ["#12131A", "#181A25", "#212436", "#282D42", "#1D2030"],
            ["#CBD5FA", "#A4AFD8", "#818CB6"], ["#7AA2F7", "#9ECE6A", "#E0AF68"], DANGER.dark
        ),
        light: community(
            ["#D8DADF", "#E6E7EC", "#F0F1F6", "#F7F8FC", "#EFEFF4"],
            ["#292F47", "#424761", "#565C76"], ["#2E7DE9", "#587539", "#8C6C3E"], DANGER.light
        ),
    },
    nord: {
        id: "nord",
        name: "Nord",
        dark: community(
            ["#1C2028", "#242934", "#2E3543", "#374050", "#292F3C"],
            ["#EFF2F7", "#C4CDE0", "#96A3BC"], ["#88C0D0", "#A3BE8C", "#EBCB8B"], DANGER.dark
        ),
        light: community(
            ["#E3E7EF", "#ECEFF4", "#F6F8FA", "#FFFFFF", "#F3F6FA"],
            ["#242A35", "#3F485A", "#56627A"], ["#5E81AC", "#739360", "#C9973E"], DANGER.light
        ),
    },
    gruvbox: {
        id: "gruvbox",
        name: "Gruvbox",
        dark: community(
            ["#17191A", "#202020", "#2A2827", "#34312F", "#252322"],
            ["#EFE1BD", "#C7B89C", "#9F907E"], ["#D79921", "#B8BB26", "#FABD2F"], DANGER.dark
        ),
        light: community(
            ["#E8D8B0", "#FBF1C7", "#FBF6DC", "#FDF9E8", "#F6ECC9"],
            ["#302C2A", "#504740", "#645A50"], ["#B57614", "#79740E", "#D79921"], DANGER.light
        ),
    },
};

/** Display order. `seedFromPreset` indexes into it. */
export const THEME_PRESET_IDS: readonly ThemePresetId[] = [
    "dusk", "neutral", "rose-pine", "catppuccin", "tokyo-night", "nord", "gruvbox",
];

/** Colours a new custom theme starts from. */
export function seedDefault(): ThemeSeed {
    return {
        mode: "dark", pts: [[5 / 12, 0.5]], count: 1,
        intensity: 0.55, grain: 0.3, clear: 0.3, harmony: "free", mirror: false,
    };
}

function pointFor(hex: string, chromaScale: number): ThemePoint {
    const { c, h } = colorHueChroma(hex);
    return [h / 360, 1 - Math.min(1, (c * chromaScale) / THEME_CANVAS_CMAX)];
}

/** Surfaces carry very little chroma, so their hue is amplified to be a usable dot. */
const SURFACE_CHROMA_SCALE = 4;

function seedForPalette(palette: PresetPalette, surfaces: ThemeSurfaces, mode: ThemeMode): ThemeSeed {
    const pts = [pointFor(palette.accent, 1), pointFor(surfaces[2], SURFACE_CHROMA_SCALE)];
    return { ...seedDefault(), mode, pts, count: pts.length };
}

export const THEME_PRESET_SEEDS = Object.fromEntries(
    THEME_PRESET_IDS.map((id) => {
        const { dark, light } = THEME_PRESETS[id];
        // Light surfaces are close to white, so the dark ones say which hue the palette leans to.
        return [id, {
            dark: seedForPalette(dark, dark.surfaces, "dark"),
            light: seedForPalette(light, dark.surfaces, "light"),
        }];
    })
) as Record<ThemePresetId, { dark: ThemeSeed; light: ThemeSeed }>;

/** A custom theme that starts close to preset number `index`. */
export function seedFromPreset(index: number, mode: ThemeMode): ThemeSeed {
    const id = THEME_PRESET_IDS[index];
    if (!id) return { ...seedDefault(), mode };
    return { ...THEME_PRESET_SEEDS[id][mode === "light" ? "light" : "dark"], mode };
}

const MODES: readonly ThemeMode[] = ["auto", "light", "dark"];
const HARMONIES: readonly ThemeHarmony[] = ["free", "analogous", "complementary", "split", "triadic"];

function finite(value: unknown, fallback: number): number {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function unit(value: unknown, fallback: number): number {
    return Math.min(1, Math.max(0, finite(value, fallback)));
}

/** Makes any stored value a usable seed: missing fields get defaults, numbers are clamped, hue wraps. */
export function sanitizeSeed(seed: ThemeSeed): ThemeSeed {
    const base = seedDefault();
    const raw: Partial<Record<keyof ThemeSeed, unknown>> = seed && typeof seed === "object" ? seed : {};
    const points = Array.isArray(raw.pts) && raw.pts.length > 0 ? raw.pts : base.pts;
    const wanted = Math.round(finite(raw.count, points.length));
    const count = Math.min(3, points.length, Math.max(1, wanted));
    const pts = points.slice(0, count).map((point): ThemePoint => {
        const [px, py] = Array.isArray(point) ? point : [];
        const x = finite(px, base.pts[0][0]);
        return [x >= 0 && x <= 1 ? x : wrapTurn(x), unit(py, base.pts[0][1])];
    });
    return {
        mode: MODES.find((m) => m === raw.mode) ?? base.mode,
        pts,
        count,
        intensity: unit(raw.intensity, base.intensity),
        grain: unit(raw.grain, base.grain),
        clear: unit(raw.clear, base.clear),
        harmony: HARMONIES.find((h) => h === raw.harmony) ?? base.harmony,
        mirror: raw.mirror === true,
    };
}
