'use client';

import { useRef, type MouseEvent, type PointerEvent } from 'react';

const SLOP = 6;

type Options = {
    /** Where the finger is, once it has set off sideways. */
    onScrub: (x: number, y: number, element: HTMLElement) => void;
    /** It was lifted. */
    onEnd: () => void;
    /** The browser took it back, for instance to scroll. */
    onCancel?: () => void;
};

/**
 * Sliding a finger (or a held mouse) sideways across a control. Taps and the keyboard go on working as
 * before, and the page still scrolls up and down: put `touch-pan-y` on the element.
 */
export function useScrub({ onScrub, onEnd, onCancel }: Options) {
    const start = useRef<{ x: number; y: number; id: number } | null>(null);
    const sliding = useRef(false);
    const swallow = useRef(false);

    return {
        onPointerDown: (event: PointerEvent<HTMLElement>) => {
            if (event.button !== 0) return;
            start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
            sliding.current = false;
        },
        onPointerMove: (event: PointerEvent<HTMLElement>) => {
            const from = start.current;
            if (!from || from.id !== event.pointerId) return;
            if (!sliding.current) {
                const dx = Math.abs(event.clientX - from.x);
                const dy = Math.abs(event.clientY - from.y);
                if (dx < SLOP && dy < SLOP) return;
                if (dy > dx) {
                    start.current = null;
                    return;
                }
                sliding.current = true;
                event.currentTarget.setPointerCapture?.(event.pointerId);
            }
            onScrub(event.clientX, event.clientY, event.currentTarget);
        },
        onPointerUp: (event: PointerEvent<HTMLElement>) => {
            const slid = start.current && sliding.current;
            start.current = null;
            if (!slid) return;
            onScrub(event.clientX, event.clientY, event.currentTarget);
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
