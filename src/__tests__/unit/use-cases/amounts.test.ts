import { describe, expect, it } from 'vitest';
import { amountSteps } from '@/use-cases/amounts';
import { stateOf, withMark, type PromiseCardData } from '@/components/today/promise-card';

describe('amountSteps', () => {
    it('counts small targets one by one and big ones in handfuls', () => {
        expect(amountSteps(3)).toEqual([1]);
        expect(amountSteps(8)).toEqual([1, 5]);
        expect(amountSteps(30)).toEqual([5, 15]);
        expect(amountSteps(90)).toEqual([10, 30]);
        expect(amountSteps(500)).toEqual([50, 100]);
        expect(amountSteps(10000)).toEqual([500, 2000]);
    });
});

describe('a counted card', () => {
    const card = {
        kind: 'do', target: 30, amountToday: 0, keptToday: false, brokenToday: false, type: 'daily',
        isComplete: false, days: [], week: [], weeks: [], streak: { current: 0, best: 0, unit: 'day' },
        unitsThisWeek: 0, weeklyTarget: 7, owedToday: true, lastKept: { days: 0, ever: false },
    } as unknown as PromiseCardData;

    it('keeps the number while the day stays open', () => {
        const part = withMark(card, '2026-12-23', 'none', 10);
        expect(part.amountToday).toBe(10);
        expect(part.keptToday).toBe(false);
        expect(stateOf(part)).not.toBe(stateOf(card));
    });
});
