/**
 * Database Mocks
 * 
 * Provides mocked database functions for testing
 */

import { vi } from 'vitest';
import type { DailyLog, SprintWithDetails, Planning, MonthlyReview, YearlyReview, SprintWithPriorities } from '@/lib/types';
import { SprintPriorityType } from '@/lib/enums';

// Mock the database module
export const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  returning: vi.fn().mockResolvedValue([]),
  limit: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
};

// Mock data factories
export function createMockDailyLog(overrides?: Partial<DailyLog>): DailyLog {
  return {
    id: 'log-1',
    userId: 'user-1',
    sprintId: 'sprint-1',
    date: new Date('2024-01-15'),
    energy: 3,
    sleepHours: 7,
    mainGoalId: 'goal-1',
    blockerTag: null,
    mainFocusCompleted: true,
    morningGapMin: 30,
    distractionMin: 15,
    priorities: {
      'priority-1': { done: true, units: 5 },
    },
    proofOfWork: [],
    win: 'Test win',
    drain: null,
    note: null,
    proof: null,
    noticed: null,
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15'),
    ...overrides,
  };
}

export function createMockSprint(overrides?: Partial<SprintWithDetails>): SprintWithDetails {
  return {
    id: 'sprint-1',
    userId: 'user-1',
    name: 'Test Sprint',
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-01-14'),
    priorities: [
      {
        key: 'priority-1',
        label: 'Test Priority',
        type: SprintPriorityType.HABIT,
        weeklyTargetUnits: 5,
      },
    ],
    active: true,
    decision: null,
    decisionNote: null,
    endedOn: null,
    question: null,
    betDays: null,
    goals: [
      {
        id: 'goal-1',
        sprintId: 'sprint-1',
        goalId: 'annual-goal-1',
        goalText: 'Test Goal',
        sortOrder: 0,
        createdAt: new Date('2024-01-01'),
        promises: [
          {
            id: 'promise-1',
            sprintId: 'sprint-1',
            sprintGoalId: 'goal-1',
            text: 'Test Promise',
            type: 'daily' as const,
            scheduleDays: [1, 2, 3, 4, 5],
            weeklyTarget: null,
            kind: 'do',
            cue: null,
            target: null,
            unit: null,
            groupName: null,
            color: null,
            icon: null,
            view: null,
            startsOn: null,
            archivedOn: null,
            skippedOn: null,
            seriesId: null,
            sortOrder: 0,
            createdAt: new Date('2024-01-01'),
            updatedAt: new Date('2024-01-01'),
          }
        ]
      }
    ],
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  };
}

export function createMockSprintWithPriorities(overrides?: Partial<SprintWithPriorities>): SprintWithPriorities {
  return {
    id: 'sprint-1',
    userId: 'user-1',
    name: 'Test Sprint',
    startDate: new Date('2024-01-01'),
    endDate: new Date('2024-01-14'),
    priorities: [],
    active: true,
    decision: null,
    decisionNote: null,
    endedOn: null,
    question: null,
    betDays: null,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  };
}

export function createMockPlanning(overrides?: Partial<Planning>): Planning {
  return {
    id: 'planning-1',
    userId: 'user-1',
    year: new Date().getFullYear() + 1,
    previousIdentity: null,
    brainDump: null,
    futureIdentity: 'I am becoming the person who achieves their goals',
    activeGoals: [],
    backlogGoals: [],
    archivedGoals: [],
    goals: [],
    annualGoalIds: [],
    annualGoals: [],
    wheelOfLife: {
      health: 5,
      mental_clarity: 5,
      career: 5,
    },
    targetWheelOfLife: null,
    wheelVisionStatements: null,
    futureYouLetter: null,
    antiVision: null,
    antiGoals: null,
    commitmentStatement: null,
    signatureImage: null,
    signedAt: null,
    lastArchiveReviewDate: null,
    status: 'draft',
    currentModule: 1,
    currentStep: 1,
    currentGoalIndex: 0,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    completedAt: null,
    ...overrides,
  };
}

export function createMockMonthlyReview(overrides?: Partial<MonthlyReview>): MonthlyReview {
  return {
    id: 'monthly-review-1',
    userId: 'user-1',
    sprintId: 'sprint-1',
    month: '2024-01',
    whoWereYou: null,
    desiredIdentity: null,
    perceivedProgress: {
      'priority-1': 7,
    },
    actualProgress: {
      progressRatio: 0.7,
      evidenceRatio: 70,
    },
    oneChange: null,
    createdAt: new Date('2024-01-31'),
    ...overrides,
  };
}

export function createMockYearlyReview(overrides?: Partial<YearlyReview>): YearlyReview {
  return {
    id: 'yearly-review-1',
    userId: 'user-1',
    year: 2025,
    status: 'draft',
    currentStep: 1,
    wheelRatings: null,
    wheelWins: null,
    wheelGaps: null,
    wins: null,
    otherDetails: null,
    completedAt: null,
    createdAt: new Date('2024-12-01'),
    updatedAt: new Date('2024-12-01'),
    ...overrides,
  };
}

