/**
 * Integration Tests for Review Actions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  saveWeekReviewAction,
  createMonthlyReviewAction,
  updateMonthlyReviewAction
} from '@/actions/reviews';
import { getRequiredSession } from '@/lib/auth/server';
import {
  saveWeeklyReview,
  saveMonthlyReview,
  getMonthlyReviewById,
  updateMonthlyReview
} from '@/data-access/reviews';
import { getWeekNumbers } from '@/queries/week-review';
import { getSprintById } from '@/data-access/sprints';
import { createMockSprint, createMockMonthlyReview } from '@/__tests__/mocks/db';
import { NotFoundError } from '@/lib/errors';
import { OneChangeOption } from '@/lib/enums';

// Valid UUIDs for testing
const TEST_SPRINT_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440001';

// Mock dependencies
vi.mock('@/lib/auth/server', async () => {
  const actual = await vi.importActual('@/lib/auth/server');
  return {
    ...actual,
    getRequiredSession: vi.fn(),
  };
});
vi.mock('@/data-access/reviews');
vi.mock('@/queries/week-review', () => ({ getWeekNumbers: vi.fn() }));
vi.mock('@/data-access/sprints');
vi.mock('@/lib/rate-limit', () => ({
  enforceRateLimit: vi.fn(),
}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  unstable_cache: vi.fn((fn) => fn),
}));

describe('saveWeekReviewAction', () => {
  const week = { week: '2024-01-14', oneChange: OneChangeOption.FIX_MORNING, changeText: ' Write first ', lastChange: 'partly' as const, shareLine: 'Kept 4 of 7' };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: TEST_USER_ID },
    } as unknown as { user: { id: string } });
    vi.mocked(getWeekNumbers).mockResolvedValue({
      sprintId: null, kept: 4, target: 7, numbers: { progressRatios: { p1: 0.5 }, evidenceRatio: 40, antiBullshitScore: 100, alerts: [] },
    });
    vi.mocked(saveWeeklyReview).mockResolvedValue('review-1');
  });

  it('saves the answers with the numbers of that week, also without an experiment', async () => {
    const result = await saveWeekReviewAction(week);

    expect(result).toMatchObject({ success: true, data: { id: 'review-1' } });
    expect(getWeekNumbers).toHaveBeenCalledWith(TEST_USER_ID, '2024-01-14');
    expect(saveWeeklyReview).toHaveBeenCalledWith(TEST_USER_ID, '2024-01-14', {
      sprintId: null, progressRatios: { p1: 0.5 }, evidenceRatio: 40, antiBullshitScore: 100, alerts: [],
      oneChange: OneChangeOption.FIX_MORNING, changeText: 'Write first', lastChange: 'partly', shareLine: 'Kept 4 of 7',
    });
  });

  it('refuses a week that does not end on a Sunday', async () => {
    const result = await saveWeekReviewAction({ ...week, week: '2024-01-15' });

    expect(result.success).toBe(false);
    expect(saveWeeklyReview).not.toHaveBeenCalled();
  });
});

describe('createMonthlyReviewAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: TEST_USER_ID },
    } as unknown as { user: { id: string } });
  });

  it('should create a monthly review successfully', async () => {
    const sprint = createMockSprint({ id: TEST_SPRINT_ID, userId: TEST_USER_ID });
    vi.mocked(getSprintById).mockResolvedValue(sprint);
    vi.mocked(saveMonthlyReview).mockResolvedValue('review-1');

    const formData = {
      sprintId: TEST_SPRINT_ID,
      month: '2024-01',
      whoWereYou: 'I was focused and disciplined',
      desiredIdentity: 'yes' as const,
      perceivedProgress: { 'priority-1': 7 },
      actualProgress: { progressRatio: 0.7, evidenceRatio: 70 },
      oneChange: 'Continue with current approach',
    };

    const result = await createMonthlyReviewAction(formData);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.id).toBeDefined();
    }
    expect(saveMonthlyReview).toHaveBeenCalled();
  });

  it('leaves the words of a month alone when only the rating is sent', async () => {
    vi.mocked(getSprintById).mockResolvedValue(createMockSprint({ id: TEST_SPRINT_ID, userId: TEST_USER_ID }));
    vi.mocked(saveMonthlyReview).mockClear().mockResolvedValue('review-1');
    const rating = { sprintId: TEST_SPRINT_ID, month: '2024-01', perceivedProgress: { overall: 7 }, actualProgress: { progressRatio: 0.7, evidenceRatio: 70 } };

    await createMonthlyReviewAction(rating);
    expect(saveMonthlyReview).toHaveBeenLastCalledWith(expect.objectContaining({ whoWereYou: undefined, desiredIdentity: undefined, oneChange: undefined }));

    await createMonthlyReviewAction({ ...rating, whoWereYou: '', oneChange: 'Phone away' });
    expect(saveMonthlyReview).toHaveBeenLastCalledWith(expect.objectContaining({ whoWereYou: null, oneChange: 'Phone away' }));
  });
});

describe('updateMonthlyReviewAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  it('should update a monthly review successfully', async () => {
    const existingReview = createMockMonthlyReview({ id: 'monthly-1', userId: 'user-1' });
    vi.mocked(getMonthlyReviewById).mockResolvedValue(existingReview);
    vi.mocked(updateMonthlyReview).mockResolvedValue([]);

    const updateAction = updateMonthlyReviewAction('monthly-1');
    const result = await updateAction({
      oneChange: 'Updated change for next month',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.id).toBe('monthly-1');
    }
    expect(updateMonthlyReview).toHaveBeenCalled();
  });

  it('should throw NotFoundError when review does not exist', async () => {
    vi.mocked(getMonthlyReviewById).mockResolvedValue(undefined);

    const updateAction = updateMonthlyReviewAction('non-existent');

    await expect(updateAction({
      oneChange: 'Test change',
    })).rejects.toThrow(NotFoundError);
  });
});

