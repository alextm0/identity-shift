import type { ReactNode } from 'react';
import { FocusShell } from '@/components/layout/dashboard-shell';
import { LookProvider } from '@/components/look/look-provider';
import { getSettings } from '@/data-access/settings';
import { getSession } from '@/lib/auth/server';
import { DEFAULT_SETTINGS } from '@/lib/user-settings';

export const dynamic = 'force-dynamic';

/** The yearly review, both writing it and reading it, has the screen to itself. */
export default async function ReviewLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  const { look } = session ? await getSettings(session.user.id) : DEFAULT_SETTINGS;
  return (
    <LookProvider initial={look}>
      <FocusShell>{children}</FocusShell>
    </LookProvider>
  );
}
