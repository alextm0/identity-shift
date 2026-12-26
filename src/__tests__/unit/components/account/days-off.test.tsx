import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DaysOffSettings } from '@/components/account/days-off-settings';

const mocks = vi.hoisted(() => ({ add: vi.fn(), end: vi.fn(), error: vi.fn(), toast: vi.fn() }));
vi.mock('@/actions/settings', () => ({ addDaysOffAction: mocks.add, endDaysOffAction: mocks.end }));
vi.mock('sonner', () => ({ toast: Object.assign(mocks.toast, { error: mocks.error }) }));

const TODAY = '2026-12-23';
const running = { from: '2026-12-20', to: '2026-12-26' };
const coming = { from: '2027-01-04', to: '2027-01-04' };
const show = (initial = [running, coming]) => render(<DaysOffSettings initial={initial} today={TODAY} />);
const pick = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('days off in the settings', () => {
    beforeEach(() => vi.resetAllMocks());

    it('adds them and shows them right away', async () => {
        mocks.add.mockResolvedValue({ success: true, data: { daysOff: [{ from: '2026-12-24', to: '2027-01-02' }] } });
        show([]);
        pick('First day', '2026-12-24');
        pick('Last day', '2027-01-02');
        fireEvent.click(screen.getByRole('button', { name: 'Add vacation' }));
        expect(await screen.findByText('Thu, Dec 24 to Sat, Jan 2')).toBeInTheDocument();
        expect(mocks.add).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-24', to: '2027-01-02' });
    });

    it('moves the last day along with a later first day', () => {
        show([]);
        pick('First day', '2026-12-28');
        expect(screen.getByLabelText('Last day')).toHaveValue('2026-12-28');
        expect(screen.getByLabelText('First day')).toHaveAttribute('min', TODAY);
    });

    it('ends the ones that run and removes the ones to come', async () => {
        mocks.end.mockResolvedValueOnce({ success: true, data: { daysOff: [{ from: '2026-12-20', to: '2026-12-22' }, coming] } });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Sun, Dec 20 to Sat, Dec 26' }));
        // What was off until yesterday stays in the record, and there is nothing left to end
        await waitFor(() => expect(screen.getByRole('list', { name: 'Past vacations' })).toHaveTextContent('Sun, Dec 20 to Tue, Dec 22'));
        expect(screen.queryByRole('button', { name: 'Remove: Sun, Dec 20 to Sat, Dec 26' })).toBeNull();
        expect(mocks.end).toHaveBeenLastCalledWith({ from: running.from });

        mocks.end.mockResolvedValueOnce({ success: true, data: { daysOff: [] } });
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Mon, Jan 4' }));
        await waitFor(() => expect(screen.queryByText('Mon, Jan 4')).toBeNull());
    });

    it('takes one away at once, and can put it back', async () => {
        mocks.end.mockResolvedValueOnce({ success: true, data: { daysOff: [running] } });
        mocks.add.mockResolvedValueOnce({ success: true, data: { daysOff: [running, coming] } });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Mon, Jan 4' }));
        // Before the server has answered
        expect(screen.queryByText('Mon, Jan 4')).toBeNull();
        await waitFor(() => expect(mocks.toast).toHaveBeenCalledOnce());
        await act(async () => mocks.toast.mock.calls[0][1].action.onClick());
        expect(mocks.add).toHaveBeenCalledExactlyOnceWith(coming);
        expect(screen.getByText('Mon, Jan 4')).toBeInTheDocument();
    });

    it('takes a second one away while the first is still being saved', async () => {
        const next = { from: '2027-02-01', to: '2027-02-01' };
        let answer = (_: unknown) => {};
        mocks.end.mockReturnValueOnce(new Promise((resolve) => { answer = resolve; }));
        mocks.end.mockResolvedValueOnce({ success: true, data: { daysOff: [running] } });
        show([running, coming, next]);
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Mon, Jan 4' }));
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Mon, Feb 1' }));
        expect(screen.queryByText('Mon, Feb 1')).toBeNull();
        // The first answer still knows the second one, which must not flash back
        await act(async () => answer({ success: true, data: { daysOff: [running, next] } }));
        await waitFor(() => expect(mocks.end).toHaveBeenLastCalledWith({ from: next.from }));
        expect(screen.queryByText('Mon, Feb 1')).toBeNull();
        expect(screen.getByText('Sun, Dec 20 to Sat, Dec 26')).toBeInTheDocument();
    });

    it('brings it back when the server says no', async () => {
        mocks.end.mockRejectedValueOnce(new Error('offline'));
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Mon, Jan 4' }));
        await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
        expect(screen.getByText('Mon, Jan 4')).toBeInTheDocument();
    });

    it('says what is wrong and keeps the list', async () => {
        mocks.add.mockResolvedValue({ success: false, error: 'Some of these days are already off.' });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Add vacation' }));
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Some of these days are already off.'));
        expect(screen.getByText('Sun, Dec 20 to Sat, Dec 26')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add vacation' })).toBeEnabled();
    });

    it('says the year of the ones from another year', () => {
        show([{ from: '2025-08-01', to: '2025-08-14', name: 'Greece' }]);
        expect(screen.getByRole('list', { name: 'Past vacations' })).toHaveTextContent('Fri, Aug 1, 2025 to Thu, Aug 14, 2025');
    });

    it('can give them a name, and keeps the ones that are over', async () => {
        const past = { from: '2026-08-01', to: '2026-08-14', name: 'Greece' };
        mocks.add.mockResolvedValue({ success: true, data: { daysOff: [past, { from: '2026-12-24', to: '2026-12-26', name: 'Christmas' }] } });
        show([past]);
        const over = screen.getByRole('list', { name: 'Past vacations' });
        expect(over).toHaveTextContent('Greece');
        expect(over).toHaveTextContent('Sat, Aug 1 to Fri, Aug 14');
        expect(within(over).queryByRole('button')).toBeNull();
        pick('Name', 'Christmas');
        pick('First day', '2026-12-24');
        pick('Last day', '2026-12-26');
        fireEvent.click(screen.getByRole('button', { name: 'Add vacation' }));
        expect(await screen.findByText('Christmas')).toBeInTheDocument();
        expect(mocks.add).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-24', to: '2026-12-26', name: 'Christmas' });
        expect(screen.getByLabelText('Name')).toHaveValue('');
    });
});
