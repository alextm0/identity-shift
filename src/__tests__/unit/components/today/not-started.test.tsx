import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DailyLogForm } from '@/components/daily/daily-log-form';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/actions/daily-logs', () => ({ saveDailyAuditAction: vi.fn(), deleteDailyLogAction: vi.fn() }));

describe('Log, before the first day of the experiment', () => {
  // 01:30 on December 23 is still December 22 for someone whose day starts at 04:00
  it('says when it starts, and does not ask for another one', () => {
    render(
      <DailyLogForm
        targetDate={new Date('2026-12-22T10:00:00Z')}
        timeZone="Europe/Bucharest"
        upcomingSprint={{ name: 'read 10 pages', startDate: new Date('2026-12-23T10:00:00Z') }}
        sounds={false}
      />
    );
    expect(screen.getByRole('heading', { name: '“read 10 pages” starts on Wednesday, December 23' })).toBeInTheDocument();
    expect(screen.queryByText('Start an experiment')).not.toBeInTheDocument();
  });
});
