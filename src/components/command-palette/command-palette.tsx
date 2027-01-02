'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { focusedElement } from '@/components/motion/use-overlay-stack';
import { useRovingList } from '@/components/motion/use-roving-list';
import { ThemeDot } from '@/components/theme/theme-swatch';
import { useModKey } from '@/hooks/use-mod-key';
import { EASE_DIRI, SPRING_HOVER } from '@/lib/motion/springs';
import { useFeedbackStore } from '@/lib/feedback/use-feedback-store';
import { selectResolvedMode, useThemeStore } from '@/lib/theme/use-theme-store';
import type { PalettePage } from '@/lib/theme/types';
import { cn } from '@/lib/utils';
import { paletteOpener } from './palette-opener';
import { PAGE_TITLES, paletteRows, searchRows, type PaletteRow } from './palette-data';

/** An open page. Going back finds the one below as it was left. */
interface Frame {
    page: PalettePage;
    query: string;
    index: number;
}

const newFrame = (page: PalettePage, index = 0): Frame => ({ page, query: '', index });

const iconButton = 'diri-focus flex shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors duration-140 hover:bg-fill-hover hover:text-ink';

function openingFrames(page: PalettePage): Frame[] {
    return page === 'root' ? [newFrame('root')] : [newFrame('root'), newFrame(page, initialIndex(page))];
}

/** The theme list opens on the theme in use. */
function initialIndex(page: PalettePage): number {
    if (page !== 'themes') return 0;
    const { prefs, systemDark } = useThemeStore.getState();
    return Math.max(0, paletteRows(page, prefs, 'dark', systemDark).findIndex((row) => row.current));
}

function Row({ row, id, active }: { row: PaletteRow; id: string; active: boolean }) {
    const mod = useModKey();
    const Icon = row.icon;
    return (
        <>
            {row.theme && <ThemeDot theme={row.theme} />}
            {Icon && (
                <span className="flex w-5 shrink-0 justify-center">
                    <Icon className={cn('size-4', active ? 'text-ink' : 'text-ink-muted')} strokeWidth={1.75} aria-hidden />
                </span>
            )}
            <span className="min-w-0 flex-1 truncate">{row.label}</span>
            {row.disabledReason && <span id={`${id}-reason`} className="diri-caption shrink-0">{row.disabledReason}</span>}
            {row.shortcut === 'mode' && (
                <kbd className="diri-kbd pointer-coarse:hidden" aria-hidden>{mod === '⌘' ? '⌘⇧L' : 'Ctrl Shift L'}</kbd>
            )}
            {row.current && (
                <>
                    <Check className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    <span className="sr-only">, in use</span>
                </>
            )}
            {row.action.type === 'page' && (
                <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
            )}
        </>
    );
}

interface PageViewProps {
    frame: Frame;
    /** 1 when it was opened from the page below, -1 when it was returned to, 0 when the palette opened on it. */
    direction: number;
    onQuery: (query: string) => void;
    onOpenPage: (page: PalettePage, fromIndex: number) => void;
    /** Missing on the first page. */
    onBack?: () => void;
}

function PageView({ frame, direction, onQuery, onOpenPage, onBack }: PageViewProps) {
    const router = useRouter();
    const listId = useId();
    const listRef = useRef<HTMLUListElement>(null);
    const pointerAt = useRef<{ x: number; y: number } | null>(null);
    const byPointer = useRef(false);
    const placed = useRef(false);
    const reduced = useReducedMotion();
    const pillY = useMotionValue(0);
    const pillHeight = useMotionValue(0);

    const prefs = useThemeStore((state) => state.prefs);
    const systemDark = useThemeStore((state) => state.systemDark);
    const mode = useThemeStore(selectResolvedMode);
    const rows = searchRows(paletteRows(frame.page, prefs, mode, systemDark), frame.query);

    const run = (index: number) => {
        const row = rows[index];
        if (!row || row.disabledReason) return;
        const store = useThemeStore.getState();
        const { action } = row;
        if (action.type === 'page') return onOpenPage(action.page, index);
        if (action.type === 'new-theme') return store.openEditor(-1);
        if (action.type === 'feedback') {
            store.closePalette();
            useFeedbackStore.getState().openFeedback();
            return;
        }
        if (action.type === 'go') router.push(action.href);
        if (action.type === 'mode') store.toggleMode();
        if (action.type === 'density') store.setDensity(action.tier);
        if (action.type === 'theme') {
            store.setPreview(action.preview);
            store.commitPreview();
        }
        store.closePalette();
    };

    const { activeIndex, setActiveIndex, onKeyDown: moveWithKeys } = useRovingList({
        count: rows.length,
        initialIndex: frame.index,
        onConfirm: run,
    });
    const active = rows[activeIndex];
    const optionId = (index: number) => `${listId}-${index}`;

    // A highlighted theme is shown at once and saved only when it is picked.
    const activeId = active?.id;
    useEffect(() => {
        const { isPaletteOpen, prefs: saved, setPreview, systemDark: dark } = useThemeStore.getState();
        if (!isPaletteOpen || frame.page !== 'themes') return;
        const row = paletteRows('themes', saved, 'dark', dark).find(({ id }) => id === activeId);
        setPreview(row?.action.type === 'theme' && !row.current ? row.action.preview : null);
    }, [activeId, frame.page]);

    useLayoutEffect(() => {
        const list = listRef.current;
        const option = list?.querySelector<HTMLElement>('[data-active]');
        if (!list || !option) return;
        if (placed.current && !reduced) {
            animate(pillY, option.offsetTop, SPRING_HOVER);
            animate(pillHeight, option.offsetHeight, SPRING_HOVER);
        } else {
            pillY.jump(option.offsetTop);
            pillHeight.jump(option.offsetHeight);
        }
        placed.current = true;
        if (byPointer.current) return;
        // The heading above the first row comes into view with it.
        if (activeIndex === 0) list.scrollTop = 0;
        else option.scrollIntoView?.({ block: 'nearest' });
    }, [activeIndex, frame.query, reduced, pillY, pillHeight]);

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        byPointer.current = false;
        const goesBack = (event.key === 'Backspace' && frame.query === '' && !event.repeat)
            || (event.key === '[' && (event.metaKey || event.ctrlKey));
        if (goesBack && onBack && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onBack();
            return;
        }
        moveWithKeys(event);
    };

    // Rows also slide under a pointer that rests, and that must not move the highlight.
    const onPointerMove = (event: PointerEvent, index: number) => {
        if (event.pointerType === 'touch') return;
        const last = pointerAt.current;
        pointerAt.current = { x: event.clientX, y: event.clientY };
        if (!last || (last.x === event.clientX && last.y === event.clientY) || index === activeIndex) return;
        byPointer.current = true;
        setActiveIndex(index);
    };

    const title = PAGE_TITLES[frame.page];

    return (
        <>
            <div className="flex h-12 items-center gap-2 border-b border-border px-2 max-md:h-13">
                {onBack ? (
                    <button type="button" onClick={onBack} aria-label="Back" className={cn(iconButton, 'size-8 pointer-coarse:size-11')}>
                        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
                    </button>
                ) : (
                    <span className="flex size-8 shrink-0 items-center justify-center text-ink-muted">
                        <Search className="size-4" strokeWidth={1.75} aria-hidden />
                    </span>
                )}
                <input
                    autoFocus
                    type="text"
                    role="combobox"
                    aria-label={title}
                    aria-expanded="true"
                    aria-controls={listId}
                    aria-autocomplete="list"
                    aria-activedescendant={active ? optionId(activeIndex) : undefined}
                    placeholder={title}
                    value={frame.query}
                    onChange={(event) => {
                        onQuery(event.target.value);
                        byPointer.current = false;
                        placed.current = false;
                        setActiveIndex(0);
                    }}
                    onKeyDown={onKeyDown}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    className="diri-subtitle h-full min-w-0 flex-1 bg-transparent text-ink outline-none max-md:text-base"
                />
                <DialogPrimitive.Close aria-label="Close" className={cn(iconButton, 'h-8 px-1.5 pointer-coarse:size-11')}>
                    <kbd className="diri-kbd pointer-coarse:hidden" aria-hidden>esc</kbd>
                    <X className="hidden size-5 pointer-coarse:block" strokeWidth={1.75} aria-hidden />
                </DialogPrimitive.Close>
            </div>

            <motion.div
                initial={direction && !reduced ? { opacity: 0, x: 12 * direction } : false}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.14, ease: EASE_DIRI }}
            >
                <ul
                    ref={listRef}
                    id={listId}
                    role="listbox"
                    aria-label={title}
                    className="relative isolate max-h-[min(26rem,50svh)] overflow-y-auto overscroll-contain scroll-py-1.5 p-1.5"
                >
                    {active && (
                        <motion.li
                            role="presentation"
                            className="pointer-events-none absolute inset-x-1.5 top-0 -z-10 rounded-lg bg-fill-active"
                            style={{ y: pillY, height: pillHeight }}
                        />
                    )}
                    {rows.map((row, index) => (
                        <PaletteOption
                            key={row.id}
                            row={row}
                            id={optionId(index)}
                            active={index === activeIndex}
                            heading={row.group !== rows[index - 1]?.group ? row.group : undefined}
                            onPointerMove={(event) => onPointerMove(event, index)}
                            onClick={() => run(index)}
                        />
                    ))}
                </ul>
                <p role="status" className="diri-body px-4 text-ink-secondary not-empty:pb-5">
                    {rows.length === 0 && `Nothing matches “${frame.query.trim()}”.`}
                </p>
            </motion.div>
        </>
    );
}

interface PaletteOptionProps {
    row: PaletteRow;
    id: string;
    active: boolean;
    heading?: string;
    onPointerMove: (event: PointerEvent) => void;
    onClick: () => void;
}

function PaletteOption({ row, id, active, heading, onPointerMove, onClick }: PaletteOptionProps) {
    const disabled = row.disabledReason !== undefined;
    return (
        <>
            {heading && (
                <li role="presentation" className="diri-caption px-2.5 pt-3 pb-1 text-ink-muted first-of-type:pt-1.5">
                    {heading}
                </li>
            )}
            <li
                id={id}
                role="option"
                aria-selected={active}
                aria-disabled={disabled || undefined}
                data-active={active || undefined}
                onPointerMove={onPointerMove}
                // Keeps the caret in the search field.
                onPointerDown={(event) => event.pointerType !== 'touch' && event.preventDefault()}
                onMouseDown={(event) => event.preventDefault()}
                onClick={onClick}
                className={cn(
                    'diri-body flex h-9 items-center gap-2.5 rounded-lg px-2.5 max-md:h-11 pointer-coarse:h-11',
                    disabled ? 'cursor-default text-ink-muted' : 'cursor-pointer text-ink active:bg-fill-pressed'
                )}
            >
                <Row row={row} id={id} active={active && !disabled} />
            </li>
        </>
    );
}

export function CommandPalette() {
    const open = useThemeStore((state) => state.isPaletteOpen);
    const initialPage = useThemeStore((state) => state.paletteInitialPage);
    const closePalette = useThemeStore((state) => state.closePalette);
    const [frames, setFrames] = useState<Frame[]>(() => openingFrames('root'));
    const [direction, setDirection] = useState(0);
    const [wasOpen, setWasOpen] = useState(false);
    // Read while rendering: the search field has taken the focus by the time Radix looks.
    const [opener, setOpener] = useState<HTMLElement | null>(null);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setFrames(openingFrames(initialPage));
            setDirection(0);
            setOpener(focusedElement());
        }
    }

    const frame = frames[frames.length - 1];
    const canGoBack = frames.length > 1;

    const back = () => {
        useThemeStore.getState().discardPreview();
        setDirection(-1);
        setFrames((all) => all.slice(0, -1));
    };
    const openPage = (page: PalettePage, fromIndex: number) => {
        setDirection(1);
        setFrames((all) => [...all.slice(0, -1), { ...frame, index: fromIndex }, newFrame(page, initialIndex(page))]);
    };
    const setQuery = (query: string) => setFrames((all) => [...all.slice(0, -1), { ...frame, query }]);

    return (
        <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && closePalette()}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay
                    // Themes are judged by the app behind, so nothing dims it.
                    className={cn(
                        'diri-overlay fixed inset-0 z-50 transition-colors duration-180',
                        frame.page === 'themes' ? 'bg-transparent' : 'bg-backdrop'
                    )}
                />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onEscapeKeyDown={(event) => {
                        if (!canGoBack) return;
                        event.preventDefault();
                        back();
                    }}
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        // The editor has taken the focus already, and gives it back when it closes.
                        if (useThemeStore.getState().isEditorOpen) paletteOpener.current = opener;
                        else if (opener?.isConnected) opener.focus();
                    }}
                    className="diri-dialog diri-surface-5 diri-shadow-3 fixed inset-x-2 top-[max(0.5rem,env(safe-area-inset-top))] z-50 mx-auto max-w-[600px] overflow-hidden rounded-2xl text-ink outline-none md:top-[14svh]"
                >
                    <DialogPrimitive.Title className="sr-only">{PAGE_TITLES[frame.page]}</DialogPrimitive.Title>
                    <PageView
                        key={frames.length + frame.page}
                        frame={frame}
                        direction={direction}
                        onQuery={setQuery}
                        onOpenPage={openPage}
                        onBack={canGoBack ? back : undefined}
                    />
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
