import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDashboardData } from '@/queries/dashboard';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { ConsistencyGrid } from '@/components/dashboard/ConsistencyGrid';
import { DailyLogCTA } from '@/components/dashboard/DailyLogCTA';
import { PrioritiesWorkflow } from '@/components/dashboard/PrioritiesWorkflow';
import { QuickActions } from '@/components/dashboard/QuickActions';
import { MiniCalendar } from '@/components/dashboard/MiniCalendar';
import { appNow } from '@/lib/date-utils';
import { GlassPanel } from '@/components/dashboard/glass-panel';
import { Button } from '@/components/ui/button';
import { CloseSprintButton } from '@/components/sprints/close-sprint-button';
import { PRINCIPLES } from '@/lib/content/manifesto';

export const metadata: Metadata = {
  title: 'Dashboard',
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
    datesWithLogs,
    timeZone,
    endedSprint,
    hasAnySprint,
  } = await getDashboardData();

  // A new person starts with one experiment, not with an empty dashboard
  if (!hasAnySprint) redirect('/dashboard/start');

  // One idea from the manifesto, the same one all day
  const principle = PRINCIPLES[appNow(timeZone).getDay() % PRINCIPLES.length];

  const hasCompletedPlanning = planning?.status === 'completed';

  return (
    <div className="max-w-[1400px] mx-auto md:px-4 lg:px-8 py-2 md:py-10 space-y-8 md:space-y-10">
      <DashboardHeader timeZone={timeZone} sprintName={
        activeSprintsWithMetrics.length > 1
          ? `${activeSprintsWithMetrics.length} experiments`
          : activeSprint?.name ?? "No experiment running"
      } />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Column 1: Metrics & Systems (Left) */}
        <div className="lg:col-span-3 space-y-8 order-2 lg:order-1">
          <ConsistencyGrid consistencyData={consistencyData} />
          <QuickActions
            completedYearlyReview={completedYearlyReview}
            hasCompletedPlanning={hasCompletedPlanning}
          />
        </div>

        {/* Column 2: Active Protocol & Flow (Center) */}
        <div className="lg:col-span-6 space-y-8 order-1 lg:order-2">
          {endedSprint && (
            <GlassPanel className="p-6 border-action-emerald/30">
              <h2 className="text-xl font-bold text-white">“{endedSprint.name}” is finished</h2>
              <p className="mt-2 mb-5 text-white/70">What did you learn? Decide what happens next.</p>
              <CloseSprintButton
                sprintId={endedSprint.id}
                label="Persist, pause or pivot"
                className="h-12 w-full border-transparent bg-action-emerald text-sm text-[#09090b] hover:bg-action-emerald/90 sm:w-auto"
              />
            </GlassPanel>
          )}
          {activeSprintsWithMetrics.length > 0 ? (
            <DailyLogCTA todayStatus={todayStatus} />
          ) : (
            <GlassPanel className="p-6">
              <h2 className="text-xl font-bold text-white">Nothing is running</h2>
              <p className="mt-2 mb-5 text-white/70">When you are ready, pick one small thing to try.</p>
              <Button asChild className="h-12 bg-action-emerald normal-case text-[#09090b] hover:bg-action-emerald/90">
                <Link href="/dashboard/start">Start an experiment</Link>
              </Button>
            </GlassPanel>
          )}

          {prioritiesWithProgress.length > 0 && <PrioritiesWorkflow priorities={prioritiesWithProgress} />}
        </div>

        {/* Column 3: Context & Blueprint (Right) */}
        <div className="lg:col-span-3 space-y-8 order-3">
          <div className="space-y-4">

            <MiniCalendar
              highlightedDates={datesWithLogs}
              timeZone={timeZone}
              sprintStart={activeSprint?.startDate ? new Date(activeSprint.startDate) : undefined}
              sprintEnd={activeSprint?.endDate ? new Date(activeSprint.endDate) : undefined}
            />
          </div>

          <Link href="/docs" className="block">
            <GlassPanel className="p-6 border-white/5 hover:border-focus-violet/20 transition-colors">
              <p className="font-bold text-white">{principle.title}</p>
              <p className="mt-1 leading-relaxed text-white/60">{principle.text}</p>
            </GlassPanel>
          </Link>
        </div>
      </div >
    </div >
  );
}

function DashboardSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-12 animate-pulse">
      <div className="h-16 w-96 bg-white/5 rounded-lg" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 outline-none">
        <div className="lg:col-span-3 space-y-8">
          <div className="h-40 bg-white/5 rounded-2xl" />
          <div className="h-32 bg-white/5 rounded-2xl" />
          <div className="h-64 bg-white/5 rounded-2xl" />
        </div>
        <div className="lg:col-span-6 space-y-8">
          <div className="h-32 bg-white/5 rounded-2xl" />
          <div className="h-96 bg-white/5 rounded-2xl" />
        </div>
        <div className="lg:col-span-3 space-y-8">
          <div className="h-64 bg-white/5 rounded-2xl" />
          <div className="h-48 bg-white/5 rounded-2xl" />
        </div>
      </div>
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
