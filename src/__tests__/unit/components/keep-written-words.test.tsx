import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlanningWizardContainer } from '@/components/planning-wizard/wizard-container';
import { ReviewWizardContainer } from '@/components/review-wizard/wizard-container';
import { usePlanningStore } from '@/hooks/stores/use-planning-store';
import { useReviewStore } from '@/hooks/stores/use-review-store';
import type { PlanningWithTypedFields, YearlyReviewWithTypedFields } from '@/lib/types';
import { PlanningFormSchema } from '@/lib/validators/planning';

const mocks = vi.hoisted(() => ({ savePlan: vi.fn(), saveReview: vi.fn(), completeReview: vi.fn(), push: vi.fn() }));

vi.mock('@/actions/planning', () => ({ savePlanningProgressAction: mocks.savePlan, completePlanningAction: vi.fn() }));
vi.mock('@/actions/yearly-reviews', () => ({
  saveYearlyReviewProgressAction: mocks.saveReview,
  completeYearlyReviewAction: mocks.completeReview,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, replace: vi.fn(), refresh: vi.fn() }) }));

const OK = { success: true };
const plan = (over = {}) =>
  ({ id: 'plan-1', year: 2027, currentStep: 1, status: 'draft', brainDump: 'first', wheelOfLife: { health: 5 }, ...over }) as unknown as PlanningWithTypedFields;
const review = (over = {}) =>
  ({ id: 'review-1', year: 2026, currentStep: 3, status: 'draft', wheelRatings: {}, wins: ['Ran'], otherDetails: 'A note', ...over }) as unknown as YearlyReviewWithTypedFields;

const planStore = () => usePlanningStore.getState();
const reviewStore = () => useReviewStore.getState();
const openPlan = (over = {}) => render(<PlanningWizardContainer initialPlanning={plan(over)} />);
const openReview = (over = {}) => render(<ReviewWizardContainer initialReview={review(over)} year={2026} lookBack={null} />);
const write = (change: () => void) => act(async () => change());
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const press = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const lastSent = (save: typeof mocks.savePlan) => save.mock.calls.at(-1)?.[1];

function held(save: typeof mocks.savePlan) {
  let finish!: () => void;
  save.mockReturnValueOnce(new Promise((resolve) => { finish = () => resolve(OK); }));
  return () => act(async () => finish());
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
  mocks.savePlan.mockResolvedValue(OK);
  mocks.saveReview.mockResolvedValue(OK);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.scrollTo = vi.fn() as typeof window.scrollTo;
  planStore().reset();
  reviewStore().reset();
});
afterEach(() => vi.useRealTimers());

describe('the yearly plan', () => {
  it('saves what was written while a save was running', async () => {
    const finish = held(mocks.savePlan);
    openPlan();
    await write(() => planStore().setBrainDump('first, second'));
    await wait(2000);
    expect(mocks.savePlan).toHaveBeenCalledOnce();
    await write(() => planStore().setBrainDump('first, second, third'));
    await finish();
    await wait(10_000);
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: 'first, second, third' });
    expect(planStore().isDirty).toBe(false);
  });

  it('stays under the limit of saves while someone keeps writing', async () => {
    openPlan();
    for (let i = 0; i < 60; i++) {
      await write(() => planStore().setBrainDump(`line ${i}`));
      await wait(1000);
    }
    expect(mocks.savePlan.mock.calls.length).toBeGreaterThan(5);
    expect(mocks.savePlan.mock.calls.length).toBeLessThan(20);
  });

  it('shows what the server has when it is opened again', async () => {
    openPlan().unmount();
    openPlan({ brainDump: 'changed on the phone', wheelOfLife: { health: 8 } });
    expect(planStore().brainDump).toBe('changed on the phone');
    expect(planStore().wheelOfLife).toEqual({ health: 8 });
  });

  it('never shows the plan of the person before', async () => {
    openPlan().unmount();
    openPlan({ id: 'plan-2', brainDump: 'theirs' });
    expect(planStore().brainDump).toBe('theirs');
  });

  it('sends only what was changed here, so an old tab leaves the rest alone', async () => {
    openPlan({ futureIdentity: 'old', annualGoals: [] });
    await write(() => planStore().setBrainDump('new'));
    await wait(2000);
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: 'new' });
  });

  it('saves an emptied text and an emptied list as empty', async () => {
    openPlan({ antiGoals: [{ id: 'a', text: 'rush' }] });
    await write(() => { planStore().setBrainDump(''); planStore().removeAntiGoal('a'); });
    await wait(2000);
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: '', antiGoals: [] });
    expect(PlanningFormSchema.partial().safeParse(lastSent(mocks.savePlan)).success).toBe(true);
  });

  it('saves the other words while one line has no text', async () => {
    openPlan({ antiGoals: [{ id: 'a', text: 'rush' }, { id: 'b', text: 'hide' }] });
    await write(() => { planStore().updateAntiGoal('a', ''); planStore().setBrainDump('more'); });
    await wait(2000);
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: 'more', antiGoals: [expect.objectContaining({ text: 'hide' })] });
  });

  it('keeps how a goal ended', () => {
    openPlan({ annualGoals: [{ id: 'g', text: 'Run', outcome: 'partly' }] });
    expect(planStore().annualGoals[0].outcome).toBe('partly');
  });

  it('says so when a save fails, and tries again by itself', async () => {
    mocks.savePlan.mockRejectedValueOnce(new Error('offline'));
    openPlan();
    await write(() => planStore().setBrainDump('second'));
    await wait(2000);
    expect(screen.getByRole('alert')).toHaveTextContent('Your last changes aren’t saved.');
    await wait(5000);
    expect(mocks.savePlan).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('saves at once when the page is left', async () => {
    const { unmount } = openPlan();
    await write(() => planStore().setBrainDump('second'));
    unmount();
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: 'second' });
  });

  it('saves at once when the app goes to the background', async () => {
    openPlan();
    await write(() => planStore().setBrainDump('second'));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await write(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: 'second' });
  });

  it('still has words that could not be saved when it is opened again', async () => {
    mocks.savePlan.mockRejectedValueOnce(new Error('offline'));
    const { unmount } = openPlan();
    await write(() => planStore().setBrainDump('second'));
    await act(async () => unmount());
    openPlan({ futureIdentity: 'changed on the phone' });
    expect(planStore().brainDump).toBe('second');
    expect(planStore().futureIdentity).toBe('changed on the phone');
    await wait(10_000);
    expect(lastSent(mocks.savePlan)).toEqual({ brainDump: 'second' });
  });
});

describe('the yearly review', () => {
  it('saves what was written while a save was running', async () => {
    const finish = held(mocks.saveReview);
    openReview();
    await write(() => reviewStore().updateWin(0, 'Ran far'));
    await wait(2000);
    await write(() => reviewStore().updateWin(0, 'Ran far, twice'));
    await finish();
    await wait(10_000);
    expect(lastSent(mocks.saveReview)).toEqual({ wins: ['Ran far, twice'] });
  });

  it('moves on when Next cannot save, and says so', async () => {
    mocks.saveReview.mockRejectedValue(new Error('offline'));
    openReview();
    await write(() => reviewStore().updateWin(0, 'Ran far'));
    await press('Next');
    await wait(3000);
    expect(reviewStore().currentStep).toBe(4);
    expect(screen.getByRole('alert')).toHaveTextContent('Your last changes aren’t saved.');
  });

  it('stays on the page when Exit cannot save, and says why', async () => {
    mocks.saveReview.mockRejectedValue(new Error('offline'));
    openReview();
    await write(() => reviewStore().updateWin(0, 'Ran far'));
    // Exit asks once more in a dialog
    await press('Exit');
    await press('Exit');
    await wait(1000);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(reviewStore().currentStep).toBe(3);
    expect(screen.getByRole('alert')).toHaveTextContent('Your last changes aren’t saved.');
  });

  it('leaves once the words are saved', async () => {
    openReview();
    await write(() => reviewStore().updateWin(0, 'Ran far'));
    await press('Exit');
    await press('Exit');
    expect(mocks.saveReview).toHaveBeenCalledOnce();
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/dashboard');
  });

  it('saves the last win and the note as empty after they were deleted', async () => {
    openReview();
    await write(() => { reviewStore().removeWin(0); reviewStore().setOtherDetails(''); });
    await wait(2000);
    expect(lastSent(mocks.saveReview)).toEqual({ wins: [], otherDetails: '' });
  });

  it('finishes with the emptied note, not with the old one', async () => {
    mocks.completeReview.mockResolvedValue({ success: true, redirect: '/dashboard/year?year=2026' });
    openReview({ currentStep: 4 });
    await write(() => reviewStore().setOtherDetails(''));
    await press('Finish review');
    expect(mocks.completeReview.mock.calls[0][1]).toMatchObject({ wins: ['Ran'], otherDetails: '' });
  });
});
