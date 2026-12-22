import { resolveCustomTheme, resolvePresetTheme, themeToCssVars } from "./derive";
import { autoThemeName, isPlaceholderThemeName } from "./harmony";
import { THEME_PRESET_IDS, sanitizeSeed } from "./presets";
import type { CustomTheme, ResolvedMode, ThemeMode, ThemePreferences, ThemeSeed, ThemeTokenMap } from "./types";

export const THEME_STORAGE_KEY = "identity-shift.theme.v1";
export const THEME_CSS_CACHE_KEY = "identity-shift.theme.css.v1";
export const MAX_CUSTOM_THEMES = 8;
const MAX_NAME_LENGTH = 40;

export const DEFAULT_PREFERENCES: ThemePreferences = {
    mode: "dark",
    preset: "dusk",
    tintSurfaces: true,
    density: "default",
    selectedCustomId: null,
    customThemes: [],
};

/** An empty or numbered name becomes automatic, and automatic names follow the colours. */
export function makeCustomTheme(id: string, name: string, seed: ThemeSeed, nameAuto: boolean): CustomTheme {
    const clean = sanitizeSeed(seed);
    const typed = name.trim().slice(0, MAX_NAME_LENGTH);
    const auto = nameAuto || isPlaceholderThemeName(typed);
    return { id, name: auto ? autoThemeName(clean) : typed, nameAuto: auto, seed: clean };
}

export function nextThemeId(themes: readonly CustomTheme[]): string {
    let n = 1;
    while (themes.some((t) => t.id === `custom-${n}`)) n++;
    return `custom-${n}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parse(raw: string | null): Record<string, unknown> {
    if (!raw) return {};
    try {
        const value: unknown = JSON.parse(raw);
        return isRecord(value) ? value : {};
    } catch {
        return {};
    }
}

function loadCustomThemes(value: unknown): CustomTheme[] {
    const themes: CustomTheme[] = [];
    if (!Array.isArray(value)) return themes;
    for (const item of value) {
        if (themes.length === MAX_CUSTOM_THEMES) break;
        if (!isRecord(item)) continue;
        const { id, name } = item;
        const unique = typeof id === "string" && id !== "" && !themes.some((t) => t.id === id);
        themes.push(makeCustomTheme(
            unique ? id : nextThemeId(themes),
            typeof name === "string" ? name : "",
            item.seed as ThemeSeed,
            item.nameAuto === true
        ));
    }
    return themes;
}

/** Reads any stored value. Whatever is missing or broken gets its default. */
export function loadThemePreferences(raw: string | null): ThemePreferences {
    const stored = parse(raw);
    const customThemes = loadCustomThemes(stored.customThemes);
    const modes: readonly ThemeMode[] = ["auto", "light", "dark"];
    return {
        mode: modes.find((m) => m === stored.mode) ?? DEFAULT_PREFERENCES.mode,
        preset: THEME_PRESET_IDS.find((id) => id === stored.preset) ?? DEFAULT_PREFERENCES.preset,
        tintSurfaces: stored.tintSurfaces !== false,
        density: stored.density === "compact" ? "compact" : "default",
        selectedCustomId: customThemes.find((t) => t.id === stored.selectedCustomId)?.id ?? null,
        customThemes,
    };
}

export function serializeThemePreferences(prefs: ThemePreferences): string {
    return JSON.stringify(prefs);
}

export function selectedCustomTheme(prefs: ThemePreferences): CustomTheme | undefined {
    return prefs.customThemes.find((t) => t.id === prefs.selectedCustomId);
}

/** `sig` is the stored preferences string the variables were made from. */
interface ThemeCssCache extends Record<ResolvedMode, ThemeTokenMap> {
    sig: string;
}

/** Lets the bootstrap script paint the full theme without the colour engine. */
export function buildThemeCssCache(prefs: ThemePreferences, raw: string): string {
    const custom = selectedCustomTheme(prefs);
    const vars = (dark: boolean) => themeToCssVars(
        custom ? resolveCustomTheme(custom.seed, dark) : resolvePresetTheme(prefs.preset, dark, prefs.tintSurfaces)
    );
    const cache: ThemeCssCache = { sig: raw, dark: vars(true), light: vars(false) };
    return JSON.stringify(cache);
}

/**
 * Source of the inline script that themes `<html>` before first paint. It uses
 * the cached variables when they belong to the stored preferences, else the
 * preset's frame, sheet and ink. The rest then comes from the stylesheet until
 * the app hydrates. Every read is guarded: a failure means dark dusk.
 */
export function buildThemeBootstrapScript(): string {
    const colors = (id: (typeof THEME_PRESET_IDS)[number], dark: boolean) => {
        const { surfaces, ink } = resolvePresetTheme(id, dark, true);
        return [surfaces[0], surfaces[1], ink];
    };
    const table = Object.fromEntries(
        THEME_PRESET_IDS.map((id) => [id, { dark: colors(id, true), light: colors(id, false) }])
    );
    return `(function(){
var T=${JSON.stringify(table)},t=${JSON.stringify(DEFAULT_PREFERENCES.preset)},m="dark",n="default",b=t,v;
function read(k){try{return localStorage.getItem(k)}catch(e){return null}}
function parse(s){try{return JSON.parse(s)||{}}catch(e){return{}}}
try{
var r=read(${JSON.stringify(THEME_STORAGE_KEY)}),p=parse(r),c=parse(read(${JSON.stringify(THEME_CSS_CACHE_KEY)}));
var a=Array.isArray(p.customThemes)?p.customThemes:[];
var x=p.selectedCustomId&&a.find(function(i){return i&&i.id===p.selectedCustomId});
var w=x?(x.seed||{}).mode:p.mode;
if(p.density==="compact")n=p.density;
if(x)t="custom";
else if(Object.prototype.hasOwnProperty.call(T,p.preset))t=b=p.preset;
if(p.tintSurfaces===false)b="neutral";
if(w==="light"||(w==="auto"&&window.matchMedia&&!matchMedia("(prefers-color-scheme: dark)").matches))m="light";
if(r&&c.sig===r)v=c[m];
}catch(e){}
if(!v||typeof v!=="object"){var q=T[b][m];v={"--surface-0":q[0],"--surface-1":q[1],"--ink":q[2]}}
var d=document.documentElement;
for(var k in v)d.style.setProperty(k,v[k]);
d.style.colorScheme=m;
d.setAttribute("data-theme",t);d.setAttribute("data-mode",m);d.setAttribute("data-density",n);
})()`;
}
