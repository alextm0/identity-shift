'use client';

import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { rubberBand, tick } from '@/lib/motion/gestures';
import { SPRING_SHEET } from '@/lib/motion/springs';

/** Swipes from the very edge belong to the phone, to go back a page. */
const EDGE = 24;
const OWN_GESTURE = '[data-no-swipe], [role="slider"], input, textarea';

export type Side = 'right' | 'left';

type Options = {
    /** What a swipe towards the right does. Without it the thing only gives a little that way. */
    right?: () => void;
    left?: () => void;
    farEnough?: number;
};

/**
 * A finger pushing something sideways. It follows, and doing something needs a push of `farEnough`.
 * Fingers and pens only, and never from the edge of the screen. Put `touch-pan-y touch-pinch-zoom` on the element.
 */
export function useSwipeSideways({ right, left, farEnough = 88 }: Options) {
    const x = useMotionValue(0);
    const reduced = useReducedMotion();
    const [side, setSide] = useState<Side | null>(null);
    const [armed, setArmed] = useState(false);
    const start = useRef<{ x: number; y: number; id: number } | null>(null);
    const sliding = useRef(false);
    const ready = useRef<Side | null>(null);
    const swallow = useRef(false);

    const arm = (value: Side | null) => {
        if (ready.current === value) return;
        ready.current = value;
        if (value) tick();
        setArmed(value !== null);
    };

    const back = () => {
        arm(null);
        if (reduced) {
            x.jump(0);
            setSide(null);
        } else animate(x, 0, SPRING_SHEET).then(() => setSide(null));
    };

    const finish = () => {
        const slid = start.current && sliding.current;
        start.current = null;
        return Boolean(slid);
    };

    const handlers = {
        onPointerDown: (event: PointerEvent<HTMLElement>) => {
            if (event.pointerType === 'mouse' || event.clientX < EDGE || event.clientX > window.innerWidth - EDGE) return;
            // The first finger only, and only on what is really inside: React passes on events from portals too
            if (!event.isPrimary || !event.currentTarget.contains(event.target as Node)) return;
            if ((event.target as Element).closest(OWN_GESTURE)) return;
            start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
            sliding.current = false;
        },
        onPointerMove: (event: PointerEvent<HTMLElement>) => {
            const from = start.current;
            if (!from || from.id !== event.pointerId) return;
            const dx = event.clientX - from.x;
            const dy = Math.abs(event.clientY - from.y);
            if (!sliding.current) {
                if (dy > 10 && dy >= Math.abs(dx)) start.current = null;
                if (Math.abs(dx) <= 12 || Math.abs(dx) <= dy * 1.4) return;
                sliding.current = true;
                event.currentTarget.setPointerCapture?.(event.pointerId);
            }
            const towards: Side = dx > 0 ? 'right' : 'left';
            const offered = towards === 'right' ? right : left;
            const far = Math.abs(dx);
            x.set(!offered ? rubberBand(dx, 24) : far <= farEnough ? dx : Math.sign(dx) * (farEnough + rubberBand(far - farEnough, 48)));
            setSide(towards);
            arm(offered && far >= farEnough ? towards : null);
        },
        onPointerUp: () => {
            if (!finish()) return;
            // A finger that slid must not also press what it was lifted from
            swallow.current = true;
            setTimeout(() => (swallow.current = false), 0);
            const chosen = ready.current === 'right' ? right : ready.current === 'left' ? left : undefined;
            back();
            chosen?.();
        },
        onPointerCancel: () => {
            if (finish()) back();
        },
        onClickCapture: (event: MouseEvent) => {
            if (!swallow.current || event.detail === 0) return;
            swallow.current = false;
            event.preventDefault();
            event.stopPropagation();
        },
    };

    return { x, side, armed, handlers };
}
