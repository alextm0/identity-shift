import { create } from "zustand";
import { resolveCustomTheme, resolvePresetTheme } from "./derive";
import {
    DEFAULT_PREFERENCES, MAX_CUSTOM_THEMES, THEME_CSS_CACHE_KEY, THEME_STORAGE_KEY, buildThemeCssCache,
    loadThemePreferences, makeCustomTheme, nextThemeId, selectedCustomTheme, serializeThemePreferences,
} from "./storage";
import type {
    ResolvedMode, ResolvedTheme, ThemeMode, ThemePreferences, ThemePresetId, ThemeSeed, ThemeState, ThemeStore,
} from "./types";

type Shown = Pick<ThemeState, "prefs" | "systemDark" | "preview">;

function save(prefs: ThemePreferences) {
    if (typeof window === "undefined") return;
    try {
        const raw = serializeThemePreferences(prefs);
        window.localStorage.setItem(THEME_STORAGE_KEY, raw);
        window.localStorage.setItem(THEME_CSS_CACHE_KEY, buildThemeCssCache(prefs, raw));
    } catch {
        // Blocked or full storage: the choice still holds until the page closes.
    }
}

function readStorage(): ThemePreferences | null {
    try {
        const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
        const prefs = loadThemePreferences(raw);
        if (raw) refreshCssCache(prefs, raw);
        return prefs;
    } catch {
        return null;
    }
}

function refreshCssCache(prefs: ThemePreferences, raw: string) {
    try {
        const css = buildThemeCssCache(prefs, raw);
        if (window.localStorage.getItem(THEME_CSS_CACHE_KEY) !== css) window.localStorage.setItem(THEME_CSS_CACHE_KEY, css);
    } catch {
        // Full storage: the theme is still readable, it only takes a moment longer to show.
    }
}

function shownSeed({ prefs, preview }: Shown): ThemeSeed | null {
    if (preview) return preview.kind === "custom" ? preview.seed : null;
    return selectedCustomTheme(prefs)?.seed ?? null;
}

/** Light or dark as it is on screen, preview included. */
export function selectResolvedMode(state: Shown): ResolvedMode {
    const mode = shownSeed(state)?.mode ?? state.prefs.mode;
    if (mode === "auto") return state.systemDark ? "dark" : "light";
    return mode;
}

/** The theme on screen, preview included. The object only changes when the theme does. */
export function selectActiveResolvedTheme(state: Shown): ResolvedTheme {
    const dark = selectResolvedMode(state) === "dark";
    const seed = shownSeed(state);
    if (seed) return resolveCustomTheme(seed, dark);
    const preset = state.preview?.kind === "preset" ? state.preview.preset : state.prefs.preset;
    return resolvePresetTheme(preset, dark, state.prefs.tintSurfaces);
}

/** Value for `data-theme`, preview included. */
export function selectActiveThemeId(state: Shown): ThemePresetId | "custom" {
    if (shownSeed(state)) return "custom";
    return state.preview?.kind === "preset" ? state.preview.preset : state.prefs.preset;
}

/** Follows the edited theme when the list around it changes. */
function editingIndexAfter(state: ThemeState, prefs: ThemePreferences): number {
    const id = state.prefs.customThemes[state.editingThemeIndex]?.id;
    return id === undefined ? -1 : prefs.customThemes.findIndex((t) => t.id === id);
}

export const useThemeStore = create<ThemeStore>((set, get) => {
    const update = (change: Partial<ThemePreferences>, state: Partial<ThemeState> = {}) => {
        const prefs = { ...get().prefs, ...change };
        set({ ...state, prefs });
        save(prefs);
    };

    return {
        prefs: DEFAULT_PREFERENCES,
        systemDark: true,
        preview: null,
        isEditorOpen: false,
        editingThemeIndex: -1,
        isPaletteOpen: false,
        paletteInitialPage: "root",

        hydrateFromStorage: () => {
            if (typeof window === "undefined") return;
            const prefs = readStorage();
            if (prefs) set((state) => ({ prefs, editingThemeIndex: editingIndexAfter(state, prefs) }));
            if (window.matchMedia) {
                set({ systemDark: window.matchMedia("(prefers-color-scheme: dark)").matches });
            }
        },

        setSystemDark: (dark) => set({ systemDark: dark }),

        setMode: (mode: ThemeMode) => {
            const { prefs, preview, isEditorOpen } = get();
            if (isEditorOpen && preview?.kind === "custom") {
                // Saved with the rest of the edit, or dropped with it.
                set({ preview: { ...preview, seed: { ...preview.seed, mode } } });
                return;
            }
            update(
                {
                    mode,
                    customThemes: prefs.customThemes.map((t) =>
                        t.id === prefs.selectedCustomId
                            ? makeCustomTheme(t.id, t.name, { ...t.seed, mode }, t.nameAuto)
                            : t
                    ),
                },
                preview?.kind === "custom" ? { preview: { ...preview, seed: { ...preview.seed, mode } } } : {}
            );
        },

        toggleMode: () => get().setMode(selectResolvedMode(get()) === "dark" ? "light" : "dark"),

        selectPreset: (id) => update({ preset: id, selectedCustomId: null }, { preview: null }),

        selectCustomTheme: (id) => {
            if (!get().prefs.customThemes.some((t) => t.id === id)) return;
            update({ selectedCustomId: id }, { preview: null });
        },

        setTintSurfaces: (on) => update({ tintSurfaces: on }),
        setDensity: (tier) => update({ density: tier }),

        upsertCustomTheme: (index, name, seed, nameAuto) => {
            const themes = get().prefs.customThemes;
            const existing = themes[index];
            if (!existing && themes.length >= MAX_CUSTOM_THEMES) return -1;
            const theme = makeCustomTheme(existing?.id ?? nextThemeId(themes), name, seed, nameAuto);
            update(
                {
                    customThemes: existing ? themes.map((t) => (t === existing ? theme : t)) : [...themes, theme],
                    selectedCustomId: theme.id,
                },
                { preview: null }
            );
            return existing ? index : themes.length;
        },

        deleteCustomTheme: (id) => {
            const state = get();
            const { customThemes, selectedCustomId } = state.prefs;
            const prefs = {
                ...state.prefs,
                customThemes: customThemes.filter((t) => t.id !== id),
                selectedCustomId: selectedCustomId === id ? null : selectedCustomId,
            };
            const isShown = state.preview?.kind === "custom"
                && (state.preview.id ?? customThemes[state.editingThemeIndex]?.id) === id;
            update(prefs, {
                editingThemeIndex: editingIndexAfter(state, prefs),
                preview: isShown ? null : state.preview,
            });
        },

        setPreview: (preview) => set({ preview }),

        commitPreview: () => {
            const { preview, prefs, editingThemeIndex, selectPreset, upsertCustomTheme } = get();
            if (!preview) return false;
            if (preview.kind === "preset") {
                selectPreset(preview.preset);
                return true;
            }
            const index = preview.id === undefined
                ? editingThemeIndex
                : prefs.customThemes.findIndex((t) => t.id === preview.id);
            const existing = prefs.customThemes[index];
            if (preview.id !== undefined && !existing) {
                set({ preview: null });
                return false;
            }
            return upsertCustomTheme(index, existing?.name ?? "", preview.seed, existing?.nameAuto ?? true) !== -1;
        },

        discardPreview: () => set({ preview: null }),

        openEditor: (index) =>
            set({ isEditorOpen: true, editingThemeIndex: index, isPaletteOpen: false, preview: null }),
        closeEditor: () => set({ isEditorOpen: false, editingThemeIndex: -1, preview: null }),

        openPalette: (page = "root") => {
            if (!get().isEditorOpen) set({ isPaletteOpen: true, paletteInitialPage: page });
        },
        closePalette: () =>
            set((state) => ({ isPaletteOpen: false, preview: state.isEditorOpen ? state.preview : null })),
    };
});

/** Follows theme changes made in other tabs. Returns the unsubscribe function. */
export function subscribeToStorage(): () => void {
    if (typeof window === "undefined") return () => {};
    const onStorage = (event: StorageEvent) => {
        // A null key means the whole storage was cleared.
        if (event.key === THEME_STORAGE_KEY || event.key === null) useThemeStore.getState().hydrateFromStorage();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
}
