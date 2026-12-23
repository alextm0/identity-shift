import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateSprintAction } from '@/actions/sprints';
import { getSprintById, updateSprint } from '@/data-access/sprints';
import { getRequiredSession } from '@/lib/auth/server';
import { PromiseType } from '@/lib/validators';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/sprints');
vi.mock('@/data-access/sprint-goals');
vi.mock('@/queries/year');
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: async () => new Date(2026, 11, 23, 9, 30) }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(), unstable_cache: vi.fn((fn) => fn) }));

/** One goal per promise, up to three. */
const goals = (count: number) => {
    const list = Array.from({ length: Math.min(3, count) }, () => ({
        goalId: '11111111-1111-4111-8111-111111111111', goalText: 'Finish the thesis',
        promises: [] as { text: string; type: PromiseType; weeklyTarget: number }[],
    }));
    for (let i = 0; i < count; i++) list[i % 3].promises.push({ text: `Promise ${i}`, type: PromiseType.WEEKLY, weeklyTarget: 3 });
    return list;
};
const saved = (count: number) => vi.mocked(getSprintById).mockResolvedValue({ id: 's1', goals: goals(count) } as never);

describe('the promise limit when an experiment is edited', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'u1' } } as never);
    });

    it('refuses a fourth promise', async () => {
        saved(3);
        expect((await updateSprintAction('s1', { goals: goals(4) })).success).toBe(false);
        expect(updateSprint).not.toHaveBeenCalled();
    });

    it('does not count archived promises', async () => {
        const own = goals(3);
        const old = { ...own[0].promises[0], id: '22222222-2222-4222-8222-222222222222', text: 'Old', archivedOn: '2026-12-20' };
        vi.mocked(getSprintById).mockResolvedValue({ id: 's1', goals: [{ ...own[0], promises: [...own[0].promises, old] }, own[1]] } as never);
        expect((await updateSprintAction('s1', { goals: goals(3) })).success).toBe(true);
        expect(updateSprint).toHaveBeenCalledWith('s1', 'u1', expect.anything(), '2026-12-23');
        expect((await updateSprintAction('s1', { goals: goals(4) })).success).toBe(false);
    });

    it('still saves an older experiment that has more', async () => {
        saved(5);
        expect((await updateSprintAction('s1', { goals: goals(5) })).success).toBe(true);
        expect((await updateSprintAction('s1', { goals: goals(6) })).success).toBe(false);
    });

    it('counts a promise that was added elsewhere, and passes on which ones were removed', async () => {
        const [a, b, c] = ['a', 'b', 'c'].map((letter) => `${letter.repeat(8)}-1111-4111-8111-111111111111`);
        const [goal] = goals(1);
        const own = (...ids: string[]) => [{ ...goal, promises: ids.map((id) => ({ ...goal.promises[0], id })) }];
        vi.mocked(getSprintById).mockResolvedValue({ id: 's1', goals: own(a, b, c) } as never);
        // This form knew only a and b, and adds one: with c that would be four
        const more = [{ ...own(a, b)[0], promises: [...own(a, b)[0].promises, goal.promises[0]] }];
        expect(await updateSprintAction('s1', { goals: more })).toMatchObject({ success: false, error: expect.stringContaining('changed somewhere else') });
        expect((await updateSprintAction('s1', { goals: more.map((g) => ({ ...g, promises: g.promises.slice(1) })), removed: [a] })).success).toBe(true);
        expect(updateSprint).toHaveBeenCalledWith('s1', 'u1', expect.objectContaining({ removed: [a] }), '2026-12-23');
    });
});
