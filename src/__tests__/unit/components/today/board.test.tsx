import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TodayBoard } from '@/components/today/today-board';
import type { PromiseCardData } from '@/components/today/promise-card';
import { promiseLook } from '@/lib/promise-look';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';

vi.mock('@/actions/daily-logs', () => ({ markPromiseAction: vi.fn(), finishDayAction: vi.fn() }));

const card = (key: string, over: Partial<PromiseCardData>): PromiseCardData => ({
    key, label: key, kind: 'do', look: promiseLook({ text: key }, 0), howOften: 'Every day', unitsThisWeek: 0, weeklyTarget: 7,
    isComplete: false, days: [], week: [], weeks: [], streak: { current: 0, best: 0, unit: 'day' },
    keptToday: false, brokenToday: false, owedToday: true, dueToday: true, lastKept: { days: 0, ever: false }, ...over,
});

describe('the day on Today', () => {
    const show = (promises: PromiseCardData[]) => render(
        <TodayBoard promises={promises} strip={[]} streak={{ current: 0, best: 0 }} day="2026-12-23" settings={DEFAULT_SETTINGS}
            line={{ energy: null, win: '', noticed: '', more: false }} />
    );

    it('is not all kept when something to avoid happened', () => {
        show([card('Write', { keptToday: true }), card('Scroll', { kind: 'avoid', dueToday: false, brokenToday: true })]);
        expect(screen.queryByText('Everything kept')).toBeNull();
    });
});
