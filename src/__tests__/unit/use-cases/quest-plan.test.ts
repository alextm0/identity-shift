import { describe, expect, it } from 'vitest';
import { questPlan, type PromisePart } from '@/use-cases/streaks';

const sprint = { startDate: new Date('2026-12-07T10:00:00Z'), endDate: new Date('2027-01-03T10:00:00Z') };
const part = (promise: object) => ({ promise: { id: 'p', ...promise }, sprint }) as unknown as PromisePart;

describe('how far a promise is in its experiment', () => {
    it('counts what was kept inside it against all the times it is promised', () => {
        const kept = new Map([['p', new Set(['2026-12-01', '2026-12-07', '2026-12-08'])]]);
        expect(questPlan([part({ type: 'daily' })], sprint, kept)).toEqual({ kept: 2, planned: 28, from: '2026-12-07', to: '2027-01-03' });
        expect(questPlan([part({ type: 'weekly', weeklyTarget: 3 })], sprint, kept).planned).toBe(12);
    });
});
