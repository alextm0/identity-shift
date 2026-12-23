/**
 * Integration Tests for Daily Logs Actions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { saveDailyAuditAction, deleteDailyLogAction } from '@/actions/daily-logs';
import { getRequiredSession } from '@/lib/auth/server';
import { getSprints } from '@/data-access/sprints';
import { saveDailyAudit, getDailyLogById, deleteDailyLog } from '@/data-access/daily-logs';
import { createMockDailyLog, createMockSprint } from '@/__tests__/mocks/db';
import { NotFoundError } from '@/lib/errors';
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
vi.mock('@/data-access/daily-logs');
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: async () => new Date() }));
vi.mock('@/lib/rate-limit', () => ({
  enforceRateLimit: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
  db: {
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([{}]),
  },
}));
vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  unstable_cache: vi.fn((fn) => fn),
}));

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const JANUARY = { startDate: new Date('2024-01-01T10:00:00Z'), endDate: new Date('2024-01-31T10:00:00Z') };

describe('saveDailyAuditAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  it('should save a new daily audit successfully', async () => {
    const activeSprint = createMockSprint({
      id: VALID_UUID,
      ...JANUARY,
      goals: [
        {
          id: VALID_UUID,
          sprintId: VALID_UUID,
          goalId: VALID_UUID,
          goalText: 'Test Goal',
          sortOrder: 0,
          promises: []
        } as unknown as SprintWithDetails['goals'][number]
      ]
    });
    vi.mocked(getSprints).mockResolvedValue([activeSprint]);
    vi.mocked(saveDailyAudit).mockResolvedValue('log-1');

    const formData = {
      date: new Date('2024-01-15'),
      energy: 3,
      mainGoalId: VALID_UUID,
      promiseCompletions: {
        [VALID_UUID]: true,
      },
    };

    const result = await saveDailyAuditAction(formData);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.message).toContain('successfully');
    }
    expect(saveDailyAudit).toHaveBeenCalled();
  });

  it('saves proof and noticed, keeps an unchosen energy empty, and drops promises of other people', async () => {
    const promises = [{ id: 'mine' }];
    vi.mocked(getSprints).mockResolvedValue([createMockSprint({
      id: VALID_UUID,
      ...JANUARY,
      goals: [{ id: VALID_UUID, promises } as unknown as SprintWithDetails['goals'][number]],
    })]);
    vi.mocked(saveDailyAudit).mockResolvedValue('log-1');

    await saveDailyAuditAction({
      date: new Date('2024-01-15'),
      energy: null,
      mainGoalId: VALID_UUID,
      proof: ' wrote page 1 ',
      noticed: "phone wasn't near",
      promiseCompletions: { mine: true, theirs: true },
    });

    expect(saveDailyAudit).toHaveBeenCalledWith('user-1', { sprintId: VALID_UUID, mainGoalId: VALID_UUID }, expect.objectContaining({
      energy: null,
      proof: 'wrote page 1',
      noticed: "phone wasn't near",
      promiseCompletions: { mine: true },
    }), {});
  });

  it('saves what was kept in an experiment that ended on the day the next one started', async () => {
    const experiment = (id: string, startDate: string, endDate: string, promise: object, active: boolean) => createMockSprint({
      id, active, startDate: new Date(`${startDate}T10:00:00Z`), endDate: new Date(`${endDate}T10:00:00Z`),
      goals: [{ id: `goal-${id}`, promises: [promise] } as unknown as SprintWithDetails['goals'][number]],
    });
    vi.mocked(getSprints).mockResolvedValue([
      experiment('next', '2024-01-15', '2024-01-31', { id: 'swim' }, true), experiment('old', '2024-01-01', '2024-01-15', { id: 'walk', target: 30 }, false),
    ]);
    vi.mocked(saveDailyAudit).mockResolvedValue('log-1');

    await saveDailyAuditAction({ date: new Date('2024-01-15'), promiseCompletions: { walk: true, swim: true, theirs: true } });
    expect(saveDailyAudit).toHaveBeenCalledWith('user-1', { sprintId: 'next', mainGoalId: 'goal-next' }, expect.objectContaining({
      promiseCompletions: { walk: true, swim: true },
    }), { walk: 30 });
  });

  it('saves a day on which nothing is running', async () => {
    vi.mocked(getSprints).mockResolvedValue([]);
    vi.mocked(saveDailyAudit).mockResolvedValue('log-1');

    const result = await saveDailyAuditAction({
      date: new Date('2024-01-15'), energy: 3, mainGoalId: null, noticed: 'quiet day', promiseCompletions: {},
    });
    expect(result.success).toBe(true);
    expect(saveDailyAudit).toHaveBeenCalledWith('user-1', null, expect.objectContaining({ energy: 3, noticed: 'quiet day' }), {});
  });

  it('refuses a day that has not come yet', async () => {
    vi.mocked(getSprints).mockResolvedValue([]);
    const result = await saveDailyAuditAction({ date: new Date(Date.now() + 3 * 86_400_000), promiseCompletions: {} });
    expect(result).toMatchObject({ success: false, error: 'That day has not come yet.' });
  });
});

describe('deleteDailyLogAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getRequiredSession).mockResolvedValue({
      user: { id: 'user-1' },
    } as unknown as { user: { id: string } });
  });

  it('should delete a daily log successfully', async () => {
    const log = createMockDailyLog({ id: 'log-1' });
    vi.mocked(getDailyLogById).mockResolvedValue(log);
    vi.mocked(deleteDailyLog).mockResolvedValue([log]);

    await deleteDailyLogAction(VALID_UUID);

    expect(deleteDailyLog).toHaveBeenCalledWith(VALID_UUID, 'user-1');
  });

  it('should throw NotFoundError when log does not exist', async () => {
    vi.mocked(getDailyLogById).mockResolvedValue(undefined);

    await expect(deleteDailyLogAction(VALID_UUID)).rejects.toThrow(NotFoundError);
  });
});

