'use client';

import { useId, useState, type FormEvent } from 'react';
import { TreePalm, X } from 'lucide-react';
import { toast } from 'sonner';
import { addDaysOffAction, endDaysOffAction } from '@/actions/settings';
import { DotLoader } from '@/components/motion/dot-loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDay } from '@/lib/date-utils';
import { cn } from '@/lib/utils';
import { MAX_VACATION_NAME, type DayRange } from '@/lib/user-settings';
import { endRange, LONGEST_DAYS_OFF, openRanges, shiftDay } from '@/use-cases/days-off';

/** `thisYear` is left unsaid. */
const datesOf = ({ from, to }: DayRange, thisYear?: string) => {
    const said = (day: string) => formatDay(day, thisYear && !day.startsWith(thisYear) ? 'EEE, MMM d, yyyy' : 'EEE, MMM d');
    return from === to ? said(from) : `${said(from)} to ${said(to)}`;
};

/** Its name over its dates, or only the dates. */
function Vacation({ range, thisYear }: { range: DayRange; thisYear?: string }) {
    return (
        <div className="min-w-0">
            {range.name && <p className="diri-body wrap-anywhere text-ink">{range.name}</p>}
            <p className={cn('tabular-nums', range.name ? 'diri-caption text-ink-secondary' : 'diri-body text-ink')}>{datesOf(range, thisYear)}</p>
        </div>
    );
}

/** Days on which nothing is owed. Only from today on: what was missed stays missed. */
export function DaysOffSettings({ initial, today }: { initial: DayRange[]; today: string }) {
    const id = useId();
    const [daysOff, setDaysOff] = useState(initial);
    const [range, setRange] = useState<DayRange>({ from: today, to: today });
    const [name, setName] = useState('');
    const [saving, setSaving] = useState<string | null>(null);

    const past = daysOff.filter(({ to }) => to < today).sort((a, b) => b.from.localeCompare(a.from));

    // The list comes from the answer itself, because Next.js 16.1 sometimes never shows the page that comes back with it
    const save = async (what: string, send: () => ReturnType<typeof addDaysOffAction>, then?: () => void, undo?: () => void) => {
        if (saving) return;
        setSaving(what);
        let problem = 'Could not save that. Check your connection and try again.';
        try {
            const result = await send();
            if (result.success) {
                setDaysOff(result.data.daysOff);
                then?.();
                return;
            }
            problem = result.error;
        } catch {
            // Offline: the same message
        } finally {
            setSaving(null);
        }
        undo?.();
        toast.error(problem);
    };

    /** It is gone from the list at once, and comes back if the server says no. */
    const remove = (range: DayRange) => {
        const before = daysOff;
        const change = endRange(before, range.from, today);
        if ('problem' in change) return void toast.error(change.problem);
        setDaysOff(change.daysOff);
        void save(range.from, () => endDaysOffAction({ from: range.from }), () => {
            const rest = { ...range, from: range.from < today ? today : range.from };
            toast('Vacation removed', { action: { label: 'Undo', onClick: () => void save('add', () => addDaysOffAction(rest)) } });
        }, () => setDaysOff(before));
    };

    const add = (event: FormEvent) => {
        event.preventDefault();
        const chosen = name.trim();
        void save('add', () => addDaysOffAction(chosen ? { ...range, name: chosen } : range), () => setName(''));
    };

    return (
        <section id="days-off" aria-labelledby={`${id}-title`} className="space-y-6">
            <div className="space-y-3">
                <h2 id={`${id}-title`} className="sr-only">Vacations</h2>
                <p className="diri-body text-ink-secondary">Nothing is owed on these days, and no streak ends.</p>
                {openRanges(daysOff, today).length > 0 && (
                    <ul aria-label="Coming vacations" className="diri-surface-2 divide-y divide-border rounded-2xl">
                        {openRanges(daysOff, today).map((open) => {
                            const running = open.from <= today;
                            return (
                                <li key={open.from} className="flex items-center gap-3 px-4 py-3">
                                    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--chart-3) text-surface-1">
                                        <TreePalm className="size-5" strokeWidth={1.75} />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <Vacation range={open} />
                                        {running && <p className="diri-caption text-status-active-ink">Running now</p>}
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`Remove: ${datesOf(open)}`}
                                        disabled={saving !== null}
                                        onClick={() => remove(open)}
                                        className="size-11 shrink-0 rounded-full"
                                    >
                                        <X className="size-5" strokeWidth={1.75} aria-hidden />
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            <form onSubmit={add} aria-label="New vacation" className="diri-surface-2 space-y-4 rounded-2xl p-4">
                <div className="space-y-2">
                    <Label htmlFor={`${id}-name`} className="block">Name</Label>
                    <Input id={`${id}-name`} value={name} maxLength={MAX_VACATION_NAME} autoComplete="off" placeholder="Summer in Greece" onChange={(e) => setName(e.target.value)} />
                </div>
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
                <Button type="submit" disabled={saving !== null} aria-busy={saving === 'add'} className="w-full sm:w-auto">
                    {saving === 'add' && <DotLoader label="Saving" />} Add vacation
                </Button>
            </form>

            {past.length > 0 && (
                <div className="space-y-3">
                    <h3 className="diri-title text-ink">Past</h3>
                    <ul aria-label="Past vacations" className="diri-surface-2 divide-y divide-border rounded-2xl">
                        {past.map((over) => (
                            <li key={over.from} className="px-4 py-3">
                                <Vacation range={over} thisYear={today.slice(0, 4)} />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    );
}
