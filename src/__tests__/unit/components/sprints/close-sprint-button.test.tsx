import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { closeSprintAction } from '@/actions/sprints';
import { CloseSprintButton } from '@/components/sprints/close-sprint-button';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/actions/sprints', () => ({ closeSprintAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const timer = (over: object = {}) => localStorage.setItem('identity-shift.timer', JSON.stringify({
    id: 'p', label: 'Meditate', day: '2026-12-23', before: 0, minutes: 30, startedAt: Date.now() - 600_000, pausedAt: null, pausedMs: 0, ...over,
}));

describe('ending an experiment', () => {
    beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });

    it('asks for a decision', async () => {
        render(<CloseSprintButton sprintId="s" />);
        fireEvent.click(screen.getByRole('button', { name: 'End experiment' }));
        expect(await screen.findByText('What did you decide?')).toBeInTheDocument();
    });

    it('waits while a timer runs, because its minutes could not be saved afterwards', () => {
        timer();
        render(<CloseSprintButton sprintId="s" />);
        fireEvent.click(screen.getByRole('button', { name: 'End experiment' }));
        expect(screen.queryByText('What did you decide?')).toBeNull();
        expect(toast.error).toHaveBeenCalledWith('The timer for “Meditate” is still on. Stop or discard it on Today first.');
    });

    it('waits for minutes that are not saved yet', () => {
        timer({ done: 10 });
        render(<CloseSprintButton sprintId="s" />);
        fireEvent.click(screen.getByRole('button', { name: 'End experiment' }));
        expect(toast.error).toHaveBeenCalledWith('10 minutes on “Meditate” are not saved yet. Save or discard them on Today first.');
    });

    it('looks again when the decision is saved: a timer can be started while the question is open', async () => {
        render(<CloseSprintButton sprintId="s" />);
        fireEvent.click(screen.getByRole('button', { name: 'End experiment' }));
        fireEvent.click(await screen.findByRole('radio', { name: /Pause/ }));
        timer();
        fireEvent.click(screen.getByRole('button', { name: 'Save decision' }));
        expect(closeSprintAction).not.toHaveBeenCalled();
        expect(toast.error).toHaveBeenCalledOnce();
    });
});
