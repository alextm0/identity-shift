import { beforeEach, describe, expect, it, vi } from 'vitest';
import { closeSprintById } from '@/data-access/sprints';
import { promise, promiseAmount, promiseLog, sprint } from '@/lib/db/schema';

const rows = new Map<unknown, object[]>();
const set = vi.fn();

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('@/data-access/settings', () => ({ getSettings: async () => ({ daysOff: [] }) }));
vi.mock('@/lib/db', () => {
    const read = (table: unknown) => {
        const found = rows.get(table) ?? [];
        const query: object = Object.assign(Promise.resolve(found), { innerJoin: () => query, where: () => query, for: () => query, limit: () => query });
        return query;
    };
    const tx = {
        select: () => ({ from: read }),
        update: () => ({ set: (values: object) => { set(values); return { where: () => ({ returning: async () => [values] }) }; } }),
    };
    return { db: { transaction: (work: (t: typeof tx) => unknown) => work(tx) } };
});

const endedOn = async () => {
    await closeSprintById('s', 'u', 'pause', null, '2026-12-23');
    return set.mock.calls.at(-1)![0].endedOn;
};

describe('the last day of an experiment that is ended today', () => {
    beforeEach(() => {
        rows.clear();
        set.mockClear();
        rows.set(sprint, [{ startDate: new Date('2026-12-14T10:00:00Z'), endDate: new Date('2027-01-10T10:00:00Z') }]);
    });

    it('is yesterday when nothing was done for it today', async () => {
        expect(await endedOn()).toBe('2026-12-22');
    });

    it('notes what was left open today as skipped', async () => {
        rows.set(promise, [{ id: 'write', type: 'daily', kind: 'do' }]);
        await endedOn();
        expect(set.mock.calls[0][0]).toMatchObject({ skippedOn: '2026-12-23' });
    });

    it('is today when something was marked', async () => {
        rows.set(promiseLog, [{ id: 'm' }]);
        expect(await endedOn()).toBe('2026-12-23');
    });

    it('is today when a part of a target was counted, so those minutes stay in it', async () => {
        rows.set(promiseAmount, [{ id: 'a' }]);
        expect(await endedOn()).toBe('2026-12-23');
    });
});
