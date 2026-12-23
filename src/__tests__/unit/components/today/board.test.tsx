import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TodayBoard } from '@/components/today/today-board';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS, type DayRange } from '@/lib/user-settings';
import { markPromiseAction } from '@/actions/daily-logs';

vi.mock('@/actions/daily-logs', () => ({ markPromiseAction: vi.fn(), finishDayAction: vi.fn() }));

const card = (key: string, over: Partial<PromiseCardData>): PromiseCardData => ({
    key, label: key, kind: 'do', look: promiseLook({ text: key }, 0), howOften: 'Every day', unitsThisWeek: 0, weeklyTarget: 7,
    isComplete: false, days: [], week: [], weeks: [], streak: { current: 0, best: 0, unit: 'day' },
    keptToday: false, brokenToday: false, owedToday: true, dueToday: true, lastKept: { days: 0, ever: false }, ...over,
});

describe('the day on Today', () => {
    const show = (promises: PromiseCardData[], daysOff: DayRange[] = []) => render(
        <TodayBoard promises={promises} strip={[]} streak={{ current: 0, best: 0 }} day="2026-12-23" settings={{ ...DEFAULT_SETTINGS, daysOff }}
            line={{ energy: null, win: '', noticed: '', more: false }} />
    );

    it('is not all kept when something to avoid happened', () => {
        show([card('Write', { keptToday: true }), card('Scroll', { kind: 'avoid', dueToday: false, brokenToday: true })]);
        expect(screen.queryByText('Everything kept')).toBeNull();
    });

    it('asks for nothing on a day off, and says until when', () => {
        const resting = { owedToday: false, dueToday: false, weeklyTarget: 0, lastKept: { days: 9, off: 0, ever: true } };
        show([card('Write', resting)], [{ from: '2026-12-20', to: '2026-12-31' }]);
        expect(screen.getByText('Day off')).toBeInTheDocument();
        expect(screen.getByText('Nothing is owed until Friday, January 1.')).toBeInTheDocument();
        expect(screen.getByText('Every day, off this week')).toBeInTheDocument();
        expect(screen.queryByText(/Last kept/)).toBeNull();
        expect(screen.getByRole('button', { name: 'Kept today: Write' })).toBeEnabled();
    });

    it('does not hold days off against a promise afterwards', () => {
        show([card('Write', { lastKept: { days: 11, off: 10, ever: true } }), card('Read', { lastKept: { days: 11, off: 9, ever: true } })]);
        expect(screen.getAllByText('Last kept 11 days ago')).toHaveLength(1);
    });

    it('counts up to a target and keeps the promise when it is reached', async () => {
        vi.mocked(markPromiseAction).mockResolvedValue({ success: true } as never);
        show([card('Meditate', { target: 20, unit: 'minutes', amountToday: 15 })]);
        expect(screen.getByText('15 of 20 minutes')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Add 5 minutes: Meditate' }));
        await waitFor(() => expect(screen.getByText('20 of 20 minutes')).toBeTruthy());
        expect(markPromiseAction).toHaveBeenCalledWith(expect.objectContaining({ promiseId: 'Meditate', mark: 'kept', add: 5 }));
        expect(screen.getByText('Everything kept')).toBeTruthy();
    });

    it('counts a timer that ran out while the app was closed', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true } as never);
        localStorage.setItem('identity-shift.timer', JSON.stringify({ id: 'Meditate', day: '2026-12-23', before: 0, minutes: 20, startedAt: Date.now() - 3_600_000, pausedAt: null, pausedMs: 0 }));
        show([card('Meditate', { target: 20, unit: 'minutes' })]);
        await waitFor(() => expect(screen.getByText('20 minutes done')).toBeTruthy());
        expect(markPromiseAction).toHaveBeenCalledTimes(1);
        expect(markPromiseAction).toHaveBeenCalledWith(expect.objectContaining({ mark: 'kept', add: 20 }));
        await waitFor(() => expect(localStorage.getItem('identity-shift.timer')).toBeNull());
    });

    const timerOn = (day: string, over: object = {}) => localStorage.setItem('identity-shift.timer', JSON.stringify({
        id: 'Meditate', label: 'Meditate', day, before: 0, minutes: 30, startedAt: Date.now() - 600_000, pausedAt: Date.now(), pausedMs: 0, ...over,
    }));

    it('adds what a timer of an earlier day counted, and never takes a kept mark back', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true } as never);
        timerOn('2026-12-22');
        show([card('Meditate', { target: 30, unit: 'minutes' })]);
        await waitFor(() => expect(localStorage.getItem('identity-shift.timer')).toBeNull());
        expect(markPromiseAction).toHaveBeenCalledExactlyOnceWith({ promiseId: 'Meditate', date: new Date('2026-12-22T10:00:00Z'), mark: 'none', add: 10 });
    });

    it('saves the minutes of a promise that is no longer on Today', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true } as never);
        timerOn('2026-12-22');
        show([]);
        await waitFor(() => expect(localStorage.getItem('identity-shift.timer')).toBeNull());
        expect(markPromiseAction).toHaveBeenCalledWith(expect.objectContaining({ promiseId: 'Meditate', add: 10 }));
    });

    it('keeps the minutes of a timer until they are saved', async () => {
        vi.mocked(markPromiseAction).mockClear().mockRejectedValue(new Error('offline'));
        timerOn('2026-12-23', { pausedAt: null });
        show([card('Meditate', { target: 30, unit: 'minutes' })]);
        fireEvent.click(screen.getByRole('button', { name: /left/ }));
        fireEvent.click(await screen.findByRole('button', { name: 'Stop and count 10 minutes' }));
        expect(await screen.findByText('10 minutes on “Meditate” are not saved yet.')).toBeTruthy();
        expect(screen.getByText('0 of 30 minutes')).toBeTruthy();
        expect(localStorage.getItem('identity-shift.timer')).toContain('"done":10');

        vi.mocked(markPromiseAction).mockResolvedValue({ success: true, data: { amount: 10 } } as never);
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));
        await waitFor(() => expect(localStorage.getItem('identity-shift.timer')).toBeNull());
        expect(screen.getByText('10 of 30 minutes')).toBeTruthy();
        expect(screen.queryByText(/not saved yet/)).toBeNull();
    });

    it('adds a timer on top of a promise that was kept while it ran', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true, data: { amount: 40 } } as never);
        timerOn('2026-12-23');
        show([card('Meditate', { target: 30, unit: 'minutes', amountToday: 30, keptToday: true })]);
        fireEvent.click(screen.getByRole('button', { name: /left/ }));
        fireEvent.click(await screen.findByRole('button', { name: 'Stop and count 10 minutes' }));
        await waitFor(() => expect(screen.getByText('40 of 30 minutes')).toBeTruthy());
        expect(markPromiseAction).toHaveBeenCalledWith(expect.objectContaining({ mark: 'kept', add: 10 }));
    });

    it('counts three quick taps, also when the page of the first arrives late', () => {
        vi.mocked(markPromiseAction).mockClear().mockReturnValue(new Promise(() => {}));
        const board = (amountToday: number) => (
            <TodayBoard promises={[card('Water', { target: 10, unit: 'glasses', amountToday })]} strip={[]} streak={{ current: 0, best: 0 }} day="2026-12-23"
                settings={DEFAULT_SETTINGS} line={{ energy: null, win: '', noticed: '', more: false }} />
        );
        const { rerender } = render(board(0));
        const more = () => fireEvent.click(screen.getByRole('button', { name: 'Add 1 glasses: Water' }));
        more();
        more();
        rerender(board(1));
        expect(screen.getByText('2 of 10 glasses')).toBeTruthy();
        more();
        expect(screen.getByText('3 of 10 glasses')).toBeTruthy();
        expect(vi.mocked(markPromiseAction).mock.calls.map(([data]) => data.add)).toEqual([1, 1, 1]);
    });
});
