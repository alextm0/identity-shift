import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { finishDayAction, markPromiseAction } from '@/actions/daily-logs';
import { BlockerTag } from '@/lib/blockers';
import { finishDay, markPromise } from '@/data-access/daily-logs';
import { getSprints } from '@/data-access/sprints';
import { getRequiredSession } from '@/lib/auth/server';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/sprints');
vi.mock('@/data-access/daily-logs');
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: async () => new Date() }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn((fn) => fn) }));

const MINE = '550e8400-e29b-41d4-a716-446655440000';
const NOT_MINE = '550e8400-e29b-41d4-a716-446655440001';
const at = (days: number) => new Date(Date.now() + days * 86_400_000);
const tap = (promiseId: string, date: Date, mark: 'kept' | 'broken' | 'none' = 'kept') => markPromiseAction({ promiseId, date, mark });

describe('marking a promise on Today', () => {
    afterEach(() => vi.useRealTimers());

    beforeEach(() => {
        // These tests use the clock as a stored day, and from 20:00 UTC on a time counts as the next day
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00Z') });
        vi.clearAllMocks();
        vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'u1' } } as never);
        vi.mocked(getSprints).mockResolvedValue([
            { id: 's1', active: true, startDate: at(-3), endDate: at(20), goals: [{ id: 'g1', promises: [{ id: MINE }] }] },
        ] as never);
    });

    it('saves it under the experiment and goal it belongs to', async () => {
        const date = at(-1);
        expect((await tap(MINE, date)).success).toBe(true);
        expect(markPromise).toHaveBeenCalledWith('u1', { promiseId: MINE, place: { sprintId: 's1', mainGoalId: 'g1' }, date, mark: 'kept' });
    });

    it('refuses a promise of someone else, a coming day and a day before the start', async () => {
        for (const [id, days] of [[NOT_MINE, 0], [MINE, 2], [MINE, -6]] as const) {
            expect((await tap(id, at(days))).success).toBe(false);
        }
        expect(markPromise).not.toHaveBeenCalled();
    });

    it('can still fill in a day of an experiment that has ended', async () => {
        vi.mocked(getSprints).mockResolvedValue([
            { id: 'now', active: true, startDate: at(-1), endDate: at(20), goals: [] },
            { id: 'old', active: false, startDate: at(-9), endDate: at(-2), goals: [{ id: 'g1', promises: [{ id: MINE }] }] },
        ] as never);
        expect((await tap(MINE, at(-4), 'broken')).success).toBe(true);
        expect(markPromise).toHaveBeenCalledWith('u1', expect.objectContaining({ place: { sprintId: 'old', mainGoalId: 'g1' }, mark: 'broken' }));
        expect((await tap(MINE, at(0))).success).toBe(false);
    });

    it('finishing the day counts as clean only what should be avoided on that day', async () => {
        const goals = [{ id: 'g1', promises: [
            { id: 'read', kind: 'do', type: 'daily' }, { id: 'phone', kind: 'avoid', type: 'daily' },
            { id: 'other-day', kind: 'avoid', type: 'daily', scheduleDays: [(new Date().getUTCDay() + 3) % 7] },
        ] }];
        vi.mocked(getSprints).mockResolvedValue([{ id: 's1', active: true, startDate: at(-3), endDate: at(20), goals }] as never);
        const date = at(0);
        expect(await finishDayAction({ date, energy: 4, win: ' first snow ', noticed: ' calm ', blockerTag: BlockerTag.TIME })).toMatchObject({ success: true, data: { clean: ['phone'] } });
        expect(finishDay).toHaveBeenCalledWith('u1', { sprintId: 's1', mainGoalId: 'g1' }, { date, energy: 4, win: 'first snow', noticed: 'calm', blockerTag: 'time', clean: ['phone'], others: {} });
    });

    it('knows the same thing to avoid in the experiment that ended today', async () => {
        const goal = (id: string, promises: object[]) => [{ id, promises }];
        vi.mocked(getSprints).mockResolvedValue([
            { id: 'next', active: true, startDate: at(0), endDate: at(20), goals: goal('g2', [{ id: MINE, seriesId: 'phone', text: 'Phone', kind: 'avoid', type: 'daily' }, { id: 'read2', seriesId: 'read', text: 'Read', kind: 'do', type: 'daily' }]) },
            { id: 'old', active: false, startDate: at(-9), endDate: at(0), goals: goal('g1', [{ id: 'phone1', seriesId: 'phone', text: 'phone ', kind: 'avoid', type: 'daily' }, { id: 'read1', seriesId: 'read', text: 'Read', kind: 'do', type: 'daily' }]) },
        ] as never);
        const others = { [MINE]: ['phone1'], phone1: [MINE] };
        await finishDayAction({ date: at(0), energy: 4, win: '', noticed: '' });
        expect(finishDay).toHaveBeenLastCalledWith('u1', expect.anything(), expect.objectContaining({ clean: [MINE], others }));
        await tap(MINE, at(0), 'broken');
        expect(markPromise).toHaveBeenLastCalledWith('u1', expect.objectContaining({ promiseId: MINE, mark: 'broken', others: ['phone1'] }));
    });

    it('finishing a day off says nothing about what should be avoided', async () => {
        const date = at(0);
        const day = date.toISOString().slice(0, 10);
        const goals = [{ id: 'g1', promises: [{ id: 'phone', kind: 'avoid', type: 'daily' }] }];
        vi.mocked(getSprints).mockResolvedValue([{ id: 's1', active: true, startDate: at(-3), endDate: at(20), goals, daysOff: [{ from: day, to: day }] }] as never);
        expect(await finishDayAction({ date, energy: 4, win: '', noticed: '' })).toMatchObject({ success: true, data: { clean: [] } });
        expect(finishDay).toHaveBeenLastCalledWith('u1', { sprintId: 's1', mainGoalId: 'g1' }, expect.objectContaining({ clean: [] }));
    });

    it('finishes a day on which nothing is running', async () => {
        vi.mocked(getSprints).mockResolvedValue([]);
        expect((await finishDayAction({ date: at(0), energy: 2, win: '', noticed: '' })).success).toBe(true);
        expect(finishDay).toHaveBeenCalledWith('u1', null, expect.objectContaining({ energy: 2, clean: [] }));
    });
});
