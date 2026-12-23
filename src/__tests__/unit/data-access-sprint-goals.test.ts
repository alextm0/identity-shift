import { describe, expect, it, vi } from 'vitest';
import { syncSprintGoalsWithPromises } from '@/data-access/sprint-goals';

vi.mock('@/lib/db', () => ({ db: {} }));

describe('editing an experiment', () => {
    it("refuses a goal that is not one of its own, before anything is written", async () => {
        const write = vi.fn();
        const tx = {
            query: {
                sprint: { findFirst: async () => ({ id: 'mine' }) },
                sprintGoal: { findMany: async () => [{ id: 'own', promises: [] }] },
            },
            update: write, delete: write, insert: write,
        };
        const goals = [{ id: 'someone-elses', goalId: 'g', goalText: 'x', promises: [] }];
        await expect(syncSprintGoalsWithPromises('mine', 'u1', goals as never, tx)).rejects.toThrow('not part of this experiment');
        expect(write).not.toHaveBeenCalled();
    });
});
