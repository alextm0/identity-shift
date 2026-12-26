import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { getDashboardData } from '@/queries/dashboard';
import { GoTo } from '@/components/layout/go-to';
import { NotStartedCard } from '@/components/today/not-started-card';
import { DayStrip } from '@/components/today/day-strip';
import { LooseTimer } from '@/components/today/loose-timer';
import { IdeaCard } from '@/components/today/idea-card';
import { NewDay } from '@/components/today/new-day';
import { FinishEntry } from '@/components/today/finish-entry';
import { WeekRows } from '@/components/today/week-rows';
import { changeText } from '@/components/reviews/change-text';
import { TodayBoard } from '@/components/today/today-board';
import { YearTurn } from '@/components/year/year-turn';
import { Page, PageHeader, PageLoading } from '@/components/layout/page';
import { Button } from '@/components/ui/button';
import { CloseSprintButton } from '@/components/sprints/close-sprint-button';
import { cn } from '@/lib/utils';
import { wordsForToday } from '@/use-cases/year';
import { dayLineOf, isWritten } from '@/use-cases/day-line';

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
    yearSteps,
    consistencyData,
    prioritiesWithProgress,
    servedGoals,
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

  const words = settings.showWords ? wordsForToday(servedGoals, now) : null;
  const today = format(now, 'yyyy-MM-dd');
  const line = dayLineOf(todayLog, prioritiesWithProgress);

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

      {prioritiesWithProgress.length === 0 && <FinishEntry finishFrom={settings.finishFrom} finished={isWritten(line)} />}

      {/* A new one each day, the same all day */}
      <IdeaCard first={now.getDay()} words={words && { why: words.why!, goal: words.text }} />
    </>
  );

  // Closer together on a phone, so that the first promise is in sight at once
  return (
    <Page className={cn('space-y-5 md:space-y-8', prioritiesWithProgress.length > 0 && 'xl:max-w-5xl')}>
      <PageHeader title={format(now, 'EEEE, MMMM d')} />

      <NewDay day={today} />

      {endedSprint && (
        <section className="diri-surface-2 rounded-2xl p-5">
          <h2 className="diri-title text-ink">“{endedSprint.name}” is finished</h2>
          <p className="diri-body mt-1 mb-4 text-ink-secondary">What did you learn? Decide what happens next.</p>
          <CloseSprintButton sprintId={endedSprint.id} label="Persist, pause or pivot" className="w-full sm:w-auto" />
        </section>
      )}

      <WeekRows change={weekChange && changeText(weekChange)} isReviewDue={isReviewDue} />

      {yearSteps && <YearTurn steps={yearSteps} />}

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
