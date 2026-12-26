import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WeekReviewSteps } from '@/components/reviews/week-review-steps';
import { drag } from '@/__tests__/utils/drag';

vi.mock('@/actions/reviews', () => ({ saveWeekReviewAction: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const review = {
    week: '2026-12-27', isOver: false, isAhead: false, kept: 3, target: 7, saved: null, before: null,
    record: { days: [], promises: [], daysLogged: 3, daysToLog: 7, energy: 3 },
} as unknown as Parameters<typeof WeekReviewSteps>[0];

const step = () => screen.getByRole('img', { name: /^Step/ }).getAttribute('aria-label');
// The step that is leaving stays in the page while it fades
const flick = (from: number, to: number) =>
    drag(screen.getAllByRole('heading', { level: 1 }).at(-1)!, [[from, 300], [(from + to) / 2, 302], [to, 304]]);

describe('swiping through the week review', () => {
    it('goes on to the left and back to the right', () => {
        render(<WeekReviewSteps {...review} />);
        flick(300, 120);
        expect(step()).toBe('Step 2 of 4');
        flick(120, 300);
        expect(step()).toBe('Step 1 of 4');
    });

    it('has nothing before the first step, and does not skip a question', () => {
        render(<WeekReviewSteps {...review} />);
        flick(120, 300);
        expect(step()).toBe('Step 1 of 4');
        flick(300, 120);
        flick(300, 120);
        expect(step()).toBe('Step 3 of 4');
        // The one change is not picked yet
        flick(300, 120);
        expect(step()).toBe('Step 3 of 4');
    });
});
