import { describe, expect, it } from 'vitest';
import { keptDays, type PromiseMark } from '@/use-cases/promise-days';
import { promiseWeeks, stripDays, weekProgress } from '@/use-cases/today';

// Tuesday
const now = new Date(2026, 11, 22, 21, 0);
const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const mark = (d: number, completed = true) => ({ promiseId: 'p1', date: day(d), completed });
const daily = { id: 'p1', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
const sprint = { startDate: day(1), endDate: day(31) };

const progress = (marks: PromiseMark[], ran: typeof sprint, on: Date) => weekProgress([{ promise: daily, sprint: ran }], keptDays(marks), on);

describe('the week on Today', () => {
    it('starts on Monday, so eight kept days in a row are not 8 of 7', () => {
        const marks = [15, 16, 17, 18, 19, 20, 21, 22].map((d) => mark(d));
        expect(progress(marks, sprint, now)).toMatchObject({ kept: 2, target: 7 });
    });

    it('counts Sunday as the last day of the week', () => {
        const sunday = new Date(2026, 11, 27, 23, 30);
        expect(progress([mark(20), mark(21), mark(27)], sprint, sunday).kept).toBe(2);
    });

    it('only asks for the days the experiment runs', () => {
        expect(progress([], { startDate: day(25), endDate: day(31) }, now).target).toBe(3);
        expect(progress([], { startDate: day(1), endDate: day(20) }, now)).toMatchObject({ target: 0, progress: 0 });
    });
});

describe('the last days on Today', () => {
    it('tells a day with nothing kept from a day with something kept', () => {
        const strip = stripDays(3, [{ date: day(20) }, { date: day(21) }], [mark(20), mark(21, false)], now);
        expect(strip.map(({ hasLog, kept, isToday }) => ({ hasLog, kept, isToday }))).toEqual([
            { hasLog: true, kept: 1, isToday: false },
            { hasLog: true, kept: 0, isToday: false },
            { hasLog: false, kept: 0, isToday: true },
        ]);
    });
});

describe('a person who has just begun', () => {
    const before = (parts: Parameters<typeof stripDays>[4], logs: { date: Date }[] = []) => stripDays(3, logs, [], now, parts).map((d) => Boolean(d.before));

    it('has quiet days before their first experiment', () => {
        expect(before([{ promise: daily, sprint: { startDate: day(22), endDate: day(31) } }])).toEqual([true, true, false]);
    });

    it('keeps what was logged earlier, and never quiets today', () => {
        expect(before([{ promise: daily, sprint: { startDate: day(22), endDate: day(31) } }], [{ date: day(21) }])).toEqual([true, false, false]);
        expect(before([{ promise: daily, sprint: { startDate: day(23), endDate: day(31) } }])).toEqual([true, true, false]);
    });
});

describe('the count on a card', () => {
    const parts = (promise: typeof daily & { weeklyTarget?: number }) => [{ promise, sprint }];

    it('does not ask for tomorrow yet, as the week page does not', () => {
        // Tuesday: Monday and today are owed, the other five days are not
        expect(weekProgress(parts(daily), keptDays([mark(21), mark(22)]), now)).toMatchObject({ kept: 2, target: 7, soFar: 2 });
        expect(promiseWeeks(parts(daily), sprint, keptDays([mark(22)]), now).at(-1)).toMatchObject({ kept: 1, target: 2 });
        expect(promiseWeeks(parts(daily), sprint, keptDays([]), now)[0].target).toBe(6); // a past week is whole
    });

    it('keeps the whole number of a promise of some times a week', () => {
        const gym = { ...daily, type: 'weekly', weeklyTarget: 3 };
        expect(weekProgress(parts(gym), keptDays([]), now)).toMatchObject({ target: 3, soFar: 3 });
    });
});
