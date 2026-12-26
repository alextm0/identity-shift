import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPromiseNotesAction, setPromiseNoteAction } from '@/actions/notes';
import { getPromiseNotes, setPromiseNote } from '@/data-access/notes';
import { getSprints } from '@/data-access/sprints';
import { getRequiredSession } from '@/lib/auth/server';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/notes');
vi.mock('@/data-access/sprints');
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: async () => new Date(2026, 11, 23, 9, 30) }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn((fn) => fn) }));

const OLD = '550e8400-e29b-41d4-a716-446655440000';
const NEW = '550e8400-e29b-41d4-a716-446655440001';
const promise = (id: string, seriesId: string | null) => ({ id, seriesId, text: 'Read', type: 'daily', kind: 'do' });
// The same promise in two experiments, the first one older
const sprints = [
    { id: 's2', startDate: new Date('2026-12-01T10:00:00Z'), endDate: new Date('2026-12-28T10:00:00Z'), goals: [{ promises: [promise(NEW, OLD)] }] },
    { id: 's1', startDate: new Date('2026-11-01T10:00:00Z'), endDate: new Date('2026-11-28T10:00:00Z'), goals: [{ promises: [promise(OLD, null)] }] },
];

describe('comments on a promise', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'u1' } } as never);
        vi.mocked(getSprints).mockResolvedValue(sprints as never);
    });

    it('reads those of every experiment the promise went on in, by day', async () => {
        vi.mocked(getPromiseNotes).mockResolvedValue([
            { promiseId: OLD, date: new Date('2026-11-05T00:00:00Z'), text: 'Old one' },
            { promiseId: NEW, date: new Date('2026-12-05T00:00:00Z'), text: 'New one' },
        ]);
        const result = await getPromiseNotesAction({ promiseId: NEW });
        expect(result).toMatchObject({ success: true, data: { notes: { '2026-11-05': 'Old one', '2026-12-05': 'New one' } } });
        expect(vi.mocked(getPromiseNotes).mock.calls[0]).toEqual(['u1', [OLD, NEW]]);
    });

    it('saves one comment a day for the person\'s own promise', async () => {
        const date = new Date('2026-12-22T10:00:00Z');
        expect((await setPromiseNoteAction({ promiseId: NEW, date, text: '  Slept early  ' })).success).toBe(true);
        expect(setPromiseNote).toHaveBeenCalledWith('u1', { promiseId: NEW, others: [OLD], date, text: 'Slept early' });
    });

    it('refuses a day to come, a promise of someone else and a text too long', async () => {
        const later = await setPromiseNoteAction({ promiseId: NEW, date: new Date('2026-12-24T10:00:00Z'), text: 'x' });
        expect(later).toMatchObject({ success: false, error: 'That day has not come yet.' });
        const theirs = await setPromiseNoteAction({ promiseId: '550e8400-e29b-41d4-a716-446655440009', date: new Date('2026-12-22T10:00:00Z'), text: 'x' });
        expect(theirs.success).toBe(false);
        expect((await setPromiseNoteAction({ promiseId: NEW, date: new Date('2026-12-22T10:00:00Z'), text: 'x'.repeat(501) })).success).toBe(false);
        expect(setPromiseNote).not.toHaveBeenCalled();
    });
});
