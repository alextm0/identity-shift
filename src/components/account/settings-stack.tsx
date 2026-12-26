'use client';

import { Suspense, use, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { motion, useDragControls } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { AppearanceSettings } from '@/components/theme/appearance-settings';
import { GoTo } from '@/components/layout/go-to';
import { PageHeader, PageLoading } from '@/components/layout/page';
import { Button } from '@/components/ui/button';
import { SPRING_SHEET } from '@/lib/motion/springs';
import type { UserSettings } from '@/lib/user-settings';
import { cn } from '@/lib/utils';
import { AccountDetails } from './account-details';
import { DaysOffSettings } from './days-off-settings';
import { SettingsMenu } from './settings-menu';
import { TodaySettings } from './today-settings';

export interface SettingsData {
    settings: UserSettings;
    today: string;
    name: string;
    email: string;
    sessionId: string;
}

const ROOT = '/account/settings';

const PAGES: Record<string, { title: string; body: (data: SettingsData) => ReactNode }> = {
    [`${ROOT}/today`]: { title: 'Today', body: (data) => <TodaySettings initial={data.settings} /> },
    [`${ROOT}/appearance`]: { title: 'Appearance', body: () => <AppearanceSettings /> },
    [`${ROOT}/vacations`]: { title: 'Vacations', body: (data) => <DaysOffSettings initial={data.settings.daysOff} today={data.today} /> },
    [`${ROOT}/account`]: { title: 'Account', body: (data) => <AccountDetails name={data.name} email={data.email} sessionId={data.sessionId} /> },
};

/** A finger this close to the edge belongs to the browser's own gesture back. */
const EDGE = 24;

/** Covers the padding of the shell, so that a page sliding in hides the one below. */
const PANEL = '-mx-4 -mt-6 min-h-[calc(100svh-var(--tabs-h)-2.25rem)] bg-surface-1 diri-glow px-4 pt-6 outline-none sm:-mx-6 sm:px-6 md:-mx-10 md:-mt-10 md:rounded-2xl md:min-h-[calc(100svh-3.5rem-2px)] md:px-10 md:pt-10';
const COLUMN = 'mx-auto w-full max-w-2xl space-y-8';

const FRONT = { x: 0, opacity: 1, display: 'block' };
const BEHIND = { x: '-28%', opacity: 0, transitionEnd: { display: 'none' } };
const ASIDE = { x: '100%', opacity: 1, transitionEnd: { display: 'none' } };

function Body({ href, data }: { href: string; data: Promise<SettingsData | null> }) {
    const loaded = use(data);
    return loaded ? PAGES[href].body(loaded) : <GoTo href="/auth/sign-in" />;
}

interface PageProps {
    href: string;
    active: boolean;
    instant: boolean;
    /** Slides in when it first appears, unless the screen was opened on it. */
    enters: boolean;
    data: Promise<SettingsData | null>;
    onBack: () => void;
}

/** One page inside Settings. Once opened it stays, so it opens at once again and keeps what was changed. */
function SubPage({ href, active, instant, enters, data, onBack }: PageProps) {
    const { title } = PAGES[href];
    const drag = useDragControls();
    const panel = useRef<HTMLElement>(null);

    useEffect(() => {
        if (active && enters) panel.current?.focus({ preventScroll: true });
    }, [active, enters]);

    const swipe = (event: PointerEvent<HTMLElement>) => {
        const target = event.target as Element;
        if (event.pointerType !== 'touch' || !event.isPrimary || event.clientX < EDGE) return;
        // Menus and dialogs are drawn elsewhere but their events still pass through here
        if (!event.currentTarget.contains(target) || target.closest('input, textarea, [role=switch], [data-no-swipe]')) return;
        drag.start(event);
    };

    return (
        <motion.section
            ref={panel}
            tabIndex={-1}
            aria-label={title}
            inert={!active}
            initial={enters && !instant ? { x: '100%' } : false}
            animate={active ? FRONT : ASIDE}
            transition={instant ? { duration: 0 } : SPRING_SHEET}
            drag="x"
            dragListener={false}
            dragControls={drag}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 1 }}
            dragMomentum={false}
            onPointerDown={swipe}
            onDragEnd={(_, { offset, velocity }) => {
                if (offset.x > 100 || (offset.x > 30 && velocity.x > 500)) onBack();
            }}
            style={{ touchAction: 'pan-y pinch-zoom' }}
            className={cn(PANEL, 'z-10', active ? 'relative' : 'pointer-events-none absolute inset-x-0 top-0')}
        >
            <div className={COLUMN}>
                <div>
                    <Button asChild variant="ghost" className="-ml-3 active:duration-0">
                        <a href={ROOT} onClick={(event) => { event.preventDefault(); onBack(); }}>
                            <ChevronLeft className="size-5" strokeWidth={2} aria-hidden /> Settings
                        </a>
                    </Button>
                    <PageHeader title={title} />
                </div>
                <Suspense fallback={<PageLoading />}>
                    <Body href={href} data={data} />
                </Suspense>
            </div>
        </motion.section>
    );
}

/**
 * Settings as one screen with pages that slide over it, like a phone's own settings. What the pages need
 * comes with the screen, so opening one asks the server for nothing. The address still follows.
 */
export function SettingsStack({ data }: { data: Promise<SettingsData | null> }) {
    const pathname = usePathname();
    const router = useRouter();
    const current = pathname in PAGES ? pathname : null;

    const [visited, setVisited] = useState<string[]>(current ? [current] : []);
    const [first] = useState(current);
    const [moved, setMoved] = useState(false);
    // The browser's own gesture back has already shown the page moving
    const [instant, setInstant] = useState(false);
    if (current && !visited.includes(current)) setVisited([...visited, current]);
    if (current !== first && !moved) setMoved(true);

    const pushed = useRef(0);
    const byButton = useRef(false);
    const menuScroll = useRef(0);
    const last = useRef(current);

    useEffect(() => {
        const popped = () => {
            pushed.current = Math.max(0, pushed.current - 1);
            setInstant(!byButton.current);
            byButton.current = false;
        };
        // Back from a night in the pocket, the day may be another one
        const woke = () => { if (document.visibilityState === 'visible') router.refresh(); };
        window.addEventListener('popstate', popped);
        document.addEventListener('visibilitychange', woke);
        return () => {
            window.removeEventListener('popstate', popped);
            document.removeEventListener('visibilitychange', woke);
        };
    }, [router]);

    useEffect(() => {
        document.title = `${current ? PAGES[current].title : 'Settings'} | Identity Shifter`;
        const from = last.current;
        last.current = current;
        if (current || !from) return;
        pushed.current = 0;
        // The menu takes its place again a frame after the address has changed
        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
                window.scrollTo(0, menuScroll.current);
                document.querySelector<HTMLElement>(`a[href="${from}"]`)?.focus({ preventScroll: true });
            });
        });
        return () => cancelAnimationFrame(frame);
    }, [current]);

    const open = (event: MouseEvent) => {
        const link = (event.target as Element).closest<HTMLAnchorElement>(`a[href^="${ROOT}/"]`);
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        const href = link.getAttribute('href')!;
        menuScroll.current = window.scrollY;
        pushed.current += 1;
        setInstant(false);
        window.history.pushState(null, '', href);
        window.scrollTo(0, 0);
    };

    const back = () => {
        setInstant(false);
        if (pushed.current > 0) {
            byButton.current = true;
            window.history.back();
        } else {
            window.history.replaceState(null, '', ROOT);
        }
    };

    return (
        <div className="relative">
            <motion.div
                inert={current !== null}
                initial={false}
                animate={current ? BEHIND : FRONT}
                transition={instant ? { duration: 0 } : SPRING_SHEET}
                onClickCapture={open}
                className={cn(PANEL, current ? 'pointer-events-none absolute inset-x-0 top-0' : 'relative')}
            >
                <div className={COLUMN}>
                    <PageHeader title="Settings" />
                    <SettingsMenu />
                </div>
            </motion.div>
            {visited.map((href) => (
                <SubPage
                    key={href}
                    href={href}
                    active={current === href}
                    instant={instant}
                    enters={moved || href !== first}
                    data={data}
                    onBack={back}
                />
            ))}
        </div>
    );
}
