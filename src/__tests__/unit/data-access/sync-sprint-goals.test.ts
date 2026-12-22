import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteTodayPromiseLog } from '@/data-access/promises';
import { syncSprintGoalsWithPromises } from '@/data-access/sprint-goals';

vi.mock('@/lib/db', () => ({ db: {} }));
vi.mock('@/data-access/promises', () => ({ deleteTodayPromiseLog: vi.fn() }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

const saved = [
    { id: 'p1', text: 'Read', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6], weeklyTarget: null },
    { id: 'p2', text: 'Gym', type: 'weekly', scheduleDays: null, weeklyTarget: 3 },
];

const tx = {
    query: {
        sprint: { findFirst: async () => ({ id: 's1' }) },
        sprintGoal: { findMany: async () => [{ id: 'g1', promises: saved }] },
    },
    update: () => ({ set: () => ({ where: async () => undefined }) }),
};

const save = (gymTarget: number) =>
    syncSprintGoalsWithPromises('s1', 'u1', [{
        id: 'g1', goalId: 'goal', goalText: 'Goal',
        promises: [
            { id: 'p1', text: 'Read', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] },
            { id: 'p2', text: 'Gym', type: 'weekly', weeklyTarget: gymTarget },
        ],
    }] as Parameters<typeof syncSprintGoalsWithPromises>[2], tx);

describe('saving an edited experiment', () => {
    beforeEach(() => vi.mocked(deleteTodayPromiseLog).mockClear());

    it("keeps today's ticks when no promise changed", async () => {
        await save(3);
        expect(deleteTodayPromiseLog).not.toHaveBeenCalled();
    });

    it("clears today's tick only for the promise that changed", async () => {
        await save(4);
        expect(vi.mocked(deleteTodayPromiseLog).mock.calls.map(([id]) => id)).toEqual(['p2']);
    });
});
