'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { bringBackPromiseAction } from '@/actions/promises';
import { Button } from '@/components/ui/button';
import { formatDay } from '@/lib/date-utils';

/** A promise that was put away, with the way back while there is one. */
export function ArchivedPromise({ id, text, archivedOn, canReturn }: { id: string; text: string; archivedOn: string; canReturn: boolean }) {
    // Kept here, because Next.js 16.1 sometimes never shows the page that comes back with an action
    const [isBack, setIsBack] = useState(false);
    const [saving, setSaving] = useState(false);

    const bringBack = async () => {
        setSaving(true);
        let problem = 'Could not save that. Check your connection and try again.';
        try {
            const result = await bringBackPromiseAction({ promiseId: id });
            if (result.success) {
                setIsBack(true);
                return;
            }
            problem = result.error;
        } catch {
            // Offline: the same message
        } finally {
            setSaving(false);
        }
        toast.error(problem);
    };

    return (
        <li className="diri-body flex items-center justify-between gap-4">
            <span className={isBack ? 'min-w-0 wrap-anywhere text-ink' : 'min-w-0 wrap-anywhere text-ink-muted'}>
                {text}
                <span className="diri-caption block tabular-nums text-ink-secondary">
                    {isBack ? 'Back on Today' : `Archived ${formatDay(archivedOn, 'MMMM d')}`}
                </span>
            </span>
            {canReturn && !isBack && (
                <Button type="button" variant="outline" aria-label={`Bring back: ${text}`} disabled={saving} aria-busy={saving} onClick={bringBack} className="shrink-0">
                    Bring back
                </Button>
            )}
        </li>
    );
}
