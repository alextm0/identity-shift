'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

type Entry = {
    id: string;
    onDismiss: () => void;
    triggerEl?: HTMLElement | null;
    contentRef?: RefObject<HTMLElement | null>;
    /** The owner removes it when it really closes, so a refused dismissal keeps its place. */
    managed?: boolean;
};

const stack: Entry[] = [];

export function pushOverlay(
    id: string,
    onDismiss: () => void,
    triggerEl?: HTMLElement | null,
    options?: Pick<Entry, 'contentRef' | 'managed'>,
) {
    removeOverlay(id);
    stack.push({ id, onDismiss, triggerEl, ...options });
    document.addEventListener('keydown', onKeyDown);
    // Capture, so it runs before a Radix layer closes and unlocks the page.
    document.addEventListener('pointerdown', onPointerDown, true);
}

function removeOverlay(id: string) {
    const index = stack.findIndex((entry) => entry.id === id);
    if (index !== -1) stack.splice(index, 1);
    if (stack.length === 0) {
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('pointerdown', onPointerDown, true);
    }
}

/** Removes and dismisses the top overlay and focuses its trigger. False when there is none. */
export function popTopOverlay(): boolean {
    const top = stack.at(-1);
    if (!top) return false;
    removeOverlay(top.id);
    top.onDismiss();
    top.triggerEl?.focus();
    return true;
}

export function isTopOverlay(id: string): boolean {
    return stack.at(-1)?.id === id;
}

function dismissTop() {
    const top = stack.at(-1);
    if (top?.managed) top.onDismiss();
    else popTopOverlay();
}

function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    event.preventDefault();
    dismissTop();
}

function onPointerDown(event: PointerEvent) {
    const top = stack.at(-1);
    const content = top?.contentRef?.current;
    const target = event.target;
    if (!top || !content || !(target instanceof Element)) return;
    if (content.contains(target) || top.triggerEl?.contains(target)) return;
    // A modal Radix layer is above and handles the press itself.
    if (document.body.style.pointerEvents === 'none' && getComputedStyle(content).pointerEvents === 'none') return;
    if (target.closest('[data-radix-popper-content-wrapper]')) return;
    dismissTop();
}

type OverlayOptions = {
    id: string;
    open: boolean;
    onDismiss: () => void;
    contentRef: RefObject<HTMLElement | null>;
    triggerEl?: HTMLElement | null;
};

export const focusedElement = () =>
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null;

/** Puts an overlay on the stack while open: Escape and outside presses reach only the top one. */
export function useOverlay({ id, open, onDismiss, contentRef, triggerEl }: OverlayOptions) {
    const dismissRef = useRef(onDismiss);
    useEffect(() => {
        dismissRef.current = onDismiss;
    });

    // Read while rendering: by the time effects run, autofocus has moved into the overlay.
    const [opened, setOpened] = useState(() => ({ open, from: open ? focusedElement() : null }));
    if (opened.open !== open) setOpened({ open, from: open ? focusedElement() : null });
    const returnTo = triggerEl ?? opened.from;
    const dismissedRef = useRef(false);

    useEffect(() => {
        if (!open) return;
        dismissedRef.current = false;
        const dismiss = () => {
            dismissedRef.current = true;
            dismissRef.current();
        };
        pushOverlay(id, dismiss, returnTo, { contentRef, managed: true });
        const content = contentRef.current;
        return () => {
            removeOverlay(id);
            // Deferred, so an effect that is only re-running can register again first.
            queueMicrotask(() => {
                if (stack.some((entry) => entry.id === id)) return;
                const focused = document.activeElement;
                // A close from elsewhere leaves focus where the person has since put it.
                const lost = !focused || focused === document.body || content?.contains(focused);
                if (dismissedRef.current || lost) returnTo?.focus();
            });
        };
    }, [id, open, contentRef, returnTo]);
}
