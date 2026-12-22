export type ThemeMode = "auto" | "light" | "dark";
export type ResolvedMode = "light" | "dark";
export type ThemePresetId = "neutral" | "rose-pine" | "catppuccin" | "tokyo-night" | "nord" | "gruvbox";
export type ThemeHarmony = "free" | "analogous" | "complementary" | "split" | "triadic";
export type DensityTier = "default" | "compact";
export type PalettePage = "root" | "settings" | "themes";

/** A dot on the editor canvas: `[x, y]`, x = hue in turns (0..1), y = 0 vivid .. 1 grey. */
export type ThemePoint = readonly [number, number];

export interface ThemeSeed {
    readonly mode: ThemeMode;
    /** One to three dots, lead first. Only the first `count` are used. */
    readonly pts: readonly ThemePoint[];
    readonly count: number;
    /** 0..1: how much of the hue reaches surfaces and ink. */
    readonly intensity: number;
    /** 0..1 */
    readonly grain: number;
    /** 0..1: how much of the wash shows through the frame. */
    readonly clear: number;
    readonly harmony: ThemeHarmony;
    /** Swaps the sides of the second and third dot. */
    readonly mirror: boolean;
}

export interface CustomTheme {
    readonly id: string;
    readonly name: string;
    /** The name follows the colours until the person types one. */
    readonly nameAuto: boolean;
    readonly seed: ThemeSeed;
}

export interface ThemePreferences {
    readonly mode: ThemeMode;
    readonly preset: ThemePresetId;
    readonly tintSurfaces: boolean;
    readonly density: DensityTier;
    /** Wins over `preset` while it is set. */
    readonly selectedCustomId: string | null;
    readonly customThemes: readonly CustomTheme[];
}

/**
 * A theme that is shown but not saved. Give a custom preview the `id` of the
 * saved theme it shows; leave `id` out for colours still being edited.
 */
export type ThemePreview =
    | { readonly kind: "preset"; readonly preset: ThemePresetId }
    | { readonly kind: "custom"; readonly seed: ThemeSeed; readonly id?: string };

export type ThemeSurfaces = readonly [string, string, string, string, string, string, string, string];

export interface PresetPalette {
    readonly surfaces: ThemeSurfaces;
    readonly ink: string;
    readonly inkSecondary: string;
    readonly inkMuted: string;
    readonly accent: string;
    readonly statusActive: string;
    readonly statusWaiting: string;
    readonly statusDanger: string;
    readonly link: string;
    /** Base of borders and fills, painted at low alpha. */
    readonly line: string;
    readonly tooltipBg: string;
    readonly tooltipFg: string;
}

/** Colours are `#RRGGBB`, except those marked translucent, which are `rgba(…)`. */
export interface ResolvedTheme {
    readonly mode: ResolvedMode;
    readonly surfaces: ThemeSurfaces;
    readonly ink: string;
    readonly inkSecondary: string;
    readonly inkMuted: string;
    /** translucent */
    readonly border: string;
    /** translucent */
    readonly borderStrong: string;
    /** translucent */
    readonly fillHover: string;
    /** translucent */
    readonly fillActive: string;
    /** translucent */
    readonly fillPressed: string;
    readonly primaryBg: string;
    readonly primaryFg: string;
    /** translucent */
    readonly focusRing: string;
    readonly focusRingSolid: string;
    /** translucent */
    readonly backdrop: string;
    readonly tooltipBg: string;
    readonly tooltipFg: string;
    readonly statusActive: string;
    readonly statusWaiting: string;
    readonly statusDanger: string;
    readonly statusActiveInk: string;
    readonly statusWaitingInk: string;
    readonly statusDangerInk: string;
    readonly statusActiveFg: string;
    readonly statusDangerFg: string;
    readonly link: string;
    readonly charts: readonly [string, string, string, string];
    readonly grainOpacity: number;
    readonly frameAlpha: number;
    readonly sheetAlpha: number;
    readonly washA: string;
    readonly washB: string;
}

export type ThemeToken =
    | `--surface-${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`
    | "--ink"
    | "--ink-secondary"
    | "--ink-muted"
    | "--border"
    | "--border-strong"
    | "--fill-hover"
    | "--fill-active"
    | "--fill-pressed"
    | "--primary-bg"
    | "--primary-fg"
    | "--focus-ring"
    | "--focus-ring-solid"
    | "--backdrop"
    | "--tooltip-bg"
    | "--tooltip-fg"
    | "--status-active"
    | "--status-waiting"
    | "--status-danger"
    | "--status-active-ink"
    | "--status-waiting-ink"
    | "--status-danger-ink"
    | "--status-active-fg"
    | "--status-danger-fg"
    | "--link"
    | `--chart-${1 | 2 | 3 | 4}`
    | "--grain-opacity"
    | "--frame-alpha"
    | "--wash-a"
    | "--wash-b";

export type ThemeTokenMap = Record<ThemeToken, string>;

export interface ThemeState {
    prefs: ThemePreferences;
    systemDark: boolean;
    preview: ThemePreview | null;
    isEditorOpen: boolean;
    /** Index into `prefs.customThemes`, or -1 for a new theme. */
    editingThemeIndex: number;
    isPaletteOpen: boolean;
    paletteInitialPage: PalettePage;
}

export interface ThemeActions {
    /** Reads saved preferences and the system colour scheme. Call once after mount. */
    hydrateFromStorage: () => void;
    setSystemDark: (dark: boolean) => void;
    setMode: (mode: ThemeMode) => void;
    toggleMode: () => void;
    selectPreset: (id: ThemePresetId) => void;
    selectCustomTheme: (id: string) => void;
    setTintSurfaces: (on: boolean) => void;
    setDensity: (tier: DensityTier) => void;
    /** Saves and selects a theme. Returns its index, or -1 when all slots are taken. */
    upsertCustomTheme: (index: number, name: string, seed: ThemeSeed, nameAuto: boolean) => number;
    deleteCustomTheme: (id: string) => void;
    setPreview: (preview: ThemePreview | null) => void;
    /** Saves what the preview shows. Returns false when it could not be saved. */
    commitPreview: () => boolean;
    discardPreview: () => void;
    /** Closes the palette. Pass -1 for a new theme. */
    openEditor: (index: number) => void;
    /** Drops the preview. */
    closeEditor: () => void;
    /** Does nothing while the theme editor is open, so unsaved colours are not lost. */
    openPalette: (page?: PalettePage) => void;
    /** Drops the preview, unless the theme editor owns it. */
    closePalette: () => void;
}

export type ThemeStore = ThemeState & ThemeActions;
