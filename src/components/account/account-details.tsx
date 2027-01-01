'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { DeleteAccount } from './delete-account';
import { LogoutAllButton } from './logout-all-button';
import { LogoutButton } from './logout-button';
import { SessionsList } from './sessions-list';

/** Who is signed in, where, and the ways out. */
export function AccountDetails({ name, email, sessionId }: { name: string; email: string; sessionId: string }) {
    const profile = [
        { label: 'Name', value: name },
        { label: 'Email', value: email },
    ];

    return (
        <>
            <dl aria-label="Profile" className="diri-surface-2 divide-y divide-border rounded-2xl">
                {profile.map(({ label, value }) => (
                    <div key={label} className="diri-body flex items-baseline justify-between gap-6 px-4 py-3">
                        <dt className="shrink-0 text-ink">{label}</dt>
                        <dd className="min-w-0 text-right wrap-anywhere text-ink-secondary">{value || 'Not set'}</dd>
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
                <SessionsList currentId={sessionId} />
                <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline">
                        <Link href="/account/security">Change password</Link>
                    </Button>
                    <LogoutButton />
                    <LogoutAllButton />
                </div>
            </section>

            <DeleteAccount email={email} />
        </>
    );
}
