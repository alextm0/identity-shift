import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { format, getISOWeek } from 'date-fns';
import { SlidersHorizontal } from 'lucide-react';
import { getDashboardData } from '@/queries/dashboard';
import { GoTo } from '@/components/layout/go-to';
import { NotStartedCard } from '@/components/today/not-started-card';
import { DayStrip } from '@/components/today/day-strip';
import { LooseTimer } from '@/components/today/loose-timer';
import { CatchUp } from '@/components/today/catch-up';
import { NewDay } from '@/components/today/new-day';
import { FinishDay } from '@/components/today/finish-day';
import { BLOCKERS } from '@/lib/blockers';
import { WeekRows } from '@/components/today/week-rows';
import { changeText } from '@/components/reviews/change-text';
import { TodayBoard } from '@/components/today/today-board';
import { getCurrentReviewAndPlanningYears } from '@/lib/date-utils';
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
    upcomingSprints,
    todayLog,
    completedYearlyReview,
    planning,
    consistencyData,
    prioritiesWithProgress,
    servedGoals,
    away,
    weekChange,
    isReviewDue,
    streak,
    settings,
    now,
    endedSprint,
    hasAnySprint,
  } = await getDashboardData();

  // A new person starts with one experiment, not with an empty dashboard
  if (!hasAnySprint) return <GoTo href="/dashboard/start" />;

  // One idea from the manifesto, the same one all day
  const principle = PRINCIPLES[now.getDay() % PRINCIPLES.length];
  // Their own reason comes first, the manifesto only when there is none
  const words = settings.showWords ? wordsForToday(servedGoals, now) : null;
  const { reviewYear, planningYear } = getCurrentReviewAndPlanningYears(now);
  // What is still open at the turn of the year
  const turning = now.getMonth() === 11 || now.getMonth() === 0 ? [
    !completedYearlyReview && `review ${reviewYear}`,
    planning?.status !== 'completed' && `plan ${planningYear}`,
  ].filter(Boolean).join(', ') : '';
  const today = format(now, 'yyyy-MM-dd');
  const line = {
    energy: todayLog?.energy ?? null,
    win: todayLog?.win ?? '',
    noticed: todayLog?.noticed ?? '',
    blocker: BLOCKERS.find(({ value }) => value === todayLog?.blockerTag)?.value ?? null,
    // Something to avoid only reads as clean today once the day was finished, so that counts as written
    more: Boolean(todayLog?.proof || todayLog?.note
      || (todayLog && prioritiesWithProgress.some((p) => p.kind === 'avoid' && p.keptToday))),
  };

  const experiment = activeSprintsWithMetrics.length > 1
    ? `${activeSprintsWithMetrics.length} experiments running`
    : activeSprint?.name;
  const day = activeSprintsWithMetrics.length === 1 ? activeSprintsWithMetrics[0] : null;

  const lookBack = [
    { href: '/dashboard/weekly', label: 'Weekly review' },
    { href: '/dashboard/monthly', label: 'Monthly review' },
    { href: '/dashboard/statistics', label: 'Statistics' },
    { href: '/dashboard/year', label: turning ? `Your year: ${turning}` : 'Your year' },
  ];

  // What follows the promises, or stands beside them on a wide screen
  const rest = (
    <>
      {!activeSprint && upcomingSprints[0] && (
        <NotStartedCard name={upcomingSprints[0].name} startDate={upcomingSprints[0].startDate} />
      )}

      {activeSprintsWithMetrics.length === 0 && (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">Nothing is running</h2>
          <p className="diri-body mt-0.5 mb-4 text-ink-secondary">When you are ready, pick one small thing to try.</p>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      )}

      {prioritiesWithProgress.length === 0 && <FinishDay key={`finish-${today}`} day={today} saved={line} sounds={settings.sounds} />}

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
    </>
  );

  return (
    <Page className={prioritiesWithProgress.length > 0 ? 'xl:max-w-5xl' : undefined}>
      <PageHeader
        title={format(now, 'EEEE, MMMM d')}
        description={
          <>
            Week {getISOWeek(now)}
            {experiment ? `. ${experiment}` : ''}
            {day && day.currentDay > 0 ? `, day ${day.currentDay} of ${day.sprintDuration}` : ''}
          </>
        }
        corner={
          <Button asChild variant="ghost" size="icon">
            <Link href="/account/settings#today" aria-label="Settings for Today">
              <SlidersHorizontal className="size-5" strokeWidth={1.75} aria-hidden />
            </Link>
          </Button>
        }
      />

      <NewDay day={today} />

      {endedSprint && (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">“{endedSprint.name}” is finished</h2>
          <p className="diri-body mt-1 mb-4 text-ink-secondary">What did you learn? Decide what happens next.</p>
          <CloseSprintButton sprintId={endedSprint.id} label="Persist, pause or pivot" className="w-full sm:w-auto" />
        </section>
      )}

      <CatchUp key={today} days={away} today={today} />

      <WeekRows change={weekChange && changeText(weekChange)} isReviewDue={isReviewDue} />

      {prioritiesWithProgress.length > 0 ? (
        <TodayBoard
          promises={prioritiesWithProgress}
          strip={consistencyData}
          streak={streak}
          day={today}
          settings={settings}
          line={line}
        >
          {rest}
        </TodayBoard>
      ) : (
        <>
          <DayStrip days={consistencyData} />
          <LooseTimer day={today} />
          {rest}
        </>
      )}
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
