import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDaysOffAction, changeSettingsAction, endDaysOffAction, setPromiseLookAction } from '@/actions/settings';
import { setPromiseLook } from '@/data-access/promises';
import { changeDaysOff, changeSettings } from '@/data-access/settings';
import { getRequiredSession } from '@/lib/auth/server';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/promises');
vi.mock('@/data-access/settings');
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: async () => new Date(2026, 11, 23, 9, 30) }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn((fn) => fn) }));

const PROMISE = '550e8400-e29b-41d4-a716-446655440000';

describe('settings', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'u1' } } as never);
    });

    it('saves only what changed', async () => {
        expect((await changeSettingsAction({ dayStartsAt: 4 })).success).toBe(true);
        expect(changeSettings).toHaveBeenCalledWith('u1', { dayStartsAt: 4 });
    });

    it.each([{ dayStartsAt: 12 }, { view: 'moon' }, { admin: true }, { daysOff: [] }])('refuses %j', async (change) => {
        expect((await changeSettingsAction(change as never)).success).toBe(false);
        expect(changeSettings).not.toHaveBeenCalled();
    });

    it('takes days off only from the person\'s own today on', async () => {
        const saved = [{ from: '2026-12-25', to: '2026-12-26' }];
        vi.mocked(changeDaysOff).mockImplementation(async (_user, rule) => rule(saved));
        expect(await addDaysOffAction({ from: '2026-12-23', to: '2026-12-24' }))
            .toMatchObject({ success: true, data: { daysOff: [{ from: '2026-12-23', to: '2026-12-24' }, ...saved] } });
        expect(changeDaysOff).toHaveBeenCalledWith('u1', expect.any(Function));
        expect(await addDaysOffAction({ from: '2026-12-22', to: '2026-12-24' })).toMatchObject({ success: false, error: 'Days off can only start today or later.' });
        expect(await addDaysOffAction({ from: '2026-12-26', to: '2026-12-28' })).toMatchObject({ success: false, error: 'Some of these days are already off.' });
        expect(await endDaysOffAction({ from: '2026-12-25' })).toMatchObject({ success: true, data: { daysOff: [] } });
    });

    it('refuses days that do not exist', async () => {
        for (const range of [{ from: '2027-02-30', to: '2027-03-01' }, { from: 'soon', to: 'later' }, { from: '2027-01-05', to: '2027-01-04' }]) {
            expect((await addDaysOffAction(range)).success).toBe(false);
        }
        expect(changeDaysOff).not.toHaveBeenCalled();
    });

    it('saves the look of a promise for the person who is signed in', async () => {
        const look = { color: 'pink', icon: 'book', view: null } as const;
        expect((await setPromiseLookAction({ promiseId: PROMISE, ...look })).success).toBe(true);
        expect(setPromiseLook).toHaveBeenCalledWith('u1', PROMISE, look);
        expect((await setPromiseLookAction({ promiseId: PROMISE, ...look, color: 'url(x)' } as never)).success).toBe(false);
    });
});
