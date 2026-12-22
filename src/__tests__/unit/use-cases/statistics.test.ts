import { addDays } from 'date-fns';
import { describe, expect, it } from 'vitest';
import type { SprintWithDetails } from '@/lib/types';
import { buildStatistics } from '@/use-cases/statistics';

// Tuesday, December 22
const today = new Date(2026, 11, 22, 21, 0);
const stored = (ago: number) => {
    const d = addDays(today, -ago);
    return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 10));
};
const marks = (ago: number[], promiseId = 'p1') => ago.map((n) => ({ promiseId, date: stored(n), completed: true }));
const sprint = (promise: object, start = 60, end = -10) => ({
    id: 's1', name: 'Pages', startDate: stored(start), endDate: stored(end),
    goals: [{ id: 'g1', promises: [{ id: 'p1', text: 'Write', ...promise }] }],
}) as unknown as SprintWithDetails;
const daily = { type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('statistics', () => {
    it('compares the last 28 days with the 28 before', () => {
        const s = buildStatistics({ today, sprints: [sprint(daily)], logs: [], marks: marks([...range(0, 6), ...range(28, 41)]) });
        expect(s.from).toBe('2026-11-25');
        expect(s.current).toEqual({ kept: 7, target: 28, percent: 25 });
        expect(s.previous).toEqual({ kept: 14, target: 28, percent: 50 });
        expect(s.streak).toEqual({ current: 7, best: 14 });
        expect(s.gaps).toEqual([{ from: '2026-11-25', to: '2026-12-15', days: 21 }]);
    });

    it('has nothing to compare with when no experiment ran before', () => {
        const s = buildStatistics({ today, sprints: [sprint(daily, 2)], logs: [], marks: marks([1]) });
        expect(s.current).toEqual({ kept: 1, target: 3, percent: 33 });
        expect(s.previous.percent).toBeNull();
    });

    it('keeps the row alive until today is over', () => {
        expect(buildStatistics({ today, sprints: [sprint(daily, 5)], logs: [], marks: marks([1, 2, 3]) }).streak).toEqual({ current: 3, best: 3 });
        expect(buildStatistics({ today, sprints: [sprint(daily, 5)], logs: [], marks: marks([2, 3]) }).streak).toEqual({ current: 0, best: 2 });
    });

    it('does not break a row on a day that owed nothing, but does after a week', () => {
        // The weekend of December 19 and 20 is 3 and 2 days ago
        const weekdays = { type: 'daily', scheduleDays: [1, 2, 3, 4, 5] };
        const s = buildStatistics({ today, sprints: [sprint(weekdays, 5)], logs: [], marks: marks([0, 1, 4, 5]) });
        expect(s.streak.current).toBe(4);
        expect(s.gaps).toEqual([]);
        const weekly = { type: 'weekly', weeklyTarget: 2 };
        expect(buildStatistics({ today, sprints: [sprint(weekly, 20)], logs: [], marks: marks([4, 6]) }).streak.current).toBe(2);
        expect(buildStatistics({ today, sprints: [sprint(weekly, 20)], logs: [], marks: marks([10, 12]) }).streak.current).toBe(0);
    });

    it('leaves out experiments that ended before these days', () => {
        expect(buildStatistics({ today, sprints: [sprint(daily, 60, 30)], logs: [], marks: [] }).promises).toEqual([]);
    });

    it('lists the latest days with words, newest first', () => {
        const logs = [
            { date: stored(3), proof: 'Page 40', noticed: null },
            { date: stored(1), proof: ' ', noticed: 'Tired after lunch' },
            { date: stored(2), proof: null, noticed: null },
        ];
        expect(buildStatistics({ today, sprints: [], logs, marks: [] }).notes).toEqual([
            { date: '2026-12-21', proof: null, noticed: 'Tired after lunch' },
            { date: '2026-12-19', proof: 'Page 40', noticed: null },
        ]);
    });
});
