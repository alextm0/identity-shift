import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DailyLogForm } from '@/components/daily/daily-log-form';
import { FinishDay } from '@/components/today/finish-day';
import { TodayBoard } from '@/components/today/today-board';
import type { PromiseCardData } from '@/components/today/promise-card';
import type { DailyLog, SprintWithDetails } from '@/lib/types';
import { DEFAULT_SETTINGS, type UserSettings } from '@/lib/user-settings';
import type { StripDay } from '@/use-cases/today';

const mocks = vi.hoisted(() => ({
  playSound: vi.fn(),
  prepareSound: vi.fn(),
  markPromiseAction: vi.fn(),
  saveDailyAuditAction: vi.fn(),
  deleteDailyLogAction: vi.fn(),
  finishDayAction: vi.fn(),
}));

vi.mock('@/lib/sound/player', () => ({
  playSound: mocks.playSound,
  prepareSound: mocks.prepareSound,
}));

vi.mock('@/actions/daily-logs', () => ({
  markPromiseAction: mocks.markPromiseAction,
  saveDailyAuditAction: mocks.saveDailyAuditAction,
  deleteDailyLogAction: mocks.deleteDailyLogAction,
  finishDayAction: mocks.finishDayAction,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const DAY = '2026-12-23';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function makeCard(key: string, label: string, color: 'green' | 'blue', kind: PromiseCardData['kind'] = 'do'): PromiseCardData {
  return {
    key,
    label,
    kind,
    look: { color, icon: 'target', view: null },
    howOften: 'Every day',
    unitsThisWeek: 0,
    weeklyTarget: 7,
    isComplete: false,
    days: [{ key: DAY, state: 'today', label: 'Wed' }],
    week: [{ key: DAY, state: 'today', label: 'Wed' }],
    weeks: [],
    streak: { before: 0, current: 0, best: 0, unit: 'day' },
    keptToday: false,
    brokenToday: false,
    owedToday: true,
    dueToday: true,
    lastKept: { days: 0, ever: false },
  };
}

const strip: StripDay[] = [
  { key: DAY, hasLog: false, kept: 0, due: 2, isToday: true },
];

function renderBoard(overrides: Partial<UserSettings> = {}, promises = [makeCard('p1', 'Read', 'green'), makeCard('p2', 'Walk', 'blue')]) {
  const settings = { ...DEFAULT_SETTINGS, ...overrides };
  render(
    <TodayBoard
      promises={promises}
      strip={strip}
      streak={{ before: 0, current: 0, best: 0 }}
      day={DAY}
      settings={settings}
      line={{ energy: null, win: '', noticed: '', more: false }}
    />,
  );
}

const GOAL_ROW_ID = '11111111-1111-4111-8111-111111111111';
const YEAR_GOAL_ID = '22222222-2222-4222-8222-222222222222';
const PROMISE_ID = '33333333-3333-4333-8333-333333333333';

const sprint = {
  id: 's1',
  userId: 'u1',
  name: 'Evening reading',
  startDate: new Date('2026-12-01T10:00:00Z'),
  endDate: new Date('2026-12-28T10:00:00Z'),
  status: 'active',
  goals: [
    {
      id: GOAL_ROW_ID,
      sprintId: 's1',
      goalId: YEAR_GOAL_ID,
      goalText: 'Read more',
      promises: [
        {
          id: PROMISE_ID,
          sprintGoalId: GOAL_ROW_ID,
          text: 'Read 10 pages',
          type: 'daily',
          scheduleDays: [0, 1, 2, 3, 4, 5, 6],
          weeklyTarget: null,
        },
      ],
    },
  ],
} as unknown as SprintWithDetails;

/** What came out of the speaker. */
const heard = () => mocks.playSound.mock.calls.map(([tone]) => tone).filter((tone) => tone !== 'none');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TodayBoard sounds', () => {
  it('plays kept on every kept promise, before the save finishes, and is silent when taking back', async () => {
    const first = deferred<{ success: true }>();
    const second = deferred<{ success: true }>();
    const undo = deferred<{ success: true }>();
    mocks.markPromiseAction
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
      .mockReturnValueOnce(undo.promise);

    renderBoard({ sounds: true, celebrate: true });

    const readBtn = screen.getByRole('button', { name: 'Kept today: Read' });
    const walkBtn = screen.getByRole('button', { name: 'Kept today: Walk' });

    fireEvent.click(readBtn);
    expect(mocks.playSound).toHaveBeenCalledTimes(1);
    expect(mocks.playSound).toHaveBeenLastCalledWith('soft');
    first.resolve({ success: true });

    fireEvent.click(walkBtn);
    expect(mocks.playSound).toHaveBeenCalledTimes(2);
    expect(mocks.playSound).toHaveBeenLastCalledWith('soft');
    second.resolve({ success: true });

    fireEvent.click(readBtn);
    expect(heard()).toEqual(['soft', 'soft']);
    undo.resolve({ success: true });
    await Promise.resolve();
  });

  it('plays sounds even when celebrate is off', () => {
    mocks.markPromiseAction.mockResolvedValue({ success: true });
    renderBoard({ sounds: true, celebrate: false });

    fireEvent.click(screen.getByRole('button', { name: 'Kept today: Read' }));
    expect(mocks.playSound).toHaveBeenCalledExactlyOnceWith('soft');
  });

  it('stays silent when sounds is off', () => {
    mocks.markPromiseAction.mockResolvedValue({ success: true });
    renderBoard({ sounds: false, celebrate: true });

    fireEvent.click(screen.getByRole('button', { name: 'Kept today: Read' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kept today: Walk' }));
    expect(heard()).toEqual([]);
  });
});

describe('something to avoid', () => {
  it('is silent when it happened', () => {
    mocks.markPromiseAction.mockResolvedValue({ success: true });
    renderBoard({ sounds: true }, [makeCard('p1', 'Phone in bed', 'green', 'avoid')]);
    fireEvent.click(screen.getByRole('button', { name: 'It happened: Phone in bed' }));
    expect(mocks.markPromiseAction).toHaveBeenCalledOnce();
    expect(heard()).toEqual([]);
  });
});

describe('FinishDay sounds', () => {
  const line = { energy: null, win: '', noticed: '', more: false };
  const finish = (name = 'Finish the day') => fireEvent.click(screen.getByRole('button', { name }));

  it('opens sound in the tap and plays dayDone only after the save', async () => {
    const save = deferred<{ success: true; data: { clean: string[] } }>();
    mocks.finishDayAction.mockReturnValueOnce(save.promise);
    render(<FinishDay day={DAY} saved={line} open={1} tone="rise" />);
    finish();
    expect(mocks.prepareSound).toHaveBeenCalledOnce();
    expect(mocks.playSound).not.toHaveBeenCalled();
    save.resolve({ success: true, data: { clean: [] } });
    await waitFor(() => expect(mocks.playSound).toHaveBeenCalledExactlyOnceWith('rise'));
  });

  it.each([
    ['the save fails', { success: false, error: 'No' }, { tone: 'rise' as const }],
    ['sounds are off', { success: true, data: { clean: [] } }, { tone: 'none' as const }],
  ])('is silent when %s', async (_, result, props) => {
    mocks.finishDayAction.mockResolvedValueOnce(result);
    render(<FinishDay day={DAY} saved={line} open={1} {...props} />);
    finish();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Finish the day' })).toBeEnabled());
    expect(mocks.finishDayAction).toHaveBeenCalledOnce();
    expect(mocks.playSound).not.toHaveBeenCalled();
  });

  it('is silent when they left the page before the save was done', async () => {
    const save = deferred<{ success: true; data: { clean: string[] } }>();
    mocks.finishDayAction.mockReturnValueOnce(save.promise);
    const { unmount } = render(<FinishDay day={DAY} saved={line} open={1} tone="rise" />);
    finish();
    unmount();
    await act(async () => save.resolve({ success: true, data: { clean: [] } }));
    expect(mocks.playSound).not.toHaveBeenCalled();
  });

  it('is silent when a finished day is changed', async () => {
    mocks.finishDayAction.mockResolvedValueOnce({ success: true, data: { clean: [] } });
    render(<FinishDay day={DAY} saved={{ ...line, energy: 3 }} tone="rise" />);
    fireEvent.click(screen.getByRole('button', { name: 'Energy 4 of 5' }));
    finish('Save changes');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled());
    expect(mocks.finishDayAction).toHaveBeenCalledOnce();
    expect(mocks.playSound).not.toHaveBeenCalled();
  });
});

describe('DailyLogForm sounds', () => {
  it('prepares sound before saving and plays dayDone only after save succeeds', async () => {
    const save = deferred<{ success: true; data: { id: string } }>();
    mocks.saveDailyAuditAction.mockReturnValueOnce(save.promise);

    render(
      <DailyLogForm
        activeSprint={sprint}
        targetDate={new Date(`${DAY}T10:00:00Z`)}
        timeZone="UTC"
        tone="rise"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save my day' }));

    // In the tap itself, before anything is awaited: an iPhone allows it nowhere else
    expect(mocks.prepareSound).toHaveBeenCalledOnce();
    expect(mocks.playSound).not.toHaveBeenCalled();

    save.resolve({ success: true, data: { id: 'log-1' } });
    await waitFor(() => expect(mocks.playSound).toHaveBeenCalledExactlyOnceWith('rise'));
  });

  it('does not play dayDone when saving fails', async () => {
    mocks.saveDailyAuditAction.mockResolvedValueOnce({ success: false, error: 'Failed' });

    render(
      <DailyLogForm
        activeSprint={sprint}
        targetDate={new Date(`${DAY}T10:00:00Z`)}
        timeZone="UTC"
        tone="rise"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save my day' }));

    // In the tap itself, before anything is awaited: an iPhone allows it nowhere else
    expect(mocks.prepareSound).toHaveBeenCalledOnce();
    await waitFor(() => expect(mocks.saveDailyAuditAction).toHaveBeenCalledOnce());
    expect(mocks.playSound).not.toHaveBeenCalled();
  });

  it('is silent when a day that has words already is changed', async () => {
    mocks.saveDailyAuditAction.mockResolvedValueOnce({ success: true, data: { id: 'log-1' } });
    const written = { id: 'log-1', energy: null, noticed: 'Slept late', promiseLogs: [] } as unknown as DailyLog;
    render(<DailyLogForm activeSprint={sprint} targetDate={new Date(`${DAY}T10:00:00Z`)} timeZone="UTC" initialData={written} tone="rise" />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save my day' })); });
    await waitFor(() => expect(mocks.saveDailyAuditAction).toHaveBeenCalledOnce());
    expect(mocks.prepareSound).not.toHaveBeenCalled();
    expect(mocks.playSound).not.toHaveBeenCalled();
  });

  it('calls neither prepareSound nor playSound when the sound is none', async () => {
    mocks.saveDailyAuditAction.mockResolvedValueOnce({ success: true, data: { id: 'log-1' } });

    render(
      <DailyLogForm
        activeSprint={sprint}
        targetDate={new Date(`${DAY}T10:00:00Z`)}
        timeZone="UTC"
        tone="none"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save my day' }));

    await waitFor(() => expect(mocks.saveDailyAuditAction).toHaveBeenCalledOnce());
    expect(mocks.prepareSound).not.toHaveBeenCalled();
    expect(mocks.playSound).not.toHaveBeenCalled();
  });
});
