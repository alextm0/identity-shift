'use client';

import { useEffect } from 'react';

/** How much of the foot of the page the keyboard covers, as --kb-inset, so a sheet can stand on top of it. */
export function useKeyboardInset(element: HTMLElement | null) {
    useEffect(() => {
        const view = window.visualViewport;
        if (!element || !view) return;
        const measure = () => {
            // Zooming in also shrinks the view, and nothing is covered then
            const covered = view.scale > 1.01 ? 0 : Math.max(0, window.innerHeight - view.height - view.offsetTop);
            element.style.setProperty('--kb-inset', `${Math.round(covered)}px`);
        };
        measure();
        view.addEventListener('resize', measure);
        view.addEventListener('scroll', measure);
        return () => {
            view.removeEventListener('resize', measure);
            view.removeEventListener('scroll', measure);
        };
    }, [element]);
}
