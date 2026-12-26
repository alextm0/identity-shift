import type { Metadata } from "next";
import Link from "next/link";
import { LogoutAllButton } from "@/components/account/logout-all-button";
import { LogoutButton } from "@/components/account/logout-button";
import { SessionsList } from "@/components/account/sessions-list";
import { SettingsPage } from "@/components/account/settings-page";
import { Button } from "@/components/ui/button";
import { getRequiredSession } from "@/lib/auth/server";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: "Account" };

export default async function AccountDetailsPage() {
    const session = await getRequiredSession();
    const profile = [
        { label: "Name", value: session.user.name },
        { label: "Email", value: session.user.email },
    ];

    return (
        <SettingsPage title="Account">
            <dl aria-label="Profile" className="diri-surface-2 divide-y divide-border rounded-2xl">
                {profile.map(({ label, value }) => (
                    <div key={label} className="diri-body flex items-baseline justify-between gap-6 px-4 py-3">
                        <dt className="shrink-0 text-ink">{label}</dt>
                        <dd className="min-w-0 text-right wrap-anywhere text-ink-secondary">{value || "Not set"}</dd>
                    </div>
                ))}
            </dl>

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
        </SettingsPage>
    );
}
