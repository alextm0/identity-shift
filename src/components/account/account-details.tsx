'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DeleteAccount } from './delete-account';
import { LogoutAllButton } from './logout-all-button';
import { LogoutButton } from './logout-button';
import { SessionsList } from './sessions-list';

/** Who is signed in, where, and the ways out. */
export function AccountDetails({
    name,
    email,
    sessionId,
    supportId,
}: {
    name: string;
    email: string;
    sessionId: string;
    supportId?: string;
}) {
    const [copied, setCopied] = useState(false);

    const profile = [
        { label: 'Name', value: name },
        { label: 'Email', value: email },
    ];

    const copySupportId = async () => {
        if (!supportId) return;
        try {
            await navigator.clipboard.writeText(supportId);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // Clipboard may be unavailable in restricted contexts.
        }
    };

    return (
        <>
            <dl aria-label="Profile" className="diri-surface-2 divide-y divide-border rounded-2xl">
                {profile.map(({ label, value }) => (
                    <div key={label} className="diri-body flex items-baseline justify-between gap-6 px-4 py-3">
                        <dt className="shrink-0 text-ink">{label}</dt>
                        <dd className="min-w-0 text-right wrap-anywhere text-ink-secondary">{value || 'Not set'}</dd>
                    </div>
                ))}
                {supportId && (
                    <div className="diri-body flex items-center justify-between gap-6 px-4 py-3">
                        <dt className="shrink-0 text-ink">Support ID</dt>
                        <dd className="flex min-w-0 items-center gap-2 text-ink-secondary">
                            <code className="font-mono text-ink">{supportId}</code>
                            <button
                                type="button"
                                onClick={copySupportId}
                                aria-label="Copy support ID"
                                className="diri-focus inline-flex size-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-fill-hover hover:text-ink max-md:-my-2 max-md:size-11"
                            >
                                {copied ? <Check className="size-3.5 text-status-active-ink" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                            </button>
                        </dd>
                    </div>
                )}
            </dl>

            <section aria-labelledby="security-title" className="space-y-3">
                <div className="space-y-1">
                    <h2 id="security-title" className="diri-title text-ink">Security</h2>
                    <p className="diri-body text-ink-secondary">
                        Only you can see your record in the app. Like most web apps, it is not end-to-end encrypted — avoid storing sensitive secrets here.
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
