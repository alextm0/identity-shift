import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FeedbackInbox } from '@/components/feedback/feedback-inbox';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Page, PageHeader } from '@/components/layout/page';
import { BackLink } from '@/components/ui/back-link';
import { listFeedback } from '@/data-access/feedback';
import { verifySession } from '@/lib/auth/server';
import { isAdminEmail } from '@/lib/auth/signup-gate';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Feedback inbox',
    robots: { index: false, follow: false },
};

export default async function FeedbackInboxPage() {
    const session = await verifySession();
    if (!isAdminEmail(session.user.email)) {
        notFound();
    }

    const items = await listFeedback({ limit: 100 });

    return (
        <DashboardShell>
            <Page className="max-w-3xl space-y-6">
                <div>
                    <BackLink href="/account/settings" label="Settings" />
                    <PageHeader title="Feedback inbox" />
                </div>
                <FeedbackInbox initialItems={items} />
            </Page>
        </DashboardShell>
    );
}

