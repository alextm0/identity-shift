import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DaysOffSettings } from '@/components/account/days-off-settings';

const mocks = vi.hoisted(() => ({ add: vi.fn(), end: vi.fn(), error: vi.fn() }));
vi.mock('@/actions/settings', () => ({ addDaysOffAction: mocks.add, endDaysOffAction: mocks.end }));
vi.mock('sonner', () => ({ toast: { error: mocks.error } }));

const TODAY = '2026-12-23';
const running = { from: '2026-12-20', to: '2026-12-26' };
const coming = { from: '2027-01-04', to: '2027-01-04' };
const show = (initial = [running, coming]) => render(<DaysOffSettings initial={initial} today={TODAY} />);
const pick = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('days off in the settings', () => {
    beforeEach(() => vi.clearAllMocks());

    it('adds them and shows them right away', async () => {
        mocks.add.mockResolvedValue({ success: true, data: { daysOff: [{ from: '2026-12-24', to: '2027-01-02' }] } });
        show([]);
        pick('First day', '2026-12-24');
        pick('Last day', '2027-01-02');
        fireEvent.click(screen.getByRole('button', { name: 'Add days off' }));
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
        fireEvent.click(screen.getByRole('button', { name: /^Back today/ }));
        await waitFor(() => expect(screen.queryByText(/Dec 20/)).toBeNull());
        expect(mocks.end).toHaveBeenLastCalledWith({ from: running.from });

        mocks.end.mockResolvedValueOnce({ success: true, data: { daysOff: [] } });
        fireEvent.click(screen.getByRole('button', { name: 'Remove: Mon, Jan 4' }));
        await waitFor(() => expect(screen.queryByText('Mon, Jan 4')).toBeNull());
    });

    it('says what is wrong and keeps the list', async () => {
        mocks.add.mockResolvedValue({ success: false, error: 'Some of these days are already off.' });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Add days off' }));
        await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Some of these days are already off.'));
        expect(screen.getByText('Sun, Dec 20 to Sat, Dec 26')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add days off' })).toBeEnabled();
    });
});
