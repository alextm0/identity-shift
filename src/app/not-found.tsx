import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/landing/public-header';
import { FocusShell } from '@/components/layout/dashboard-shell';
import { Page, PageHeader } from '@/components/layout/page';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <FocusShell>
      <Page>
        <PublicHeader />
        <PageHeader
          title="Page not found"
          description="The address may have a typo, or the page is no longer here."
        />
        <Button className="self-start" asChild>
          <Link href="/">Go to the home page</Link>
        </Button>
      </Page>
    </FocusShell>
  );
}
