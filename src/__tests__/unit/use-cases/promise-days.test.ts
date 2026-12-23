import { describe, expect, it } from 'vitest';
import { daysSinceKept, isOwedOn, keptDays, promiseDays, shownWindow } from '@/use-cases/promise-days';

// Tuesday
const now = new Date(2026, 11, 22, 21, 0);
const day = (d: number, month = 11) => new Date(Date.UTC(2026, month, d, 10));
const mark = (d: number, completed = true) => ({ promiseId: 'p1', date: day(d), completed });
const sprint = { startDate: day(17), endDate: day(24) };
const from = new Date(2026, 11, 16);

describe('the squares of a promise', () => {
    it('tells kept, missed, today, future and not owed apart', () => {
        const weekdays = { id: 'p1', type: 'daily', scheduleDays: [1, 2, 3, 4, 5] };
        const kept = keptDays([mark(17), mark(18, false), mark(21)]).get('p1');
        expect(promiseDays(weekdays, sprint, kept, from, 9, now).map((d) => d.state)).toEqual([
            'off', 'kept', 'missed', 'off', 'off', 'kept', 'today', 'future', 'future',
        ]);
    });

    it('has no today for an experiment that is over', () => {
        const over = { startDate: day(17), endDate: day(20) };
        expect(promiseDays({ id: 'p1', type: 'daily' }, over, undefined, new Date(2026, 11, 20), 3, now).map((d) => d.state)).toEqual(['missed', 'off', 'off']);
    });

    it('never calls a day of a weekly promise missed', () => {
        const states = promiseDays({ id: 'p1', type: 'weekly', weeklyTarget: 3 }, sprint, new Set(['2026-12-22']), from, 8, now).map((d) => d.state);
        expect(states).toEqual(['off', 'off', 'off', 'off', 'off', 'off', 'kept', 'future']);
    });

    it('shows a short experiment whole and the last 28 days of a long one', () => {
        expect(shownWindow(sprint, now)).toEqual({ from: new Date(2026, 11, 17), count: 8 });
        expect(shownWindow({ startDate: day(1, 8), endDate: day(31) }, now)).toEqual({ from: new Date(2026, 10, 25), count: 28 });
    });

    it('counts from the last kept day, or from the start when there is none', () => {
        expect(daysSinceKept(sprint, new Set(['2026-12-19']), now)).toEqual({ days: 3, off: 0, ever: true });
        expect(daysSinceKept(sprint, undefined, now)).toEqual({ days: 5, off: 0, ever: false });
        expect(daysSinceKept({ startDate: day(26), endDate: day(30) }, undefined, now)).toEqual({ days: 0, off: 0, ever: false });
    });
});

describe('what is owed', () => {
    it('counts the last day of an experiment at any hour', () => {
        const daily = { type: 'daily' };
        expect([new Date(2026, 11, 23, 9, 30), new Date(2026, 11, 24, 0, 5), new Date(2026, 11, 24, 23, 59)].map((at) => isOwedOn(daily, sprint, at))).toEqual([true, true, true]);
        expect(isOwedOn(daily, sprint, new Date(2026, 11, 25, 0, 5))).toBe(false);
        expect(isOwedOn(daily, sprint, new Date(2026, 11, 16, 23, 0))).toBe(false);
    });
});
