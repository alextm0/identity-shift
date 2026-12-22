'use client';

import {
    useCallback, useEffect, useRef, useState,
    type ComponentPropsWithRef, type ElementType, type FocusEvent, type PointerEvent, type ReactNode,
} from 'react';
import { Slot } from '@radix-ui/react-slot';
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { SPRING_HOVER } from '@/lib/motion/springs';
import { cn } from '@/lib/utils';

const ITEM = '[data-fluid-hover-item]';
const LIST = '[data-fluid-hover-list]';
const FADE = { duration: 0.11 };

type FluidHoverListProps = {
    className?: string;
    pillClassName?: string;
    pillRadius?: number;
    children: ReactNode;
};

export function FluidHoverList({ className, pillClassName, pillRadius = 9999, children }: FluidHoverListProps) {
    const listRef = useRef<HTMLDivElement>(null);
    const itemRef = useRef<Element | null>(null);
    const [shown, setShown] = useState(false);
    const reduced = useReducedMotion();
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const width = useMotionValue(0);
    const height = useMotionValue(0);
    const opacity = useMotionValue(0);

    const place = useCallback((glide: boolean) => {
        const list = listRef.current;
        const item = itemRef.current;
        if (!list || !item) return;
        const from = list.getBoundingClientRect();
        const to = item.getBoundingClientRect();
        const next = [
            [x, to.left - from.left - list.clientLeft + list.scrollLeft],
            [y, to.top - from.top - list.clientTop + list.scrollTop],
            [width, to.width],
            [height, to.height],
        ] as const;
        for (const [current, value] of next) {
            if (glide) animate(current, value, SPRING_HOVER);
            else current.jump(value);
        }
    }, [x, y, width, height]);

    const hide = useCallback(() => {
        itemRef.current = null;
        if (reduced) opacity.jump(0);
        else animate(opacity, 0, FADE);
    }, [opacity, reduced]);

    const show = (target: EventTarget) => {
        const item = (target as Element).closest(ITEM);
        if (!item || item === itemRef.current || item.closest(LIST) !== listRef.current) return;
        itemRef.current = item;
        // An invisible pill appears in place instead of flying in from where it was.
        place(!reduced && opacity.get() >= 0.05);
        if (reduced) opacity.jump(1);
        else animate(opacity, 1, FADE);
        setShown(true);
    };

    useEffect(() => {
        const list = listRef.current;
        if (!shown || !list) return;
        const follow = () => {
            if (!itemRef.current) return;
            if (itemRef.current.isConnected) place(false);
            else hide();
        };
        list.addEventListener('scroll', follow, true);
        window.addEventListener('resize', follow);
        const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(follow);
        resize?.observe(list);
        const mutation = new MutationObserver(follow);
        mutation.observe(list, { childList: true, subtree: true });
        return () => {
            list.removeEventListener('scroll', follow, true);
            window.removeEventListener('resize', follow);
            resize?.disconnect();
            mutation.disconnect();
        };
    }, [shown, place, hide]);

    const onPointerOver = (event: PointerEvent) => {
        if (event.pointerType !== 'touch') show(event.target);
    };
    const onFocus = (event: FocusEvent) => {
        if (event.target.matches(':focus-visible')) show(event.target);
    };
    const onBlur = (event: FocusEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget)) hide();
    };

    return (
        <div
            ref={listRef}
            data-fluid-hover-list
            className={cn('relative isolate', className)}
            onPointerOver={onPointerOver}
            onPointerLeave={hide}
            onFocus={onFocus}
            onBlur={onBlur}
        >
            {shown && (
                <motion.div
                    aria-hidden="true"
                    data-fluid-hover-pill
                    className={cn('pointer-events-none absolute -z-10', pillClassName)}
                    style={{
                        top: 0, left: 0, margin: 0, borderWidth: 0,
                        borderRadius: pillRadius,
                        backgroundColor: 'var(--fill-hover)',
                        x, y, width, height, opacity,
                    }}
                />
            )}
            {children}
        </div>
    );
}

type FluidHoverItemProps<E extends ElementType> = { as?: E; asChild?: boolean } & ComponentPropsWithRef<E>;

export function FluidHoverItem<E extends ElementType = 'div'>({ as, asChild, ...props }: FluidHoverItemProps<E>) {
    const Component: ElementType = asChild ? Slot : (as ?? 'div');
    return <Component {...props} data-fluid-hover-item="" />;
}
