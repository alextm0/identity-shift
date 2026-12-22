'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth/client';
import { Button } from '@/components/ui/button';
import { Field, FormError, FormLink, SubmitButton } from './form-parts';

/** Step 1: ask for a reset link by email. Always shows the same confirmation, so it doesn't reveal which emails have accounts. */
export function ForgotPasswordForm() {
    const [isLoading, setIsLoading] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const [sent, setSent] = React.useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        const email = String(new FormData(e.currentTarget).get('email') ?? '');
        try {
            const result = await authClient.requestPasswordReset({
                email,
                redirectTo: `${window.location.origin}/auth/reset-password`,
            });
            if (result?.error) {
                setError(result.error.message || 'Could not send the reset link. Try again in a minute.');
            } else {
                setSent(true);
            }
        } catch {
            setError('Could not send the reset link. Check your connection and try again.');
        } finally {
            setIsLoading(false);
        }
    };

    if (sent) {
        return (
            <div className="space-y-4">
                <p role="status" className="diri-body text-ink">
                    If an account exists for that email, a reset link is on its way. The link expires after a short time.
                </p>
                <FormLink href="/auth/sign-in">Back to sign in</FormLink>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <form method="post" onSubmit={handleSubmit} className="space-y-5">
                <Field id="email" label="Email" name="email" type="email" autoComplete="email" placeholder="m@example.com" required />
                <FormError message={error} />
                <SubmitButton pending={isLoading}>Send reset link</SubmitButton>
            </form>
            <FormLink href="/auth/sign-in">Back to sign in</FormLink>
        </div>
    );
}

/** Turns whatever the auth client returned or threw into a sentence the user can act on. */
function resetErrorMessage(err: unknown): string {
    const e = (err ?? {}) as { code?: string; message?: string; status?: number };
    if (e.code === 'INVALID_TOKEN' || e.status === 400 || /invalid|expired/i.test(e.message ?? '')) {
        return 'This reset link is invalid or has expired. Request a new one.';
    }
    if (e.message) return e.message;
    return 'Could not reset the password. Check your connection and try again.';
}

/** Step 2: opened from the emailed link (?token=...). Sets the new password. */
export function ResetPasswordForm() {
    const router = useRouter();
    const [token, setToken] = React.useState<string | null>(null);
    const [linkError, setLinkError] = React.useState<string | null>(null);
    const [isLoading, setIsLoading] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const [done, setDone] = React.useState(false);

    React.useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const t = params.get('token');
        const reason = params.get('error');
        if (t) setToken(t);
        else setLinkError(reason ? 'This reset link is invalid or has expired.' : 'This reset link is missing its token. Request a new one.');
    }, []);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        const form = new FormData(e.currentTarget);
        const newPassword = String(form.get('password') ?? '');
        const confirm = String(form.get('confirm') ?? '');
        if (newPassword.length < 8) {
            setError('Use at least 8 characters.');
            return;
        }
        if (newPassword !== confirm) {
            setError('The two passwords do not match.');
            return;
        }
        if (!token) return;
        setIsLoading(true);
        try {
            const result = await authClient.resetPassword({ newPassword, token });
            if (result?.error) {
                setError(resetErrorMessage(result.error));
            } else {
                setDone(true);
            }
        } catch (err) {
            setError(resetErrorMessage(err));
        } finally {
            setIsLoading(false);
        }
    };

    if (done) {
        return (
            <div className="space-y-6">
                <p role="status" className="diri-body text-ink">Password updated. Sign in with the new one.</p>
                <Button size="lg" className="w-full" onClick={() => router.push('/auth/sign-in')}>Sign in</Button>
            </div>
        );
    }

    if (linkError) {
        return (
            <div className="space-y-6">
                <FormError message={linkError} />
                <Button asChild size="lg" className="w-full">
                    <Link href="/auth/forgot-password">Request a new link</Link>
                </Button>
            </div>
        );
    }

    return (
        <form method="post" onSubmit={handleSubmit} className="space-y-5">
            <Field
                id="password"
                label="New password"
                name="password"
                type="password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                minLength={8}
                required
            />
            <Field
                id="confirm"
                label="Repeat new password"
                name="confirm"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
            />
            <FormError message={error} />
            <SubmitButton pending={isLoading} disabled={!token}>Set new password</SubmitButton>
        </form>
    );
}
