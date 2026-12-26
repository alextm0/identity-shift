import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screenIs, swipe } from '@/__tests__/utils/touch';
import { updateSprintAction } from '@/actions/sprints';
import { SprintForm } from '@/components/sprints/sprint-form';
import type { SprintWithDetails } from '@/lib/types';
import type { AnnualGoal } from '@/lib/validators';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/actions/sprints', () => ({
    startSprintAction: vi.fn(),
    updateSprintAction: vi.fn().mockResolvedValue({ success: true, data: { id: 's1' } }),
}));

const GOAL = '11111111-1111-4111-8111-111111111111';
const READ = '22222222-2222-4222-8222-222222222222';
const GYM = '33333333-3333-4333-8333-333333333333';

const sprint = {
    id: 's1', name: 'Evening reading', startDate: '2026-12-01', endDate: '2026-12-28',
    goals: [{
        id: '44444444-4444-4444-8444-444444444444', goalId: GOAL, goalText: 'Finish the thesis',
        promises: [
            { id: READ, text: 'Read', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6], weeklyTarget: null },
            { id: GYM, text: 'Gym', type: 'weekly', scheduleDays: null, weeklyTarget: 3 },
        ],
    }],
} as unknown as SprintWithDetails;
const annualGoals = [{ id: GOAL, text: 'Finish the thesis', category: 'career' }] as unknown as AnnualGoal[];

const savedPromises = () => vi.mocked(updateSprintAction).mock.calls[0][1]!.goals!.flatMap((g) => g.promises);

async function open(edited = sprint) {
    const user = userEvent.setup();
    render(<SprintForm sprintToEdit={edited} annualGoals={annualGoals} />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    return user;
}
const next = async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Next' }));

describe('an experiment asked for by its address', () => {
    it('opens its form at once', async () => {
        render(<SprintForm sprintToEdit={sprint} annualGoals={annualGoals} defaultOpen />);
        expect(await screen.findByRole('dialog', { name: 'Edit experiment' })).toBeInTheDocument();
    });
});

describe('editing an experiment', () => {
    // Missing in jsdom, used by the select
    Element.prototype.scrollIntoView ??= vi.fn();
    beforeEach(() => vi.mocked(updateSprintAction).mockClear());

    it('leaves archived promises out, without asking about their record', async () => {
        const [goal] = sprint.goals;
        const user = await open({ ...sprint, goals: [{ ...goal, promises: [goal.promises[0], { ...goal.promises[1], archivedOn: '2026-12-20' }] }] });
        await next(user);
        expect(await screen.findByText('1 of 3 promises')).toBeInTheDocument();
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Save' }));
        await waitFor(() => expect(updateSprintAction).toHaveBeenCalled());
        expect(savedPromises().map((p) => p.id)).toEqual([READ]);
    });

    it('asks before a removed promise takes its record with it', async () => {
        const user = await open();
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Remove promise 2' }));
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Save' }));

        expect(await screen.findByRole('dialog', { name: 'Delete this promise and its record?' })).toHaveTextContent('“Gym”');
        expect(updateSprintAction).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'Delete and save' }));
        await waitFor(() => expect(updateSprintAction).toHaveBeenCalledOnce());
        expect(savedPromises().map((p) => p.id)).toEqual([READ]);
        expect(vi.mocked(updateSprintAction).mock.calls[0][1]).toMatchObject({ removed: [GYM] });
    });

    it('brings promises back with their record when a goal is ticked again', async () => {
        const user = await open();
        const goal = screen.getByRole('checkbox', { name: /Finish the thesis/ });
        await user.click(goal);
        await user.click(goal);
        await next(user);
        await screen.findByRole('button', { name: 'Remove promise 2' });
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Save' }));
        await waitFor(() => expect(updateSprintAction).toHaveBeenCalledOnce());
        expect(savedPromises().map((p) => p.id)).toEqual([READ, GYM]);
    });

    it('saves a promise that went from daily to weekly and back', async () => {
        const user = await open();
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Change promise 1' }));
        await user.click(screen.getByRole('button', { name: /Which days/ }));
        await user.click(await screen.findByRole('radio', { name: 'Per week' }));
        await screen.findByRole('radio', { name: '3×' });
        await user.click(screen.getByRole('radio', { name: 'Every day' }));
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Save' }));
        await waitFor(() => expect(updateSprintAction).toHaveBeenCalledOnce());
        expect(savedPromises()[0]).toMatchObject({ type: 'daily', weeklyTarget: undefined });
    });

    it('turns something to do into something to avoid, with a moment and a place', async () => {
        const user = await open();
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Change promise 2' }));
        await user.click(screen.getByRole('radio', { name: 'Avoid it' }));
        await user.click(screen.getByRole('button', { name: /When and where/ }));
        await user.type(await screen.findByRole('textbox', { name: 'When and where' }), 'After lunch');
        await next(user);
        await user.click(await screen.findByRole('button', { name: 'Save' }));
        await waitFor(() => expect(updateSprintAction).toHaveBeenCalledOnce());
        // Three times a week makes no sense for something to avoid
        expect(savedPromises()[1]).toMatchObject({ id: GYM, kind: 'avoid', cue: 'After lunch', type: 'daily', scheduleDays: [0, 1, 2, 3, 4, 5, 6] });
        expect(savedPromises()[0]).toMatchObject({ id: READ, kind: 'do' });
    });

    it('stops at three promises over all goals together', async () => {
        const user = await open();
        await next(user);
        expect(await screen.findByText('2 of 3 promises')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Add a promise' }));
        expect(await screen.findByText('3 of 3 promises')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Add a promise' })).not.toBeInTheDocument();
    });
});

describe('pulling the form down on a phone', () => {
    beforeEach(() => {
        screenIs(true);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });
    const pullDown = () => swipe(screen.getByText('Edit experiment'), [[100, 100], [100, 120], [100, 500]]);

    it('closes it while nothing has been changed', async () => {
        await open();
        pullDown();
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('keeps it once something was typed, because closing would lose it', async () => {
        const user = await open();
        await user.type(screen.getByRole('textbox', { name: 'Name' }), ' at night');
        pullDown();
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Evening reading at night');
    });
});
