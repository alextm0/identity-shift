import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateSprintAction } from '@/actions/sprints';
import { getSprintById, updateSprint } from '@/data-access/sprints';
import { getRequiredSession } from '@/lib/auth/server';
import { PromiseType } from '@/lib/validators';

vi.mock('@/lib/auth/server', async () => ({ ...(await vi.importActual('@/lib/auth/server')), getRequiredSession: vi.fn() }));
vi.mock('@/data-access/sprints');
vi.mock('@/data-access/sprint-goals');
vi.mock('@/queries/year');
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

    it('still saves an older experiment that has more', async () => {
        saved(5);
        expect((await updateSprintAction('s1', { goals: goals(5) })).success).toBe(true);
        expect((await updateSprintAction('s1', { goals: goals(6) })).success).toBe(false);
    });
});
