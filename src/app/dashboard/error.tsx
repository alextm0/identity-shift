'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Page, PageHeader } from '@/components/layout/page';
import { Button } from '@/components/ui/button';
import { useFeedbackStore } from '@/lib/feedback/use-feedback-store';

/**
 * Error boundary for dashboard page.
 * Handles errors that occur during dashboard rendering or data fetching.
 */
export default function DashboardError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const router = useRouter();

    // Check if error is an authorization error
    const isUnauthorized = error.message === 'Unauthorized' ||
        error.message.includes('Unauthorized') ||
        error.message.includes('session');

    useEffect(() => {
        // If unauthorized, redirect to sign-in after a brief delay
        if (!isUnauthorized) return;

        const timer = setTimeout(() => {
            router.push('/auth/sign-in');
        }, 2000);
        return () => clearTimeout(timer);
    }, [isUnauthorized, router]);

    if (isUnauthorized) {
        return (
            <Page className="md:pt-16">
                <PageHeader title="You are signed out" description="Taking you to the sign-in page." />
                <Button asChild><Link href='/auth/sign-in'>Sign in</Link></Button>
            </Page>
        );
    }

    return (
        <Page className="md:pt-16">
            <PageHeader
                title="This page did not load"
                description="Your record is safe. Check your connection and try again."
            />
            {process.env.NODE_ENV === 'development' && (
                <pre className="diri-caption overflow-x-auto rounded-lg bg-surface-2 p-3 font-mono whitespace-pre-wrap text-status-danger-ink">
                    {error.message}
                </pre>
            )}
            <div className="flex flex-wrap gap-2">
                <Button onClick={reset}>Try again</Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => useFeedbackStore.getState().openFeedback({ kind: 'bug', errorDigest: error.digest })}
                >
                    Report this
                </Button>
                <Button asChild variant="ghost">
                    <Link href="/dashboard">Go to Today</Link>
                </Button>
            </div>
            {error.digest && (
                <p className="diri-caption text-ink-muted">
                    Error ID: <code className="font-mono">{error.digest}</code>
                </p>
            )}
        </Page>
    );
}
