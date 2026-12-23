import type { Metadata } from "next";
import Link from "next/link";
import { DaysOffSettings } from "@/components/account/days-off-settings";
import { ExportDataButton } from "@/components/account/export-data-button";
import { LogoutAllButton } from "@/components/account/logout-all-button";
import { LogoutButton } from "@/components/account/logout-button";
import { SessionsList } from "@/components/account/sessions-list";
import { TodaySettings } from "@/components/account/today-settings";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Page, PageHeader } from "@/components/layout/page";
import { AppearanceSettings } from "@/components/theme/appearance-settings";
import { Button } from "@/components/ui/button";
import { getSettings } from "@/data-access/settings";
import { getRequiredSession } from "@/lib/auth/server";
import { getUserNow } from "@/lib/user-time-zone";
import { localKey } from "@/use-cases/promise-days";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: "Settings" };

export default async function AccountSettingsPage() {
    const session = await getRequiredSession();
    const [settings, now] = await Promise.all([getSettings(session.user.id), getUserNow(session.user.id)]);
    const profile = [
        { label: "Name", value: session.user.name },
        { label: "Email", value: session.user.email },
    ];

    return (
        <DashboardShell>
            <Page>
                <PageHeader title="Settings" />

                <TodaySettings initial={settings} />

                <DaysOffSettings initial={settings.daysOff} today={localKey(now)} />

                <AppearanceSettings />

                <section aria-labelledby="profile-title" className="space-y-3">
                    <h2 id="profile-title" className="diri-title text-ink">Profile</h2>
                    <dl className="diri-surface-2 divide-y divide-border rounded-2xl">
                        {profile.map(({ label, value }) => (
                            <div key={label} className="diri-body flex items-baseline justify-between gap-6 px-4 py-3">
                                <dt className="shrink-0 text-ink">{label}</dt>
                                <dd className="min-w-0 text-right wrap-anywhere text-ink-secondary">{value || "Not set"}</dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <section aria-labelledby="data-title" className="space-y-3">
                    <div className="space-y-1">
                        <h2 id="data-title" className="diri-title text-ink">Your data</h2>
                        <p className="diri-body text-ink-secondary">
                            For patterns, use the version written for an AI. The JSON file is a full backup.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline">
                            <Link href="/dashboard/import">Bring in How We Feel or Grit</Link>
                        </Button>
                        <Button asChild variant="outline">
                            <Link href="/dashboard/export">Export for AI</Link>
                        </Button>
                        <ExportDataButton />
                    </div>
                </section>

                <section aria-labelledby="security-title" className="space-y-3">
                    <div className="space-y-1">
                        <h2 id="security-title" className="diri-title text-ink">Security</h2>
                        <p className="diri-body text-ink-secondary">
                            Only you can see your record in the app. Whoever runs this app can reach the database behind it.
                        </p>
                    </div>
                    <SessionsList currentId={session.id} />
                    <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline">
                            <Link href="/account/security">Change password</Link>
                        </Button>
                        <LogoutButton />
                        <LogoutAllButton />
                    </div>
                </section>
            </Page>
        </DashboardShell>
    );
}
