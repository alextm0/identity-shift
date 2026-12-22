import { beforeEach, describe, expect, it, vi } from 'vitest';
import { changeSettingsAction, setPromiseLookAction } from '@/actions/settings';
import { setPromiseLook } from '@/data-access/promises';
import { changeSettings } from '@/data-access/settings';
import { getRequiredSession } from '@/lib/auth/server';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/promises');
vi.mock('@/data-access/settings');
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

    it.each([{ dayStartsAt: 12 }, { view: 'moon' }, { admin: true }])('refuses %j', async (change) => {
        expect((await changeSettingsAction(change as never)).success).toBe(false);
        expect(changeSettings).not.toHaveBeenCalled();
    });

    it('saves the look of a promise for the person who is signed in', async () => {
        const look = { color: 'pink', icon: 'book', view: null } as const;
        expect((await setPromiseLookAction({ promiseId: PROMISE, ...look })).success).toBe(true);
        expect(setPromiseLook).toHaveBeenCalledWith('u1', PROMISE, look);
        expect((await setPromiseLookAction({ promiseId: PROMISE, ...look, color: 'url(x)' } as never)).success).toBe(false);
    });
});
