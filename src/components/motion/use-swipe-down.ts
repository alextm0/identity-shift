'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { rubberBand, shouldDismiss, velocityOf, type Sample } from '@/lib/motion/gestures';

export const PHONE = '(max-width: 47.99rem)';
/** Things that are dragged themselves, or scroll by their own rules. */
const OWN_GESTURE = '[data-no-swipe], [role="slider"], input[type="range"], canvas, textarea';
const SLOP = 6;
const BACK = 'cubic-bezier(0.16, 1, 0.3, 1)';

type Options = {
    onDismiss: () => void;
    /** There is something to lose: the sheet gives a little and comes back. */
    keep?: boolean;
    /** What darkens the page behind, which clears as the sheet leaves. */
    backdrop?: RefObject<HTMLElement | null>;
    /** Only the handle pulls, for a sheet that is full of things to drag. */
    handleOnly?: boolean;
    /** For a sheet its owner takes away at once: it slides off first, for this many milliseconds. */
    slideOff?: number;
};

/** A sheet on a phone follows a finger that pulls it down, and leaves when it is let go far or fast enough. */
export function useSwipeDown(sheet: HTMLElement | null, options: Options) {
    const latest = useRef(options);
    useEffect(() => {
        latest.current = options;
    });

    useEffect(() => {
        if (!sheet) return;
        let start: { x: number; y: number; handle: boolean } | null = null;
        let pulling = false;
        let offset = 0;
        let samples: Sample[] = [];

        const scrolledDown = (from: Element) => {
            for (let element: Element | null = from; element; element = element === sheet ? null : element.parentElement) {
                if (element.scrollTop > 0) return true;
            }
            return false;
        };

        const settle = () => {
            sheet.style.transition = `translate 320ms ${BACK}`;
            sheet.style.translate = '';
            const shade = latest.current.backdrop?.current;
            if (shade) {
                shade.style.transition = 'opacity 200ms';
                shade.style.opacity = '';
            }
        };

        const begin = (event: TouchEvent) => {
            const target = event.target as Element;
            if (event.touches.length !== 1 || !window.matchMedia?.(PHONE).matches) return;
            const handle = !!target.closest('[data-sheet-handle]');
            if (!handle && (latest.current.handleOnly || target.closest(OWN_GESTURE) || scrolledDown(target))) return;
            const { clientX: x, clientY: y } = event.touches[0];
            start = { x, y, handle };
            pulling = false;
            offset = 0;
            samples = [{ at: performance.now(), value: 0 }];
        };

        const move = (event: TouchEvent) => {
            if (!start) return;
            // A second finger means zooming
            if (event.touches.length > 1) {
                if (pulling) settle();
                start = null;
                return;
            }
            const dx = event.touches[0].clientX - start.x;
            const dy = event.touches[0].clientY - start.y;
            // Held back from the first pixel, or Safari starts to scroll and will not let go
            const downwards = dy > 0 && dy >= Math.abs(dx);
            if ((pulling || downwards || start.handle) && event.cancelable) event.preventDefault();
            if (!pulling) {
                if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
                // Sideways is not for us, and upwards is reading on, except by the handle
                if (Math.abs(dx) > Math.abs(dy) || (dy < 0 && !start.handle)) {
                    start = null;
                    return;
                }
                pulling = true;
                sheet.style.transition = 'none';
            }
            offset = dy < 0 ? rubberBand(dy, 24) : latest.current.keep ? rubberBand(dy, 56) : dy;
            samples.push({ at: performance.now(), value: dy });
            sheet.style.translate = `0 ${Math.round(offset)}px`;
            const shade = latest.current.backdrop?.current;
            if (shade && sheet.offsetHeight) {
                shade.style.transition = 'none';
                shade.style.opacity = String(Math.max(0, 1 - Math.max(0, offset) / sheet.offsetHeight));
            }
        };

        const end = () => {
            const wasPulling = start && pulling;
            start = null;
            if (!wasPulling) return;
            samples.push({ at: performance.now(), value: samples.at(-1)!.value });
            const { keep, onDismiss, slideOff } = latest.current;
            if (keep || !shouldDismiss(offset, velocityOf(samples), sheet.offsetHeight)) return settle();
            if (slideOff) {
                sheet.style.transition = `translate ${slideOff}ms cubic-bezier(0.7, 0, 0.84, 0)`;
                sheet.style.translate = '0 100%';
                setTimeout(onDismiss, slideOff);
            } else onDismiss();
            // Its owner may refuse to close it, for instance while something is being saved
            setTimeout(() => {
                if (sheet.isConnected && sheet.dataset.state !== 'closed') settle();
            }, 360);
        };

        const cancel = () => {
            const wasPulling = start && pulling;
            start = null;
            if (wasPulling) settle();
        };

        sheet.addEventListener('touchstart', begin, { passive: true });
        sheet.addEventListener('touchmove', move, { passive: false });
        sheet.addEventListener('touchend', end);
        sheet.addEventListener('touchcancel', cancel);
        return () => {
            sheet.removeEventListener('touchstart', begin);
            sheet.removeEventListener('touchmove', move);
            sheet.removeEventListener('touchend', end);
            sheet.removeEventListener('touchcancel', cancel);
        };
    }, [sheet]);
}
