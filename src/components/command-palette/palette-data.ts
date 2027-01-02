import {
    ChartNoAxesColumn, MessageSquare, Moon, MoonStar, Palette, Plus, Rows3, Settings, Sparkles, Sun, type LucideIcon, Target } from 'lucide-react';
import { mainItems, quietItems } from '@/components/layout/nav-items';
import { customChoices, presetChoices, type ThemeChoice } from '@/components/theme/theme-choices';
import { MAX_CUSTOM_THEMES } from '@/lib/theme/storage';
import type {
    DensityTier, PalettePage, ResolvedMode, ResolvedTheme, ThemePreferences, ThemePreview,
} from '@/lib/theme/types';

export type PaletteAction =
    | { type: 'go'; href: string }
    | { type: 'page'; page: PalettePage }
    | { type: 'mode' }
    | { type: 'density'; tier: DensityTier }
    | { type: 'theme'; preview: ThemePreview }
    | { type: 'new-theme' }
    | { type: 'feedback' };

export interface PaletteRow {
    id: string;
    label: string;
    action: PaletteAction;
    icon?: LucideIcon;
    /** Shown instead of an icon. */
    theme?: ResolvedTheme;
    /** Heading above the first row of a group. */
    group?: string;
    /** Other words that find this row. */
    keywords?: string;
    /** It is the choice that is saved now. */
    current?: boolean;
    /** Keys that do the same anywhere in the app. */
    shortcut?: 'mode';
    /** Why the row can't be used. */
    disabledReason?: string;
    /** Only listed when the search finds it. */
    searchOnly?: boolean;
}

export const PAGE_TITLES: Record<PalettePage, string> = {
    root: 'Search',
    settings: 'Settings',
    themes: 'Color theme',
};

const PAGE_KEYWORDS: Record<string, string> = {
    '/dashboard': 'home dashboard',
    '/dashboard/days': 'log history diary journal search wins feelings',
    '/dashboard/import': 'import csv json how we feel grit upload',
    '/dashboard/weekly': 'weekly review look back',
    '/dashboard/monthly': 'monthly review look back',
    '/dashboard/statistics': 'stats streak gaps numbers completion notes',
    '/dashboard/sprint': 'promises start',
    '/dashboard/year': 'goals yearly wheel life consistency',
    '/dashboard/export': 'claude chatgpt download',
    '/docs': 'ideas about help',
    '/account/settings': 'account profile preferences vacations days off',
};

const colorTheme: PaletteRow = {
    id: 'color-theme',
    label: 'Color theme',
    icon: Palette,
    action: { type: 'page', page: 'themes' },
    keywords: 'colour appearance dusk violet purple neutral rose pine catppuccin tokyo night nord gruvbox custom',
};

function rootRows(prefs: ThemePreferences, mode: ResolvedMode): PaletteRow[] {
    const compact = prefs.density === 'compact';
    const pages = [...mainItems, ...quietItems].map(({ href, label, icon }): PaletteRow => ({
        id: href,
        label,
        icon,
        group: 'Go to',
        keywords: PAGE_KEYWORDS[href],
        action: href === '/account/settings' ? { type: 'page', page: 'settings' } : { type: 'go', href },
    }));
    return [
        ...pages,
        {
            id: '/dashboard/finish',
            label: 'Finish the day',
            icon: MoonStar,
            group: 'Go to',
            keywords: 'evening close energy win proof',
            action: { type: 'go', href: '/dashboard/finish' },
        },
        {
            id: '/dashboard/sprint/metrics',
            label: 'Experiment numbers',
            icon: ChartNoAxesColumn,
            group: 'Go to',
            keywords: 'metrics charts',
            action: { type: 'go', href: '/dashboard/sprint/metrics' },
            searchOnly: true,
        },
        {
            id: '/dashboard/learned',
            label: 'What I know about me',
            icon: Target,
            group: 'Go to',
            keywords: 'learned lessons bets',
            action: { type: 'go', href: '/dashboard/learned' },
            searchOnly: true,
        },
        {
            id: '/dashboard/planning',
            label: 'Yearly plan',
            icon: Sparkles,
            group: 'Go to',
            keywords: 'goals year letter identity',
            action: { type: 'go', href: '/dashboard/planning' },
            searchOnly: true,
        },
        {
            id: '/review',
            label: 'Yearly review',
            icon: Sparkles,
            group: 'Go to',
            keywords: 'year wins wheel',
            action: { type: 'go', href: '/review' },
            searchOnly: true,
        },
        { ...colorTheme, group: 'Appearance' },
        {
            id: 'mode',
            label: mode === 'dark' ? 'Use light mode' : 'Use dark mode',
            icon: mode === 'dark' ? Sun : Moon,
            group: 'Appearance',
            keywords: 'light dark night',
            action: { type: 'mode' },
            shortcut: 'mode',
        },
        {
            id: 'density',
            label: compact ? 'Use default density' : 'Use compact density',
            icon: Rows3,
            group: 'Appearance',
            keywords: 'compact default size spacing',
            action: { type: 'density', tier: compact ? 'default' : 'compact' },
        },
        {
            id: 'feedback',
            label: 'Send feedback',
            icon: MessageSquare,
            group: 'Help',
            keywords: 'bug report problem issue idea screenshot help',
            action: { type: 'feedback' },
        },
    ];
}

const settingsRows: PaletteRow[] = [
    colorTheme,
    { id: 'all-settings', label: 'All settings', icon: Settings, action: { type: 'go', href: '/account/settings' } },
];

function themeRows(prefs: ThemePreferences, systemDark: boolean): PaletteRow[] {
    const row = (group: string | undefined) => ({ id, name, preview, theme, selected }: ThemeChoice): PaletteRow => ({
        id, label: name, theme, group, current: selected, action: { type: 'theme', preview },
    });
    const custom = customChoices(prefs, systemDark);
    const grouped = custom.length > 0;
    return [
        ...presetChoices(prefs, systemDark).map(row(grouped ? 'Built in' : undefined)),
        ...custom.map(row('Yours')),
        {
            id: 'new-theme',
            label: 'New custom theme',
            icon: Plus,
            group: grouped ? 'Yours' : undefined,
            action: { type: 'new-theme' },
            disabledReason: custom.length >= MAX_CUSTOM_THEMES ? `All ${MAX_CUSTOM_THEMES} are in use` : undefined,
        },
    ];
}

export function paletteRows(
    page: PalettePage, prefs: ThemePreferences, mode: ResolvedMode, systemDark: boolean
): PaletteRow[] {
    if (page === 'settings') return settingsRows;
    if (page === 'themes') return themeRows(prefs, systemDark);
    return rootRows(prefs, mode);
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function rank(row: PaletteRow, query: string): number {
    const label = fold(row.label);
    if (label.startsWith(query)) return 0;
    if (label.includes(` ${query}`)) return 1;
    if (label.includes(query)) return 2;
    if (` ${row.keywords ?? ''}`.includes(` ${query}`)) return 3;
    return -1;
}

/** Best match first. Groups only make sense for the whole list, so a search drops them. */
export function searchRows(rows: readonly PaletteRow[], text: string): PaletteRow[] {
    const query = fold(text);
    if (!query) return rows.filter((row) => !row.searchOnly);
    return rows
        .map((row) => ({ row: { ...row, group: undefined }, score: rank(row, query) }))
        .filter(({ score }) => score >= 0)
        .sort((a, b) => a.score - b.score)
        .map(({ row }) => row);
}
