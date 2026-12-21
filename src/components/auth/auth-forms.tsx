'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, Loader2, User } from 'lucide-react';
import { authClient } from '@/lib/auth/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface AuthFormProps {
    type: 'sign-in' | 'sign-up';
}

export function AuthForm({ type }: AuthFormProps) {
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
                await authClient.signUp.email({
                    email,
                    password,
                    name,
                }, {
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
        <div className="space-y-8">
            <form method="post" onSubmit={handleSubmit} className="space-y-5">
                <AnimatePresence mode="wait">
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="p-4 rounded-xl bg-bullshit-crimson/5 border border-bullshit-crimson/20 text-bullshit-crimson text-xs font-mono uppercase tracking-wider mb-6"
                        >
                            {error}
                        </motion.div>
                    )}
                </AnimatePresence>

                {type === 'sign-up' && (
                    <div className="space-y-2">
                        <Label htmlFor="name" className="text-telemetry-slate ml-1 text-[10px] uppercase tracking-widest">Your name</Label>
                        <div className="relative group">
                            <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-telemetry-slate opacity-50 group-focus-within:text-action-emerald transition-colors" />
                            <Input
                                id="name"
                                name="name"
                                placeholder="What should we call you?"
                                className="pl-12 h-12 rounded-xl input-audit group-focus-within:border-action-emerald/30"
                                required
                            />
                        </div>
                    </div>
                )}

                <div className="space-y-2">
                    <Label htmlFor="email" className="text-telemetry-slate ml-1 text-[10px] uppercase tracking-widest">Email</Label>
                    <div className="relative group">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-telemetry-slate opacity-50 group-focus-within:text-action-emerald transition-colors" />
                        <Input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="m@example.com"
                            className="pl-12 h-12 rounded-xl input-audit group-focus-within:border-action-emerald/30"
                            required
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password" className="text-telemetry-slate ml-1 text-[10px] uppercase tracking-widest">Password</Label>
                    <div className="relative group">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-telemetry-slate opacity-50 group-focus-within:text-focus-violet transition-colors" />
                        <Input
                            id="password"
                            name="password"
                            type="password"
                            placeholder={isSignIn ? "Your password" : "At least 8 characters"}
                            minLength={isSignIn ? undefined : 8}
                            autoComplete={isSignIn ? "current-password" : "new-password"}
                            className="pl-12 h-12 rounded-xl input-audit group-focus-within:border-focus-violet/30"
                            required
                        />
                    </div>
                </div>

                <Button
                    type="submit"
                    variant="glass"
                    className="w-full h-14 rounded-xl mt-4 font-mono text-xs uppercase tracking-[0.2em] bg-action-emerald/10 border-action-emerald/20 text-action-emerald hover:bg-action-emerald/20 emerald-glow"
                    disabled={isLoading}
                >
                    {isLoading ? (
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    ) : (
                        isSignIn ? 'Sign in' : 'Create account'
                    )}
                </Button>
            </form>

            {isSignIn && (
                <div className="text-center">
                    <Link
                        href="/auth/forgot-password"
                        className="text-[10px] uppercase tracking-[0.2em] text-telemetry-slate hover:text-white transition-colors"
                    >
                        Forgot your password?
                    </Link>
                </div>
            )}

            <div className="text-center">
                <Link
                    href={isSignIn ? '/auth/sign-up' : '/auth/sign-in'}
                    className="text-[10px] uppercase tracking-[0.2em] text-telemetry-slate hover:text-white transition-colors"
                >
                    {isSignIn ? "New here? Create an account" : "Already have an account? Sign in"}
                </Link>
            </div>
        </div>
    );
}

