import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolvePresetTheme, themeToCssVars } from '@/lib/theme/derive';
import { seedDefault } from '@/lib/theme/presets';
import {
  DEFAULT_PREFERENCES,
  MAX_CUSTOM_THEMES,
  THEME_CSS_CACHE_KEY,
  THEME_STORAGE_KEY,
  buildThemeBootstrapScript,
  loadThemePreferences,
  serializeThemePreferences,
} from '@/lib/theme/storage';
import {
  selectActiveResolvedTheme,
  selectActiveThemeId,
  selectResolvedMode,
  subscribeToStorage,
  useThemeStore,
} from '@/lib/theme/use-theme-store';
import type { ThemePreferences, ThemeSeed } from '@/lib/theme/types';

const initial = useThemeStore.getState();
const store = () => useThemeStore.getState();
const saved = () => loadThemePreferences(localStorage.getItem(THEME_STORAGE_KEY));
const mossLight: ThemeSeed = { ...seedDefault(), mode: 'light' };

function setSystemScheme(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('dark') === dark }));
}

beforeEach(() => {
  localStorage.clear();
  useThemeStore.setState(initial, true);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('loadThemePreferences', () => {
  it.each([null, '', '{', 'null', '5', '[]', '"dark"'])('falls back to the defaults for %s', (raw) => {
    expect(loadThemePreferences(raw)).toEqual(DEFAULT_PREFERENCES);
  });

  it('replaces fields it does not understand', () => {
    const raw = JSON.stringify({
      mode: 'sepia', preset: 'constructor', tintSurfaces: 'yes', density: 3, selectedCustomId: 'gone', customThemes: {},
    });
    expect(loadThemePreferences(raw)).toEqual(DEFAULT_PREFERENCES);
  });

  it('completes themes saved before grain, clear and harmony existed', () => {
    const raw = JSON.stringify({
      selectedCustomId: 'a',
      customThemes: [{ id: 'a', name: 'Dusk', seed: { mode: 'light', pts: [[0.2, 0.4]], count: 1, intensity: 0.8 } }, null],
    });
    const prefs = loadThemePreferences(raw);
    expect(prefs.selectedCustomId).toBe('a');
    expect(prefs.customThemes).toEqual([{
      id: 'a',
      name: 'Dusk',
      nameAuto: false,
      seed: { mode: 'light', pts: [[0.2, 0.4]], count: 1, intensity: 0.8, grain: 0.3, clear: 0.3, harmony: 'free', mirror: false },
    }]);
  });

  it('gives placeholder names an automatic one', () => {
    const raw = JSON.stringify({
      customThemes: [{ id: 'a', name: 'Theme 2', seed: seedDefault() }, { id: 'b', name: 'Dusk', seed: seedDefault() }],
    });
    const [first, second] = loadThemePreferences(raw).customThemes;
    expect(first).toMatchObject({ nameAuto: true, name: 'Moss' });
    expect(second).toMatchObject({ nameAuto: false, name: 'Dusk' });
  });

  it('keeps at most eight themes, each with its own id', () => {
    const customThemes = Array.from({ length: 12 }, () => ({ id: 'same', name: 'Dusk', seed: seedDefault() }));
    const prefs = loadThemePreferences(JSON.stringify({ customThemes }));
    expect(prefs.customThemes).toHaveLength(MAX_CUSTOM_THEMES);
    expect(new Set(prefs.customThemes.map((t) => t.id)).size).toBe(MAX_CUSTOM_THEMES);
  });

  it('round-trips', () => {
    store().upsertCustomTheme(-1, 'Dusk', mossLight, false);
    store().setDensity('compact');
    expect(loadThemePreferences(serializeThemePreferences(store().prefs))).toEqual(store().prefs);
  });
});

describe('preview', () => {
  it('shows a preset without saving it', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const before = selectActiveResolvedTheme(store());
    store().setPreview({ kind: 'preset', preset: 'nord' });
    expect(selectActiveResolvedTheme(store())).toBe(resolvePresetTheme('nord', true, true));
    expect(selectActiveThemeId(store())).toBe('nord');
    expect(store().prefs).toBe(initial.prefs);
    store().discardPreview();
    expect(selectActiveResolvedTheme(store())).toBe(before);
    expect(write).not.toHaveBeenCalled();
  });

  it('saves the previewed preset once', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    store().setPreview({ kind: 'preset', preset: 'nord' });
    expect(store().commitPreview()).toBe(true);
    expect(write.mock.calls.filter(([key]) => key === THEME_STORAGE_KEY)).toHaveLength(1);
    expect(store().preview).toBeNull();
    expect(saved().preset).toBe('nord');
  });

  it('has nothing to commit without a preview', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(store().commitPreview()).toBe(false);
    expect(write).not.toHaveBeenCalled();
  });

  it('selects a previewed saved theme, and saves unsaved colours as a new one', () => {
    store().upsertCustomTheme(-1, 'Dusk', mossLight, false);
    const [dusk] = store().prefs.customThemes;
    store().selectPreset('neutral');
    store().setPreview({ kind: 'custom', id: dusk.id, seed: dusk.seed });
    expect(selectResolvedMode(store())).toBe('light');
    store().commitPreview();
    expect(store().prefs.selectedCustomId).toBe(dusk.id);
    expect(store().prefs.customThemes).toEqual([dusk]);

    store().setPreview({ kind: 'custom', seed: seedDefault() });
    store().commitPreview();
    expect(store().prefs.customThemes.map((t) => t.name)).toEqual(['Dusk', 'Moss']);
    expect(store().prefs.selectedCustomId).toBe(store().prefs.customThemes[1].id);
  });

  it('does not bring back a previewed theme that was deleted elsewhere', () => {
    store().setPreview({ kind: 'custom', id: 'gone', seed: mossLight });
    expect(store().commitPreview()).toBe(false);
    expect(store()).toMatchObject({ preview: null, prefs: { customThemes: [] } });
  });

  it('returns a stable object for the same custom colours', () => {
    store().setPreview({ kind: 'custom', seed: mossLight });
    expect(selectActiveResolvedTheme(store())).toBe(selectActiveResolvedTheme({ ...store() }));
  });
});

describe('custom themes', () => {
  it('saves up to eight and then refuses', () => {
    for (let i = 0; i < MAX_CUSTOM_THEMES; i++) {
      expect(store().upsertCustomTheme(-1, `Dusk ${i}`, seedDefault(), false)).toBe(i);
    }
    const full = store().prefs;
    expect(store().upsertCustomTheme(-1, 'One more', seedDefault(), false)).toBe(-1);
    expect(store().prefs).toBe(full);
    expect(store().upsertCustomTheme(3, 'Renamed', seedDefault(), false)).toBe(3);
    expect(saved().customThemes).toHaveLength(MAX_CUSTOM_THEMES);
    expect(saved().customThemes[3].name).toBe('Renamed');
    expect(new Set(saved().customThemes.map((t) => t.id)).size).toBe(MAX_CUSTOM_THEMES);
  });

  it('keeps unsaved colours on screen when there is no room for them', () => {
    for (let i = 0; i < MAX_CUSTOM_THEMES; i++) store().upsertCustomTheme(-1, '', seedDefault(), true);
    store().setPreview({ kind: 'custom', seed: mossLight });
    expect(store().commitPreview()).toBe(false);
    expect(store().preview).not.toBeNull();
  });

  it('names a theme itself when the name is empty', () => {
    store().upsertCustomTheme(-1, '  ', seedDefault(), false);
    expect(store().prefs.customThemes[0]).toMatchObject({ name: 'Moss', nameAuto: true });
  });

  it('falls back to the preset when the selected theme is deleted', () => {
    store().selectPreset('nord');
    store().upsertCustomTheme(-1, 'Dusk', mossLight, false);
    expect(selectActiveThemeId(store())).toBe('custom');
    store().deleteCustomTheme(store().prefs.customThemes[0].id);
    expect(store().prefs).toMatchObject({ selectedCustomId: null, preset: 'nord', customThemes: [] });
    expect(selectActiveThemeId(store())).toBe('nord');
  });

  it('ignores a theme id that does not exist', () => {
    store().selectCustomTheme('gone');
    expect(store().prefs.selectedCustomId).toBeNull();
  });

  it('clears the custom theme when a preset is selected', () => {
    store().upsertCustomTheme(-1, 'Dusk', mossLight, false);
    store().selectPreset('gruvbox');
    expect(saved()).toMatchObject({ selectedCustomId: null, preset: 'gruvbox' });
  });
});

describe('mode', () => {
  it('follows the system in auto', () => {
    store().setMode('auto');
    store().setSystemDark(false);
    expect(selectResolvedMode(store())).toBe('light');
    store().setSystemDark(true);
    expect(selectResolvedMode(store())).toBe('dark');
  });

  it('comes from the custom theme while one is selected', () => {
    store().upsertCustomTheme(-1, 'Dusk', mossLight, false);
    expect(store().prefs.mode).toBe('dark');
    expect(selectResolvedMode(store())).toBe('light');
    store().setMode('auto');
    expect(saved().mode).toBe('auto');
    expect(saved().customThemes[0].seed.mode).toBe('auto');
  });

  it('toggles what is on screen, also while colours are being edited', () => {
    store().toggleMode();
    expect(selectResolvedMode(store())).toBe('light');
    expect(saved().mode).toBe('light');
    store().setPreview({ kind: 'custom', seed: seedDefault() });
    store().toggleMode();
    expect(selectResolvedMode(store())).toBe('light');
  });
});

describe('editor and palette', () => {
  it('drops the preview when either closes', () => {
    store().openPalette('themes');
    expect(store()).toMatchObject({ isPaletteOpen: true, paletteInitialPage: 'themes' });
    store().setPreview({ kind: 'preset', preset: 'nord' });
    store().closePalette();
    expect(store()).toMatchObject({ isPaletteOpen: false, preview: null });
    store().openEditor(-1);
    store().setPreview({ kind: 'custom', seed: mossLight });
    store().closeEditor();
    expect(store()).toMatchObject({ isEditorOpen: false, preview: null });
  });

  it('lets the editor take over from the palette and keeps its colours', () => {
    store().openPalette();
    store().openEditor(-1);
    expect(store().isPaletteOpen).toBe(false);
    store().setPreview({ kind: 'custom', seed: mossLight });
    store().openPalette();
    expect(store().isPaletteOpen).toBe(false);
    store().closePalette();
    expect(store().preview).not.toBeNull();
  });
});

describe('storage failures and other tabs', () => {
  it('still changes the theme when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    store().selectPreset('nord');
    expect(store().prefs.preset).toBe('nord');
    expect(() => store().hydrateFromStorage()).not.toThrow();
  });

  it('hydrates saved preferences and the system scheme', () => {
    setSystemScheme(false);
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'auto', preset: 'catppuccin' }));
    store().hydrateFromStorage();
    expect(selectActiveResolvedTheme(store())).toBe(resolvePresetTheme('catppuccin', false, true));
  });

  it('picks up changes from another tab until it is unsubscribed', () => {
    const stop = subscribeToStorage();
    const change = (preset: string, key: string | null) => {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ preset }));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    };
    change('nord', THEME_STORAGE_KEY);
    expect(store().prefs.preset).toBe('nord');
    change('gruvbox', 'something-else');
    expect(store().prefs.preset).toBe('nord');
    change('gruvbox', null);
    expect(store().prefs.preset).toBe('gruvbox');
    stop();
    change('neutral', THEME_STORAGE_KEY);
    expect(store().prefs.preset).toBe('gruvbox');
  });

  it('keeps editing the same theme when another tab removes one before it', () => {
    store().upsertCustomTheme(-1, 'Dusk', seedDefault(), false);
    store().upsertCustomTheme(-1, 'Dawn', seedDefault(), false);
    store().openEditor(1);
    const without = { ...store().prefs, customThemes: store().prefs.customThemes.slice(1) };
    localStorage.setItem(THEME_STORAGE_KEY, serializeThemePreferences(without));
    store().hydrateFromStorage();
    expect(store().editingThemeIndex).toBe(0);
    localStorage.setItem(THEME_STORAGE_KEY, serializeThemePreferences({ ...without, customThemes: [], selectedCustomId: null }));
    store().hydrateFromStorage();
    expect(store().editingThemeIndex).toBe(-1);
  });
});

describe('bootstrap script', () => {
  const root = document.documentElement;
  const script = buildThemeBootstrapScript();
  const run = () => new Function(script)();
  const shown = () => ({
    theme: root.getAttribute('data-theme'),
    mode: root.getAttribute('data-mode'),
    density: root.getAttribute('data-density'),
    scheme: root.style.colorScheme,
    s0: root.style.getPropertyValue('--surface-0'),
    s1: root.style.getPropertyValue('--surface-1'),
    ink: root.style.getPropertyValue('--ink'),
  });
  const look = (theme: string, mode: 'light' | 'dark', preset = theme, density = 'default') => {
    const t = resolvePresetTheme(preset as ThemePreferences['preset'], mode === 'dark', true);
    return { theme, mode, density, scheme: mode, s0: t.surfaces[0], s1: t.surfaces[1], ink: t.ink };
  };

  beforeEach(() => {
    root.removeAttribute('style');
    for (const name of ['data-theme', 'data-mode', 'data-density']) root.removeAttribute(name);
  });

  it('is small, deterministic and safe inside a script tag', () => {
    expect(() => new Function(script)).not.toThrow();
    expect(script.toLowerCase()).not.toContain('</script');
    expect(script.length).toBeLessThan(2500);
    expect(buildThemeBootstrapScript()).toBe(script);
  });

  it('shows the dark neutral default to a first visitor', () => {
    run();
    expect(shown()).toEqual(look('neutral', 'dark'));
  });

  it.each(['{', '5', 'null', '[]', '{"customThemes":[{}]}', '{"customThemes":[null],"selectedCustomId":"a"}', '{"preset":"constructor","mode":7}'])(
    'survives %s', (raw) => {
      localStorage.setItem(THEME_STORAGE_KEY, raw);
      localStorage.setItem(THEME_CSS_CACHE_KEY, raw);
      expect(run).not.toThrow();
      expect(shown()).toEqual(look('neutral', 'dark'));
    }
  );

  it('survives blocked storage and a missing matchMedia', () => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'auto', preset: 'nord' }));
    vi.stubGlobal('matchMedia', undefined);
    expect(run).not.toThrow();
    expect(shown()).toEqual(look('nord', 'dark'));
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(run).not.toThrow();
    expect(shown()).toEqual(look('neutral', 'dark'));
  });

  it('sets the key colours when only preferences were saved', () => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ mode: 'light', preset: 'catppuccin', density: 'compact' }));
    run();
    expect(shown()).toEqual(look('catppuccin', 'light', 'catppuccin', 'compact'));
    expect(root.style.getPropertyValue('--link')).toBe('');
  });

  it('uses neutral surfaces when tint is off', () => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ preset: 'nord', tintSurfaces: false }));
    run();
    expect(shown()).toEqual(look('nord', 'dark', 'neutral'));
  });

  it.each([true, false])('applies every variable of a saved theme in auto, system dark=%s', (dark) => {
    setSystemScheme(dark);
    store().selectPreset('rose-pine');
    store().setMode('auto');
    run();
    const vars = themeToCssVars(resolvePresetTheme('rose-pine', dark, true));
    for (const [name, value] of Object.entries(vars)) expect(root.style.getPropertyValue(name)).toBe(value);
    expect(root.getAttribute('data-mode')).toBe(dark ? 'dark' : 'light');
  });

  it('matches the store for a saved custom theme', () => {
    store().upsertCustomTheme(-1, 'Dusk', mossLight, false);
    run();
    const vars = themeToCssVars(selectActiveResolvedTheme(store()));
    for (const [name, value] of Object.entries(vars)) expect(root.style.getPropertyValue(name)).toBe(value);
    expect(shown()).toMatchObject({ theme: 'custom', mode: 'light', scheme: 'light' });
  });

  it('ignores a cache made from other preferences', () => {
    store().selectPreset('nord');
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ preset: 'gruvbox' }));
    run();
    expect(shown()).toEqual(look('gruvbox', 'dark'));
    expect(root.style.getPropertyValue('--link')).toBe('');
  });

  it('is complete on the next load after hydration refreshed the cache', () => {
    const raw = JSON.stringify({ preset: 'gruvbox' });
    localStorage.setItem(THEME_STORAGE_KEY, raw);
    store().hydrateFromStorage();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(raw);
    run();
    expect(root.style.getPropertyValue('--link')).toBe(resolvePresetTheme('gruvbox', true, true).link);
  });
});
