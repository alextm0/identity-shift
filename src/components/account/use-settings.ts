'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { changeSettingsAction } from '@/actions/settings';
import type { UserSettings } from '@/lib/user-settings';

/** The settings on this page. A change shows at once and is saved for all devices, or taken back with a word. */
export function useSettings(initial: UserSettings) {
    const [settings, setSettings] = useState(initial);
    const latest = useRef<Partial<Record<keyof UserSettings, number>>>({});

    const change = async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
        const before = settings[key];
        const turn = (latest.current[key] ?? 0) + 1;
        latest.current[key] = turn;
        setSettings((all) => ({ ...all, [key]: value }));
        let problem = 'Could not save that. Check your connection and try again.';
        try {
            const result = await changeSettingsAction({ [key]: value });
            if (result.success) return;
            problem = result.error;
        } catch {
            // Offline: the same message
        }
        // A newer choice for the same setting has its own answer
        if (latest.current[key] === turn) setSettings((all) => ({ ...all, [key]: before }));
        toast.error(problem);
    };

    return { settings, change };
}
