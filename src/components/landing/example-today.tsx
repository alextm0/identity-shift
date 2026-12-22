import { addDays, format, getISOWeek, isSameDay } from 'date-fns';
import { DayStrip } from '@/components/today/day-strip';
import { WeekPromises } from '@/components/today/week-promises';

const TODAY = new Date(2026, 2, 15);
const NOT_LOGGED = [new Date(2026, 2, 7), new Date(2026, 2, 12), TODAY];

const days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(TODAY, i - 13);
    const hasLog = !NOT_LOGGED.some((d) => isSameDay(d, date));
    return { date, isToday: i === 13, hasLog, kept: hasLog ? 1 : 0 };
});

const promises = [
    { label: 'Read 10 pages before bed', unitsThisWeek: 4, weeklyTarget: 7 },
    { label: 'Walk for 20 minutes', unitsThisWeek: 3, weeklyTarget: 3 },
].map((p) => ({
    ...p,
    key: p.label,
    progress: (p.unitsThisWeek / p.weeklyTarget) * 100,
    isComplete: p.unitsThisWeek >= p.weeklyTarget,
}));

/** A picture of the Today screen. Inert: its days would lead into an app the visitor is not signed in to. */
export function ExampleToday() {
    return (
        <figure className="space-y-3">
            <div inert className="diri-shadow-1 space-y-7 rounded-2xl border border-border bg-surface-1 p-4 select-none sm:p-7">
                <div>
                    <p className="diri-title text-ink">{format(TODAY, 'EEEE, MMMM d')}</p>
                    <p className="diri-body text-ink-secondary">
                        Week {getISOWeek(TODAY)}. Read before bed, day 20 of 28
                    </p>
                </div>
                <DayStrip days={days} />
                <WeekPromises promises={promises} />
            </div>
            <figcaption className="diri-caption text-ink-muted">
                An example: what was kept each day, and how often each promise was kept.
            </figcaption>
        </figure>
    );
}
