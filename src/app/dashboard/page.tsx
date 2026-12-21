import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { format, getISOWeek } from 'date-fns';
import { ChevronRight } from 'lucide-react';
import { getDashboardData } from '@/queries/dashboard';
import { DayStrip } from '@/components/today/day-strip';
import { WeekPromises } from '@/components/today/week-promises';
import { appNow, getCurrentReviewAndPlanningYears } from '@/lib/date-utils';
import { Button } from '@/components/ui/button';
import { CloseSprintButton } from '@/components/sprints/close-sprint-button';
import { PRINCIPLES } from '@/lib/content/manifesto';

export const metadata: Metadata = {
  title: 'Today',
  description: 'Track your daily progress, sprint status, and priorities',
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
    timeZone,
    endedSprint,
    hasAnySprint,
  } = await getDashboardData();

  // A new person starts with one experiment, not with an empty dashboard
  if (!hasAnySprint) redirect('/dashboard/start');

  const now = appNow(timeZone);
  // One idea from the manifesto, the same one all day
  const principle = PRINCIPLES[now.getDay() % PRINCIPLES.length];
  const { planningYear } = getCurrentReviewAndPlanningYears();
  const logged = todayStatus === 'completed';

  const experiment = activeSprintsWithMetrics.length > 1
    ? `${activeSprintsWithMetrics.length} experiments running`
    : activeSprint?.name;
  const day = activeSprintsWithMetrics.length === 1 ? activeSprintsWithMetrics[0] : null;

  const lookBack = [
    { href: '/dashboard/weekly', label: 'Weekly review' },
    { href: '/dashboard/monthly', label: 'Monthly mirror' },
    { href: '/dashboard/sprint/metrics', label: 'Experiment numbers' },
    {
      href: completedYearlyReview ? `/review/${completedYearlyReview.year}` : '/review',
      label: completedYearlyReview ? `${completedYearlyReview.year} review` : 'Yearly review',
    },
    {
      href: planning?.status === 'completed' ? '/dashboard/planning/view' : '/dashboard/planning',
      label: `${planningYear} plan`,
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header>
        <h1 className="page-title">{format(now, 'EEEE, MMMM d')}</h1>
        <p className="mt-1 text-[0.9375rem] text-white/65">
          Week {getISOWeek(now)}
          {experiment ? `. ${experiment}` : ''}
          {day && day.currentDay > 0 ? `, day ${day.currentDay} of ${day.sprintDuration}` : ''}
        </p>
      </header>

      {endedSprint && (
        <section className="glass-panel p-5">
          <h2 className="text-[1.0625rem] font-semibold text-white">“{endedSprint.name}” is finished</h2>
          <p className="mt-1 mb-4 text-[0.9375rem] text-white/65">What did you learn? Decide what happens next.</p>
          <CloseSprintButton
            sprintId={endedSprint.id}
            label="Persist, pause or pivot"
            className="h-12 w-full border-transparent bg-action-emerald text-[0.9375rem] text-[#09090b] hover:bg-action-emerald/90 sm:w-auto"
          />
        </section>
      )}

      {activeSprintsWithMetrics.length > 0 ? (
        <section className="glass-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-[1.75rem] leading-tight text-white">
              {logged ? 'Today is logged' : 'Today is not logged yet'}
            </h2>
            <p className="mt-1 text-[0.9375rem] text-white/65">
              {logged ? 'You can still change it.' : 'Kept or not kept, proof, one thing you noticed.'}
            </p>
          </div>
          <Button
            asChild
            className={
              logged
                ? 'h-12 shrink-0 rounded-lg border border-white/15 bg-transparent px-6 text-[0.9375rem] normal-case text-white hover:bg-white/5'
                : 'h-12 shrink-0 rounded-lg bg-action-emerald px-6 text-[0.9375rem] normal-case text-[#09090b] hover:bg-action-emerald/90'
            }
          >
            <Link href="/dashboard/daily">{logged ? 'Edit today' : 'Log today'}</Link>
          </Button>
        </section>
      ) : (
        <section className="glass-panel p-5">
          <h2 className="font-serif text-[1.75rem] leading-tight text-white">Nothing is running</h2>
          <p className="mt-1 mb-4 text-[0.9375rem] text-white/65">When you are ready, pick one small thing to try.</p>
          <Button asChild className="h-12 rounded-lg bg-action-emerald px-6 text-[0.9375rem] normal-case text-[#09090b] hover:bg-action-emerald/90">
            <Link href="/dashboard/start">Start an experiment</Link>
          </Button>
        </section>
      )}

      <DayStrip days={consistencyData} />

      {prioritiesWithProgress.length > 0 && <WeekPromises promises={prioritiesWithProgress} />}

      <section aria-labelledby="lookback-title" className="space-y-3">
        <h2 id="lookback-title" className="text-[1.0625rem] font-semibold text-white">Look back</h2>
        <ul className="glass-panel divide-y divide-white/[0.08] overflow-hidden">
          {lookBack.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="flex h-12 items-center justify-between px-4 text-[0.9375rem] text-white/85 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-violet"
              >
                {link.label}
                <ChevronRight className="h-4 w-4 text-white/45" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Link
        href="/docs"
        className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-violet"
      >
        <p className="font-serif text-xl text-white">{principle.title}</p>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-white/65">{principle.text}</p>
      </Link>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 animate-pulse" aria-label="Loading">
      <div className="h-12 w-72 rounded-lg bg-white/5" />
      <div className="h-32 rounded-[14px] bg-white/5" />
      <div className="h-32 rounded-[14px] bg-white/5" />
      <div className="h-48 rounded-[14px] bg-white/5" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
