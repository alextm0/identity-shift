import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markPromiseAction } from '@/actions/daily-logs';
import { markPromise } from '@/data-access/daily-logs';
import { getActiveSprints } from '@/data-access/sprints';
import { getRequiredSession } from '@/lib/auth/server';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/sprints');
vi.mock('@/data-access/daily-logs');
vi.mock('@/lib/user-time-zone', () => ({ getUserTimeZone: async () => 'Europe/Bucharest' }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn((fn) => fn) }));

const MINE = '550e8400-e29b-41d4-a716-446655440000';
const NOT_MINE = '550e8400-e29b-41d4-a716-446655440001';
const at = (days: number) => new Date(Date.now() + days * 86_400_000);
const tap = (promiseId: string, date: Date, completed = true) => markPromiseAction({ promiseId, date, completed });

describe('marking a promise on Today', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'u1' } } as never);
        vi.mocked(getActiveSprints).mockResolvedValue([
            { id: 's1', startDate: at(-3), endDate: at(20), goals: [{ id: 'g1', promises: [{ id: MINE }] }] },
        ] as never);
    });

    it('saves it under the experiment and goal it belongs to', async () => {
        const date = at(-1);
        expect((await tap(MINE, date)).success).toBe(true);
        expect(markPromise).toHaveBeenCalledWith('u1', { promiseId: MINE, sprintId: 's1', sprintGoalId: 'g1', date, kept: true });
    });

    it('refuses a promise of someone else, a coming day and a day before the start', async () => {
        for (const [id, days] of [[NOT_MINE, 0], [MINE, 2], [MINE, -6]] as const) {
            expect((await tap(id, at(days))).success).toBe(false);
        }
        expect(markPromise).not.toHaveBeenCalled();
    });
});
