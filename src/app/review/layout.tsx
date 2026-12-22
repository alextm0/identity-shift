import type { ReactNode } from 'react';
import { FocusShell } from '@/components/layout/dashboard-shell';

export const dynamic = 'force-dynamic';

/** The yearly review, both writing it and reading it, has the screen to itself. */
export default function ReviewLayout({ children }: { children: ReactNode }) {
  return <FocusShell>{children}</FocusShell>;
}
