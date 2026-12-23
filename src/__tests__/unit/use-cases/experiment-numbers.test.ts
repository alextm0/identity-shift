import { describe, expect, it } from 'vitest';
import { calculateSprintSummary } from '@/use-cases/sprint-summary';
import { calculateWeekTotal, sprintsOfWeek } from '@/use-cases/week-total';

const at = (d: number) => new Date(`2026-12-${d}T10:00:00Z`);
const experiment = (id: string, from: number, to: number, promise: object) => ({
    id, name: id, active: true, startDate: at(from), endDate: at(to),
    goals: [{ id: `g-${id}`, goalId: 'y', goalText: 'Goal', promises: [{ kind: 'do', ...promise }] }],
}) as never;
const kept = (promiseId: string, d: number) => ({ promiseId, date: at(d), completed: true });

const stretch = experiment('old', 14, 22, { id: 'stretch', text: 'Stretch', type: 'weekly', weeklyTarget: 2 });
const read = experiment('new', 23, 31, { id: 'read', text: 'Read', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] });

describe('the numbers of one experiment', () => {
    it('does not let extra days of one week hide a missed week', () => {
        const marks = [14, 15, 16, 17].map((d) => kept('stretch', d));
        const summary = calculateSprintSummary([], stretch, marks as never, at(23));
        expect(summary.goalSummaries[0].promises[0]).toMatchObject({ actual: 2, target: 4 });
    });
});

describe('the week', () => {
    it('counts every experiment that ran in it', () => {
        const week = Array.from({ length: 7 }, (_, i) => `2026-12-${21 + i}`);
        const ran = sprintsOfWeek([read, stretch], week);
        expect(ran.map((s) => s.id)).toEqual(['old', 'new']);
        const total = calculateWeekTotal([], ran, [kept('stretch', 21), kept('read', 23)] as never, week, new Date(2026, 11, 23, 12))!;
        expect(total.goalSummaries.map((g) => g.goalId)).toEqual(['g-old', 'g-new']);
        expect(total.totalPromisesKept).toBe(2);
        expect(total.totalPromisesTarget).toBe(2 + 5); // two stretches, and reading from Wednesday to Sunday
    });
});
