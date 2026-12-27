import { describe, expect, it } from 'vitest';
import { calculateSprintSummary } from '@/use-cases/sprint-summary';
import { buildWeek } from '@/use-cases/period';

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
        const week = buildWeek({ records: [], sprints: [read, stretch], marks: [kept('stretch', 21), kept('read', 23)], today: '2026-12-23' }, '2026-12-21');
        expect(week.promises.map((p) => p.id).sort()).toEqual(['read', 'stretch']);
        expect(week.total).toMatchObject({ kept: 2, target: 2 + 5 }); // two stretches, and reading from Wednesday to Sunday
    });
});

describe('a weekly promise that was archived and added again', () => {
    const gym = (id: string, extra: object) => ({ id, seriesId: 'gym', kind: 'do', text: 'Gym', type: 'weekly', weeklyTarget: 3, ...extra });
    const once = {
        id: 'e', name: 'e', active: true, startDate: at(14), endDate: at(20),
        goals: [{ id: 'g', goalId: 'y', goalText: 'Goal', promises: [gym('first', { archivedOn: '2026-12-16' }), gym('again', { startsOn: '2026-12-16' })] }],
    } as never;

    it('is asked for once in that week, as on the week page', () => {
        const summary = calculateSprintSummary([], once, [16, 17, 18].map((d) => kept('again', d)) as never, at(23));
        expect([summary.totalPromisesKept, summary.totalPromisesTarget]).toEqual([3, 3]);
        expect([summary.goalSummaries[0].totalKept, summary.goalSummaries[0].totalTarget]).toEqual([3, 3]);
    });
});
