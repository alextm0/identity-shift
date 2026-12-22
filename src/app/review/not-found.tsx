import Link from 'next/link';
import { Page, PageHeader } from '@/components/layout/page';
import { Button } from '@/components/ui/button';

export default function ReviewNotFound() {
  return (
    <Page>
      <PageHeader title="Review not found" description="There is no review for this year." />
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/review">Yearly review</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/dashboard">Back to Today</Link>
        </Button>
      </div>
    </Page>
  );
}
