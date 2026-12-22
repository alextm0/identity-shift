import type { Metadata } from 'next';
import { AccountView } from '@neondatabase/neon-js/auth/react/ui';
import { accountViewPaths } from '@neondatabase/neon-js/auth/react/ui/server';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Page, PageHeader } from '@/components/layout/page';

export const dynamicParams = false;

export function generateStaticParams() {
    return Object.values(accountViewPaths).map((path) => ({ path }));
}

const TITLES: Record<string, string> = {
    settings: 'Settings',
    security: 'Security',
    teams: 'Teams',
    'api-keys': 'API keys',
    organizations: 'Organizations',
};

interface AccountPageProps {
    params: Promise<{ path: string }>;
}

export async function generateMetadata({ params }: AccountPageProps): Promise<Metadata> {
    const { path } = await params;
    return { title: TITLES[path] ?? 'Account' };
}

export default async function AccountPage({ params }: AccountPageProps) {
    const { path } = await params;

    return (
        <DashboardShell>
            <Page>
                <PageHeader title={TITLES[path] ?? 'Account'} />
                <div className="account-view-wrapper">
                    <AccountView path={path} />
                </div>
            </Page>
        </DashboardShell>
    );
}
