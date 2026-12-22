import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { format, getISOWeek } from 'date-fns';
import { getDashboardData } from '@/queries/dashboard';
import { DayStrip } from '@/components/today/day-strip';
import { WeekPromises } from '@/components/today/week-promises';
import { appNow, getCurrentReviewAndPlanningYears } from '@/lib/date-utils';
import { Page, PageHeader, PageLoading } from '@/components/layout/page';
import { Button } from '@/components/ui/button';
import { LinkList } from '@/components/ui/link-list';
import { CloseSprintButton } from '@/components/sprints/close-sprint-button';
import { wordsForToday } from '@/use-cases/year';
import { PRINCIPLES } from '@/lib/content/manifesto';

export const metadata: Metadata = {
  title: 'Today',
  description: 'Track your daily progress, your experiment, and priorities',
  robots: {
    index: false,
    follow: false,
  },
};

async function DashboardContent() {
  const {
    activeSprint,
    activeSprintsWithMetrics,
    todayStatus,
    completedYearlyReview,
    planning,
    consistencyData,
    prioritiesWithProgress,
    servedGoals,
    timeZone,
    endedSprint,
    hasAnySprint,
  } = await getDashboardData();

  // A new person starts with one experiment, not with an empty dashboard
  if (!hasAnySprint) redirect('/dashboard/start');

  const now = appNow(timeZone);
  // One idea from the manifesto, the same one all day
  const principle = PRINCIPLES[now.getDay() % PRINCIPLES.length];
  // Their own reason comes first, the manifesto only when there is none
  const words = wordsForToday(servedGoals, now);
  const { reviewYear, planningYear } = getCurrentReviewAndPlanningYears(now);
  const turning = (now.getMonth() === 11 || now.getMonth() === 0)
    && !(completedYearlyReview && planning?.status === 'completed');
  const logged = todayStatus === 'completed';

  const experiment = activeSprintsWithMetrics.length > 1
    ? `${activeSprintsWithMetrics.length} experiments running`
    : activeSprint?.name;
  const day = activeSprintsWithMetrics.length === 1 ? activeSprintsWithMetrics[0] : null;

  const lookBack = [
    { href: '/dashboard/weekly', label: 'Weekly review' },
    { href: '/dashboard/monthly', label: 'Monthly review' },
    { href: '/dashboard/sprint/metrics', label: 'Experiment numbers' },
    { href: '/dashboard/year', label: turning ? `Your year: review ${reviewYear}, plan ${planningYear}` : 'Your year' },
  ];

  return (
    <Page>
      <PageHeader
        title={format(now, 'EEEE, MMMM d')}
        description={
          <>
            Week {getISOWeek(now)}
            {experiment ? `. ${experiment}` : ''}
            {day && day.currentDay > 0 ? `, day ${day.currentDay} of ${day.sprintDuration}` : ''}
          </>
        }
      />

      {endedSprint && (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">“{endedSprint.name}” is finished</h2>
          <p className="diri-body mt-1 mb-4 text-ink-secondary">What did you learn? Decide what happens next.</p>
          <CloseSprintButton sprintId={endedSprint.id} label="Persist, pause or pivot" className="w-full sm:w-auto" />
        </section>
      )}

      {activeSprintsWithMetrics.length > 0 ? (
        <section className="diri-surface-2 flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="diri-title text-ink">{logged ? 'Today is logged' : 'Today is not logged yet'}</h2>
            <p className="diri-body mt-0.5 text-ink-secondary">
              {logged ? 'You can still change it.' : 'Kept or not kept, proof, one thing you noticed.'}
            </p>
          </div>
          <Button asChild size="lg" variant={logged ? 'outline' : 'default'}>
            <Link href="/dashboard/daily">{logged ? 'Edit today' : 'Log today'}</Link>
          </Button>
        </section>
      ) : (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">Nothing is running</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">When you are ready, pick one small thing to try.</p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      )}

      <DayStrip days={consistencyData} />

      {prioritiesWithProgress.length > 0 && <WeekPromises promises={prioritiesWithProgress} />}

      <section aria-labelledby="lookback-title" className="space-y-3">
        <h2 id="lookback-title" className="diri-title text-ink">Look back</h2>
        <LinkList links={lookBack} />
      </section>

      <div className="border-t border-border pt-6">
        {words ? (
          <Link href="/dashboard/year" className="block rounded-lg">
            <p className="diri-title wrap-anywhere text-pretty text-ink">“{words.why}”</p>
            <p className="diri-body mt-0.5 wrap-anywhere text-ink-secondary">What you said about: {words.text}</p>
          </Link>
        ) : (
          <Link href="/docs" className="block rounded-lg">
            <p className="diri-title text-ink">{principle.title}</p>
            <p className="diri-body mt-0.5 text-ink-secondary">{principle.text}</p>
          </Link>
        )}
      </div>
    </Page>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
