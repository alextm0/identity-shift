/**
 * Integration Tests for Sprint Actions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { startSprintAction, startExperimentAction, closeSprintAction } from '@/actions/sprints';
import { getRequiredSession } from '@/lib/auth/server';
import { createSprint, getSprintById, closeSprintById, getActiveSprints } from '@/data-access/sprints';
import { createMockSprint, createMockSprintWithPriorities } from '@/__tests__/mocks/db';
import { SprintWithDetails } from '@/lib/types';

// Mock dependencies
vi.mock('@/lib/auth/server', async () => {
  const actual = await vi.importActual('@/lib/auth/server');
  return {
    ...actual,
    getRequiredSession: vi.fn(),
  };
});
vi.mock('@/data-access/sprints');
vi.mock('@/data-access/settings', async () => ({ getSettings: async () => (await import('@/lib/user-settings')).DEFAULT_SETTINGS }));
vi.mock('@/lib/rate-limit', () => ({
  enforceRateLimit: vi.fn(),
}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  unstable_cache: vi.fn((fn) => fn),
}));

describe('startSprintAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
    vi.mocked(getActiveSprints).mockResolvedValue([]);
  });

  const validForm = {
    name: 'Second Sprint',
    startDate: '2024-01-01',
    endDate: '2024-01-14',
    goals: [
      {
        goalId: '550e8400-e29b-41d4-a716-446655440000',
        goalText: 'Health Goal',
        promises: [{ text: 'Gym', type: 'daily' as const, scheduleDays: [1, 3, 5] }],
      },
    ],
  };

  it('refuses a second sprint while one is still running', async () => {
    const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    vi.mocked(getActiveSprints).mockResolvedValue([
      createMockSprintWithPriorities({ id: 'running', name: 'Current', endDate: future }),
    ]);

    const result = await startSprintAction(validForm);
    expect(result).toMatchObject({ success: false, error: expect.stringContaining('"Current" is still open') });
    expect(createSprint).not.toHaveBeenCalled();
  });

  it('also waits for a decision on a sprint whose end date has passed', async () => {
    const past = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    vi.mocked(getActiveSprints).mockResolvedValue([
      createMockSprintWithPriorities({ id: 'stale', endDate: past }),
    ]);

    expect((await startSprintAction(validForm)).success).toBe(false);
    expect((await startExperimentAction({ promises: [{ text: 'read', timesPerWeek: 7 }], weeks: 4 })).success).toBe(false);
    expect(createSprint).not.toHaveBeenCalled();
  });

  it('refuses more than three promises across goals', async () => {
    const promises = [1, 2].map((n) => ({ text: `Promise ${n}`, type: 'daily' as const, scheduleDays: [1] }));
    const goals = [validForm.goals[0], validForm.goals[0]].map((g) => ({ ...g, promises }));

    const result = await startSprintAction({ ...validForm, goals });

    expect(result).toMatchObject({ success: false, error: expect.stringContaining('You have 4') });
  });

  it('starts an experiment without any yearly plan, text kept as typed', async () => {
    const result = await startExperimentAction({ promises: [{ text: " don't snooze ", type: 'daily', scheduleDays: [1, 2] }], weeks: 4 });

    expect(result.success).toBe(true);
    expect(createSprint).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1', name: "don't snooze" }));
  });

  it('should create a new sprint successfully', async () => {
    const newSprint = createMockSprintWithPriorities({ id: 'sprint-1' });
    vi.mocked(createSprint).mockResolvedValue(newSprint);

    const formData = {
      name: 'Test Sprint',
      startDate: '2024-01-01',
      endDate: '2024-01-14',
      goals: [
        {
          goalId: '550e8400-e29b-41d4-a716-446655440000',
          goalText: 'Health Goal',
          promises: [
            {
              text: 'Gym',
              type: 'daily' as const,
              scheduleDays: [1, 3, 5],
            },
          ],
        },
      ],
    };

    const result = await startSprintAction(formData);

    expect(result.success).toBe(true);
    expect(createSprint).toHaveBeenCalled();
  });
});

describe('closeSprintAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  it('should close a sprint successfully', async () => {
    const sprint = createMockSprint({ id: 'sprint-1', active: true });
    vi.mocked(getSprintById).mockResolvedValue(sprint as SprintWithDetails);
    vi.mocked(closeSprintById).mockResolvedValue([{ ...sprint, active: false }]);

    await closeSprintAction({ sprintId: 'sprint-1', decision: 'pivot', note: ' mornings work ' });

    expect(closeSprintById).toHaveBeenCalledWith('sprint-1', 'user-1', 'pivot', 'mornings work', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
  });

  it('does not end what has not started', async () => {
    const start = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    vi.mocked(getSprintById).mockResolvedValue(createMockSprint({ id: 'sprint-1', active: true, startDate: start }) as SprintWithDetails);

    const result = await closeSprintAction({ sprintId: 'sprint-1', decision: 'pause' });

    expect(result).toMatchObject({ success: false, error: expect.stringContaining('has not started yet') });
    expect(closeSprintById).not.toHaveBeenCalled();
  });

  it('refuses to close without a real decision', async () => {
    const result = await closeSprintAction({ sprintId: 'sprint-1', decision: 'maybe' });

    expect(result.success).toBe(false);
    expect(closeSprintById).not.toHaveBeenCalled();
  });

  it('should report when the sprint does not exist', async () => {
    vi.mocked(getSprintById).mockResolvedValue(undefined);

    const result = await closeSprintAction({ sprintId: 'non-existent', decision: 'pause' });
    expect(result).toMatchObject({ success: false, error: 'Experiment not found' });
  });
});

