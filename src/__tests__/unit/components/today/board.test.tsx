import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TodayBoard } from '@/components/today/today-board';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS, type DayRange } from '@/lib/user-settings';
import { markPromiseAction } from '@/actions/daily-logs';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { toast } from 'sonner';

vi.mock('@/actions/daily-logs', () => ({ markPromiseAction: vi.fn(), finishDayAction: vi.fn() }));
vi.mock('@/actions/promises', () => ({ archivePromiseAction: vi.fn(), bringBackPromiseAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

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

    const archive = async (name: string) => {
        fireEvent.click(screen.getByRole('button', { name: `Colour and icon: ${name}` }));
        fireEvent.click(await screen.findByRole('button', { name: 'Archive this promise' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    };

    it('takes an archived promise away at once, keeps today\'s streak, and brings it back', async () => {
        vi.mocked(archivePromiseAction).mockResolvedValue({ success: true, data: { archivedOn: '2026-12-24' } } as never);
        vi.mocked(bringBackPromiseAction).mockResolvedValue({ success: true, data: { archivedOn: null } } as never);
        const promises = [card('Write', { keptToday: true }), card('Read', {})];
        const board = (list: PromiseCardData[]) => (
            <TodayBoard promises={list} strip={[{ key: '2026-12-23', isToday: true, hasLog: true, kept: 1, due: 2 }]} streak={{ before: 4, current: 5, best: 5 }} day="2026-12-23"
                settings={DEFAULT_SETTINGS} line={{ energy: null, win: '', noticed: '', more: false }} />
        );
        const { rerender } = render(board(promises));
        await archive('Write');
        await waitFor(() => expect(screen.queryByRole('heading', { name: 'Write' })).toBeNull());
        expect(archivePromiseAction).toHaveBeenCalledWith({ promiseId: 'Write' });
        expect(screen.getByText('5 days in a row')).toBeInTheDocument();

        rerender(board([promises[1]])); // the page from the server, without it
        expect(screen.getByText('5 days in a row')).toBeInTheDocument();
        const [, options] = vi.mocked(toast).mock.calls.at(-1)!;
        (options!.action as { onClick: () => void }).onClick();
        expect(await screen.findByRole('heading', { name: 'Write' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /1 of 2 kept/ })).toBeInTheDocument(); // still one kept, not two
        expect(bringBackPromiseAction).toHaveBeenCalledWith({ promiseId: 'Write' });
    });

    it('keeps the card when a promise cannot be archived', async () => {
        vi.mocked(archivePromiseAction).mockResolvedValue({ success: false, error: 'This is the only promise left.' } as never);
        show([card('Write', {})]);
        await archive('Write');
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This is the only promise left.'));
        expect(screen.getAllByRole('heading', { name: 'Write' }).length).toBeGreaterThan(0);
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
