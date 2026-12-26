'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { paletteOpener } from '@/components/command-palette/palette-opener';
import { useOverlay } from '@/components/motion/use-overlay-stack';
import { useSwipeDown } from '@/components/motion/use-swipe-down';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SheetHandle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { SPRING_MODAL_CLOSE, SPRING_MODAL_OPEN } from '@/lib/motion/springs';
import { autoThemeName } from '@/lib/theme/harmony';
import { MAX_CUSTOM_THEMES } from '@/lib/theme/storage';
import type { ThemeSeed } from '@/lib/theme/types';
import { useThemeStore } from '@/lib/theme/use-theme-store';
import { ColorCanvas } from './color-canvas';
import { MODE_OPTIONS } from './mode-options';
import { MAX_DOTS, addDot, removeDot, startSeed } from './seed-edits';
import { endThemeDrag } from './theme-drag';
import { ThemeSlider } from './theme-slider';

const NAME_LENGTH = 40;

const show = (seed: ThemeSeed) => useThemeStore.getState().setPreview({ kind: 'custom', seed });

/** Closing gives the focus back to whatever opened the editor, once nothing inside holds it. */
function close() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    useThemeStore.getState().closeEditor();
    // Opened from the palette, whose search field is gone by now.
    const opener = paletteOpener.current;
    paletteOpener.current = null;
    if (opener?.isConnected) queueMicrotask(() => setTimeout(() => opener.focus()));
}

function EditorPanel() {
    const panelRef = useRef<HTMLFormElement>(null);
    // The handle cancels, like the button. Only the handle: the colours under it are dragged themselves.
    const [panel, setPanel] = useState<HTMLFormElement | null>(null);
    const holdPanel = useCallback((node: HTMLFormElement | null) => {
        panelRef.current = node;
        setPanel(node);
    }, []);
    useSwipeDown(panel, { onDismiss: close, handleOnly: true });
    const [saved] = useState(() => {
        const { prefs, editingThemeIndex } = useThemeStore.getState();
        return prefs.customThemes[editingThemeIndex];
    });
    const [seed, setSeed] = useState(() => saved?.seed ?? startSeed(useThemeStore.getState().prefs));
    const [name, setName] = useState(saved && !saved.nameAuto ? saved.name : null);
    const [active, setActive] = useState(0);
    const [held, setHeld] = useState<number | null>(null);
    const [confirmsDelete, setConfirmsDelete] = useState(false);

    // The preview is the truth, because the light or dark shortcut changes it as well.
    const [firstSeed] = useState(seed);
    useEffect(() => {
        const unsubscribe = useThemeStore.subscribe(({ preview, isEditorOpen }) => {
            if (isEditorOpen && preview?.kind === 'custom') setSeed(preview.seed);
        });
        show(firstSeed);
        panelRef.current?.querySelector<HTMLElement>('[data-dot="0"]')?.focus({ preventScroll: true });
        return () => {
            unsubscribe();
            endThemeDrag();
        };
    }, [firstSeed]);

    const automaticName = autoThemeName(seed);

    const add = () => {
        setActive(seed.count);
        show(addDot(seed));
    };
    const remove = () => {
        setActive((index) => Math.min(index, seed.count - 2));
        show(removeDot(seed));
    };

    const save = (event: FormEvent) => {
        event.preventDefault();
        const { editingThemeIndex, upsertCustomTheme } = useThemeStore.getState();
        if (upsertCustomTheme(editingThemeIndex, name ?? '', seed, name === null) === -1) {
            toast.error(`You can keep ${MAX_CUSTOM_THEMES} themes. Delete one first.`);
            return;
        }
        close();
    };

    const deleteTheme = () => {
        if (saved) useThemeStore.getState().deleteCustomTheme(saved.id);
        close();
    };

    return (
        <motion.form
            ref={holdPanel}
            role="dialog"
            aria-label="Theme editor"
            onSubmit={save}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0, transition: SPRING_MODAL_OPEN }}
            exit={{ opacity: 0, y: 24, transition: SPRING_MODAL_CLOSE }}
            className="diri-shadow-3 fixed inset-x-0 bottom-0 z-50 flex max-h-[70svh] flex-col overflow-hidden rounded-t-2xl border-t border-border-strong bg-surface-5 text-ink [--sheet-handle-gap:0px] md:inset-x-auto md:right-4 md:bottom-4 md:max-h-[calc(100svh-2rem)] md:w-[340px] md:rounded-2xl md:border"
        >
            <SheetHandle />
            <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-4 pb-2 max-md:pt-0">
                <Input
                    aria-label="Theme name"
                    value={name ?? automaticName}
                    placeholder={automaticName}
                    maxLength={NAME_LENGTH}
                    autoComplete="off"
                    onChange={(event) => setName(event.target.value)}
                    // An empty name goes back to following the colours.
                    onBlur={() => name?.trim() === '' && setName(null)}
                    className="shrink-0"
                />
                <ColorCanvas
                    seed={seed}
                    active={active}
                    onActive={setActive}
                    held={held}
                    onHeld={setHeld}
                    onChange={show}
                />
                <div className="flex items-center gap-2">
                    <Button
                        type="button" variant="ghost" size="icon" aria-label="Remove a color"
                        disabled={seed.count === 1} onClick={remove}
                    >
                        <Minus className="size-4" strokeWidth={1.75} aria-hidden />
                    </Button>
                    <Segmented
                        label="Light or dark"
                        value={seed.mode}
                        options={MODE_OPTIONS}
                        onChange={(mode) => show({ ...seed, mode })}
                        className="flex-1"
                    />
                    <Button
                        type="button" variant="ghost" size="icon" aria-label="Add a color"
                        disabled={seed.count === MAX_DOTS} onClick={add}
                    >
                        <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                    </Button>
                </div>
                <div>
                    <ThemeSlider
                        label="Intensity" track="wave" value={seed.intensity}
                        onChange={(intensity) => show({ ...seed, intensity })}
                    />
                    {/* Both change the frame around the sheet, and a phone has none. */}
                    <div className="max-md:hidden">
                        <ThemeSlider
                            label="Grain" track="grain" value={seed.grain}
                            onChange={(grain) => show({ ...seed, grain })}
                        />
                        <ThemeSlider
                            label="Transparency" track="fade" value={seed.clear}
                            onChange={(clear) => show({ ...seed, clear })}
                        />
                    </div>
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {saved && (
                    <Button type="button" variant="ghost" onClick={() => setConfirmsDelete(true)}>Delete</Button>
                )}
                <Button type="button" variant="ghost" className="ml-auto" onClick={close}>Cancel</Button>
                <Button type="submit">Done</Button>
            </div>
            {saved && (
                <ConfirmDialog
                    open={confirmsDelete}
                    onOpenChange={setConfirmsDelete}
                    title={`Delete ${saved.name}?`}
                    description="You can't get it back."
                    confirmText="Delete"
                    variant="destructive"
                    onConfirm={deleteTheme}
                />
            )}
        </motion.form>
    );
}

export function ThemeEditor() {
    const open = useThemeStore((state) => state.isEditorOpen);
    // Never attached: a press on the app behind must not close the editor.
    const outsideIsFine = useRef<HTMLElement>(null);
    useOverlay({ id: 'theme-editor', open, onDismiss: close, contentRef: outsideIsFine });

    return <AnimatePresence>{open && <EditorPanel />}</AnimatePresence>;
}
