import { describe, expect, it, vi } from 'vitest';

// What an earlier release left in the cache: no days off
vi.mock('next/cache', () => ({ unstable_cache: () => async () => ({ dayStartsAt: 3, view: 'week' }) }));
vi.mock('@/lib/db', () => ({ db: {} }));

describe('getSettings', () => {
    it('fills in what a cached value from an earlier release lacks', async () => {
        const { getSettings } = await import('@/data-access/settings');
        const settings = await getSettings('u');
        expect(settings.daysOff).toEqual([]);
        expect(settings.dayStartsAt).toBe(3);
    });
});
