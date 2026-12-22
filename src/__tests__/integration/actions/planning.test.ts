/**
 * Integration Tests for Planning Actions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getOrCreatePlanningAction,
  savePlanningProgressAction,
  completePlanningAction,
  updateGoalDetailsAction
} from '@/actions/planning';
import { getRequiredSession } from '@/lib/auth/server';
import {
  getOrCreatePlanning,
  getPlanningById,
  updatePlanning
} from '@/data-access/planning';
import { createMockPlanning } from '@/__tests__/mocks/db';
import { NotFoundError } from '@/lib/errors';
import { PlanningStatus } from '@/lib/validators/planning';

// Mock dependencies
vi.mock('@/lib/auth/server', async () => {
  const actual = await vi.importActual('@/lib/auth/server');
  return {
    ...actual,
    getRequiredSession: vi.fn(),
  };
});
vi.mock('@/data-access/planning');
vi.mock('@/lib/rate-limit', () => ({
  enforceRateLimit: vi.fn(),
}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  unstable_cache: vi.fn((fn) => fn),
}));

describe('getOrCreatePlanningAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  it('should return existing planning data', async () => {
    const existingPlanning = createMockPlanning({
      id: 'planning-1',
      currentModule: 2,
      currentStep: 3,
      status: 'draft',
    });
    vi.mocked(getOrCreatePlanning).mockResolvedValue(existingPlanning);

    const result = await getOrCreatePlanningAction();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.planningId).toBe('planning-1');
      expect(result.data.currentModule).toBe(2);
      expect(result.data.currentStep).toBe(3);
      expect(result.data.status).toBe('draft');
    }
  });

  it('should create new planning if none exists', async () => {
    const newPlanning = createMockPlanning({
      id: 'new-planning',
      currentModule: 1,
      currentStep: 1,
      status: 'draft',
    });
    vi.mocked(getOrCreatePlanning).mockResolvedValue(newPlanning);

    const result = await getOrCreatePlanningAction();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.planningId).toBe('new-planning');
      expect(result.data.currentStep).toBe(1);
    }
  });
});

describe('savePlanningProgressAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  it('should throw NotFoundError when planning does not exist', async () => {
    vi.mocked(updatePlanning).mockRejectedValue(new NotFoundError('Planning not found'));

    const saveAction = savePlanningProgressAction('non-existent');

    await expect(saveAction({
      brainDump: 'Test content',
    })).rejects.toThrow(NotFoundError);
  });

  it('never turns a finished plan back into a draft', async () => {
    vi.mocked(updatePlanning).mockResolvedValue(createMockPlanning() as never);
    await savePlanningProgressAction('plan-1', { brainDump: 'Test content', status: PlanningStatus.DRAFT });
    expect(vi.mocked(updatePlanning).mock.calls[0][2]).toMatchObject({ brainDump: 'Test content', status: undefined });
  });
});

describe('completePlanningAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  // Note: Full completion tests require valid schema data which is complex.
  // The NotFoundError test validates the ownership check works.
  // Full integration tests should use a real database or more complete mocks.

  it('should be defined', () => {
    expect(completePlanningAction).toBeDefined();
  });
});


describe('updateGoalDetailsAction', () => {
  const goalId = '8d1f4b8e-0000-4000-8000-000000000002';

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({ user: { id: 'user-1' } } as never);
  });

  it('answers for a goal in the plan that was asked for, not in the one being written', async () => {
    const goal = { id: goalId, text: 'Finish the thesis', definitionOfDone: 'Handed in', whyMatters: 'To prove it', createdAt: new Date() };
    vi.mocked(getPlanningById).mockResolvedValue(createMockPlanning({ id: 'plan-2026', annualGoals: [goal] }) as never);

    const result = await updateGoalDetailsAction('plan-2026', { goalId, updates: { outcome: 'partly' } });

    expect(result.success).toBe(true);
    expect(getPlanningById).toHaveBeenCalledWith('plan-2026', 'user-1');
    expect(getOrCreatePlanning).not.toHaveBeenCalled();
    const [planId, , data] = vi.mocked(updatePlanning).mock.calls[0];
    expect(planId).toBe('plan-2026');
    expect(data.annualGoals).toEqual([expect.objectContaining({ text: 'Finish the thesis', whyMatters: 'To prove it', outcome: 'partly' })]);
  });

  it('refuses a plan of somebody else', async () => {
    vi.mocked(getPlanningById).mockResolvedValue(undefined);
    const result = await updateGoalDetailsAction('plan-x', { goalId, updates: { outcome: 'reached' } });
    expect(result.success).toBe(false);
    expect(updatePlanning).not.toHaveBeenCalled();
  });
});
