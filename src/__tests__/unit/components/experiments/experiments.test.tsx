import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { archivePromiseAction } from '@/actions/promises';
import { ExperimentHero } from '@/components/experiments/experiment-hero';
import { ExperimentPromises, ExperimentResults } from '@/components/experiments/experiment-promises';
import { SprintCard } from '@/components/sprints/sprint-card';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import type { SprintWithDetails } from '@/lib/types';
import { purposeOf } from '@/use-cases/experiment-record';
import { keptShare } from '@/use-cases/promise-days';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }));
vi.mock('@/actions/promises', () => ({ archivePromiseAction: vi.fn(), bringBackPromiseAction: vi.fn() }));
vi.mock('@/actions/notes', () => ({ getPromiseNotesAction: vi.fn().mockResolvedValue({ success: true, data: { notes: {} } }), setPromiseNoteAction: vi.fn() }));
vi.mock('@/actions/settings', () => ({ setPromiseLookAction: vi.fn() }));
vi.mock('@/actions/sprints', () => ({ startSprintAction: vi.fn(), updateSprintAction: vi.fn(), deleteSprintAction: vi.fn(), closeSprintAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const card: PromiseCardData = {
    key: 'read', label: 'Read 10 pages', kind: 'do', look: promiseLook({ text: 'Read' }, 0), howOften: 'Every day', unitsThisWeek: 2, weeklyTarget: 7,
    isComplete: false, week: [], weeks: [], streak: { current: 3, best: 4, unit: 'day' }, keptToday: false, brokenToday: false,
    owedToday: true, dueToday: true, lastKept: { days: 1, ever: true }, sprintName: 'Calm evenings',
    days: [
        { key: '2026-12-21', state: 'kept' }, { key: '2026-12-22', state: 'missed' }, { key: '2026-12-23', state: 'kept' },
        { key: '2026-12-24', state: 'today' }, { key: '2026-12-25', state: 'future' },
    ],
};

describe('the share of days that were kept', () => {
    it('counts only the days that are decided', () => {
        expect(keptShare(card.days)).toBe(67);
        expect(keptShare([{ state: 'today' }, { state: 'off' }, { state: 'future' }])).toBeNull();
    });
});

describe('what an experiment is for', () => {
    const sprint = (goals: object[]) => ({ name: 'Calm evenings', goals }) as unknown as SprintWithDetails;

    it('keeps the words written for it and names the goal of the year', () => {
        const goals = [{ goalId: 'sleep', goalText: 'I wake up tired', promises: [{ text: 'Read 10 pages' }] }];
        expect(purposeOf(sprint(goals), [{ id: 'sleep', text: 'Sleep well' }])).toEqual({ why: ['I wake up tired'], serves: ['Sleep well'] });
    });

    it('says nothing twice: not the name, not the goal of the year, not a promise', () => {
        const goals = [
            { goalText: 'Calm evenings', promises: [] },
            { goalId: 'sleep', goalText: 'Sleep well', promises: [] },
            { goalText: 'Read 10 pages', promises: [{ text: 'Read 10 pages' }] },
        ];
        expect(purposeOf(sprint(goals), [{ id: 'sleep', text: 'Sleep well' }])).toEqual({ why: [], serves: ['Sleep well'] });
    });
});

describe('the head of an experiment', () => {
    it('says where it stands in numbers and a bar', () => {
        render(<ExperimentHero name="Calm evenings" href="/dashboard/sprint/s1" why={['I wake up tired']} serves={['Sleep well']} day={16} length={28} from="Dec 11" to="Jan 7" kept={64} />);
        expect(screen.getByText('I wake up tired')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Calm evenings' })).toHaveAttribute('href', '/dashboard/sprint/s1');
        expect(screen.getByText('For your goal: Sleep well')).toBeInTheDocument();
        expect(screen.getByText('64%')).toBeInTheDocument();
        expect(screen.getByRole('progressbar', { name: 'Calm evenings' })).toHaveAttribute('aria-valuetext', 'Day 16 of 28');
    });

    it('says when it begins, and when it is over', () => {
        const { rerender } = render(<ExperimentHero name="Next" href="/x" day={0} length={28} from="Jan 4" to="Jan 31" kept={null} />);
        expect(screen.getByText('Starts Jan 4')).toBeInTheDocument();
        rerender(<ExperimentHero name="Past" href="/x" day={28} length={28} from="Jan 4" to="Jan 31" kept={50} over />);
        expect(screen.getByText('Over. Decide what comes next.')).toBeInTheDocument();
    });
});

describe('the promises of the running experiment', () => {
    beforeEach(() => vi.clearAllMocks());

    it('shows each one with how it goes, and opens it when pressed', async () => {
        render(<ExperimentPromises cards={[card, { ...card, key: 'run', label: 'Run', streak: { current: 1, best: 1, unit: 'week' }, unitsThisWeek: 2, weeklyTarget: 3 }]} day="2026-12-24" />);
        expect(screen.getByRole('button', { name: 'Read 10 pages: 67% kept' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Run: 2 of 3 this week' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Read 10 pages: 67% kept' }));
        expect(await screen.findByRole('dialog', { name: 'Read 10 pages' })).toBeInTheDocument();
        // Days are marked on Today
        expect(screen.queryByRole('button', { name: 'Keep today' })).toBeNull();
    });

    it('archives from the sheet and asks the page again', async () => {
        vi.mocked(archivePromiseAction).mockResolvedValue({ success: true, data: { archivedOn: '2026-12-25' } } as never);
        render(<ExperimentPromises cards={[card]} day="2026-12-24" />);
        fireEvent.click(screen.getByRole('button', { name: 'Read 10 pages: 67% kept' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
        await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Archive it' })));
        expect(archivePromiseAction).toHaveBeenCalledWith({ promiseId: 'read' });
        await waitFor(() => expect(refresh).toHaveBeenCalled());
    });
});

describe('the promises of an experiment that nothing can be marked in', () => {
    const look = promiseLook({ text: 'Read' }, 0);
    const day = (key: string, state: 'kept' | 'missed' | 'unknown' | 'skipped' | 'off' | 'ahead') => ({ key, state, owed: true });
    const result = { id: 'p', text: 'Read', look, howOften: 'Every day', avoid: false, weekly: false, kept: 0, due: 0, days: [] };

    it('keeps its numbers and leads to the details', () => {
        render(<ExperimentResults href="/dashboard/sprint/s1" promises={[{ ...result, kept: 3, due: 4, days: [day('2026-12-01', 'kept'), day('2026-12-02', 'missed')] }]} />);
        expect(screen.getByRole('link', { name: 'Read: 75% kept' })).toHaveAttribute('href', '/dashboard/sprint/s1');
    });

    it('counts the times of a weekly one, and says only how often before anything happened', () => {
        render(<ExperimentResults href="/x" promises={[{ ...result, weekly: true, kept: 5 }, { ...result, id: 'q', text: 'Run' }, { ...result, id: 'r', text: 'Scroll', avoid: true, kept: 1, due: 2 }]} />);
        expect(screen.getByRole('link', { name: 'Read: 5 times kept' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Run: Every day' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Scroll: 50% clean' })).toBeInTheDocument();
    });
});

describe('an experiment that is over', () => {
    const sprint = {
        id: 's1', name: 'Autumn mornings', active: false, decision: 'persist', decisionNote: 'Mornings work',
        startDate: new Date('2026-10-01T10:00:00Z'), endDate: new Date('2026-10-14T10:00:00Z'),
        goals: [{ id: 'g', goalId: 'x', goalText: 'Wake', promises: [{ id: 'p1', text: 'Wake at seven' }] }],
    } as unknown as SprintWithDetails;

    it('is a badge with how much was kept, its promises as icons and what was learned', () => {
        render(<ul><SprintCard sprint={sprint} kept={72} /></ul>);
        expect(screen.getByText('72%')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Autumn mornings' })).toHaveAttribute('href', '/dashboard/sprint/s1');
        expect(screen.getByText('Oct 1 to Oct 14, 2026. Persist.')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: 'Wake at seven' })).toBeInTheDocument();
        expect(screen.queryByText('Wake at seven')).toBeNull();
        expect(screen.getByText('Mornings work')).toBeInTheDocument();
    });

    it('says nothing about a share when nothing was decided', () => {
        render(<ul><SprintCard sprint={sprint} kept={null} /></ul>);
        expect(screen.queryByText(/%/)).toBeNull();
    });
});
