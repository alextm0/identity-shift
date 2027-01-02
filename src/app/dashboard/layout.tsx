import { format } from 'date-fns';
import { LookProvider } from '@/components/look/look-provider';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { PersonClockProvider } from '@/components/layout/person-now';
import { getSettings } from '@/data-access/settings';
import { getSession } from '@/lib/auth/server';
import { getUserNow } from '@/lib/user-time-zone';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const shell = <DashboardShell>{children}</DashboardShell>;
  if (!session) return shell;

  const [{ dayStartsAt, look }, now] = await Promise.all([getSettings(session.user.id), getUserNow(session.user.id)]);
  return (
    <PersonClockProvider drawnAt={format(now, "yyyy-MM-dd'T'HH:mm:ss")} dayStartsAt={dayStartsAt}>
      <LookProvider initial={look}>{shell}</LookProvider>
    </PersonClockProvider>
  );
}
