import { useSyncExternalStore } from 'react';
import { SIDEBAR_KEY } from './sidebar-bootstrap';

const CHANGED = 'sidebarchange';

const isRail = () => document.documentElement.dataset.sidebar === 'rail';

export function toggleSidebar() {
    const rail = !isRail();
    if (rail) document.documentElement.dataset.sidebar = 'rail';
    else delete document.documentElement.dataset.sidebar;
    try {
        localStorage.setItem(SIDEBAR_KEY, rail ? 'rail' : 'full');
    } catch {
        // Private mode: the choice lasts until the page is closed.
    }
    window.dispatchEvent(new Event(CHANGED));
}

export function useSidebarRail(): boolean {
    return useSyncExternalStore(
        (listener) => {
            window.addEventListener(CHANGED, listener);
            return () => window.removeEventListener(CHANGED, listener);
        },
        isRail,
        () => false,
    );
}
