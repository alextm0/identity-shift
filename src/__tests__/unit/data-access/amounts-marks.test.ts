import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markPromise, saveDailyAudit } from '@/data-access/daily-logs';
import { dailyLog, promiseAmount, promiseLog } from '@/lib/db/schema';

/** One promise on one day: its amount and its mark, as the two tables would hold them. */
const saved = vi.hoisted(() => ({ amount: null as number | null, mark: null as boolean | null }));

vi.mock('next/cache', () => ({ unstable_cache: vi.fn((fn) => fn) }));
vi.mock('@/lib/db', () => {
    const day = { id: 'd1', date: new Date('2026-12-23'), sprintId: 's1' };
    const tx = {
        select: () => ({ from: () => ({ where: () => ({ for: async () => [] }) }) }),
        query: {
            dailyLog: { findFirst: async () => day },
            promiseAmount: { findFirst: async () => (saved.amount === null ? undefined : { amount: saved.amount }) },
            promiseLog: { findFirst: async () => (saved.mark === null ? undefined : { completed: saved.mark }) },
        },
        update: () => ({ set: () => ({ where: async () => {} }) }),
        insert: (table: unknown) => ({
            values: (row: { amount?: number; completed?: boolean }) => ({
                onConflictDoUpdate: async () => {
                    if (table === promiseAmount) saved.amount = row.amount!;
                    if (table === promiseLog) saved.mark = row.completed!;
                },
            }),
        }),
        delete: (table: unknown) => ({
            where: async () => {
                if (table === promiseAmount) saved.amount = null;
                if (table === promiseLog) saved.mark = null;
                expect(table).not.toBe(dailyLog);
            },
        }),
    };
    return { db: { transaction: (run: (t: typeof tx) => unknown) => run(tx) } };
});

const date = new Date('2026-12-23T10:00:00Z');
const add = (more: number) => markPromise('u1', { promiseId: 'p1', place: { sprintId: 's1', mainGoalId: 'g1' }, date, mark: 'none', amount: { add: more, target: 30 } });
const tick = (completed: boolean) => saveDailyAudit('u1', null, { date, promiseCompletions: { p1: completed } }, { p1: 30 });

describe('the amount and the mark of a counted promise', () => {
    beforeEach(() => Object.assign(saved, { amount: null, mark: null }));

    it('adds to what is saved, and keeps the promise when that reaches the target', async () => {
        expect(await add(10)).toBe(10);
        expect(saved).toEqual({ amount: 10, mark: null });
        expect(await add(25)).toBe(35);
        expect(saved).toEqual({ amount: 35, mark: true });
    });

    it('never takes back a promise that was kept without a number', async () => {
        saved.mark = true;
        expect(await add(10)).toBe(40);
        expect(saved).toEqual({ amount: 40, mark: true });
    });

    it('takes a full amount away when the day form unticks it', async () => {
        Object.assign(saved, { amount: 30, mark: true });
        await tick(false);
        expect(saved).toEqual({ amount: null, mark: false });
    });

    it('leaves a partial amount alone when the day form says it was not kept', async () => {
        saved.amount = 10;
        await tick(false);
        expect(saved).toEqual({ amount: 10, mark: false });
    });

    it('makes the amount whole when the day form ticks it', async () => {
        saved.amount = 10;
        await tick(true);
        expect(saved).toEqual({ amount: 30, mark: true });
    });
});
