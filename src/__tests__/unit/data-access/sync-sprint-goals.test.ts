import { describe, expect, it, vi } from 'vitest';
import { syncSprintGoalsWithPromises } from '@/data-access/sprint-goals';

vi.mock('@/lib/db', () => ({ db: {} }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));

const saved = [
    { id: 'p1', text: 'Read', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6], weeklyTarget: null },
    { id: 'p2', text: 'Gym', type: 'weekly', scheduleDays: null, weeklyTarget: 3 },
];

const remove = vi.fn(() => ({ where: async () => undefined }));
const tx = {
    delete: remove,
    query: {
        sprint: { findFirst: async () => ({ id: 's1' }) },
        sprintGoal: { findMany: async () => [{ id: 'g1', promises: saved }] },
    },
    update: () => ({ set: () => ({ where: async () => undefined }) }),
};

const save = (gymTarget: number, text: string) =>
    syncSprintGoalsWithPromises('s1', 'u1', [{
        id: 'g1', goalId: 'goal', goalText: 'Goal',
        promises: [
            { id: 'p1', text, type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] },
            { id: 'p2', text: 'Gym', type: 'weekly', weeklyTarget: gymTarget },
        ],
    }] as Parameters<typeof syncSprintGoalsWithPromises>[2], tx);

describe('saving an edited experiment', () => {
    it('deletes nothing when promises are only reworded or changed', async () => {
        await save(4, 'Read a book');
        expect(remove).not.toHaveBeenCalled();
    });
});
