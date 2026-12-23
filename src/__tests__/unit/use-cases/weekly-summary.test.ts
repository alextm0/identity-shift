/**
 * Unit Tests for Weekly Summary Use Case
 */

import { addDays, setHours, startOfWeek } from 'date-fns';
import { describe, it, expect } from 'vitest';
import { calculateWeeklySummary } from '@/use-cases/weekly-summary';
import { createMockDailyLog, createMockSprint } from '@/__tests__/mocks/db';
import type { SprintWithDetails, PromiseLog } from '@/lib/types';

/** A day of the running week, Monday being 0. */
const thisWeek = (day: number) => setHours(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), day), 12);

describe('calculateWeeklySummary', () => {
  it('should calculate priority summary correctly', () => {
    const sprint = {
      ...createMockSprint(),
      // Sprint covers the whole current week, so targets are the full week's
      startDate: new Date(2000, 0, 1),
      endDate: new Date(2100, 0, 1),
      goals: [
        {
          id: 'goal-1',
          goalText: 'Goal 1',
          promises: [
            {
              id: 'promise-1',
              text: 'Promise 1',
              type: 'daily',
              scheduleDays: [1, 2, 3, 4, 5], // 5 days
            },
            {
              id: 'promise-2',
              text: 'Promise 2',
              type: 'weekly',
              weeklyTarget: 3,
            },
          ],
        },
      ],
    } as Partial<SprintWithDetails> as SprintWithDetails;

    const promiseLogs: PromiseLog[] = [
      { id: 'pl-1', promiseId: 'promise-1', completed: true, date: thisWeek(0), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
      { id: 'pl-2', promiseId: 'promise-1', completed: true, date: thisWeek(1), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
      { id: 'pl-3', promiseId: 'promise-1', completed: true, date: thisWeek(2), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
      { id: 'pl-4', promiseId: 'promise-2', completed: true, date: thisWeek(0), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
      { id: 'pl-5', promiseId: 'promise-2', completed: true, date: thisWeek(1), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
    ];

    const logs = [
      createMockDailyLog({ energy: 3 }),
      createMockDailyLog({ energy: 4 }),
    ];

    const summary = calculateWeeklySummary(logs, [sprint], promiseLogs);

    expect(summary.prioritySummary['promise-1']).toEqual(expect.objectContaining({
      label: 'Promise 1',
      actual: 3,
      target: 5,
      ratio: 0.6,
    }));

    const p2 = summary.prioritySummary['promise-2'];
    expect(p2.label).toBe('Promise 2');
    expect(p2.actual).toBe(2);
    expect(p2.target).toBe(3);
    expect(p2.ratio).toBeCloseTo(0.666, 2);
    expect(p2.status).toBeDefined();
  });

  it('should calculate average energy correctly', () => {
    const sprint = { ...createMockSprint(), goals: [] } as Partial<SprintWithDetails> as SprintWithDetails;
    const logs = [
      createMockDailyLog({ energy: 3 }),
      createMockDailyLog({ energy: 4 }),
      createMockDailyLog({ energy: 5 }),
    ];

    const summary = calculateWeeklySummary(logs, [sprint], []);
    expect(summary.avgEnergy).toBe(4);
  });

  it('should calculate total actual units', () => {
    const sprint = { ...createMockSprint(), goals: [] } as Partial<SprintWithDetails> as SprintWithDetails;
    const promiseLogs: PromiseLog[] = [
      { id: 'pl-1', promiseId: 'p1', completed: true, date: new Date(), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
      { id: 'pl-2', promiseId: 'p2', completed: true, date: new Date(), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
      { id: 'pl-3', promiseId: 'p3', completed: false, date: new Date(), createdAt: new Date(), userId: 'test-user', dailyLogId: null },
    ];
    const logs = [createMockDailyLog()];

    const summary = calculateWeeklySummary(logs, [sprint], promiseLogs);
    expect(summary.totalActualUnits).toBe(2);
  });

  it('should return correct logs count', () => {
    const sprint = { ...createMockSprint(), goals: [] } as Partial<SprintWithDetails> as SprintWithDetails;
    const logs = Array(5).fill(null).map(() => createMockDailyLog());

    const summary = calculateWeeklySummary(logs, [sprint], []);
    expect(summary.logsCount).toBe(5);
  });

  describe('pace, for someone who starts in the middle of a week', () => {
    // Friday, January 1, 2027
    const friday = new Date(2027, 0, 1, 12);
    const sprint = {
      ...createMockSprint(),
      startDate: friday,
      endDate: new Date(2027, 0, 28, 12),
      goals: [{ id: 'g', goalText: 'Read', promises: [{ id: 'p', text: 'Read', type: 'daily', scheduleDays: null }] }],
    } as unknown as SprintWithDetails;
    const kept = (days: number[]) => days.map((d) => ({ id: `l${d}`, promiseId: 'p', completed: true, date: new Date(2027, 0, d, 12) })) as PromiseLog[];
    const status = (now: Date, days: number[]) => calculateWeeklySummary([], [sprint], kept(days), now).prioritySummary.p.status;

    it('is on track on the first day, kept or not yet', () => {
      expect(status(friday, [1])).toBe('on-track');
      expect(status(friday, [])).toBe('on-track');
    });

    it('is at risk once an earlier day of the experiment was missed', () => {
      expect(status(new Date(2027, 0, 2, 12), [])).toBe('at-risk');
      expect(status(new Date(2027, 0, 2, 12), [1])).toBe('on-track');
    });
  });
});
