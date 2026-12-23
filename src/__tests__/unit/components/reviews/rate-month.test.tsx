import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMonthlyReviewAction } from '@/actions/reviews';
import { MonthlyReviewPanelNew } from '@/components/reviews/monthly-review-panel-new';

vi.mock('@/actions/reviews', () => ({ createMonthlyReviewAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

const day = (key: string) => new Date(`${key}T00:00:00Z`);
const sprint = { id: 's1', startDate: day('2026-11-02'), endDate: day('2026-11-29'), goals: [], daysOff: [] };
const logs = [{ id: 'd1', date: day('2026-11-03'), energy: 4 }];
const show = (over: object = {}) => render(
    <MonthlyReviewPanelNew activeSprint={sprint as never} monthlyLogs={logs as never} promiseLogs={[]} monthStr="2026-11" {...over} />
);
const numbers = () => screen.queryByLabelText('The month in numbers');

describe('rating a month', () => {
    beforeEach(() => { vi.mocked(createMonthlyReviewAction).mockReset().mockResolvedValue({ success: true, data: { id: 'r1' } } as never); });

    it('asks for the rating first, and shows the numbers after it is saved', async () => {
        show();
        expect(screen.getByRole('heading', { name: 'How was November?' })).toBeInTheDocument();
        expect(numbers()).toBeNull();
        expect(screen.queryByText('The record')).toBeNull();
        expect(screen.getByRole('button', { name: 'Show the numbers' })).toBeDisabled();

        fireEvent.click(screen.getByRole('radio', { name: '8 of 10' }));
        fireEvent.click(screen.getByRole('button', { name: 'Show the numbers' }));
        await waitFor(() => expect(numbers()).toBeInTheDocument());
        expect(screen.getByLabelText('How it felt')).toHaveValue('8');
        const sent = vi.mocked(createMonthlyReviewAction).mock.calls[0][0];
        expect(sent).toMatchObject({ month: '2026-11', perceivedProgress: { overall: 8 } });
        expect(sent).not.toHaveProperty('whoWereYou');
    });

    it('keeps the numbers hidden and the rating chosen when it cannot be saved', async () => {
        vi.mocked(createMonthlyReviewAction).mockRejectedValue(new Error('offline'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        show();
        fireEvent.click(screen.getByRole('radio', { name: '3 of 10' }));
        fireEvent.click(screen.getByRole('button', { name: 'Show the numbers' }));
        await waitFor(() => expect(screen.getByRole('button', { name: 'Show the numbers' })).toBeEnabled());
        expect(numbers()).toBeNull();
        expect(screen.getByRole('radio', { name: '3 of 10' })).toBeChecked();
    });

    it('opens a rated month with its numbers, and keeps what is typed when the page comes back', () => {
        const review = { month: '2026-11', whoWereYou: 'Early riser', desiredIdentity: 'yes', oneChange: '', perceivedProgress: { overall: 6 } };
        const { rerender } = show({ latestReview: review });
        expect(numbers()).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Who were you this month?'), { target: { value: 'Early riser, most days' } });
        rerender(<MonthlyReviewPanelNew activeSprint={sprint as never} monthlyLogs={logs as never} promiseLogs={[]} monthStr="2026-11" latestReview={{ ...review } as never} />);
        expect(screen.getByLabelText('Who were you this month?')).toHaveValue('Early riser, most days');
    });

    it('asks nothing about a month without a logged day', () => {
        show({ monthlyLogs: [] });
        expect(numbers()).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save month' })).toBeDisabled();
    });
});
