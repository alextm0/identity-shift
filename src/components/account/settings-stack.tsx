'use client';

import { Suspense, use, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { animate, motion, useDragControls, useMotionValue } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { AppearanceSettings } from '@/components/theme/appearance-settings';
import { GoTo } from '@/components/layout/go-to';
import { PageHeader, PageLoading } from '@/components/layout/page';
import { BACK_LOOK } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { SPRING_SHEET } from '@/lib/motion/springs';
import type { UserSettings } from '@/lib/user-settings';
import { cn } from '@/lib/utils';
import { AccountDetails } from './account-details';
import { DaysOffSettings } from './days-off-settings';
import { SettingsMenu } from './settings-menu';
import { SoundSettings } from './sound-settings';
import { TodaySettings } from './today-settings';

export interface SettingsData {
    settings: UserSettings;
    today: string;
    name: string;
    email: string;
    sessionId: string;
    supportId?: string;
    isAdmin?: boolean;
}

const ROOT = '/account/settings';

const PAGES: Record<string, { title: string; body: (data: SettingsData) => ReactNode }> = {
    [`${ROOT}/today`]: { title: 'Today', body: (data) => <TodaySettings initial={data.settings} /> },
    [`${ROOT}/appearance`]: { title: 'Appearance', body: () => <AppearanceSettings /> },
    [`${ROOT}/sounds`]: { title: 'Sounds', body: (data) => <SoundSettings initial={data.settings} /> },
    [`${ROOT}/vacations`]: { title: 'Vacations', body: (data) => <DaysOffSettings initial={data.settings.daysOff} today={data.today} /> },
    [`${ROOT}/account`]: { title: 'Account', body: (data) => <AccountDetails name={data.name} email={data.email} sessionId={data.sessionId} supportId={data.supportId} /> },
};

/** A finger this close to the edge belongs to the browser's own gesture back. */
const EDGE = 24;

/** Covers the padding of the shell, so that a page sliding in hides the one below. */
const PANEL = 'diri-panel -mx-4 -mt-6 min-h-[calc(100svh-var(--tabs-h)-2.25rem)] bg-surface-1 diri-glow px-4 pt-6 outline-none sm:-mx-6 sm:px-6 md:-mx-10 md:-mt-10 md:rounded-2xl md:min-h-[calc(100svh-3.5rem-2px)] md:px-10 md:pt-10';
const COLUMN = 'mx-auto w-full max-w-2xl space-y-8';

const FRONT = { x: 0, opacity: 1, display: 'block' };
const BEHIND = { x: '-28%', opacity: 0, transitionEnd: { display: 'none' } };
const ASIDE = { x: '100%', opacity: 1, transitionEnd: { display: 'none' } };
/** The menu, showing under a page that a finger is pulling off it. */
const UNDER = { x: '-28%', opacity: 1, display: 'block' };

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
    /** How far it was scrolled when it was sent away, so that it leaves from where it is on the screen. */
    lift: number;
    data: Promise<SettingsData | null>;
    onBack: () => void;
    onPull: (pulled: boolean) => void;
}

/** One page inside Settings. Once opened it stays, so it opens at once again and keeps what was changed. */
function SubPage({ href, active, instant, enters, lift, data, onBack, onPull }: PageProps) {
    const { title } = PAGES[href];
    const drag = useDragControls();
    // Where the page starts: off to the right when it is about to slide in
    const x = useMotionValue<number | string>(enters && !instant ? '100%' : 0);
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
            animate={active ? FRONT : ASIDE}
            transition={instant ? { duration: 0 } : SPRING_SHEET}
            drag="x"
            dragListener={false}
            dragControls={drag}
            dragDirectionLock
            // No bound to the right: on release the page stays under the finger, not springing back before it leaves
            dragConstraints={{ left: 0 }}
            dragElastic={0}
            dragMomentum={false}
            onPointerDown={swipe}
            onDragStart={() => onPull(true)}
            onDragEnd={({ type }, { offset, velocity }) => {
                onPull(false);
                const far = offset.x > 100 || (offset.x > 30 && velocity.x > 500);
                // On pointercancel the browser took the finger for its own gesture back, and goes there itself
                if (far && type !== 'pointercancel') onBack();
                else animate(x, 0, SPRING_SHEET);
            }}
            style={{ x, top: active ? 0 : -lift, touchAction: 'pan-y pinch-zoom' }}
            className={cn(PANEL, 'z-10', active ? 'relative' : 'pointer-events-none absolute inset-x-0 top-0')}
        >
            <div className={COLUMN}>
                <div>
                    <Button asChild variant="secondary" className={cn(BACK_LOOK, 'mb-4 active:duration-0')}>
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

function MenuAdminFlag({ data }: { data: Promise<SettingsData | null> }) {
    const loaded = use(data);
    return <SettingsMenu isAdmin={loaded?.isAdmin} />;
}

/**
 * Settings as one screen with pages that slide over it, like a phone's own settings. What the pages need
 * comes with the screen, so opening one asks the server for nothing. The address still follows.
 */
export function SettingsStack({ data }: { data: Promise<SettingsData | null> }) {
    const pathname = usePathname();
    const router = useRouter();
    const at = pathname in PAGES ? pathname : null;
    // A page the person has just sent away, while the address still names it
    const [left, setLeft] = useState<string | null>(null);
    if (left && left !== at) setLeft(null);
    const current = left === at ? null : at;
    // Where a tap is taking the screen. The browser makes every other move, and has shown it already,
    // so showing it again here would look like going twice.
    const [heading, setHeading] = useState(current);
    const instant = heading !== current;
    // How far the open page is scrolled past the menu, while a finger pulls it away
    const [pull, setPull] = useState<number | null>(null);
    const under = pull !== null && current !== null;
    const [lifted, setLifted] = useState<{ href: string; by: number } | null>(null);

    const [visited, setVisited] = useState<string[]>(at ? [at] : []);
    const [first] = useState(at);
    const [moved, setMoved] = useState(false);
    if (at && !visited.includes(at)) setVisited([...visited, at]);
    if (current !== first && !moved) setMoved(true);

    const pushed = useRef(0);
    const menuScroll = useRef(0);
    const last = useRef(current);

    useEffect(() => {
        const popped = () => { pushed.current = Math.max(0, pushed.current - 1); };
        // Back from a night in the pocket, the day may be another one
        const woke = () => { if (document.visibilityState === 'visible') router.refresh(); };
        window.addEventListener('popstate', popped);
        document.addEventListener('visibilitychange', woke);
        return () => {
            window.removeEventListener('popstate', popped);
            document.removeEventListener('visibilitychange', woke);
        };
    }, [router]);

    // In the same frame as the page is lifted back by as much, so that it does not jump
    useLayoutEffect(() => {
        if (left) window.scrollTo(0, menuScroll.current);
    }, [left]);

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
        setLeft(null);
        setHeading(href);
        window.history.pushState(null, '', href);
        window.scrollTo(0, 0);
    };

    // The page goes at once, from where the finger left it, and the address follows
    const back = () => {
        if (at) setLifted({ href: at, by: window.scrollY - menuScroll.current });
        setLeft(at);
        setHeading(null);
        if (pushed.current > 0) window.history.back();
        else window.history.replaceState(null, '', ROOT);
    };

    return (
        // flow-root: the pages' negative margins stay inside, so a page does not hop as another takes its place in the flow
        <div className="relative flow-root">
            <motion.div
                inert={current !== null}
                initial={false}
                animate={under ? UNDER : current ? BEHIND : FRONT}
                transition={instant || under ? { duration: 0 } : SPRING_SHEET}
                style={{ top: under ? pull : 0 }}
                onClickCapture={open}
                // Where the browser has moved to is where the screen now stands
                onAnimationComplete={() => setHeading(current)}
                className={cn(PANEL, current ? 'pointer-events-none absolute inset-x-0 top-0' : 'relative')}
            >
                <div className={COLUMN}>
                    <PageHeader title="Settings" />
                    <Suspense fallback={<SettingsMenu />}>
                        <MenuAdminFlag data={data} />
                    </Suspense>
                </div>
            </motion.div>
            {visited.map((href) => (
                <SubPage
                    key={href}
                    href={href}
                    active={current === href}
                    instant={instant}
                    enters={moved || href !== first}
                    lift={lifted?.href === href ? lifted.by : 0}
                    data={data}
                    onBack={back}
                    onPull={(pulled) => setPull(pulled ? window.scrollY - menuScroll.current : null)}
                />
            ))}
        </div>
    );
}
