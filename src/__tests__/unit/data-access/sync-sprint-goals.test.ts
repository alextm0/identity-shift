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

describe('archived promises while an experiment is edited', () => {
    const ids = (condition: unknown) => {
        // The ids in a drizzle condition, wherever it keeps them
        const found: string[] = [];
        const walk = (value: unknown) => {
            if (Array.isArray(value)) value.forEach(walk);
            else if (value && typeof value === 'object') {
                const { queryChunks, value: inner, encoder } = value as { queryChunks?: unknown[]; value?: unknown; encoder?: unknown };
                if (queryChunks) walk(queryChunks);
                else if (encoder && typeof inner === 'string') found.push(inner);
            }
        };
        walk(condition);
        return found;
    };
    const edit = async (current: object[], goals: object[], today?: string, removed?: string[]) => {
        const deleted: string[] = [], updated: string[] = [], inserted: { text: string; startsOn: string | null }[] = [];
        await syncSprintGoalsWithPromises('s1', 'u1', goals as Parameters<typeof syncSprintGoalsWithPromises>[2], {
            query: {
                sprint: { findFirst: async () => ({ id: 's1', startDate: new Date('2026-12-01T10:00:00Z'), endDate: new Date('2026-12-28T10:00:00Z') }) },
                sprintGoal: { findMany: async () => current },
            },
            delete: () => ({ where: async (condition: unknown) => void deleted.push(...ids(condition)) }),
            update: () => ({ set: () => ({ where: async (condition: unknown) => void updated.push(...ids(condition)) }) }),
            insert: () => ({ values: async (rows: typeof inserted) => void inserted.push(...rows) }),
        }, today, removed);
        return { deleted, updated, inserted };
    };
    const [read, gym] = saved;
    const old = { ...gym, archivedOn: '2026-12-10' };
    const goal = (id: string, promises: object[]) => ({ id, goalId: id, goalText: id, promises });

    it('stay when the form does not send them, and are not changed when it does', async () => {
        expect((await edit([goal('g1', [read, old])], [goal('g1', [read])])).deleted).toEqual([]);
        expect((await edit([goal('g1', [read, old])], [goal('g1', [read, { ...gym, text: 'Changed' }])])).updated).not.toContain('p2');
    });

    it('keep their goal, while the other promises of a removed goal go', async () => {
        const { deleted } = await edit([goal('g1', [read]), goal('g2', [old, { ...read, id: 'p3' }]), goal('g3', [{ ...read, id: 'p4' }])], [goal('g1', [read])], undefined, ['p3', 'p4']);
        expect(deleted.sort()).toEqual(['g3', 'p3']);
    });

    it('goes when the person removed it, but never when it was archived in the meantime', async () => {
        expect((await edit([goal('g1', [read, gym])], [goal('g1', [read])], undefined, ['p2'])).deleted).toEqual(['p2']);
        expect((await edit([goal('g1', [read, old])], [goal('g1', [read])], undefined, ['p2'])).deleted).toEqual([]);
    });

    it('keeps what was added elsewhere while the form was open, and its goal', async () => {
        const newer = { ...read, id: 'p9', text: 'Added on the phone' };
        expect((await edit([goal('g1', [read, newer])], [goal('g1', [read])])).deleted).toEqual([]);
        expect((await edit([goal('g1', [read]), goal('g9', [newer])], [goal('g1', [read])])).deleted).toEqual([]);
        // The goal was removed here and got another promise there
        expect((await edit([goal('g1', [read]), goal('g2', [gym, newer])], [goal('g1', [read])], undefined, ['p2'])).deleted).toEqual(['p2']);
    });

    it('a promise added on the way starts that day, and one added on the first day with the experiment', async () => {
        const added = goal('g1', [read, { ...read, id: undefined, text: 'New' }]);
        const startsOn = async (today: string) => (await edit([goal('g1', [read])], [added], today)).inserted.map((p) => p.startsOn);
        expect([await startsOn('2026-12-10'), await startsOn('2026-12-01'), await startsOn('2026-12-28'), await startsOn('2026-12-29')]).toEqual([['2026-12-10'], [null], ['2026-12-28'], [null]]);
    });
});
