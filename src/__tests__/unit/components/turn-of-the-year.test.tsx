import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PlanningPage from '@/app/dashboard/planning/page';
import PlanningViewPage from '@/app/dashboard/planning/view/page';
import { getYearData } from '@/queries/year';

const mocks = vi.hoisted(() => ({ now: vi.fn(), plan: vi.fn(), sprints: vi.fn() }));
const user = { user: { id: 'u1' } };

vi.mock('@/lib/auth/server', () => ({ verifySession: async () => user, getRequiredSession: async () => user }));
vi.mock('@/lib/user-time-zone', () => ({ getUserNow: mocks.now }));
vi.mock('@/data-access/planning', () => ({
  getOrCreatePlanning: mocks.plan,
  getPlanningByUserIdAndYear: mocks.plan,
  getPlanYears: async () => [2027],
}));
vi.mock('@/data-access/sprints', () => ({ getSprints: mocks.sprints }));
vi.mock('@/data-access/daily-logs', () => ({ getDailyLogsBetween: async () => [] }));
vi.mock('@/data-access/promises', () => ({ getPromiseLogsForDateRange: async () => [] }));
vi.mock('@/data-access/yearly-reviews', () => ({ getYearlyReviews: async () => [] }));
vi.mock('@/data-access/settings', () => ({ getSettings: async () => ({ wheelPreset: 'classic' }) }));
vi.mock('@/components/planning-wizard/wizard-container', () => ({ PlanningWizardContainer: () => null }));
vi.mock('@/components/planning-view/planning-view', () => ({ PlanningView: () => null }));

const experiment = (end: string) => ({
  id: 's1', name: 'Run', active: true, startDate: new Date('2026-12-01T10:00:00Z'), endDate: new Date(`${end}T10:00:00Z`),
  goals: [{ id: 'sg', goalId: 'g1', goalText: 'Run', promises: [] }],
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.now.mockResolvedValue(new Date(2026, 11, 30, 9));
  mocks.plan.mockResolvedValue({ id: 'p', year: 2027, status: 'completed', annualGoals: [{ id: 'g1', text: 'Run' }] });
});

describe('an experiment for a goal of the coming year', () => {
  it.each([
    ['is running', '2027-01-20', null, null],
    ['is over and waits for its decision', '2026-12-28', 'over', { href: '/dashboard/sprint', label: 'Decide about your last experiment' }],
  ])('that %s', async (_, end, attach, next) => {
    mocks.sprints.mockResolvedValue([experiment(end)]);
    expect((await getYearData()).turn?.attach).toBe(attach);
    const page = (await PlanningViewPage({ searchParams: Promise.resolve({}) })) as ReactElement<{ next: unknown }>;
    expect(page.props.next).toEqual(next);
  });
});

it('plans the year of the person, not of the server', async () => {
  mocks.now.mockResolvedValue(new Date(2026, 11, 1, 0, 30));
  await PlanningPage({ searchParams: Promise.resolve({ edit: 'true' }) });
  expect(mocks.plan).toHaveBeenLastCalledWith('u1', 2027, 'classic');
  mocks.now.mockResolvedValue(new Date(2026, 10, 30, 23));
  await PlanningPage({ searchParams: Promise.resolve({ edit: 'true' }) });
  expect(mocks.plan).toHaveBeenLastCalledWith('u1', 2026, 'classic');
});
