'use client';

import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { addDaysOffAction, endDaysOffAction } from '@/actions/settings';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDay } from '@/lib/date-utils';
import type { DayRange } from '@/lib/user-settings';
import { LONGEST_DAYS_OFF, openRanges, shiftDay } from '@/use-cases/days-off';

const nameOf = ({ from, to }: DayRange) =>
    from === to ? formatDay(from, 'EEE, MMM d') : `${formatDay(from, 'EEE, MMM d')} to ${formatDay(to, 'EEE, MMM d')}`;

/** Days on which nothing is owed. Only from today on: what was missed stays missed. */
export function DaysOffSettings({ initial, today }: { initial: DayRange[]; today: string }) {
    const id = useId();
    const [daysOff, setDaysOff] = useState(initial);
    const [range, setRange] = useState<DayRange>({ from: today, to: today });
    const [saving, setSaving] = useState<string | null>(null);

    // The list comes from the answer itself, because Next.js 16.1 sometimes never shows the page that comes back with it
    const save = async (what: string, send: () => ReturnType<typeof addDaysOffAction>) => {
        if (saving) return;
        setSaving(what);
        let problem = 'Could not save that. Check your connection and try again.';
        try {
            const result = await send();
            if (result.success) {
                setDaysOff(result.data.daysOff);
                return;
            }
            problem = result.error;
        } catch {
            // Offline: the same message
        } finally {
            setSaving(null);
        }
        toast.error(problem);
    };

    const add = (event: FormEvent) => {
        event.preventDefault();
        void save('add', () => addDaysOffAction(range));
    };

    return (
        <section id="days-off" aria-labelledby={`${id}-title`} className="scroll-mt-6 space-y-3">
            <div className="space-y-1">
                <h2 id={`${id}-title`} className="diri-title text-ink">Days off</h2>
                <p className="diri-body text-ink-secondary">Nothing is owed on these days, and no streak ends.</p>
            </div>
            <div className="diri-surface-2 divide-y divide-border rounded-2xl">
                {openRanges(daysOff, today).map((open) => {
                    const running = open.from <= today;
                    return (
                        <div key={open.from} className="flex items-center justify-between gap-4 px-4 py-3">
                            <p className="diri-body min-w-0 tabular-nums text-ink">{nameOf(open)}</p>
                            <Button
                                type="button"
                                variant="outline"
                                aria-label={`${running ? 'Back today' : 'Remove'}: ${nameOf(open)}`}
                                aria-busy={saving === open.from}
                                disabled={saving !== null}
                                onClick={() => save(open.from, () => endDaysOffAction({ from: open.from }))}
                                className="shrink-0"
                            >
                                {running ? 'Back today' : 'Remove'}
                            </Button>
                        </div>
                    );
                })}
                <form onSubmit={add} className="space-y-4 p-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="min-w-0 space-y-2">
                            <Label htmlFor={`${id}-from`} className="block">First day</Label>
                            <Input
                                id={`${id}-from`}
                                type="date"
                                required
                                min={today}
                                value={range.from}
                                onChange={({ target: { value: from } }) => setRange(({ to }) => ({ from, to: to < from ? from : to }))}
                                className="min-w-0 appearance-none tabular-nums"
                            />
                        </div>
                        <div className="min-w-0 space-y-2">
                            <Label htmlFor={`${id}-to`} className="block">Last day</Label>
                            <Input
                                id={`${id}-to`}
                                type="date"
                                required
                                min={range.from || today}
                                max={range.from ? shiftDay(range.from, LONGEST_DAYS_OFF - 1) : undefined}
                                value={range.to}
                                onChange={({ target: { value: to } }) => setRange(({ from }) => ({ from, to }))}
                                className="min-w-0 appearance-none tabular-nums"
                            />
                        </div>
                    </div>
                    <Button type="submit" disabled={saving !== null} aria-busy={saving === 'add'}>
                        {saving === 'add' && <DotLoader label="Saving" />} Add days off
                    </Button>
                </form>
            </div>
        </section>
    );
}
