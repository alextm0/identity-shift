import type { Metadata } from "next";
import { SettingsMenu } from "@/components/account/settings-menu";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Page, PageHeader } from "@/components/layout/page";
import { getRequiredSession } from "@/lib/auth/server";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: "Settings" };

export default async function AccountSettingsPage() {
    await getRequiredSession();

    return (
        <DashboardShell>
            <Page>
                <PageHeader title="Settings" />
                <SettingsMenu />
            </Page>
        </DashboardShell>
    );
}
