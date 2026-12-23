import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { finishDay, markPromise, saveDailyAudit } from '@/data-access/daily-logs';
import { promiseLog } from '@/lib/db/schema';

/** The marks of one day. "phone1" is in the experiment that ended, "phone2" is the same promise in the next one. */
const saved = vi.hoisted(() => ({ marks: {} as Record<string, boolean>, dayDeleted: false }));

vi.mock('next/cache', () => ({ unstable_cache: vi.fn((fn) => fn) }));
vi.mock('@/lib/db', () => {
    const day = { id: 'd1', date: new Date('2026-12-23'), sprintId: 's2', energy: null };
    const ids = (where: SQL) => new PgDialect().sqlToQuery(where).params.filter((param) => String(param).startsWith('phone')) as string[];
    const tx = {
        select: () => ({ from: () => ({ where: () => ({ for: async () => [] }) }) }),
        query: {
            dailyLog: { findFirst: async () => day },
            promiseAmount: { findFirst: async () => undefined },
            promiseLog: {
                findFirst: async () => Object.keys(saved.marks)[0],
                findMany: async ({ where }: { where: SQL }) => ids(where).filter((id) => saved.marks[id] === false).map((promiseId) => ({ promiseId })),
            },
        },
        update: (table: unknown) => ({ set: (row: { completed: boolean }) => ({ where: async (where: SQL) => {
            if (table === promiseLog) for (const id of ids(where)) if (id in saved.marks) saved.marks[id] = row.completed;
        } }) }),
        insert: () => ({
            values: (rows: { promiseId: string; completed: boolean } | { promiseId: string; completed: boolean }[]) => ({
                onConflictDoUpdate: async () => { for (const row of [rows].flat()) saved.marks[row.promiseId] = row.completed; },
                onConflictDoNothing: async () => { for (const row of [rows].flat()) saved.marks[row.promiseId] ??= row.completed; },
            }),
        }),
        delete: (table: unknown) => ({ where: async (where: SQL) => {
            if (table === promiseLog) saved.marks = Object.fromEntries(Object.entries(saved.marks).filter(([id]) => !ids(where).includes(id)));
            else if ('energy' in (table as object)) saved.dayDeleted = true;
        } }),
    };
    return { db: { transaction: (run: (t: typeof tx) => unknown) => run(tx) } };
});

const date = new Date('2026-12-23T10:00:00Z');
const others = { phone1: ['phone2'], phone2: ['phone1'] };
const finish = () => finishDay('u1', null, { date, clean: ['phone2'], others });
const tap = (mark: 'broken' | 'none') => markPromise('u1', { promiseId: 'phone2', place: { sprintId: 's2', mainGoalId: 'g2' }, date, mark, others: others.phone2 });

describe('something to avoid that went on in a new experiment on the same day', () => {
    beforeEach(() => Object.assign(saved, { marks: {}, dayDeleted: false }));

    it('is not called clean by finishing the day when it happened before it went on', async () => {
        saved.marks = { phone1: false };
        await finish();
        expect(saved.marks).toEqual({ phone1: false });
        await saveDailyAudit('u1', null, { date, promiseCompletions: {}, clean: ['phone2'], others });
        expect(saved.marks).toEqual({ phone1: false });
    });

    it('is called clean when it did not happen, or when nobody said anything', async () => {
        await finish();
        expect(saved.marks).toEqual({ phone2: true });
        saved.marks = { phone1: true };
        await finish();
        expect(saved.marks).toEqual({ phone1: true, phone2: true });
    });

    it('does not stay clean in the one that ended when it happens afterwards, and is again when that is taken back', async () => {
        saved.marks = { phone1: true, phone2: true };
        await tap('broken');
        expect(saved.marks).toEqual({ phone1: false, phone2: false });
        await tap('none');
        expect(saved.marks).toEqual({ phone1: true });
        expect(saved.dayDeleted).toBe(false);
    });

    it('gets no answer in the one that ended when it had none there', async () => {
        await tap('broken');
        expect(saved.marks).toEqual({ phone2: false });
    });
});
