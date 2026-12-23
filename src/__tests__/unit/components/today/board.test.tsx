import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TodayBoard } from '@/components/today/today-board';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';
import { markPromiseAction } from '@/actions/daily-logs';

vi.mock('@/actions/daily-logs', () => ({ markPromiseAction: vi.fn(), finishDayAction: vi.fn() }));

const card = (key: string, over: Partial<PromiseCardData>): PromiseCardData => ({
    key, label: key, kind: 'do', look: promiseLook({ text: key }, 0), howOften: 'Every day', unitsThisWeek: 0, weeklyTarget: 7,
    isComplete: false, days: [], week: [], weeks: [], streak: { current: 0, best: 0, unit: 'day' },
    keptToday: false, brokenToday: false, owedToday: true, dueToday: true, lastKept: { days: 0, ever: false }, ...over,
});

describe('the day on Today', () => {
    const show = (promises: PromiseCardData[]) => render(
        <TodayBoard promises={promises} strip={[]} streak={{ current: 0, best: 0 }} day="2026-12-23" settings={DEFAULT_SETTINGS}
            line={{ energy: null, win: '', noticed: '', more: false }} />
    );

    it('is not all kept when something to avoid happened', () => {
        show([card('Write', { keptToday: true }), card('Scroll', { kind: 'avoid', dueToday: false, brokenToday: true })]);
        expect(screen.queryByText('Everything kept')).toBeNull();
    });

    it('counts up to a target and keeps the promise when it is reached', async () => {
        vi.mocked(markPromiseAction).mockResolvedValue({ success: true } as never);
        show([card('Meditate', { target: 20, unit: 'minutes', amountToday: 15 })]);
        expect(screen.getByText('15 of 20 minutes')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Add 5 minutes: Meditate' }));
        await waitFor(() => expect(screen.getByText('20 of 20 minutes')).toBeTruthy());
        expect(markPromiseAction).toHaveBeenCalledWith(expect.objectContaining({ promiseId: 'Meditate', mark: 'kept', amount: 20 }));
        expect(screen.getByText('Everything kept')).toBeTruthy();
    });

    it('counts a timer that ran out while the app was closed', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true } as never);
        localStorage.setItem('identity-shift.timer', JSON.stringify({ id: 'Meditate', day: '2026-12-23', before: 0, minutes: 20, startedAt: Date.now() - 3_600_000, pausedAt: null, pausedMs: 0 }));
        show([card('Meditate', { target: 20, unit: 'minutes' })]);
        await waitFor(() => expect(screen.getByText('20 minutes done')).toBeTruthy());
        expect(markPromiseAction).toHaveBeenCalledTimes(1);
        expect(markPromiseAction).toHaveBeenCalledWith(expect.objectContaining({ mark: 'kept', amount: 20 }));
        expect(localStorage.getItem('identity-shift.timer')).toBeNull();
    });
});
