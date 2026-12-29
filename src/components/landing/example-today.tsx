import { addDays, differenceInCalendarDays, format, getISOWeek } from 'date-fns';
import { TodayBoard } from '@/components/today/today-board';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';
import { howOften } from '@/use-cases/commitments';
import { daysSinceKept, isOwedOn, promiseDays } from '@/use-cases/promise-days';
import { dayStreak, promiseStreak } from '@/use-cases/streaks';
import { isDueToday, promiseWeeks, stripDays, weekProgress } from '@/use-cases/today';

const TODAY = new Date(2026, 2, 15);
const START = addDays(TODAY, -19);
const EXPERIMENT = { startDate: START, endDate: addDays(START, 27) };
const DAY = format(TODAY, 'yyyy-MM-dd');
const KEY = (day: number) => format(addDays(START, day), 'yyyy-MM-dd');

/** `kept` holds the days since the start on which it was kept. */
const PROMISES = [
    { text: 'Read 10 pages before bed', type: 'daily', weeklyTarget: null, kept: [0, 1, 2, 4, 5, 6, 7, 9, 10, 12, 13, 14, 15, 17, 18] },
    { text: 'Walk for 20 minutes', type: 'weekly', weeklyTarget: 3, kept: [1, 3, 6, 8, 11, 13, 15, 17, 19] },
].map(({ kept, ...promise }) => ({ promise: { ...promise, id: promise.text }, keys: new Set(kept.map(KEY)) }));

const parts = PROMISES.map(({ promise }) => ({ promise, sprint: EXPERIMENT }));
const kept = new Map(PROMISES.map(({ promise, keys }) => [promise.id, keys]));
const marks = PROMISES.flatMap(({ promise, keys }) =>
    [...keys].map((key) => ({ promiseId: promise.id, date: `${key}T10:00:00Z`, completed: true })));
const logs = marks.map(({ date }) => ({ date }));

const promises = PROMISES.map(({ promise, keys }, index) => {
    const week = weekProgress([parts[index]], kept, TODAY);
    return {
        key: promise.id,
        label: promise.text,
        look: promiseLook(promise, index),
        kind: 'do' as const,
        howOften: howOften(promise),
        unitsThisWeek: week.kept,
        weeklyTarget: week.target,
        isComplete: week.kept >= week.target,
        days: promiseDays(promise, EXPERIMENT, keys, START, 28, TODAY),
        week: promiseDays(promise, EXPERIMENT, keys, addDays(TODAY, -6), 7, TODAY),
        weeks: promiseWeeks([parts[index]], EXPERIMENT, kept, TODAY),
        streak: promiseStreak(promise, parts, kept, TODAY),
        keptToday: keys.has(DAY),
        brokenToday: false,
        owedToday: isOwedOn(promise, EXPERIMENT, TODAY),
        dueToday: isDueToday(promise, EXPERIMENT, week, TODAY),
        lastKept: daysSinceKept(EXPERIMENT, keys, TODAY),
    };
});

/** A picture of the Today screen. Inert: its days would lead into an app the visitor is not signed in to. */
export function ExampleToday() {
    return (
        <figure className="flex flex-col gap-3">
            <div inert className="diri-shadow-1 diri-glow flex flex-col gap-6 rounded-2xl border border-border bg-surface-1 p-4 select-none sm:p-8">
                <div>
                    <p className="diri-title text-ink">{format(TODAY, 'EEEE, MMMM d')}</p>
                    <p className="diri-body text-ink-secondary">
                        Week {getISOWeek(TODAY)}. Read before bed, day {differenceInCalendarDays(TODAY, START) + 1} of 28
                    </p>
                </div>
                <TodayBoard
                    promises={promises}
                    strip={stripDays(7, logs, marks, TODAY, parts)}
                    streak={dayStreak(parts, kept, TODAY)}
                    day={DAY}
                    settings={DEFAULT_SETTINGS}
                    line={{ energy: null, win: '', noticed: '', more: false }}
                />
            </div>
            <figcaption className="diri-caption text-ink-muted">
                An example: what was kept each day, and how often each promise was kept.
            </figcaption>
        </figure>
    );
}
