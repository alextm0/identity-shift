'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Lock, Loader2 } from 'lucide-react';
import { authClient } from '@/lib/auth/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const fieldLabel = "text-telemetry-slate ml-1 text-[10px] uppercase tracking-widest";
const submitClass = "w-full h-14 rounded-xl mt-4 font-mono text-xs uppercase tracking-[0.2em] bg-action-emerald/10 border-action-emerald/20 text-action-emerald hover:bg-action-emerald/20 emerald-glow";
const linkClass = "text-[10px] uppercase tracking-[0.2em] text-telemetry-slate hover:text-white transition-colors";

function ErrorBox({ message }: { message: string | null }) {
    if (!message) return null;
    return (
        <div role="alert" className="p-4 rounded-xl bg-bullshit-crimson/5 border border-bullshit-crimson/20 text-bullshit-crimson text-xs font-mono uppercase tracking-wider mb-6">
            [ERROR]: {message}
        </div>
    );
}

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
            <div className="text-center space-y-6 py-6">
                <p className="text-white text-sm leading-relaxed">
                    If an account exists for that email, a reset link is on its way. The link expires after a short time.
                </p>
                <Link href="/auth/sign-in" className={linkClass}>Back to sign in</Link>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <form onSubmit={handleSubmit} className="space-y-5">
                <ErrorBox message={error} />
                <div className="space-y-2">
                    <Label htmlFor="email" className={fieldLabel}>Identity Identifier</Label>
                    <div className="relative group">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-telemetry-slate opacity-50 group-focus-within:text-action-emerald transition-colors" />
                        <Input id="email" name="email" type="email" placeholder="m@example.com"
                            className="pl-12 h-12 rounded-xl input-audit group-focus-within:border-action-emerald/30" required />
                    </div>
                </div>
                <Button type="submit" variant="glass" className={submitClass} disabled={isLoading}>
                    {isLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : 'Send reset link'}
                </Button>
            </form>
            <div className="text-center">
                <Link href="/auth/sign-in" className={linkClass}>Back to sign in</Link>
            </div>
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
    return 'Could not reset the access key. Check your connection and try again.';
}

/** Step 2: opened from the emailed link (?token=...). Sets a new access key. */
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
            setError('The two access keys do not match.');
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
            <div className="text-center space-y-6 py-6">
                <p className="text-white text-sm leading-relaxed">Access key updated. Sign in with your new key.</p>
                <Button variant="glass" className={submitClass} onClick={() => router.push('/auth/sign-in')}>
                    Establish Connection
                </Button>
            </div>
        );
    }

    if (linkError) {
        return (
            <div className="text-center space-y-6 py-6">
                <p className="text-bullshit-crimson text-xs font-mono uppercase tracking-wider">[ERROR]: {linkError}</p>
                <Link href="/auth/forgot-password" className={linkClass}>Request a new link</Link>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <ErrorBox message={error} />
            <div className="space-y-2">
                <Label htmlFor="password" className={fieldLabel}>New Access Key</Label>
                <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-telemetry-slate opacity-50 group-focus-within:text-focus-violet transition-colors" />
                    <Input id="password" name="password" type="password" placeholder="At least 8 characters"
                        autoComplete="new-password" minLength={8}
                        className="pl-12 h-12 rounded-xl input-audit group-focus-within:border-focus-violet/30" required />
                </div>
            </div>
            <div className="space-y-2">
                <Label htmlFor="confirm" className={fieldLabel}>Repeat New Access Key</Label>
                <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-telemetry-slate opacity-50 group-focus-within:text-focus-violet transition-colors" />
                    <Input id="confirm" name="confirm" type="password" placeholder="••••••••"
                        autoComplete="new-password" minLength={8}
                        className="pl-12 h-12 rounded-xl input-audit group-focus-within:border-focus-violet/30" required />
                </div>
            </div>
            <Button type="submit" variant="glass" className={submitClass} disabled={isLoading || !token}>
                {isLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : 'Set new access key'}
            </Button>
        </form>
    );
}
