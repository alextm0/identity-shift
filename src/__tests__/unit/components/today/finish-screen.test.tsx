import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { finishDayAction, markPromiseAction } from '@/actions/daily-logs';
import { FinishScreen } from '@/components/today/finish-screen';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock('@/actions/daily-logs', () => ({
    markPromiseAction: vi.fn().mockResolvedValue({ success: true, data: {} }),
    finishDayAction: vi.fn().mockResolvedValue({ success: true, data: { clean: [] } }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const card = (key: string, over: Partial<PromiseCardData> = {}): PromiseCardData => ({
    key, label: key, kind: 'do', look: promiseLook({ text: key }, 0), howOften: 'Every day', unitsThisWeek: 0, weeklyTarget: 7,
    isComplete: false, days: [], week: [], weeks: [], streak: { current: 0, best: 0, unit: 'day' },
    keptToday: false, brokenToday: false, owedToday: true, dueToday: true, lastKept: { days: 0, ever: false }, ...over,
});
const show = (promises: PromiseCardData[]) => render(
    <FinishScreen promises={promises} day="2026-12-23" dateName="Wednesday, December 23" line={{ energy: null, win: '', noticed: '', more: false }} />
);

describe('the screen that finishes the day', () => {
    beforeEach(() => vi.clearAllMocks());

    it('lists what today asked, and lets it be answered there', async () => {
        show([card('Write'), card('Scroll', { kind: 'avoid', dueToday: false }), card('Run', { dueToday: false, owedToday: false })]);
        expect(screen.queryByText('Run')).toBeNull();
        expect(screen.getByText('Clean so far')).toBeInTheDocument();
        expect(screen.getByText('0 of 1 kept')).toBeInTheDocument();
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Kept today: Write' })));
        expect(screen.getByText('1 of 1 kept')).toBeInTheDocument();
        expect(markPromiseAction).toHaveBeenLastCalledWith(expect.objectContaining({ promiseId: 'Write', mark: 'kept' }));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'It happened: Scroll' })));
        expect(markPromiseAction).toHaveBeenLastCalledWith(expect.objectContaining({ promiseId: 'Scroll', mark: 'broken' }));
    });

    it('asks what got in the way only while a promise that is due is open', () => {
        show([card('Write'), card('Run', { owedToday: false, dueToday: false })]);
        expect(screen.getByRole('group', { name: 'What got in the way?' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Kept today: Write' }));
        expect(screen.queryByRole('group', { name: 'What got in the way?' })).toBeNull();
    });

    it('goes back to Today once the day is finished', async () => {
        show([card('Scroll', { kind: 'avoid', dueToday: false })]);
        fireEvent.click(screen.getByRole('button', { name: 'Finish the day' }));
        await waitFor(() => expect(finishDayAction).toHaveBeenCalled());
        await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard'));
    });
});
