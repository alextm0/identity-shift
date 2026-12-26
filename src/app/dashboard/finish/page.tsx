import type { Metadata } from 'next';
import { toneFor } from '@/lib/sound/sounds';
import { Suspense } from 'react';
import { format } from 'date-fns';
import { Page, PageLoading } from '@/components/layout/page';
import { FinishScreen } from '@/components/today/finish-screen';
import { NewDay } from '@/components/today/new-day';
import { BackLink } from '@/components/ui/back-link';
import { getDashboardData } from '@/queries/dashboard';
import { dayLineOf } from '@/use-cases/day-line';

export const metadata: Metadata = { title: 'Finish the day', robots: { index: false, follow: false } };

async function Finish() {
  const { todayLog, prioritiesWithProgress, settings, now } = await getDashboardData();
  const today = format(now, 'yyyy-MM-dd');

  return (
    <Page>
      <div>
        <BackLink href="/dashboard" label="Today" className="mb-4" />
        {/* Left open overnight, it would write into yesterday */}
        <NewDay day={today} />
        <FinishScreen
          key={today}
          promises={prioritiesWithProgress}
          day={today}
          dateName={format(now, 'EEEE, MMMM d')}
          line={dayLineOf(todayLog, prioritiesWithProgress)}
          tone={toneFor(settings, 'dayDone')}
        />
      </div>
    </Page>
  );
}

export default function FinishDayPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Finish />
    </Suspense>
  );
}
