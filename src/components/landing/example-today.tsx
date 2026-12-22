import { addDays, format, getISOWeek, isSameDay } from 'date-fns';
import { DayStrip } from '@/components/today/day-strip';
import { PromiseCards } from '@/components/today/promise-cards';
import { howOften } from '@/use-cases/commitments';
import { daysSinceKept, promiseDays } from '@/use-cases/promise-days';

const TODAY = new Date(2026, 2, 15);
const NOT_LOGGED = [new Date(2026, 2, 12), TODAY];
const START = addDays(TODAY, -19);
const EXPERIMENT = { startDate: START, endDate: addDays(START, 27) };
/** Days since the start on which it was kept. */
const READ = [0, 1, 2, 4, 5, 6, 7, 9, 10, 12, 13, 14, 15, 17, 18];
const WALKED = [1, 3, 6, 8, 11, 13, 15, 17, 19];

const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(TODAY, i - 6);
    const hasLog = !NOT_LOGGED.some((d) => isSameDay(d, date));
    return { date, isToday: i === 6, hasLog, kept: hasLog ? 1 : 0 };
});

const promises = [
    { label: 'Read 10 pages before bed', type: 'daily', kept: READ, unitsThisWeek: 5, weeklyTarget: 7 },
    { label: 'Walk for 20 minutes', type: 'weekly', kept: WALKED, unitsThisWeek: 3, weeklyTarget: 3 },
].map(({ kept, type, ...p }) => {
    const promise = { id: p.label, type, weeklyTarget: p.weeklyTarget };
    const keys = new Set(kept.map((i) => format(addDays(START, i), 'yyyy-MM-dd')));
    return {
        ...p,
        key: p.label,
        howOften: howOften(promise),
        isComplete: p.unitsThisWeek >= p.weeklyTarget,
        days: promiseDays(promise, EXPERIMENT, keys, START, 28, TODAY),
        keptToday: keys.has(format(TODAY, 'yyyy-MM-dd')),
        owedToday: type === 'daily',
        lastKept: daysSinceKept(EXPERIMENT, keys, TODAY),
    };
});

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
                <PromiseCards promises={promises} day={format(TODAY, 'yyyy-MM-dd')} />
            </div>
            <figcaption className="diri-caption text-ink-muted">
                An example: what was kept each day, and how often each promise was kept.
            </figcaption>
        </figure>
    );
}
