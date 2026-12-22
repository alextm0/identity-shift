import { useSyncExternalStore } from 'react';

const noSubscription = () => () => {};
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** How this computer writes its shortcut key. */
export function useModKey(): '⌘' | 'Ctrl' {
    return useSyncExternalStore(noSubscription, isApple, () => false) ? '⌘' : 'Ctrl';
}
