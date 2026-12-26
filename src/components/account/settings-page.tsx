import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Page, PageHeader } from '@/components/layout/page';
import { Button } from '@/components/ui/button';

/** One page inside Settings, with the way back. */
export function SettingsPage({ title, children }: { title: string; children: ReactNode }) {
    return (
        <DashboardShell>
            <Page>
                <div>
                    <Button asChild variant="ghost" className="-ml-3">
                        <Link href="/account/settings"><ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden /> Settings</Link>
                    </Button>
                    <PageHeader title={title} />
                </div>
                {children}
            </Page>
        </DashboardShell>
    );
}
