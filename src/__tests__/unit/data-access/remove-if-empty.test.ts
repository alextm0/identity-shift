import { describe, expect, it, vi } from 'vitest';
import { removeIfEmpty } from '@/data-access/daily-logs';

vi.mock('@/lib/db', () => ({ db: {} }));

const blank = {
    id: 'd', userId: 'u', sprintId: null, date: new Date('2026-12-14'), energy: null, mainGoalId: 'g', blockerTag: null,
    sleepHours: null, mainFocusCompleted: null, morningGapMin: null, distractionMin: null, priorities: null, proofOfWork: null,
    win: null, drain: null, note: null, proof: null, noticed: null, createdAt: new Date(), updatedAt: new Date(),
};

const run = async (day: object) => {
    const remove = vi.fn(() => ({ where: vi.fn() }));
    const none = { findFirst: async () => undefined };
    await removeIfEmpty({ query: { promiseLog: none, promiseAmount: none }, delete: remove } as never, 'u', day as never);
    return remove.mock.calls.length > 0;
};

describe('a day left after its marks are gone', () => {
    it('is removed when it holds nothing', async () => {
        expect(await run(blank)).toBe(true);
    });

    it.each([['sleepHours', 7], ['mainFocusCompleted', false], ['morningGapMin', 0], ['distractionMin', 40], ['win', 'a walk'], ['energy', 3]])(
        'stays when it holds %s', async (column, value) => {
            expect(await run({ ...blank, [column]: value })).toBe(false);
        });
});
