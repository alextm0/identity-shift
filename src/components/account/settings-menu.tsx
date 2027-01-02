'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
    BookOpen, Bot, ChevronRight, Download, FileUp, House, Inbox, MessageSquare, Palette, Search, ShieldCheck, TreePalm, UserRound, Volume2, type LucideIcon,
} from 'lucide-react';
import { DotLoader } from '@/components/motion/dot-loader';
import { useFeedbackStore } from '@/lib/feedback/use-feedback-store';
import { useThemeStore } from '@/lib/theme/use-theme-store';
import { cn } from '@/lib/utils';
import { useBackup } from './use-backup';

interface Item {
    label: string;
    icon: LucideIcon;
    /** A colour of the theme for its tile. */
    tone: string;
    /** What else finds it. */
    keywords: string;
    /** Without one it is a button: it searches the app, opens feedback, or downloads the backup. */
    href?: string;
    searches?: boolean;
    feedback?: boolean;
    adminOnly?: boolean;
}

const GROUPS: { title: string; named: boolean; items: Item[] }[] = [
    {
        title: 'The app',
        named: false,
        items: [
            { label: 'Today', icon: House, tone: 'bg-(--chart-1)', href: '/account/settings/today', keywords: 'day starts finish evening celebrate streaks card goal words' },
            { label: 'Appearance', icon: Palette, tone: 'bg-(--chart-4)', href: '/account/settings/appearance', keywords: 'theme color colour dark light density compact' },
            { label: 'Sounds', icon: Volume2, tone: 'bg-(--chart-2)', href: '/account/settings/sounds', keywords: 'audio tone silent mute bell chime' },
            { label: 'Vacations', icon: TreePalm, tone: 'bg-(--chart-3)', href: '/account/settings/vacations', keywords: 'days off holiday rest break' },
        ],
    },
    {
        title: 'Your data',
        named: true,
        items: [
            { label: 'Import', icon: FileUp, tone: 'bg-(--chart-2)', href: '/dashboard/import', keywords: 'how we feel grit csv json upload' },
            { label: 'Export for AI', icon: Bot, tone: 'bg-(--chart-1)', href: '/dashboard/export', keywords: 'claude chatgpt download patterns' },
            { label: 'Backup (JSON)', icon: Download, tone: 'bg-(--chart-4)', keywords: 'export download file' },
        ],
    },
    {
        title: 'More',
        named: true,
        items: [
            { label: 'Search the app', icon: Search, tone: 'bg-(--chart-1)', searches: true, keywords: 'command palette find jump' },
            { label: 'Send feedback', icon: MessageSquare, tone: 'bg-(--chart-2)', feedback: true, keywords: 'bug report issue problem idea screenshot help' },
            { label: 'Feedback inbox', icon: Inbox, tone: 'bg-(--chart-1)', href: '/account/feedback', adminOnly: true, keywords: 'reports bugs triage admin' },
            { label: 'Manifesto', icon: BookOpen, tone: 'bg-(--chart-3)', href: '/docs', keywords: 'ideas about help principles' },
            { label: 'Privacy', icon: ShieldCheck, tone: 'bg-(--chart-4)', href: '/privacy', keywords: 'data delete account cookies who can see' },
            { label: 'Account', icon: UserRound, tone: 'bg-(--chart-2)', href: '/account/settings/account', keywords: 'profile name email password security sign out sessions' },
        ],
    },
];

const ROW = 'diri-focus flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-140 hover:bg-fill-hover active:bg-fill-pressed active:duration-0 [-webkit-tap-highlight-color:transparent] focus-visible:rounded-2xl focus-visible:-outline-offset-2';

/** Every setting and side page in groups, with a field that finds them. */
export function SettingsMenu({ isAdmin = false }: { isAdmin?: boolean } = {}) {
    const [query, setQuery] = useState('');
    const { busy, download } = useBackup();
    const wanted = query.trim().toLowerCase();
    const groups = GROUPS
        .map((group) => ({
            ...group,
            items: group.items.filter(
                (item) => (!item.adminOnly || isAdmin) && `${item.label} ${item.keywords}`.toLowerCase().includes(wanted)
            ),
        }))
        .filter((group) => group.items.length > 0);

    const inside = ({ label, icon: Icon, tone, href, searches, feedback }: Item) => (
        <>
            <span aria-hidden className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg text-surface-1', tone)}>
                <Icon className="size-4.5" strokeWidth={2} />
            </span>
            <span className="diri-body min-w-0 flex-1 text-ink">{label}</span>
            {href ? <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
                : !searches && !feedback && busy && <DotLoader label="Working" />}
        </>
    );

    return (
        <div className="space-y-5">
            <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.75} aria-hidden />
                <input
                    type="search"
                    aria-label="Search settings"
                    placeholder="Search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="diri-field h-11 w-full rounded-full pr-4 pl-10 placeholder:text-ink-muted"
                />
            </div>

            {groups.map(({ title, named, items }) => (
                <div key={title} className="space-y-2">
                    {named && <h2 aria-hidden className="diri-caption text-ink-muted">{title}</h2>}
                    <ul aria-label={title} className="diri-surface-2 divide-y divide-border rounded-2xl">
                        {items.map((item) => (
                            <li key={item.label}>
                                {item.href
                                    ? <Link href={item.href} prefetch={item.href.startsWith('/account/') ? false : undefined} className={ROW}>{inside(item)}</Link>
                                    : item.searches
                                        ? <button type="button" onClick={() => useThemeStore.getState().openPalette('root')} className={ROW}>{inside(item)}</button>
                                        : item.feedback
                                            ? <button type="button" onClick={() => useFeedbackStore.getState().openFeedback()} className={ROW}>{inside(item)}</button>
                                            : <button type="button" onClick={download} disabled={busy} aria-busy={busy} className={ROW}>{inside(item)}</button>}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
            {groups.length === 0 && <p className="diri-body text-ink-secondary">Nothing matches “{query.trim()}”.</p>}
        </div>
    );
}
