import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { finishDayAction, saveDailyAuditAction } from '@/actions/daily-logs';
import { DailyLogForm } from '@/components/daily/daily-log-form';
import { FinishDay } from '@/components/today/finish-day';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/actions/daily-logs', () => ({
  saveDailyAuditAction: vi.fn().mockResolvedValue({ success: true, data: { id: 'd1' } }),
  finishDayAction: vi.fn().mockResolvedValue({ success: true, data: { clean: [] } }),
  deleteDailyLogAction: vi.fn(),
}));

describe('a day', () => {
  beforeEach(() => vi.clearAllMocks());

  it('can be written when nothing is running', async () => {
    const user = userEvent.setup();
    render(<DailyLogForm targetDate={new Date('2026-12-22T10:00:00Z')} timeZone="Europe/Bucharest" />);
    expect(screen.queryByText('Did you keep it?')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/What did you notice/), 'slept late');
    await user.click(screen.getByRole('button', { name: 'Energy 2 of 5' }));
    await user.click(screen.getByRole('button', { name: 'Save my day' }));
    await waitFor(() => expect(saveDailyAuditAction).toHaveBeenCalledOnce());
    expect(vi.mocked(saveDailyAuditAction).mock.calls[0][0]).toMatchObject({ mainGoalId: null, energy: 2, noticed: 'slept late', promiseCompletions: {} });
  });

  it('sends only the ticks that were changed, and says what else was avoided without undoing a mark', async () => {
    const user = userEvent.setup();
    const promise = (id: string, kind: 'do' | 'avoid') => ({ id, text: id, kind, type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] });
    const sprint = { id: 's1', name: 'x', goals: [{ id: '550e8400-e29b-41d4-a716-446655440000', goalText: 'x', promises: [promise('write', 'do'), promise('read', 'do'), promise('phone', 'avoid')] }] };
    render(<DailyLogForm activeSprint={sprint as never} targetDate={new Date('2026-12-22T10:00:00Z')} timeZone="Europe/Bucharest" />);
    await user.click(screen.getByRole('checkbox', { name: /read/ }));
    await user.click(screen.getByRole('button', { name: 'Save my day' }));
    await waitFor(() => expect(saveDailyAuditAction).toHaveBeenCalled());
    // "write" was not touched: it may have been kept on Today since this page was opened
    expect(vi.mocked(saveDailyAuditAction).mock.calls[0][0]).toMatchObject({ promiseCompletions: { read: true }, clean: ['phone'] });
    expect(vi.mocked(saveDailyAuditAction).mock.calls[0][0].promiseCompletions).not.toHaveProperty('write');
  });

  it('does not call anything avoided on a day off, because nobody asked', async () => {
    const user = userEvent.setup();
    const promise = { id: 'phone', text: 'phone', kind: 'avoid', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
    const sprint = { id: 's1', name: 'x', daysOff: [{ from: '2026-12-22', to: '2026-12-22' }], goals: [{ id: '550e8400-e29b-41d4-a716-446655440000', goalText: 'x', promises: [promise] }] };
    render(<DailyLogForm activeSprint={sprint as never} targetDate={new Date('2026-12-22T10:00:00Z')} timeZone="Europe/Bucharest" />);
    await user.click(screen.getByRole('button', { name: 'Save my day' }));
    await waitFor(() => expect(saveDailyAuditAction).toHaveBeenCalled());
    expect(vi.mocked(saveDailyAuditAction).mock.calls[0][0].clean ?? []).toEqual([]);
  });

  it('sends a change once, so a later save cannot undo what was done elsewhere meanwhile', async () => {
    const user = userEvent.setup();
    const promise = { id: 'read', text: 'read', kind: 'do', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
    const sprint = { id: 's1', name: 'x', goals: [{ id: '550e8400-e29b-41d4-a716-446655440000', goalText: 'x', promises: [promise] }] };
    const log = { id: 'd1', date: new Date('2026-12-22T00:00:00Z'), win: 'first snow', energy: 3, promiseLogs: [] };
    render(<DailyLogForm activeSprint={sprint as never} initialData={log as never} targetDate={new Date('2026-12-22T10:00:00Z')} timeZone="Europe/Bucharest" />);
    const calls = () => vi.mocked(saveDailyAuditAction).mock.calls.map(([data]) => data);

    await user.click(screen.getByRole('checkbox', { name: /read/ }));
    await waitFor(() => expect(calls()).toHaveLength(1), { timeout: 4000 });
    expect(calls()[0].promiseCompletions).toEqual({ read: true });
    expect(calls()[0]).not.toHaveProperty('win');
    expect(calls()[0]).not.toHaveProperty('energy');

    await user.type(screen.getByLabelText(/What did you notice/), 'calm');
    await waitFor(() => expect(calls()).toHaveLength(2), { timeout: 4000 });
    expect(calls()[1]).toMatchObject({ noticed: 'calm', promiseCompletions: {} });
    expect(calls()[1]).not.toHaveProperty('win');
  }, 12000);

  it('is finished on Today with energy and one line', async () => {
    const user = userEvent.setup();
    const onFinished = vi.fn();
    render(<FinishDay day="2026-12-22" saved={{ energy: null, win: '', noticed: '', more: false }} onFinished={onFinished} />);
    expect(screen.getByRole('button', { name: 'Finish the day' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Energy 4 of 5' }));
    await user.type(screen.getByLabelText('What did you notice?'), 'good walk');
    await user.click(screen.getByRole('button', { name: 'Finish the day' }));
    await screen.findByRole('heading', { name: 'Today is finished' });
    expect(finishDayAction).toHaveBeenCalledWith({ date: new Date('2026-12-22T10:00:00Z'), energy: 4, noticed: 'good walk' });
    expect(onFinished).toHaveBeenCalledOnce();
  });

  it('can be finished without a word when there is something to count as clean', () => {
    render(<FinishDay day="2026-12-22" saved={{ energy: null, win: '', noticed: '', more: false }} open={1} />);
    expect(screen.getByRole('button', { name: 'Finish the day' })).toBeEnabled();
  });

  it('asks what got in the way only when a promise is not kept, and a second tap takes the answer back', async () => {
    vi.mocked(finishDayAction).mockClear();
    const user = userEvent.setup();
    const saved = { energy: null, win: '', noticed: '', more: false };
    const { rerender } = render(<FinishDay day="2026-12-22" saved={saved} />);
    expect(screen.queryByText('What got in the way?')).toBeNull();

    rerender(<FinishDay day="2026-12-22" saved={saved} unkept />);
    await user.click(screen.getByRole('button', { name: 'Time' }));
    await user.click(screen.getByRole('button', { name: 'Motivation' }));
    expect(screen.getByRole('button', { name: 'Time' })).toHaveAttribute('aria-pressed', 'false');
    // Kept after all: what was chosen stays in sight
    rerender(<FinishDay day="2026-12-22" saved={saved} />);
    await user.click(screen.getByRole('button', { name: 'Finish the day' }));
    await screen.findByRole('heading', { name: 'Today is finished' });
    expect(finishDayAction).toHaveBeenLastCalledWith({ date: new Date('2026-12-22T10:00:00Z'), blockerTag: 'motivation' });

    await user.click(screen.getByRole('button', { name: 'Motivation' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(finishDayAction).toHaveBeenLastCalledWith({ date: new Date('2026-12-22T10:00:00Z'), blockerTag: null }));
  });
});
