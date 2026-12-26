import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { daysAway } from '@/use-cases/away';
import { howOften } from '@/use-cases/commitments';
import { promisesOnDay, sprintOnDay } from '@/use-cases/day';
import { promiseDays } from '@/use-cases/promise-days';
import { isDueToday, promiseWeeks, stripDays } from '@/use-cases/today';

const now = new Date(2026, 11, 22, 21, 0); // Tuesday
const day = (d: number) => new Date(Date.UTC(2026, 11, d, 10));
const key = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
const sprint = { startDate: day(14), endDate: day(31) };
const phone = { id: 'phone', type: 'daily', kind: 'avoid' };
const read = { id: 'read', type: 'daily', kind: 'do' };

describe('something to avoid', () => {
    const marks = [
        { promiseId: 'phone', date: day(19), completed: true },
        { promiseId: 'phone', date: day(20), completed: false },
    ];
    const known = { logged: new Set([key(18), key(19), key(20)]), broken: new Set([key(20)]) };

    it('is clean or broken only when somebody said so, and unknown otherwise', () => {
        const states = promiseDays(phone, sprint, new Set([key(19)]), new Date(2026, 11, 18), 5, now, known).map((d) => d.state);
        expect(states).toEqual(['unknown', 'kept', 'missed', 'unknown', 'today']);
    });

    it('turns today into a miss as soon as it happened', () => {
        const [today] = promiseDays(phone, sprint, undefined, now, 1, now, { logged: new Set([key(22)]), broken: new Set([key(22)]) });
        expect(today.state).toBe('missed');
    });

    it('never asks for anything today, and only counts against a day once it happened', () => {
        expect(isDueToday(phone, sprint, { kept: 0, target: 7 }, now)).toBe(false);
        const strip = stripDays(5, [], marks, now, [{ promise: phone, sprint }]);
        expect(strip.map(({ kept, due }) => [kept, due])).toEqual([[0, 0], [1, 1], [0, 1], [0, 0], [0, 0]]);
    });
});

describe('something to do', () => {
    it('is missed on a day with a record, and unknown on a day without one', () => {
        const states = promiseDays(read, sprint, new Set([key(18)]), new Date(2026, 11, 18), 4, now, { logged: new Set([key(18), key(19)]) }).map((d) => d.state);
        expect(states).toEqual(['kept', 'missed', 'unknown', 'unknown']);
    });

    it('has one bar for each week, the first one only as long as it ran', () => {
        const ran = { startDate: day(17), endDate: day(31) };
        const bars = promiseWeeks([{ promise: read, sprint: ran }], ran, new Map([['read', new Set([key(17), key(18), key(21)])]]), now);
        expect(bars.map(({ kept, target, isCurrent }) => [kept, target, isCurrent])).toEqual([[2, 4, false], [1, 7, true]]);
    });
});

describe('the words for how often', () => {
    it('names the days', () => {
        const chosen = (scheduleDays: number[]) => howOften({ type: 'daily', scheduleDays });
        expect([chosen([5, 1, 2, 3, 4]), chosen([0, 6]), chosen([3, 1]), chosen([])]).toEqual(['Weekdays', 'Weekends', 'Mon, Wed', 'Every day']);
    });
});

describe('the experiment of a day', () => {
    const goals = (id: string) => [{ id: `g-${id}`, promises: [{ id, type: 'daily', scheduleDays: [1] }] }];
    const all = [
        { id: 'old', active: false, startDate: day(1), endDate: day(14), goals: goals('old') },
        { id: 'open', active: true, startDate: day(14), endDate: day(31), goals: goals('open') },
    ] as never[];

    it('finds the one that ran, and the open one when both did', () => {
        expect([key(3), key(14), key(20)].map((d) => (sprintOnDay(all, d) as { id: string } | undefined)?.id)).toEqual(['old', 'open', 'open']);
        expect(sprintOnDay(all, '2026-11-30')).toBeUndefined();
    });

    it('has only the promises of that weekday', () => {
        expect(promisesOnDay(all[1], key(21)).map((p) => p.id)).toEqual(['open']); // Monday
        expect(promisesOnDay(all[1], key(22))).toEqual([]);
        expect(promisesOnDay(undefined, key(22))).toEqual([]);
    });
});

describe('coming back after some empty days', () => {
    const logs = (...days: number[]) => days.map((d) => ({ date: day(d) }));

    it('asks from two empty days on, and still does after today is written', () => {
        expect(daysAway(logs(20), [sprint], now)).toEqual([]);
        expect(daysAway(logs(19), [sprint], now)).toEqual([key(20), key(21)]);
        expect(daysAway(logs(19, 22), [sprint], now)).toEqual([key(20), key(21)]);
    });

    it('goes back seven days at most, and not before the experiment began', () => {
        expect(daysAway(logs(1), [{ startDate: day(1), endDate: day(31) }], now)).toHaveLength(7);
        expect(daysAway([], [{ startDate: day(20), endDate: day(31) }], now)).toEqual([key(20), key(21)]);
    });

    it('keeps asking about the other days while they are being filled in', () => {
        // A fixed midday: by the real clock, the count changed with the hour the test ran at
        const today = new Date(2026, 11, 22, 12, 0);
        vi.useFakeTimers({ toFake: ['Date'], now: today });
        onTestFinished(() => void vi.useRealTimers());
        // Stored days are at 10:00 UTC, whatever the zone
        const stored = (ago: number) => day(22 - ago);
        const onDay = (ago: number) => ({ date: stored(ago), createdAt: stored(ago) });
        const running = [{ startDate: stored(20), endDate: stored(-5) }];
        const all = daysAway([onDay(5)], running, today);
        expect(all).toHaveLength(4);
        const filled = { date: stored(1), createdAt: today }; // yesterday, written now
        expect(daysAway([onDay(5), filled], running, today)).toEqual(all.slice(0, 3));
    });

    it('never goes further back than seven days of the calendar', () => {
        const ended = { startDate: day(1), endDate: day(5) };
        expect(daysAway(logs(2), [ended], now)).toEqual([]);
    });

    it('does not ask about days on which nothing was running', () => {
        expect(daysAway(logs(10), [{ startDate: day(1), endDate: day(10) }], now)).toEqual([]);
        expect(daysAway([], [], now)).toEqual([]);
    });
});
