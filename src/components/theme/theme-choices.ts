import { resolveCustomTheme, resolvePresetTheme } from '@/lib/theme/derive';
import { THEME_PRESETS, THEME_PRESET_IDS } from '@/lib/theme/presets';
import { selectResolvedMode } from '@/lib/theme/use-theme-store';
import type { ResolvedTheme, ThemePreferences, ThemePreview } from '@/lib/theme/types';

export interface ThemeChoice {
    id: string;
    name: string;
    /** How the store shows this theme without saving it. */
    preview: ThemePreview;
    /** Its colours as they would look now. */
    theme: ResolvedTheme;
    /** It is the saved theme. */
    selected: boolean;
}

export function presetChoices(prefs: ThemePreferences, systemDark: boolean): ThemeChoice[] {
    const dark = selectResolvedMode({ prefs: { ...prefs, selectedCustomId: null }, systemDark, preview: null }) === 'dark';
    return THEME_PRESET_IDS.map((id) => ({
        id,
        name: THEME_PRESETS[id].name,
        preview: { kind: 'preset', preset: id },
        theme: resolvePresetTheme(id, dark, prefs.tintSurfaces),
        selected: prefs.selectedCustomId === null && prefs.preset === id,
    }));
}

/** Each saved theme keeps its own light or dark. */
export function customChoices(prefs: ThemePreferences, systemDark: boolean): ThemeChoice[] {
    return prefs.customThemes.map(({ id, name, seed }) => ({
        id,
        name,
        preview: { kind: 'custom', seed, id },
        theme: resolveCustomTheme(seed, seed.mode === 'auto' ? systemDark : seed.mode === 'dark'),
        selected: prefs.selectedCustomId === id,
    }));
}
