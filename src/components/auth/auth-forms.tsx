'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth/client';
import { Field, FormError, FormLink, SubmitButton } from './form-parts';

interface AuthFormProps {
    type: 'sign-in' | 'sign-up';
    inviteRequired?: boolean;
}

export function AuthForm({ type, inviteRequired = false }: AuthFormProps) {
    const router = useRouter();
    const [isLoading, setIsLoading] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    const isSignIn = type === 'sign-in';

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const email = formData.get('email') as string;
        const password = formData.get('password') as string;
        const name = formData.get('name') as string;
        const inviteCode = formData.get('inviteCode') as string | null;

        try {
            if (isSignIn) {
                const result = await authClient.signIn.email({
                    email,
                    password,
                }, {
                    onSuccess: () => {
                        router.push('/dashboard');
                        router.refresh();
                    },
                    onError: (ctx) => {
                        setError(ctx.error.message || "Could not sign in. Please try again.");
                    }
                });
                if (result?.error) {
                    setError(result.error.message || "Invalid email or password.");
                }
            } else {
                const headers = inviteCode?.trim() ? { 'x-invite-code': inviteCode.trim() } : undefined;
                await authClient.signUp.email({
                    email,
                    password,
                    name,
                }, {
                    headers,
                    onSuccess: () => {
                        router.push('/dashboard');
                        router.refresh();
                    },
                    onError: (ctx) => {
                        setError(ctx.error.message || "Could not create the account. Please try again.");
                    }
                });
            }
        } catch (err) {
            // The Neon client throws on a 401 instead of calling onError.
            const code = (err as { code?: string })?.code;
            const message = (err as { message?: string })?.message;
            if (code === "INVALID_EMAIL_OR_PASSWORD" || /invalid email or password/i.test(message ?? "")) {
                setError("Invalid email or password.");
            } else {
                setError(message || "Something went wrong. Please try again.");
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            <form method="post" onSubmit={handleSubmit} className="space-y-5">
                {type === 'sign-up' && (
                    <Field id="name" label="Your name" name="name" autoComplete="name" placeholder="What should we call you?" required />
                )}
                <Field
                    id="email"
                    label="Email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="m@example.com"
                    required
                />
                <Field
                    id="password"
                    label="Password"
                    name="password"
                    type="password"
                    placeholder={isSignIn ? "Your password" : "At least 8 characters"}
                    minLength={isSignIn ? undefined : 8}
                    autoComplete={isSignIn ? "current-password" : "new-password"}
                    required
                />
                {type === 'sign-up' && inviteRequired && (
                    <Field
                        id="inviteCode"
                        label="Invite code"
                        name="inviteCode"
                        autoComplete="off"
                        placeholder="Enter your invite code"
                        required
                    />
                )}
                <FormError message={error} />
                <SubmitButton pending={isLoading}>{isSignIn ? 'Sign in' : 'Create account'}</SubmitButton>
            </form>

            <div>
                {isSignIn && <FormLink href="/auth/forgot-password">Forgot your password?</FormLink>}
                {isSignIn ? (
                    <FormLink href="/auth/sign-up" lead="New here?">Create an account</FormLink>
                ) : (
                    <>
                        <FormLink href="/auth/sign-in" lead="Already have an account?">Sign in</FormLink>
                        <FormLink href="/privacy" lead="What is kept?">Privacy</FormLink>
                    </>
                )}
            </div>
        </div>
    );
}
