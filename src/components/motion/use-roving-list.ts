'use client';

import { useCallback, useState, type KeyboardEvent } from 'react';

type RovingListOptions = {
    count: number;
    loop?: boolean;
    onConfirm?: (index: number) => void;
    initialIndex?: number;
};

const clamp = (index: number, count: number) => (count > 0 ? Math.min(Math.max(index, 0), count - 1) : -1);

/** One highlighted index for a list, moved by both the keyboard and the pointer. */
export function useRovingList({ count, loop = true, onConfirm, initialIndex = 0 }: RovingListOptions) {
    const [index, setIndex] = useState(initialIndex);
    const activeIndex = clamp(index, count);

    const setActiveIndex = useCallback((next: number) => setIndex(clamp(next, count)), [count]);

    const move = (step: number) =>
        setIndex((current) => {
            const next = clamp(current, count) + step;
            return loop ? (next + count) % count : clamp(next, count);
        });

    const onKeyDown = (event: KeyboardEvent) => {
        if (count === 0 || event.nativeEvent.isComposing) return;
        if (event.key === 'ArrowDown') move(1);
        else if (event.key === 'ArrowUp') move(-1);
        else if (event.key === 'Home') setIndex(0);
        else if (event.key === 'End') setIndex(count - 1);
        else if (event.key === 'Enter' && onConfirm) onConfirm(activeIndex);
        else return;
        event.preventDefault();
    };

    const getItemProps = (itemIndex: number) => ({
        onPointerEnter: () => setActiveIndex(itemIndex),
        'data-active': itemIndex === activeIndex ? true : undefined,
    });

    return { activeIndex, setActiveIndex, onKeyDown, getItemProps };
}
