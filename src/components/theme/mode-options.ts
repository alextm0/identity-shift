import type { ThemeMode } from '@/lib/theme/types';

export const MODE_OPTIONS: readonly { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'auto', label: 'Auto' },
];
