import { addDays, format } from 'date-fns';
import { describe, expect, it } from 'vitest';
import { keptTotal } from '@/use-cases/kept-total';
import { dayStreak, promiseHistory, promiseStreak } from '@/use-cases/streaks';
import { isDueToday, stripDays } from '@/use-cases/today';

// Tuesday, December 22
const now = new Date(2026, 11, 22, 21, 0);
const ago = (n: number) => format(addDays(now, -n), 'yyyy-MM-dd');
const stored = (n: number) => `${ago(n)}T10:00:00Z`;
const kept = (days: Record<string, number[]>) =>
    new Map(Object.entries(days).map(([id, list]) => [id, new Set(list.map(ago))]));
const daily = (id: string, text = 'Write', scheduleDays = [0, 1, 2, 3, 4, 5, 6]) => ({ id, seriesId: text.trim().toLowerCase(), text, type: 'daily', scheduleDays });
const weekly = (id: string, weeklyTarget: number) => ({ id, seriesId: 'gym', text: 'Gym', type: 'weekly', weeklyTarget });
const run = (from: number, to: number) => ({ startDate: stored(from), endDate: stored(to) });

describe('the history of a promise', () => {
    const known = { logged: new Set<string>(), broken: new Map() };

    it('goes back through the experiments it went on in, to the last day planned', () => {
        const parts = [{ promise: daily('old'), sprint: run(10, 4) }, { promise: daily('new'), sprint: run(3, -2) }];
        const days = promiseHistory(parts, parts[1].sprint, kept({ old: [10], new: [1] }), now, known);
        expect(days[0]).toEqual({ key: ago(10), state: 'kept' });
        expect(days.find((d) => d.key === ago(1))).toEqual({ key: ago(1), state: 'kept' });
        expect(days.at(-1)).toEqual({ key: ago(-2), state: 'future' });
        expect(days).toHaveLength(13);
    });

    it('stops a year back, as far as marks are read', () => {
        const parts = [{ promise: daily('long'), sprint: run(500, 0) }];
        const days = promiseHistory(parts, parts[0].sprint, kept({}), now, known);
        expect(days).toHaveLength(365);
    });
});

describe('streaks', () => {
    it('counts today on top of the run before it', () => {
        const parts = [{ promise: daily('a'), sprint: run(10, -10) }];
        expect(dayStreak(parts, kept({ a: [1, 2, 3] }), now)).toEqual({ before: 3, current: 3, best: 3 });
        expect(dayStreak(parts, kept({ a: [0, 1, 2, 3] }), now)).toEqual({ before: 3, current: 4, best: 4 });
        expect(dayStreak([], kept({}), now)).toEqual({ before: 0, current: 0, best: 0 });
    });

    it('goes on when the same promise continues in a new experiment', () => {
        const parts = [
            { promise: daily('old', 'write '), sprint: run(10, 4) },
            { promise: daily('new'), sprint: run(3, -10) },
            { promise: daily('other', 'Read'), sprint: run(3, -10) },
        ];
        const marks = kept({ old: [6, 5, 4], new: [3, 2, 1] });
        expect(promiseStreak(parts[1].promise, parts, marks, now)).toMatchObject({ before: 6, unit: 'day' });
        expect(promiseStreak(parts[2].promise, parts, marks, now).current).toBe(0);
    });

    it('counts weeks for a promise that is owed a few times a week', () => {
        const parts = [{ promise: weekly('a', 2), sprint: run(22, -10) }]; // since Monday, November 30
        const three = [22, 21, 14, 12, 8, 4]; // two in each of the three weeks
        expect(promiseStreak(parts[0].promise, parts, kept({ a: three }), now)).toEqual({ before: 3, current: 3, best: 3, unit: 'week' });
        expect(promiseStreak(parts[0].promise, parts, kept({ a: [...three, 1, 0] }), now).current).toBe(4);
        expect(promiseStreak(parts[0].promise, parts, kept({ a: [22, 21, 14, 8, 4] }), now)).toMatchObject({ before: 1, best: 1 });
    });

    it('asks a weekly promise once in the week in which it goes on in a new experiment', () => {
        // The first ends on Wednesday, December 16, and the next one starts the day after
        const parts = [{ promise: weekly('old', 3), sprint: run(22, 6) }, { promise: { ...weekly('new', 3), text: 'gym ' }, sprint: run(5, -10) }];
        const marks = kept({ old: [22, 21, 20, 15, 14, 13, 8], new: [5, 3] });
        expect(promiseStreak(parts[1].promise, parts, marks, now)).toMatchObject({ before: 3, best: 3 });
        expect(keptTotal(parts, marks, addDays(now, -8), addDays(now, -2))).toMatchObject({ kept: 3, target: 3 });
        // Two different promises are still asked for separately
        const other = [parts[0], { ...parts[1], promise: { ...weekly('new', 3), seriesId: 'swim', text: 'Swim' } }];
        expect(keptTotal(other, marks, addDays(now, -8), addDays(now, -2)).target).toBe(6);
    });
});

describe('what today asks for', () => {
    it('is a daily promise on its days, and a weekly one only when the week needs it', () => {
        const sprint = run(10, -20);
        expect(isDueToday(daily('a'), sprint, { kept: 0, target: 7 }, now)).toBe(true);
        expect(isDueToday(daily('a', 'Write', [1]), sprint, { kept: 0, target: 1 }, now)).toBe(false);
        expect(isDueToday(weekly('a', 3), sprint, { kept: 0, target: 3 }, now)).toBe(false);
        expect(isDueToday(weekly('a', 6), sprint, { kept: 0, target: 6 }, now)).toBe(true);
        // The experiment ends tomorrow
        expect(isDueToday(weekly('a', 2), run(10, -1), { kept: 0, target: 2 }, now)).toBe(true);
        expect(isDueToday(daily('a'), run(10, 1), { kept: 0, target: 0 }, now)).toBe(false);
    });

    it('counts what was owed on each of the last days', () => {
        const parts = [{ promise: daily('a'), sprint: run(1, -5) }, { promise: weekly('b', 3), sprint: run(1, -5) }];
        const marks = [{ promiseId: 'b', date: stored(1), completed: true }];
        expect(stripDays(3, [], marks, now, parts).map(({ kept: k, due }) => [k, due])).toEqual([[0, 0], [1, 2], [0, 1]]);
    });
});
