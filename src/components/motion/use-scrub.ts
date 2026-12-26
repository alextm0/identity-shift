'use client';

import { useRef, type MouseEvent, type PointerEvent } from 'react';

const SLOP = 6;

type Options = {
    /** Where the finger is, once it has set off sideways, and where it was put down. */
    onScrub: (x: number, y: number, element: HTMLElement, from: { x: number; y: number }) => void;
    /** It was lifted. */
    onEnd: () => void;
    /** The browser took it back, for instance to scroll. */
    onCancel?: () => void;
    /** For a control over which nothing scrolls (`touch-none`): it sets off whichever way the finger first goes. */
    anyDirection?: boolean;
};

/**
 * Sliding a finger (or a held mouse) sideways across a control. Taps and the keyboard go on working as
 * before, and the page still scrolls up and down: put `touch-pan-y touch-pinch-zoom` on the element.
 */
export function useScrub({ onScrub, onEnd, onCancel, anyDirection = false }: Options) {
    const start = useRef<{ x: number; y: number; id: number } | null>(null);
    const sliding = useRef(false);
    const swallow = useRef(false);

    return {
        onPointerDown: (event: PointerEvent<HTMLElement>) => {
            // The first finger only. And React passes on events from a portal, say an open menu, which are not ours.
            if (event.button !== 0 || !event.isPrimary || !event.currentTarget.contains(event.target as Node)) return;
            start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
            sliding.current = false;
        },
        onPointerMove: (event: PointerEvent<HTMLElement>) => {
            const from = start.current;
            if (!from || from.id !== event.pointerId) return;
            // A mouse that was let go outside, before it set off, is not held any more
            if (!sliding.current && event.pointerType === 'mouse' && event.buttons === 0) {
                start.current = null;
                return;
            }
            if (!sliding.current) {
                const dx = Math.abs(event.clientX - from.x);
                const dy = Math.abs(event.clientY - from.y);
                if (dx < SLOP && dy < SLOP) return;
                // Only a clearly sideways start: a flick to scroll often begins at a slant
                if (!anyDirection && dx <= dy * 1.5) {
                    start.current = null;
                    return;
                }
                sliding.current = true;
                event.currentTarget.setPointerCapture?.(event.pointerId);
            }
            onScrub(event.clientX, event.clientY, event.currentTarget, from);
        },
        onPointerUp: (event: PointerEvent<HTMLElement>) => {
            const from = sliding.current ? start.current : null;
            start.current = null;
            if (!from) return;
            onScrub(event.clientX, event.clientY, event.currentTarget, from);
            onEnd();
            // The browser still sends a click for a held mouse. Set after onEnd, which may click on purpose.
            swallow.current = true;
            setTimeout(() => (swallow.current = false), 0);
        },
        onPointerCancel: () => {
            const slid = start.current && sliding.current;
            start.current = null;
            if (slid) onCancel?.();
        },
        onClickCapture: (event: MouseEvent) => {
            // detail is 0 for the keyboard and for clicks made by code
            if (!swallow.current || event.detail === 0) return;
            swallow.current = false;
            event.preventDefault();
            event.stopPropagation();
        },
    };
}
