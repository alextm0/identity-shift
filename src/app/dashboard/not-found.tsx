import Link from 'next/link';
import { Page, PageHeader } from '@/components/layout/page';
import { Button } from '@/components/ui/button';

export default function DashboardNotFound() {
  return (
    <Page className="md:pt-16">
      <PageHeader title="This page does not exist" description="The link may be old or mistyped." />
      <Button className="self-start" asChild>
        <Link href="/dashboard">Go to Today</Link>
      </Button>
    </Page>
  );
}
