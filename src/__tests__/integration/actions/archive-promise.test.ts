import { beforeEach, describe, expect, it, vi } from 'vitest';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { changeArchive } from '@/data-access/promises';
import { getRequiredSession } from '@/lib/auth/server';
import { NotFoundError } from '@/lib/errors';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/promises');
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: async () => new Date(2026, 11, 23, 0, 30) }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn((fn) => fn) }));

const saved = (promises: { id: string; archivedOn?: string }[], answered = false) =>
    vi.mocked(changeArchive).mockImplementation(async (_user, _id, _today, rule) => rule(promises, answered));

describe('archiving a promise', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'u1' } } as never);
    });

    it('is from the person\'s own today on, and for their own promises', async () => {
        saved([{ id: 'a' }, { id: 'b' }]);
        expect(await archivePromiseAction({ promiseId: 'a' })).toMatchObject({ success: true, data: { archivedOn: '2026-12-23' } });
        expect(changeArchive).toHaveBeenCalledWith('u1', 'a', '2026-12-23', expect.any(Function));
        saved([{ id: 'a' }, { id: 'b' }], true);
        expect(await archivePromiseAction({ promiseId: 'a' })).toMatchObject({ data: { archivedOn: '2026-12-24' } });
    });

    it('says why it is not possible', async () => {
        saved([{ id: 'a' }]);
        expect(await archivePromiseAction({ promiseId: 'a' })).toMatchObject({ success: false, error: 'This is the only promise left. End the experiment instead.' });
        vi.mocked(changeArchive).mockRejectedValue(new NotFoundError('That promise is not part of a running experiment'));
        expect(await archivePromiseAction({ promiseId: 'other' })).toMatchObject({ success: false, error: 'That promise is not part of a running experiment' });
    });

    it('is undone', async () => {
        saved([{ id: 'a', archivedOn: '2026-12-22' }, { id: 'b' }]);
        expect(await bringBackPromiseAction({ promiseId: 'a' })).toMatchObject({ success: true, data: { archivedOn: null } });
        saved([{ id: 'a', archivedOn: '2026-12-21' }, { id: 'b' }]);
        expect((await bringBackPromiseAction({ promiseId: 'a' })).success).toBe(false);
    });
});
