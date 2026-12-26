import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { getPromiseNotesAction, setPromiseNoteAction } from '@/actions/notes';
import { PromiseSheet } from '@/components/promises/promise-sheet';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';

vi.mock('@/actions/notes', () => ({ getPromiseNotesAction: vi.fn(), setPromiseNoteAction: vi.fn() }));
vi.mock('@/actions/settings', () => ({ setPromiseLookAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const card: PromiseCardData = {
    key: 'read', label: 'Read 10 pages', kind: 'do', cue: 'After dinner', look: promiseLook({ text: 'Read' }, 0),
    howOften: 'Every day', unitsThisWeek: 2, weeklyTarget: 7, isComplete: false,
    days: [
        { key: '2026-12-21', state: 'kept' }, { key: '2026-12-22', state: 'missed' }, { key: '2026-12-23', state: 'kept' },
        { key: '2026-12-24', state: 'today' }, { key: '2026-12-25', state: 'future' },
    ],
    week: [], weeks: [], streak: { current: 1, best: 4, unit: 'day' },
    keptToday: false, brokenToday: false, owedToday: true, dueToday: true, lastKept: { days: 1, ever: true }, sprintName: 'Calm evenings',
};

const show = (over: Partial<Parameters<typeof PromiseSheet>[0]> = {}) => {
    const props = { card, day: '2026-12-24', open: true, onOpenChange: vi.fn(), onLook: vi.fn(), onToggle: vi.fn(), onArchive: vi.fn().mockResolvedValue(undefined), ...over };
    render(<PromiseSheet {...props} />);
    return props;
};
const comment = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Comment for/ });
const loaded = () => waitFor(() => expect(comment()).toBeEnabled());

describe('the sheet of one promise', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getPromiseNotesAction).mockResolvedValue({ success: true, data: { notes: { '2026-12-22': 'Too tired' } } } as never);
        vi.mocked(setPromiseNoteAction).mockImplementation((async ({ text }: { text: string }) => ({ success: true, data: { text } })) as never);
    });

    it('tells how it is going', async () => {
        show();
        expect(screen.getByRole('dialog', { name: 'Read 10 pages' })).toBeInTheDocument();
        // The cue is the person's own words, so it stands on its own line
        expect(screen.getByText('Every day. Calm evenings')).toBeInTheDocument();
        expect(screen.getByText('After dinner')).toBeInTheDocument();
        expect(screen.getByText('In a row').closest('div')).toHaveTextContent('1 day');
        expect(screen.getByText('Best').closest('div')).toHaveTextContent('4 days');
        // Two of the three days that are decided
        expect(screen.getByText('Kept').closest('div')).toHaveTextContent('67%');
        await loaded();
        expect(screen.getByRole('button', { name: 'Tuesday, December 22: missed, with a comment' })).toBeEnabled();
        expect(screen.getByRole('button', { name: 'Friday, December 25: to come' })).toBeDisabled();
    });

    it('stops at the end of this week, without weeks that are all still to come', () => {
        const more = ['26', '27', '28', '29'].map((d) => ({ key: `2026-12-${d}`, state: 'future' as const }));
        show({ card: { ...card, days: [...card.days, ...more] } });
        // The 27th is the Sunday of the week of the 24th
        expect(screen.getByRole('button', { name: 'Sunday, December 27: to come' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /December 28/ })).toBeNull();
    });

    it('saves a comment for today', async () => {
        show();
        await loaded();
        expect(screen.queryByRole('button', { name: 'Save comment' })).toBeNull();
        fireEvent.change(comment(), { target: { value: 'On the train' } });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save comment' })));
        expect(setPromiseNoteAction).toHaveBeenCalledExactlyOnceWith({ promiseId: 'read', date: new Date('2026-12-24T10:00:00Z'), text: 'On the train' });
        expect(screen.queryByRole('button', { name: 'Save comment' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Thursday, December 24: today, with a comment' })).toBeInTheDocument();
    });

    it('shows the comment of an earlier day, and does not lose what was typed when it closes', async () => {
        const props = show();
        await loaded();
        fireEvent.click(screen.getByRole('button', { name: 'Tuesday, December 22: missed, with a comment' }));
        expect(comment()).toHaveValue('Too tired');
        fireEvent.change(comment(), { target: { value: 'Too tired, slept at 9' } });
        fireEvent.click(screen.getByRole('button', { name: 'Monday, December 21: kept' }));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Close' })));
        expect(setPromiseNoteAction).toHaveBeenCalledExactlyOnceWith({ promiseId: 'read', date: new Date('2026-12-22T10:00:00Z'), text: 'Too tired, slept at 9' });
        expect(props.onOpenChange).toHaveBeenCalledWith(false);
    });

    it('can keep it, and archives it only after asking', async () => {
        const props = show();
        fireEvent.click(screen.getByRole('button', { name: 'Keep today' }));
        expect(props.onToggle).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
        expect(props.onArchive).not.toHaveBeenCalled();
        await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Archive it' })));
        expect(props.onArchive).toHaveBeenCalledTimes(1);
    });

    it('asks only whether something to avoid happened', async () => {
        const props = show({ card: { ...card, kind: 'avoid' } });
        expect(screen.queryByRole('button', { name: 'Keep today' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'It happened' }));
        expect(props.onToggle).toHaveBeenCalledTimes(1);
    });
});
