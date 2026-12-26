import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowLeft } from 'lucide-react';
import { Page, PageLoading } from '@/components/layout/page';
import { FinishScreen } from '@/components/today/finish-screen';
import { Button } from '@/components/ui/button';
import { getDashboardData } from '@/queries/dashboard';
import { dayLineOf } from '@/use-cases/day-line';

export const metadata: Metadata = { title: 'Finish the day', robots: { index: false, follow: false } };

async function Finish() {
  const { todayLog, prioritiesWithProgress, settings, now } = await getDashboardData();
  const today = format(now, 'yyyy-MM-dd');

  return (
    <Page>
      <div>
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/dashboard"><ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden /> Today</Link>
        </Button>
        <FinishScreen
          key={today}
          promises={prioritiesWithProgress}
          day={today}
          dateName={format(now, 'EEEE, MMMM d')}
          line={dayLineOf(todayLog, prioritiesWithProgress)}
          sounds={settings.sounds}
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
