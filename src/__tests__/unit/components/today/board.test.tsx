import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { LooseTimer } from '@/components/today/loose-timer';
import { TodayBoard } from '@/components/today/today-board';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS, type DayRange } from '@/lib/user-settings';
import { markPromiseAction } from '@/actions/daily-logs';
import { archivePromiseAction, bringBackPromiseAction } from '@/actions/promises';
import { toast } from 'sonner';

vi.mock('@/actions/daily-logs', () => ({ markPromiseAction: vi.fn(), finishDayAction: vi.fn() }));
vi.mock('@/actions/notes', () => ({ getPromiseNotesAction: vi.fn().mockResolvedValue({ success: true, data: { notes: {} } }), setPromiseNoteAction: vi.fn() }));
vi.mock('@/actions/promises', () => ({ archivePromiseAction: vi.fn(), bringBackPromiseAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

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

    it('keeps one column when nothing stands beside the promises', () => {
        const { container } = show([card('Write', {})]);
        expect(container.firstElementChild).not.toHaveClass('xl:grid');
    });

    it('stands them beside the promises on a wide screen', () => {
        const { container } = render(
            <TodayBoard promises={[card('Write', {})]} strip={[]} streak={{ current: 0, best: 0 }} day="2026-12-23" settings={DEFAULT_SETTINGS}
                line={{ energy: null, win: '', noticed: '', more: false }}><p>Beside</p></TodayBoard>
        );
        expect(container.firstElementChild).toHaveClass('xl:grid');
        expect(screen.getByText('Beside')).toBeInTheDocument();
    });

    it('is not all kept when something to avoid happened', () => {
        show([card('Write', { keptToday: true }), card('Scroll', { kind: 'avoid', dueToday: false, brokenToday: true })]);
        expect(screen.queryByText('Everything kept')).toBeNull();
    });

    it('counts what was kept today before it went on in a new experiment, once', () => {
        vi.mocked(markPromiseAction).mockResolvedValue({ success: true } as never);
        render(<TodayBoard promises={[card('Write', { earlier: 'kept', owedToday: false, dueToday: false, unitsThisWeek: 3, week: [{ key: '2026-12-23', state: 'kept' }] })]}
            strip={[{ key: '2026-12-23', isToday: true, hasLog: true, kept: 1, due: 1 }]} streak={{ before: 2, current: 3, best: 3 }}
            day="2026-12-23" settings={DEFAULT_SETTINGS} line={{ energy: null, win: '', noticed: '', more: false }} />);
        expect(screen.getByText('Already kept today')).toBeInTheDocument();
        expect(screen.getByText('Everything kept')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Kept today: Write' }));
        expect(screen.queryByText('Already kept today')).toBeNull();
        expect(screen.getByRole('link', { name: /1 of 1 kept/ })).toBeInTheDocument();
        expect(screen.getByText('Every day, 3 of 7 this week')).toBeInTheDocument();
    });

    it('asks for nothing on a day off, and says until when', () => {
        const resting = { owedToday: false, dueToday: false, weeklyTarget: 0, lastKept: { days: 9, off: 0, ever: true } };
        show([card('Write', resting)], [{ from: '2026-12-20', to: '2026-12-31' }]);
        expect(screen.getByText('Day off')).toBeInTheDocument();
        expect(screen.getByText('Until Friday, January 1')).toBeInTheDocument();
        expect(screen.getByText('Every day, off this week')).toBeInTheDocument();
        expect(screen.queryByText(/Last kept/)).toBeNull();
        expect(screen.getByRole('button', { name: 'Kept today: Write' })).toBeEnabled();
    });

    it('does not hold days off against a promise afterwards', () => {
        show([card('Write', { lastKept: { days: 11, off: 10, ever: true } }), card('Read', { lastKept: { days: 11, off: 9, ever: true } })]);
        expect(screen.getAllByText('Last kept 11 days ago')).toHaveLength(1);
    });

    const archive = async (name: string) => {
        fireEvent.click(screen.getByRole('button', { name: `Details: ${name}` }));
        fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Archive it' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    };

    it('opens what there is to know about a promise when it is pressed', async () => {
        vi.mocked(markPromiseAction).mockClear().mockReturnValue(new Promise(() => {}));
        show([card('Write', {})]);
        fireEvent.click(screen.getByRole('button', { name: 'Kept today: Write' }));
        expect(screen.queryByRole('dialog')).toBeNull();
        fireEvent.click(screen.getByRole('heading', { name: 'Write' }));
        const sheet = await screen.findByRole('dialog', { name: 'Write' });
        // It was kept just now, on the card, and the sheet says the same
        expect(within(sheet).getByRole('button', { name: 'Take back' })).toBeInTheDocument();
        fireEvent.click(within(sheet).getByRole('button', { name: 'Take back' }));
        expect(within(sheet).getByRole('button', { name: 'Keep today' })).toBeInTheDocument();
    });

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
        expect(screen.getByRole('link', { name: /1 of 2 kept/ })).toBeInTheDocument();
        const [, options] = vi.mocked(toast).mock.calls.at(-1)!;
        (options!.action as { onClick: () => void }).onClick();
        expect(await screen.findByRole('heading', { name: 'Write' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /1 of 2 kept/ })).toBeInTheDocument(); // still one kept, not two
        expect(bringBackPromiseAction).toHaveBeenCalledWith({ promiseId: 'Write' });
    });

    it('does not owe a promise today any more once it is archived without an answer', async () => {
        vi.mocked(archivePromiseAction).mockResolvedValue({ success: true, data: { archivedOn: '2026-12-23' } } as never);
        render(<TodayBoard promises={[card('Write', {}), card('Read', { keptToday: true })]} strip={[{ key: '2026-12-23', isToday: true, hasLog: true, kept: 1, due: 2 }]}
            streak={{ before: 0, current: 1, best: 1 }} day="2026-12-23" settings={DEFAULT_SETTINGS} line={{ energy: null, win: '', noticed: '', more: false }} />);
        expect(screen.getByRole('link', { name: /1 of 2 kept/ })).toBeInTheDocument();
        await archive('Write');
        expect(await screen.findByRole('link', { name: /1 of 1 kept/ })).toBeInTheDocument();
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

    it('can stop a running timer whose promise has no card', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true } as never);
        timerOn('2026-12-23');
        show([card('Read', { target: 20, unit: 'minutes' })]);
        expect(await screen.findByText('The timer for “Meditate” is paused, 20:00 left.')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Stop and save' }));
        await waitFor(() => expect(localStorage.getItem('identity-shift.timer')).toBeNull());
        expect(markPromiseAction).toHaveBeenCalledExactlyOnceWith({ promiseId: 'Meditate', date: new Date('2026-12-23T10:00:00Z'), mark: 'none', add: 10 });
    });

    it('saves the timer of an experiment that ended, on a Today without promises', async () => {
        vi.mocked(markPromiseAction).mockClear().mockResolvedValue({ success: true } as never);
        timerOn('2026-12-22');
        render(<LooseTimer day="2026-12-23" />);
        await waitFor(() => expect(localStorage.getItem('identity-shift.timer')).toBeNull());
        expect(markPromiseAction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ date: new Date('2026-12-22T10:00:00Z'), add: 10 }));
    });

    it('forgets a timer that another tab has saved', async () => {
        vi.mocked(markPromiseAction).mockClear().mockRejectedValue(new Error('offline'));
        timerOn('2026-12-23');
        show([card('Meditate', { target: 30, unit: 'minutes' })]);
        fireEvent.click(screen.getByRole('button', { name: /left/ }));
        fireEvent.click(await screen.findByRole('button', { name: 'Stop and count 10 minutes' }));
        await screen.findByText(/not saved yet/);
        localStorage.removeItem('identity-shift.timer');
        act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'identity-shift.timer' })); });
        expect(screen.queryByText(/not saved yet/)).toBeNull();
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

    it('does not take a failed +5 off a total that a later tap has set', async () => {
        let fail!: (reason: Error) => void;
        vi.mocked(markPromiseAction).mockClear()
            .mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }))
            .mockResolvedValue({ success: true } as never);
        show([card('Meditate', { target: 30, unit: 'minutes', amountToday: 25 })]);
        fireEvent.click(screen.getByRole('button', { name: 'Add 5 minutes: Meditate' }));
        fireEvent.click(screen.getByRole('button', { name: 'Kept today: Meditate' }));
        expect(screen.getByText('0 of 30 minutes')).toBeTruthy();
        await act(async () => fail(new Error('offline')));
        expect(screen.getByText('0 of 30 minutes')).toBeTruthy();
    });

    it('does not offer to save a timer again while it is on its way', async () => {
        let saved!: (value: never) => void;
        vi.mocked(markPromiseAction).mockClear().mockReturnValue(new Promise((resolve) => { saved = resolve; }));
        timerOn('2026-12-22');
        const first = show([card('Meditate', { target: 30, unit: 'minutes' })]);
        await waitFor(() => expect(markPromiseAction).toHaveBeenCalledTimes(1));
        first.unmount();
        show([card('Meditate', { target: 30, unit: 'minutes' })]);
        expect(screen.queryByText(/not saved yet/)).toBeNull();
        await act(async () => saved({ success: true } as never));
        expect(localStorage.getItem('identity-shift.timer')).toBeNull();
        expect(markPromiseAction).toHaveBeenCalledTimes(1);
    });

    it('keeps a promise by its number, and goes to the end of the day with W', () => {
        vi.mocked(markPromiseAction).mockClear().mockReturnValue(new Promise(() => {}));
        push.mockClear();
        show([card('Scroll', { kind: 'avoid' }), card('Write', {})]);
        fireEvent.keyDown(window, { key: '1', ctrlKey: true });
        expect(markPromiseAction).not.toHaveBeenCalled();
        fireEvent.keyDown(window, { key: 'w' });
        expect(push).toHaveBeenCalledWith('/dashboard/finish');
        // Something to avoid has no number: a key never says that it happened
        fireEvent.keyDown(window, { key: '1' });
        expect(markPromiseAction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ promiseId: 'Write', mark: 'kept' }));
        fireEvent.keyDown(window, { key: '2' });
        expect(markPromiseAction).toHaveBeenCalledOnce();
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
